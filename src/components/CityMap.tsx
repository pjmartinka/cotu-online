"use client";

import dynamic from "next/dynamic";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EventMarkers } from "../events/EventMarkers";
import type { GameSigns } from "../games/GameSigns";
import { type TownEvent, isOn } from "../events/events";
import { FOG_ZOOM } from "../events/faraway";
import { bySpot } from "../events/spots";
import { START } from "../map/camera";
import { isClear, namedPlace } from "../map/cityEdge";
import type { MapView, World } from "../map/createMap";
import { type Flat, type LngLat, toMeters } from "../map/ground";
import { FAVORITE, HOME } from "../map/PlacesOfNote";
import { CITY } from "../map/sources";
import type { Here } from "../map/WhatsHere";
import type { MapStatus } from "../map/types";
import { type Person, crew } from "../people/crew";
import type { Look } from "../people/look";
import { HOME_RADIUS, MY_ID, blurHome } from "../people/me";
import { sayTie } from "../town/ties";
import { useTown } from "../town/useTown";
import type { Emanata } from "../vouches/Emanata";
import { watchTraffic } from "../traffic/feed";
import { AboutBox } from "./AboutBox";
import { EventsPanel } from "./EventsPanel";
import { Heads } from "./Heads";
import { type Menu, type Mood, NameCard, RoseMenu, SignMenu } from "./HomeMenus";
import { HomeScreenTip } from "./HomeScreenTip";
import { LinkBox } from "./LinkBox";
import { Logo } from "./Logo";
import { Maker } from "./Maker";
import { PersonCard } from "./PersonCard";
import { PersonPicture } from "./PersonPicture";
import { RequestBox } from "./RequestBox";
import { SayBox } from "./SayBox";
import { SearchBar } from "./SearchBar";
import { WeatherSky, useWeather } from "./WeatherSky";
import { WhoAreYou } from "./WhoAreYou";
import { WhoYouKnow } from "./WhoYouKnow";
import "maplibre-gl/dist/maplibre-gl.css";
import "./CityMap.css";

// It needs the map library, which only works inside a browser.
const PlaceCard = dynamic(() => import("./PlaceCard").then((all) => all.PlaceCard), { ssr: false });

/** Opening screen, "which one is you?", character maker, picking two spots, "who do you know?", then the map itself. */
type Stage = "welcome" | "who" | "maker" | "home" | "favorite" | "know" | "play";
type Draft = Partial<Person>;

const WHOLE_CITY = { center: [-122.665, 45.53] as LngLat, zoom: 11.9 };
const LEAST_GUESTS = 2;
const FAVORITE_RADIUS = 130;
const EVENT_ZOOM = 16.7;
const NOTHING: TownEvent[] = [];
const TAP_LINE = 8000; // Milliseconds to show who was tapped.
const HINT_TIME = 3500;

// Down the screen, in the map's own directions.
const TOWARD_US = Math.PI / 2 + (START.bearing * Math.PI) / 180;

/** People at an event stand around it, leaving a gap behind the sign. */
function placeInRing([longitude, latitude]: LngLat, i: number, count: number): Flat {
  const [x, y] = toMeters(longitude, latitude);
  const angle = TOWARD_US + ((i + 0.5) / count - 0.5) * 4.6;
  const size = 26 + count * 4;
  return [x + Math.cos(angle) * size, y + Math.sin(angle) * size];
}

const TROUBLES = {
  unreachable: "Can’t reach your friends’ town right now.",
  link: "This invite link has been replaced. Ask for the new one.",
  worn: "This invite link has worn out. Ask for a new one.",
  full: "The town is full, so your character is only on this device.",
};

/** Two taps on someone within this many milliseconds open their card. */
const DOUBLE_TAP = 600;

export function CityMap() {
  const container = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
  const [status, setStatus] = useState<MapStatus>("loading");
  const [stage, setStage] = useState<Stage>();
  const [draft, setDraft] = useState<Draft>({});
  const [followed, setFollowed] = useState<Person>();
  const [wandering, setWandering] = useState(false);
  const [outside, setOutside] = useState(false);
  const markers = useRef<EventMarkers | null>(null);
  const games = useRef<GameSigns | null>(null);
  const emanata = useRef<Emanata | null>(null);
  /** The building or place that was tapped, while its card is open. */
  const [here, setHere] = useState<Here>();
  const gathered = useRef(false);
  const summonedFor = useRef<string>(undefined);
  const [arrived, setArrived] = useState(false);
  const { loaded, me, save, claim, invite, friends, everyone, pairs, cast, seek, words, know, inviter, mayClaim, arriving, mute, events, go, vouched, vouch, vouchesWait, waiting, trouble, retry, dismiss } = useTown();
  const invited = invite !== undefined;
  const weather = useWeather();
  const [panel, setPanel] = useState(false);
  const [pickedId, setPickedId] = useState<string>();
  const [spotKey, setSpotKey] = useState<string>();
  const [mood, setMood] = useState<Mood>();
  /** The box in the middle of the screen, when one is open. */
  const [box, setBox] = useState<"request" | "about" | "invite" | "device">();
  /** Someone who was just tapped. */
  const [tappedId, setTappedId] = useState<string>();
  /** Says how to get to a friend's card, the first time one is tapped. */
  const [hint, setHint] = useState<{ x: number; y: number }>();
  /** Whose card is open. */
  const [cardId, setCardId] = useState<string>();
  /** The box for giving my character something to say, when it's open. */
  const [saying, setSaying] = useState<"shown" | "typing">();
  const [typing, setTyping] = useState(false);
  const [searching, setSearching] = useState(false);
  /** Which of the menus on the home screen is open. */
  const [menu, setMenu] = useState<Menu>();
  const [makerTab, setMakerTab] = useState<string>();
  /** Whether the lines between people show. They can go with any view. */
  const [webbed, setWebbed] = useState(false);
  const [mapView, setMapView] = useState<MapView>("town");

  useEffect(() => {
    let cancelled = false;
    async function start() {
      // Loaded here because the map library only works inside a browser.
      const [{ createWorld }, { EventMarkers }, { GameSigns }, { Emanata }] = await Promise.all([
        import("../map/createMap"),
        import("../events/EventMarkers"),
        import("../games/GameSigns"),
        import("../vouches/Emanata"),
      ]);
      if (cancelled || !container.current) return;
      const made = await createWorld(container.current, setHere);
      if (cancelled) return made.remove();
      world.current = made;
      setArrived(true);
      markers.current = new EventMarkers(made.map, (key) => pickSpot.current(key));
      games.current = new GameSigns(made.map);
      emanata.current = new Emanata(made.map, made.whatsHere, ({ name, at }) => made.lookAt(name, at));
      made.camera.onFollow = (walker) => {
        made.people.followed = walker;
        setFollowed(walker?.person);
        setWandering(made.camera.running);
        if (walker && !walker.isMe) setSaying(undefined);
      };
      let lastTap = { id: "", at: 0 };
      let hinted = false;
      made.hands.onTap = (walker, { x, y }) => {
        const { id, near } = walker.person;
        const now = performance.now();
        const twice = lastTap.id === id && now - lastTap.at < DOUBLE_TAP;
        lastTap = { id, at: now };
        setSaying(walker.isMe ? "shown" : undefined);
        setHere(undefined);
        setMenu(undefined);
        setTappedId(walker.isMe ? undefined : id);
        const isFriend = !walker.isMe && near === 1;
        setHint(isFriend && !hinted ? { x, y } : undefined);
        hinted ||= isFriend;
        // Friends have no line to tap, so this is the way to their card.
        setCardId(twice && !walker.isMe ? id : undefined);
      };
      // Only reached when nobody was tapped.
      made.map.on("click", () => {
        setMenu(undefined);
        setSaying(undefined);
        setTappedId(undefined);
        setCardId(undefined);
      });

      // The library reports "load" even when the city data failed to arrive, so
      // an earlier failure has to win.
      made.map.once("load", () => setStatus((now) => (now === "failed" ? now : "ready")));
      made.map.on("error", (event) => {
        console.error(event.error);
        const source = (event as { sourceId?: string }).sourceId;
        // Before the first view is up, a city problem or an error in our own map
        // style means there's nothing to show. After that, one missing tile is
        // not worth covering a working map for.
        if (!source || source === CITY) setStatus((now) => (now === "loading" ? "failed" : now));
      });
    }

    start().catch((error) => {
      console.error(error);
      if (!cancelled) setStatus("failed");
    });

    return () => {
      cancelled = true;
      markers.current?.remove();
      markers.current = null;
      games.current?.remove();
      games.current = null;
      emanata.current?.remove();
      emanata.current = null;
      world.current?.remove();
      world.current = null;
    };
  }, []);

  const ready = status === "ready";

  // Returning visitors skip the opening screen. Anyone whose character is gone
  // from the shared town starts over.
  const known = me !== undefined;
  useEffect(() => {
    if (loaded) setStage((now) => (known ? (now === undefined || now === "welcome" ? "play" : now) : now === undefined || now === "play" ? "welcome" : now));
  }, [loaded, known]);

  useEffect(() => {
    if (arrived && loaded) world.current?.crowd.setPeople(cast, MY_ID);
  }, [arrived, loaded, cast]);

  useEffect(() => {
    if (arrived && loaded) emanata.current?.update(vouched);
  }, [arrived, loaded, vouched]);

  const spots = useMemo(() => bySpot(events ?? []), [events]);

  // The other views are only for the plain map, not while picking a spot on it.
  const shownView = stage === "play" ? mapView : "town";
  useEffect(() => {
    if (!arrived || !world.current) return;
    world.current.look(shownView);
    if (emanata.current) emanata.current.wide = shownView === "places";
  }, [arrived, shownView]);

  useEffect(() => {
    if (!arrived || !world.current) return;
    world.current.people.web.pairs = pairs;
    world.current.people.web.shown = webbed && stage === "play";
  }, [arrived, pairs, webbed, stage]);

  // No use staying with someone who can't be seen.
  useEffect(() => {
    if (shownView === "places" && !webbed && followed) world.current?.camera.stop();
  }, [shownView, webbed, followed]);

  // Tapping someone picks out their own lines.
  const litId = tappedId ?? followed?.id;
  useEffect(() => {
    if (arrived && world.current) world.current.people.web.lit = litId;
  }, [arrived, litId]);

  useEffect(() => {
    if (!arrived || !loaded) return;
    const events = spots.filter(({ events }) => events.some(({ away }) => !away));
    // Only the visitor's own, and home is the rough spot that's kept, never the real one.
    const mine = me ? [{ at: me.home, open: true, reach: HOME }, { at: me.favorite, open: true, reach: FAVORITE }] : [];
    world.current?.places.update([...vouched.map(({ at, kind }) => ({ at, open: kind === "green" })), ...events.map(({ at }) => ({ at })), ...mine]);
  }, [arrived, loaded, vouched, spots, me]);

  // Real buses, trains and planes, for people with an invite.
  useEffect(() => {
    if (!arrived || !invite) return;
    world.current?.traffic.expect();
    return watchTraffic(invite, (reports) => world.current?.traffic.report(reports));
  }, [arrived, invite]);

  // The camera only wanders on the opening screen and the plain map.
  useEffect(() => {
    const camera = world.current?.camera;
    if (!ready || !camera) return;
    camera.allow(stage === "welcome" || (stage === "play" && mapView === "town" && !webbed && !panel && !box && !menu && !typing && !searching && !here && !cardId));
    if (stage === "welcome") camera.begin();
    else if (stage !== "play") camera.stop();
  }, [ready, stage, panel, box, menu, typing, searching, here, cardId, mapView, webbed]);

  useEffect(() => {
    if (!tappedId) return;
    const timer = window.setTimeout(() => setTappedId(undefined), TAP_LINE);
    return () => window.clearTimeout(timer);
  }, [tappedId]);

  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => setHint(undefined), HINT_TIME);
    return () => window.clearTimeout(timer);
  }, [hint]);

  const picked = useMemo(() => events?.find(({ id }) => panel && id === pickedId), [events, panel, pickedId]);

  // The sign that was tapped. Only one that several events share needs a list.
  const spot = panel ? spots.find(({ key, events }) => key === spotKey && events.length > 1) : undefined;

  useEffect(() => {
    if (!ready) return;
    const open = picked ? spots.find(({ events }) => events.includes(picked)) : spot;
    // An open event has its own name on the sign.
    markers.current?.update(spots.map((each) => (picked && each === open ? { ...each, lead: picked } : each)), open?.key);
  }, [ready, spots, spot, picked]);

  // Whoever is at something that's on now stands around there. Opening an event
  // shows who's going. If hardly anyone is, a neighbor or two stands in.
  useEffect(() => {
    const crowd = world.current?.crowd;
    if (!ready || !crowd) return;
    const places = new Map<string, Flat>();
    for (const { at, events } of spots) {
      const there = [...new Set(events.filter((event) => isOn(event)).flatMap((event) => event.there))];
      there.forEach((id, i) => places.set(id, placeInRing(at, i, there.length)));
    }
    const guests = new Map<string, Flat>();
    if (picked?.at) {
      const { at, there } = picked;
      const spare = crew.map(({ id }) => id).filter((id) => !there.includes(id));
      const ids = [...there, ...spare.slice(0, Math.max(0, LEAST_GUESTS - there.length))];
      ids.forEach((id, i) => guests.set(id, placeInRing(at, i, ids.length)));
    }
    crowd.gather(new Map([...places, ...guests]), !gathered.current);
    const guestList = picked && [picked.id, ...guests.keys()].join();
    if (guestList !== summonedFor.current) crowd.summon(guests);
    summonedFor.current = guestList;
    gathered.current = true;
  }, [ready, spots, picked, cast]);

  const lookAt = (event?: TownEvent) => {
    setHere(undefined);
    if (!event?.at) return;
    // Leaves room for the panel: beside it, or above it on a phone.
    const narrow = window.innerWidth <= 560;
    world.current?.camera.stop();
    world.current?.map.flyTo({ center: event.at, zoom: event.away ? FOG_ZOOM : EVENT_ZOOM, offset: narrow ? [0, -window.innerHeight * 0.2] : [-160, 0] });
  };
  /** Opens everything that's on, everything at one spot, or one event. */
  const showEvents = ({ spot: key, id, mood }: { spot?: string; id?: string; mood?: Mood } = {}) => {
    setMenu(undefined);
    setMood(mood);
    setPanel(true);
    setSpotKey(key);
    setPickedId(id);
    lookAt(events?.find((event) => event.id === id) ?? spots.find((spot) => spot.key === key)?.lead);
  };
  const tapSign = (key: string) => {
    const only = spots.find((spot) => spot.key === key)?.events;
    showEvents(only?.length === 1 ? { id: only[0].id } : { spot: key });
  };
  const pickSpot = useRef<(key: string) => void>(tapSign);
  pickSpot.current = tapSign;

  // People can be poked and thrown on the plain map only.
  useEffect(() => {
    if (ready && world.current) world.current.hands.allowed = stage === "play";
  }, [ready, stage]);

  // Tapping the map picks a spot.
  useEffect(() => {
    const map = world.current?.map;
    if (!ready || !map) return;
    const tap = ({ lngLat }: { lngLat: { lng: number; lat: number } }) => {
      if (stage !== "home" && stage !== "favorite") return;
      const spot: LngLat = [lngLat.lng, lngLat.lat];
      setOutside(!isClear(spot));
      if (!isClear(spot)) return;
      setDraft((now) => ({ ...now, [stage]: stage === "home" ? blurHome(spot) : spot }));
    };
    map.on("click", tap);
    return () => void map.off("click", tap);
  }, [ready, stage]);

  const pickedSpot = stage === "home" ? draft.home : stage === "favorite" ? draft.favorite : undefined;
  useEffect(() => {
    if (ready) world.current?.showCircle(pickedSpot, stage === "home" ? HOME_RADIUS : FAVORITE_RADIUS);
  }, [ready, pickedSpot, stage]);

  const startPicking = useCallback((next: Draft) => {
    setDraft(next);
    setOutside(false);
    setStage("home");
    world.current?.map.flyTo(WHOLE_CITY);
  }, []);

  const moveIn = (person: Person) => {
    save(person);
    // Someone new says who they know first, if there's anyone to know.
    if (!me && words && friends?.length) return setStage("know");
    setStage("play");
    setToFollow(MY_ID);
  };

  // Once they're really on the map, go see them.
  const [toFollow, setToFollow] = useState<string>();
  useEffect(() => {
    const walker = toFollow && world.current?.crowd.walkers.find(({ person }) => person.id === toFollow);
    if (!walker) return;
    setToFollow(undefined);
    setHere(undefined);
    if (walker.isMe) setSaying("shown");
    // They can't be seen in the other view.
    if (!webbed) setMapView("town");
    world.current?.camera.followWalker(walker);
  }, [toFollow, cast, webbed]);

  const finishMaker = (name: string, look: Look) => {
    if (me) moveIn({ ...me, name, look });
    else startPicking({ id: MY_ID, name, look });
  };

  const finishPicking = () => {
    const { id, name, look, home, favorite } = draft;
    if (stage === "home") {
      setOutside(false);
      setStage("favorite");
    } else if (id && name && look && home && favorite) moveIn({ id, name, look, home, favorite, says: me?.says });
  };

  const goTo = (id: string) => {
    // In a big town, they may not be out today.
    if (id !== MY_ID) seek(id);
    setToFollow(id);
  };
  const findMe = () => goTo(MY_ID);

  const say = (says: string) => {
    if (!me) return;
    save({ ...me, says });
    // Close enough to see the bubble.
    findMe();
  };

  const closeCard = useCallback(() => setHere(undefined), []);
  const closePerson = useCallback(() => setCardId(undefined), []);
  const closeBox = useCallback(() => setBox(undefined), []);

  /** Opens a menu and closes any other, with a small tick in the hand on phones that have one. */
  const toggle = (which: Menu) => {
    navigator.vibrate?.(12);
    setHere(undefined);
    setSaying(undefined);
    setCardId(undefined);
    setMenu(menu === which ? undefined : which);
  };
  const openBox = (which: typeof box) => {
    setMenu(undefined);
    setBox(which);
  };
  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === "Escape" && setMenu(undefined);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  // Leaving the plain map folds them up.
  useEffect(() => setMenu(undefined), [stage, searching]);

  /** For someone without a character who wants to do more than look. */
  const needCharacter = () => {
    setMakerTab(undefined);
    setStage(mayClaim ? "who" : "maker");
  };
  const card = everyone.find(({ id }) => id === cardId);
  // The line at the bottom: whoever was tapped, or the camera is following.
  const shown = everyone.find(({ id }) => id === (tappedId ?? followed?.id));
  const line = shown && (shown.id === MY_ID ? "There you are" : sayTie(shown, everyone) ?? (tappedId ? undefined : `Following ${shown.name}`));

  const favoriteName = draft.favorite && namedPlace(draft.favorite)?.name;

  return (
    <main className="city" data-stage={stage} data-wandering={(wandering && !menu) || undefined} data-panel={panel || undefined}>
      <div ref={container} className="city-map" aria-label="Map of Portland, Oregon" />
      {weather && stage !== "maker" && <WeatherSky weather={weather} />}

      <h1 className="wordmark">
        <Logo />
      </h1>

      {stage === "welcome" && status !== "failed" && (
        <div className="welcome">
          {inviter && (
            <div className="welcome-from">
              <Heads people={[inviter]} />
              {inviter.name} saved you a spot
            </div>
          )}
          <button type="button" className="gold big" disabled={!ready || arriving} onClick={() => setStage("maker")}>
            {!ready ? "Sketching the city…" : arriving ? "Finding you…" : "Create your character"}
          </button>
          {invited && <button type="button" disabled={!ready} onClick={() => setStage("who")}>I already have one</button>}
          <button type="button" disabled={!ready} onClick={() => setStage("play")}>Just look around</button>
        </div>
      )}

      {stage === "who" && (
        <WhoAreYou
          friends={friends}
          locked={friends !== undefined && !mayClaim}
          onClaim={async (friend) => {
            await claim(friend);
            setStage("play");
            setToFollow(MY_ID);
          }}
          onNew={() => setStage("maker")}
          onCancel={() => setStage(me ? "play" : "welcome")}
        />
      )}

      {stage === "maker" && (
        <Maker
          start={me}
          action={me ? "Save" : "Next"}
          onDone={finishMaker}
          onCancel={() => {
            setStage(me ? "play" : "welcome");
            if (me) findMe();
          }}
          first={makerTab}
        />
      )}

      {stage === "know" && (
        <WhoYouKnow
          friends={friends ?? []}
          inviter={inviter}
          words={words ?? []}
          onDone={(ties, host) => {
            if (ties.length) know(ties);
            if (host) world.current?.crowd.putBeside(MY_ID, host.id);
            setStage("play");
            setToFollow(MY_ID);
          }}
        />
      )}

      {(stage === "home" || stage === "favorite") && (
        <div className="picker" role="status">
          <h2>{stage === "home" ? "Drop yourself near where you live" : "Now tap your favorite place"}</h2>
          <p>
            {outside
              ? "That’s under the clouds. Tap somewhere in the clear."
              : stage === "home"
                ? "Anywhere close is fine. Only a rough circle is kept, never the spot you tapped."
                : (favoriteName ? `${favoriteName}, good pick.` : "Your character will wander here too, and take a balloon between the two.")}
          </p>
          <div className="picker-end">
            <button type="button" onClick={() => setStage(stage === "favorite" ? "home" : me ? "play" : "maker")}>Back</button>
            <button type="button" className="gold" disabled={!pickedSpot} onClick={finishPicking}>
              {stage === "home" ? "This is close enough" : "Move in"}
            </button>
          </div>
        </div>
      )}

      {(stage === "play" || stage === "home" || stage === "favorite") && (
        <div className="dock" data-searching={searching || undefined}>
          {stage === "play" && (
            <RoseMenu
              open={menu === "rose"}
              onToggle={() => toggle("rose")}
              events={events}
              webbed={webbed}
              onWeb={() => {
                navigator.vibrate?.(12);
                setWebbed(!webbed);
              }}
              onEvents={(mood) => showEvents({ mood })}
              onInvite={me && words ? () => openBox("invite") : undefined}
            />
          )}
          <SearchBar
            // Picking a spot is about places. After that, people and events count too.
            people={stage === "play" ? everyone : []}
            events={(stage === "play" && events) || NOTHING}
            disabled={!ready}
            around={() => world.current?.map.getCenter().toArray() ?? WHOLE_CITY.center}
            onOpen={setSearching}
            onPerson={goTo}
            onEvent={(id) => showEvents({ id })}
            onPlace={({ name, at, zoom }) => world.current?.visit(name, at, zoom)}
          />
          {stage === "play" && (
            <SignMenu open={menu === "sign"} onToggle={() => toggle("sign")} weather={weather} view={mapView} onView={setMapView} onAbout={() => openBox("about")} onRequest={() => openBox("request")} />
          )}
        </div>
      )}

      {stage === "play" && !panel && (
        <div className="corner">
          {me ? (
            <NameCard
              me={me}
              open={menu === "card"}
              onToggle={() => toggle("card")}
              onMaker={(tab) => {
                setMakerTab(tab);
                setStage("maker");
              }}
              onSay={() => {
                setMenu(undefined);
                setSaying("typing");
              }}
              onMove={() => startPicking(me)}
              onElsewhere={words && (() => openBox("device"))}
              onNotMe={mayClaim ? () => setStage("who") : undefined}
            />
          ) : (
            <button type="button" className="portrait" onClick={needCharacter}>Create your character</button>
          )}
        </div>
      )}

      {stage === "play" && panel && (
        <EventsPanel
          events={events}
          spot={spot}
          picked={picked}
          mood={mood}
          real={invited}
          waiting={waiting}
          people={everyone}
          onPick={(id) => showEvents({ spot: spot?.key, id, mood })}
          onBack={() => showEvents(picked ? { spot: spot?.key, mood } : {})}
          onGo={me ? go : undefined}
          onNeedCharacter={() => {
            setPanel(false);
            needCharacter();
          }}
          onClose={() => setPanel(false)}
        />
      )}

      {stage === "play" && here && world.current && (
        <PlaceCard
          key={`${here.title} ${here.asked?.name} ${here.at}`}
          map={world.current.map}
          here={here}
          vouched={vouched}
          people={everyone}
          note={!invited ? "Without an invite link, only you can see this." : vouchesWait ? "Friends will see it once the Sheet’s script is updated." : undefined}
          onVouch={me ? vouch : undefined}
          onNeedCharacter={() => {
            setHere(undefined);
            needCharacter();
          }}
          onClose={closeCard}
        />
      )}

      {stage === "play" && box === "request" && <RequestBox invite={invite} me={me} onClose={closeBox} />}
      {stage === "play" && box === "about" && <AboutBox onClose={closeBox} />}

      {stage === "play" && me && invite && (box === "invite" || box === "device") && <LinkBox me={me} invite={invite} kind={box} onClose={closeBox} />}

      {card?.near && stage === "play" && !panel && !box && !searching && !here && (
        <PersonCard key={card.id} person={card} everyone={everyone} words={words ?? []} onKnow={me && words ? (tie) => know([tie]) : undefined} onClose={closePerson} />
      )}

      {me && saying && !searching && stage === "play" && !panel && !box && (
        <SayBox
          key={me.says ?? ""}
          says={me.says}
          autoFocus={saying === "typing"}
          note={!invited ? "Without an invite link, only you can see this." : mute ? "Friends will see it once the Sheet’s script is updated." : undefined}
          onSay={say}
          onEdit={() => setStage("maker")}
          onTyping={setTyping}
        />
      )}

      {/* Kept here all along, to catch Chrome's offer whenever it comes. */}
      <HomeScreenTip shown={me !== undefined && ready && stage === "play" && !saying && !panel && !box && !menu && !searching && !card && !shown && trouble === "ok"} />

      {shown && line && !card && !saying && !searching && stage === "play" && !panel && !here && !box && !menu &&
        (shown.near ? (
          <button type="button" className="following" data-stays onClick={() => setCardId(shown.id)}>{line}</button>
        ) : (
          <p className="following">{line}</p>
        ))}

      {hint && !card && !menu && stage === "play" && !panel && !box && !searching && (
        <p className="tap-hint" style={{ "--x": `${hint.x}px`, "--y": `${hint.y}px` } as CSSProperties}>Double tap for settings</p>
      )}

      {trouble !== "ok" && (stage === "play" || stage === "welcome") && (
        <div className="trouble" role="status">
          <p>{TROUBLES[trouble]}</p>
          {trouble === "unreachable" && <button type="button" onClick={retry}>Try again</button>}
          <button type="button" onClick={dismiss}>OK</button>
        </div>
      )}

      {status === "loading" && stage !== "welcome" && <p className="notice" role="status">Sketching the city…</p>}
      {status === "failed" && (
        <div className="notice" role="alert">
          <p>The map couldn’t load. Check your connection, then try again.</p>
          <button type="button" onClick={() => window.location.reload()}>Try again</button>
        </div>
      )}
    </main>
  );
}
