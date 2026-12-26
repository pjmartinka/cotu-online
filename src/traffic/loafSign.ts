// The loaf of bread that turns on the roof of the bakery on Flanders. It's a
// solid made of flat drawings, so it turns smoothly at any angle. Measured in
// units along the loaf, to its right, and up: the loaf is 80 long.
import { type Flat, toMeters } from "../map/ground";
import type { Box, Cell } from "../map/PictureSheet";
import type { Corners } from "../map/Quads";
import type { View } from "../map/View";
import { INK, type Pen, type Spot, dot, lettering, line, outline, shape } from "../people/draw/pen";

export type LoafPart = "side" | "other side" | "slope" | "top" | "end" | "tail" | "rim" | "post" | "shade";
/** One flat piece, ready for the screen. */
type Piece = { part: LoafPart; corners: Corners; solid: number };
type Point = [along: number, right: number, up: number];

// With room to spare around each part, since a sheet keeps its edges empty.
export const LOAF_CELL: Cell = { left: -42, top: -21, width: 84, height: 42, detail: 4, count: 9 };
/** The part itself, without the spare room. */
export const trimmed = ({ u0, v0, u1, v1 }: Box): Box => {
  const [x, y] = [(u1 - u0) / 42, (v1 - v0) / 42];
  return { u0: u0 + x, v0: v0 + y, u1: u1 - x, v1: v1 - y };
};

const SPOT: Flat = toMeters(-122.65391, 45.52559);
const ROOF = 8; // Meters.
const TURN = 18; // Seconds to go around once.
const POST = 15;
// The loaf's cut end, from the middle of its underside: half as wide, and how high.
const [HALF, SHOULDER, TALL] = [19, 31, 39];
const [NECK, RIM, FLARE] = [40, 66, 17];

/** Everything that can be seen of it, back to front, and a spot in the middle of it in town. */
export function placeLoaf(view: View, now: number): { pieces: Piece[]; middle: [x: number, y: number, up: number]; reach: number } {
  // The real one is under 6 meters long. It's drawn bigger, and more so from far away.
  const scale = Math.min(36, Math.max(14, 92 * view.size)) / 80;
  const angle = ((now % TURN) / TURN) * Math.PI * 2;
  const onScreen = ([along, right, up]: Point, turn: number): Spot => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const at = view.place(SPOT[0] + (along * cos - right * sin) * scale, SPOT[1] + (along * sin + right * cos) * scale, ROOF + up * scale);
    return [at.x, at.y];
  };

  /** A flat side, from its top left corner around. Nothing if it faces away. */
  const face = (part: LoafPart, points: Point[], turn = angle): Piece[] => {
    const corners = points.map((point) => onScreen(point, turn)) as Corners;
    const [a, b, , d] = corners;
    if ((b[0] - a[0]) * (d[1] - a[1]) <= (b[1] - a[1]) * (d[0] - a[0])) return [];
    // Sides facing right are in the shade.
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const dark = part === "top" ? 0 : 0.2 * Math.max(0, -dy / (Math.hypot(dx, dy) || 1));
    return [{ part, corners, solid: 1 }, ...(dark && part !== "end" && part !== "rim" ? [{ part: "shade" as const, corners, solid: dark }] : [])];
  };
  const post = [0, 1, 2, 3].flatMap((i) => face("post", [[-7, 7, POST], [7, 7, POST], [7, 7, 0], [-7, 7, 0]], (i * Math.PI) / 2));

  const up = (height: number) => POST + height;
  const long = (s: 1 | -1, r0: number, z0: number, r1: number, z1: number): Point[] => [[-NECK * s, r0 * s, up(z0)], [NECK * s, r0 * s, up(z0)], [NECK * s, r1 * s, up(z1)], [-NECK * s, r1 * s, up(z1)]];
  const end = (s: 1 | -1): Point[] => [[NECK * s, HALF * s, up(TALL)], [NECK * s, -HALF * s, up(TALL)], [NECK * s, -HALF * s, up(0)], [NECK * s, HALF * s, up(0)]];
  const body = [
    ...face("end", end(1)),
    ...face("end", end(-1)),
    ...face("side", long(1, HALF, SHOULDER, HALF, 3)),
    ...face("other side", long(-1, HALF, SHOULDER, HALF, 3)),
    ...face("slope", long(1, HALF - 7, TALL, HALF, SHOULDER)),
    ...face("slope", long(-1, HALF - 7, TALL, HALF, SHOULDER)),
    ...face("top", [[-NECK, 7 - HALF, up(TALL)], [NECK, 7 - HALF, up(TALL)], [NECK, HALF - 7, up(TALL)], [-NECK, HALF - 7, up(TALL)]]),
  ];

  // The twisted end of the bag flares out from where it's tied.
  const middle = up(TALL / 2);
  const [neck, rim] = [onScreen([NECK, 0, middle], angle), onScreen([RIM, 0, middle], angle)];
  const out = Math.hypot(rim[0] - neck[0], rim[1] - neck[1]) || 1;
  const wide = (FLARE * scale) / view.size / out;
  const [ax, ay] = [-(rim[1] - neck[1]) * wide, (rim[0] - neck[0]) * wide];
  const tail: Piece = { part: "tail", solid: 1, corners: [[neck[0] - ax, neck[1] - ay], [rim[0] - ax, rim[1] - ay], [rim[0] + ax, rim[1] + ay], [neck[0] + ax, neck[1] + ay]] };
  const ring: Point[] = [[RIM, FLARE, middle + FLARE], [RIM, -FLARE, middle + FLARE], [RIM, -FLARE, middle - FLARE], [RIM, FLARE, middle - FLARE]];
  const opening = face("rim", ring);
  const pieces = opening.length ? [...post, ...body, tail, ...opening] : [...post, tail, ...body];
  return { pieces, middle: [...SPOT, ROOF + middle * scale], reach: 45 * scale };
}

const [RED, WHITE, BLUE, GOLD] = ["#d8343a", "#fbfaf5", "#2b3a8c", "#ffc83d"];

/** Each part fills the whole cell, from -40 to 40 across and -20 to 20 down. */
export function drawLoafPart(pen: Pen, part: LoafPart) {
  pen.lineCap = pen.lineJoin = "round";
  const box = (color: string | null, x0: number, x1: number, edge: number) => shape(pen, color, () => pen.rect(x0, -20, x1 - x0, 40), edge);
  if (part === "shade") return box(INK, -40, 40, 0);
  if (part === "post") {
    box(BLUE, -40, 40, 3);
    return line(pen, "#5868b8", 3, [-14, -18], [-14, 18]);
  }
  if (part === "tail") {
    // The bag, gathered at the left and fanning out to a crinkled edge.
    const edge = Array.from({ length: 9 }, (_, i): Spot => [i % 2 ? 36 : 40, -19 + i * 4.75]);
    shape(pen, WHITE, () => outline(pen, [[-40, -7], [-6, -9], [36, -19]], edge, [[36, 19], [-6, 9], [-40, 7]]), 2);
    shape(pen, RED, () => outline(pen, [[-40, -7], [-6, -9], [10, -12.6]], [[10, -12.6], [10, 12.6]], [[10, 12.6], [-6, 9], [-40, 7]]), 0);
    for (const y of [-0.55, 0, 0.55]) line(pen, "#8f2430", 1, [-38, y * 9], [0, y * 13], [36, y * 28]);
    for (const y of [-9, 0, 9]) dot(pen, BLUE, 25, y, 6, 2.6);
    return line(pen, WHITE, 6, [-36, -7], [-36, 7]);
  }
  if (part === "rim") {
    const crinkle = (size: number) => () =>
      Array.from({ length: 24 }, (_, i) => {
        const [r, turn] = [i % 2 ? size * 0.88 : size, (i / 24) * Math.PI * 2];
        pen[i ? "lineTo" : "moveTo"](Math.cos(turn) * r * 39, Math.sin(turn) * r * 19.5);
      });
    shape(pen, WHITE, () => (crinkle(1)(), pen.closePath()), 1.6);
    shape(pen, "#e9e4da", () => (crinkle(0.7)(), pen.closePath()), 1);
    shape(pen, "#a8262f", () => (crinkle(0.35)(), pen.closePath()), 1);
    return;
  }
  if (part === "end") return shape(pen, RED, () => outline(pen, [[-25, -20], [25, -20]], [[25, -20], [40, -12]], [[40, -12], [40, 17]], [[40, 17], [-40, 17]], [[-40, 17], [-40, -12]]), 3);

  // Along the loaf: a thin red band, white, then a wide red band next to the tie.
  const s = part === "other side" ? -1 : 1;
  box(WHITE, -40, 40, 0);
  box(RED, Math.min(-40 * s, -33 * s), Math.max(-40 * s, -33 * s), 0);
  box(RED, Math.min(21 * s, 40 * s), Math.max(21 * s, 40 * s), 0);
  box(null, -40, 40, part === "top" || part === "slope" ? 1.6 : 2.6);
  if (part !== "side" && part !== "other side") return;
  shape(pen, BLUE, () => pen.ellipse(14 * s, -8, 19, 11, -0.06, 0, Math.PI * 2), 1);
  pen.save();
  pen.translate(14 * s, -8);
  pen.transform(1, -0.08, -0.25, 1, 0, 0);
  lettering(pen, ["Franz"], 0, 0, 30, 15, GOLD);
  pen.restore();
  lettering(pen, ["SINCE 1906"], -19 * s, -5, 24, 6, BLUE);
  lettering(pen, ["PREMIUM BREAD"], -6 * s, 11, 50, 11, BLUE);
}
