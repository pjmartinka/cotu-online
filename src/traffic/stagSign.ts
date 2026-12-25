// The big neon "Portland Oregon" sign on the White Stag building, traced from
// photos. The words are outlined in green one after another, then the light
// bulbs inside them all chase around at once. The stag gets a red nose in December.
import { toMeters } from "../map/ground";
import type { Cell } from "../map/PictureSheet";
import type { Corners } from "../map/Quads";
import type { View } from "../map/View";
import type { Pen, Spot } from "../people/draw/pen";

type Word = { width: number; strokes: Spot[][] };

export const SIGN_CELL: Cell = { left: 40, top: 15, width: 410, height: 435, detail: 1.2, count: 8 };

const PORTLAND: Word = {
  width: 9,
  strokes: [
    [[131, 190], [126, 205], [121, 222], [114, 240], [110, 256], [106, 272]],
    [[96, 202], [104, 192], [120, 187], [140, 181], [153, 185], [159, 197], [156, 213], [146, 228], [130, 236], [115, 239], [109, 238]],
    [[180, 219], [172, 219], [163, 229], [160, 243], [164, 256], [172, 257], [180, 249], [185, 236], [182, 222]],
    [[185, 238], [194, 233], [198, 222]],
    [[197, 206], [194, 220]],
    [[195, 218], [206, 209], [215, 207], [214, 218], [210, 232], [212, 244], [219, 244], [228, 232]],
    [[247, 180], [238, 203], [231, 228], [233, 242], [243, 240], [256, 221]],
    [[231, 197], [253, 190]],
    [[260, 214], [271, 196], [283, 173], [282, 159], [274, 165], [264, 190], [258, 215], [261, 232], [269, 233], [281, 217]],
    [[312, 189], [304, 187], [293, 196], [285, 212], [286, 225], [293, 224], [302, 207], [311, 189]],
    [[311, 189], [306, 205], [308, 218], [318, 216]],
    [[330, 183], [327, 201], [320, 221]],
    [[326, 206], [337, 189], [347, 182], [351, 189], [346, 205], [345, 215], [352, 214], [365, 201]],
    [[388, 171], [379, 172], [369, 187], [366, 203], [371, 208], [380, 195], [390, 173]],
    [[398, 139], [391, 165], [384, 190], [386, 203], [393, 204], [403, 190]],
  ],
};

const OREGON: Word = {
  width: 9.5,
  strokes: [
    [[190, 267], [180, 268], [170, 280], [160, 299], [154, 319], [154, 338], [161, 350], [172, 351], [184, 342], [194, 325], [199, 305], [197, 289], [188, 282], [178, 290], [172, 302]],
    [[210, 294], [209, 307], [208, 320]],
    [[210, 305], [221, 297], [229, 297], [229, 306], [224, 319], [222, 329], [229, 326], [238, 316]],
    [[261, 287], [251, 287], [246, 294], [250, 302], [258, 305]],
    [[258, 305], [245, 312], [239, 321], [246, 328], [258, 325], [270, 311]],
    [[299, 282], [290, 280], [281, 287], [273, 302], [272, 314], [278, 317], [287, 305], [300, 283]],
    [[304, 278], [298, 300], [291, 338]],
    [[275, 345], [284, 332], [298, 314], [310, 302]],
    [[331, 269], [322, 271], [314, 285], [313, 301], [320, 307], [329, 300], [335, 285], [332, 272]],
    [[336, 291], [346, 283]],
    [[350, 266], [349, 282], [346, 301]],
    [[349, 285], [358, 270], [368, 262], [372, 268], [370, 283], [369, 296], [377, 294], [386, 282]],
  ],
};

const STAG: Spot[] = [
  [303, 57], [319, 59], [324, 63], [330, 64], [330, 70], [322, 74], [320, 79], [324, 87], [333, 96], [339, 104], [341, 118], [370, 118], [372, 124], [356, 138], [335, 153], [327, 156],
  [325, 153], [345, 142], [355, 134], [357, 129], [338, 131], [331, 128], [318, 135], [305, 136], [292, 134], [282, 132], [272, 143], [262, 149], [246, 152], [220, 190], [217, 189], [241, 147],
  [247, 147], [251, 142], [244, 121], [247, 116], [232, 110], [229, 106], [235, 98], [240, 106], [250, 115], [270, 107], [305, 94], [306, 90], [302, 82], [300, 70], [289, 67], [297, 60],
];
const ANTLERS: Spot[][] = [
  [[250, 35], [265, 48], [282, 55], [299, 58]],
  [[274, 36], [285, 45], [300, 55]],
  [[300, 57], [308, 47], [312, 36]],
];
const NOSE: Spot = [334, 66];
// The edge of Oregon, with gaps for the stag and for "Old Town".
const STATE: Spot[][] = [
  [[374, 123], [408, 122], [427, 139], [430, 158], [426, 177], [415, 185], [417, 200], [409, 225], [413, 236], [422, 241]],
  [[422, 241], [422, 300], [419, 392]],
  [[419, 392], [374, 395]],
  [[120, 393], [74, 390], [66, 383], [67, 340], [60, 320], [68, 290], [76, 235], [82, 205], [91, 150], [94, 142], [92, 93]],
  [[92, 93], [115, 97], [130, 113], [147, 124], [155, 140], [166, 146], [180, 146], [200, 140], [220, 144], [232, 144], [247, 138]],
];

const DARK = "#29283a";
const GREEN = "#45ee7a";
const CHASE = 3; // Bulbs light up in turns, every third one brightest.
const BULB_GAP = 4.2;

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
    [`bulbs ${Math.floor(now * 6) % CHASE}`, from(4.9)],
    ["nose", new Date(now * 1000).getMonth() === 11 ? 1 : 0],
  ];
}

/** A line that runs smoothly through every spot. */
function smooth(spots: Spot[], step = 1): Spot[] {
  const line: Spot[] = [];
  for (let i = 1; i < spots.length; i++) {
    const [a, b, c, d] = [spots[i - 2] ?? spots[i - 1], spots[i - 1], spots[i], spots[i + 1] ?? spots[i]];
    const steps = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = i === 1 ? 0 : 1; k <= steps; k++) {
      const t = k / steps;
      const at = (j: 0 | 1) => b[j] + (t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j])))) / 2;
      line.push([at(0), at(1)]);
    }
  }
  return line;
}

function trace(pen: Pen, lines: Spot[][], width: number, color: string) {
  pen.lineCap = pen.lineJoin = "round";
  pen.lineWidth = width;
  pen.strokeStyle = color;
  pen.beginPath();
  for (const line of lines) line.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.stroke();
}

const word = (pen: Pen, { strokes, width }: Word, wider: number, color: string) => trace(pen, strokes.map((stroke) => smooth(stroke)), width + wider, color);

function glow(pen: Pen, color: string, size: number, draw: () => void) {
  pen.shadowColor = color;
  pen.shadowBlur = size;
  draw();
  pen.shadowBlur = 0;
}

function oldTown(pen: Pen, paint: () => void) {
  pen.save();
  pen.font = '900 32px Futura, "Avenir Next", "Arial Black", Arial, sans-serif';
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  pen.lineJoin = "round";
  paint();
  pen.restore();
}

export function drawSignPart(pen: Pen, part: SignPart) {
  if (part === "frame") return drawFrame(pen);
  if (part === "portland" || part === "oregon") {
    const its = part === "portland" ? PORTLAND : OREGON;
    glow(pen, GREEN, 6, () => word(pen, its, 5, GREEN));
    return word(pen, its, 0.5, DARK);
  }
  if (part === "old town") {
    return oldTown(pen, () => {
      pen.strokeStyle = "#ff4438";
      pen.lineWidth = 3;
      glow(pen, "#ff2a20", 12, () => pen.strokeText("OLD TOWN", 247, 403, 206));
    });
  }
  if (part === "nose") {
    pen.fillStyle = "#ff3a2c";
    return glow(pen, "#ff2a20", 26, () => {
      for (let i = 0; i < 2; i++) {
        pen.beginPath();
        pen.arc(...NOSE, 7, 0, Math.PI * 2);
        pen.fill();
      }
    });
  }
  const turn = Number(part.slice(6));
  for (const its of [PORTLAND, OREGON]) {
    glow(pen, "#ffab3d", 10, () => word(pen, its, 0, "#d9701c"));
    for (const stroke of its.strokes) {
      const line = smooth(stroke, BULB_GAP);
      line.forEach(([x, y], i) => {
        const [ax, ay] = line[Math.max(0, i - 1)];
        const [bx, by] = line[Math.min(line.length - 1, i + 1)];
        const long = Math.hypot(bx - ax, by - ay) || 1;
        for (const side of [-1, 1]) {
          const lit = (i + (side > 0 ? 1 : 0)) % CHASE === turn;
          pen.fillStyle = lit ? "#fffbe0" : "#ffd27a";
          pen.beginPath();
          pen.arc(x - ((by - ay) / long) * side * 2.3, y + ((bx - ax) / long) * side * 2.3, lit ? 2 : 1.2, 0, Math.PI * 2);
          pen.fill();
        }
      });
    }
  }
}

/** The sign with its words switched off. Oregon and the stag never go out. */
function drawFrame(pen: Pen) {
  // The scaffolding that holds it up.
  const posts: Spot[][] = [];
  for (let x = 85; x <= 405; x += 40) posts.push([[x, 160 + Math.abs(x - 250) * 0.1], [x, 446]]);
  for (const y of [215, 290, 365, 425]) posts.push([[72, y], [418, y]]);
  for (let x = 85; x < 405; x += 80) posts.push([[x, 425], [x + 40, 365]], [[x + 80, 425], [x + 40, 365]]);
  trace(pen, posts, 2.2, "rgb(43 42 53 / 0.4)");

  // The real one is see-through, but lights need something dark behind them.
  const state = STATE.map((line) => smooth(line));
  pen.fillStyle = "rgb(35 36 62 / 0.78)";
  pen.fill(new Path2D(`M${state.flat().map((spot) => spot.join(" ")).join("L")}Z`));
  trace(pen, state, 10, DARK);
  glow(pen, "#ff8a5c", 5, () => trace(pen, state, 4.5, "#ff9c70"));

  word(pen, PORTLAND, 10, DARK);
  word(pen, OREGON, 10, DARK);
  word(pen, PORTLAND, 0, "#63627a");
  word(pen, OREGON, 0, "#63627a");
  oldTown(pen, () => {
    pen.strokeStyle = DARK;
    pen.lineWidth = 9;
    pen.strokeText("OLD TOWN", 247, 403, 206);
    pen.strokeStyle = "#7c3f43";
    pen.lineWidth = 2.5;
    pen.strokeText("OLD TOWN", 247, 403, 206);
  });

  const antlers = ANTLERS.map((line) => smooth(line));
  trace(pen, antlers, 9, DARK);
  const body = new Path2D(`M${STAG.map((spot) => spot.join(" ")).join("L")}Z`);
  pen.lineWidth = 7;
  pen.strokeStyle = DARK;
  pen.stroke(body);
  pen.fillStyle = "#33496b";
  pen.fill(body);
  pen.save();
  pen.clip(body);
  const stripes = Array.from({ length: 30 }, (_, i): Spot[] => [[170 + i * 9, 195], [270 + i * 9, 45]]);
  trace(pen, stripes, 1.8, "#dff0ff");
  pen.restore();
  glow(pen, "#a9d8ff", 5, () => {
    trace(pen, antlers, 3.5, "#ffffff");
    pen.lineWidth = 2.6;
    pen.strokeStyle = "#ffffff";
    pen.stroke(body);
  });
}

const ROOF = 21; // Meters.
const FOOT: Spot = [247, 446]; // Where the drawing stands on the roof.
// Along the board, from the left of the words to the right: roughly northeast.
const [EAST, SOUTH] = [Math.sin(0.93), -Math.cos(0.93)];

/** The corners of the board on the screen, and a spot in the middle of it in town. */
export function placeSign(view: View): { corners: Corners; middle: [x: number, y: number, up: number] } {
  const [x, y] = toMeters(-122.67052, 45.52338);
  // Much bigger than life, and more so from far away, so it can still be read.
  const scale = Math.min(190, Math.max(50, 105 * view.size)) / SIGN_CELL.width;
  const { left, top, width, height } = SIGN_CELL;
  const spot = (across: number, down: number): [number, number, number] => {
    const along = (across - FOOT[0]) * scale;
    return [x + along * EAST, y + along * SOUTH, ROOF + (FOOT[1] - down) * scale];
  };
  const corners = [[left, top], [left + width, top], [left + width, top + height], [left, top + height]].map(([across, down]): Spot => {
    const at = view.place(...spot(across, down));
    return [at.x, at.y];
  });
  return { corners, middle: spot(FOOT[0], 300) };
}
