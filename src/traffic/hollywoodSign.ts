// The faces of the Hollywood Theatre's signs: painted by day, and neon from sunset to
// sunrise, with bulbs that chase each other around the edge. The boards behind them, and
// where they are, are in models/hollywoodTheatre.ts.
import type { Cell } from "../map/PictureSheet";
import type { View } from "../map/View";
import { FACES, SIGN, UNDER } from "../map/sketch/models/hollywoodTheatre";
import { type Pen, type Spot, both, poster } from "../people/draw/pen";
import { type Piece, bulbs, cell, drawGlow, long, neonText, panel, path, placeFace, placeGlows, tubes } from "./neon";

type Kind = "hollywoodBlade" | "hollywoodBoard";
const { blade, board } = SIGN;
const STEPS = 3; // Every third bulb is bright, and then the next ones.
const BLADE_WIDE = long(FACES.blade);
const BOARD_WIDE = long(FACES.board);
export const HOLLYWOOD_CELLS: Record<Kind, Cell> = {
  hollywoodBlade: cell(BLADE_WIDE, blade, 1.9, STEPS + 1),
  hollywoodBoard: cell(BOARD_WIDE, board, 2.2, STEPS + 3),
};

const BURGUNDY = "#8a1f30";
const BLADE_TALL = (blade.top - blade.low) * 10;
/** The right half of the blade, top to bottom, with its shoulders and hips. */
const EDGE: Spot[] = [[0, 1], [9, 3], [15, 9], [15, 19], [20, 22], [20, 39], [15.5, 43], [15.5, 101], [21, 105], [21, 133], [16.5, 137], [16.5, 145], [9, 152], [0, BLADE_TALL - 1]];
const shrunk = (by: number) => both(EDGE.map(([x, y]): Spot => [Math.max(0, x - by), y < 50 ? Math.min(y + by, 50) : Math.max(y - by, 50)]));

function drawBlade(pen: Pen, name: string) {
  const lit = name !== "day";
  pen.translate(BLADE_WIDE / 2, 0);
  panel(pen, lit ? "#c98a3c" : "#e9dfcb", both(EDGE));
  panel(pen, lit ? "#6b1120" : BURGUNDY, shrunk(4.2), 1);
  bulbs(pen, [...shrunk(2.1), shrunk(2.1)[0]], 4.6, 1.15, lit ? Number(name) : undefined);
  const step = (BLADE_TALL - 22) / 9;
  [..."HOLLYWOOD"].forEach((letter, i) => neonText(pen, letter, [0, 11 + step * (i + 0.9)], [letter === "W" ? 24 : 18.5, step * 0.8], '900 20px Georgia, "Noto Serif", serif', lit, { paint: "#fbf3e4", core: "#ffffff", glow: "#a9ccff" }));
}

/** What's on. The first was filmed from a book about Portland. */
const SHOWING = ["LATHE OF HEAVEN 7:00", "2001 IN 70MM 9:30"];

function drawBoard(pen: Pen, name: string) {
  const lit = name !== "day";
  const [W, H] = [BOARD_WIDE, (board.top - board.low) * 10];
  // A wavy top, after the drawing of the first marquee from 1926.
  const top: Spot[] = [[0, 12], [10, 11], [18, 7], [28, 7], [34, 2], [W / 2, 0], [W - 34, 2], [W - 28, 7], [W - 18, 7], [W - 10, 11], [W, 12]];
  panel(pen, lit ? "#1c2a4c" : "#3d5584", [...top, [W, H], [0, H]], 2.5);
  tubes(pen, "#ff5a4a", "#ff3a2a", 1.5, lit, () => path(pen, top.map(([x, y]): Spot => [x + (W / 2 - x) * 0.04, y + 3])));
  tubes(pen, "#5f9dff", "#3f7dff", 1.3, lit, () => path(pen, top.slice(2, -2).map(([x, y]): Spot => [x + (W / 2 - x) * 0.1, y + 6])));
  if (lit) {
    pen.shadowColor = "#ffe9b0";
    pen.shadowBlur = 14;
  }
  pen.fillStyle = lit ? "#fff3cf" : "#fbf8ef";
  pen.fillRect(6, 16, W - 12, H - 23);
  pen.shadowBlur = 0;
  pen.save();
  pen.translate(W / 2, 0);
  poster(pen, SHOWING, 17, W - 17, H - 25, BURGUNDY);
  pen.restore();
  bulbs(pen, [[3, 15], [3, H - 3.5], [W - 3, H - 3.5], [W - 3, 15]], 4.6, 1.2, lit ? Number(name) : undefined);
}

export function drawHollywoodPart(pen: Pen, kind: Kind, name: string) {
  pen.lineCap = pen.lineJoin = "round";
  if (name === "pool") drawGlow(pen, HOLLYWOOD_CELLS[kind], ["255 215 140", "255 170 110"]);
  else if (name === "haze") drawGlow(pen, HOLLYWOOD_CELLS[kind], ["255 150 90", "200 70 110"]);
  else if (kind === "hollywoodBlade") drawBlade(pen, name);
  else drawBoard(pen, name);
}

/** Every face of both signs, back to front. */
export function placeHollywood(view: View, solid: number, now: number, lit: boolean): Piece<Kind>[] {
  const when = lit ? `${Math.floor(now / 0.3) % STEPS}` : "day";
  return [
    ...(lit ? placeGlows<Kind>(view, solid, "hollywoodBoard", UNDER, 16) : []),
    placeFace(view, solid, "hollywoodBlade", when, FACES.blade, blade),
    placeFace(view, solid, "hollywoodBoard", when, FACES.board, board),
  ];
}
