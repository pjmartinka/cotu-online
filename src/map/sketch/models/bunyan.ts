// Paul Bunyan, who has stood in Kenton since 1959. The real one is 31 feet tall
// and looks north. This one is more than twice that, and turned to face the
// map's camera, or we'd only ever see his back.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Color, type Shapes, type Vec } from "./Shapes";

const HERE: Flat = [-1199.7, -7078];
const BIG = 2.25;
const clearings: Landmark["clearings"] = [{ from: HERE, to: [-1184, -7049], reach: 13 }];

const line = new Axis(HERE, [HERE[0] + 0.2, HERE[1] + 0.98]);
/** To his left, toward us, and up, in meters on the real one. */
const at = (left: number, front: number, up: number): Vec => line.at(front * BIG, -left * BIG, up * BIG);

const SKIN = rgb("#e8b08a");
const BEARD = rgb("#33343f");
const PANTS = rgb("#33689a");
const BOOTS = rgb("#3d3a40");
const WHITE = rgb("#fffdf6");
const RED = rgb("#d2454a");

/** An oval: how far across, how far front to back, its height, and where its middle is. */
type Oval = [wide: number, deep: number, up: number, left?: number, front?: number];
const SIDES = 20;
const ring = ([wide, deep, up, left = 0, front = 0]: Oval) =>
  Array.from({ length: SIDES }, (_, i) => {
    const angle = (i / SIDES) * Math.PI * 2;
    return at(left - Math.cos(angle) * wide, front + Math.sin(angle) * deep, up);
  });

function body(shapes: Shapes, color: Color, ovals: Oval[]) {
  shapes.color = color;
  shapes.loft(ovals.map(ring));
  shapes.polygon(ring(ovals[ovals.length - 1]));
}

/** Big red and white squares. */
function checks(shapes: Shapes, ovals: Oval[]) {
  shapes.newPart();
  const rings = ovals.map(ring);
  for (let level = 1; level < rings.length; level++) {
    for (let i = 0; i < SIDES; i++) {
      const j = (i + 1) % SIDES;
      shapes.color = (level + i) % 2 ? RED : WHITE;
      shapes.polygon([rings[level][i], rings[level][j], rings[level - 1][j], rings[level - 1][i]]);
    }
  }
  shapes.color = RED;
  shapes.polygon(rings[rings.length - 1]);
}

const stack = (from: Oval, to: Oval, steps: number, bulge = 0): Oval[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const [a, b] = [[...from, 0, 0].slice(0, 5), [...to, 0, 0].slice(0, 5)] as number[][];
    const more = bulge * Math.sin(t * Math.PI);
    return a.map((v, k) => v + (b[k] - v) * t + (k < 2 ? more : 0)) as Oval;
  });

function addBunyan(shapes: Shapes) {
  shapes.color = rgb("#c9c2b8");
  shapes.turned(HERE, [[3.4 * BIG, 0], [3.4 * BIG, 0.45 * BIG]], 24);
  shapes.color = rgb("#ddd5c9");
  shapes.turned(HERE, [[3.4 * BIG, 0.45 * BIG], [0.01, 0.5 * BIG]], 24);

  for (const side of [-1, 1]) {
    body(shapes, BOOTS, [[0.66, 1.15, 0.45, side * 0.92, 0.45], [0.66, 1.15, 0.9, side * 0.92, 0.45], [0.55, 0.62, 1.35, side * 0.9, 0], [0.55, 0.6, 1.8, side * 0.9]]);
    body(shapes, PANTS, [[0.78, 0.78, 1.6, side * 0.9], [0.8, 0.85, 3, side * 0.85], [0.85, 0.95, 4.6, side * 0.72]]);
    shapes.color = WHITE;
    shapes.newPart();
    for (const up of [1.1, 1.35, 1.6]) shapes.beam(at(side * 0.92 - 0.25, 0.72 - (up - 1.1) * 0.2, up), at(side * 0.92 + 0.25, 0.72 - (up - 1.1) * 0.2, up), 0.24);
  }
  body(shapes, PANTS, [[1.5, 1, 4.1], [1.62, 1.08, 5]]);
  body(shapes, BOOTS, [[1.66, 1.12, 5], [1.66, 1.12, 5.35]]);
  checks(shapes, [...stack([1.66, 1.1, 5.3], [2.05, 1.25, 7.4], 4, 0.05), [1.75, 1.05, 8], [0.9, 0.7, 8.35]]);
  // Sleeves down to the elbow, then bare arms that meet on top of the axe.
  for (const side of [-1, 1]) {
    checks(shapes, [...stack([0.74, 0.74, 5.75, side * 2.35, 0.2], [0.8, 0.78, 7.3, side * 2.05, 0], 3, 0.04), [0.5, 0.5, 7.85, side * 1.85]]);
    shapes.color = SKIN;
    shapes.newPart();
    shapes.beam(at(side * 2.35, 0.3, 5.7), at(side * 2.1, 0.9, 5.2), 1.15 * BIG);
    shapes.beam(at(side * 2.1, 0.9, 5.2), at(side * 0.25, 1.75, 4.65), 0.95 * BIG);
  }
  // The axe stands on its handle, with its head under his hands.
  shapes.color = rgb("#a8703f");
  shapes.newPart();
  shapes.beam(at(-0.5, 2.3, 0.5), at(0, 1.8, 4.4), 0.34 * BIG);
  shapes.color = rgb("#9fb2c0");
  shapes.polygon([at(0.2, 1.95, 4.5), at(1.15, 1.95, 4.75), at(1.3, 1.95, 4.1), at(1.05, 1.95, 3.5), at(0.2, 1.95, 3.95)], true);
  shapes.polygon([at(-0.2, 1.95, 4.5), at(-0.7, 1.95, 4.45), at(-0.7, 1.95, 4), at(-0.2, 1.95, 3.95)], true);
  body(shapes, SKIN, [[0.3, 0.3, 4.35, 0, 2.05], [0.62, 0.45, 4.65, 0, 2.05], [0.5, 0.36, 5, 0, 2]]);

  // His head is bigger than it should be, like everyone's here.
  body(shapes, SKIN, [[0.95, 0.9, 8.1], [1.08, 1.05, 9], [1.05, 1.02, 10.1]]);
  body(shapes, BEARD, [[0.5, 0.35, 7.5, 0, 0.75], [1.05, 0.75, 8.1, 0, 0.42], [1.16, 0.9, 8.7, 0, 0.26], [1.14, 0.75, 9.05, 0, 0.1]]);
  body(shapes, BEARD, [[1.16, 0.9, 8.2, 0, -0.3], [1.2, 0.95, 10, 0, -0.28]]);
  const face = (left: number, up: number, out = 0) => at(left, 1.22 + out - Math.abs(left) * 0.32, up);
  // A grin, a mustache over it, and rosy cheeks.
  shapes.color = WHITE;
  shapes.polygon([face(-0.5, 8.8, 0.22), face(0.5, 8.8, 0.22), face(0.3, 8.42, 0.22), face(-0.3, 8.42, 0.22)], true);
  shapes.color = BEARD;
  shapes.newPart();
  for (const side of [-1, 1]) {
    shapes.beam(face(0, 9.04, 0.24), face(side * 0.66, 8.9, 0.24), 0.24 * BIG);
    shapes.beam(face(side * 0.18, 9.92, 0.05), face(side * 0.74, 9.98, 0.1), 0.17 * BIG);
  }
  for (const side of [-1, 1]) {
    const eye = (radius: number, out: number) => Array.from({ length: 12 }, (_, i) => face(side * 0.42 + Math.cos((i / 12) * Math.PI * 2) * radius, 9.62 + Math.sin((i / 12) * Math.PI * 2) * radius, out));
    shapes.color = WHITE;
    shapes.polygon(eye(0.24, 0.04), true);
    shapes.color = rgb("#3f7fc0");
    shapes.polygon(eye(0.12, 0.08), true);
  }
  body(shapes, rgb("#e39d78"), [[0.2, 0.3, 9.1, 0, 1.2], [0.24, 0.36, 9.25, 0, 1.2], [0.12, 0.15, 9.65, 0, 1.08]]);
  body(shapes, rgb("#3a5f8c"), [[1.22, 1.2, 10.02], [1.24, 1.2, 10.4], [0.95, 0.92, 10.85], [0.3, 0.3, 11.1]]);
  body(shapes, rgb("#d2454a"), [[0.24, 0.24, 11], [0.32, 0.32, 11.2], [0.14, 0.14, 11.45]]);
  // Buttons.
  shapes.color = WHITE;
  shapes.newPart();
  for (const up of [6, 6.6, 7.2]) shapes.beam(at(-0.1, 1.36 - Math.abs(up - 6.6) * 0.04, up), at(0.1, 1.36 - Math.abs(up - 6.6) * 0.04, up), 0.26 * BIG);
}

export const bunyan: Landmark = { add: addBunyan, clearings };
