// The 1928 tavern shaped like a jug. The jug is a good deal bigger than life,
// as it is in everyone's memory.
import { type Flat, toMeters } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const jug: Flat = [6607, -3261];

function addSandyJug(shapes: Shapes) {
  // From the jug along the low building behind it. "Side" is towards Sandy, less than 0.
  const line = new Axis(jug, [6586.3, -3248.9]);

  // The low white building, its red band and flat roof.
  const box = (t0: number, t1: number, s0: number, s1: number) => outline(line, t0, t1, s0, s1);
  shapes.color = rgb("#fbf8f1");
  shapes.prism(box(2, 23, -4.5, 9), 0, 4.2);
  shapes.color = rgb("#a8323a");
  shapes.prism(box(1.6, 23.4, -4.9, 9.4), 4.2, 5.8);
  shapes.color = rgb("#f4f2ee");
  shapes.prism(box(2.2, 22.8, -4.3, 8.8), 5.8, 6);
  shapes.color = rgb("#c3c7cb");
  shapes.prism(box(13, 16, 1, 4), 6, 8);
  shapes.color = rgb("#4b3a3c");
  for (const [t, wide, low, high] of [[8.2, 1.6, 0, 3], [12, 2, 1.8, 3], [15, 2, 1.8, 3], [18.6, 1.6, 0, 3]]) {
    pane(shapes, line, t, wide, -4.6, low, high);
  }

  // The patio: a wooden fence, and a red roof over the good table.
  shapes.color = rgb("#cf9350");
  const fence: Flat[] = [[6.5, -4.6], [6.5, -14], [27, -14], [27, -4.6]];
  for (let i = 1; i < fence.length; i++) {
    const [a, b] = [fence[i - 1], fence[i]];
    const [t0, t1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
    const [s0, s1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    shapes.prism(box(t0 - 0.2, t1 + 0.2, s0 - 0.2, s1 + 0.2), 0, 1.7);
  }
  shapes.color = rgb("#8a5a35");
  shapes.newPart();
  for (const [t, side] of [[16, -12], [22, -12], [16, -7], [22, -7]]) shapes.beam(line.at(t, side, 0), line.at(t, side, 3), 0.4);
  shapes.color = rgb("#cf4a4f");
  shapes.prism(box(15, 23, -12.8, -6.2), 3, 3.5);

  // The jug itself.
  shapes.color = rgb("#fdfcf8");
  shapes.turned(jug, [[5.5, 0], [6.4, 0.8], [6.7, 3], [6.6, 6], [6.1, 8.4], [4.9, 10.4], [3, 11.8]], 24);
  shapes.color = rgb("#8b5136");
  shapes.turned(jug, [[3.1, 11.6], [2.2, 12.6], [1.6, 14], [1.6, 16], [2.2, 16.6], [2.1, 18], [0.01, 18.8]]);
  shapes.newPart();
  for (const way of [-1, 1]) {
    const loop: Flat[] = [[1.6, 15.4], [3.6, 15.7], [4.5, 14.2], [3.9, 12.4], [2.9, 11.4]];
    // Both ears sit square to the view.
    const spots = loop.map(([out, z]): Vec => [jug[0] + way * out * 0.88, jug[1] - way * out * 0.47, z]);
    for (let i = 1; i < spots.length; i++) shapes.beam(spots[i - 1], spots[i], 0.9);
  }
  // Tall thin windows round the front, and one round one like an eye.
  shapes.color = rgb("#55606b");
  for (const degrees of [18, 42, 66, 90, 114]) {
    const a = (degrees * Math.PI) / 180;
    const at = (turn: number, z: number): Vec => [jug[0] + Math.cos(a + turn) * 6.75, jug[1] + Math.sin(a + turn) * 6.75, z];
    shapes.polygon([at(-0.09, 5), at(0.09, 5), at(0.09, 1.8), at(-0.09, 1.8)], true);
  }
  shapes.newPart();
  shapes.beam([jug[0] + 2.6, jug[1] + 5.5, 7.6], [jug[0] + 2.7, jug[1] + 5.5, 7.6], 1.5);
}

export const sandyJug: Landmark = {
  add: addSandyJug,
  replaces: [{ at: toMeters(-122.58651, 45.54948), reach: 8 }],
  clearings: [{ from: [6612, -3258], to: [6586, -3236], reach: 15 }],
};
