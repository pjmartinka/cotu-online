// Kennedy School in Concordia, now a hotel with bars and a movie theater: one story of
// cream stucco under low tin roofs, around two courtyards. The umbrellas and the
// chimney are bigger than life.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { type Box, addHip, block } from "./franklin";
import type { Landmark } from "./landmark";
import { addWalls } from "./pioneer";
import { arch } from "./schnitz";
import { Axis, type Shapes, type Vec, pane } from "./Shapes";

const STUCCO = rgb("#f0dfba");
const TRIM = rgb("#fbf6e6");
const TERRACOTTA = rgb("#c9785a");
const TIN = rgb("#d3dad9");
const FLAT_ROOF = rgb("#dcdad2");
const PAVING = rgb("#d9c3a0");
const GREEN = rgb("#9db878");
const WOOD = rgb("#7a4f38");
const DARK = rgb("#4d5866");
const POOL = rgb("#7fc4cf");
const UMBRELLAS = ["#cf5a50", "#4f9fc4", "#f4e6c4"].map((color) => rgb(color));

const EAVES = 6;

const corners = ([x0, x1, y0, y1]: Box): Flat[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const grow = ([x0, x1, y0, y1]: Box, by: number): Box => [x0 - by, x1 + by, y0 - by, y1 + by];

/** Stucco walls with a cornice. What goes on top is up to the caller. */
function addRooms(shapes: Shapes, box: Box, top = EAVES, windows = true) {
  if (windows) addWalls(shapes, corners(box), 0, top - 0.5, "classroom", STUCCO);
  else block(shapes, STUCCO, box, 0, top - 0.5);
  block(shapes, TRIM, grow(box, 0.4), top - 0.6, top);
}

function addFlat(shapes: Shapes, box: Box, top = EAVES - 0.4, windows = true) {
  addRooms(shapes, box, top, windows);
  block(shapes, FLAT_ROOF, box, top, top + 0.15);
}

/** A long part with a tin roof that slopes in from every side. */
function addWing(shapes: Shapes, box: Box, top = EAVES, rise = 2.6) {
  addRooms(shapes, box, top);
  addHip(shapes, box, top, top + rise, 20, TIN);
}

/** Arched windows along a wall. The street is on its left. */
function addArches(shapes: Shapes, wall: Axis, spots: number[], wide: number, low: number, high: number, inside = DARK) {
  for (const t of spots) {
    shapes.color = TERRACOTTA;
    arch(shapes, wall, t, wide + 0.8, -0.1, Math.max(0, low - 0.4), high + 0.4);
    shapes.color = inside;
    arch(shapes, wall, t, wide, -0.2, low, high);
  }
}

function addUmbrella(shapes: Shapes, [x, y]: Flat, color: number[]) {
  shapes.color = WOOD;
  shapes.newPart();
  shapes.beam([x, y, 0], [x, y, 3], 0.2);
  shapes.color = color;
  shapes.turned([x, y], [[2.3, 2.6], [0.05, 4]], 8);
}

function addCourtyards(shapes: Shapes) {
  // The restaurant's, to the north.
  block(shapes, PAVING, [3193, 3224.8, -4958.3, -4941.4], 0, 0.15);
  const tables: Flat[] = [[3196.5, -4955], [3202.5, -4955.5], [3208.5, -4955], [3214.5, -4955.5], [3220.5, -4955], [3199.5, -4950.5], [3206, -4950], [3212.5, -4950.5], [3219, -4950]];
  tables.forEach((at, i) => addUmbrella(shapes, at, UMBRELLAS[i % 3]));
  // The garden to the south, with the warm soaking pool.
  block(shapes, GREEN, [3193, 3224.8, -4915.7, -4891], 0, 0.1);
  shapes.color = TRIM;
  shapes.turned([3210, -4897], [[5.2, 0], [5.2, 0.7], [4.3, 0.7]], 20);
  shapes.color = POOL;
  shapes.polygon(Array.from({ length: 20 }, (_, i): Vec => [3210 + Math.cos((i / 10) * Math.PI) * 4.3, -4897 + Math.sin((i / 10) * Math.PI) * 4.3, 0.55]), true);
}

function addSchool(shapes: Shapes) {
  // Flat roofs in the middle first, then the tin ones around them.
  addFlat(shapes, [3193, 3225, -4941.5, -4931], 5);
  addFlat(shapes, [3193, 3231, -4931, -4919]);
  addFlat(shapes, [3199.4, 3218.6, -4919, -4903.6], 5.2);
  addFlat(shapes, [3192, 3225.3, -4891.3, -4880]);
  addFlat(shapes, [3193, 3225, -4967, -4958.3], 5.2);

  addWing(shapes, [3182, 3193.2, -4970, -4930]);
  addWing(shapes, [3182, 3193.2, -4920, -4880]);
  addWing(shapes, [3224.8, 3235.6, -4970, -4905]);
  addWing(shapes, [3171.4, 3193, -4977, -4966.6]);
  addWing(shapes, [3225, 3246.3, -4977, -4967]);
  addWing(shapes, [3171, 3225.3, -4884.2, -4873.2]);
  addWing(shapes, [3227.4, 3239.6, -4899, -4872.2], 5.4);

  // The gym, which is the tallest part.
  addRooms(shapes, [3192.6, 3225, -4982, -4966.4], 9, false);
  addHip(shapes, [3192.6, 3225, -4982, -4966.4], 9, 11.6, 20, TIN);
  addArches(shapes, new Axis([3225, -4966.4], [3192.6, -4966.4]), [4, 10, 16, 22, 28], 2.4, 5.8, 8.2);
}

function addDoors(shapes: Shapes) {
  // The front, on 33rd: three arches with terra cotta around them. It faces away from the map's camera.
  const front: Box = [3180.4, 3193, -4934.8, -4915.7];
  addRooms(shapes, front, 8, false);
  addHip(shapes, front, 8, 11.4, 20, TIN);
  const street = new Axis([3180.4, -4915.7], [3180.4, -4934.8]);
  addArches(shapes, street, [5.9, 9.55, 13.2], 2.5, 0, 4.8);
  addArches(shapes, street, [2.4, 16.7], 1.5, 1.6, 4.6);

  // The back door by the parking lot, which is the one people use.
  const back: Box = [3229, 3241.6, -4931, -4919.3];
  addRooms(shapes, back, 6.6, false);
  addHip(shapes, back, 6.6, 9.4, 20, TIN);
  const lot = new Axis([3241.6, -4931], [3241.6, -4919.3]);
  addArches(shapes, lot, [5.85], 3, 0, 4.9, WOOD);
  shapes.color = DARK;
  for (const t of [2.2, 9.5]) pane(shapes, lot, t, 1.6, -0.1, 1.8, 4.2);

  block(shapes, STUCCO, [3227.6, 3230, -4926.4, -4924], 5, 15);
  block(shapes, TERRACOTTA, [3227.2, 3230.4, -4926.8, -4923.6], 14.2, 15.2);
}

export const kennedySchool: Landmark = {
  add(shapes) {
    shapes.ownInk = true;
    addCourtyards(shapes);
    addSchool(shapes);
    addDoors(shapes);
    shapes.ownInk = false;
  },
  replaces: [{ at: [3209, -4928], reach: 14 }, { at: [3233.3, -4885.7], reach: 5 }],
  clearings: [
    { from: [3204, -4953], to: [3222, -4956], reach: 16 },
    { from: [3196, -4903], to: [3222, -4903], reach: 12 },
    { from: [3172, -4864], to: [3236, -4864], reach: 9 },
    { from: [3243, -4910], to: [3248, -4925], reach: 9 },
  ],
};
