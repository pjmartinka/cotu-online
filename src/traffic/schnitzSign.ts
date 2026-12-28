// The tall sign on the front of the Schnitz. Its letters light up one at a time
// from the top, then the bulbs around the edge chase each other and the whole
// word flashes. The board behind it is in models/schnitz.ts.
import type { Cell } from "../map/PictureSheet";
import type { Corners } from "../map/Quads";
import type { View } from "../map/View";
import { BLADE, main } from "../map/sketch/models/schnitz";
import { INK, type Pen, type Spot, dot, outline, shape } from "../people/draw/pen";

// Ten units to a meter, with a little room to spare.
const [WIDE, TALL, ROOM] = [BLADE.wide * 10, BLADE.tall * 10, 6];
export const MARQUEE_CELL: Cell = { left: -ROOM, top: -ROOM, width: WIDE + ROOM * 2, height: TALL + ROOM * 2, detail: 1.6, count: 12 };

const WORD = [..."PORTLAND"];
const BULBS = 3;
const [TOP, STEP] = [43, 33];

export type MarqueePart = "board" | `letter ${number}` | `bulbs ${number}`;

/** What's lit at this moment, back to front. */
export function marqueeParts(now: number): MarqueePart[] {
  const t = now % 12;
  const spelled = Math.floor((t - 0.6) / 0.42) + 1;
  // Spelled out, a moment's rest, three slow flashes, and then it stays on for a while.
  const flash = t > 4.6 && t < 7.6 && (t - 4.6) % 1 < 0.4;
  const on = t < 11.4 && !flash;
  const bulbs: MarqueePart[] = t > 4 && t < 11.4 ? [`bulbs ${Math.floor(now * 5) % BULBS}`] : [];
  return ["board", ...bulbs, ...WORD.flatMap((_, i): MarqueePart[] => (on && i < spelled ? [`letter ${i}`] : []))];
}

const [RIGHT, BOTTOM] = [WIDE - 5, TALL - 5];
/** Stepped shoulders and a point on top, and a rounded foot. */
const edge = (pen: Pen, inset: number) => {
  const [l, r, m] = [5 + inset, RIGHT - inset, WIDE / 2];
  outline(pen, [[l, 34], [l + 7, 30 + inset / 2], [l + 9, 20 + inset]], [[l + 9, 20 + inset], [m - 7, 15 + inset], [m, 4 + inset * 1.4]], [[m, 4 + inset * 1.4], [m + 7, 15 + inset], [r - 9, 20 + inset]], [[r - 9, 20 + inset], [r - 7, 30 + inset / 2], [r, 34]], [[r, 34], [r, BOTTOM - 22]], [[r, BOTTOM - 22], [r - 8, BOTTOM - 9 - inset / 2], [m, BOTTOM - inset]], [[m, BOTTOM - inset], [l + 8, BOTTOM - 9 - inset / 2], [l, BOTTOM - 22]]);
};

/** Down both sides, evenly spaced. */
const bulbs: Spot[] = [8.6, RIGHT - 3.6].flatMap((x) => Array.from({ length: 34 }, (_, i): Spot => [x, 38 + i * 8.3]));

export function drawMarqueePart(pen: Pen, part: MarqueePart) {
  pen.lineCap = pen.lineJoin = "round";
  const nth = Number(part.split(" ")[1]);
  if (part === "board") {
    shape(pen, "#f2bd4b", () => edge(pen, 0), 4);
    shape(pen, "#1f7a90", () => edge(pen, 7.5), 2);
    for (const [x, y] of bulbs) dot(pen, "#a8742a", x, y, 2);
    WORD.forEach((_, i) => letter(pen, i, "#8fb9c2", INK));
    return;
  }
  if (part.startsWith("letter")) {
    pen.shadowColor = "#ff7a3c";
    pen.shadowBlur = 12;
    letter(pen, nth, "#fff6dc", "#f0532d");
    return;
  }
  bulbs.forEach(([x, y], i) => {
    if (i % BULBS === nth) {
      dot(pen, "#ffe9a0", x, y, 4.4);
      dot(pen, "#ffffff", x, y, 2.8);
    }
  });
}

function letter(pen: Pen, i: number, color: string, around: string) {
  pen.save();
  pen.translate(WIDE / 2, TOP + STEP * (i + 0.5));
  pen.font = '900 39px Arial, "Roboto Condensed", sans-serif';
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  pen.scale(Math.min(1.25, 42 / pen.measureText(WORD[i]).width), 1);
  pen.strokeStyle = around;
  pen.lineWidth = 5;
  pen.strokeText(WORD[i], 0, 14);
  pen.fillStyle = color;
  pen.fillText(WORD[i], 0, 14);
  pen.restore();
}

/** The corners of its lit face on the screen, and how deep it is there. */
export function placeMarquee(view: View): { corners: Corners; depth: (screenY: number) => number } {
  const { from, wide, side, low, tall } = BLADE;
  const room = ROOM / 10;
  const face = side + 0.1;
  const corner = (t: number, up: number): Spot => {
    const at = view.place(...main.at(t, face, up));
    return [at.x, at.y];
  };
  const [left, right, top, bottom] = [from - room, from + wide + room, low + tall + room, low - room];
  const [x, y] = main.at(from + wide / 2, face, 0);
  return { corners: [corner(left, top), corner(right, top), corner(right, bottom), corner(left, bottom)], depth: view.standingAt(x, y, 0, 5) };
}
