// What the theaters' neon signs share: glass tubes, panels, the glow around them, and
// finding where a flat face that stands in town lands on the screen.
import type { Cell } from "../map/PictureSheet";
import type { Corners, Show } from "../map/Quads";
import type { View } from "../map/View";
import type { Flat } from "../map/ground";
import type { Face } from "../map/sketch/models/landmark";
import { INK, type Pen, type Spot } from "../people/draw/pen";

/** How far up a face starts and ends, in meters. */
export type Height = { low: number; top: number };
export type Piece<Kind> = { kind: Kind; name: string; corners: Corners; show: Show };

// Ten units to a meter, from the top left corner of each face, with room around it for the glow.
const ROOM = 16;
/** How wide a face is, in units. */
export const long = ({ from, to }: Face) => Math.hypot(to[0] - from[0], to[1] - from[1]) * 10;
export const cell = (wide: number, { low, top }: Height, detail: number, count: number): Cell => ({ left: -ROOM, top: -ROOM, width: wide + ROOM * 2, height: (top - low) * 10 + ROOM * 2, detail, count });

/** Glass tubes along these lines, either glowing or just there. */
export function tubes(pen: Pen, color: string | CanvasGradient, glow: string, wide: number, lit: boolean, draw: () => void) {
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

export const path = (pen: Pen, spots: Spot[]) => spots.forEach((at, i) => pen[i ? "lineTo" : "moveTo"](...at));

export function panel(pen: Pen, color: string, spots: Spot[], edge = 2) {
  pen.beginPath();
  path(pen, spots);
  pen.closePath();
  pen.fillStyle = color;
  pen.fill();
  pen.strokeStyle = INK;
  pen.lineWidth = edge;
  pen.stroke();
}

/** Light bulbs along a line, this far apart. When they're on, every third is bright, and `step` says which. */
export function bulbs(pen: Pen, spots: Spot[], gap: number, size: number, step?: number) {
  let [nth, until] = [0, gap / 2];
  for (let i = 1; i < spots.length; i++) {
    const [[x0, y0], [x1, y1]] = [spots[i - 1], spots[i]];
    const reach = Math.hypot(x1 - x0, y1 - y0);
    for (; until < reach; until += gap, nth++) {
      const bright = step !== undefined && nth % 3 === step;
      pen.beginPath();
      pen.arc(x0 + ((x1 - x0) * until) / reach, y0 + ((y1 - y0) * until) / reach, bright ? size * 1.25 : size, 0, Math.PI * 2);
      pen.fillStyle = bright ? "#fffbe8" : step === undefined ? "#fffdf4" : "#ffd27a";
      pen.shadowColor = "#ffb347";
      pen.shadowBlur = step === undefined ? 0 : bright ? 9 : 4;
      pen.fill();
      pen.shadowBlur = 0;
      if (step !== undefined) continue;
      pen.strokeStyle = "rgb(43 42 53 / 0.45)";
      pen.lineWidth = 0.5;
      pen.stroke();
    }
    until -= reach;
  }
}

/** A letter or a word standing on this spot, stretched to this width and height. */
export function neonText(pen: Pen, words: string, [x, y]: Spot, [wide, tall]: Spot, font: string, lit: boolean, { paint, core, glow }: { paint: string; core: string; glow: string }) {
  pen.save();
  pen.font = font;
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  pen.lineJoin = "round";
  const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right, actualBoundingBoxAscent: high } = pen.measureText(words);
  pen.translate(x, y);
  pen.scale(wide / (left + right), tall / high);
  // By its ink, since a fancy letter can lean out past its own space.
  pen.translate((left - right) / 2, 0);
  if (lit) {
    pen.shadowColor = pen.strokeStyle = glow;
    pen.shadowBlur = 12;
    pen.lineWidth = 2;
    pen.strokeText(words, 0, 0);
    pen.shadowBlur = 0;
  }
  pen.fillStyle = lit ? core : paint;
  pen.fillText(words, 0, 0);
  pen.restore();
}

/** A lit part's haze in the air, or its light on the sidewalk, filling a picture of this size. */
export function drawGlow(pen: Pen, { left, top, width, height }: Cell, [inner, outer]: [string, string]) {
  pen.translate(left + width / 2, top + height / 2);
  pen.scale(width / 2, height / 2);
  const soft = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  soft.addColorStop(0, `rgb(${inner} / 0.5)`);
  soft.addColorStop(0.5, `rgb(${outer} / 0.27)`);
  soft.addColorStop(1, `rgb(${outer} / 0)`);
  pen.fillStyle = soft;
  pen.fillRect(-1, -1, 2, 2);
}

const spotAt = (view: View, x: number, y: number, up: number): Spot => {
  const at = view.place(x, y, up);
  return [at.x, at.y];
};

/** One face of a sign, on the screen. */
export function placeFace<Kind>(view: View, solid: number, kind: Kind, name: string, { from, to }: Face, { low, top }: Height): Piece<Kind> {
  const room = ROOM / 10;
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const wide = Math.hypot(dx, dy);
  const corner = (t: number, up: number) => spotAt(view, from[0] + (dx / wide) * t, from[1] + (dy / wide) * t, up);
  return {
    kind,
    name,
    corners: [corner(-room, top + room), corner(wide + room, top + room), corner(wide + room, low - room), corner(-room, low - room)],
    show: { depth: view.standingAt((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, 0, 5), solid },
  };
}

/** The pictures named "haze" and "pool": light in the air, this many meters up, and on the ground around a spot. */
export function placeGlows<Kind>(view: View, solid: number, kind: Kind, [x, y]: Flat, tall = 25): Piece<Kind>[] {
  const show = { depth: view.standingAt(x, y, 0, 5), solid };
  const at = (across: number, down: number, up: number) => spotAt(view, x + across, y + down, up);
  return [
    { kind, name: "haze", corners: [at(-13, 0, tall), at(13, 0, tall), at(13, 0, -1), at(-13, 0, -1)], show },
    { kind, name: "pool", corners: [at(-10, -5, 0), at(10, -5, 0), at(10, 6, 0), at(-10, 6, 0)], show },
  ];
}
