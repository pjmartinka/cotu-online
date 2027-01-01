// Water pouring over the edge at Keller Fountain: streaks and foam, on top of the plain
// sheets in the model. And what drips from the bowl of Skidmore Fountain into its pool.
import type { Cell } from "../map/PictureSheet";
import type { Corners, Show } from "../map/Quads";
import type { View } from "../map/View";
import type { Vec } from "../map/sketch/models/Shapes";
import { squareFalls } from "../map/sketch/models/courthouseSquare";
import { falls } from "../map/sketch/models/kellerFountain";
import { skidmore } from "../map/sketch/models/newMarket";
import { type Pen, dot, line } from "../people/draw/pen";

/** One picture is a strip of the fall, about WIDE meters across. The bottom is full of foam. */
export const FALLS_CELL: Cell = { left: -20, top: 0, width: 40, height: 74, detail: 2, count: 8 };
const WIDE = 2.2;
const POSES = 4;
const FROM = 16; // The zoom level where it starts to move. Before that, it would only flicker.

/** Strips of a sheet of water, each with its four corners from the top left. */
function stripsOf(sheets: Vec[][]): Vec[][] {
  return sheets.flatMap(([a, b, c, d]) => {
    const count = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / WIDE));
    const at = (p: Vec, q: Vec, t: number) => p.map((value, i) => value + (q[i] - value) * t) as Vec;
    return Array.from({ length: count }, (_, i) => [at(a, b, i / count), at(a, b, (i + 1) / count), at(d, c, (i + 1) / count), at(d, c, i / count)]);
  });
}

type Water = { kind: "falls" | "drips"; name: string; draw: (pen: Pen) => void; corners: Corners; show: Show };

const strips = stripsOf([...falls, ...squareFalls]);
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Which picture each strip shows now, and where. */
export function placeFalls(view: View, now: number): Water[] {
  if (view.zoom < FROM) return [];
  const solid = Math.min(1, (view.zoom - FROM) * 2);
  const beat = calm() ? 0 : Math.floor(now * 9);
  return strips.flatMap((strip, i) => {
    const corners = strip.map((spot): [number, number] => {
      const { x, y } = view.place(...spot);
      return [x, y];
    });
    if (corners.every(([x, y]) => x < 0 || y < 0 || x > view.width || y > view.height)) return [];
    // Lying against the cliff, so each end is as deep as the cliff is there.
    const [top, bottom] = [strip[1], strip[2]].map(([x, y, up]) => view.place(x - Math.sin(view.bearing), y + Math.cos(view.bearing), up));
    const depth = (screenY: number) => top.depth + ((bottom.depth - top.depth) * (screenY - top.y)) / (bottom.y - top.y);
    // Neighbors aren't the same.
    const [pose, kind] = [(beat + i * 3) % POSES, i % 2];
    return [{ kind: "falls", name: `falls ${kind} ${pose}`, draw: (pen) => drawStrip(pen, kind, pose), corners, show: { depth, solid } }];
  });
}

// Units in a meter, and how much heights and distances on the ground shrink on the screen.
const DRIP_UNITS = 8;
const [UPRIGHT, FLAT] = [0.82, 0.574];
/** (0, 0) is the middle of the bowl. */
export const DRIPS_CELL: Cell = { left: -36, top: -22, width: 72, height: 96, detail: 3, count: POSES };

/** The same, for Skidmore Fountain. */
export function placeDrips(view: View, now: number): Water[] {
  const { at, bowl, reach } = skidmore;
  const scale = 1 / DRIP_UNITS / view.size;
  const { x, y } = view.place(...at, bowl);
  if (view.zoom < FROM || x < -200 || y < -200 || x > view.width + 200 || y > view.height + 200) return [];
  const pose = calm() ? 0 : Math.floor(now * 8) % POSES;
  const { left, top, width, height } = DRIPS_CELL;
  const corners = [[left, top], [left + width, top], [left + width, top + height], [left, top + height]].map(([across, down]): [number, number] => [x + across * scale, y + down * scale]);
  return [{ kind: "drips", name: `drips ${pose}`, draw: (pen) => drawDrips(pen, pose), corners, show: { depth: view.depthAt(...at, bowl / 2, reach + 1), solid: Math.min(1, (view.zoom - FROM) * 2) } }];
}

function drawDrips(pen: Pen, pose: number) {
  pen.lineCap = "round";
  const down = (skidmore.bowl - skidmore.pool) * UPRIGHT * DRIP_UNITS;
  const rim = skidmore.reach * DRIP_UNITS;
  // A little spout in the middle.
  const high = 10 + (pose % 2) * 2;
  line(pen, "#5fa9cf", 4.6, [0, 0], [0, -high]);
  line(pen, "#eefaff", 2.6, [0, 0], [0, -high]);
  dot(pen, "#fbfeff", 0, -high, 3.2, 2.6);
  // Strings of drops, all around the near side of the bowl.
  for (let i = 0; i < 9; i++) {
    const turn = ((i + 0.5) / 9) * Math.PI;
    const [x, y] = [Math.cos(turn) * rim, Math.sin(turn) * rim * FLAT];
    for (let k = 0; k < 3; k++) {
      // They pick up speed on the way.
      const t = ((pose / POSES + i * 0.37 + k) % 3) / 3;
      const at = y + 2 + t * t * (down - 2);
      const long = 3 + t * 5;
      line(pen, "#5fa9cf", 3, [x, at], [x, Math.min(y + down, at + long)]);
      line(pen, "#f6fcff", 1.7, [x, at], [x, Math.min(y + down, at + long)]);
    }
    if ((i + pose) % 2) dot(pen, "#fbfeff", x, y + down, 2.8, 1.5);
  }
}

function drawStrip(pen: Pen, kind: number, pose: number) {
  pen.lineCap = "round";
  const streaks = [-16, -10, -4, 2, 8, 14].map((x, i) => x + (((i * 7 + kind * 3) % 5) - 2) * 0.7);
  streaks.forEach((x, i) => {
    const long = 12 + ((i * 5 + kind * 4) % 4) * 4;
    const every = 32;
    const from = ((pose / POSES) * every + ((i * 11 + kind * 7) % every)) % every;
    for (let y = from - every; y < 66; y += every) {
      const [top, bottom] = [Math.max(2, y), Math.min(66, y + long)];
      if (bottom <= top) continue;
      pen.beginPath();
      pen.moveTo(x, top);
      pen.lineTo(x, bottom);
      pen.strokeStyle = i % 3 === 1 ? "#6fb4d0" : "#ffffff";
      pen.lineWidth = i % 3 === 1 ? 1.8 : 3.2;
      pen.stroke();
    }
  });
  for (let i = 0; i < 5; i++) dot(pen, "#ffffff", -16 + i * 8 + (((pose + i) % 3) - 1) * 1.6, 67 - ((pose + i * 2) % 4) * 1.2, 5, 4);
}
