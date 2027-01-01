// First Presbyterian Church: dark basalt, a big slate roof with dormers, and a copper
// spire on the corner of 12th and Alder. The spire is a little stouter and taller than life.
import type { Flat } from "../../ground";
import { palette, rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { type Box, block, gable } from "./newmark";
import { arch } from "./schnitz";
import { Axis, type Shapes, type Vec, outline } from "./Shapes";

const BASALT = rgb("#6b6672");
const TRIM = rgb("#dcc3ab");
const SLATE = rgb("#a9b8ae");
const RIDGE = rgb("#d4705c");
const COPPER = rgb("#6f5a60");
const BRICK = rgb("#b2574f");
const GLASS = rgb("#3f4356");
const HEDGE = rgb("#6fa04c");
const LOUVERS = rgb("#9fcbdd");

/** Everything here goes by the garden wall: along it from the west, and how far south of it. */
const wall = new Axis([-1044.4, -99.4], [-1011.8, -87.3]);
const spot = (t: number, side: number) => wall.at(t, side, 0).slice(0, 2) as Flat;

const WEST = 9;
const EAST = 37;
const NORTH = -26.6;
const MIDDLE = NORTH / 2;
const EAVES = 7.5;
const TOP = 23;

/** A pointed window or door in a stone frame. */
function lancet(shapes: Shapes, line: Axis, t: number, wide: number, side: number, low: number, high: number, glass = GLASS) {
  shapes.color = TRIM;
  arch(shapes, line, t, wide + 0.8, side, low - 0.3, high + 0.5);
  shapes.color = glass;
  arch(shapes, line, t, wide, side + 0.12, low, high);
}

/** The dormers on one side of the roof: two big pointed ones, over a row of four low ones. */
function addDormers(shapes: Shapes, way: 1 | -1) {
  const steep = (TOP - EAVES) / -MIDDLE;
  // By how far in from the eaves, and up.
  const at = (t: number, into: number, z: number) => wall.at(t, MIDDLE + way * (-MIDDLE - into), z);
  const meets = (z: number) => (z - EAVES) / steep;
  const facing = (points: Vec[]) => (way > 0 ? points : points.reverse());

  for (const t of [16.5, 27]) {
    const [into, half, rise] = [5.2, 2.5, 4.4];
    const low = EAVES + into * steep;
    const [left, right, tip] = [at(t - half, into, low), at(t + half, into, low), at(t, into - 0.4, low + rise)];
    const back = at(t, meets(low + rise), low + rise);
    shapes.color = BASALT;
    shapes.polygon(facing([tip, right, left]), true);
    shapes.color = SLATE;
    shapes.polygon(facing([back, tip, left]), true);
    shapes.polygon(facing([tip, back, right]), true);
  }
  for (const t of [14, 19.2, 24.4, 29.6]) {
    const [into, half, rise] = [1.9, 1.5, 1.7];
    const low = EAVES + into * steep;
    const [l, r, lt, rt] = [at(t - half, into, low), at(t + half, into, low), at(t - half, into, low + rise), at(t + half, into, low + rise)];
    const high = EAVES + 5 * steep;
    const [lb, rb] = [at(t - half, 5, high), at(t + half, 5, high)];
    shapes.color = GLASS;
    shapes.polygon(facing([lt, rt, r, l]), true);
    shapes.color = SLATE;
    shapes.polygon(facing([lb, rb, rt, lt]), true);
    shapes.polygon(facing([lt, l, lb]), true);
    shapes.polygon(facing([rt, rb, r]), true);
  }
}

function addHall(shapes: Shapes) {
  block(shapes, BASALT, [WEST, EAST, NORTH, 0], 0, EAVES, wall);
  gable(shapes, [WEST, EAST - 0.1, NORTH - 0.7, 0.7], EAVES, TOP, true, SLATE, BASALT, wall);
  // Stone along the edge of the gable, and red tiles along the ridge.
  shapes.newPart();
  shapes.color = TRIM;
  for (const s of [NORTH - 0.7, 0.7]) shapes.beam(wall.at(EAST, s, EAVES), wall.at(EAST, MIDDLE, TOP), 0.7);
  shapes.color = RIDGE;
  shapes.beam(wall.at(WEST, MIDDLE, TOP), wall.at(EAST - 0.5, MIDDLE, TOP), 0.8);
  for (const way of [1, -1] as const) addDormers(shapes, way);

  // The low wing across the west end, with a rose window over the garden.
  const wing: Box = [0, 11.4, NORTH, 0.4];
  block(shapes, BASALT, wing, 0, EAVES + 0.5, wall);
  gable(shapes, [wing[0] - 0.3, wing[1] + 0.3, wing[2], wing[3]], EAVES + 0.5, 18, false, SLATE, BASALT, wall);
  const rose = (r: number, side: number) =>
    shapes.polygon(Array.from({ length: 16 }, (_, i) => wall.at(5.7 - Math.cos((i / 8) * Math.PI) * r, side, 10.3 + Math.sin((i / 8) * Math.PI) * r)), true);
  shapes.color = TRIM;
  rose(2.3, 0.55);
  shapes.color = GLASS;
  rose(1.7, 0.7);
  shapes.color = TRIM;
  shapes.newPart();
  for (const a of [0, 1, 2]) {
    const [dt, dz] = [Math.cos((a / 3) * Math.PI) * 1.7, Math.sin((a / 3) * Math.PI) * 1.7];
    shapes.beam(wall.at(5.7 - dt, 0.8, 10.3 - dz), wall.at(5.7 + dt, 0.8, 10.3 + dz), 0.25);
  }
  for (const t of [2.4, 5.7, 9]) lancet(shapes, wall, t, 1.3, 0.5, 1.4, 5.4);
  for (const s of [MIDDLE - 5, MIDDLE + 5]) {
    block(shapes, BRICK, [12, 13.8, s - 1, s + 1], 14, 24, wall);
    block(shapes, TRIM, [11.7, 14.1, s - 1.3, s + 1.3], 24, 24.9, wall);
  }

  // Pairs of windows between buttresses, all along the garden.
  for (let i = 0; i < 5; i++) {
    const t = 14 + i * 4.6;
    for (const by of [-0.95, 0.95]) lancet(shapes, wall, t + by, 1, 0.12, 1.5, 6);
    block(shapes, BASALT, [t + 1.95, t + 2.65, 0, 1], 0, 5.8, wall);
  }
}

/** The front, on 12th. */
function addFront(shapes: Shapes) {
  const front = new Axis(spot(EAST, 0), spot(EAST, NORTH));
  lancet(shapes, front, -MIDDLE - 1, 5.4, 0.15, 7.2, 16.5);
  shapes.color = TRIM;
  shapes.newPart();
  for (const by of [-0.95, 0.95]) shapes.beam(front.at(-MIDDLE - 1 + by, 0.35, 7.2), front.at(-MIDDLE - 1 + by, 0.35, 15.4), 0.28);
  shapes.beam(front.at(-MIDDLE - 3.7, 0.35, 12.2), front.at(-MIDDLE + 1.7, 0.35, 12.2), 0.28);

  // A lean-to between the door and the tower.
  block(shapes, BASALT, [EAST, EAST + 3.6, -20, -3], 0, 3.8, wall);
  shapes.color = SLATE;
  const [n, s] = [-20, -3];
  shapes.polygon([wall.at(EAST, n, 6.4), wall.at(EAST, s, 6.4), wall.at(EAST + 4, s, 3.7), wall.at(EAST + 4, n, 3.7)], true);

  // The south door has a little roof of its own, and a stone spike beside it.
  block(shapes, BASALT, [EAST - 2.5, EAST + 4, -3, 3.4], 0, 5, wall);
  gable(shapes, [EAST - 2.5, EAST + 4.2, -3.5, 3.9], 5, 10, true, SLATE, BASALT, wall);
  lancet(shapes, new Axis(spot(EAST + 4, 3.4), spot(EAST + 4, -3)), 3.2, 2.5, 0.3, 0.3, 5.4);
  block(shapes, BASALT, [EAST - 0.7, EAST + 0.7, -3.4, -2], 0, 14, wall);
  shapes.color = TRIM;
  shapes.prism(outline(wall, EAST - 0.9, EAST + 0.9, -3.6, -1.8), 14, 18.5, 0.02);
}

function addSpire(shapes: Shapes) {
  const [t, s] = [38, -23.2];
  const HALF = 4.1;
  const box = (r: number): Box => [t - r, t + r, s - r, s + r];
  block(shapes, BASALT, box(HALF), 0, 28, wall);
  for (const z of [7, 16.5]) block(shapes, TRIM, box(HALF + 0.3), z, z + 0.8, wall);
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const [a, b] = [t + x * HALF, s + y * HALF];
    block(shapes, BASALT, [a - 0.9, a + 0.9, b - 0.9, b + 0.9], 0, 28, wall);
    shapes.color = TRIM;
    shapes.prism(outline(wall, a - 1.1, a + 1.1, b - 1.1, b + 1.1), 28, 33.5, 0.02);
  }

  const round = outline(wall, ...box(HALF));
  round.forEach((from, i) => {
    // Backward, so the outside is on its right.
    const face = new Axis(round[(i + 1) % 4], from);
    const middle = face.length / 2;
    lancet(shapes, face, middle, 2.6, 0.12, 18.6, 28, LOUVERS);
    lancet(shapes, face, middle, 1.5, 0.12, 9.4, 14.6);
    // A pointed gable over each.
    shapes.color = BASALT;
    shapes.polygon([face.at(middle, 0, 36), face.at(middle + 3.3, 0, 28), face.at(middle - 3.3, 0, 28)], true);
    shapes.newPart();
    shapes.color = TRIM;
    for (const by of [-3.3, 3.3]) shapes.beam(face.at(middle, 0.1, 36), face.at(middle + by, 0.1, 28), 0.5);
  });

  const ring = (r: number, z: number) =>
    Array.from({ length: 8 }, (_, i): Vec => wall.at(t + Math.cos(((i + 0.5) / 4) * Math.PI) * r, s + Math.sin(((i + 0.5) / 4) * Math.PI) * r, z));
  const [low, tip] = [ring(4.5, 27.5), ring(0.12, 63)];
  shapes.color = COPPER;
  low.forEach((corner, i) => shapes.polygon([tip[i], tip[(i + 1) % 8], low[(i + 1) % 8], corner], true));
  shapes.newPart();
  shapes.beam(wall.at(t, s, 62), wall.at(t, s, 66), 0.35);
}

/** The lawn on top of the parking garage, with its hedges and the white canopy. */
function addGarden(shapes: Shapes) {
  shapes.ownInk = true;
  shapes.color = rgb(palette.grass);
  shapes.prism([[-1057, -91.5], [-1049, -93.5], [-1042, -91], [-1039, -84], [-1036, -79], [-1031.5, -77], [-1034, -73], [-1039, -71], [-1046, -71.5], [-1053, -75], [-1058, -80], [-1060, -86]], 0, 0.15);
  shapes.color = HEDGE;
  for (const [x, y, wide, long] of [[-1053, -81, 1.3, 11], [-1044, -77.5, 9, 1.3], [-1055, -88.4, 8, 1.3]]) {
    shapes.prism([[x - wide / 2, y - long / 2], [x + wide / 2, y - long / 2], [x + wide / 2, y + long / 2], [x - wide / 2, y + long / 2]], 0, 1.2);
  }
  shapes.ownInk = false;
  const [t, s] = wall.measure([-1044.3, -86]);
  block(shapes, TRIM, [t - 4, t + 4, s - 4, s + 4], 0, 0.5, wall);
  shapes.newPart();
  for (const [a, b] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) shapes.beam(wall.at(t + a, s + b, 0.5), wall.at(t + a, s + b, 3.6), 0.35);
  block(shapes, rgb("#ffffff"), [t - 3.5, t + 3.5, s - 3.5, s + 3.5], 3.6, 4.1, wall);
}

export const firstPresbyterian: Landmark = {
  add: (shapes) => {
    addHall(shapes);
    addFront(shapes);
    addSpire(shapes);
    addGarden(shapes);
  },
  replaces: [{ at: [-1020, -104], reach: 4 }],
  clearings: [
    { from: spot(12, 7), to: spot(42, 7), reach: 8 },
    { from: spot(44, 0), to: spot(44, -24), reach: 7 },
  ],
  // The brick building next door, where the offices are.
  facades: [{ at: [-1049, -113], reach: 5, look: 9, color: "#b2574f", tall: 15, over: 4 }],
};
