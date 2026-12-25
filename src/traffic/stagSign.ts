// The "Portland Oregon" sign on the White Stag building, as a cartoon. It lights
// up in the real one's order: the words are outlined one after another, then all
// their bulbs come on at once. The stag gets a red nose in December.
import { toMeters } from "../map/ground";
import type { Cell } from "../map/PictureSheet";
import type { Corners } from "../map/Quads";
import type { View } from "../map/View";
import { INK, type Pen, type Spot, dot, inside, limb, lettering, line, shape, through } from "../people/draw/pen";

type Word = { width: number; strokes: Spot[][] };

export const SIGN_CELL: Cell = { left: 35, top: -15, width: 430, height: 470, detail: 0.9, count: 8 };

const BOWL: Spot[] = [[31, -32], [16, -41], [1, -21], [15, 0], [31, -12]];
// Each letter as a few strokes, standing on zero, and how wide it is.
const LETTERS: Record<string, [width: number, ...strokes: Spot[][]]> = {
  P: [38, [[0, 0], [0, -70]], [[0, -70], [30, -69], [38, -51], [26, -34], [0, -33]]],
  O: [50, [[26, -72], [4, -54], [2, -20], [24, 0], [47, -18], [48, -52], [26, -72]]],
  a: [32, BOWL, [[32, -40], [32, 0]]],
  d: [32, BOWL, [[33, -74], [32, 0]]],
  e: [31, [[2, -20], [31, -23], [17, -41], [1, -20], [14, 0], [30, -5]]],
  g: [32, BOWL, [[32, -40], [32, 8], [16, 20], [2, 13]]],
  l: [8, [[0, -74], [0, -8], [8, 0]]],
  n: [28, [[0, 0], [0, -40]], [[0, -24], [14, -40], [28, -28], [28, 0]]],
  o: [32, [[16, -41], [1, -22], [15, 0], [31, -19], [16, -41]]],
  r: [22, [[0, 0], [0, -40]], [[0, -24], [9, -37], [22, -37]]],
  t: [24, [[11, -62], [11, -9], [24, 0]], [[0, -40], [24, -42]]],
};
const GAP = 22;
const UPHILL = -0.13;

/** Writes a word uphill from here, a little unevenly. */
function write(text: string, x: number, y: number, size: number): Word {
  let along = 0;
  const strokes = [...text].flatMap((letter, i) => {
    const [width, ...its] = LETTERS[letter];
    const from = along;
    along += width + GAP;
    return its.map((stroke) =>
      stroke.map(([right, down]): Spot => {
        const [u, v] = [(from + right) * size, (down + (i % 2 ? 3 : -3)) * size];
        return [x + u * Math.cos(UPHILL) - v * Math.sin(UPHILL), y + u * Math.sin(UPHILL) + v * Math.cos(UPHILL)];
      }),
    );
  });
  return { width: 13 * size, strokes };
}

const PORTLAND = write("Portland", 92, 262, 0.83);
const OREGON = write("Oregon", 118, 356, 0.86);

// Oregon, more or less.
const STATE: Spot[] = [[74, 112], [104, 104], [130, 132], [170, 148], [245, 140], [330, 126], [404, 118], [434, 142], [426, 190], [412, 224], [430, 256], [426, 392], [250, 400], [68, 394], [58, 330], [74, 230]];
const oregon = (pen: Pen) => through(pen, STATE, "move", true);

const PANEL = "#3f5f7d";
const TUBE = "#ffab6e";
const GREEN = "#6be58a";
const BULB_GAP = 12;

export type SignPart = "frame" | "portland" | "oregon" | "old town" | "nose" | `bulbs ${number}`;

/** What's lit at this moment, back to front, and how brightly. */
export function signParts(now: number): [SignPart, number][] {
  const t = now % 13;
  const from = (start: number) => (t > 12.4 ? 0 : Math.min(1, Math.max(0, (t - start) / 0.12)));
  return [
    ["frame", 1],
    ["portland", from(1)],
    ["oregon", from(2.3)],
    ["old town", from(3.6)],
    [`bulbs ${Math.floor(now * 4) % 3}`, from(4.9)],
    ["nose", new Date(now * 1000).getMonth() === 11 ? 1 : 0],
  ];
}

const word = (pen: Pen, { strokes, width }: Word, wider: number, color: string) => strokes.forEach((stroke) => line(pen, color, width + wider, ...stroke));

export function drawSignPart(pen: Pen, part: SignPart) {
  pen.lineCap = pen.lineJoin = "round";
  if (part === "frame") return drawFrame(pen);
  if (part === "nose") return nose(pen, "#f0382e");
  if (part === "old town") return oldTown(pen, "#ff5a4a");
  if (part === "portland" || part === "oregon") {
    const its = part === "portland" ? PORTLAND : OREGON;
    word(pen, its, 7, GREEN);
    return word(pen, its, 0, "#fbf3dc");
  }
  const turn = Number(part.slice(6));
  for (const its of [PORTLAND, OREGON]) {
    word(pen, its, 0, "#ffc83d");
    for (const stroke of its.strokes) bulbs(stroke).forEach(([x, y], i) => dot(pen, i % 3 === turn ? "#ffffff" : "#ff9d2e", x, y, i % 3 === turn ? 4 : 2.4));
  }
}

/** Spots spaced evenly along a stroke. */
function bulbs(stroke: Spot[]): Spot[] {
  const spots: Spot[] = [];
  let next = BULB_GAP / 2;
  for (let i = 1; i < stroke.length; i++) {
    const [[ax, ay], [bx, by]] = [stroke[i - 1], stroke[i]];
    const long = Math.hypot(bx - ax, by - ay);
    for (; next < long; next += BULB_GAP) spots.push([ax + ((bx - ax) * next) / long, ay + ((by - ay) * next) / long]);
    next -= long;
  }
  return spots;
}

function oldTown(pen: Pen, color: string) {
  shape(pen, color, () => pen.roundRect(140, 372, 214, 46, 16), 8);
  lettering(pen, ["OLD TOWN"], 247, 397, 180, 36, "#fff6e4");
}

/** The sign with its words switched off. */
function drawFrame(pen: Pen) {
  // What holds it up.
  for (const x of [120, 374]) limb(pen, "#8a8894", 7, [x, 380], [x, 446]);
  limb(pen, "#8a8894", 5, [120, 440], [374, 408]);

  shape(pen, PANEL, () => oregon(pen), 24);
  shape(pen, null, () => oregon(pen), 11, TUBE);
  for (const its of [PORTLAND, OREGON]) word(pen, its, 13, INK);
  for (const its of [PORTLAND, OREGON]) word(pen, its, 0, "#9fb0bf");
  oldTown(pen, "#a8606a");
  drawStag(pen);
}

const nose = (pen: Pen, color: string) => shape(pen, color, () => pen.arc(385, 68, 11, 0, Math.PI * 2), 5);

const COAT = "#fdf9ee";

/** Mid-leap, and very pleased about it. */
function drawStag(pen: Pen) {
  const antler = "#d9a05b";
  // The far legs, then the body, then the near legs.
  limb(pen, "#dcd7cb", 13, [312, 116], [344, 134], [366, 122]);
  limb(pen, "#dcd7cb", 13, [246, 122], [224, 142], [200, 134]);
  for (const side of [0, 24]) {
    limb(pen, antler, 7, [326 + side, 38], [314 + side * 1.4, 18], [318 + side * 1.6, 0]);
    limb(pen, antler, 6, [316 + side * 1.4, 20], [300 + side * 1.9, 12]);
  }
  shape(pen, COAT, () => pen.arc(228, 88, 12, 0, Math.PI * 2), 6);
  const body = () => pen.ellipse(278, 104, 54, 30, -0.2, 0, Math.PI * 2);
  shape(pen, COAT, body, 6);
  inside(pen, body, () => {
    for (const x of [248, 268, 288, 308]) line(pen, "#a9cbe4", 7, [x - 16, 140], [x + 12, 66]);
  });
  shape(pen, null, body, 6);
  limb(pen, COAT, 20, [312, 92], [330, 74]);
  limb(pen, COAT, 13, [304, 124], [326, 148], [350, 148]);
  limb(pen, COAT, 13, [258, 126], [240, 152], [216, 156]);
  for (const [x, y] of [[350, 148], [366, 122], [216, 156], [200, 134]]) dot(pen, INK, x, y, 9);
  // The head: an ear, a long snout and eyes that don't quite agree.
  shape(pen, COAT, () => pen.ellipse(312, 50, 15, 8, 0.35, 0, Math.PI * 2), 6);
  shape(pen, COAT, () => pen.ellipse(342, 58, 26, 23, 0, 0, Math.PI * 2), 6);
  shape(pen, COAT, () => pen.ellipse(366, 72, 22, 15, 0, 0, Math.PI * 2), 6);
  dot(pen, COAT, 348, 64, 15, 12);
  dot(pen, "#f6a9a0", 336, 72, 7, 5);
  line(pen, INK, 4, [356, 80], [366, 83], [376, 79]);
  for (const [x, y, look] of [[340, 48, 2], [359, 46, -1]]) {
    shape(pen, "#ffffff", () => pen.arc(x, y, 10, 0, Math.PI * 2), 4.5);
    dot(pen, INK, x + look, y + 1, 4);
  }
  nose(pen, INK);
}

const ROOF = 21; // Meters.
const FOOT: Spot = [247, 446]; // Where the drawing stands on the roof.
// It faces the river, so along the board from left to right is a little east of north.
const [EAST, SOUTH] = [Math.sin(0.24), -Math.cos(0.24)];

/** The corners of the board on the screen, a spot in the middle of it in town, and how many meters wide it is. */
export function placeSign(view: View): { corners: Corners; middle: [x: number, y: number, up: number]; wide: number } {
  const [x, y] = toMeters(-122.67052, 45.52338);
  // The real one is 15 meters wide. From far away it's drawn bigger, or it would be a speck.
  const scale = Math.min(60, Math.max(22, 30 * view.size)) / SIGN_CELL.width;
  const { left, top, width, height } = SIGN_CELL;
  const spot = (across: number, down: number): [number, number, number] => {
    const along = (across - FOOT[0]) * scale;
    return [x + along * EAST, y + along * SOUTH, ROOF + (FOOT[1] - down) * scale];
  };
  const corners = [[left, top], [left + width, top], [left + width, top + height], [left, top + height]].map(([across, down]): Spot => {
    const at = view.place(...spot(across, down));
    return [at.x, at.y];
  });
  return { corners, middle: spot(FOOT[0], 300), wide: scale * width };
}
