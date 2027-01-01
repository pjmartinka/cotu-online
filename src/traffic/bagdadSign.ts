// The faces of the Bagdad Theater's signs: painted by day, and neon from sunset to
// sunrise. The boards behind them, and where they are, are in models/bagdadTheater.ts.
import type { Cell } from "../map/PictureSheet";
import type { View } from "../map/View";
import type { Face } from "../map/sketch/models/landmark";
import { FACES, SIGN, UNDER } from "../map/sketch/models/bagdadTheater";
import { type Pen, type Spot, poster } from "../people/draw/pen";
import { type Height, type Piece, cell, drawGlow, long, neonText, panel, path, placeFace, placeGlows, tubes } from "./neon";

type Kind = "bagdadRed" | "bagdadGray" | "bagdadOnion" | "bagdadBoard";
const { blade, onion, board } = SIGN;
const STARS = 5; // The bright one hops along.
const [RED_WIDE, GRAY_WIDE, ONION_WIDE, BOARD_WIDE] = [long(FACES.red), long(FACES.gray), long(FACES.onion), long(FACES.board)];
export const BAGDAD_CELLS: Record<Kind, Cell> = {
  bagdadRed: cell(RED_WIDE, blade, 1.9, 2),
  bagdadGray: cell(GRAY_WIDE, blade, 1.9, 2),
  bagdadOnion: cell(ONION_WIDE, onion, 2, 2),
  bagdadBoard: cell(BOARD_WIDE, board, 2.4, STARS + 3),
};

const [RED, GREEN, YELLOW, PINK] = ["#ff4630", "#3df09a", "#ffd75e", "#ff3d5c"];
const TALL = (blade.top - blade.low) * 10;
const LETTERS = '700 20px "Macondo Swash Caps", Georgia, serif';

/** Narrower at the foot, and straight along the edge where the two sides meet. */
function drawRed(pen: Pen, lit: boolean) {
  const left = (down: number) => RED_WIDE * 0.34 * (down / TALL);
  panel(pen, lit ? "#7a1d18" : "#b6463a", [[0, 0], [RED_WIDE, 0], [RED_WIDE, TALL], [left(TALL), TALL]], 2.5);
  const step = (TALL - 8) / 6;
  [..."BAGDAD"].forEach((letter, i) => {
    const middle = (left(step * (i + 0.5)) + RED_WIDE) / 2;
    neonText(pen, letter, [middle, 4 + step * (i + 0.86)], [(RED_WIDE - middle) * 1.5, step * 0.74], LETTERS, lit, { paint: "#fbe9d2", core: "#ffd2b8", glow: RED });
  });
}

/** An onion dome with this much room, by its middle and its foot. */
function dome(pen: Pen, x: number, foot: number, wide: number, tall: number) {
  const r = wide / 2;
  pen.moveTo(x - r * 0.45, foot);
  pen.bezierCurveTo(x - r * 1.5, foot - tall * 0.3, x - r * 0.9, foot - tall * 0.62, x - r * 0.25, foot - tall * 0.74);
  pen.quadraticCurveTo(x - r * 0.05, foot - tall * 0.82, x, foot - tall);
  pen.quadraticCurveTo(x + r * 0.05, foot - tall * 0.82, x + r * 0.25, foot - tall * 0.74);
  pen.bezierCurveTo(x + r * 0.9, foot - tall * 0.62, x + r * 1.5, foot - tall * 0.3, x + r * 0.45, foot);
  pen.closePath();
}

function drawGray(pen: Pen, lit: boolean) {
  const W = GRAY_WIDE;
  panel(pen, lit ? "#39424f" : "#93a3b2", [[0, 0], [W - 4, 0], [W, 4], [W, TALL], [0, TALL]], 2.5);
  const moon = () => {
    pen.moveTo(W * 0.42, 14);
    pen.bezierCurveTo(W * 0.95, 14, W * 0.95, 38, W * 0.34, 37);
    pen.bezierCurveTo(W * 0.68, 31, W * 0.68, 20, W * 0.42, 14);
  };
  const minaret = () => {
    dome(pen, W / 2, 86, W * 0.56, 30);
    for (const way of [-1, 1]) path(pen, [[W / 2 + way * 2.6, 87], [W / 2 + way * 2.6, TALL - 5]]);
  };
  pen.beginPath();
  moon();
  pen.fillStyle = lit ? "#8a6420" : "#e2b64c";
  pen.fill();
  pen.beginPath();
  dome(pen, W / 2, 86, W * 0.56, 30);
  pen.rect(W / 2 - 2.6, 86, 5.2, TALL - 91);
  pen.fillStyle = "#232b3a";
  pen.fill();
  tubes(pen, YELLOW, YELLOW, 1.7, lit, moon);
  tubes(pen, GREEN, GREEN, 1.6, lit, minaret);
}

function drawOnion(pen: Pen, lit: boolean) {
  const [W, H] = [ONION_WIDE, (onion.top - onion.low) * 10];
  const [x, foot] = [W / 2, H - 5];
  const shell = () => dome(pen, x, foot, W * 0.84, H - 7);
  pen.fillStyle = "#2f6a58";
  pen.fillRect(x - 9, foot - 1, 18, 6);
  pen.save();
  pen.beginPath();
  shell();
  pen.fillStyle = lit ? "#4a2018" : "#c9683c";
  pen.fill();
  pen.clip();
  // Wavy stripes.
  for (const [i, color] of ["#8fb6cf", "#d9774a", "#232b3a", "#d9774a", "#8fb6cf"].entries()) {
    const at = x - 14 + i * 7;
    const wave = () => {
      pen.moveTo(at, 4);
      pen.bezierCurveTo(at - 8, 20, at + 9, 30, at, H);
    };
    pen.beginPath();
    wave();
    pen.strokeStyle = color;
    pen.lineWidth = 4.2;
    pen.stroke();
    if (lit && i % 2) tubes(pen, "#ffb07a", RED, 1.2, true, wave);
  }
  pen.restore();
  if (!lit) {
    pen.beginPath();
    shell();
    pen.strokeStyle = "#2b2a35";
    pen.lineWidth = 2.5;
    pen.stroke();
  }
  tubes(pen, GREEN, GREEN, 1.8, lit, () => {
    shell();
    path(pen, [[x - 9, foot + 4.5], [x + 9, foot + 4.5]]);
  });
}

/** What's on. */
const SHOWING = ["DRUGSTORE COWBOY 7", "PRIVATE IDAHO 9:30"];

function drawBoard(pen: Pen, name: string) {
  const lit = name !== "day";
  const [W, H] = [BOARD_WIDE, (board.top - board.low) * 10];
  panel(pen, lit ? "#1d4a3e" : "#5b9a86", [[0, 6], [W * 0.24, 4], [W * 0.3, 0], [W * 0.7, 0], [W * 0.76, 4], [W, 6], [W, 19], [0, 19]]);
  neonText(pen, "BAGDAD", [W / 2, 17], [W - 9, 13.5], '900 20px "Arial Narrow", Arial, sans-serif', lit, { paint: "#f6f3e6", core: "#f1fff6", glow: "#a8ffdc" });
  // The strip of stars.
  panel(pen, lit ? "#5a161c" : "#a5443f", [[0, 19], [W, 19], [W, 25], [0, 25]], 1.5);
  for (let i = 0; i < STARS; i++) {
    const bright = lit && i === Number(name);
    const at = (W / STARS) * (i + 0.5);
    tubes(pen, bright ? "#ffffff" : "#ffb52e", "#ffb52e", bright ? 1.3 : 0.9, lit, () => {
      const r = bright ? 3.2 : 2.3;
      path(pen, Array.from({ length: 11 }, (_, k): Spot => [at + Math.sin((k / 5) * Math.PI) * (k % 2 ? r * 0.45 : r), 22 - Math.cos((k / 5) * Math.PI) * (k % 2 ? r * 0.45 : r)]));
    });
  }
  panel(pen, lit ? "#5a161c" : "#c2483f", [[0, 25], [W, 25], [W, H], [0, H]]);
  pen.shadowColor = "#ffe9b0";
  pen.shadowBlur = lit ? 12 : 0;
  pen.fillStyle = lit ? "#fff0c4" : "#fbf8ef";
  pen.fillRect(4, 29, W - 8, H - 33);
  pen.shadowBlur = 0;
  pen.save();
  pen.translate(W / 2, 0);
  poster(pen, SHOWING, 29.5, W - 11, H - 34, "#3a2024");
  pen.restore();
  // The red scallops around it.
  const scallops = () => {
    const around: [Spot, Spot, number][] = [[[3, 28], [W - 3, 28], 12], [[W - 3, 28], [W - 3, H - 3], 4], [[W - 3, H - 3], [3, H - 3], 12], [[3, H - 3], [3, 28], 4]];
    pen.moveTo(3, 28);
    for (const [[x0, y0], [x1, y1], count] of around) {
      const [dx, dy] = [(x1 - x0) / count, (y1 - y0) / count];
      for (let i = 0; i < count; i++) pen.quadraticCurveTo(x0 + dx * (i + 0.5) + dy * 0.45, y0 + dy * (i + 0.5) - dx * 0.45, x0 + dx * (i + 1), y0 + dy * (i + 1));
    }
  };
  tubes(pen, PINK, PINK, 1.6, lit, scallops);
}

export function drawBagdadPart(pen: Pen, kind: Kind, name: string) {
  pen.lineCap = pen.lineJoin = "round";
  const lit = name !== "day";
  if (name === "pool") drawGlow(pen, BAGDAD_CELLS[kind], ["255 205 130", "255 110 90"]);
  else if (name === "haze") drawGlow(pen, BAGDAD_CELLS[kind], ["255 80 60", "230 60 90"]);
  else if (kind === "bagdadRed") drawRed(pen, lit);
  else if (kind === "bagdadGray") drawGray(pen, lit);
  else if (kind === "bagdadOnion") drawOnion(pen, lit);
  else drawBoard(pen, name);
}

/** Every face of the signs, back to front. */
export function placeBagdad(view: View, solid: number, now: number, lit: boolean): Piece<Kind>[] {
  const piece = (kind: Kind, name: string, face: Face, height: Height) => placeFace(view, solid, kind, name, face, height);
  const when = lit ? "lit" : "day";
  return [
    ...(lit ? placeGlows<Kind>(view, solid, "bagdadBoard", UNDER, 26) : []),
    piece("bagdadOnion", when, FACES.onion, onion),
    piece("bagdadGray", when, FACES.gray, blade),
    piece("bagdadRed", when, FACES.red, blade),
    piece("bagdadBoard", lit ? `${Math.floor(now / 0.5) % STARS}` : "day", FACES.board, board),
  ];
}
