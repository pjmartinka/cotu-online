// Words painted on walls and signs, one stroke at a time.
import type { Flat } from "../../ground";
import type { Shapes, Vec } from "./Shapes";

/** Turns a spot on something painted into meters: across, up, and how far off the surface. */
export type Surface = (across: number, up: number, out: number) => Vec;

// Each letter as strokes of a fat marker, in a box one wide and one tall.
export const LETTERS: Record<string, Flat[][]> = {
  "&": [[[1, 0], [0.2, 0.75], [0.4, 1], [0.65, 0.8], [0.1, 0.35], [0.1, 0.1], [0.4, 0], [1, 0.45]]],
  8: [[[0.5, 0.53], [0.05, 0.75], [0.5, 1], [0.95, 0.75], [0.5, 0.53], [0, 0.25], [0.5, 0], [1, 0.25], [0.5, 0.53]]],
  A: [[[0, 0], [0.5, 1], [1, 0]], [[0.25, 0.35], [0.75, 0.35]]],
  C: [[[1, 0.9], [0.4, 1], [0, 0.6], [0, 0.35], [0.4, 0], [1, 0.1]]],
  E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.5], [0.8, 0.5]]],
  F: [[[0, 0], [0, 1], [1, 1]], [[0, 0.5], [0.8, 0.5]]],
  G: [[[1, 0.9], [0.4, 1], [0, 0.6], [0, 0.35], [0.4, 0], [1, 0.1], [1, 0.45], [0.6, 0.45]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]],
  I: [[[0.5, 0], [0.5, 1]]],
  K: [[[0, 0], [0, 1]], [[1, 1], [0, 0.4]], [[0.3, 0.6], [1, 0]]],
  L: [[[0, 1], [0, 0], [1, 0]]],
  M: [[[0, 0], [0.1, 1], [0.5, 0.35], [0.9, 1], [1, 0]]],
  N: [[[0, 0], [0, 1], [1, 0], [1, 1]]],
  O: [[[0.5, 1], [0, 0.7], [0, 0.3], [0.5, 0], [1, 0.3], [1, 0.7], [0.5, 1]]],
  P: [[[0, 0], [0, 1], [0.8, 1], [1, 0.75], [0.8, 0.48], [0, 0.48]]],
  R: [[[0, 0], [0, 1], [0.8, 1], [1, 0.75], [0.8, 0.5], [0, 0.5]], [[0.45, 0.5], [1, 0]]],
  S: [[[1, 0.88], [0.5, 1], [0, 0.78], [0.25, 0.55], [0.8, 0.45], [1, 0.22], [0.5, 0], [0, 0.12]]],
  T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]],
  U: [[[0, 1], [0, 0.3], [0.5, 0], [1, 0.3], [1, 1]]],
  W: [[[0, 1], [0.22, 0], [0.5, 0.7], [0.78, 0], [1, 1]]],
};

/** One pass of the spray can, following a line, with round ends. */
export function spray(shapes: Shapes, surface: Surface, path: Flat[], width: number, out: number) {
  const r = width / 2;
  for (let i = 0; i < path.length; i++) {
    const [x, y] = path[i];
    shapes.polygon(Array.from({ length: 8 }, (_, k) => surface(x + Math.cos((-k / 8) * Math.PI * 2) * r, y + Math.sin((-k / 8) * Math.PI * 2) * r, out)));
    if (!i) continue;
    const [a, b] = path[i - 1];
    const long = Math.hypot(x - a, y - b);
    const [nx, ny] = [(-(y - b) / long) * r, ((x - a) / long) * r];
    shapes.polygon([surface(a + nx, b + ny, out), surface(x + nx, y + ny, out), surface(x - nx, y - ny, out), surface(a - nx, b - ny, out)]);
  }
}
