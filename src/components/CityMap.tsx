"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EventMarkers } from "../events/EventMarkers";
import { type TownEvent, comingUp, isOn } from "../events/events";
import { loadGoing, withAnswer } from "../events/going";
import { START } from "../map/camera";
import { inPortland, namedPlace } from "../map/cityEdge";
import type { World } from "../map/createMap";
import { type Flat, type LngLat, toMeters } from "../map/ground";
import { CITY } from "../map/sources";
import type { MapStatus } from "../map/types";
import { type Person, crew } from "../people/crew";
import type { Look } from "../people/look";
import { HOME_RADIUS, MY_ID, blurHome, loadMe, saveMe } from "../people/me";
import { EventsPanel } from "./EventsPanel";
import { Logo } from "./Logo";
import { Maker } from "./Maker";
import { PersonPicture } from "./PersonPicture";
import "maplibre-gl/dist/maplibre-gl.css";
import "./CityMap.css";

/** Opening screen, character maker, picking two spots, then the map itself. */
type Stage = "welcome" | "maker" | "home" | "favorite" | "play";
type Draft = Partial<Person>;

const WHOLE_CITY = { center: [-122.665, 45.53] as LngLat, zoom: 11.9 };
const FAVORITE_RADIUS = 130;
const EVENT_ZOOM = 16.7;

/** People at an event stand around it in a loose ring. */
function placeInRing([longitude, latitude]: LngLat, i: number, count: number): Flat {
  const [x, y] = toMeters(longitude, latitude);
  const angle = (i / count) * Math.PI * 2 + 0.6;
  const size = 14 + count * 3;
  return [x + Math.cos(angle) * size, y + Math.sin(angle) * size];
}

export function CityMap() {
  const container = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
  const [status, setStatus] = useState<MapStatus>("loading");
  const [stage, setStage] = useState<Stage>();
  const [me, setMe] = useState<Person>();
  const [draft, setDraft] = useState<Draft>({});
  const [followed, setFollowed] = useState<Person>();
  const [wandering, setWandering] = useState(false);
  const [outside, setOutside] = useState(false);
  const markers = useRef<EventMarkers | null>(null);
  const gathered = useRef(false);
  const [events, setEvents] = useState<TownEvent[]>([]);
  const [going, setGoing] = useState<Record<string, number>>({});
  const [panel, setPanel] = useState(false);
  const [pickedId, setPickedId] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    const saved = loadMe();
    setMe(saved);
    setStage(saved ? "play" : "welcome");
    setGoing(loadGoing());
    setEvents(comingUp());
    // So things start and finish while the page is open.
    const clock = window.setInterval(() => {
      setEvents(comingUp());
      setGoing((now) => Object.fromEntries(Object.entries(now).filter(([, end]) => end > Date.now())));
    }, 60_000);

    async function start() {
      // Loaded here because the map library only works inside a browser.
      const [{ createWorld }, { EventMarkers }] = await Promise.all([import("../map/createMap"), import("../events/EventMarkers")]);
      if (cancelled || !container.current) return;
      const made = await createWorld(container.current);
      if (cancelled) return made.remove();
      world.current = made;
      made.crowd.setPeople(saved ? [...crew, saved] : crew, MY_ID);
      markers.current = new EventMarkers(made.map, (id) => pickEvent.current(id));
      made.camera.onFollow = (walker) => {
        made.people.followed = walker;
        setFollowed(walker?.person);
        setWandering(made.camera.running);
      };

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
      window.clearInterval(clock);
      markers.current?.remove();
      markers.current = null;
      world.current?.remove();
      world.current = null;
    };
  }, []);

  const ready = status === "ready";

  // The camera only wanders on the opening screen and the plain map.
  useEffect(() => {
    const camera = world.current?.camera;
    if (!ready || !camera) return;
    camera.allow(stage === "welcome" || (stage === "play" && !panel));
    if (stage === "welcome") camera.begin();
    else if (stage !== "play") camera.stop();
  }, [ready, stage, panel]);

  const isGoing = useCallback((event: TownEvent) => me !== undefined && event.id in going, [me, going]);
  const picked = useMemo(() => events.find(({ id }) => panel && id === pickedId), [events, panel, pickedId]);

  useEffect(() => {
    if (!ready) return;
    markers.current?.update(events.map((event) => ({ event, going: isGoing(event), now: isOn(event), picked: event === picked })));
  }, [ready, events, isGoing, picked]);

  // Whoever is going to something that's on now heads over there.
  useEffect(() => {
    const crowd = world.current?.crowd;
    if (!ready || !crowd) return;
    const spots = new Map<string, Flat>();
    for (const event of events.filter((e) => isOn(e))) {
      const ids = [...event.going, ...(isGoing(event) ? [MY_ID] : [])];
      ids.forEach((id, i) => spots.set(id, placeInRing(event.at, i, ids.length)));
    }
    crowd.gather(spots, !gathered.current);
    gathered.current = true;
  }, [ready, events, isGoing]);

  const showEvent = (id?: string) => {
    setPanel(true);
    setPickedId(id);
    const event = events.find((e) => e.id === id);
    if (!event) return;
    // Leaves room for the panel: beside it, or above it on a phone.
    const narrow = window.innerWidth <= 560;
    world.current?.camera.stop();
    world.current?.map.flyTo({ center: event.at, zoom: EVENT_ZOOM, offset: narrow ? [0, -window.innerHeight * 0.2] : [-160, 0] });
  };
  const pickEvent = useRef<(id: string) => void>(showEvent);
  pickEvent.current = showEvent;

  // Tapping the map: picks a spot, or someone to follow.
  useEffect(() => {
    const map = world.current?.map;
    if (!ready || !map) return;
    const tap = ({ lngLat, point }: { lngLat: { lng: number; lat: number }; point: { x: number; y: number } }) => {
      if (stage === "play") {
        const walker = world.current?.people.personAt(point.x, point.y);
        if (walker) world.current?.camera.follow(walker);
        return;
      }
      if (stage !== "home" && stage !== "favorite") return;
      const spot: LngLat = [lngLat.lng, lngLat.lat];
      setOutside(!inPortland(spot));
      if (!inPortland(spot)) return;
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
    saveMe(person);
    setMe(person);
    setStage("play");
    const now = world.current;
    now?.crowd.setPeople([...crew, person], MY_ID);
    const walker = now?.crowd.walkers.find((w) => w.isMe);
    if (now && walker) now.camera.follow(walker);
  };

  const finishMaker = (name: string, look: Look) => {
    if (me) moveIn({ ...me, name, look });
    else startPicking({ id: MY_ID, name, look });
  };

  const finishPicking = () => {
    const { id, name, look, home, favorite } = draft;
    if (stage === "home") {
      setOutside(false);
      setStage("favorite");
    } else if (id && name && look && home && favorite) moveIn({ id, name, look, home, favorite });
  };

  const findMe = () => {
    const walker = world.current?.crowd.walkers.find((w) => w.isMe);
    if (walker) world.current?.camera.follow(walker);
  };

  const favoriteName = draft.favorite && namedPlace(draft.favorite)?.name;

  return (
    <main className="city" data-stage={stage} data-wandering={wandering || undefined} data-panel={panel || undefined}>
      <div ref={container} className="city-map" aria-label="Map of Portland, Oregon" />

      <h1 className="wordmark">
        <Logo />
      </h1>

      {stage === "welcome" && status !== "failed" && (
        <div className="welcome">
          <button type="button" className="gold big" disabled={!ready} onClick={() => setStage("maker")}>
            {ready ? "Create your character" : "Sketching the city…"}
          </button>
          <button type="button" disabled={!ready} onClick={() => setStage("play")}>Just look around</button>
        </div>
      )}

      {stage === "maker" && (
        <Maker
          start={me}
          action={me ? "Save" : "Next"}
          onDone={finishMaker}
          onCancel={() => setStage(me ? "play" : "welcome")}
          onMove={me && ((name, look) => startPicking({ ...me, name, look }))}
        />
      )}

      {(stage === "home" || stage === "favorite") && (
        <div className="picker" role="status">
          <h2>{stage === "home" ? "Drop yourself near where you live" : "Now tap your favorite place"}</h2>
          <p>
            {outside
              ? "That’s under the clouds. Tap somewhere inside Portland."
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
        <div className="dock">
          <button type="button" className="round" aria-label="Zoom out" disabled={!ready} onClick={() => world.current?.map.zoomOut()}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" /></svg>
          </button>
          <button type="button" className="round" aria-label="Zoom in" disabled={!ready} onClick={() => world.current?.map.zoomIn()}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12M10 4v12" /></svg>
          </button>
          {stage === "play" && (
            <button type="button" className="home" disabled={!ready} onClick={() => world.current?.map.flyTo(START)}>Downtown</button>
          )}
          {stage === "play" && me && <button type="button" disabled={!ready} onClick={findMe}>Find me</button>}
        </div>
      )}

      {stage === "play" && !panel && (
        <div className="corner">
          <button type="button" className="portrait" onClick={() => setStage("maker")}>
            {me ? <PersonPicture look={me.look} width={56} height={58} crop="head" /> : null}
            <span>{me ? me.name : "Create your character"}</span>
          </button>
          <button type="button" disabled={!ready} onClick={() => showEvent()}>What’s on</button>
        </div>
      )}

      {stage === "play" && panel && (
        <EventsPanel
          events={events}
          picked={picked}
          me={me}
          isGoing={isGoing}
          onPick={showEvent}
          onAnswer={(event, yes) => setGoing((now) => withAnswer(now, event, yes))}
          onMakeCharacter={() => {
            setPanel(false);
            setStage("maker");
          }}
          onClose={() => setPanel(false)}
        />
      )}

      {followed && stage === "play" && !panel && <p className="following">{followed.id === MY_ID ? "There you are" : `Following ${followed.name}`}</p>}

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
