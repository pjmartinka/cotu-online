// Vera Katz, the mayor the esplanade is named for, in bronze on a low wall by the
// path. The real one is life size, which nobody would spot from up here, so this
// one is over five times that. She's turned a little to face the map's camera.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { figure } from "./figure";
import type { Shapes, Vec } from "./Shapes";

const HERE: Flat = [230.5, 703];
const BIG = 5.4;
const { at, body } = figure(HERE, [0.75, 0.66], BIG);

const JACKET = rgb("#b58c6b");
const PANTS = rgb("#a07a5b");
const SKIN = rgb("#cda684");
const HAIR = rgb("#86634a");
const LIGHT_HAIR = rgb("#9c7859");
const DARK = rgb("#4b382e");
const SHINE = rgb("#d9b48c");
const CONCRETE = rgb("#d3cdc2");

const flat = (left: number, front: number) => at(left, front, 0).slice(0, 2) as Flat;
const block = (shapes: Shapes, [left, right]: Flat, [back, front]: Flat, low: number, high: number, taper = 1) =>
  shapes.prism([flat(right, back), flat(left, back), flat(left, front), flat(right, front)], low * BIG, high * BIG, taper);

/** Arms and legs, bent wherever the points say. */
function limb(shapes: Shapes, color: number[], width: number, points: Vec[]) {
  shapes.color = color;
  shapes.newPart();
  for (let i = 1; i < points.length; i++) shapes.beam(points[i - 1], points[i], width * BIG);
}

function addVera(shapes: Shapes) {
  shapes.color = CONCRETE;
  block(shapes, [1.1, -1.1], [-0.3, 0.24], 0, 0.45);
  shapes.color = rgb("#b9ab98");
  block(shapes, [1.05, 0.4], [-1.05, -0.45], 0, 0.8, 0.85);

  // Black ink would swallow a face this small.
  shapes.ownInk = true;
  // One foot on the ground, and the other leg crossed over it.
  limb(shapes, PANTS, 0.19, [at(-0.12, 0.05, 0.56), at(-0.13, 0.46, 0.56), at(-0.1, 0.46, 0.12)]);
  limb(shapes, PANTS, 0.19, [at(0.13, 0.05, 0.6), at(-0.04, 0.54, 0.7), at(-0.27, 0.68, 0.32)]);
  body(shapes, DARK, [[0.075, 0.17, 0, -0.1, 0.55], [0.075, 0.16, 0.06, -0.1, 0.55], [0.05, 0.07, 0.13, -0.1, 0.48]]);
  body(shapes, DARK, [[0.075, 0.17, 0.2, -0.3, 0.78], [0.075, 0.16, 0.26, -0.3, 0.78], [0.05, 0.07, 0.33, -0.28, 0.7]]);

  body(shapes, JACKET, [[0.25, 0.2, 0.45], [0.25, 0.19, 0.65], [0.27, 0.17, 0.92, 0, 0.03], [0.22, 0.14, 1.02, 0, 0.04], [0.09, 0.09, 1.08, 0, 0.05]]);
  // Forearms folded across her lap.
  for (const side of [1, -1]) {
    limb(shapes, JACKET, 0.14, [at(side * 0.26, 0.03, 0.93), at(side * 0.34, 0.1, 0.68), at(side * 0.02, 0.33, 0.7 + side * 0.03)]);
    limb(shapes, SKIN, 0.1, [at(side * 0.02, 0.33, 0.7 + side * 0.03), at(side * -0.1, 0.32, 0.72 + side * 0.03)]);
  }

  // Her head is bigger than it should be, like everyone's here.
  body(shapes, SKIN, [[0.07, 0.07, 1.04, 0, 0.05], [0.12, 0.12, 1.14, 0, 0.08], [0.17, 0.16, 1.24, 0, 0.08], [0.18, 0.165, 1.36, 0, 0.07], [0.15, 0.14, 1.46, 0, 0.06]]);
  body(shapes, HAIR, [[0.17, 0.11, 1.18, 0, -0.03], [0.215, 0.16, 1.28, 0, -0.02], [0.22, 0.17, 1.42, 0, -0.01], [0.18, 0.16, 1.52, 0, 0.01], [0.08, 0.08, 1.57, 0, 0.02]]);
  const face = (left: number, up: number) => at(left, 0.265 - left * left * 2.2, up);
  // Short, feathery hair, swept over from one side.
  const tufts: [from: Vec, to: Vec][] = [
    [at(0.06, 0.12, 1.56), face(0.17, 1.38)],
    [at(0.04, 0.14, 1.56), face(0.09, 1.43)],
    [at(0.02, 0.14, 1.56), face(0, 1.44)],
    [at(0, 0.14, 1.56), face(-0.09, 1.42)],
    [at(-0.02, 0.12, 1.56), face(-0.17, 1.36)],
    [at(0.18, 0.05, 1.42), at(0.2, 0.12, 1.24)],
    [at(-0.18, 0.05, 1.42), at(-0.2, 0.12, 1.22)],
  ];
  tufts.forEach(([from, to], i) => limb(shapes, i % 2 ? HAIR : LIGHT_HAIR, 0.075, [from, to]));
  shapes.color = DARK;
  shapes.newPart();
  for (const side of [-1, 1]) shapes.beam(face(side * 0.07, 1.315), face(side * 0.07, 1.34), 0.035 * BIG);
  // Half a smile.
  limb(shapes, rgb("#7d4f3c"), 0.018, [face(-0.045, 1.185), face(0.02, 1.18), face(0.06, 1.2)]);
  // Beads, and the rose on her lapel.
  shapes.color = SHINE;
  shapes.newPart();
  const bead = (i: number) => at(Math.sin(i) * 0.14, 0.1 + Math.cos(i) * 0.11, 1.035 - Math.cos(i) * 0.05);
  for (let i = -1.5; i < 1.5; i += 0.3) shapes.beam(bead(i), bead(i + 0.12), 0.04 * BIG);
  shapes.beam(at(0.14, 0.2, 0.92), at(0.155, 0.2, 0.92), 0.06 * BIG);
  shapes.ownInk = false;
}

export const veraKatz: Landmark = { add: addVera, clearings: [{ from: [226, 706], to: [240, 713], reach: 10 }] };
