// The block across Main Street from the Schnitz: the old church with its bell
// tower on the park side, and the brick theaters that wrap around it.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline } from "./Shapes";
import { arch, main } from "./schnitz";

const BASALT = rgb("#6d6877");
const STONE = rgb("#f3f0e8");
const RED = rgb("#c8465a");
const SLATE = rgb("#9fb0ac");
const GRAY = rgb("#8f8d95");
const BRICK = rgb("#d98f7c");
const CREAM = rgb("#ecd9b9");
const DARK = rgb("#4b4353");

// Everything here goes by the Schnitz's wall: along Main Street, and how far south of it.
const spot = (t: number, side: number) => main.at(t, side, 0).slice(0, 2) as Flat;
export type Box = [t0: number, t1: number, s0: number, s1: number];

const replaces: Landmark["replaces"] = [
  { at: [-857.8, 428.1], reach: 4 },
  ...([[-844, 422.2], [-843.6, 421.8], [-837.3, 435.6], [-829.8, 415.7], [-809.7, 417.2], [-838.8, 377.7], [-846.5, 398.2], [-850.5, 408], [-817.7, 412.4], [-832.5, 392.1], [-817.9, 431.4]] as Flat[]).map((at) => ({ at, reach: 2 })),
];

export const block = (shapes: Shapes, color: number[], box: Box, low: number, high: number, line = main) => {
  shapes.color = color;
  shapes.prism(outline(line, ...box), low, high);
};

/** A pointed roof from one end of a box to the other, along a line (Main Street, if it isn't given) or across it. */
export function gable(shapes: Shapes, [t0, t1, s0, s1]: Box, low: number, high: number, along: boolean, roof: number[], wall: number[], line = main) {
  const at = (t: number, s: number, z: number) => line.at(t, s, z);
  const [tm, sm] = [(t0 + t1) / 2, (s0 + s1) / 2];
  const [a, b, c, d] = [at(t0, s0, low), at(t1, s0, low), at(t1, s1, low), at(t0, s1, low)];
  const [from, to] = along ? [at(t0, sm, high), at(t1, sm, high)] : [at(tm, s0, high), at(tm, s1, high)];
  shapes.color = roof;
  const slopes: Vec[][] = along ? [[from, to, b, a], [to, from, d, c]] : [[from, to, d, a], [to, from, b, c]];
  for (const slope of slopes) shapes.polygon(slope, true);
  shapes.color = wall;
  for (const end of along ? [[to, c, b], [from, a, d]] : [[to, d, c], [from, b, a]]) shapes.polygon(end, true);
}

/** Dark stone, then a white belfry with arches, then a red cap. A little stouter and taller than life. */
function addBellTower(shapes: Shapes) {
  const [t, s] = [3.4, 75.4];
  const box = (r: number): Box => [t - r, t + r, s - r, s + r];
  block(shapes, BASALT, box(4.3), 0, 36);
  for (const z of [22, 29]) block(shapes, STONE, box(4.45), z, z + 1);
  block(shapes, STONE, box(4.9), 36, 37.6);
  block(shapes, STONE, box(4.4), 37.6, 50);
  block(shapes, STONE, box(5.2), 50, 51.6);
  const faces = [new Axis(spot(t - 4.4, s + 4.4), spot(t + 4.4, s + 4.4)), new Axis(spot(t + 4.4, s + 4.4), spot(t + 4.4, s - 4.4))];
  shapes.color = DARK;
  for (const face of faces) {
    for (const x of [2.7, 6.1]) arch(shapes, face, x, 2.5, 0.12, 40, 48);
    for (const z of [12, 25]) arch(shapes, face, 4.4, 1.6, 0.12, z, z + 3.6);
  }
  const ring = (r: number, z: number) => outline(main, ...box(r)).map((p): Vec => [...p, z]);
  shapes.color = RED;
  // Four corners, so each side gets its own outline.
  const rings = [ring(4.9, 51.6), ring(4.2, 56), ring(2.6, 60.5), ring(0.2, 64)];
  for (let i = 0; i < 4; i++) {
    shapes.newPart();
    for (let k = 1; k < rings.length; k++) shapes.polygon([rings[k][i], rings[k][(i + 1) % 4], rings[k - 1][(i + 1) % 4], rings[k - 1][i]]);
  }
  shapes.color = STONE;
  shapes.newPart();
  shapes.beam(main.at(t, s, 63.5), main.at(t, s, 67), 0.6);
}

function addChurch(shapes: Shapes) {
  addBellTower(shapes);
  block(shapes, BASALT, [0, 29, 57.5, 71.2], 0, 12);
  block(shapes, BASALT, [7.3, 21.5, 50.3, 79], 0, 12);
  gable(shapes, [0, 29, 57, 71.5], 12, 21, true, SLATE, BASALT);
  gable(shapes, [7, 21.8, 50, 79.2], 12, 21.4, false, SLATE, BASALT);
  block(shapes, BASALT, [21.5, 29, 71, 79.6], 0, 13);
  // The big window over the street.
  const face = new Axis(spot(7.3, 79), spot(21.5, 79));
  shapes.color = STONE;
  arch(shapes, face, 7.1, 7, 0.3, 4, 15.5);
  shapes.color = DARK;
  arch(shapes, face, 7.1, 5.6, 0.45, 4.6, 14.6);
}

function addTheaters(shapes: Shapes) {
  // The small theater, behind the church, has gray roofs that cross.
  block(shapes, BRICK, [0, 29.2, 25.5, 39.9], 0, 14);
  block(shapes, BRICK, [7.4, 21.8, 18.2, 47.4], 0, 14);
  gable(shapes, [-0.5, 29.5, 25, 40.4], 14, 23, true, GRAY, BRICK);
  gable(shapes, [7, 22.2, 17.8, 47.8], 14, 23.4, false, GRAY, BRICK);
  for (const [t, s] of [[3.3, 21.6], [3.3, 43.6], [25.5, 44], [25.5, 21.6]]) block(shapes, STONE, [t - 3.4, t + 3.4, s - 3.2, s + 3.2], 0, 17);

  // The big one along Broadway: brick with a cream roof, and higher parts set back on top.
  block(shapes, BRICK, [29.2, 60.6, 20.7, 79.5], 0, 15);
  block(shapes, CREAM, [30, 59.8, 21.5, 78.7], 15, 15.3);
  block(shapes, BRICK, [29.6, 53, 29, 57.8], 15.3, 18.6);
  block(shapes, STONE, [30.2, 52.4, 29.6, 57.2], 18.6, 18.9);
  const stage: Box = [29.2, 55.2, 57.8, 71.2];
  block(shapes, BRICK, stage, 15.3, 27);
  const [t0, t1, s0, s1] = [28.6, 55.8, 57.2, 71.8];
  const [a, b, c, d] = [[t0, s0], [t1, s0], [t1, s1], [t0, s1]].map(([t, s]) => main.at(t, s, 27));
  const [from, to] = [main.at(37, 64.5, 32), main.at(47.5, 64.5, 32)];
  shapes.color = GRAY;
  for (const side of [[from, to, b, a], [to, c, b], [to, from, d, c], [from, a, d]]) shapes.polygon(side, true);

  // The round lobby, with its blue glass dome.
  const middle = spot(45, 27);
  shapes.color = BRICK;
  shapes.turned(middle, [[7.4, 15.3], [7.4, 21]], 28);
  shapes.color = rgb("#7fb6d2");
  shapes.turned(middle, [[7, 21], [5.9, 22.8], [3.6, 24.2], [0.2, 24.8]], 28);
  shapes.color = STONE;
  shapes.ownInk = true;
  shapes.newPart();
  for (let i = 0; i < 8; i++) {
    const turn = (i / 8) * Math.PI * 2;
    const at = (r: number, z: number): Vec => [middle[0] + Math.cos(turn) * r, middle[1] + Math.sin(turn) * r, z];
    shapes.beam(at(7, 21.2), at(5.9, 23), 0.4);
    shapes.beam(at(5.9, 23), at(3.6, 24.4), 0.4);
    shapes.beam(at(3.6, 24.4), at(0.2, 25), 0.4);
  }
  shapes.ownInk = false;

  // A tall arch of dark glass on Broadway, a glass corner by the Schnitz, and windows in between.
  block(shapes, BRICK, [59, 61.6, 29, 43], 0, 19.5);
  block(shapes, rgb("#5d7488"), [55.8, 61.4, 18.3, 26], 0, 16.5);
  const street = new Axis(spot(60.6, 79.5), spot(60.6, 20.7));
  shapes.color = DARK;
  arch(shapes, street, 43.5, 8.4, 1.15, 0.5, 17);
  for (let t = 4; t < 34; t += 5) arch(shapes, street, t, 2.8, 0.15, 6, 12);
  const south = new Axis(spot(29.2, 79.5), spot(60.6, 79.5));
  for (let t = 4; t < 30; t += 5.6) arch(shapes, south, t, 2.8, 0.15, 6, 12);
}

export const newmark: Landmark = {
  add: (shapes) => {
    addChurch(shapes);
    addTheaters(shapes);
  },
  replaces,
  clearings: [{ from: spot(3, 86), reach: 7 }, { from: spot(5, 30), to: spot(52, 30), reach: 12 }, { from: spot(5, 64), to: spot(50, 64), reach: 12 }],
};
