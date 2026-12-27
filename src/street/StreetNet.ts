// Joins the roads of a few squares of map data into one web of links and
// junctions, and works out who has to stop where.
import { type Flat, toMeters } from "../map/ground";
import { onDemand } from "../map/onDemand";
import { drawbridges } from "../map/sketch/models/bridges";
import { Path, turnBetween } from "../traffic/Path";
import { HALF_WIDTH, type Road, SIDEWALK } from "./buildRoads";

const SAME = 2.5; // Meters. Ends this close to each other are one junction.
const SIDE_BY_SIDE = 5.5; // Meters between two roads for a car on each.
const SHORT = 15; // A road shorter than this between two junctions is part of one big one.
const TURN = Math.PI * 2;
const LIGHT_REACH = 25;
const STOP_REACH = 24;
const BIKEWAY_REACH = 24;
const LONGEST_CROSSING = 32; // Meters. Any longer on foot, and the cars would wait forever.
const ON_PATH = 2.3; // Meters from the middle of a path to whoever is walking there.

export type Kind = "car" | "bike" | "walk";
export type Control = "light" | "stop" | "yield" | undefined;
/** One end of a link: 0 is where its line starts. */
export type End = { link: Link; at: 0 | 1 };
export type Junction = {
  ends: End[];
  middle: Flat;
  /** Nothing but one road going on. Nobody has to wait there. */
  isPlain: boolean;
  /** For its traffic light: how far into the loop it is, and which way counts as straight on. */
  light?: { shift: number; way: number };
};

/** One side of a link, in one direction. Walkers can be on either side, and everyone else is on the right. */
export type Lane = { link: Link; forward: boolean; side: 1 | -1 };

/** Across a junction, from one lane to another. */
export type Move = { from: Lane; to: Lane; junction: Junction; path: Path; turn: number };

export class Link {
  readonly path: Path;
  readonly half: number;
  /** A spot every so often along it. */
  readonly spots: Flat[];
  /** The part that's on a bridge that opens. */
  readonly opens?: { bridge: string; from: number; to: number };
  isBikeway = false;
  junctions!: [Junction, Junction];
  /** What someone arriving at each end has to do. */
  readonly controls: [Control, Control] = [undefined, undefined];
  /** How far before each end everyone on wheels stops. */
  readonly wheelsStop: [number, number] = [0, 0];
  /** The same on foot, where the sidewalks meet: on the left and on the right for someone arriving there. */
  readonly feetStop: [[number, number], [number, number]] = [[0, 0], [0, 0]];

  constructor(readonly road: Road) {
    this.path = new Path(road.line);
    const { length } = this.path;
    const count = Math.max(1, Math.round(length / 20));
    this.spots = Array.from({ length: count }, (_, i) => this.at(((i + 0.5) / count) * length));
    this.half = HALF_WIDTH[road.rank];
    if (!road.isRaised) return;
    for (const { name, axis, opens, half } of drawbridges) {
      const on: number[] = [];
      for (let s = 0; s < length; s += 3) {
        const [along, side] = axis.measure(this.at(s));
        if (along > opens[0] && along < opens[1] && Math.abs(side) < half + 6) on.push(s);
      }
      if (on.length) this.opens = { bridge: name, from: on[0], to: on[on.length - 1] };
    }
  }

  private at(s: number): Flat {
    const { x, y } = this.path.at(s);
    return [x, y];
  }
}

/** How far to the right of the middle someone keeps. */
export function offsetOf(kind: Kind, { link: { half, road }, side }: Lane) {
  if (kind === "car") return road.oneWay ? 0 : [0, 1.6, 1.9, 2.3, 2.3][road.rank];
  if (kind === "bike") return road.rank ? Math.min(half - 0.3, road.isRaised ? 4.4 : Infinity) : 0.9;
  // A bit to their own right, so they can pass each other.
  return road.rank ? side * (half + SIDEWALK) + 0.4 : ON_PATH;
}

/** A spot on a lane, this many meters along in its own direction. */
export function onLane(kind: Kind, lane: Lane, along: number): { x: number; y: number; heading: number } {
  const { path } = lane.link;
  const s = lane.forward ? along : path.length - along;
  const { x, y } = path.at(s);
  const heading = path.ride(s, 2).heading + (lane.forward ? 0 : Math.PI);
  const off = offsetOf(kind, lane);
  return { x: x - Math.sin(heading) * off, y: y + Math.cos(heading) * off, heading };
}

/** Where a lane starts and ends, between the junctions. */
export function reachOf(kind: Kind, { link, forward, side }: Lane): [number, number] {
  const { path: { length }, feetStop, wheelsStop } = link;
  const [first, last] = forward ? [0, 1] : [1, 0];
  // Whoever is on the right here would have been on the left when arriving.
  return kind === "walk" ? [feetStop[first][side > 0 ? 0 : 1], length - feetStop[last][side > 0 ? 1 : 0]] : [wheelsStop[first], length - wheelsStop[last]];
}
export const endOf = ({ forward }: Lane) => (forward ? 1 : 0);

/** People can only walk where there's a sidewalk. */
export const hasSidewalk = ({ link: { road }, forward, side }: Lane) => road.sidewalks[(side > 0) === forward ? 1 : 0];
const canUse = (kind: Kind, link: Link, forward: boolean) => kind === "walk" || ((forward || !link.road.oneWay) && (kind === "bike" || link.road.rank > 0));

/** Every way on from the end of a lane. */
export function movesFrom(kind: Kind, from: Lane): Move[] {
  const { link, side } = from;
  const junction = link.junctions[endOf(from)];
  const start = onLane(kind, from, reachOf(kind, from)[1]);
  return junction.ends.flatMap(({ link: next, at }) => {
    const forward = at === 0;
    if (next === link || !canUse(kind, next, forward)) return [];
    const turn = turnBetween(start.heading, onLane(kind, { link: next, forward, side }, reachOf("car", { link: next, forward, side })[0]).heading);
    if (kind !== "walk" && Math.abs(turn) > 2.6) return [];
    // Around a corner, people stay on the side they're already on, or cross just one road.
    const to: Lane = { link: next, forward, side: kind !== "walk" ? 1 : Math.abs(turn) < 0.6 ? side : turn > 0 ? 1 : -1 };
    if (kind === "walk" && !hasSidewalk(to)) return [];
    const path = across(kind, start, onLane(kind, to, reachOf(kind, to)[0]));
    return kind === "walk" && path.length > LONGEST_CROSSING ? [] : [{ from, to, junction, turn, path }];
  });
}

function across(kind: Kind, a: { x: number; y: number; heading: number }, b: { x: number; y: number; heading: number }) {
  const far = Math.max(0.5, Math.hypot(b.x - a.x, b.y - a.y));
  if (far === 0.5) return new Path([[a.x, a.y], [a.x + Math.cos(b.heading) * 0.5, a.y + Math.sin(b.heading) * 0.5]]);
  if (kind === "walk") return new Path([[a.x, a.y], [b.x, b.y]]);
  const pull = far * 0.38;
  const [p, q] = [[a.x + Math.cos(a.heading) * pull, a.y + Math.sin(a.heading) * pull], [b.x - Math.cos(b.heading) * pull, b.y - Math.sin(b.heading) * pull]];
  return new Path(Array.from({ length: 11 }, (_, i): Flat => {
    const t = i / 10;
    const parts = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
    return [0, 1].map((k) => parts[0] * [a.x, a.y][k] + parts[1] * p[k] + parts[2] * q[k] + parts[3] * [b.x, b.y][k]) as Flat;
  }));
}

/** Spots that can be looked up by where they are. */
class Spots {
  private readonly cells = new Map<string, Flat[]>();
  constructor(spots: Flat[]) {
    for (const spot of spots) {
      const key = Spots.key(...spot);
      const cell = this.cells.get(key);
      if (cell) cell.push(spot);
      else this.cells.set(key, [spot]);
    }
  }
  private static key(x: number, y: number, dx = 0, dy = 0) {
    return `${Math.floor(x / 40) + dx},${Math.floor(y / 40) + dy}`;
  }
  /** `reach` can't be over 40 meters. */
  near([x, y]: Flat, reach: number) {
    return [-1, 0, 1].flatMap((dx) => [-1, 0, 1].flatMap((dy) => this.cells.get(Spots.key(x, y, dx, dy)) ?? [])).filter(([sx, sy]) => Math.hypot(sx - x, sy - y) < reach);
  }
}

export type Signs = { stops: Spots; lights: Spots; bikeways: Spots };
/** The city's own lists, collected by scripts/update-street-signs.mjs. */
export const loadSigns = onDemand("street-signs.json", (lists: Record<keyof Signs, number[]>): Signs => {
  const unpack = (list: number[]) => {
    let east = 0;
    return new Spots(Array.from({ length: list.length / 2 }, (_, i) => toMeters((east += list[i * 2]) / 1e5 - 123, list[i * 2 + 1] / 1e5 + 45)));
  };
  return { stops: unpack(lists.stops), lights: unpack(lists.lights), bikeways: unpack(lists.bikeways) };
});

/** `known` keeps the links that were there already, so whoever is on them can stay. */
export function buildNet(roads: Road[], signs: Signs, known: Map<Road, Link>): Map<Road, Link> {
  const links = new Map(roads.filter(({ line }) => line.length > 1).map((road) => [road, known.get(road) ?? new Link(road)]));
  // First, which ends are at the same spot.
  type Knot = { ends: End[]; into?: Knot };
  const knots: Knot[] = [];
  const cells = new Map<string, { spot: Flat; knot: Knot }[]>();
  const knotAt = ([x, y]: Flat) => {
    const [cx, cy] = [Math.floor(x / SAME), Math.floor(y / SAME)];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const { spot, knot } of cells.get(`${cx + dx},${cy + dy}`) ?? []) if (Math.hypot(spot[0] - x, spot[1] - y) < SAME) return knot;
    const knot: Knot = { ends: [] };
    knots.push(knot);
    const key = `${cx},${cy}`;
    cells.set(key, [...(cells.get(key) ?? []), { spot: [x, y], knot }]);
    return knot;
  };
  const top = (knot: Knot): Knot => (knot.into ? top(knot.into) : knot);
  const both = new Map<Link, [Knot, Knot]>();
  for (const link of links.values()) {
    const { line } = link.road;
    const pair: [Knot, Knot] = [knotAt(line[0]), knotAt(line[line.length - 1])];
    pair.forEach((knot, at) => knot.ends.push({ link, at: at as 0 | 1 }));
    both.set(link, pair);
  }
  // Then, short bits in the middle of a big junction disappear into it, and so do little stubs.
  for (const [link, [a, b]] of both) {
    if (link.path.length > SHORT || a.ends.length === 2 || b.ends.length === 2) continue;
    links.delete(link.road);
    if (top(a) !== top(b)) top(b).into = top(a);
  }
  const junctions = new Map<Knot, Junction>();
  for (const knot of knots) {
    const ends = knot.ends.filter(({ link }) => links.has(link.road));
    const known = junctions.get(top(knot));
    if (known) known.ends.push(...ends);
    else junctions.set(top(knot), { ends, middle: [0, 0], isPlain: true });
  }
  for (const [link, pair] of both) link.junctions = pair.map((knot) => junctions.get(top(knot))!) as [Junction, Junction];
  for (const junction of junctions.values()) if (junction.ends.length) setUp(junction, signs);
  for (const link of links.values()) {
    if (!known.has(link.road)) link.isBikeway = link.road.rank === 0 || link.spots.filter((spot) => signs.bikeways.near(spot, BIKEWAY_REACH).length > 0).length > link.spots.length * 0.7;
  }
  return links;
}

function setUp(junction: Junction, { stops, lights }: Signs) {
  const { ends } = junction;
  const spots = ends.map(({ link: { road: { line } }, at }) => line[at ? line.length - 1 : 0]);
  junction.middle = [0, 1].map((k) => spots.reduce((sum, spot) => sum + spot[k], 0) / spots.length) as Flat;
  // Which way someone arriving here is going.
  const ways = ends.map(({ link: { path }, at }) => (at ? path.ride(path.length - 6, 5).heading : path.ride(6, 5).heading + Math.PI));
  const isPlain = ends.length < 2 || (ends.length === 2 && Math.cos(ways[0] - ways[1]) < -0.8);
  junction.isPlain = isPlain;
  const widest = Math.max(...ends.map(({ link }) => link.half));
  const sidewalkOf = ({ link: { half, road } }: End) => (road.rank ? half + SIDEWALK : ON_PATH);
  ends.forEach((end, i) => {
    const { link, at } = end;
    const room = link.path.length * 0.42;
    link.controls[at] = undefined;
    if (isPlain) {
      link.wheelsStop[at] = Math.min(room, 1.5);
      link.feetStop[at] = [Math.min(room, 1), Math.min(room, 1)];
      return;
    }
    // On either side, the sidewalk goes on until it meets the one of the next road around.
    const corners = [1, -1].map((side) => {
      const around = ends.map((other, k) => ({ other, angle: (((ways[k] - ways[i]) * side) % TURN + TURN) % TURN })).filter(({ other }) => other !== end).sort((a, b) => a.angle - b.angle)[0];
      if (around.angle > Math.PI * 0.9) return 2;
      const [mine, theirs] = [sidewalkOf(end), sidewalkOf(around.other)];
      return Math.max(1, (theirs + mine * Math.cos(around.angle)) / Math.max(0.2, Math.sin(around.angle)));
    });
    link.feetStop[at] = corners.map((corner) => Math.min(room, corner)) as [number, number];
    // Two roads that meet at a narrow angle run side by side for a while.
    const [mx, my] = junction.middle;
    const tight = ends.map((other, k) => (k === i || other.link.road.rank === 0 ? 0 : SIDE_BY_SIDE / Math.max(0.12, Math.sin(Math.min(Math.PI / 2, Math.abs(turnBetween(ways[i], ways[k]))))) - Math.hypot(spots[i][0] - mx, spots[i][1] - my)));
    link.wheelsStop[at] = Math.min(room, Math.max(widest + 4, Math.min(24, Math.max(...corners) + 2.4), ...tight));
  });
  const roads = ends.filter(({ link }) => link.road.rank > 0);
  if (isPlain || !roads.length) return;
  const highest = Math.max(...ends.map(({ link }) => link.road.rank));
  if (spots.some((spot) => lights.near(spot, LIGHT_REACH).length)) {
    const [x, y] = junction.middle;
    // Lights down the road turn green a little later.
    junction.light = { shift: Math.abs(x + y) / 9, way: ways[ends.findIndex(({ link }) => link.road.rank === highest)] };
    for (const { link, at } of ends) link.controls[at] = "light";
    return;
  }
  for (const { link, at } of ends) if (link.road.rank < highest) link.controls[at] = "yield";
  // A stop sign is just before the junction, on the right.
  for (const stop of new Set(spots.flatMap((spot) => stops.near(spot, STOP_REACH)))) {
    const fits = ends.map(({ link }, i) => {
      const [dx, dy] = [stop[0] - spots[i][0], stop[1] - spots[i][1]];
      const [cos, sin] = [Math.cos(ways[i]), Math.sin(ways[i])];
      return link.road.rank ? Math.hypot(dx * cos + dy * sin + widest + 2, dy * cos - dx * sin - link.half - 1) : Infinity;
    });
    const best = fits.indexOf(Math.min(...fits));
    if (fits[best] < 11) ends[best].link.controls[ends[best].at] = "stop";
  }
}

const GREEN = 11; // Seconds.
const CHANGE = 3;
const YELLOW = 1.8;

/** What someone who's heading this way sees at a junction with a light. */
export function lightFor({ light }: Junction, heading: number, now: number): "green" | "yellow" | "red" {
  const { shift, way } = light!;
  const isAcross = Math.abs(Math.cos(heading - way)) < Math.SQRT1_2;
  const half = GREEN + CHANGE;
  const t = (now + shift + (isAcross ? half : 0)) % (half * 2);
  return t < GREEN ? "green" : t < GREEN + YELLOW ? "yellow" : "red";
}
