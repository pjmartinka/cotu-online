// Roads that run above the ground: the ramps up to the bridges, and tangles
// like the one west of the Fremont Bridge. To raise another odd road, add its
// line to raisedRoads.json as longitude, latitude and meters up. One that's 0
// all the way isn't drawn: it keeps trains down where they pass under a road.
import listed from "../../raisedRoads.json";
import { type Flat, toMeters } from "../../ground";
import { rgb } from "../../palette";
import type { Color, Shapes, Vec } from "./Shapes";

export type RaisedRoad = {
  width: number;
  line: Vec[];
  concrete?: boolean;
  /** A landmark draws this one. It's only listed for how high it is. */
  modeled?: boolean;
  /** Our buses, trains and little cars never take it, so they don't end up on it when they pass below. */
  freeway?: boolean;
  /** By joint, near a bridge: where its edges are instead, and how near that is, up to 1. */
  meets?: ({ left: Flat; right: Flat; near: number } | undefined)[];
  /** Freeway traffic drives along its line the way it's listed, or against it. */
  way?: "with" | "against";
};

const STEP = 9; // Meters between the joints of a road, so curves and slopes come out smooth.
const THICK = 1.8;
const FADE = 12; // The last meters of a road that comes down to a street, where it blends into it.
const PIERS_EVERY = 4; // Joints.
// Where a road is this close to the ground, it runs on walls. Low overpasses
// get shorter ones, or they'd be nothing but wall.
const wallsBelow = (line: Vec[]) => Math.min(5, Math.max(...line.map(([, , up]) => up)) * 0.45);
const CONCRETE = rgb("#b9b8b3");
export const PAVEMENT = rgb("#ebeae4");
export const STRIPE = rgb("#e6b944");
const LANE = 12; // How far from the middle of a road something can be and still be on it.
const ASKEW = 40; // How many meters farther a road counts as being, the more it runs across.

export const far = (a: Vec, b: Vec) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The same line, with a joint every few meters. */
export function jointed(line: Vec[]): Vec[] {
  return line.flatMap((b, i) => {
    if (i === 0) return [b];
    const a = line[i - 1];
    const steps = Math.max(1, Math.ceil(far(a, b) / STEP));
    return Array.from({ length: steps }, (_, k) => a.map((v, axis) => v + ((b[axis] - v) * (k + 1)) / steps) as Vec);
  });
}

/** The ones in raisedRoads.json, by the bridge they lead to, if any. */
export const listedRoads = (listed as { name: string; bridge?: string; freeway?: boolean; painted?: boolean; modeled?: boolean; way?: RaisedRoad["way"]; width: number; line: number[][] }[]).map(({ name, bridge, freeway, painted, modeled, way, width, line }) => ({
  name,
  bridge,
  freeway,
  way,
  modeled,
  width,
  concrete: !painted, // Painted ones match the bridge's own ramps beside them.
  line: line.map(([longitude, latitude, up]): Vec => [...toMeters(longitude, latitude), up]),
}));

/** Where trees have to be shorter than a road that runs over them. */
export const underRoads = listedRoads.flatMap(({ width, line }) =>
  line.slice(1).map((b, i) => ({
    from: line[i].slice(0, 2) as Flat,
    to: b.slice(0, 2) as Flat,
    reach: width / 2 + 4,
    below: Math.min(line[i][2], b[2]) - THICK - 1,
  })),
);

/**
 * How high the road under some wheels is, or nothing if they're not on one of
 * these. `heading` tells a road from the streets that cross below it.
 * Freeways only count if asked for.
 */
export function heightOn(roads: RaisedRoad[], [x, y]: Flat, heading: number, freeways = false): number | undefined {
  let best = Infinity;
  let up: number | undefined;
  for (const { line, freeway } of roads) {
    if (freeway && !freeways) continue;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      if (Math.abs(a[0] - x) > 40 || Math.abs(a[1] - y) > 40) continue;
      const [dx, dy, long] = [b[0] - a[0], b[1] - a[1], far(a, b)];
      if (!long || !sameWay(Math.atan2(dy, dx), heading)) continue;
      const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / long ** 2));
      const away = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
      const score = away + ASKEW * (1 - Math.abs(Math.cos(Math.atan2(dy, dx) - heading)));
      if (away < LANE && score < best) [best, up] = [score, a[2] + (b[2] - a[2]) * t];
    }
  }
  return up;
}

/** Whether two headings run along each other, either way round. */
export const sameWay = (a: number, b: number) => Math.abs(Math.cos(a - b)) > 0.64;

/** Draws the roads in the bridge's paint or in concrete, on piers that stay clear of any road below. */
export function addRaisedRoads(shapes: Shapes, roads: RaisedRoad[], bridgeSurface: Color) {
  const bridgePaint = shapes.color;
  shapes.newPart();
  for (const road of roads) {
    const { line, width, concrete, modeled } = road;
    if (modeled || line.every(([, , up]) => up === 0)) continue;
    const [paint, surface] = concrete ? [CONCRETE, PAVEMENT] : [bridgePaint, bridgeSurface];
    const walls = wallsBelow(line);
    const ends = [line[0], line[line.length - 1]].filter(([, , up]) => up < 1);
    const joints = line.map((p, i) => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      const long = far(a, b) || 1;
      const out: Flat = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
      const at = (side: number, z: number): Vec => [p[0] + out[0] * side, p[1] + out[1] * side, z];
      const fade = Math.max(0, ...ends.map((end) => 1 - far(p, end) / FADE));
      const { left, right, near } = road.meets?.[i] ?? { left: at(-width / 2, 0), right: at(width / 2, 0), near: 0 };
      const up = p[2] + 0.3 * (1 - near);
      // The bridge's own color gives way to the road's.
      const tone = surface.map((value, k) => value + (bridgeSurface[k] - value) * near) as Color;
      return { p, at, fade, tone, left: [left[0], left[1], up] as Vec, right: [right[0], right[1], up] as Vec, middle: [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2, up + 0.05] as Vec };
    });
    const lower = ([x, y, z]: Vec): Vec => [x, y, z < walls ? 0 : z - THICK];
    for (let i = 1; i < joints.length; i++) {
      const [a, b] = [joints[i - 1], joints[i]];
      const [fa, fb] = [-a.fade, -b.fade];
      shapes.polygon([a.left, b.left, b.right, a.right], false, [fa, fb, fb, fa], [a.tone, b.tone, b.tone, a.tone]);
      shapes.color = paint;
      shapes.polygon([b.left, a.left, lower(a.left), lower(b.left)], false, [fb, fa, fa, fb]);
      shapes.polygon([a.right, b.right, lower(b.right), lower(a.right)], false, [fa, fb, fb, fa]);
      if (concrete && i % 2 && !a.fade && !b.fade) {
        shapes.color = STRIPE;
        shapes.beam(a.middle, b.middle, 0.5);
        shapes.color = paint;
      }
      const top = b.p[2] - THICK;
      if (i % PIERS_EVERY || top < walls) continue;
      const below = roads.filter((other) => other !== road && other.line.some((q) => q[2] < top - 3 && far(q, b.p) < (other.width + width) / 2));
      if (!below.length) shapes.beam([b.p[0], b.p[1], 0], [b.p[0], b.p[1], top], 2);
      else if (below.every((other) => other.line.some((q) => far(q, b.p) < 5))) {
        // Right on top of another road, so it stands with a leg on either side.
        const side = Math.max(width, ...below.map((other) => other.width)) / 2 + 1.5;
        for (const s of [-side, side]) shapes.beam(b.at(s, 0), b.at(s, top), 1.8);
        shapes.beam(b.at(-side, top), b.at(side, top), 2);
      }
    }
  }
}
