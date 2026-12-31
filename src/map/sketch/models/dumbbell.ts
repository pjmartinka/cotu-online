// The Fair-Haired Dumbbell: two offices that get wider toward the top, holding hands
// by a little bridge, and painted all over like slices of agate. The rings are ours.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import type { Shapes, Vec } from "./Shapes";

const TOP = 23;
const TAPER = 0.8; // How wide the bottom is, next to the top. Really a bit more than this.
const middle = (corners: Flat[]): Flat => [0, 1].map((k) => corners.reduce((sum, p) => sum + p[k], 0) / corners.length) as Flat;

// The roofs, from aerial photos, clockwise from their northwest corners.
const north: Flat[] = [[703.2, -368.5], [724.5, -365], [721.6, -344.4], [700.3, -347.1]];
const south: Flat[] = [[700.2, -335.9], [721.4, -338.8], [724.3, -317.5], [703, -314.5]];

const AGATES = [
  ["#27477f", "#79b4dc", "#f4ead4", "#c8403f", "#f0b27a"],
  ["#f4ead4", "#3d78bd", "#a9d3e8", "#27477f", "#e9dcc0"],
  ["#a8483f", "#f1d9b4", "#4e8cc7", "#f4ead4", "#27477f"],
  ["#5b9bcf", "#f4ead4", "#d99a4a", "#27477f", "#9cc9e3"],
].map((rings) => rings.map(rgb));

/** Random, but the same every time. */
const chance = (seed: number) => {
  const x = Math.sin(seed * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
const inside = (v: number) => Math.min(0.995, Math.max(0.005, v));

function addTower(shapes: Shapes, roof: Flat[], seed: number) {
  const [cx, cy] = middle(roof);
  const foot = roof.map(([x, y]): Flat => [cx + (x - cx) * TAPER, cy + (y - cy) * TAPER]);
  shapes.color = rgb("#cfe0ea");
  shapes.prism(foot, 0, TOP, 1 / TAPER);
  shapes.color = rgb("#fbfaf5");
  shapes.prism(roof.map(([x, y]): Flat => [cx + (x - cx) * 0.96, cy + (y - cy) * 0.96]), TOP, TOP + 0.2);
  // A screen around the machines.
  shapes.color = rgb("#b9bdc0");
  shapes.prism(roof.map(([x, y]): Flat => [cx + (x - cx) * 0.36, cy + (y - cy) * 0.36]), TOP, TOP + 2.2);

  // The east and south walls. We never see the others.
  for (const side of [1, 2]) {
    const [a, b] = [roof[side], roof[side + 1]];
    const [c, d] = [foot[side], foot[side + 1]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const away: Flat = [(b[1] - a[1]) / long, (a[0] - b[0]) / long];
    /** Across and up, both from 0 to 1, and how far off the wall. */
    const at = (u: number, v: number, out: number): Vec => {
      const mix = (k: 0 | 1) => (c[k] + (d[k] - c[k]) * u) * (1 - v) + (a[k] + (b[k] - a[k]) * u) * v + away[k] * out;
      return [mix(0), mix(1), v * TOP];
    };
    const wall = seed + side * 40;
    for (let i = 0; i < 6; i++) {
      const [u, v] = [((i % 2) + 0.25 + chance(wall + i) * 0.5) / 2, (Math.floor(i / 2) + 0.25 + chance(wall + i + 9) * 0.5) / 3];
      const size = 0.24 + chance(wall + i + 17) * 0.09;
      const lean = chance(wall + i + 23) * Math.PI;
      AGATES[(i + side + seed) % AGATES.length].forEach((color, ring) => {
        const r = size * (1 - ring * 0.19);
        shapes.color = color;
        shapes.polygon(
          Array.from({ length: 16 }, (_, k): Vec => {
            const angle = (-k / 16) * Math.PI * 2;
            const wobble = r * (1 + 0.13 * Math.sin(angle * 3 + i) + 0.07 * Math.sin(angle * 5 + lean));
            const [x, y] = [Math.cos(angle) * wobble, Math.sin(angle) * wobble * 0.72];
            return at(inside(u + x * Math.cos(lean) - y * Math.sin(lean)), inside(v + x * Math.sin(lean) + y * Math.cos(lean)), 0.1 + i * 0.03 + ring * 0.09);
          }),
          true,
        );
      });
    }
    // Windows of all sizes, wherever they felt like it.
    shapes.color = rgb("#2f3947");
    for (let floor = 0; floor < 6; floor++) {
      for (let i = 0; i < 5; i++) {
        const spin = wall + floor * 7 + i * 3;
        const r = 0.022 + chance(spin) ** 2 * 0.034;
        const [u, v] = [(i + 0.28 + chance(spin + 1) * 0.44) / 5, (floor + 0.4 + chance(spin + 2) * 0.24) / 6];
        shapes.polygon([at(u - r, v + r, 0.75), at(u + r, v + r, 0.75), at(u + r, v - r, 0.75), at(u - r, v - r, 0.75)], true);
      }
    }
  }
}

function addDumbbell(shapes: Shapes) {
  shapes.ownInk = true;
  shapes.color = rgb("#dfe3e4");
  shapes.prism([[708.4, -349], [713.4, -349], [713.4, -335], [708.4, -335]], 10.5, 15);
  addTower(shapes, north, 3);
  addTower(shapes, south, 12);
  shapes.ownInk = false;
}

export const dumbbell: Landmark = {
  add: addDumbbell,
  replaces: [{ at: [711.5, -341], reach: 14 }],
  clearings: [{ from: [708, -308], to: [722, -309], reach: 9 }, { from: [728, -312], to: [730, -358], reach: 7 }],
};
