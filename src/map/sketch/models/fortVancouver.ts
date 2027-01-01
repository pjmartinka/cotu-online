// Fort Vancouver, the Hudson's Bay Company's log fort across the river: a wall of pointed
// posts, the tower in its corner, and the buildings that have been put back up inside.
// The outlines are from the map data and aerial photos. The heights are judged from a
// picture, and the wall, its points and the tower are taller than life.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const TIMBER = ["#b3a08c", "#a8947f", "#bfae9a"].map(rgb);
const PLANKS = rgb("#b9a893");
const OLD_ROOF = rgb("#8f8580");
const NEW_ROOF = rgb("#e9a877");
const WHITE = rgb("#f8f5ec");
const DOOR = rgb("#b5483f");
const DARK = rgb("#57525a");
const PATH = rgb("#e3d5bb");
const SOIL = rgb("#9c8068");
const HAY = rgb("#e6d484");
const LEAF = rgb("#5f9a4c");
const IRON = rgb("#3f3e48");

/** Along the north wall from the tower. Everything in here is square to it: how far along, then how far south. */
const fort = new Axis([565, -11429.6], [787.6, -11459.4]);
const LONG = fort.length;
const DEEP = 97;
const WALL = 5.6;
const GATE = 7;
/** Across from each other, in the north wall and the south one. */
const GATES = [158.7, 159.9];

/** West, east, north, south. */
type Box = [t0: number, t1: number, s0: number, s1: number];

const flat = (shapes: Shapes, color: number[], [t0, t1, s0, s1]: Box, z = 0.05) => {
  shapes.color = color;
  shapes.polygon([fort.at(t0, s0, z), fort.at(t1, s0, z), fort.at(t1, s1, z), fort.at(t0, s1, z)], true);
};

const block = (shapes: Shapes, color: number[], [t0, t1, s0, s1]: Box, low: number, high: number) => {
  shapes.color = color;
  shapes.prism(outline(fort, t0, t1, s0, s1), low, high);
};

/** A roof with its ridge along the longer side. With no slope at the ends, those are walls up to the top. */
function addRoof(shapes: Shapes, [t0, t1, s0, s1]: Box, low: number, high: number, slope: number, roof: number[], ends: number[]) {
  const [out, over] = [0.7, slope ? 0.7 : 0.4];
  const along = t1 - t0 >= s1 - s0;
  const [a0, a1, b0, b1] = along ? [t0, t1, s0, s1] : [s0, s1, t0, t1];
  const at = (a: number, b: number, z: number) => (along ? fort.at(a, b, z) : fort.at(b, a, z));
  const middle = (b0 + b1) / 2;
  const [r0, r1] = [a0 - over + slope, a1 + over - slope];
  shapes.color = roof;
  for (const b of [b0 - out, b1 + out]) shapes.polygon([at(r0, middle, high), at(r1, middle, high), at(a1 + over, b, low), at(a0 - over, b, low)], true);
  if (!slope) shapes.color = ends;
  for (const [a, r] of slope ? [[a0 - over, r0], [a1 + over, r1]] : [[a0, a0], [a1, a1]]) shapes.polygon([at(r, middle, high), at(a, b0 - (slope ? out : 0), low), at(a, b1 + (slope ? out : 0), low)], true);
}

/** Doors and windows on the south side: where, how wide, and from how high to how high. */
type Opening = [t: number, wide: number, low: number, high: number, color: number[]];

function addHouse(shapes: Shapes, box: Box, top: number, rise: number, slope: number, { walls = PLANKS, roof = OLD_ROOF, south = [] as Opening[] } = {}) {
  block(shapes, walls, box, 0, top);
  addRoof(shapes, box, top, top + rise, slope, roof, walls);
  const wall = new Axis(fort.at(box[0], box[3], 0).slice(0, 2) as Flat, fort.at(box[1], box[3], 0).slice(0, 2) as Flat);
  for (const [t, wide, low, high, color] of south) {
    shapes.color = color;
    pane(shapes, wall, t, wide, 0.1, low, high);
  }
}

/** One side of the wall, post by post, each cut to a point. Leaves a gap for the gate. */
function addPosts(shapes: Shapes, from: Vec, to: Vec, gate?: number) {
  const line = new Axis([from[0], from[1]], [to[0], to[1]]);
  const count = Math.round(line.length / 2);
  const wide = line.length / count;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) * wide;
    if (gate !== undefined && Math.abs(t - gate) < GATE / 2 + 0.4) continue;
    // No two the same height, like the real ones.
    const high = WALL + (((i * 7) % 5) - 2) * 0.16;
    const r = wide / 2;
    shapes.color = TIMBER[(i * 5 + (i >> 2)) % 3];
    shapes.polygon([line.at(t, 0, high + 1.1), line.at(t + r, 0, high), line.at(t + r, 0, 0), line.at(t - r, 0, 0), line.at(t - r, 0, high)], true);
  }
  if (gate === undefined) return;
  shapes.color = TIMBER[1];
  for (const side of [-1, 1]) {
    const t = gate + (side * GATE) / 2;
    shapes.prism(outline(line, t - 0.55, t + 0.55, -0.55, 0.55), 0, WALL + 2.2);
  }
  shapes.prism(outline(line, gate - GATE / 2 - 1, gate + GATE / 2 + 1, -0.4, 0.4), WALL + 0.7, WALL + 1.7);
  // Both doors stand open.
  shapes.color = TIMBER[2];
  for (const side of [-1, 1]) {
    const hinge = gate + (side * GATE) / 2;
    shapes.polygon([line.at(hinge, 0, WALL), line.at(hinge + side * 0.9, 3.2, WALL), line.at(hinge + side * 0.9, 3.2, 0.2), line.at(hinge, 0, 0.2)], true);
  }
}

/** The corner tower: square below, and eight sides on top with a cannon looking out of each. */
function addBastion(shapes: Shapes) {
  const ring = (radius: number) =>
    Array.from({ length: 8 }, (_, i): Flat => {
      const angle = ((i + 0.5) / 4) * Math.PI;
      return fort.at(Math.cos(angle) * radius, Math.sin(angle) * radius, 0).slice(0, 2) as Flat;
    });
  block(shapes, PLANKS, [-3.9, 3.9, -3.9, 3.9], 0, 9);
  block(shapes, TIMBER[1], [-4.3, 4.3, -4.3, 4.3], 4.6, 5.1);
  shapes.color = TIMBER[2];
  shapes.prism(ring(5.4), 9, 13.6);
  const sides = ring(5.4);
  sides.forEach((a, i) => {
    const side = new Axis(a, sides[(i + 1) % 8]);
    shapes.color = DARK;
    pane(shapes, side, side.length / 2, 1.7, -0.1, 10.4, 12.2);
    shapes.color = IRON;
    shapes.newPart();
    shapes.beam(side.at(side.length / 2, 0.4, 11.2), side.at(side.length / 2, -1.5, 11.4), 0.55);
  });
  shapes.color = NEW_ROOF;
  const eaves = ring(6.3);
  const [x, y] = fort.at(0, 0, 0);
  eaves.forEach((a, i) => shapes.polygon([[x, y, 18.4], [...eaves[(i + 1) % 8], 13.5], [...a, 13.5]], true));
  shapes.color = DARK;
  // Slits to look out of, lower down.
  for (const wall of [new Axis(fort.at(-3.9, 3.9, 0).slice(0, 2) as Flat, fort.at(3.9, 3.9, 0).slice(0, 2) as Flat), new Axis(fort.at(-3.9, -3.9, 0).slice(0, 2) as Flat, fort.at(-3.9, 3.9, 0).slice(0, 2) as Flat)]) {
    for (const t of [2, 5.8]) pane(shapes, wall, t, 0.6, 0.1, 6.2, 7.6);
  }
}

/** Where the boss lived, with a porch full of vines and two cannons that were mostly for show. */
function addChiefFactor(shapes: Shapes) {
  const box: Box = [165, 184.6, 12.4, 24.6];
  const windows = [1.9, 4.6, 7.2, 12.4, 15, 17.7].map((t): Opening => [t, 1.3, 2.6, 5, DARK]);
  addHouse(shapes, [166.4, 185.4, 2.3, 10.4], 4, 2.6, 0);
  addHouse(shapes, box, 6, 5.4, 6.2, { walls: WHITE, south: [...windows, [9.8, 1.7, 1, 4.9, DOOR]] });
  block(shapes, TIMBER[1], [176, 177.6, 16.6, 18.2], 9, 12.8);
  // The porch and its roof, held up by posts.
  block(shapes, PLANKS, [163.6, 186, 24.6, 27.8], 0, 0.9);
  shapes.color = OLD_ROOF;
  shapes.polygon([fort.at(164.2, 24.6, 6), fort.at(185.4, 24.6, 6), fort.at(186.2, 28.3, 4.9), fort.at(163.4, 28.3, 4.9)], true);
  for (let i = 0; i <= 8; i++) {
    const t = 163.9 + i * 2.73;
    shapes.color = WHITE;
    shapes.newPart();
    shapes.beam(fort.at(t, 27.6, 0.9), fort.at(t, 27.6, 5), 0.3);
    shapes.color = i % 3 ? LEAF : rgb("#7fb35c");
    if (i !== 4) shapes.turned(fort.at(t, 27.9, 0).slice(0, 2) as Flat, [[0.9, 0], [0.55, 1.7], [0.45, 3.2], [1.15, 4.6], [0.01, 5.5]], 6);
  }
  // The steps come down both sides.
  block(shapes, WHITE, [173.2, 176.6, 27.8, 30], 0, 0.9);
  for (const t of [171.6, 178.2]) {
    shapes.color = DARK;
    shapes.newPart();
    for (const side of [-0.9, 0.9]) shapes.turned(fort.at(t + side, 32.4, 0).slice(0, 2) as Flat, [[0.55, 0], [0.55, 1]], 6);
    shapes.color = IRON;
    shapes.newPart();
    shapes.beam(fort.at(t, 31.2, 1.3), fort.at(t, 35.2, 1.8), 0.85);
  }
}

/** The Hudson's Bay Company's red flag. */
function addFlag(shapes: Shapes) {
  const [t, s, top] = [115.7, 10, 24];
  shapes.color = WHITE;
  shapes.newPart();
  shapes.beam(fort.at(t, s, 0), fort.at(t, s, top), 0.45);
  // Two folds, so it looks like there's some wind.
  const cloth = (u: number, z: number, off = 0): Vec => fort.at(t + 0.3 + u, s + Math.sin(u * 0.9) * 0.7 + off, z - u * 0.06);
  const strip = (color: number[], from: number, to: number, low: number, high: number, off: number) => {
    shapes.color = color;
    shapes.newPart();
    const steps = Math.max(1, Math.round((to - from) / 1.3));
    for (let i = 0; i < steps; i++) {
      const [a, b] = [from + ((to - from) * i) / steps, from + ((to - from) * (i + 1)) / steps];
      shapes.polygon([cloth(a, high, off), cloth(b, high, off), cloth(b, low, off), cloth(a, low, off)]);
    }
  };
  strip(rgb("#d2433f"), 0, 7.8, top - 5, top - 0.2, 0);
  strip(rgb("#3d5691"), 0, 3.6, top - 2.7, top - 0.2, 0.08);
  strip(WHITE, 0, 3.6, top - 1.85, top - 1.05, 0.14);
  strip(WHITE, 1.4, 2.2, top - 2.7, top - 0.2, 0.14);
}

/** The long vegetable garden north of the wall: beds on both sides of a path, and bushes at the ends. */
function addGarden(shapes: Shapes) {
  flat(shapes, PATH, [165.5, 190, -91, -8], 0.05);
  const greens = ["#8fb85a", "#6f9a4f", "#b6c765", "#a5805f", "#7da851", "#d9a14c"].map(rgb);
  for (let row = 0; row < 9; row++) {
    const s = -80 + row * 6.9;
    for (const [side, [t0, t1]] of [[167, 176.6], [178.6, 188.6]].entries()) {
      block(shapes, SOIL, [t0, t1, s, s + 5.4], 0, 0.3);
      for (const [k, high] of [[0, 0.9], [1, 1.3], [2, 0.8]]) block(shapes, greens[(row * 5 + side * 2 + k) % 6], [t0 + 0.7, t1 - 0.7, s + 0.5 + k * 1.6, s + 1.5 + k * 1.6], 0.3, high);
    }
  }
  shapes.color = LEAF;
  for (const [t, s, r] of [[168, -88, 1.8], [173, -87, 2.2], [182, -88, 2], [187, -86.5, 1.7], [168, -13, 2.2], [174, -16, 1.7], [181.5, -15.5, 2.3], [187.5, -12, 2.1]]) {
    shapes.turned(fort.at(t, s, 0).slice(0, 2) as Flat, [[r * 0.8, 0], [r, r * 0.7], [r * 0.6, r * 1.3], [0.01, r * 1.5]], 7);
  }
}

/** The apple trees to the northwest, in rows. */
function addOrchard(shapes: Shapes) {
  const rows = new Axis([444, -11411], [517, -11421]);
  for (let row = 0; row < 7; row++) {
    for (let k = 0; k < 9; k++) {
      const n = row * 9 + k;
      if (n % 7 === 3 || n % 11 === 8) continue;
      const r = 1.8 + ((n * 5) % 4) * 0.25;
      shapes.color = n % 3 ? LEAF : rgb("#7aa650");
      shapes.turned(rows.at(k * 9 + ((n * 3) % 4) * 0.5, -row * 9.2, 0).slice(0, 2) as Flat, [[r * 0.3, 0], [r, r * 0.9], [r * 0.7, r * 1.7], [0.01, r * 2.1]], 6);
    }
  }
}

function addYard(shapes: Shapes) {
  flat(shapes, HAY, [0.6, LONG, 0.6, DEEP - 0.6], 0.03);
  const paths: Box[] = [[10, 200, 29.6, 32.8], [157, 161, 0, DEEP], [188.2, 191, 30, 72], [92, 207, 70.6, 73.4], [91, 93.8, 31, 73], [10, 13.5, 3, 32], [191, 222, 24, 27]];
  // Lying flat this close together, they'd flicker any lower. As one part, they join up without lines across.
  shapes.color = PATH;
  shapes.newPart();
  for (const [t0, t1, s0, s1] of paths) shapes.polygon([fort.at(t0, s0, 0.4), fort.at(t1, s0, 0.4), fort.at(t1, s1, 0.4), fort.at(t0, s1, 0.4)]);
  // Where buildings that haven't been put back used to be.
  for (const plot of [[26, 52, 11, 22], [67, 81, 10, 21], [95, 103, 34, 42], [95, 104, 47, 66], [12, 23, 57, 84]] as Box[]) flat(shapes, SOIL, plot, 0.35);
}

export const fortVancouver: Landmark = {
  add(shapes) {
    shapes.ownInk = true;
    addYard(shapes);
    addGarden(shapes);
    addOrchard(shapes);
    addPosts(shapes, fort.at(4, 0, 0), fort.at(LONG, 0, 0), GATES[0] - 4);
    addPosts(shapes, fort.at(0, 4, 0), fort.at(2, DEEP, 0));
    addPosts(shapes, fort.at(LONG, 0, 0), fort.at(LONG + 0.6, 8.4, 0));
    addPosts(shapes, fort.at(LONG + 0.8, 21.6, 0), fort.at(LONG + 1, DEEP, 0));
    addPosts(shapes, fort.at(2, DEEP, 0), fort.at(LONG + 1, DEEP, 0), GATES[1] - 2);
    addBastion(shapes);
    addChiefFactor(shapes);
    addFlag(shapes);
    // The storehouse for the furs, two floors with red doors.
    addHouse(shapes, [72, 103, 79.4, 91.6], 7.6, 4.6, 6.4, {
      south: [[5, 1.5, 4.9, 6.5, DOOR], [15.5, 1.5, 4.9, 6.5, DOOR], [26, 1.5, 4.9, 6.5, DOOR], [10.2, 1.5, 4.9, 6.5, DARK], [20.8, 1.5, 4.9, 6.5, DARK]],
    });
    addHouse(shapes, [165.5, 190.5, 82, 94], 6.6, 4.2, 0, { south: [3, 8, 13, 18, 22].map((t) => [t, 1.5, 4.4, 5.9, DARK]) });
    addHouse(shapes, [196.9, 206.3, 78.5, 92], 5.6, 5, 0, { south: [[4.7, 2.4, 5, 7.4, DARK]] });
    block(shapes, TIMBER[1], [200.4, 202, 80, 81.6], 8, 12.4);
    addHouse(shapes, [89, 101.4, 2.9, 9.2], 3.8, 2.7, 0, { south: [[2.6, 1.5, 0, 2.9, DOOR], [6.2, 1.5, 0, 2.9, DOOR], [9.8, 1.5, 0, 2.9, DOOR]] });
    // The counting house is the one with fresh paint.
    addHouse(shapes, [109.7, 121.9, 16, 26], 5, 4, 4.9, { walls: WHITE, roof: NEW_ROOF, south: [[1.6, 1.1, 1.6, 3.8, DARK], [3.9, 1.1, 1.6, 3.8, DARK], [6.1, 1.3, 0, 3.6, DOOR], [8.3, 1.1, 1.6, 3.8, DARK], [10.6, 1.1, 1.6, 3.8, DARK]] });
    addHouse(shapes, [123.6, 130.2, 7.8, 13.6], 3.6, 2.4, 0);
    addHouse(shapes, [150.4, 156.5, 2.9, 9.6], 3.6, 3.2, 0, { south: [[3, 1.6, 0, 2.6, DARK]] });
    addHouse(shapes, [200.8, 205.9, 12.5, 22], 3.4, 2.9, 0, { south: [[2.5, 1.5, 0, 2.6, DARK]] });
    // The bakery stands in the wall, with its oven on the outside.
    addHouse(shapes, [222.4, 230.8, 9, 21.2], 5.4, 4.8, 0, { walls: WHITE, south: [[2.8, 1.2, 5.2, 7.2, DARK]] });
    addHouse(shapes, [230.8, 235, 10.6, 18.6], 2.6, 1.8, 0);
    block(shapes, rgb("#c98469"), [230.9, 232.6, 13.6, 15.6], 3, 11.4);
    shapes.ownInk = false;
  },
  replaces: ([[87.5, 85.5], [178, 88], [201.6, 85.2], [203.3, 17.3], [175.1, 15], [0, 0], [95.2, 6.1], [115.8, 21], [125.2, 10.7], [153.4, 6.3], [228.7, 15]] as Flat[]).map(([t, s]) => ({
    at: fort.at(t, s, 0).slice(0, 2) as Flat,
    reach: 4,
  })),
  clearings: [
    { from: fort.at(20, 55, 0).slice(0, 2) as Flat, to: fort.at(205, 55, 0).slice(0, 2) as Flat, reach: 68 },
    { from: fort.at(178, -20, 0).slice(0, 2) as Flat, to: fort.at(178, -84, 0).slice(0, 2) as Flat, reach: 17 },
    { from: [445, -11440], to: [520, -11450], reach: 42 },
  ],
};
