// Buses, trains, boats and planes: real ones where a live feed has them, and
// made-up ones that keep to a timetable where it doesn't.
import { type Flat, type LngLat, toMeters } from "../map/ground";
import { roadHeight } from "../map/sketch/models/bridges";
import type { Model } from "./drawVehicle";
import routes from "./routes.json";

export type Vehicle = {
  id: string;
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
  Blue: "#2f6fbf", Red: "#cf3a3f", Yellow: "#eebc2c", Green: "#3c9a57", Orange: "#e2752c",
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
const TOO_FAR = 1800; // It jumps instead of gliding.
// Planes fly much lower here than in life, or they'd be off the screen.
const lower = (meters: number) => 90 + Math.min(4500, meters) * 0.07;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A line along the ground that can be asked for the spot so many meters along. */
class Path {
  readonly points: Flat[];
  readonly far: number[] = [0];

  constructor(line: number[][]) {
    this.points = line.map(([longitude, latitude]) => toMeters(longitude, latitude));
    for (let i = 1; i < this.points.length; i++) {
      const [a, b] = [this.points[i - 1], this.points[i]];
      this.far.push(this.far[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
  }

  get length() {
    return this.far[this.far.length - 1];
  }

  at(meters: number): { x: number; y: number; heading: number } {
    let i = this.far.findIndex((far) => far > meters);
    if (i < 1) i = meters <= 0 ? 1 : this.far.length - 1;
    const [a, b] = [this.points[i - 1], this.points[i]];
    const t = (meters - this.far[i - 1]) / (this.far[i] - this.far[i - 1]);
    return { x: mix(a[0], b[0], t), y: mix(a[1], b[1], t), heading: Math.atan2(b[1] - a[1], b[0] - a[0]) };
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
  const t = Math.min(1, (seconds % each) / (each - STOP_FOR));
  return (Math.floor(seconds / each) + t * t * (3 - 2 * t)) * STOP_EVERY;
}

/** Out and back along a path, keeping to the right-hand side. */
function shuttle(path: Path, meters: number, side: number) {
  const there = meters % (path.length * 2);
  const back = there > path.length;
  const { x, y, heading } = path.at(back ? path.length * 2 - there : there);
  const way = back ? heading + Math.PI : heading;
  return { x: x - Math.sin(way) * side, y: y + Math.cos(way) * side, heading: way };
}

const FLEET = { bus: { speed: 11, apart: 2600 }, max: { speed: 15, apart: 4200 }, streetcar: { speed: 9, apart: 2400 } };

/** The made-up ones, always in the same place at the same time for everyone. */
function pretend(kind: keyof typeof FLEET, seconds: number, carLength: number): Vehicle[] {
  const { speed, apart } = FLEET[kind];
  return lines.filter((line) => line.kind === kind).flatMap(({ name, path }, route) => {
    const count = Math.max(2, Math.round((path.length * 2) / apart));
    return Array.from({ length: count }, (_, i): Vehicle[] => {
      const meters = withStops(seconds + route * 137, speed) + (i / count) * path.length * 2;
      const id = `${kind} ${name} ${i}`;
      const make = (car: number): Vehicle => ({
        id: `${id} ${car}`,
        model: kind,
        color: kind === "max" ? LINE_COLORS[name] : kind === "bus" ? BUS : STREETCAR,
        ...shuttle(path, meters - car * carLength + path.length * 2, KEEP_RIGHT),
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
  return fleet.map(([model, color, speed, start, side], i) => ({ id: `boat ${i}`, model, color, up: 0, ...shuttle(river, start + seconds * speed, side) }));
}

const AIRPORT: Flat = toMeters(-122.5975, 45.5887);

/** Now and then, one comes in to land or takes off, over the Columbia. */
function planes(seconds: number): Vehicle[] {
  return [0, 1, 2].map((i) => {
    const t = ((seconds + i * 67) % 200) / 200;
    const landing = i !== 1;
    const far = (landing ? 1 - t : t) * 14000;
    // The runways point a little north of west.
    const way = Math.PI + 0.2;
    return {
      id: `plane ${i}`,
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
type Seen = { report: Report; from: Flat; to: Flat; since: number; heading: number; track?: { path: Path; from: number; to: number } };

const turnBetween = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Traffic {
  vehicles: Vehicle[] = [];
  private seen = new Map<string, Seen>();
  /** When each kind of real one was last heard from. */
  private heard: Partial<Record<Report["kind"], number>> = {};

  /** Takes in the latest from the live feed. */
  report(reports: Report[], now = Date.now() / 1000) {
    for (const report of reports) {
      this.heard[report.kind] = now;
      const known = this.seen.get(report.id);
      const to = toMeters(...report.at);
      const here = known && this.spot(known, now);
      const from: Flat = here && Math.hypot(here.x - to[0], here.y - to[1]) < TOO_FAR ? [here.x, here.y] : to;
      const moved = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const said = report.bearing === undefined ? undefined : ((report.bearing - 90) * Math.PI) / 180;
      const heading = report.kind !== "plane" && moved > 25 ? Math.atan2(to[1] - from[1], to[0] - from[0]) : (said ?? known?.heading ?? 0);
      this.seen.set(report.id, { report, from, to, since: now, heading, track: report.kind === "rail" ? alongTrack(from, to) : undefined });
    }
  }

  private spot({ report, from, to, since, heading, track }: Seen, now: number, behind = 0) {
    const age = now - since;
    if (report.kind === "plane") {
      // Planes keep going the way they were headed, while easing over to that line.
      const ease = Math.min(1, age / 4);
      const far = (report.speed ?? 0) * age;
      return { x: mix(from[0], to[0], ease) + Math.cos(heading) * far, y: mix(from[1], to[1], ease) + Math.sin(heading) * far, heading };
    }
    const t = Math.min(1, age / GLIDE);
    if (track) {
      const along = mix(track.from, track.to, t);
      const forward = Math.abs(track.to - track.from) > 5 ? track.to > track.from : Math.abs(turnBetween(track.path.at(along).heading, heading)) < Math.PI / 2;
      const there = track.path.at(along - (forward ? behind : -behind));
      return { ...there, heading: forward ? there.heading : there.heading + Math.PI };
    }
    return { x: mix(from[0], to[0], t) - Math.cos(heading) * behind, y: mix(from[1], to[1], t) - Math.sin(heading) * behind, heading };
  }

  /** Works out where everything is right now. Trains have two cars, drawn this many meters long. */
  update(carLength: number, now = Date.now() / 1000) {
    const live = (kind: Report["kind"]) => now - (this.heard[kind] ?? 0) < FORGET_AFTER;
    // The timetable starts over every day. Smaller numbers are more exact.
    const seconds = now % 86400;
    const all: Vehicle[] = [
      ...(live("bus") ? [] : pretend("bus", seconds, 0)),
      ...(live("rail") ? [] : [...pretend("max", seconds, carLength), ...pretend("streetcar", seconds, 0)]),
      ...(live("plane") ? [] : planes(seconds)),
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
      const one = { id, model, color, sign, ...spot, up: kind === "plane" ? lower(high) : 0 } as const;
      all.push(one);
      if (model === "max") all.push({ ...one, ...this.spot(seen, now, carLength), id: `${id} 1`, sign: undefined });
    }
    for (const vehicle of all) if (vehicle.model === "bus" || vehicle.model === "max" || vehicle.model === "streetcar") vehicle.up = roadHeight([vehicle.x, vehicle.y]);
    this.vehicles = all;
  }
}

/** The stretch of track between two spots, if both are on the same line. */
function alongTrack(from: Flat, to: Flat) {
  for (const { path } of tracks) {
    const [a, b] = [path.nearest(from), path.nearest(to)];
    if (a.away < 60 && b.away < 60 && Math.abs(b.along - a.along) < 2000) return { path, from: a.along, to: b.along };
  }
  return undefined;
}
