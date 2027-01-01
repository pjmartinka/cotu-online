// KGW, channel 8, built in 1965: white folded concrete up on tree-like columns, and the
// mast on three legs on the roof. Laid out from aerial photos. The mast and the windows are a
// bit taller than life, and the sign out front is bigger.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline } from "./Shapes";

const WHITE = rgb("#fbf8f0");
const CONCRETE = rgb("#ece6d9");
const BROWN = rgb("#8d4a3f");
const GLASS = rgb("#566f7c");
const DARK = rgb("#3b4248");
const MAST = rgb("#6d5148");
const ROOF = rgb("#a98279");
const GRAY = rgb("#9a9c9e");
const DISH = rgb("#e1e5e6");
const LEAF = rgb("#8fb35a");
const MAPLE = rgb("#9c4352");

/** The back wall, from west to east. `side` comes forward, to the front door on Jefferson. */
const back = new Axis([-1425, 218.8], [-1376.3, 237.8]);
const EAST = back.length;
const FRONT = 58.6;
/** The front half is narrower, and starts here. */
const WING = { t: 28, s: 37.2 };
const spot = (t: number, s: number) => back.at(t, s, 0).slice(0, 2) as Flat;

// Heights: under the upper floor, its floor, the window sill, the lip of a hood, the roof.
const [UNDER, FLOOR, SILL, LIP, TOP] = [5.2, 6, 7.5, 10.6, 12.4];
const MAST_TOP = 41;

type Box = [t0: number, t1: number, s0: number, s1: number];
function block(shapes: Shapes, color: number[], box: Box, low: number, high: number, taper = 1) {
  shapes.color = color;
  shapes.prism(outline(back, ...box), low, high, taper);
}

/** One fold of the roof: four slopes up to a ridge. Without `creased`, only its edge gets an outline. */
function addFold(shapes: Shapes, [t0, t1, s0, s1]: Box, creased: boolean) {
  const high = TOP + 1.4;
  const half = Math.min(t1 - t0, s1 - s0) / 2;
  const [a, b, c, d] = [back.at(t0, s0, TOP), back.at(t1, s0, TOP), back.at(t1, s1, TOP), back.at(t0, s1, TOP)];
  const [p, q] = [back.at(t0 + half, s0 + half, high), back.at(t1 - half, s1 - half, high)];
  const faces: Vec[][] = t1 - t0 < s1 - s0 ? [[a, b, p], [b, c, q, p], [c, d, q], [d, a, p, q]] : [[a, b, q, p], [b, c, q], [c, d, p, q], [d, a, p]];
  shapes.newPart();
  for (const face of faces) shapes.polygon(face, creased);
}

/** Folds side by side: `across` of them from west to east, or `down` from back to front. */
function addFolds(shapes: Shapes, [t0, t1, s0, s1]: Box, across: number, down: number, creased = false) {
  const [wide, deep] = [(t1 - t0) / across, (s1 - s0) / down];
  for (let i = 0; i < across; i++) for (let k = 0; k < down; k++) addFold(shapes, [t0 + i * wide, t0 + (i + 1) * wide, s0 + k * deep, s0 + (k + 1) * deep], creased);
}

/** The upper floor along one wall: windows under white hoods, which fold back to a point between them. */
function addHoods(shapes: Shapes, from: Flat, to: Flat, count: number) {
  const wall = new Axis(spot(...from), spot(...to));
  const wide = wall.length / count;
  const face = (color: number[], t0: number, t1: number, out: number, low: number, high: number) => {
    shapes.color = color;
    shapes.polygon([wall.at(t0, out, high), wall.at(t1, out, high), wall.at(t1, out, low), wall.at(t0, out, low)], true);
  };
  face(WHITE, 0, wall.length, 0.3, UNDER, FLOOR);
  face(BROWN, 0, wall.length, 0.2, FLOOR, SILL);
  face(GLASS, 0, wall.length, 0.1, SILL, TOP);
  for (let i = 0; i < count; i++) {
    const [a, b] = [i * wide, (i + 1) * wide];
    const [rim0, rim1] = [wall.at(a, 0.1, TOP), wall.at(b, 0.1, TOP)];
    const [lip0, lip1] = [wall.at(a + 1.3, 1, LIP), wall.at(b - 1.3, 1, LIP)];
    const [foot0, foot1] = [wall.at(a, 0.35, FLOOR), wall.at(b, 0.35, FLOOR)];
    shapes.color = WHITE;
    shapes.polygon([rim0, rim1, lip1, lip0], true);
    shapes.polygon([rim0, lip0, wall.at(a + 0.3, 0.35, SILL), foot0], true);
    shapes.polygon([rim1, foot1, wall.at(b - 0.3, 0.35, SILL), lip1], true);
  }
}

/** A column that opens up like a tree to hold the floor above. */
function addColumn(shapes: Shapes, t: number, s: number) {
  const square = (r: number): Box => [t - r, t + r, s - r, s + r];
  block(shapes, CONCRETE, square(0.75), 0, 2.8, 0.75);
  block(shapes, CONCRETE, square(0.56), 2.8, UNDER, 3.6);
}

function addBuilding(shapes: Shapes) {
  // Solid at the back, and set back under the front.
  block(shapes, BROWN, [0.3, EAST - 0.3, 0.3, WING.s - 0.5], 0, UNDER);
  block(shapes, DARK, [WING.t + 2.5, EAST - 2.5, WING.s - 1, FRONT - 4], 0, UNDER);
  block(shapes, CONCRETE, [0, EAST, 0, WING.s], UNDER, TOP - 0.1);
  block(shapes, CONCRETE, [WING.t, EAST, WING.s - 1, FRONT], UNDER, TOP - 0.1);

  shapes.color = WHITE;
  addFolds(shapes, [WING.t, EAST, WING.s, FRONT], 4, 1, true);
  addFolds(shapes, [0, 9.4, 26.6, WING.s], 1, 2);
  addFolds(shapes, [9.4, EAST, 26.6, WING.s], 7, 1);
  addFolds(shapes, [0, 9.4, 0, 25.4], 1, 4);
  addFolds(shapes, [9.4, 36, 0, 7.5], 4, 1);
  addFolds(shapes, [9.4, 29.4, 7.5, 25.4], 3, 1);
  addFolds(shapes, [36, EAST, 0, 25.4], 1, 4);

  addHoods(shapes, [WING.t, FRONT], [EAST, FRONT], 4);
  addHoods(shapes, [EAST, FRONT], [EAST, 26], 5);
  addHoods(shapes, [WING.t, WING.s], [WING.t, FRONT], 3);
  addHoods(shapes, [0, WING.s], [WING.t, WING.s], 4);
  const bay = (EAST - WING.t) / 4;
  for (let i = 0; i < 5; i++) addColumn(shapes, WING.t + 0.9 + (i * (bay * 4 - 1.8)) / 4, FRONT - 0.9);
  for (const s of [WING.s + 6, WING.s + 13]) for (const t of [WING.t + 0.9, EAST - 0.9]) addColumn(shapes, t, s);

  // The way in, in warm wood.
  block(shapes, rgb("#a5683f"), [39, 41.4, FRONT - 4.2, FRONT - 3.8], 0, 3.6);
  block(shapes, GRAY, [39.5, 45, 28.2, 33.4], TOP, TOP + 3.2);
}

function addMast(shapes: Shapes) {
  const [t, s] = [33, 20];
  const [x, y] = spot(t, s);
  const deck = TOP + 6;
  shapes.color = MAST;
  shapes.newPart();
  for (const angle of [0.5, 2.6, 4.7]) {
    const foot = (r: number, z: number) => back.at(t + Math.cos(angle) * r, s + Math.sin(angle) * r, z);
    shapes.beam(foot(3.6, TOP), foot(0.9, deck + 2), 0.8);
    shapes.beam(foot(2.3, TOP + 3.9), back.at(t, s, TOP + 3.9), 0.5);
  }
  shapes.turned([x, y], [[1.9, deck], [1.9, deck + 0.5], [1.15, deck + 0.6], [0.62, MAST_TOP - 6.4], [0.95, MAST_TOP - 6.3], [0.95, MAST_TOP - 4.6], [0.55, MAST_TOP - 4.5], [0.5, MAST_TOP - 2.8]], 10);
  shapes.color = WHITE;
  shapes.turned([x, y], [[0.62, MAST_TOP - 2.8], [0.62, MAST_TOP], [0.02, MAST_TOP + 0.2]], 10);
}

/** A satellite dish on a post, looking up to the south like all of them do here. */
function addDish(shapes: Shapes, [x, y]: Flat, low: number, size: number) {
  const [lean, rise] = [0.72, 0.69];
  const middle = low + size * 0.75 + 0.5;
  shapes.color = GRAY;
  shapes.newPart();
  shapes.beam([x, y, low], [x, y, middle], 0.4);
  const ring = (r: number, out: number): Vec[] =>
    Array.from({ length: 16 }, (_, i): Vec => {
      const [a, b] = [Math.cos((i / 8) * Math.PI) * r, Math.sin((i / 8) * Math.PI) * r];
      return [x + a, y + b * rise + out * lean, middle - b * lean + out * rise];
    });
  shapes.color = DISH;
  shapes.loft([ring(size, size * 0.35), ring(size * 0.6, size * 0.12), ring(0.05, 0)]);
  shapes.color = GRAY;
  shapes.newPart();
  const tip: Vec = [x, y + size * 0.8 * lean, middle + size * 0.8 * rise];
  for (const i of [3, 8, 13]) shapes.beam(ring(size, size * 0.35)[i], tip, 0.15);
}

/** The older half along 16th, with a flat roof full of dishes. */
function addOldHalf(shapes: Shapes) {
  block(shapes, rgb("#c98a78"), [-25.5, 0, 0, 30.6], 0, 7.6);
  block(shapes, CONCRETE, [-25.8, 0, -0.3, 30.9], 7.6, 8.2);
  block(shapes, ROOF, [-25, -0.1, 0.5, 30.1], 8.2, 8.3);
  for (const s of [22.6, 26.2]) block(shapes, rgb("#c4dbe6"), [-13, -1, s, s + 2.4], 8.3, 9.3);
  addDish(shapes, [-1452.8, 234.7], 8.3, 2);
  addDish(shapes, [-1445.9, 232], 8.3, 2.4);
  addDish(shapes, [-1436.5, 238], 8.3, 1.8);
  // Two more by the cars.
  addDish(shapes, [-1365.5, 265.5], 0, 2.5);
  addDish(shapes, [-1359, 268.5], 0, 2.5);
}

export function addShrub(shapes: Shapes, [x, y]: Flat, color: number[], r: number, low = 0) {
  shapes.color = color;
  shapes.turned([x, y], [[r * 0.5, low], [r, low + r * 0.5], [r * 0.85, low + r], [r * 0.4, low + r * 1.4], [0.02, low + r * 1.5]], 9);
}

/** The red brick drive around a bed of plants, and the sign in the middle of it. */
function addDrive(shapes: Shapes) {
  const outer: Flat[] = [[-1423.4, 301.9], [-1420.6, 294.2], [-1416, 289], [-1402, 293.9], [-1400.5, 299.1], [-1403.8, 308.9]];
  const inner: Flat[] = [[-1419.5, 303.3], [-1418.5, 299.8], [-1415.7, 296.3], [-1411.1, 296.3], [-1406, 301.2], [-1407.7, 307.6]];
  shapes.color = rgb("#c08d84");
  shapes.newPart();
  const up = ([x, y]: Flat, z: number): Vec => [x, y, z];
  for (let i = 1; i < outer.length; i++) shapes.polygon([up(outer[i - 1], 0.06), up(outer[i], 0.06), up(inner[i], 0.06), up(inner[i - 1], 0.06)]);
  shapes.color = rgb("#a8978a");
  shapes.prism(inner, 0, 0.35);
  for (const [x, y, r, color] of [[-1416.8, 299.6, 0.9, LEAF], [-1409, 300.6, 0.8, LEAF], [-1409.4, 304.4, 1, LEAF], [-1414.6, 298, 1.1, MAPLE], [-1417.4, 302.4, 0.7, LEAF]] as const) addShrub(shapes, [x, y], color, r, 0.3);
  // Japanese maples on both sides of the door.
  for (const t of [34.1, 46.2]) {
    const at = spot(t, FRONT + 2.4);
    shapes.color = MAST;
    shapes.newPart();
    shapes.beam([...at, 0], [...at, 1.8], 0.3);
    addShrub(shapes, at, MAPLE, 1.7, 1.4);
  }

  const sign = new Axis([-1415.9, 302], [-1410.1, 304.2]);
  const panel = (color: string, low: number, high: number) => {
    shapes.color = rgb(color);
    shapes.prism(outline(sign, 0, sign.length, -0.4, 0.4), low, high);
  };
  panel("#2f5a86", 0.3, 2.6);
  panel("#3f8d57", 2.6, 5.4);
  const letters: Flat[][][] = [
    [[[0, 0], [0, 1]], [[1, 1], [0, 0.4]], [[0.35, 0.6], [1, 0]]],
    [[[1, 0.85], [0.5, 1], [0, 0.7], [0, 0.3], [0.5, 0], [1, 0.15], [1, 0.5], [0.55, 0.5]]],
    [[[0, 1], [0.25, 0], [0.5, 0.7], [0.75, 0], [1, 1]]],
    [[[0.5, 0.53], [0.05, 0.75], [0.5, 1], [0.95, 0.75], [0.5, 0.53], [0, 0.25], [0.5, 0], [1, 0.25], [0.5, 0.53]]],
  ];
  shapes.color = WHITE;
  letters.forEach((strokes, i) => {
    shapes.newPart();
    const r = 0.17;
    for (const stroke of strokes) {
      for (let k = 1; k < stroke.length; k++) {
        const [[u0, v0], [u1, v1]] = [stroke[k - 1], stroke[k]].map(([u, v]): Flat => [0.55 + i * 1.33 + u * 0.95, 3.15 + v * 1.7]);
        const long = Math.hypot(u1 - u0, v1 - v0);
        const [du, dv] = [((u1 - u0) / long) * r, ((v1 - v0) / long) * r];
        shapes.polygon([sign.at(u0 - du - dv, 0.5, v0 - dv + du), sign.at(u1 + du - dv, 0.5, v1 + dv + du), sign.at(u1 + du + dv, 0.5, v1 + dv - du), sign.at(u0 - du + dv, 0.5, v0 - dv - du)]);
      }
    }
  });
}

export const kgw: Landmark = {
  add(shapes) {
    shapes.ownInk = true;
    addBuilding(shapes);
    addMast(shapes);
    addOldHalf(shapes);
    addDrive(shapes);
    shapes.ownInk = false;
  },
  replaces: [{ at: [-1410, 245], reach: 12 }],
  clearings: [
    { from: spot(14, 15), to: spot(40, 15), reach: 15 },
    { from: spot(40, 40), to: spot(40, 72), reach: 15 },
    { from: spot(-12, 12), reach: 15 },
  ],
};
