// The freeways in one square of map data, for the traffic on them: one line for
// each way, in the direction it's driven. The raised parts in raisedRoads.json
// have lines of their own already, so those are left out here. Runs in the
// background, along with the streets.
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { type Flat, fromWorld, toMeters } from "../map/ground";
import { freewayDecks, freewayHeight, roadHeight } from "../map/sketch/models/bridges";
import type { Vec } from "../map/sketch/models/Shapes";
import { jointed } from "../map/sketch/models/raisedRoads";
import { EXTENT, STREET_ZOOM } from "../people/buildStreets";
import { type FreewayPiece, listedFreeways } from "./listedFreeways";

const ON_TOP = 9; // Meters. Closer than this to a listed road, going its way, a line from the map is that road.
const ON_DECK = 15;
const SHORTEST = 14;

const taken = listedFreeways.map(({ line }, i) => ({
  line,
  reach: i < listedFreeways.length - freewayDecks.length ? ON_TOP : ON_DECK,
  box: [0, 1].map((axis) => [Math.min(...line.map((p) => p[axis])) - ON_DECK, Math.max(...line.map((p) => p[axis])) + ON_DECK]),
}));

export function buildFreeways(data: ArrayBuffer, x: number, y: number): FreewayPiece[] {
  const { transportation } = new VectorTile(new PbfReader(new Uint8Array(data))).layers;
  const inMeters = ([px, py]: Flat) => toMeters(...fromWorld([(x + px / EXTENT) / 2 ** STREET_ZOOM, (y + py / EXTENT) / 2 ** STREET_ZOOM]));
  const lines: { points: Flat[]; isRamp: boolean }[] = [];
  for (let i = 0; transportation && i < transportation.length; i++) {
    const feature = transportation.feature(i);
    const { class: main, brunnel, ramp, oneway } = feature.properties;
    if (feature.type !== 2 || main !== "motorway" || brunnel === "tunnel" || !oneway) continue;
    for (const points of feature.loadGeometry()) {
      const line = points.map((p): Flat => [p.x, p.y]);
      if (oneway === -1) line.reverse();
      for (const part of within(line)) lines.push({ points: part, isRamp: Boolean(ramp) });
    }
  }
  return joined(lines).flatMap(({ points, isRamp }) =>
    apart(jointed(points.map((p): Vec => [...inMeters(p), 0]))).map((line): FreewayPiece => {
      const headings = line.map((_, i) => headingAt(line, i));
      return {
        line: line.map(([px, py], i): Vec => [px, py, freewayHeight([px, py], headings[i])]),
        isRamp,
        lane: 1.9,
        under: line.map(([px, py], i) => roadHeight([px, py], headings[i] + Math.PI / 2, true) > 0),
      };
    }),
  );
}

function headingAt(line: Vec[], i: number) {
  const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

/** Lines that only meet each other, put end to end. */
function joined(lines: { points: Flat[]; isRamp: boolean }[]) {
  const key = ([px, py]: Flat) => `${Math.round(px)},${Math.round(py)}`;
  const [starts, ends] = [new Map<string, number>(), new Map<string, number>()];
  const count = (map: Map<string, number>, at: string) => map.set(at, (map.get(at) ?? 0) + 1);
  for (const { points } of lines) {
    count(starts, key(points[0]));
    count(ends, key(points[points.length - 1]));
  }
  const left = [...lines];
  const done: typeof lines = [];
  for (let one = left.pop(); one; one = left.pop()) {
    let { points } = one;
    const { isRamp } = one;
    for (const after of [true, false]) {
      for (;;) {
        const at = key(after ? points[points.length - 1] : points[0]);
        if (starts.get(at) !== 1 || ends.get(at) !== 1) break;
        const i = left.findIndex((other) => other.isRamp === isRamp && key(after ? other.points[0] : other.points[other.points.length - 1]) === at);
        if (i < 0) break;
        const [next] = left.splice(i, 1);
        points = after ? [...points, ...next.points.slice(1)] : [...next.points.slice(0, -1), ...points];
      }
    }
    done.push({ points, isRamp });
  }
  return done;
}

/** The parts of a line that aren't on one of the listed roads. */
function apart(line: Vec[]): Vec[][] {
  const parts: Vec[][] = [[]];
  line.forEach((p, i) => {
    if (isTaken(p, headingAt(line, i))) parts.push([]);
    else parts[parts.length - 1].push(p);
  });
  return parts.filter((part) => part.length > 1 && part.slice(1).reduce((sum, [px, py], i) => sum + Math.hypot(px - part[i][0], py - part[i][1]), 0) > SHORTEST);
}

const isTaken = ([px, py]: Vec, heading: number) =>
  taken.some(({ line, reach, box: [[west, east], [north, south]] }) => {
    if (px < west || px > east || py < north || py > south) return false;
    return line.some((b, k) => {
      if (!k) return false;
      const a = line[k - 1];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const t = ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1);
      // Past either end of the road, it isn't on it anymore.
      if ((t < 0 && k === 1) || (t > 1 && k === line.length - 1)) return false;
      const near = Math.min(1, Math.max(0, t));
      return Math.hypot(a[0] + dx * near - px, a[1] + dy * near - py) < reach && Math.cos(Math.atan2(dy, dx) - heading) > 0.8;
    });
  });

/** The parts of a line inside the square. */
function within(line: Flat[]): Flat[][] {
  const parts: Flat[][] = [];
  for (let i = 1; i < line.length; i++) {
    const [[ax, ay], [bx, by]] = [line[i - 1], line[i]];
    const [dx, dy] = [bx - ax, by - ay];
    let [t0, t1] = [0, 1];
    let isOut = false;
    for (const [step, room] of [[-dx, ax], [dx, EXTENT - ax], [-dy, ay], [dy, EXTENT - ay]]) {
      if (step === 0 && room < 0) isOut = true;
      if (step < 0) t0 = Math.max(t0, room / step);
      if (step > 0) t1 = Math.min(t1, room / step);
    }
    if (isOut || t0 >= t1) continue;
    const [from, to]: Flat[] = [[ax + dx * t0, ay + dy * t0], [ax + dx * t1, ay + dy * t1]];
    const last = parts[parts.length - 1];
    if (last && t0 === 0 && last[last.length - 1][0] === ax && last[last.length - 1][1] === ay) last.push(to);
    else parts.push([from, to]);
  }
  return parts;
}
