// Turns one square of map data into the roads that the little traffic drives
// on: a line from corner to corner, for each stretch of road. Runs in the
// background, along with the streets for the people.
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { type Flat, fromMeters, fromWorld, toMeters, toWorld } from "../map/ground";
import { roadHeight } from "../map/sketch/models/bridges";
import { bent } from "../map/vistaBend";
import { EXTENT, SNAP, STREET_ZOOM, findCrossings } from "../people/buildStreets";

export type Road = {
  /** In meters from the map's fixed spot. */
  line: Flat[];
  /** 0 for a path, 1 for a side street, up to 4 for the biggest roads that aren't freeways. */
  rank: number;
  /** Only from the start of the line to its end. */
  oneWay: boolean;
  /** Shops, bars and such along it, for every 100 meters. */
  busy: number;
  /** On a bridge or a ramp. Bridges without a model are flat on the ground here, like any road. */
  isRaised: boolean;
  /** Part of it runs below a raised one. */
  isUnder: boolean;
  /** Whether there's a sidewalk on its left and right. Not between two halves of one big road. */
  sidewalks: [boolean, boolean];
};

const RANKS: Record<string, number> = { path: 0, pedestrian: 0, minor: 1, tertiary: 2, secondary: 3, primary: 4, trunk: 4 };
const FUN = /^(shop|grocery|fast_food|clothing_store|bar|beer|restaurant|cafe|bakery|art_gallery|music|ice_cream|cinema|theatre|alcohol_shop|library)$/;
const DOOR = 30; // Meters from the middle of a road to a shop on it.

/** From the middle of the road to its edge, in meters, by rank. */
export const HALF_WIDTH = [0, 4.2, 5, 6.3, 7];
export const SIDEWALK = 1.6; // From there to where people walk.

type Kind = { rank: number; oneWay: boolean };

export function buildRoads(data: ArrayBuffer, x: number, y: number): Road[] {
  const { transportation, poi } = new VectorTile(new PbfReader(new Uint8Array(data))).layers;
  const inMeters = ([px, py]: Flat) => toMeters(...fromWorld([(x + px / EXTENT) / 2 ** STREET_ZOOM, (y + py / EXTENT) / 2 ** STREET_ZOOM]));
  const inSquare = (p: Flat): Flat => {
    const [across, down] = toWorld(...fromMeters(p));
    return [(across * 2 ** STREET_ZOOM - x) * EXTENT, (down * 2 ** STREET_ZOOM - y) * EXTENT];
  };
  /** Vista Avenue, moved to where our bridge is. */
  const along = (line: Flat[]) =>
    line.slice(1).reduce<Flat[]>((all, b, i) => {
      const moved = bent(inMeters(line[i]), inMeters(b));
      if (moved.length === 2) return [...all, b];
      return [...all.slice(0, -1), ...moved.map(inSquare)];
    }, line.slice(0, 1));
  const lines: Flat[] = []; // Two entries per piece of road: start, end.
  const kinds: Kind[] = [];
  const raised: boolean[] = [];
  for (let i = 0; transportation && i < transportation.length; i++) {
    const feature = transportation.feature(i);
    const { class: main, subclass, brunnel, ramp, oneway } = feature.properties;
    const rank = RANKS[String(main)];
    // Sidewalks are footways here, and every road gets its own two anyway.
    if (feature.type !== 2 || rank === undefined || ramp || brunnel === "tunnel" || (rank === 0 && !/^(cycleway|path|pedestrian)$/.test(String(subclass)))) continue;
    const kind = { rank, oneWay: Boolean(oneway) && rank > 0 };
    for (const points of feature.loadGeometry()) {
      const line = along(points.map((p): Flat => [p.x, p.y]));
      if (oneway === -1) line.reverse();
      for (let k = 1; k < line.length; k++) {
        const piece = clip(line[k - 1], line[k]);
        if (piece) {
          lines.push(...piece);
          kinds.push(kind);
          raised.push(isUp(inMeters(piece[0]), inMeters(piece[1])));
        }
      }
    }
  }

  // Corners, and the pieces between them. A road that's up in the air doesn't meet one that isn't.
  const corners: Flat[] = [];
  const spots = new Map<string, number>();
  const cornerAt = ([px, py]: Flat) => {
    const [cx, cy] = [Math.round(px / SNAP), Math.round(py / SNAP)];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const found = spots.get(`${cx + dx},${cy + dy}`);
        if (found !== undefined && Math.hypot(corners[found][0] - px, corners[found][1] - py) <= SNAP) return found;
      }
    }
    spots.set(`${cx},${cy}`, corners.push([px, py]) - 1);
    return corners.length - 1;
  };
  type Piece = { from: number; to: number; kind: Kind; isRaised: boolean; used: boolean };
  const pieces = new Map<string, Piece>();
  const at = new Map<number, Piece[]>();
  findCrossings(lines, (i, j) => raised[i] === raised[j]).forEach((cuts, i) => {
    const [[ax, ay], [bx, by]] = [lines[i * 2], lines[i * 2 + 1]];
    let from = cornerAt([ax, ay]);
    for (const t of [...cuts.sort((p, q) => p - q), 1]) {
      const to = cornerAt([ax + (bx - ax) * t, ay + (by - ay) * t]);
      const key = `${Math.min(from, to)} ${Math.max(from, to)}`;
      if (to !== from && !pieces.has(key)) {
        const piece = { from, to, kind: kinds[i], isRaised: raised[i], used: false };
        pieces.set(key, piece);
        for (const corner of [from, to]) at.set(corner, [...(at.get(corner) ?? []), piece]);
      }
      from = to;
    }
  });

  // Pieces in a row, with nothing else meeting them, make one road.
  const shops: Flat[] = [];
  for (let i = 0; poi && i < poi.length; i++) {
    const feature = poi.feature(i);
    const { x: px, y: py } = feature.loadGeometry()[0][0];
    if (FUN.test(String(feature.properties.class)) && px >= 0 && py >= 0 && px < EXTENT && py < EXTENT) shops.push(inMeters([px, py]));
  }
  const same = (a: Piece, b: Piece) => a.kind.rank === b.kind.rank && a.kind.oneWay === b.kind.oneWay && a.isRaised === b.isRaised;
  const roads: Road[] = [];
  for (const start of pieces.values()) {
    if (start.used) continue;
    start.used = true;
    const chain = [start.from, start.to];
    const grow = (end: () => number, add: (corner: number) => void, goingOn: boolean) => {
      for (;;) {
        const here = at.get(end())!;
        const next = here.length === 2 ? here.find(({ used }) => !used) : undefined;
        if (!next || !same(next, start) || (next.kind.oneWay && (goingOn ? next.from : next.to) !== end())) return;
        next.used = true;
        add(next.from === end() ? next.to : next.from);
      }
    };
    grow(() => chain[chain.length - 1], (corner) => chain.push(corner), true);
    grow(() => chain[0], (corner) => chain.unshift(corner), false);
    const line = chain.map((corner) => inMeters(corners[corner]));
    roads.push({ line, ...start.kind, isRaised: start.isRaised, isUnder: !start.isRaised && goesUnder(line), busy: countAlong(line, shops), sidewalks: [true, true] });
  }
  return roads.filter((road) => !isDouble(road, roads)).map((road) => (road.rank ? { ...road, sidewalks: [-1, 1].map((side) => !runsInto(road, side * (HALF_WIDTH[road.rank] + SIDEWALK), roads, (other) => HALF_WIDTH[other.rank])) as [boolean, boolean] } : road));
}

const isUp = (a: Flat, b: Flat) => {
  const heading = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const middle: Flat = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return roadHeight(middle, heading) > 0 || roadHeight(middle, heading + Math.PI) > 0;
};

/** Whether a raised road crosses above this one somewhere. */
const goesUnder = (line: Flat[]) =>
  line.slice(1).some(([bx, by], i) => {
    const [ax, ay] = line[i];
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 6);
    const across = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
    return Array.from({ length: steps }, (_, k) => (k + 0.5) / steps).some((t) => roadHeight([ax + (bx - ax) * t, ay + (by - ay) * t], across, true) > 0);
  });

/** A road drawn on top of a bigger one, an extra lane along a road that has room for both ways, or a bike path right along one, which has its own place for bikes. */
const isDouble = (road: Road, roads: Road[]) =>
  (road.oneWay && runsInto(road, 0, roads.filter((other) => !other.oneWay && other.rank >= road.rank), () => 7.5)) ||
  runsInto(road, 0, roads.filter((other) => other.rank > road.rank || (other.rank === road.rank && road.rank > 0 && other.line.length > road.line.length)), (other) => (road.rank ? 3.5 : HALF_WIDTH[other.rank] + 1.5));

/** Whether a line this far to the right of a road is mostly right on top of others. The ends don't count, since roads meet there. */
function runsInto(road: Road, right: number, roads: Road[], reach: (other: Road) => number) {
  let [count, taken, along] = [0, 0, 0];
  const { line } = road;
  const long = line.reduce((sum, [x, y], i) => sum + (i ? Math.hypot(x - line[i - 1][0], y - line[i - 1][1]) : 0), 0);
  const end = Math.min(16, long * 0.3);
  const close = roads.filter((other) => other !== road && other.rank > 0 && other.isRaised === road.isRaised && line.some(([x, y]) => other.line.some(([ox, oy]) => Math.hypot(x - ox, y - oy) < 400)));
  let due = end;
  for (let i = 1; i < line.length; i++) {
    const [[ax, ay], [bx, by]] = [line[i - 1], line[i]];
    const size = Math.hypot(bx - ax, by - ay);
    const [dx, dy] = [(bx - ax) / size, (by - ay) / size];
    for (; due < along + size && due < long - end; due += 8) {
      const [x, y] = [ax + dx * (due - along) - dy * right, ay + dy * (due - along) + dx * right];
      count++;
      if (close.some((other) => other.line.some((b, k) => k > 0 && offLine([x, y], other.line[k - 1], b) < reach(other)))) taken++;
    }
    along += size;
  }
  return taken > count * 0.3;
}

/** How far a spot is from a piece of a line. */
function offLine([x, y]: Flat, [ax, ay]: Flat, [bx, by]: Flat) {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(ax + dx * t - x, ay + dy * t - y);
}

/** The part of a piece that's inside the square. */
function clip([ax, ay]: Flat, [bx, by]: Flat): [Flat, Flat] | undefined {
  const [dx, dy] = [bx - ax, by - ay];
  let [t0, t1] = [0, 1];
  for (const [step, room] of [[-dx, ax], [dx, EXTENT - ax], [-dy, ay], [dy, EXTENT - ay]]) {
    if (step === 0 && room < 0) return undefined;
    if (step < 0) t0 = Math.max(t0, room / step);
    if (step > 0) t1 = Math.min(t1, room / step);
  }
  return t0 < t1 ? [[ax + dx * t0, ay + dy * t0], [ax + dx * t1, ay + dy * t1]] : undefined;
}

/** How many shops there are for every 100 meters. */
function countAlong(line: Flat[], shops: Flat[]) {
  let long = 0;
  const close = new Set<Flat>();
  for (let i = 1; i < line.length; i++) {
    const [[ax, ay], [bx, by]] = [line[i - 1], line[i]];
    long += Math.hypot(bx - ax, by - ay);
    for (const shop of shops) if (offLine(shop, line[i - 1], line[i]) < DOOR) close.add(shop);
  }
  return (close.size / Math.max(60, long)) * 100;
}
