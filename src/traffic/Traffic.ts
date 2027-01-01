// Buses, trains, boats and planes: real ones where a live feed has them, and
// made-up ones that keep to a timetable where it doesn't.
import { type Flat, type LngLat, toMeters } from "../map/ground";
import { ontoDeck, roadUnder } from "../map/sketch/models/bridges";
import { ontoVista } from "../map/vistaBend";
import { Path, ease, mix, shuttle, turnBetween } from "./Path";
import { airport } from "./airport";
import { Drawbridges } from "./Drawbridges";
import { type Model, onWheels } from "./drawVehicle";
import lineNames from "./lineNames.json";
import routes from "./routes.json";

export type Vehicle = {
  id: string;
  /** The same for both cars of a train. */
  trip: string;
  /** The route number, or the flight. */
  line?: string;
  model: Model;
  color: string;
  /** What its sign says, for real ones. */
  sign?: string;
  x: number;
  y: number;
  up: number;
  /** Meters up for every meter ahead. */
  rise?: number;
  /** How many meters long it's drawn, if that's not up to the zoom level. */
  long?: number;
  /** Which way it points, in turns of the map: 0 is east, a quarter turn is south. */
  heading: number;
};

/** One real vehicle, as `feed.ts` reports it. */
export type Report = {
  id: string;
  kind: "bus" | "rail" | "plane";
  at: LngLat;
  /** The route, or the flight. */
  name: string;
  sign: string;
  /** Compass direction, 0 for north. */
  bearing?: number;
  /** For planes: meters up, and meters a second. */
  high?: number;
  speed?: number;
};

const LINE_COLORS: Record<string, string> = {
  100: "#2f6fbf", 90: "#cf3a3f", 190: "#eebc2c", 200: "#3c9a57", 290: "#e2752c",
};
const STREETCARS = ["193", "194", "195"];
const BUS = "#3c78c3";
const STREETCAR = "#5aa27a";

const KEEP_RIGHT = 3.5;
const STOP_EVERY = 420; // Meters.
const STOP_FOR = 6; // Seconds.
// How long a real one takes to glide to where it was last seen. A little over
// the time between reports, so it rarely has to wait.
const GLIDE = 24;
const FORGET_AFTER = 90;
const PATIENCE = 20; // Seconds to wait for the first real ones before making some up.
const TOO_FAR = 1800; // It jumps instead of gliding.
const STEEPEST = 0.35; // Meters up or down for every meter ahead, where the map's roads don't quite meet.
const CLIMB = 1; // It can always go this many meters up or down a second, so nobody is stuck halfway.
// Planes fly much lower here than in life, or they'd be off the screen.
const lower = (meters: number) => 90 + Math.min(4500, meters) * 0.07;

type Line = { kind: string; name: string; path: Path };
const lines: Line[] = routes.map(({ kind, name, path }) => ({ kind, name, path: new Path(path.map(([longitude, latitude]) => toMeters(longitude, latitude))) }));
const tracks = lines.filter(({ kind }) => kind === "max" || kind === "streetcar");
const river = lines.find(({ kind }) => kind === "boat")!.path;

/** Meters traveled after so many seconds, with a pause at every stop. */
function withStops(seconds: number, speed: number) {
  const each = STOP_EVERY / speed + STOP_FOR;
  return (Math.floor(seconds / each) + ease((seconds % each) / (each - STOP_FOR))) * STOP_EVERY;
}

const FLEET = { bus: { speed: 11, apart: 2600 }, max: { speed: 15, apart: 4200 }, streetcar: { speed: 9, apart: 2400 } };

/** The made-up ones, always in the same place at the same time for everyone. */
function pretend(kind: keyof typeof FLEET, seconds: number, carLength: number, reach: number): Vehicle[] {
  const { speed, apart } = FLEET[kind];
  return lines.filter((line) => line.kind === kind).flatMap(({ name, path }, route) => {
    const count = Math.max(2, Math.round((path.length * 2) / apart));
    return Array.from({ length: count }, (_, i): Vehicle[] => {
      const meters = withStops(seconds + route * 137, speed) + (i / count) * path.length * 2;
      const id = `${kind} ${name} ${i}`;
      const make = (car: number): Vehicle => ({
        id: `${id} ${car}`,
        trip: id,
        line: name,
        model: kind,
        color: kind === "max" ? LINE_COLORS[name] : kind === "bus" ? BUS : STREETCAR,
        ...shuttle(path, meters - car * carLength + path.length * 2, KEEP_RIGHT, reach),
        up: 0,
      });
      return kind === "max" ? [make(0), make(1)] : [make(0)];
    }).flat();
  });
}

/** Low boats go up and down the river. The ones that need a bridge to open are in `Drawbridges.ts`. The free ship
 * feeds need a contact address sent with each request, so these are all made up. */
function boats(seconds: number): Vehicle[] {
  const fleet: [Model, string, number, number, number, number][] = [
    // The kind, its color, its length, its speed, where it starts, and which side it keeps to. All a bit bigger than life.
    ["tug", "#2f5d46", 42, 3.4, 9800, 66],
    ["dragonBoat", "#d63a3f", 38, 6, 7100, 44],
    ["dragonBoat", "#f3cf4a", 38, 6.3, 7000, 64],
  ];
  return fleet.map(([model, color, long, speed, start, side], i) => ({ id: `boat ${i}`, trip: `boat ${i}`, model, color, long, up: 0, ...shuttle(river, start + seconds * speed, side, 40) }));
}

/** A real one, gliding from where it was drawn to where it was last seen. */
type Seen = {
  report: Report;
  from: Flat;
  to: Flat;
  since: number;
  /** Which way it was drawn before, and which way it points at the end. */
  was: number;
  heading: number;
  track?: { path: Path; from: number; to: number; forward: boolean };
};

export class Traffic {
  vehicles: Vehicle[] = [];
  readonly bridges = new Drawbridges(river);
  /** The trip someone tapped. */
  picked?: string;
  private seen = new Map<string, Seen>();
  /** When a real plane was last heard from. */
  private lastPlane = 0;
  /** Until when to hold off on made-up buses and trains. It's forever once real ones have been here. */
  private realUntil = 0;
  private reach = 10;
  /** Where each bus and train was a moment ago, so it never hops from one height to another. */
  private before = new Map<string, { x: number; y: number; up: number; now: number }>();

  /** Real ones are on their way. */
  expect() {
    this.realUntil = Math.max(this.realUntil, Date.now() / 1000 + PATIENCE);
  }

  /** Takes in the latest from the live feed. */
  report(reports: Report[], now = Date.now() / 1000) {
    for (const report of reports) {
      if (report.kind === "plane") this.lastPlane = now;
      else this.realUntil = Infinity;
      const known = this.seen.get(report.id);
      const to = toMeters(...report.at);
      const here = known && this.spot(known, now);
      const from: Flat = here && Math.hypot(here.x - to[0], here.y - to[1]) < TOO_FAR ? [here.x, here.y] : to;
      const moved = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const said = report.bearing === undefined ? undefined : ((report.bearing - 90) * Math.PI) / 180;
      const heading = said ?? (moved > 25 ? Math.atan2(to[1] - from[1], to[0] - from[0]) : (known?.heading ?? 0));
      const track = report.kind === "rail" ? alongTrack(from, to, heading) : undefined;
      this.seen.set(report.id, { report, from, to, since: now, was: here?.heading ?? heading, heading, track });
    }
  }

  private spot(seen: Seen, now: number, behind = 0) {
    const { report, from, to, since, was, heading, track } = seen;
    const age = now - since;
    // Nothing swings around all at once.
    const turn = (way: number) => was + turnBetween(was, way) * ease(age / 3);
    if (report.kind === "plane") {
      // Planes keep going the way they were headed, while easing over to that line.
      const over = ease(age / 4);
      const far = (report.speed ?? 0) * age;
      return { x: mix(from[0], to[0], over) + Math.cos(heading) * far, y: mix(from[1], to[1], over) + Math.sin(heading) * far, heading: turn(heading) };
    }
    const t = Math.min(1, age / GLIDE);
    if (track) {
      const there = track.path.ride(mix(track.from, track.to, t) + (track.forward ? -behind : behind), this.reach);
      return { ...there, heading: track.forward ? there.heading : there.heading + Math.PI };
    }
    const curve = bend(from, was, to, heading, t);
    const way = turn(curve.heading ?? heading);
    return { x: curve.x - Math.cos(way) * behind, y: curve.y - Math.sin(way) * behind, heading: way };
  }

  /** The height of the road, or partway there if that's too far from where it just was. */
  private smoothly(id: string, [x, y]: Flat, road: { up: number; rise: number }, now: number) {
    const was = this.before.get(id);
    const moved = was ? Math.hypot(x - was.x, y - was.y) : 0;
    const seconds = was ? now - was.now : 0;
    const next = { x, y, up: road.up, now };
    this.before.set(id, next);
    // After a pause or a big jump, it just starts from the road.
    if (!was || seconds < 0 || seconds > 2 || moved > 60) return road;
    const most = moved * STEEPEST + seconds * CLIMB;
    next.up = Math.min(was.up + most, Math.max(was.up - most, road.up));
    return next.up === road.up ? road : { up: next.up, rise: 0 };
  }

  /** Works out where everything is right now. Trains have two cars. Those and flying planes are drawn this many meters long. */
  update(carLength: number, planeLength: number, now = Date.now() / 1000) {
    // The timetable starts over every day. Smaller numbers are more exact.
    const seconds = now % 86400;
    this.reach = Math.min(16, Math.max(8, carLength / 4));
    const { reach } = this;
    const all: Vehicle[] = [
      ...(now < this.realUntil ? [] : [...pretend("bus", seconds, 0, reach), ...pretend("max", seconds, carLength, reach), ...pretend("streetcar", seconds, 0, reach)]),
      // Made-up ones stay on the ground while there are real ones in the air.
      ...airport(seconds, planeLength).filter(({ up }) => up === 0 || now - this.lastPlane > FORGET_AFTER),
      ...boats(seconds),
    ];
    for (const [id, seen] of this.seen) {
      if (now - seen.since > FORGET_AFTER) {
        this.seen.delete(id);
        continue;
      }
      const { kind, name, sign, high = 0 } = seen.report;
      const spot = this.spot(seen, now);
      const model = kind === "plane" ? "plane" : kind === "bus" ? "bus" : STREETCARS.includes(name) ? "streetcar" : "max";
      const color = model === "max" ? (LINE_COLORS[name] ?? BUS) : model === "streetcar" ? STREETCAR : BUS;
      const one = { id, trip: id, line: name, model, color, sign, ...spot, up: kind === "plane" ? lower(high) : 0 } as const;
      all.push(one);
      if (model === "max") all.push({ ...one, ...this.spot(seen, now, carLength), id: `${id} 1` });
    }
    this.bridges.update(now, all, carLength);
    all.push(...this.bridges.ships());
    for (const vehicle of all) {
      if (!onWheels(vehicle.model)) continue;
      const vista = vehicle.model === "bus" ? ontoVista([vehicle.x, vehicle.y], vehicle.heading) : undefined;
      if (vista) vehicle.heading += vista.turn;
      const [x, y] = vista?.spot ?? ontoDeck([vehicle.x, vehicle.y], vehicle.heading);
      Object.assign(vehicle, { x, y }, this.smoothly(vehicle.id, [x, y], roadUnder([x, y], vehicle.heading, carLength / 2), now));
    }
    if (this.before.size > all.length * 2) for (const [id, was] of this.before) if (was.now !== now) this.before.delete(id);
    this.vehicles = all;
  }
}

/** Such as "14 Hawthorne/Foster". Nothing for boats, or planes that don't give a flight. */
export function lineName({ line, model }: Vehicle): string | undefined {
  if (!line) return undefined;
  return model === "plane" ? `Flight ${line}` : ((lineNames as Record<string, string>)[line] ?? `Line ${line}`);
}

/** The street or track a line follows, if it's one of those in routes.json. */
export const lineRoute = ({ line }: Vehicle) => routes.find(({ kind, name }) => kind !== "boat" && name === line)?.path as LngLat[] | undefined;

/** A curve from one spot to another that leaves and arrives in the right directions, the way a turn at a corner would. */
function bend(from: Flat, leaving: number, to: Flat, arriving: number, t: number): { x: number; y: number; heading?: number } {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const far = Math.hypot(dx, dy);
  if (far < 8) return { x: mix(from[0], to[0], t), y: mix(from[1], to[1], t) };
  // Less pull when that direction makes little sense, or it would loop around.
  const pull = (way: number): Flat => {
    const size = Math.max(0, Math.cos(way) * dx + Math.sin(way) * dy);
    return [Math.cos(way) * size, Math.sin(way) * size];
  };
  const [a, b] = [pull(leaving), pull(arriving)];
  const at = (i: 0 | 1) => from[i] + a[i] * (t - 2 * t * t + t ** 3) + [dx, dy][i] * (3 * t * t - 2 * t ** 3) + b[i] * (t ** 3 - t * t);
  const speed = (i: 0 | 1) => a[i] * (1 - 4 * t + 3 * t * t) + [dx, dy][i] * 6 * (t - t * t) + b[i] * (3 * t * t - 2 * t);
  const [sx, sy] = [speed(0), speed(1)];
  return { x: at(0), y: at(1), heading: Math.hypot(sx, sy) > far * 0.05 ? Math.atan2(sy, sx) : undefined };
}

/** The stretch of track between two spots, if both are on the same line. */
function alongTrack(from: Flat, to: Flat, heading: number) {
  for (const { path } of tracks) {
    const [a, b] = [path.nearest(from), path.nearest(to)];
    if (a.away < 60 && b.away < 60 && Math.abs(b.along - a.along) < 2000) {
      const forward = Math.abs(b.along - a.along) > 60 ? b.along > a.along : Math.abs(turnBetween(path.ride(b.along, 8).heading, heading)) < Math.PI / 2;
      return { path, from: a.along, to: b.along, forward };
    }
  }
  return undefined;
}
