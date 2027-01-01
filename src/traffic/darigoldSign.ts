// The round sign that turns on top of the Darigold dairy. It's a thick coin standing
// on its edge: two round faces, with a white band between them. The post under it is
// in models/darigold.ts.
import type { Cell } from "../map/PictureSheet";
import type { Corners } from "../map/Quads";
import type { View } from "../map/View";
import { POST } from "../map/sketch/models/darigold";
import { INK, type Pen, type Spot, dot, lettering, line } from "../people/draw/pen";

const COLORS = { ink: INK, band: "#dcdfe0", white: "#fdfcf7", red: "#d3222f" };
type Color = keyof typeof COLORS;
export type CoinPart = `${"disc" | "block"} ${Color}` | "words";
/** `thin` ones come from a narrow drawing, since a wide one gets blurry when it's squeezed that much. */
type Piece = { part: CoinPart; corners: Corners; thin: boolean; solid: number };

/** Every part fills the cell from -50 to 50, with room to spare around it. */
export const COIN_CELL: Cell = { left: -55, top: -55, width: 110, height: 110, detail: 2.4, count: 7 };
export const THIN_COIN_CELL: Cell = { ...COIN_CELL, left: -11, width: 22, count: 7 };
const SPARE = COIN_CELL.width / 100;

const TURN = 11; // Seconds to go around once.
const THICK = 0.17; // Half of it, next to the radius.

const plus = ([ax, ay]: Spot, [bx, by]: Spot, times = 1): Spot => [ax + bx * times, ay + by * times];
const times = ([x, y]: Spot, by: number): Spot => [x * by, y * by];
const cross = (a: Spot, b: Spot) => a[0] * b[1] - a[1] * b[0];
/** The same arrow, this much longer. */
const longer = (arrow: Spot, by: number) => times(arrow, 1 + by / (Math.hypot(...arrow) || 1));

/** Everything that can be seen of it, back to front, and the middle of it in town. */
export function placeCoin(view: View, now: number): { pieces: Piece[]; middle: [x: number, y: number, up: number]; radius: number } {
  const [x, y, top] = POST;
  // The real one is only about 3 meters across. It's drawn bigger, and more so from far away.
  const radius = Math.min(6.5, Math.max(3.4, 11 * view.size));
  const up = top + radius + 0.8;
  const angle = ((now % TURN) / TURN) * Math.PI * 2;
  const middle = view.place(x, y, up);
  const toward = (dx: number, dy: number, dz: number): Spot => {
    const at = view.place(x + dx * radius, y + dy * radius, up + dz * radius);
    return [at.x - middle.x, at.y - middle.y];
  };
  // The face that's turned to us looks this way, and its right hand side is a quarter turn from there.
  const near = Math.sin(angle) * Math.cos(view.bearing) - Math.cos(angle) * Math.sin(view.bearing) >= 0 ? 1 : -1;
  const [lookX, lookY] = [Math.cos(angle) * near, Math.sin(angle) * near];
  const out = toward(lookX * THICK, lookY * THICK, 0);
  const right = toward(lookY, -lookX, 0);
  const high = toward(0, 0, 1);

  const quad = (part: CoinPart, [cx, cy]: Spot, [ax, ay]: Spot, [bx, by]: Spot, solid = 1): Piece => ({
    part,
    thin: Math.hypot(ax, ay) < 0.35 * Math.hypot(bx, by),
    corners: [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]): Spot => [middle.x + cx + (ax * a + bx * b) * SPARE, middle.y + cy + (ay * a + by * b) * SPARE]),
    solid,
  });
  // On the screen a round face is an oval. This is its short half and its long half.
  const tip = Math.atan2(2 * (right[0] * high[0] + right[1] * high[1]), Math.hypot(...right) ** 2 - Math.hypot(...high) ** 2) / 2;
  const long = plus(times(right, Math.cos(tip)), high, Math.sin(tip));
  const short = plus(times(right, -Math.sin(tip)), high, Math.cos(tip));
  const oval = (color: Color, at: Spot, size: number, edge = 0) => quad(`disc ${color}`, at, longer(times(short, size), edge), longer(times(long, size), edge));
  // The band runs between the two spots on the rim that stick out farthest to either side of it.
  const turn = Math.atan2(cross(high, out), cross(right, out));
  const rim = plus(times(right, Math.cos(turn)), high, Math.sin(turn));

  const ink = Math.max(1, (0.06 * radius) / view.size);
  const back = times(out, -1);
  const foot = view.place(x, y, top - 0.3);
  const stem: Spot = [(foot.x - middle.x) / 2, (foot.y - middle.y) / 2];
  // The words would be a smudge when it's nearly side on.
  const open = Math.abs(cross(right, high)) / Math.hypot(...high) ** 2;
  const pieces = [
    quad("block ink", stem, [(radius * 0.13) / view.size, 0], times(stem, -1)),
    oval("ink", back, 1, ink),
    quad("block ink", [0, 0], longer(out, ink), longer(rim, ink)),
    oval("band", back, 1),
    quad("block band", [0, 0], out, rim),
    oval("ink", out, 1, ink),
    oval("white", out, 1),
    oval("red", out, 0.84),
    quad("words", out, right, high, Math.min(1, Math.max(0, open * 5 - 1))),
  ];
  return { pieces, middle: [x, y, up], radius };
}

export function drawCoinPart(pen: Pen, part: CoinPart, thin: boolean) {
  if (thin) pen.scale(0.2, 1);
  if (part === "words") {
    lettering(pen, ["Darigold"], 0, 1, 72, 30, COLORS.white);
    // A swoosh under the name.
    return line(pen, COLORS.white, 3.5, [-25, 17], [0, 20], [25, 15]);
  }
  const [kind, color] = part.split(" ") as [string, Color];
  if (kind === "disc") return dot(pen, COLORS[color], 0, 0, 50);
  pen.fillStyle = COLORS[color];
  pen.fillRect(-50, -50, 100, 100);
}
