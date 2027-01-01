// The Old Church, on 11th and Clay: wooden Gothic in putty gray, with a tower on the
// corner and a porch for carriages. The spire is a few meters taller than life.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { type Box, block, gable } from "./newmark";
import { Axis, type Shapes, type Vec, outline } from "./Shapes";

const WOOD = rgb("#efe6dd");
const TRIM = rgb("#fbf7f0");
const SLATE = rgb("#98959f");
const SHINGLE = rgb("#807a80");
const IRON = rgb("#46526e");
const GLASS = rgb("#4b5566");
const DOOR = rgb("#2f7a74");
const ROSES = rgb("#d6483f");
const HEDGE = rgb("#6fa04c");

/** The wall along Clay, from the corner of 11th. Below 0 is north, into the block. */
const clay = new Axis([-1137.3, 570.2], [-1118.7, 577.3]);
const spot = (t: number, side: number) => clay.at(t, side, 0).slice(0, 2) as Flat;

const EAVES = 6;
const EAST = 22.4;
const TOWER = 6.8;

/** A window or door that comes to a point. */
function pointed(shapes: Shapes, line: Axis, t: number, wide: number, side: number, low: number, high: number) {
  const r = wide / 2;
  const shoulder = high - wide * 0.85;
  shapes.polygon(
    [
      line.at(t - r, side, shoulder),
      line.at(t - r * 0.68, side, high - wide * 0.36),
      line.at(t, side, high),
      line.at(t + r * 0.68, side, high - wide * 0.36),
      line.at(t + r, side, shoulder),
      line.at(t + r, side, low),
      line.at(t - r, side, low),
    ],
    true,
  );
}

function framed(shapes: Shapes, line: Axis, t: number, wide: number, side: number, low: number, high: number, color = GLASS) {
  shapes.color = TRIM;
  pointed(shapes, line, t, wide + 0.7, side, low - 0.3, high + 0.5);
  shapes.color = color;
  pointed(shapes, line, t, wide, side + 0.1, low, high);
}

/** Walls with boards running up them. */
function boards(shapes: Shapes, box: Box, low: number, high: number) {
  shapes.windows = "boards";
  block(shapes, WOOD, box, low, high, clay);
  shapes.windows = undefined;
}

/** White boards up both edges of a gable, and a knob on top. */
function edge(shapes: Shapes, line: Axis, middle: number, half: number, side: number, low: number, high: number) {
  shapes.color = TRIM;
  shapes.newPart();
  for (const way of [-1, 1]) shapes.beam(line.at(middle + way * half, side, low), line.at(middle, side, high), 0.55);
  shapes.beam(line.at(middle, side, high), line.at(middle, side, high + 1.3), 0.5);
}

function addHall(shapes: Shapes) {
  // By how far along, how far in, and how high the ridge is.
  const parts: [box: Box, ridge: number, along: boolean][] = [
    [[8, 20, -29, 0], 14, false],
    [[0, EAST, -13.4, -1.2], 14, true],
    [[0, 21, -28.5, -21], 11, true],
  ];
  boards(shapes, [2.1, 20.1, -29, -1.5], 0, EAVES - 1.2);
  for (const [box, ridge, along] of parts) {
    boards(shapes, box, 0, EAVES);
    const [t0, t1, s0, s1] = box;
    gable(shapes, along ? [t0, t1, s0 - 0.5, s1 + 0.5] : [t0 - 0.5, t1 + 0.5, s0, s1], EAVES, ridge, along, SLATE, WOOD, clay);
    // Iron lace along the top.
    shapes.color = IRON;
    shapes.newPart();
    const [t, s] = [(t0 + t1) / 2, (s0 + s1) / 2];
    shapes.beam(along ? clay.at(t0 + 0.6, s, ridge + 0.25) : clay.at(t, s0, ridge + 0.25), along ? clay.at(t1 - 0.6, s, ridge + 0.25) : clay.at(t, s1 - 0.6, ridge + 0.25), 0.4);
  }
  // The round end, behind.
  shapes.color = WOOD;
  shapes.prism([[8, -29], [10, -33.2], [15, -33.2], [18, -29]].map(([t, s]) => spot(t, s)), 0, EAVES);
  block(shapes, rgb("#b98d7c"), [9, 10.3, -18, -16.7], 9, 16, clay);

  const east = new Axis(spot(EAST, 0), spot(EAST, -30));
  const west = new Axis(spot(0, -30), spot(0, 0));
  edge(shapes, clay, 14, 6.4, 0.1, EAVES, 14);
  edge(shapes, east, 7.3, 6.5, 0.1, EAVES, 14);
  edge(shapes, west, 22.7, 6.5, 0.1, EAVES, 14);
  edge(shapes, west, 5.25, 4.1, 0.1, EAVES, 11);
  framed(shapes, clay, 14.6, 2.6, 0.12, 2, 7.6);
  framed(shapes, clay, 18, 1, 0.12, 2, 5.4);
  framed(shapes, east, 7.3, 2.8, 0.12, 2, 7.8);
  for (const t of [3.6, 11]) framed(shapes, east, t, 1, 0.12, 2, 5.4);
  framed(shapes, west, 22, 2.2, 0.12, 2, 7.4);
  framed(shapes, new Axis(spot(21, 0), spot(21, -30)), 24.7, 1.8, 0.12, 2, 7);
  // A row of slats near the top of each gable.
  shapes.color = GLASS;
  for (const [line, t] of [[clay, 14], [east, 7.3]] as [Axis, number][]) shapes.polygon([line.at(t, 0.12, 11.8), line.at(t + 1.1, 0.12, 10), line.at(t - 1.1, 0.12, 10)], true);
  for (const s of [-15.6, -18.6]) framed(shapes, new Axis(spot(20.1, 0), spot(20.1, -30)), -s, 1.2, 0.12, 1.6, 4.4);
}

function addTower(shapes: Shapes) {
  const middle = TOWER / 2 - 0.3;
  const [t, s] = [middle, -middle];
  const box = (r: number): Box => [t - r, t + r, s - r, s + r];
  const r = TOWER / 2;
  boards(shapes, box(r), 0, 7.4);
  block(shapes, TRIM, box(r + 0.35), 7.4, 8.1, clay);
  boards(shapes, box(r - 0.1), 8.1, 13.4);
  block(shapes, TRIM, box(r + 0.45), 13.4, 14.2, clay);
  const [low, eaves, tips] = [14.2, 23, 28.4];
  const upper = r - 0.4;
  boards(shapes, box(upper), low, eaves);
  // Posts on the corners, each with a little cap.
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const post = (half: number): Box => [t + x * upper - half, t + x * upper + half, s + y * upper - half, s + y * upper + half];
    block(shapes, WOOD, post(0.65), low, eaves - 0.3, clay);
    block(shapes, SHINGLE, post(0.95), eaves - 0.3, eaves + 0.3, clay);
  }

  const corners = outline(clay, ...box(upper));
  corners.forEach((from, i) => {
    // Backward, so the outside is on its right.
    const face = new Axis(corners[(i + 1) % 4], from);
    const half = face.length / 2;
    const reach = half + 0.5;
    // A steep gable on each side, with its own bit of roof running back to the spire.
    shapes.color = WOOD;
    shapes.polygon([face.at(half, 0.25, tips), face.at(half + reach, 0.25, eaves), face.at(half - reach, 0.25, eaves)], true);
    shapes.color = SHINGLE;
    for (const way of [1, -1]) {
      const slope: Vec[] = [face.at(half, 0.25, tips), face.at(half, -half, tips), face.at(half + way * reach, -half, eaves), face.at(half + way * reach, 0.25, eaves)];
      shapes.polygon(way > 0 ? slope.reverse() : slope, true);
    }
    shapes.color = TRIM;
    shapes.newPart();
    for (const way of [-1, 1]) shapes.beam(face.at(half + way * reach, 0.35, eaves), face.at(half, 0.35, tips), 0.5);
    // The belfry: a tall opening with slats.
    framed(shapes, face, half, 2.5, 0.3, low + 1, 26);
    shapes.color = WOOD;
    shapes.newPart();
    for (let z = low + 2.1; z < 22.5; z += 1.35) shapes.beam(face.at(half - 1.2, 0.5, z), face.at(half + 1.2, 0.5, z), 0.38);
    shapes.color = GLASS;
    for (const by of [-0.55, 0.55]) pointed(shapes, face, half + by + (i === 2 ? 0.8 : i === 1 ? -0.8 : 0), 0.7, 0.45, 9.2, 12.6);
  });

  // Eight sides, in two pieces with a white crown in between.
  const ring = (radius: number, z: number) =>
    Array.from({ length: 8 }, (_, i): Vec => clay.at(t + Math.cos(((i + 0.5) / 4) * Math.PI) * radius, s + Math.sin(((i + 0.5) / 4) * Math.PI) * radius, z));
  const facets = (color: number[], lower: Vec[], upper: Vec[]) => {
    shapes.color = color;
    lower.forEach((corner, i) => shapes.polygon([upper[i], upper[(i + 1) % 8], lower[(i + 1) % 8], corner], true));
  };
  facets(SHINGLE, ring(3.3, 24), ring(1.75, 34));
  facets(TRIM, ring(2, 34), ring(1.75, 35));
  facets(SHINGLE, ring(1.6, 35), ring(0.5, 41.5));
  facets(TRIM, ring(0.6, 41.5), ring(0.35, 44.5));

  // The stair turret, right on the corner.
  const turret = (radius: number, z: number) =>
    Array.from({ length: 8 }, (_, i): Vec => clay.at(-0.2 + Math.cos(((i + 0.5) / 4) * Math.PI) * radius, 0.2 + Math.sin(((i + 0.5) / 4) * Math.PI) * radius, z));
  facets(WOOD, turret(1.7, 0), turret(1.7, 7.4));
  facets(TRIM, turret(2, 7.4), turret(2, 8.1));
  facets(WOOD, turret(1.55, 8.1), turret(1.55, 13.6));
  facets(SHINGLE, turret(2, 13.6), turret(0.15, 17.6));
  // Just the two that face us.
  const front = new Axis(spot(-0.9, 1.77), spot(0.5, 1.77));
  for (const [low, high] of [[2.2, 5], [9.4, 12]]) framed(shapes, front, 0.7, 0.55, 0.06, low, high);

  // Doors on Clay and on 11th, and the steps up to them.
  const south = new Axis(spot(0, 0.3), spot(10, 0.3));
  const west = new Axis(spot(-0.3, -10), spot(-0.3, 0));
  framed(shapes, south, 3.9, 1.9, 0.12, 0.6, 5, DOOR);
  framed(shapes, west, 6.1, 1.9, 0.12, 0.6, 5, DOOR);
  block(shapes, TRIM, [2, 6, 0.3, 1.5], 0, 0.5, clay);
}

/** Where carriages let people off out of the rain. Two small roofs that cross. */
function addPorch(shapes: Shapes) {
  const [t0, t1, s0, s1] = [6.6, 12.4, 0.3, 6.4];
  const [low, high] = [4.4, 7];
  shapes.color = TRIM;
  shapes.newPart();
  for (const [t, s] of [[t0 + 0.4, s1 - 0.4], [t1 - 0.4, s1 - 0.4], [t0 + 0.4, s0 + 0.8], [t1 - 0.4, s0 + 0.8]]) {
    for (const by of [-0.3, 0.3]) shapes.beam(clay.at(t + by, s, 0), clay.at(t + by, s, low), 0.32);
  }
  block(shapes, WOOD, [t0, t1, s0, s1], low - 0.5, low, clay);
  const roof: Box = [t0 - 0.5, t1 + 0.5, s0, s1 + 0.5];
  gable(shapes, roof, low, high, true, SHINGLE, WOOD, clay);
  gable(shapes, roof, low, high, false, SHINGLE, WOOD, clay);
  const east = new Axis(spot(roof[1], 0), spot(roof[1], -10));
  edge(shapes, clay, (t0 + t1) / 2, 3.3, roof[3] + 0.05, low, high);
  edge(shapes, east, -(roof[2] + roof[3]) / 2, 3.2, 0.05, low, high);
  // Roses along the grass.
  block(shapes, HEDGE, [13.6, 20, 2.4, 4], 0, 1, clay);
  shapes.color = ROSES;
  shapes.ownInk = true;
  shapes.newPart();
  for (let t = 14.1; t < 20; t += 1.1) shapes.beam(clay.at(t, 3.9 - (t % 2) * 0.6, 1), clay.at(t + 0.35, 3.9 - (t % 2) * 0.6, 1.1), 0.5);
  shapes.ownInk = false;
}

export const oldChurch: Landmark = {
  add: (shapes) => {
    addHall(shapes);
    addTower(shapes);
    addPorch(shapes);
  },
  replaces: [{ at: [-1121.9, 562.2], reach: 4 }, { at: [-1130.5, 577.5], reach: 3 }],
  clearings: [{ from: spot(-4, 8), to: spot(24, 8), reach: 9 }, { from: spot(27, 4), to: spot(27, -20), reach: 6 }],
};
