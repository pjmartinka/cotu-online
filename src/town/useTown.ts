import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fromCalendar } from "../events/calendar";
import { type TownEvent, comingUp } from "../events/events";
import { type Person, crew, withNeighbors } from "../people/crew";
import { MY_ID, type Me, loadMe, saveMe } from "../people/me";
import { type Invite, forgetInvite, reloadOnInvite, takeInvite } from "./invite";
import { type Refusal, type Town, askTown, keepCopy, loadCopy } from "./town";

const CHECK_EVERY = 5 * 60_000;

/** How things stand with the shared town. "ok" also covers having no invite. */
export type Trouble = "ok" | "unreachable" | Refusal;

/** The visitor's own character, and everyone and everything else in town. */
export function useTown() {
  const [me, setMe] = useState<Me>();
  const [invite, setInvite] = useState<Invite>();
  const [town, setTown] = useState<Town>();
  const [trouble, setTrouble] = useState<Trouble>("ok");
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const latest = useRef<Me | undefined>(undefined);

  const remember = useCallback((next?: Me) => {
    latest.current = next;
    setMe(next);
    saveMe(next);
  }, []);

  /** Asks for the latest, and sends my character along if the town hasn't got it yet. */
  const check = useCallback(
    async (from: Invite) => {
      const mine = latest.current;
      let saving: Me | undefined;
      if (mine && !(mine.townId && mine.sent)) {
        saving = { ...mine, townId: mine.townId ?? crypto.randomUUID(), sent: false };
        remember(saving);
      }
      let answer: Town | Refusal;
      try {
        answer = await askTown(from, saving && { id: saving.townId!, name: saving.name, look: saving.look, home: saving.home, favorite: saving.favorite });
      } catch (error) {
        console.error(error);
        return setTrouble("unreachable");
      }
      if (typeof answer === "string") {
        setTrouble(answer);
        if (answer === "link") {
          forgetInvite();
          keepCopy();
          setInvite(undefined);
          setTown(undefined);
        }
        return;
      }
      setTrouble("ok");
      setTown(answer);
      keepCopy(answer);
      // If the character changed again meanwhile, another request is on its way.
      const asked = saving ?? mine;
      if (!asked || latest.current !== asked) return;
      const row = answer.people.find(({ id }) => id === asked.townId);
      // Whatever the Sheet says goes, even if it says they moved away.
      remember(row && { ...row, id: MY_ID, townId: row.id, sent: true });
    },
    [remember],
  );

  useEffect(() => {
    latest.current = loadMe();
    setMe(latest.current);
    const from = takeInvite();
    setInvite(from);
    if (from) setTown(loadCopy());
    setLoaded(true);
    const clock = window.setInterval(() => setNow(new Date()), 60_000);
    const stopWatching = reloadOnInvite();
    return () => {
      window.clearInterval(clock);
      stopWatching();
    };
  }, []);

  useEffect(() => {
    if (!invite) return;
    check(invite);
    const timer = window.setInterval(() => {
      if (!document.hidden) check(invite);
    }, CHECK_EVERY);
    return () => window.clearInterval(timer);
  }, [invite, check]);

  /** Saves changes to my character, here and in the shared town. */
  const save = useCallback(
    (person: Person) => {
      remember({ ...person, townId: latest.current?.townId, sent: false });
      if (invite) check(invite);
    },
    [invite, check, remember],
  );

  /** "That's me": this device now belongs to someone who's already in town. */
  const claim = useCallback((friend: Person) => remember({ ...friend, id: MY_ID, townId: friend.id, sent: true }), [remember]);

  const friends = useMemo(() => town?.people.filter(({ id }) => id !== me?.townId) ?? [], [town, me?.townId]);
  const everyone = useMemo(() => {
    const real = me ? [...friends, me] : friends;
    return invite ? withNeighbors(real) : [...crew, ...(me ? [me] : [])];
  }, [invite, friends, me]);
  const events: TownEvent[] | undefined = useMemo(
    () => (!invite ? comingUp(now) : town?.events && fromCalendar(town.events, now)),
    [invite, town, now],
  );

  return {
    /** False until this browser's saved character and invite have been read. */
    loaded,
    me,
    save,
    claim,
    /** Has this visitor been invited to the real town? */
    invited: invite !== undefined,
    /** Everyone real except the visitor. Missing until the town first answers. */
    friends: town && friends,
    everyone,
    /** Missing when the calendar can't be read, or hasn't been yet. */
    events,
    waiting: invite !== undefined && !town && trouble === "ok",
    trouble,
    retry: useCallback(() => invite && check(invite), [invite, check]),
    dismiss: useCallback(() => setTrouble("ok"), []),
  };
}
