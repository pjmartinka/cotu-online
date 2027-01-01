import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fromCalendar } from "../events/calendar";
import { type TownEvent, comingUp } from "../events/events";
import { loadPlans, savePlans } from "../events/plans";
import { type Person, crew, crewPairs, withNeighbors } from "../people/crew";
import { MY_ID, type Me, loadMe, saveMe } from "../people/me";
import { type MyVouch, type Spot, crewVouches, gatherVouches, loadVouches, saveVouches, withVouch } from "../vouches/vouches";
import { unpackOnHomeScreen } from "./homeScreen";
import { castFor } from "./cast";
import { type Invite, forgetInvite, loadPass, reloadOnInvite, savePass, takeInvite } from "./invite";
import { moveIn } from "./moving";
import { loadTies, pairsAmong, saveTies, withTies } from "./ties";
import { type Going, type MyTie, type Refusal, type Town, askTown, keepCopy, loadCopy } from "./town";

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
  /** Whether anything saved at the old address is here yet. */
  const [moving, setMoving] = useState<Awaited<ReturnType<typeof moveIn>>>();
  const [arriving, setArriving] = useState(false);
  const [now, setNow] = useState(() => new Date());
  // What I've said about going, by event. In the real town, only until the Sheet has it.
  const [plans, setPlans] = useState<Record<string, boolean>>({});
  const latest = useRef<Me | undefined>(undefined);
  // Places I vouched for, or no longer do. In the real town, only until the Sheet has it.
  const [myVouches, setMyVouches] = useState<MyVouch[]>([]);
  const latestVouches = useRef<MyVouch[]>([]);
  const rememberVouches = useCallback((next: MyVouch[]) => {
    latestVouches.current = next;
    setMyVouches(next);
    saveVouches(next);
  }, []);

  // Who I said I know, or don't, until the Sheet has it.
  const [myTies, setMyTies] = useState<MyTie[]>([]);
  const latestTies = useRef<MyTie[]>([]);
  const rememberTies = useCallback((next: MyTie[]) => {
    latestTies.current = next;
    setMyTies(next);
    saveTies(next);
  }, []);
  /** Someone who has to be out on the map, because they were searched for. */
  const [sought, setSought] = useState<string>();

  const remember = useCallback((next?: Me) => {
    latest.current = next;
    setMe(next);
    saveMe(next);
  }, []);

  /** Asks for the latest, and sends my plans, and my character, vouches and ties if the town hasn't got them yet. */
  const check = useCallback(
    async (from: Invite, { plan, claimed }: { plan?: Omit<Going, "person">; claimed?: string } = {}) => {
      const mine = latest.current;
      let saving: Me | undefined;
      if (mine && !(mine.townId && mine.sent)) {
        saving = { ...mine, townId: mine.townId ?? crypto.randomUUID(), sent: false };
        // Made up here, so nothing goes wrong if this has to be sent twice.
        if (!mine.townId) savePass({ id: saving.townId!, key: crypto.randomUUID() });
        remember(saving);
      }
      const person = latest.current?.townId;
      const vouching = latestVouches.current;
      const ties = latestTies.current;
      let answer: Town | Refusal;
      try {
        answer = await askTown(from, {
          ...(claimed && { me: { id: claimed } }),
          save: saving && { id: saving.townId!, key: loadPass()?.key, name: saving.name, look: saving.look, home: saving.home, favorite: saving.favorite, says: saving.says },
          going: plan && person ? { ...plan, person } : undefined,
          vouch: person && vouching.length ? { person, places: vouching } : undefined,
          ties: person && ties.length && !claimed ? ties : undefined,
        });
      } catch (error) {
        console.error(error);
        return setTrouble("unreachable");
      }
      if (typeof answer === "string") {
        setTrouble(answer);
        if (answer !== "full") {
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
      // An older script says nothing about vouches, so they wait here until it can.
      if (answer.vouches && person && vouching.length) rememberVouches(latestVouches.current.filter((vouch) => !vouching.includes(vouch)));
      if (answer.words && person && !claimed && ties.length) rememberTies(latestTies.current.filter((tie) => !ties.includes(tie)));
      const { you } = answer;
      if (you) savePass({ id: you.id, key: you.key });
      setArriving(false);
      // If the character changed again meanwhile, another request is on its way.
      const asked = saving ?? mine;
      if (latest.current !== asked) return;
      const row = you ?? answer.people.find(({ id }) => id === (claimed ?? asked?.townId));
      // Whatever the Sheet says goes, even if it says they moved away.
      // Except that an older script can't keep what they say, so that's sent
      // again until it can.
      if (!you && (claimed || !row)) savePass();
      if (!row) return asked && remember();
      const said = claimed ? undefined : asked?.says;
      const { id, name, look, home, favorite, says } = row;
      remember({ name, look, home, favorite, says: says ?? said, id: MY_ID, townId: id, sent: says !== undefined || !said });
    },
    [remember, rememberVouches, rememberTies],
  );

  useEffect(() => {
    if (moving === "here" || moving === "leaving") return;
    const ask = () => void moveIn().then(setMoving);
    if (!moving) return ask();
    const timer = window.setInterval(ask, 60_000);
    return () => window.clearInterval(timer);
  }, [moving]);

  useEffect(() => {
    if (moving !== "here") return;
    unpackOnHomeScreen();
    latest.current = loadMe();
    setMe(latest.current);
    rememberVouches(loadVouches());
    rememberTies(loadTies());
    const from = takeInvite();
    // A private link says who this is, whoever used this browser before.
    const pass = loadPass();
    const isNew = pass !== undefined && latest.current?.townId !== pass.id;
    if (isNew) {
      latest.current = undefined;
      setMe(undefined);
      setArriving(from !== undefined);
    }
    setInvite(from);
    if (!from) setPlans(loadPlans());
    else if (!isNew) setTown(loadCopy());
    setLoaded(true);
    const clock = window.setInterval(() => setNow(new Date()), 60_000);
    const stopWatching = reloadOnInvite();
    return () => {
      window.clearInterval(clock);
      stopWatching();
    };
  }, [moving]);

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
  const claim = useCallback((friend: Person) => (invite ? check(invite, { claimed: friend.id }) : undefined), [invite, check]);

  /** Says whether I'm going to something. Nobody sees it for a made-up event. */
  const go = useCallback(
    async (event: string, yes: boolean) => {
      const next = { ...plans, [event]: yes };
      setPlans(next);
      if (!invite) return savePlans(next);
      await check(invite, { plan: { event, yes } });
      // The town's answer holds now. If it didn't get through, that shows too.
      setPlans(({ [event]: said, ...rest }) => (said === undefined || said === yes ? rest : { ...rest, [event]: said }));
    },
    [plans, invite, check],
  );

  /** Vouches for a place, or takes it back. */
  const vouch = useCallback(
    (spot: Spot, yes: boolean) => {
      rememberVouches(withVouch(latestVouches.current, spot, yes));
      if (invite) check(invite);
    },
    [invite, check, rememberVouches],
  );

  /** Says how I know people, or that I don't. */
  const know = useCallback(
    (ties: MyTie[]) => {
      rememberTies([...latestTies.current.filter(({ who }) => !ties.some((tie) => tie.who === who)), ...ties]);
      if (invite) check(invite);
    },
    [invite, check, rememberTies],
  );

  const friends = useMemo(() => withTies(town?.people.filter(({ id }) => id !== me?.townId) ?? [], myTies), [town, me?.townId, myTies]);
  const everyone = useMemo(() => {
    const real = me ? [...friends, me] : friends;
    return invite ? withNeighbors(real) : [...crew, ...(me ? [me] : [])];
  }, [invite, friends, me]);
  const pairs = useMemo(() => (invite ? pairsAmong(friends, town?.between) : crewPairs), [invite, friends, town]);
  const known = me !== undefined;
  const mute = town?.people.some(({ id, says }) => id === me?.townId && says === undefined) ?? false;
  const myTownId = me?.townId;
  const vouched = useMemo(() => {
    const said = invite ? (town?.vouches ?? []) : crewVouches;
    const here = new Set(everyone.map(({ id }) => id));
    return gatherVouches(
      said.map((one) => (one.who === myTownId ? { ...one, who: MY_ID } : one)).filter(({ who }) => here.has(who)),
      known ? myVouches : [],
    );
  }, [invite, town, everyone, myVouches, myTownId, known]);
  const events: TownEvent[] | undefined = useMemo(() => {
    const all = !invite ? comingUp(now) : town?.events && fromCalendar(town.events, town.going, now);
    return all?.map((event) => {
      const others = event.there.filter((id) => id !== myTownId);
      const mine = known && (plans[event.id] ?? others.length < event.there.length);
      return { ...event, there: mine ? [MY_ID, ...others] : others };
    });
  }, [invite, town, now, plans, known, myTownId]);

  // Who's out on the map, among everyone in town.
  const cast = useMemo(() => {
    const going = new Set(events?.flatMap(({ there }) => there));
    if (sought) going.add(sought);
    // Meeting at an event evens things out.
    const alike = new Set(events?.filter(({ there }) => there.includes(MY_ID)).flatMap(({ there }) => there));
    return castFor(everyone, going, alike, now);
  }, [everyone, events, sought, now]);

  return {
    /** At the new address before it's ready for characters. */
    early: moving === "early",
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
    /** Who knows whom, as far as the visitor may see. */
    pairs,
    cast,
    seek: setSought,
    /** The ways to know someone. Missing until the town can keep connections. */
    words: invite && town?.words,
    know,
    /** Whoever sent the invite, until there's a character. */
    inviter: friends.find(({ id }) => id === town?.inviter),
    /** May say "that's me" about someone. An older script lets anyone. */
    mayClaim: invite !== undefined && town !== undefined && (!town.words || town.master === true),
    /** Came with a private link, and the town hasn't answered yet. */
    arriving: arriving && !me && trouble === "ok",
    /** The Sheet's script is too old to pass on what people say. */
    mute,
    /** Missing when the calendar can't be read, or hasn't been yet. */
    events,
    go,
    /** Every place someone vouches for. */
    vouched,
    vouch,
    /** The Sheet's script is too old to keep vouches. */
    vouchesWait: invite !== undefined && town !== undefined && !town.vouches,
    waiting: invite !== undefined && !town && trouble === "ok",
    trouble,
    retry: useCallback(() => invite && check(invite), [invite, check]),
    dismiss: useCallback(() => setTrouble("ok"), []),
  };
}
