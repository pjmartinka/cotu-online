"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EventMarkers } from "../events/EventMarkers";
import type { GameSigns } from "../games/GameSigns";
import { type TownEvent, isOn } from "../events/events";
import { FOG_ZOOM } from "../events/faraway";
import { bySpot } from "../events/spots";
import { START } from "../map/camera";
import { isClear, namedPlace } from "../map/cityEdge";
import type { World } from "../map/createMap";
import { type Flat, type LngLat, toMeters } from "../map/ground";
import { CITY } from "../map/sources";
import type { Here } from "../map/WhatsHere";
import type { MapStatus } from "../map/types";
import { type Person, crew } from "../people/crew";
import type { Look } from "../people/look";
import { HOME_RADIUS, MY_ID, blurHome } from "../people/me";
import { useTown } from "../town/useTown";
import type { Emanata } from "../vouches/Emanata";
import { watchTraffic } from "../traffic/feed";
import { AboutBox } from "./AboutBox";
import { EventsPanel } from "./EventsPanel";
import { HomeScreenTip } from "./HomeScreenTip";
import { Logo } from "./Logo";
import { Maker } from "./Maker";
import { PersonPicture } from "./PersonPicture";
import { RequestBox } from "./RequestBox";
import { SayBox } from "./SayBox";
import { SearchBar } from "./SearchBar";
import { WeatherCorner, WeatherSky, useWeather } from "./WeatherSky";
import { WhoAreYou } from "./WhoAreYou";
import "maplibre-gl/dist/maplibre-gl.css";
import "./CityMap.css";

// It needs the map library, which only works inside a browser.
const PlaceCard = dynamic(() => import("./PlaceCard").then((all) => all.PlaceCard), { ssr: false });

/** Opening screen, "which one is you?", character maker, picking two spots, then the map itself. */
type Stage = "welcome" | "who" | "maker" | "home" | "favorite" | "play";
type Draft = Partial<Person>;

const WHOLE_CITY = { center: [-122.665, 45.53] as LngLat, zoom: 11.9 };
const LEAST_GUESTS = 2;
const FAVORITE_RADIUS = 130;
const EVENT_ZOOM = 16.7;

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
  full: "The town is full, so your character is only on this device.",
};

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
  const { loaded, me, save, claim, invite, friends, everyone, mute, events, go, vouched, vouch, vouchesWait, waiting, trouble, retry, dismiss } = useTown();
  const invited = invite !== undefined;
  const weather = useWeather();
  const [panel, setPanel] = useState(false);
  const [pickedId, setPickedId] = useState<string>();
  const [spotKey, setSpotKey] = useState<string>();
  /** The box in the middle of the screen, when one is open. */
  const [box, setBox] = useState<"request" | "about">();
  /** The box for giving my character something to say, when it's open. */
  const [saying, setSaying] = useState<"shown" | "typing">();
  const [typing, setTyping] = useState(false);
  const [searching, setSearching] = useState(false);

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
      made.hands.onTap = (walker) => {
        setSaying(walker.isMe ? "shown" : undefined);
        setHere(undefined);
      };
      // Only reached when nobody was tapped.
      made.map.on("click", () => setSaying(undefined));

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
    if (loaded) setStage((now) => (now === undefined || now === "play" ? (known ? "play" : "welcome") : now));
  }, [loaded, known]);

  useEffect(() => {
    if (arrived && loaded) world.current?.crowd.setPeople(everyone, MY_ID);
  }, [arrived, loaded, everyone]);

  useEffect(() => {
    if (arrived && loaded) emanata.current?.update(vouched);
  }, [arrived, loaded, vouched]);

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
    camera.allow(stage === "welcome" || (stage === "play" && !panel && !box && !typing && !searching && !here));
    if (stage === "welcome") camera.begin();
    else if (stage !== "play") camera.stop();
  }, [ready, stage, panel, box, typing, searching, here]);

  const picked = useMemo(() => events?.find(({ id }) => panel && id === pickedId), [events, panel, pickedId]);

  const spots = useMemo(() => bySpot(events ?? []), [events]);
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
  }, [ready, spots, picked, everyone]);

  const lookAt = (event?: TownEvent) => {
    setHere(undefined);
    if (!event?.at) return;
    // Leaves room for the panel: beside it, or above it on a phone.
    const narrow = window.innerWidth <= 560;
    world.current?.camera.stop();
    world.current?.map.flyTo({ center: event.at, zoom: event.away ? FOG_ZOOM : EVENT_ZOOM, offset: narrow ? [0, -window.innerHeight * 0.2] : [-160, 0] });
  };
  /** Opens everything that's on, everything at one spot, or one event. */
  const showEvents = ({ spot: key, id }: { spot?: string; id?: string } = {}) => {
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
    setStage("play");
    setToFollow(true);
  };

  // Once the new character is really on the map, go see them.
  const [toFollow, setToFollow] = useState(false);
  useEffect(() => {
    const walker = toFollow && world.current?.crowd.walkers.find((w) => w.isMe);
    if (!walker) return;
    setToFollow(false);
    setSaying("shown");
    world.current?.camera.follow(walker);
  }, [toFollow, everyone]);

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
    const walker = world.current?.crowd.walkers.find(({ person }) => person.id === id);
    if (!walker) return;
    setHere(undefined);
    if (walker.isMe) setSaying("shown");
    world.current?.camera.follow(walker);
  };
  const findMe = () => goTo(MY_ID);

  const say = (says: string) => {
    if (!me) return;
    save({ ...me, says });
    // Close enough to see the bubble.
    findMe();
  };

  const closeCard = useCallback(() => setHere(undefined), []);
  const closeBox = useCallback(() => setBox(undefined), []);

  const favoriteName = draft.favorite && namedPlace(draft.favorite)?.name;

  return (
    <main className="city" data-stage={stage} data-wandering={wandering || undefined} data-panel={panel || undefined}>
      <div ref={container} className="city-map" aria-label="Map of Portland, Oregon" />
      {weather && stage !== "maker" && <WeatherSky weather={weather} />}

      <h1 className="wordmark">
        <Logo />
      </h1>

      {stage === "welcome" && status !== "failed" && (
        <div className="welcome">
          <button type="button" className="gold big" disabled={!ready} onClick={() => setStage("maker")}>
            {ready ? "Create your character" : "Sketching the city…"}
          </button>
          {invited && <button type="button" disabled={!ready} onClick={() => setStage("who")}>I already have one</button>}
          <button type="button" disabled={!ready} onClick={() => setStage("play")}>Just look around</button>
        </div>
      )}

      {stage === "who" && (
        <WhoAreYou
          friends={friends}
          onClaim={(friend) => {
            claim(friend);
            setStage("play");
            setToFollow(true);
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
          onCancel={() => setStage(me ? "play" : "welcome")}
          onMove={me && ((name, look) => startPicking({ ...me, name, look }))}
          onNotMe={me && invited ? () => setStage("who") : undefined}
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
            <button type="button" onClick={() => setStage(stage === "home" ? "maker" : "home")}>Back</button>
            <button type="button" className="gold" disabled={!pickedSpot} onClick={finishPicking}>
              {stage === "home" ? "This is close enough" : "Move in"}
            </button>
          </div>
        </div>
      )}

      {(stage === "play" || stage === "home" || stage === "favorite") && (
        <div className="dock" data-searching={searching || undefined}>
          <SearchBar
            // Picking a spot is about places. After that, people count too.
            people={stage === "play" ? everyone : []}
            disabled={!ready}
            around={() => world.current?.map.getCenter().toArray() ?? WHOLE_CITY.center}
            onOpen={setSearching}
            onPerson={goTo}
            onPlace={({ name, at, zoom }) => world.current?.visit(name, at, zoom)}
          />
          {stage === "play" && (
            <button type="button" className="round" aria-label="Request a feature" title="Request a feature" onClick={() => setBox("request")}>
              <svg className="bulb" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 17c0-2.4-3.4-3.6-3.4-7.6a6.4 6.4 0 0 1 12.8 0c0 4-3.4 5.2-3.4 7.6z" />
                <path d="M9.4 20h5.2M10.6 22.6h2.8" />
              </svg>
            </button>
          )}
          {stage === "play" && me && (
            <button type="button" className="round" aria-label="Say something" title="Say something" disabled={!ready} aria-expanded={saying !== undefined} onClick={() => setSaying(saying ? undefined : "typing")}>
              <svg className="chat" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3.5c5.4 0 9.5 3 9.5 7.200s-4.100 7.200-9.5 7.200c-1 0-2-.1-2.900-.3L4.5 21l.9-4.800c-1.800-1.300-2.900-3.200-2.900-5.5 0-4.200 4.100-7.200 9.5-7.200z" />
                <path d="M7.800 10.800h.01M12 10.800h.01M16.200 10.800h.01" />
              </svg>
            </button>
          )}
          {stage === "play" && <button type="button" disabled={!ready} aria-expanded={panel} onClick={() => (panel ? setPanel(false) : showEvents())}>What’s on</button>}
        </div>
      )}

      {stage === "play" && !panel && (
        <div className="corner">
          <button type="button" className="portrait" disabled={me && !ready} onClick={() => (me ? findMe() : setStage(invited ? "who" : "maker"))}>
            {me ? <PersonPicture look={me.look} width={56} height={58} crop="head" /> : null}
            <span>{me ? me.name : "Create your character"}</span>
          </button>
          <div className="corner-row">
            <button type="button" className="round about-button" aria-label="About this place" title="About this place" onClick={() => setBox("about")}>?</button>
            {weather && <WeatherCorner weather={weather} />}
          </div>
        </div>
      )}

      {stage === "play" && panel && (
        <EventsPanel
          events={events}
          spot={spot}
          picked={picked}
          real={invited}
          waiting={waiting}
          people={everyone}
          onPick={(id) => showEvents({ spot: spot?.key, id })}
          onBack={() => showEvents(picked && spot ? { spot: spot.key } : {})}
          onGo={me ? go : undefined}
          onNeedCharacter={() => {
            setPanel(false);
            setStage(invited ? "who" : "maker");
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
            setStage(invited ? "who" : "maker");
          }}
          onClose={closeCard}
        />
      )}

      {stage === "play" && box === "request" && <RequestBox invite={invite} from={me?.name} onClose={closeBox} />}
      {stage === "play" && box === "about" && <AboutBox onClose={closeBox} />}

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
      <HomeScreenTip shown={me !== undefined && ready && stage === "play" && !saying && !panel && !box && !searching && trouble === "ok"} />

      {followed && !saying && !searching && stage === "play" && !panel && <p className="following">{followed.id === MY_ID ? "There you are" : `Following ${followed.name}`}</p>}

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
