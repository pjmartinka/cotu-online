// The round sign that turns on top of the Darigold dairy. It's a thick coin standing
// on its edge: two round faces, with a white band between them. The post under it is
// in models/darigold.ts.
import type { Cell } from "../map/PictureSheet";
import type { Corners } from "../map/Quads";
import type { View } from "../map/View";
import { POST } from "../map/sketch/models/darigold";
import { INK, type Pen, type Spot, dot, lettering, line, shape } from "../people/draw/pen";

export type CoinPart = "face" | "back" | "edge" | "side" | "stem";
/** `thin` ones come from a narrow drawing, since a wide one gets blurry when it's squeezed that much. */
type Piece = { part: CoinPart; corners: Corners; thin: boolean };

/** Every part fills the cell from -50 to 50, with room to spare around it. */
export const COIN_CELL: Cell = { left: -55, top: -55, width: 110, height: 110, detail: 2.4, count: 4 };
export const THIN_COIN_CELL: Cell = { ...COIN_CELL, left: -11, width: 22, count: 5 };
const SPARE = COIN_CELL.width / 100;

const TURN = 11; // Seconds to go around once.
const THICK = 0.17; // Half of it, next to the radius.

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

  const quad = (part: CoinPart, [cx, cy]: Spot, [ax, ay]: Spot, [bx, by]: Spot): Piece => ({
    part,
    thin: Math.hypot(ax, ay) < 0.35 * Math.hypot(bx, by),
    corners: [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]): Spot => [middle.x + cx + (ax * a + bx * b) * SPARE, middle.y + cy + (ay * a + by * b) * SPARE]),
  });
  // The band runs between the two spots on the rim that stick out farthest to either side of it.
  const cross = (a: Spot, b: Spot) => a[0] * b[1] - a[1] * b[0];
  const turn = Math.atan2(cross(high, out), cross(right, out));
  const rim: Spot = [right[0] * Math.cos(turn) + high[0] * Math.sin(turn), right[1] * Math.cos(turn) + high[1] * Math.sin(turn)];
  const foot = view.place(x, y, top - 0.3);
  const stem: Spot = [(foot.x - middle.x) / 2, (foot.y - middle.y) / 2];
  const pieces = [
    quad("stem", stem, [radius * 0.13 / view.size, 0], [-stem[0], -stem[1]]),
    quad("back", [-out[0], -out[1]], right, high),
    // Seen from the side, the band is all there is, so it gets an outline all around.
    quad(Math.hypot(...right) < Math.hypot(...out) ? "side" : "edge", [0, 0], out, rim),
    quad("face", out, right, high),
  ];
  return { pieces, middle: [x, y, up], radius };
}

const [RED, WHITE] = ["#d3222f", "#fdfcf7"];

export function drawCoinPart(pen: Pen, part: CoinPart, thin: boolean) {
  if (thin) pen.scale(0.2, 1);
  if (part === "stem") return shape(pen, "#8d949c", () => pen.rect(-46, -50, 92, 100), 12);
  if (part === "side") return shape(pen, "#dcdfe0", () => pen.rect(-46, -49, 92, 98), 10);
  if (part === "edge") {
    pen.fillStyle = "#dcdfe0";
    pen.fillRect(-51, -49, 102, 98);
    for (const y of [-48, 48]) line(pen, INK, 4, [-51, y], [51, y]);
    return;
  }
  shape(pen, part === "back" ? "#dcdfe0" : WHITE, () => pen.arc(0, 0, 48, 0, Math.PI * 2), 4);
  if (part === "back") return;
  dot(pen, RED, 0, 0, 40);
  lettering(pen, ["Darigold"], 0, 1, 70, 30, WHITE);
  // A swoosh under the name.
  line(pen, WHITE, 3.5, [-25, 17], [0, 20], [25, 15]);
}
