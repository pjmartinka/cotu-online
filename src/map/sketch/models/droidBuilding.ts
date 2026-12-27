// The eight-sided glass tower at 220 NW 2nd that everyone calls the R2-D2
// building. Here it gets the lens and the red light to go with it. Its walls
// are drawn in `facade` in shaders.ts.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { GLASS, type Landmark } from "./landmark";
import type { Shapes, Vec } from "./Shapes";

const WALLS = 47; // Meters up to where the shoulders start.
const ROOF = 63;
const MIDDLE: Flat = [-60.4, -531.3];

const [cx, cy] = MIDDLE;
// Clockwise from above. Long sides and short ones take turns.
const sides: Flat[] = [
  [-84.4, -534.9], [-65.2, -554.9], [-55.5, -555.3], [-36.7, -536.5], [-36.3, -526.5], [-53.9, -507.3], [-63.9, -507.3], [-84, -524.8],
];
const inward = 0.7;
const SLOPE = rgb("#7fa3b8");
const PANEL = rgb("#e9eef2");
const RIB = rgb("#c9d8e0");

const between = (a: Vec, b: Vec, t: number) => a.map((v, i) => v + (b[i] - v) * t) as Vec;

function addShoulders(shapes: Shapes) {
  const low = sides.map(([x, y]): Vec => [x, y, WALLS]);
  const high = sides.map(([x, y]): Vec => [cx + (x - cx) * inward, cy + (y - cy) * inward, ROOF]);
  low.forEach((a, i) => {
    const j = (i + 1) % low.length;
    const long = i % 2 === 0;
    shapes.color = SLOPE;
    shapes.polygon([high[i], high[j], low[j], a], true);
    // Ribs in the glass, and pale squares on the short sides.
    if (long) {
      shapes.color = RIB;
      shapes.newPart();
      for (const t of [0.2, 0.4, 0.6, 0.8]) shapes.beam(between(high[i], high[j], t), between(a, low[j], t), 0.35);
    } else {
      shapes.color = PANEL;
      const at = (t: number, up: number) => between(between(a, low[j], t), between(high[i], high[j], t), up).map((v, k) => v + (k < 2 ? ((k ? a[1] - cy : a[0] - cx) * 0.004) : 0.1)) as Vec;
      shapes.polygon([at(0.12, 0.88), at(0.88, 0.88), at(0.88, 0.45), at(0.12, 0.45)], true);
    }
  });
  shapes.color = rgb("#f1f1ec");
  shapes.prism(high.map(([x, y]): Flat => [x, y]), ROOF, ROOF + 1.2);
  shapes.color = rgb("#cdd2d6");
  shapes.prism([[-62, -545], [-52, -545], [-52, -538], [-62, -538]], ROOF + 1.2, ROOF + 4);
}

/** The lens and the light, on the big slope that faces us. */
function addFace(shapes: Shapes) {
  const [a, b] = [sides[4], sides[5]];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  // Right along the slope, up it, and straight out of it.
  const right: Vec = [(a[0] - b[0]) / long, (a[1] - b[1]) / long, 0];
  const out: Flat = [-right[1], right[0]];
  const back = ((out[0] * (a[0] - cx) + out[1] * (a[1] - cy)) * (1 - inward)) / Math.hypot((out[0] * (a[0] - cx) + out[1] * (a[1] - cy)) * (1 - inward), ROOF - WALLS);
  const rise = Math.sqrt(1 - back * back);
  const up: Vec = [-out[0] * back, -out[1] * back, rise];
  const away: Vec = [out[0] * rise, out[1] * rise, back];
  const half = (inward + 1) / 2;
  const middle: Vec = [cx + ((a[0] + b[0]) / 2 - cx) * half, cy + ((a[1] + b[1]) / 2 - cy) * half, (WALLS + ROOF) / 2];
  /** A round thing on the slope: pairs of radius and how far it sticks out. */
  const round = (x: number, y: number, color: string, profile: Flat[]) => {
    shapes.color = rgb(color);
    const rings = profile.map(([radius, depth]) =>
      Array.from({ length: 24 }, (_, i): Vec => {
        const angle = (-i / 24) * Math.PI * 2;
        const [u, v] = [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
        return middle.map((m, k) => m + right[k] * u + up[k] * v + away[k] * depth) as Vec;
      }),
    );
    shapes.loft(rings);
    shapes.polygon(rings[rings.length - 1]);
  };
  round(-2, 1.4, "#3f6fb0", [[7.4, 0], [7.4, 1]]);
  round(-2, 1.4, "#e4eaee", [[6.1, 1], [6.1, 2.2]]);
  round(-2, 1.4, "#1f2833", [[5, 2.2], [4.6, 3.6], [3.2, 4.6], [1.4, 5]]);
  round(-3.6, 3.4, "#f4f8fb", [[1.1, 4.4], [0.9, 5.2]]);
  round(7.6, -4, "#e4eaee", [[2.8, 0], [2.8, 1]]);
  round(7.6, -4, "#e8322e", [[2.1, 1], [1.7, 2], [0.8, 2.4]]);
}

/** The low part around it: two stories, with glass sloping down from the tower at the corners. */
function addPodium(shapes: Shapes) {
  const corners: Flat[] = [[-84.8, -555.8], [-37.2, -555.6], [-35.4, -496.8], [-83.1, -495.6]];
  shapes.color = rgb("#d8cfbf");
  shapes.prism(corners, 0, 8);
  shapes.color = rgb("#5e6a72");
  const [, , corner, west] = corners;
  for (const [from, to, count] of [[west, corner, 8], [corner, corners[1], 10]] as [Flat, Flat, number][]) {
    const at = (t: number, z: number): Vec => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, z];
    const out = from === west ? [0, 0.12] : [0.12, 0];
    for (let i = 0; i < count; i++) {
      const [t0, t1] = [(i + 0.14) / count, (i + 0.86) / count];
      shapes.polygon([at(t0, 6), at(t1, 6), at(t1, 0.6), at(t0, 0.6)].map(([x, y, z]): Vec => [x + out[0], y + out[1], z]), true);
    }
  }
  // Glass from the tower's long side down to the corner of the block.
  const skirt = (a: Flat, b: Flat, tip: Flat, a2: Flat, b2: Flat) => {
    const peak = 21;
    const far = Math.hypot(tip[0] - (a[0] + b[0]) / 2, tip[1] - (a[1] + b[1]) / 2);
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const height = ([x, y]: Flat) => peak - ((peak - 7) * Math.abs((x - a[0]) * (b[1] - a[1]) - (y - a[1]) * (b[0] - a[0]))) / long / far;
    const up = (p: Flat): Vec => [...p, height(p)];
    shapes.color = rgb("#6d9ab8");
    shapes.polygon([up(a), up(a2), up(tip), up(b2), up(b)], true);
    shapes.color = RIB;
    shapes.newPart();
    for (const t of [0.25, 0.5, 0.75]) {
      const top = between(up(a), up(b), t);
      const foot = t < 0.5 ? between(up(a2), up(tip), t * 2) : between(up(tip), up(b2), t * 2 - 1);
      shapes.beam([top[0], top[1], top[2] + 0.1], [foot[0], foot[1], foot[2] + 0.1], 0.35);
    }
    shapes.color = rgb("#8d979c");
    for (const [p, q] of [[a2, tip], [tip, b2]]) shapes.polygon([up(p), up(q), [...q, 8], [...p, 8]], true);
  };
  skirt(sides[4], sides[5], [-35.4, -496.8], [-35.9, -526.5], [-53.9, -496.4]);
  skirt(sides[2], sides[3], [-37.2, -555.6], [-55.5, -555.6], [-36.8, -536.5]);
}

function addDroidBuilding(shapes: Shapes) {
  addPodium(shapes);
  addShoulders(shapes);
  addFace(shapes);
}

const facades: Landmark["facades"] = [
  { at: MIDDLE, reach: 6, look: GLASS, color: "#8f7e5e", tall: WALLS, over: 40 },
];

export const droidBuilding: Landmark = { add: addDroidBuilding, facades };
