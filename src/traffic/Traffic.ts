// Buses, trains, boats and planes: real ones where a live feed has them, and
// made-up ones that keep to a timetable where it doesn't.
import { type Flat, type LngLat, toMeters } from "../map/ground";
import { roadHeight } from "../map/sketch/models/bridges";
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
// Planes fly much lower here than in life, or they'd be off the screen.
const lower = (meters: number) => 90 + Math.min(4500, meters) * 0.07;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** From 0 to 1, starting and stopping gently. */
const ease = (t: number) => {
  const part = Math.min(1, Math.max(0, t));
  return part * part * (3 - 2 * part);
};

/** The shortest way round from one heading to another. */
const turnBetween = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** A line along the ground that can be asked for the spot so many meters along. */
class Path {
  readonly points: Flat[];
  readonly far: number[] = [0];
  /** The heading of the part before each point. It keeps counting past a full turn, so it never jumps. */
  private readonly headings: number[] = [0];
  /** All the headings up to each point added up, meter by meter. */
  private readonly turned: number[] = [0];

  constructor(line: number[][]) {
    this.points = line
      .map(([longitude, latitude]) => toMeters(longitude, latitude))
      .filter(([x, y], i, all) => !i || Math.hypot(x - all[i - 1][0], y - all[i - 1][1]) > 0);
    for (let i = 1; i < this.points.length; i++) {
      const [a, b] = [this.points[i - 1], this.points[i]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const before = this.headings[i - 1];
      const heading = before + turnBetween(before, Math.atan2(b[1] - a[1], b[0] - a[0]));
      this.far.push(this.far[i - 1] + long);
      this.headings.push(heading);
      this.turned.push(this.turned[i - 1] + heading * long);
    }
  }

  get length() {
    return this.far[this.far.length - 1];
  }

  at(meters: number): { x: number; y: number; turned: number } {
    let i = this.far.findIndex((far) => far > meters);
    if (i < 1) i = meters <= 0 ? 1 : this.far.length - 1;
    const [a, b] = [this.points[i - 1], this.points[i]];
    const t = (meters - this.far[i - 1]) / (this.far[i] - this.far[i - 1]);
    return { x: mix(a[0], b[0], t), y: mix(a[1], b[1], t), turned: mix(this.turned[i - 1], this.turned[i], t) };
  }

  /**
   * Where something with wheels at both ends would be. They reach this far ahead
   * and behind, so corners come out round, even where a route doubles back.
   */
  ride(meters: number, reach: number) {
    const [from, to] = [Math.max(0, meters - reach), Math.min(this.length, meters + reach)];
    const [a, b] = [this.at(from), this.at(to)];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, heading: (b.turned - a.turned) / (to - from) };
  }

  /** How far along the closest spot is, and how far away. */
  nearest([x, y]: Flat): { along: number; away: number } {
    let best = { along: 0, away: Infinity };
    for (let i = 1; i < this.points.length; i++) {
      const [a, b] = [this.points[i - 1], this.points[i]];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const long = this.far[i] - this.far[i - 1];
      const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / long ** 2));
      const away = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
      if (away < best.away) best = { along: this.far[i - 1] + t * long, away };
    }
    return best;
  }
}

type Line = { kind: string; name: string; path: Path };
const lines: Line[] = routes.map(({ kind, name, path }) => ({ kind, name, path: new Path(path) }));
const tracks = lines.filter(({ kind }) => kind === "max" || kind === "streetcar");
const river = lines.find(({ kind }) => kind === "boat")!.path;

/** Meters traveled after so many seconds, with a pause at every stop. */
function withStops(seconds: number, speed: number) {
  const each = STOP_EVERY / speed + STOP_FOR;
  return (Math.floor(seconds / each) + ease((seconds % each) / (each - STOP_FOR))) * STOP_EVERY;
}

/** Out and back along a path, keeping to the right-hand side, with a U-turn at each end. */
function shuttle(path: Path, meters: number, side: number, reach: number) {
  const { length } = path;
  const there = meters % (length * 2);
  const { x, y, heading } = path.ride(there > length ? length * 2 - there : there, reach);
  const turned = (past: number) => ease((past + reach) / (reach * 2));
  const start = there < length ? there : there - length * 2;
  const way = heading + Math.PI * (start < reach && start > -reach ? 1 + turned(start) : turned(there - length));
  return { x: x - Math.sin(way) * side, y: y + Math.cos(way) * side, heading: way };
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

/** Boats go up and down the river. The free ship feeds need a contact address sent with
 * each request, so these are all made up. */
function boats(seconds: number): Vehicle[] {
  const fleet: [Model, string, number, number, number][] = [
    // The kind, its color, its speed, where it starts, and which side it keeps to.
    ["paddleWheeler", "#cf3a3f", 5, 5200, 34],
    ["tug", "#2f5d46", 3.4, 9800, 62],
    ["dragonBoat", "#d63a3f", 6, 7100, 20],
    ["dragonBoat", "#f3cf4a", 6.3, 7000, 48],
    ["sailboat", "#fbfaf5", 2.6, 2600, 50],
    ["sailboat", "#fbfaf5", 2.9, 6300, 74],
    ["sailboat", "#fbfaf5", 2.4, 13800, 56],
  ];
  return fleet.map(([model, color, speed, start, side], i) => ({ id: `boat ${i}`, trip: `boat ${i}`, model, color, up: 0, ...shuttle(river, start + seconds * speed, side, 40) }));
}

const AIRPORT: Flat = toMeters(-122.5975, 45.5887);

/** Now and then, one comes in to land from the east, or takes off to the west. */
function planes(seconds: number): Vehicle[] {
  return [0, 1, 2].map((i) => {
    const t = ((seconds + i * 67) % 200) / 200;
    const landing = i !== 1;
    const far = (landing ? 1 - t : t) * 14000;
    // The runways point a little north of west.
    const way = landing ? 0.2 : Math.PI + 0.2;
    return {
      id: `plane ${i}`,
      trip: `plane ${i}`,
      model: "plane",
      color: ["#3c78c3", "#2f9c8c", "#cf3a3f"][i],
      x: AIRPORT[0] + Math.cos(way) * far,
      y: AIRPORT[1] + Math.sin(way) * far,
      up: lower(far * 0.12) - 90 * Math.max(0, 1 - far / 1500),
      heading: landing ? way + Math.PI : way,
    };
  });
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
  /** The trip someone tapped. */
  picked?: string;
  private seen = new Map<string, Seen>();
  /** When a real plane was last heard from. */
  private lastPlane = 0;
  /** Until when to hold off on made-up buses and trains. It's forever once real ones have been here. */
  private realUntil = 0;
  private reach = 10;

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

  /** Works out where everything is right now. Trains have two cars, drawn this many meters long. */
  update(carLength: number, now = Date.now() / 1000) {
    // The timetable starts over every day. Smaller numbers are more exact.
    const seconds = now % 86400;
    this.reach = Math.min(16, Math.max(8, carLength / 4));
    const { reach } = this;
    const all: Vehicle[] = [
      ...(now < this.realUntil ? [] : [...pretend("bus", seconds, 0, reach), ...pretend("max", seconds, carLength, reach), ...pretend("streetcar", seconds, 0, reach)]),
      ...(now - this.lastPlane < FORGET_AFTER ? [] : planes(seconds)),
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
    for (const vehicle of all) if (onWheels(vehicle.model)) vehicle.up = roadHeight([vehicle.x, vehicle.y]);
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
