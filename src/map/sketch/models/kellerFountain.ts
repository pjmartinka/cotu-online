// Keller Fountain: concrete cliffs with water pouring over them, and square stones to
// stand on in the pool below. The moving water is in src/traffic/falls.ts. People can
// climb up here, so `ledgeAt` says how high it is.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline } from "./Shapes";

// Everything is measured from the top of the falls: u runs downhill from Fourth toward
// Third, and v along the cliff from Clay toward Market.
const TILT = (21 * Math.PI) / 180;
const MIDDLE: Flat = [-623.3, 833.9];
const line = new Axis(MIDDLE, [MIDDLE[0] + Math.cos(TILT), MIDDLE[1] + Math.sin(TILT)]);

// All of it is about half again as tall as in life, so the falls show from farther out.
const DECK = 6.4;
const POOL = 0.5;

const PALE = rgb("#e9e2d4");
const SLAB = rgb("#f3ede1");
const SEAM = rgb("#c9beac");
const CLIFF = rgb("#ad7460");
const TOP = rgb("#cb9a83");
const GROOVE = rgb("#84503f");
const WATER = rgb("#86c5d3");
const FALL = rgb("#d3edf4");
const LAWN = rgb("#a9c957");
const BUSH = rgb("#7fa349");

type Block = { u: Flat; v: Flat; top: number; /** Water goes over the front. */ wet?: boolean };
/** The cliff, from Market to Clay. In life the tallest two are dry, and everybody climbs on them. */
const cliffs: Block[] = [
  { u: [3, 8.8], v: [1.6, 7.5], top: 5.5, wet: true },
  { u: [3.2, 8.4], v: [-4, 1.6], top: 4.9, wet: true },
  { u: [4.6, 10.2], v: [-7, -4], top: 3.7, wet: true },
  { u: [3.6, 9.8], v: [-11.2, -7], top: 8.2 },
  { u: [3.4, 8], v: [-13.6, -11.2], top: 5.1, wet: true },
  { u: [3.4, 9], v: [-15.8, -13.6], top: 6, wet: true },
  { u: [3.4, 9.8], v: [-20, -15.8], top: 8.2 },
  { u: [3.4, 7.6], v: [-22.5, -20], top: 3.4, wet: true },
];
/** The steps the water comes down on its way to the edge. */
const cascades: Block[] = [
  { u: [1.8, 4.6], v: [-7, 1.6], top: 5.4, wet: true },
  { u: [0.4, 1.8], v: [-7, 1.6], top: 5.9, wet: true },
];
const deck: Block[] = [
  { u: [-18, 0.4], v: [-22.5, 7.5], top: DECK },
  { u: [0.4, 3.4], v: [-22.5, -7], top: DECK },
  { u: [0.4, 3], v: [1.6, 7.5], top: DECK },
];
const streams: [u: Flat, v: Flat][] = [[[-5, 0.4], [-3.8, 1]], [[-2, 0.4], [-9, -3.8]], [[0.4, 3.4], [-18.5, -11]]];
/** How far the planted banks around the top reach, to the west, the north and the south. */
const BANK = { west: 3.5, north: 1.6, south: 4.5 };

const LEAN = 1.2; // The cliffs are wider at the bottom.

/** How high the fountain is here, for anyone standing on it. Nothing if it's somewhere else, or in the pool. */
export function ledgeAt(p: Flat): number | undefined {
  const [u, v] = line.measure(p);
  if (u < -18 - BANK.west || u > 10.2 || v < -22.5 - BANK.north || v > 7.5 + BANK.south) return undefined;
  const on = [...cliffs, ...cascades, ...deck].filter((block) => u >= block.u[0] && u <= block.u[1] && v >= block.v[0] && v <= block.v[1]);
  if (on.length) return Math.max(...on.map(({ top }) => top));
  if (u > 3) return undefined;
  const down = Math.max((-18 - u) / BANK.west, (-22.5 - v) / BANK.north, (v - 7.5) / BANK.south);
  return DECK * Math.max(0, 1 - down);
}

/** On top of the dry cliffs, and in the water at the edge. */
export const lookouts: Flat[] = [[7.4, -9], [7.4, -17.8], [5.8, -1.2]].map(([u, v]) => line.at(u, v, 0).slice(0, 2) as Flat);

/** Each sheet of falling water, from its top left corner, clockwise as it's seen from the front. */
export const falls: Vec[][] = [];
for (const { u, v, top } of cliffs.filter(({ wet }) => wet)) {
  const [near, far] = [u[1] + 0.12, u[1] + LEAN + 0.12];
  falls.push([line.at(near, v[0] + 0.15, top), line.at(near, v[1] - 0.15, top), line.at(far, v[1] - 0.15, POOL), line.at(far, v[0] + 0.15, POOL)]);
}
// Around the corner of the one that sticks out.
falls.push([line.at(10.2, -3.9, 3.7), line.at(8.5, -3.9, 3.7), line.at(9.7, -3.5, POOL), line.at(11.4, -3.5, POOL)]);

const box = (u: Flat, v: Flat) => outline(line, u[0], u[1], v[0], v[1]);
function flat(shapes: Shapes, color: number[], u: Flat, v: Flat, z: number) {
  shapes.color = color;
  shapes.polygon(box(u, v).map(([x, y]): Vec => [x, y, z]), true);
}

function addCliff(shapes: Shapes, { u, v, top, wet }: Block) {
  const ring = (more: number, z: number): Vec[] => [line.at(u[0], v[0] - more * 0.3, z), line.at(u[1] + more, v[0] - more * 0.3, z), line.at(u[1] + more, v[1] + more * 0.3, z), line.at(u[0], v[1] + more * 0.3, z)];
  shapes.color = CLIFF;
  const [low, high] = [ring(LEAN, 0), ring(0, top)];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    shapes.polygon([high[i], high[j], low[j], low[i]], true);
  }
  shapes.color = wet ? WATER : TOP;
  shapes.polygon(high, true);
  // The marks of the boards the concrete was poured in.
  shapes.color = GROOVE;
  shapes.newPart();
  const mark = (a: Vec, b: Vec, from: Vec, to: Vec, count: number) => {
    for (let i = 1; i < count; i++) {
      // Just off the wall, or it would hide half of each line.
      const at = (p: Vec, q: Vec): Vec => [p[0] + ((q[0] - p[0]) * i) / count + 0.12, p[1] + ((q[1] - p[1]) * i) / count + 0.16, p[2]];
      shapes.beam(at(a, b), at(from, to), 0.16);
    }
  };
  if (!wet) mark(high[1], high[2], low[1], low[2], 4);
  mark(high[2], high[3], low[2], low[3], 5);
}

function addDeck(shapes: Shapes) {
  for (const { u, v, top } of deck) {
    shapes.color = PALE;
    shapes.newPart();
    shapes.prism(box(u, v), 0, top);
  }
  // One floor over all of it, without the lines in between.
  shapes.color = SEAM;
  shapes.newPart();
  for (const u of [-13.5, -9]) shapes.beam(line.at(u, -22.5, DECK + 0.05), line.at(u, 7.5, DECK + 0.05), 0.16);
  for (const v of [-15, -6]) shapes.beam(line.at(-18, v, DECK + 0.05), line.at(-5, v, DECK + 0.05), 0.16);
  // Low walls to sit on.
  shapes.color = SLAB;
  shapes.prism(box([-6.2, 0.4], [1.6, 2.6]), DECK, DECK + 0.8);
  shapes.prism(box([-14, -9], [-10.5, -9.4]), DECK, DECK + 0.8);
  flat(shapes, LAWN, [-17.6, -14], [-9.4, -3], DECK + 0.12);
  for (const [u, v] of streams) flat(shapes, WATER, u, v, DECK + 0.14);

  const [w, e, n, s] = [-18, 3, -22.5, 7.5];
  const up = (u: number, v: number): Vec => line.at(u, v, DECK);
  const down = (u: number, v: number): Vec => line.at(u, v, 0);
  const bank = (...points: Vec[]) => {
    shapes.color = LAWN;
    shapes.polygon(points, true);
  };
  bank(up(w, s), up(w, n), down(w - BANK.west, n - BANK.north), down(w - BANK.west, s + BANK.south));
  bank(up(e, s), up(w, s), down(w - BANK.west, s + BANK.south), down(e, s + BANK.south));
  bank(line.at(8.8, s, 4.4), up(e, s), down(e, s + BANK.south), down(10, s + 2.4));
  bank(up(w, n), up(e, n), down(e, n - BANK.north), down(w - BANK.west, n - BANK.north));
  shapes.color = BUSH;
  for (const [u, t, r] of [[-15, 0.45, 1.5], [-11.5, 0.7, 1.2], [-8.4, 0.35, 1.6], [-4.6, 0.62, 1.3], [-1, 0.4, 1.6], [2.2, 0.66, 1.3], [5.6, 0.45, 1.4], [8.6, 0.5, 1]]) {
    const z = (u > 3 ? 5 : DECK) * (1 - t) - 0.3;
    const [x, y] = line.at(u, s + BANK.south * t, 0);
    shapes.turned([x, y], [[r, z], [r * 1.1, z + r * 0.6], [r * 0.7, z + r * 1.2], [0.01, z + r * 1.45]], 9);
  }
}

function addPool(shapes: Shapes) {
  // The broad steps up to Third, then the pool, level with its edge.
  flat(shapes, PALE, [3, 32], [-23.5, 11.6], 0.06);
  for (let u = 25; u < 32; u += 1.5) flat(shapes, SEAM, [u, u + 0.35], [-19, 7], 0.14);
  const edge: Flat[] = [[5, -23], [13.4, -23], [13.4, -17.8], [23.6, -17.8], [23.6, 1.4], [13.4, 1.4], [13.4, 8.6], [5, 8.6]];
  const ring = (more: number) => edge.map(([u, v]): Flat => line.at(u + (u > 5 ? more : 0), v + (v > -18.5 && v < 1.5 && u < 14 ? 0 : 1) * Math.sign(v) * more, 0).slice(0, 2) as Flat);
  shapes.color = SLAB;
  shapes.prism(ring(0.7), 0, POOL - 0.05);
  shapes.color = WATER;
  shapes.polygon([[5, -23], [13.4, -23], [13.4, 8.6], [5, 8.6]].map(([u, v]) => line.at(u, v, POOL)), true);
  shapes.newPart();
  shapes.polygon([[13.4, -17.8], [23.6, -17.8], [23.6, 1.4], [13.4, 1.4]].map(([u, v]) => line.at(u, v, POOL)));
  // Where the falls come down.
  shapes.color = rgb("#eefaff");
  for (const { u, v, wet } of cliffs) if (wet) shapes.polygon(box([u[1] + LEAN - 0.2, u[1] + LEAN + 1.3], [v[0] - 0.1, v[1] + 0.1]).map(([x, y]): Vec => [x, y, POOL + 0.08]), true);
  // Square stones to stand on.
  for (const [u, v, top] of [
    [[14, 19], [-16.8, -12], 1.3], [[18, 22.4], [-15.2, -10.4], 0.95], [[13.2, 18.2], [-8.4, -3], 1.3],
    [[15.6, 20.6], [-10.6, -6.6], 1.7], [[18.6, 22.8], [-8, -3.4], 1.1], [[16.4, 21], [-3.6, 0.4], 1.45],
  ] as [Flat, Flat, number][]) {
    shapes.color = SLAB;
    shapes.prism(box(u, v), POOL, top);
  }
}

export const kellerFountain: Landmark = {
  add(shapes) {
    shapes.ownInk = true;
    addPool(shapes);
    addDeck(shapes);
    for (const block of [...cascades, ...cliffs]) addCliff(shapes, block);
    shapes.color = FALL;
    for (const sheet of falls) shapes.polygon(sheet, true);
    shapes.ownInk = false;
  },
  clearings: [
    { from: line.at(-14, -8, 0).slice(0, 2) as Flat, to: line.at(28, -8, 0).slice(0, 2) as Flat, reach: 15 },
    // The near side, where tall trees would hide the falls.
    { from: line.at(-14, 10, 0).slice(0, 2) as Flat, to: line.at(30, 12, 0).slice(0, 2) as Flat, reach: 9 },
    { from: line.at(14, 22, 0).slice(0, 2) as Flat, to: line.at(36, 10, 0).slice(0, 2) as Flat, reach: 9 },
  ],
};
