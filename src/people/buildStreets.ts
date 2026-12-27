// Turns one square of map data into a web of walkable streets: corners, and
// which corners connect to which.
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { alongBikeBridge } from "../map/bikeBridge";
import { type Flat, fromWorld, toMeters } from "../map/ground";

export const STREET_ZOOM = 14;
export const EXTENT = 4096;
// Map units are about 40 cm. Lines this close to each other are joined.
export const SNAP = 2;
const CELL = 64;
const SMALLEST_PIECE = 40; // Corners.

export type Streets = {
  /** Where each corner is, in meters from the map's fixed spot. */
  corners: Flat[];
  /** For each corner, the corners it connects to. */
  next: number[][];
};

const WALKABLE = new Set(["primary", "secondary", "tertiary", "minor", "pedestrian", "path"]);

export function buildStreets(data: ArrayBuffer, x: number, y: number): Streets {
  const layer = new VectorTile(new PbfReader(new Uint8Array(data))).layers.transportation;
  const inMeters = (px: number, py: number) => toMeters(...fromWorld([(x + px / EXTENT) / 2 ** STREET_ZOOM, (y + py / EXTENT) / 2 ** STREET_ZOOM]));
  const lines: Flat[] = []; // Two entries per piece of street: start, end.
  for (let i = 0; layer && i < layer.length; i++) {
    const feature = layer.feature(i);
    const { class: kind, brunnel, subclass } = feature.properties;
    if (feature.type !== 2 || !WALKABLE.has(String(kind)) || subclass === "steps") continue;
    for (const line of feature.loadGeometry()) {
      // Bridges are above the ground and tunnels below it. Only the bike bridge has a deck they know the height of.
      if (brunnel && line.some((p) => alongBikeBridge(inMeters(p.x, p.y)) === undefined)) continue;
      for (let k = 1; k < line.length; k++) {
        const a = line[k - 1];
        const b = line[k];
        const inside = [a.x, a.y, b.x, b.y].every((value) => value >= 0 && value <= EXTENT);
        if (inside && (a.x !== b.x || a.y !== b.y)) lines.push([a.x, a.y], [b.x, b.y]);
      }
    }
  }

  const cuts = findCrossings(lines);
  const corners: Flat[] = [];
  const next: Set<number>[] = [];
  const spots = new Map<string, number>();
  const cornerAt = ([px, py]: Flat) => {
    const cx = Math.round(px / SNAP);
    const cy = Math.round(py / SNAP);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const found = spots.get(`${cx + dx},${cy + dy}`);
        if (found !== undefined && Math.hypot(corners[found][0] - px, corners[found][1] - py) <= SNAP) return found;
      }
    }
    corners.push([px, py]);
    next.push(new Set());
    spots.set(`${cx},${cy}`, corners.length - 1);
    return corners.length - 1;
  };
  cuts.forEach((at, i) => {
    const [ax, ay] = lines[i * 2];
    const [bx, by] = lines[i * 2 + 1];
    let from = cornerAt([ax, ay]);
    for (const t of [...at.sort((p, q) => p - q), 1]) {
      const to = cornerAt([ax + (bx - ax) * t, ay + (by - ay) * t]);
      if (to !== from) {
        next[from].add(to);
        next[to].add(from);
      }
      from = to;
    }
  });
  return usefulPieces(corners, next, inMeters);
}

/** For each piece of street, how far along it (0 to 1) others cross or touch it. */
export function findCrossings(lines: Flat[], meet: (i: number, j: number) => boolean = () => true): number[][] {
  const count = lines.length / 2;
  const cuts: number[][] = Array.from({ length: count }, () => []);
  const cells = new Map<number, number[]>();
  for (let i = 0; i < count; i++) {
    const [ax, ay] = lines[i * 2];
    const [bx, by] = lines[i * 2 + 1];
    const cell = (value: number) => Math.floor(value / CELL);
    for (let cx = cell(Math.min(ax, bx) - SNAP); cx <= cell(Math.max(ax, bx) + SNAP); cx++) {
      for (let cy = cell(Math.min(ay, by) - SNAP); cy <= cell(Math.max(ay, by) + SNAP); cy++) {
        const key = cx * 1000 + cy;
        const list = cells.get(key);
        if (list) list.push(i);
        else cells.set(key, [i]);
      }
    }
  }
  for (const list of cells.values()) {
    for (let p = 0; p < list.length; p++) {
      for (let q = p + 1; q < list.length; q++) if (meet(list[p], list[q])) cross(lines, cuts, list[p], list[q]);
    }
  }
  return cuts;
}

function cross(lines: Flat[], cuts: number[][], i: number, j: number) {
  const [a, b, c, d] = [lines[i * 2], lines[i * 2 + 1], lines[j * 2], lines[j * 2 + 1]];
  const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]];
  const turn = ux * vy - uy * vx;
  if (turn !== 0) {
    const t = ((c[0] - a[0]) * vy - (c[1] - a[1]) * vx) / turn;
    const s = ((c[0] - a[0]) * uy - (c[1] - a[1]) * ux) / turn;
    if (t > 0 && t < 1 && s > 0 && s < 1) {
      cuts[i].push(t);
      cuts[j].push(s);
      return;
    }
  }
  // Ends that stop just at, or just short of, the other street.
  const touch = (end: Flat, from: Flat, dx: number, dy: number, list: number[]) => {
    const t = ((end[0] - from[0]) * dx + (end[1] - from[1]) * dy) / (dx * dx + dy * dy);
    if (t > 0 && t < 1 && Math.hypot(from[0] + dx * t - end[0], from[1] + dy * t - end[1]) <= SNAP) list.push(t);
  };
  touch(a, c, vx, vy, cuts[j]);
  touch(b, c, vx, vy, cuts[j]);
  touch(c, a, ux, uy, cuts[i]);
  touch(d, a, ux, uy, cuts[i]);
}

// Leaves out little bits that aren't connected to much, so nobody gets stuck on
// one. Both banks of the river stay, as they're only joined by bridges.
function usefulPieces(corners: Flat[], next: Set<number>[], inMeters: (x: number, y: number) => Flat): Streets {
  const piece = new Int32Array(corners.length).fill(-1);
  const sizes = new Map<number, number>();
  for (let start = 0; start < corners.length; start++) {
    if (piece[start] >= 0) continue;
    const queue = [start];
    piece[start] = start;
    for (const at of queue) {
      for (const to of next[at]) {
        if (piece[to] >= 0) continue;
        piece[to] = start;
        queue.push(to);
      }
    }
    sizes.set(start, queue.length);
  }
  const enough = Math.max(2, Math.min(SMALLEST_PIECE, Math.max(0, ...sizes.values())));
  const kept = new Map<number, number>();
  corners.forEach((_, i) => {
    if (sizes.get(piece[i])! >= enough) kept.set(i, kept.size);
  });
  return {
    corners: [...kept.keys()].map((i) => inMeters(...corners[i])),
    next: [...kept.keys()].map((i) => [...next[i]].map((to) => kept.get(to)!)),
  };
}
