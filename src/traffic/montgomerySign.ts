// The letters on the roof of Montgomery Park: white by day, red neon at night.
// Each is a flat drawing of its own, so whatever stands in front hides only the
// letters behind it. The steel behind them is in models/montgomeryPark.ts.
import type { Cell } from "../map/PictureSheet";
import type { Corners, Show } from "../map/Quads";
import type { View } from "../map/View";
import { SIGN, signAt } from "../map/sketch/models/montgomeryPark";
import { INK, type Pen, type Spot } from "../people/draw/pen";

// Ten units to a meter. The glow needs room all around.
const TALL = SIGN.tall * 10;
const ROOM = 30;
const WIDEST = 66;
export const LETTER_CELL: Cell = { left: -WIDEST / 2 - ROOM, top: -ROOM, width: WIDEST + ROOM * 2, height: TALL + ROOM * 2, detail: 1.3, count: 23 };

const [T, M, B] = [8, TALL / 2, TALL - 8]; // The top, middle and bottom of a stroke.
const C = 12; // How much of each corner is cut off.
const R = 18;
const ROUND: Spot[] = [[-R + C, T], [R - C, T], [R, T + C], [R, B - C], [R - C, B], [-R + C, B], [-R, B - C], [-R, T + C], [-R + C, T], [R - C, T]];
const BOWL: Spot[] = [[-R, T], [R - C, T], [R, T + C], [R, M - 6], [R - C, M + 5], [-R, M + 5]];
/** Straight strokes only, like the real ones, from the middle of each letter. */
const LETTERS: Record<string, Spot[][]> = {
  M: [[[-24, B + 8], [-24, T], [0, M + 14], [24, T], [24, B + 8]]],
  O: [ROUND],
  N: [[[-R, B + 8], [-R, T], [R, B], [R, T - 8]]],
  T: [[[-R - 5, T], [R + 5, T]], [[0, T], [0, B + 8]]],
  G: [[[R, T + 24], [R, T + C], [R - C, T], [-R + C, T], [-R, T + C], [-R, B - C], [-R + C, B], [R - C, B], [R, B - C], [R, M + 4], [2, M + 4]]],
  E: [[[R + 4, T], [-R, T], [-R, B], [R + 4, B]], [[-R, M], [R - 2, M]]],
  R: [[[-R, B + 8], ...BOWL], [[0, M + 5], [R + 2, B + 8]]],
  Y: [[[-R - 3, T - 8], [0, M + 4], [R + 3, T - 8]], [[0, M], [0, B + 8]]],
  P: [[[-R, B + 8], ...BOWL]],
  A: [[[-R - 4, B + 8], [0, T], [R + 4, B + 8]], [[-R + 4, B - 16], [R - 4, B - 16]]],
  K: [[[-R, T - 8], [-R, B + 8]], [[R + 2, T - 8], [-R + 4, M + 3]], [[-R + 12, M - 4], [R + 4, B + 8]]],
};

const WORDS = "MONTGOMERY PARK";
const widths = [...WORDS].map((letter) => (letter === "M" ? 1.25 : letter === " " ? 0.8 : 1));
const STEP = SIGN.long / widths.reduce((sum, wide) => sum + wide, 0);
let reached = 0;
const letters = [...WORDS].flatMap((letter, i) => {
  const along = (reached + widths[i] / 2) * STEP;
  reached += widths[i];
  return letter === " " ? [] : [{ letter, along }];
});

type Piece = { name: string; corners: Corners; show: Show };

/** Every letter on the screen, and its light. `lit` is how many seconds the sign has been on, if it is. */
export function placeLetters(view: View, solid: number, lit?: number): Piece[] {
  const piece = (name: string, along: number, reach: number, solid: number): Piece => {
    const { left, top, width, height } = LETTER_CELL;
    const corner = (right: number, down: number): Spot => {
      const at = view.place(...signAt(along + (right / 10) * reach, SIGN.low + SIGN.tall - down / 10));
      return [at.x, at.y];
    };
    const [x, y] = signAt(along, 0);
    return {
      name,
      corners: [corner(left, top), corner(left + width, top), corner(left + width, top + height), corner(left, top + height)],
      show: { depth: view.standingAt(x, y, 0, 5), solid },
    };
  };
  // They come on one after another, each with a stutter.
  const light = (i: number) => {
    const since = (lit ?? -1) - i * 0.14;
    return since < 0 || (since > 0.1 && since < 0.22) ? 0 : 1;
  };
  const glow = lit === undefined ? 0 : Math.min(1, lit / 2);
  return [
    ...(glow ? [piece("glow", SIGN.long / 2, 8.2, solid * glow)] : []),
    ...letters.map(({ letter, along }, i) => piece(light(i) ? `${letter} lit` : letter, along, 1, solid)),
  ];
}

export function drawLetter(pen: Pen, name: string) {
  if (name === "glow") {
    // A red haze, stretched along the whole sign.
    const { left, top, width, height } = LETTER_CELL;
    pen.translate(left + width / 2, top + height / 2);
    pen.scale(width / 2, height / 2);
    const soft = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    soft.addColorStop(0, "rgb(255 40 40 / 0.5)");
    soft.addColorStop(0.55, "rgb(255 40 40 / 0.28)");
    soft.addColorStop(1, "rgb(255 40 40 / 0)");
    pen.fillStyle = soft;
    pen.fillRect(-1, -1, 2, 2);
    return;
  }
  const strokes = LETTERS[name[0]];
  const trace = (color: string, wide: number) => {
    pen.strokeStyle = color;
    pen.lineWidth = wide;
    pen.beginPath();
    for (const stroke of strokes) stroke.forEach((at, i) => pen[i ? "lineTo" : "moveTo"](...at));
    pen.stroke();
  };
  pen.lineJoin = "miter";
  pen.miterLimit = 3;
  if (!name.endsWith("lit")) {
    trace(INK, 20);
    trace("#fffdf8", 13);
    return;
  }
  pen.shadowColor = "#ff2020";
  pen.shadowBlur = 30;
  trace("#8f0d1b", 20);
  pen.shadowBlur = 0;
  trace("#ff2f2a", 15);
  trace("#ffc2b0", 4.5);
}
