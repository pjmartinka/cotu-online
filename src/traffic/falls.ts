// Water pouring over the edge at Keller Fountain: streaks and foam, on top of the plain
// sheets in the model.
import type { Cell } from "../map/PictureSheet";
import type { Corners, Show } from "../map/Quads";
import type { View } from "../map/View";
import type { Vec } from "../map/sketch/models/Shapes";
import { falls } from "../map/sketch/models/kellerFountain";
import { type Pen, dot } from "../people/draw/pen";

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

const strips = stripsOf(falls);
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Which picture each strip shows now, and where. */
export function placeFalls(view: View, now: number): { name: string; draw: (pen: Pen) => void; corners: Corners; show: Show }[] {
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
    return [{ name: `falls ${kind} ${pose}`, draw: (pen) => drawStrip(pen, kind, pose), corners, show: { depth, solid } }];
  });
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
