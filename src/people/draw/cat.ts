// A small cat, in whatever coat it was born with.
import type { PetMode } from "../Pet";
import { INK, type Pen, dot, line, outline, shape } from "./pen";

const BLACK = "#22222a";
const EAR_IN = "#4b4348";
const SHEEN = "#5e5b68"; // Faint lines on black fur.

function poly(pen: Pen, ...pts: [number, number][]) {
  pen.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) pen.lineTo(pts[i][0], pts[i][1]);
  pen.closePath();
}

export type Coat = {
  /** Bib, socks and whiskers. An all-black cat has only faint whiskers. */
  white?: string;
  whiskers: string;
  eyes: string;
};

/** Draws a tiny cat (origin at the paws, facing right). */
export const drawCat = (coat: Coat) => (pen: Pen, mode: PetMode, frame: number) => {
  const { white, whiskers } = coat;
  pen.lineCap = "round";
  pen.lineJoin = "round";

  if (mode === "nap") {
    const breath = frame % 2 === 0 ? 0 : 1.2;
    // Curled-up sleek black body with just a small white chest bib peeking under the chin.
    shape(pen, BLACK, () => pen.ellipse(-2, -13 + breath * 0.5, 22, 13 - breath * 0.4, 0, 0, Math.PI * 2), 3.6);
    if (white) shape(pen, white, () => pen.ellipse(11, -11 + breath * 0.5, 4.5, 3, 0.2, 0, Math.PI * 2), 0);
    // Solid black tail wrapped snugly around the front (no white tip).
    line(pen, INK, 8.5, [-20, -10], [-14, -2], [4, -1]);
    line(pen, BLACK, 5, [-20, -10], [-14, -2], [4, -1]);
    // All-black head resting on paws.
    shape(pen, BLACK, () => pen.arc(14, -18 + breath, 11, 0, Math.PI * 2), 3.4);
    // Pointy ears.
    shape(pen, BLACK, () => poly(pen, [6, -26 + breath], [5, -37 + breath], [14, -28 + breath]), 3);
    shape(pen, BLACK, () => poly(pen, [15, -28 + breath], [22, -37 + breath], [23, -25 + breath]), 3);
    // Sleepy closed eye + whiskers.
    line(pen, SHEEN, 2, [14, -19 + breath], [19, -18 + breath]);
    line(pen, whiskers, 1.4, [21, -15 + breath], [29, -16 + breath]);
    line(pen, whiskers, 1.4, [21, -13 + breath], [28, -11 + breath]);
    return;
  }

  if (mode === "sit") {
    const wag = [0, 5, 2, -4][frame % 4];
    // Solid black curled upright tail (no white tip).
    line(pen, INK, 8.5, [-11, -8], [-23, -18], [-24 + wag, -34]);
    line(pen, BLACK, 5, [-11, -8], [-23, -18], [-24 + wag, -34]);
    // Seated black body + neat white ascot bib on upper chest (black belly).
    shape(pen, BLACK, () => pen.ellipse(-2, -18, 13, 17, -0.1, 0, Math.PI * 2), 3.6);
    if (white) shape(pen, white, () => poly(pen, [2, -29], [10, -29], [7, -18]), 0);
    // Two little front paws tucked together.
    shape(pen, white ?? BLACK, () => pen.ellipse(5, -3, 5.5, 3.6, 0, 0, Math.PI * 2), 2.8);
    shape(pen, white ?? BLACK, () => pen.ellipse(11, -3, 5, 3.4, 0, 0, Math.PI * 2), 2.8);
    drawHead(pen, 7, -38, coat);
    return;
  }

  if (mode === "crouch") {
    // Chest down, rump up and wiggling.
    const wiggle = [-2.5, 0, 2.5, 0][frame % 4];
    line(pen, INK, 8.5, [-17 + wiggle, -21], [-28 + wiggle, -28], [-30 - wiggle * 2, -42]);
    line(pen, BLACK, 5, [-17 + wiggle, -21], [-28 + wiggle, -28], [-30 - wiggle * 2, -42]);
    leg(pen, white, -10 + wiggle, -12, -13, -2);
    shape(pen, BLACK, () => outline(pen, [[-22 + wiggle, -16], [-13 + wiggle, -29], [2, -19], [15, -14], [16, -4], [0, -4], [-15 + wiggle, -6], [-22 + wiggle, -16]]), 3.6);
    line(pen, SHEEN, 1.6, [-13 + wiggle, -20], [-6 + wiggle, -15], [-8 + wiggle, -7]);
    leg(pen, white, 9, -5, 21, -2);
    drawHead(pen, 17, -18, coat);
    return;
  }

  if (mode === "pounce") {
    // Up, stretched out, reaching, and down front paws first.
    const tilt = [-0.45, -0.15, 0.2, 0.45][frame % 4];
    const reach = [4, 9, 8, 3][frame % 4];
    pen.save();
    pen.translate(0, -22);
    pen.rotate(tilt);
    line(pen, INK, 8.5, [-18, -1], [-28, -5], [-36, -2]);
    line(pen, BLACK, 5, [-18, -1], [-28, -5], [-36, -2]);
    leg(pen, white, -12, 3, -18 - reach, 11);
    leg(pen, white, 11, 3, 17 + reach, 9);
    shape(pen, BLACK, () => pen.ellipse(-1, 0, 20, 9.5, 0, 0, Math.PI * 2), 3.6);
    if (white) shape(pen, white, () => pen.ellipse(13, 2, 4.5, 4.2, 0.25, 0, Math.PI * 2), 0);
    leg(pen, white, -13, 4, -14 - reach, 15);
    leg(pen, white, 9, 4, 14 + reach, 13);
    drawHead(pen, 17, -8, coat);
    pen.restore();
    return;
  }

  // Trotting walk cycle (4 frames).
  const swing = [5, 0, -5, 0][frame % 4];
  const wag = [4, 0, -4, 0][frame % 4];
  const bob = frame % 2 === 0 ? 0 : -1.5;

  // Solid black swishing tail (no white tip).
  line(pen, INK, 8.5, [-17, -21 + bob], [-28, -32 + bob], [-25 + wag, -46 + bob]);
  line(pen, BLACK, 5, [-17, -21 + bob], [-28, -32 + bob], [-25 + wag, -46 + bob]);

  // Far-side legs (black leg + little white sock).
  leg(pen, white, -11 - swing, -14 + bob, -13 - swing * 1.1, -2);
  leg(pen, white, 10 + swing, -14 + bob, 12 + swing * 1.1, -2);

  // Sleek black body + small white chest bib right under the neck (black belly).
  shape(pen, BLACK, () => pen.ellipse(-1, -20 + bob, 18, 11, 0, 0, Math.PI * 2), 3.6);
  if (white) shape(pen, white, () => pen.ellipse(13, -19 + bob, 4.5, 4.2, 0.25, 0, Math.PI * 2), 0);

  // Near-side legs.
  leg(pen, white, -10 + swing, -14 + bob, -11 + swing * 1.1, -1);
  leg(pen, white, 9 - swing, -14 + bob, 11 - swing * 1.1, -1);

  drawHead(pen, 16, -32 + bob, coat);
};

function leg(pen: Pen, white: string | undefined, x0: number, y0: number, x1: number, y1: number) {
  line(pen, INK, 7.5, [x0, y0], [x1, y1]);
  line(pen, BLACK, 4.2, [x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2]);
  line(pen, white ?? BLACK, 4.2, [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1]);
}

function drawHead(pen: Pen, x: number, y: number, { whiskers, eyes }: Coat) {
  // Pointy black ears with subtle dark insides.
  shape(pen, BLACK, () => poly(pen, [x - 10, y - 4], [x - 12, y - 19], [x - 1, y - 10]), 3.2);
  shape(pen, EAR_IN, () => poly(pen, [x - 9, y - 7], [x - 10, y - 15], [x - 4, y - 10]), 0);
  shape(pen, BLACK, () => poly(pen, [x + 1, y - 10], [x + 9, y - 19], [x + 11, y - 4]), 3.2);
  shape(pen, EAR_IN, () => poly(pen, [x + 3, y - 10], [x + 8, y - 15], [x + 9, y - 7]), 0);

  // All-black head, wide eyes and whiskers.
  shape(pen, BLACK, () => pen.arc(x, y, 12, 0, Math.PI * 2), 3.4);
  dot(pen, eyes, x - 2.2, y - 1.5, 3.2, 3.2);
  dot(pen, INK, x - 1.7, y - 1.5, 1.5, 2.2);
  dot(pen, eyes, x + 6.5, y - 1.5, 3.2, 3.2);
  dot(pen, INK, x + 7, y - 1.5, 1.5, 2.2);
  // Long whiskers sweeping out from the cheeks.
  line(pen, whiskers, 1.5, [x + 8, y + 3], [x + 19, y + 1.5]);
  line(pen, whiskers, 1.5, [x + 8, y + 5], [x + 18, y + 6.5]);
  line(pen, whiskers, 1.5, [x - 6, y + 3.5], [x - 16, y + 2.5]);
  line(pen, whiskers, 1.5, [x - 6, y + 5.5], [x - 15, y + 7]);
}
