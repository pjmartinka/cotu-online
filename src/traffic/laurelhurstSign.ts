// The faces of the Laurelhurst Theater's sign: painted by day, and neon from sunset
// to sunrise. The colors are the real ones. The boards behind them, and where they
// are, are in models/laurelhurstTheater.ts.
import type { Cell } from "../map/PictureSheet";
import type { Corners, Show } from "../map/Quads";
import type { View } from "../map/View";
import { FACES, type Face, SIGN, UNDER } from "../map/sketch/models/laurelhurstTheater";
import { INK, type Pen, type Spot, line, poster } from "../people/draw/pen";

type Kind = "theaterFan" | "theaterBlade" | "theaterBoard";
const { fan, boards, blade } = SIGN;
// Ten units to a meter, from the top left corner of each face, with room around it for the glow.
const ROOM = 16;
const long = ({ from, to }: Face) => Math.hypot(to[0] - from[0], to[1] - from[1]) * 10;
const cell = (wide: number, { low, top }: { low: number; top: number }, detail: number, count: number): Cell => ({ left: -ROOM, top: -ROOM, width: wide + ROOM * 2, height: (top - low) * 10 + ROOM * 2, detail, count });

const FAN_STEPS = 5;
const BLADE_WIDE = long(FACES.blade);
const BOARD_WIDE = long(FACES.eastBoard);
export const THEATER_CELLS: Record<Kind, Cell> = {
  theaterFan: cell(fan.half * 20, fan, 1.8, FAN_STEPS + 4),
  theaterBlade: cell(BLADE_WIDE, blade, 2, 2),
  theaterBoard: cell(BOARD_WIDE, boards, 2.6, 4),
};

const [RED, PINK, GREEN, YELLOW, WHITE] = ["#ff4a1c", "#ff3d86", "#2fe67c", "#ffb52e", "#f4f2ff"];

/** Glass tubes along these lines, either glowing or just there. */
function tubes(pen: Pen, color: string | CanvasGradient, glow: string, wide: number, lit: boolean, draw: () => void) {
  const trace = (style: string | CanvasGradient, width: number) => {
    pen.strokeStyle = style;
    pen.lineWidth = width;
    pen.beginPath();
    draw();
    pen.stroke();
  };
  if (!lit) return trace("rgb(255 246 222 / 0.75)", wide * 0.6);
  pen.shadowColor = glow;
  pen.shadowBlur = 14;
  trace(color, wide);
  pen.shadowBlur = 0;
  trace("rgb(255 255 255 / 0.5)", wide * 0.3);
}

const path = (pen: Pen, spots: Spot[]) => spots.forEach((at, i) => pen[i ? "lineTo" : "moveTo"](...at));

function panel(pen: Pen, color: string, spots: Spot[], edge = 2) {
  pen.beginPath();
  path(pen, spots);
  pen.closePath();
  pen.fillStyle = color;
  pen.fill();
  pen.strokeStyle = INK;
  pen.lineWidth = edge;
  pen.stroke();
}

const MIDDLE = fan.half * 10;
const TALL = (fan.top - fan.low) * 10;
/** The tips of the rays on the right half, from the blade outward and down. */
const TIPS: Spot[] = [[8, 7], [15.5, 6], [23, 6], [31, 7], [36, 15], [36, 25], [36, 35], [36, 45], [36, 55], [36, 64]];

/** How many steps of the fan are open. Every so often it folds up and opens again. */
const fanStep = (now: number) => Math.min(FAN_STEPS, Math.floor((now % 24) / 0.16));

function drawFan(pen: Pen, name: string) {
  const lit = name !== "day";
  const open = lit ? Number(name) * 2 : 0;
  pen.translate(MIDDLE, 0);
  for (const side of [-1, 1]) {
    pen.save();
    pen.scale(side, 1);
    // A shoulder in two steps, each with stripes that turn the corner.
    panel(pen, lit ? "#2c2433" : "#6a6570", [[38, TALL], [38, 33], [57, 33], [57, 63], [63, 63], [63, TALL]]);
    for (const [color, down] of [[GREEN, 0], [GREEN, 3], [YELLOW, 6]] as [string, number][]) {
      tubes(pen, color, color, 1.5, lit, () => {
        path(pen, [[40, 36 + down], [55.5, 36 + down]]);
        path(pen, [[40, 66 + down], [61 - down, 66 + down], [61 - down, TALL - 2]]);
      });
    }
    pen.restore();
  }
  panel(pen, lit ? "#4a2436" : "#eba53c", [[-38.5, 2], [38.5, 2], [38.5, TALL], [-38.5, TALL]]);
  // Folds in the metal.
  if (!lit) for (let x = -33; x < 38; x += 5.5) line(pen, "#cf8428", 1, [x, 4], [x, TALL - 1]);
  const light = pen.createRadialGradient(0, TALL, 8, 0, TALL, 78);
  light.addColorStop(0, WHITE);
  light.addColorStop(0.35, "#b9c4ff");
  light.addColorStop(0.62, "#5f8dff");
  light.addColorStop(0.85, GREEN);
  if (lit) {
    const wash = pen.createRadialGradient(0, TALL, 5, 0, TALL, 80);
    wash.addColorStop(0, "rgb(255 120 90 / 0.75)");
    wash.addColorStop(0.45, "rgb(120 90 220 / 0.55)");
    wash.addColorStop(1, "rgb(40 120 90 / 0.3)");
    pen.fillStyle = wash;
    pen.fillRect(-37.5, 3, 75, TALL - 3);
  }
  for (const side of [-1, 1]) {
    pen.save();
    pen.scale(side, 1);
    TIPS.forEach(([x, y], i) => {
      const reach = Math.hypot(x, TALL - y);
      // Each ends in a loop that leans over to the next one in.
      const [px, py] = i ? TIPS[i - 1] : [2, 14];
      const [mx, my] = [(x + px) / 2, (y + py) / 2];
      const out = i > 4 ? [4, 0] : i === 4 ? [3, -4] : [0, -5];
      const ray = () => {
        path(pen, [[(x / reach) * 11, TALL - ((TALL - y) / reach) * 11], [x, y]]);
        pen.quadraticCurveTo(x + out[0], y + out[1], mx + out[0] * 0.6, my + out[1] * 0.6);
      };
      tubes(pen, light, "#4f9dff", 1.5, lit && i < open, ray);
    });
    // A curly pink L on each shoulder. Both read the right way around.
    pen.translate(47.5, 53);
    pen.scale(side, 1);
    tubes(pen, PINK, PINK, 2.2, lit, () => {
      pen.moveTo(4, -5);
      pen.bezierCurveTo(7, -10, 0, -11, -0.5, -5);
      pen.bezierCurveTo(-1, 0, 0, 5, -5, 6);
      pen.bezierCurveTo(-8, 5, -4, 2, 0, 5);
      pen.bezierCurveTo(4, 8, 7, 5, 5, 3);
    });
    pen.restore();
  }
}

const WORD = [..."LAURELHURST"];
const BLADE_TALL = (blade.top - blade.low) * 10;

/** The east side of the blade, with its front edge on the left. The map never turns, so nobody sees the west side. */
function drawBlade(pen: Pen, name: string) {
  const lit = name === "lit";
  /** From the front edge back. It leans in toward the foot. */
  const at = (back: number, down: number): Spot => {
    const x = BLADE_WIDE * (1 - blade.foot) * (down / BLADE_TALL);
    return [x + (BLADE_WIDE - x) * back, down];
  };
  panel(pen, lit ? "#2a1020" : "#8e2243", [at(0, 3), at(0.1, 0), at(1, 0), at(1, BLADE_TALL), at(0.1, BLADE_TALL), at(0, BLADE_TALL - 3)], 2.5);
  for (const back of [0.07, 0.15]) tubes(pen, GREEN, GREEN, 1.3, lit, () => path(pen, [at(0.9, back * 28), at(back + 0.08, back * 28), at(back, back * 28 + 3), at(back, BLADE_TALL - 4), at(back + 0.15, BLADE_TALL - back * 20)]));
  const step = (BLADE_TALL - 12) / WORD.length;
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  pen.lineJoin = "round";
  WORD.forEach((letter, i) => {
    const down = 8 + step * i;
    const [[x0], [x1]] = [at(0.25, down + step / 2), at(0.95, down + step / 2)];
    pen.save();
    pen.translate((x0 + x1) / 2, down + step * 0.88);
    pen.font = '900 16px Arial, "Roboto Condensed", sans-serif';
    pen.scale(((x1 - x0) * 0.92) / pen.measureText(letter).width, 1);
    if (lit) {
      pen.shadowColor = RED;
      pen.shadowBlur = 12;
      pen.strokeStyle = RED;
      pen.lineWidth = 2;
      pen.strokeText(letter, 0, 0);
      pen.shadowBlur = 0;
      pen.fillStyle = "#ffb38a";
    } else pen.fillStyle = "#fbf3e4";
    pen.fillText(letter, 0, 0);
    pen.restore();
  });
}

const SHOWING = { east: ["RAIN 7 00", "MORE RAIN 9 15", "PIZZA BEER WINE"], west: ["LATE SHOW", "SUN BREAK", "1 NIGHT ONLY"] };

function drawBoard(pen: Pen, name: string) {
  const [side, when] = name.split(" ");
  const lit = when === "lit";
  const tall = (boards.top - boards.low) * 10;
  const right = BOARD_WIDE;
  panel(pen, lit ? "#4a1228" : "#a3274d", [[0, 0], [right, 0], [right, tall], [0, tall]], 2.5);
  if (lit) {
    pen.shadowColor = "#ffe9b0";
    pen.shadowBlur = 16;
  }
  pen.fillStyle = lit ? "#fff3cf" : "#fbf8ef";
  pen.fillRect(5, 6, right - 10, tall - 9);
  pen.shadowBlur = 0;
  pen.save();
  pen.translate(right / 2, 0);
  poster(pen, SHOWING[side as keyof typeof SHOWING], 7, right - 15, tall - 11, "#8a2136");
  pen.restore();
  // Little waves along the top and down both ends.
  const wave = (from: Spot, to: Spot, waves: number) => () => {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const reach = Math.hypot(dx, dy);
    path(pen, Array.from({ length: waves * 6 + 1 }, (_, i): Spot => {
      const off = Math.sin((i / 6) * Math.PI * 2) * 0.9;
      const t = i / (waves * 6);
      return [from[0] + dx * t - (dy / reach) * off, from[1] + dy * t + (dx / reach) * off];
    }));
  };
  tubes(pen, RED, RED, 1.5, lit, wave([3, 3], [right - 3, 3], 14));
  for (const x of [2.4, right - 2.4]) tubes(pen, GREEN, GREEN, 1.4, lit, wave([x, 6], [x, tall - 2], 5));
}

/** The haze around the sign, or its light on the sidewalk, in the same size of picture as the fan. */
function drawGlow(pen: Pen, [inner, outer]: [string, string]) {
  const { left, top, width, height } = THEATER_CELLS.theaterFan;
  pen.translate(left + width / 2, top + height / 2);
  pen.scale(width / 2, height / 2);
  const soft = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  soft.addColorStop(0, `rgb(${inner} / 0.5)`);
  soft.addColorStop(0.5, `rgb(${outer} / 0.27)`);
  soft.addColorStop(1, `rgb(${outer} / 0)`);
  pen.fillStyle = soft;
  pen.fillRect(-1, -1, 2, 2);
}

export function drawTheaterPart(pen: Pen, kind: Kind, name: string) {
  pen.lineCap = pen.lineJoin = "round";
  if (name === "pool") drawGlow(pen, ["255 205 120", "255 120 110"]);
  else if (name === "haze") drawGlow(pen, ["255 70 110", "190 70 220"]);
  else if (kind === "theaterFan") drawFan(pen, name);
  else if (kind === "theaterBlade") drawBlade(pen, name);
  else drawBoard(pen, name);
}

type Piece = { kind: Kind; name: string; corners: Corners; show: Show };

/** Every face of the sign, back to front. */
export function placeTheater(view: View, solid: number, now: number, lit: boolean): Piece[] {
  const spotAt = (x: number, y: number, up: number): Spot => {
    const at = view.place(x, y, up);
    return [at.x, at.y];
  };
  const room = ROOM / 10;
  const piece = (kind: Kind, name: string, { from, to }: Face, { low, top }: { low: number; top: number }): Piece => {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const wide = Math.hypot(dx, dy);
    const corner = (t: number, up: number) => spotAt(from[0] + (dx / wide) * t, from[1] + (dy / wide) * t, up);
    return {
      kind,
      name,
      corners: [corner(-room, top + room), corner(wide + room, top + room), corner(wide + room, low - room), corner(-room, low - room)],
      show: { depth: view.standingAt((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, 0, 5), solid },
    };
  };
  const when = lit ? "lit" : "day";
  const [x, y] = UNDER;
  const glow = (name: string, corners: Corners): Piece => ({ kind: "theaterFan", name, corners, show: { depth: view.standingAt(x, y, 0, 5), solid } });
  const [left, right] = [x - 13, x + 13];
  const haze = [spotAt(left, y, 25), spotAt(right, y, 25), spotAt(right, y, -1), spotAt(left, y, -1)];
  const pool = [spotAt(x - 10, y - 5, 0), spotAt(x + 10, y - 5, 0), spotAt(x + 10, y + 6, 0), spotAt(x - 10, y + 6, 0)];
  return [
    ...(lit ? [glow("haze", haze), glow("pool", pool)] : []),
    piece("theaterFan", lit ? `${fanStep(now)}` : "day", FACES.fan, fan),
    piece("theaterBoard", `west ${when}`, FACES.westBoard, boards),
    piece("theaterBoard", `east ${when}`, FACES.eastBoard, boards),
    piece("theaterBlade", when, FACES.blade, blade),
  ];
}
