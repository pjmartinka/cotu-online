import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fromCalendar } from "../events/calendar";
import { type TownEvent, comingUp } from "../events/events";
import { loadPlans, savePlans } from "../events/plans";
import { type Person, crew, withNeighbors } from "../people/crew";
import { MY_ID, type Me, loadMe, saveMe } from "../people/me";
import { unpackOnHomeScreen } from "./homeScreen";
import { type Invite, forgetInvite, reloadOnInvite, takeInvite } from "./invite";
import { type Going, type Refusal, type Town, askTown, keepCopy, loadCopy } from "./town";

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
  // What I've said about going, by event. In the real town, only until the Sheet has it.
  const [plans, setPlans] = useState<Record<string, boolean>>({});
  const latest = useRef<Me | undefined>(undefined);

  const remember = useCallback((next?: Me) => {
    latest.current = next;
    setMe(next);
    saveMe(next);
  }, []);

  /** Asks for the latest, and sends my plans, and my character if the town hasn't got it yet. */
  const check = useCallback(
    async (from: Invite, plan?: Omit<Going, "person">) => {
      const mine = latest.current;
      let saving: Me | undefined;
      if (mine && !(mine.townId && mine.sent)) {
        saving = { ...mine, townId: mine.townId ?? crypto.randomUUID(), sent: false };
        remember(saving);
      }
      let answer: Town | Refusal;
      try {
        answer = await askTown(from, saving && { id: saving.townId!, name: saving.name, look: saving.look, home: saving.home, favorite: saving.favorite, says: saving.says }, plan && latest.current?.townId ? { ...plan, person: latest.current.townId } : undefined);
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
      // Except that an older script can't keep what they say, so that's sent
      // again until it can.
      remember(row && { ...row, says: row.says ?? asked.says, id: MY_ID, townId: row.id, sent: row.says !== undefined || !asked.says });
    },
    [remember],
  );

  useEffect(() => {
    unpackOnHomeScreen();
    latest.current = loadMe();
    setMe(latest.current);
    const from = takeInvite();
    setInvite(from);
    if (from) setTown(loadCopy());
    else setPlans(loadPlans());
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

  /** Says whether I'm going to something. Nobody sees it for a made-up event. */
  const go = useCallback(
    async (event: string, yes: boolean) => {
      const next = { ...plans, [event]: yes };
      setPlans(next);
      if (!invite) return savePlans(next);
      await check(invite, { event, yes });
      // The town's answer holds now. If it didn't get through, that shows too.
      setPlans(({ [event]: said, ...rest }) => (said === undefined || said === yes ? rest : { ...rest, [event]: said }));
    },
    [plans, invite, check],
  );

  const friends = useMemo(() => town?.people.filter(({ id }) => id !== me?.townId) ?? [], [town, me?.townId]);
  const everyone = useMemo(() => {
    const real = me ? [...friends, me] : friends;
    return invite ? withNeighbors(real) : [...crew, ...(me ? [me] : [])];
  }, [invite, friends, me]);
  const known = me !== undefined;
  const mute = town?.people.some(({ id, says }) => id === me?.townId && says === undefined) ?? false;
  const myTownId = me?.townId;
  const events: TownEvent[] | undefined = useMemo(() => {
    const all = !invite ? comingUp(now) : town?.events && fromCalendar(town.events, town.going, now);
    return all?.map((event) => {
      const others = event.there.filter((id) => id !== myTownId);
      const mine = known && (plans[event.id] ?? others.length < event.there.length);
      return { ...event, there: mine ? [MY_ID, ...others] : others };
    });
  }, [invite, town, now, plans, known, myTownId]);

  return {
    /** False until this browser's saved character and invite have been read. */
    loaded,
    me,
    save,
    claim,
    /** Set if this visitor has been invited to the real town. */
    invite,
    /** Everyone real except the visitor. Missing until the town first answers. */
    friends: town && friends,
    everyone,
    /** The Sheet's script is too old to pass on what people say. */
    mute,
    /** Missing when the calendar can't be read, or hasn't been yet. */
    events,
    go,
    waiting: invite !== undefined && !town && trouble === "ok",
    trouble,
    retry: useCallback(() => invite && check(invite), [invite, check]),
    dismiss: useCallback(() => setTrouble("ok"), []),
  };
}
