// The Grotto: a chapel in a cave at the foot of a cliff, with an elevator up to the gardens.
// In life the cliff faces north, where we'd only see the back of it. So here it's turned
// around and stands on the far side of the plaza.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { figure } from "./figure";
import { addBush } from "./gardens";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, pane } from "./Shapes";

const ROCK = ["#b9aca6", "#a99b97", "#c6b9ae", "#9d9192", "#b3a79b", "#ada0a0"].map(rgb);
const MOSS = ["#a3ad68", "#8f9f58"].map(rgb);
const LAWN = rgb("#a9c957");
const BUSHES = ["#6f9a45", "#5f8b3f", "#86ab4f"].map(rgb);
const BLOOMS = ["#d9679a", "#f0a3bf", "#c4528f"].map(rgb);
const FIR = ["#3f7f55", "#357049", "#4b8a58"].map(rgb);
const TRUNK = rgb("#8a6a4e");
const CAVE = rgb("#6d5a55");
const DEEP = rgb("#3f3539");
const STONE = rgb("#9c8a78");
const MARBLE = rgb("#fdfbf4");
const FLAME = rgb("#ffcf5c");
const PAVING = rgb("#dcd3c8");
const STEP = rgb("#c9c0b2");
const BENCH = rgb("#2f7562");
const CONCRETE = rgb("#d9d1c1");
const RIB = rgb("#beb4a2");
const TEAL = rgb("#3f9189");
const WALL = rgb("#cbb9a0");
const PANEL = rgb("#e6dccb");
const ROOF = rgb("#8f9299");
const GRANITE = rgb("#6f6a72");

/** How tall the cliff is, from west to east. In life it's 34 meters. */
const SKYLINE: Flat[] = [[7714, 0], [7721, 11], [7730, 22], [7742, 30], [7758, 32], [7800, 31], [7822, 29], [7834, 19], [7843, 8], [7849, 0]];
const BACK = -3707;
const CAVE_X = 7757;
const FOOT = -3687;

const between = (list: Flat[], x: number) => {
  const i = Math.max(1, list.findIndex(([at]) => at >= x));
  const [[x0, v0], [x1, v1]] = [list[i - 1], list[i]];
  return v0 + ((v1 - v0) * (x - x0)) / (x1 - x0);
};
/** The same made-up roughness every time. */
const rough = (a: number, b: number) => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

const LEVELS = [0, 0.2, 0.42, 0.66, 0.86, 1];
const COLUMNS = 20;
/** A corner of the rock. It leans back a little toward the top, and is flat around the cave. */
function corner(i: number, level: number): Vec {
  const [from, to] = [SKYLINE[0][0], SKYLINE[SKYLINE.length - 1][0]];
  const edge = i === 0 || i === COLUMNS;
  const x = from + ((to - from) * (i + (edge ? 0 : (rough(i, level) - 0.5) * 0.7))) / COLUMNS;
  const t = LEVELS[level];
  const near = Math.min(1, Math.max(0, (Math.abs(x - CAVE_X) - 6) / 8 + Math.max(0, t - 0.5) * 2));
  // It curves around the plaza.
  const bow = Math.max(0, Math.abs(x - CAVE_X - 8) - 22) * 0.1;
  const out = (rough(i + 40, level + 7) - 0.35) * 4.2 * near * (level === LEVELS.length - 1 ? 0.5 : 1);
  const z = between(SKYLINE, x) * (t + (level > 0 && level < LEVELS.length - 1 ? (rough(i + 9, level + 3) - 0.5) * 0.12 * near : 0));
  return [x, FOOT - t * 3.4 + bow + out, z];
}

function addCliff(shapes: Shapes) {
  for (let i = 0; i < COLUMNS; i++) {
    for (let level = 1; level < LEVELS.length; level++) {
      const [a, b, c, d] = [corner(i, level), corner(i + 1, level), corner(i + 1, level - 1), corner(i, level - 1)];
      if (a[2] < 0.3 && b[2] < 0.3) continue;
      const pick = rough(i + 3, level * 5);
      shapes.color = level > 2 && pick > 0.84 ? MOSS[i % 2] : ROCK[Math.floor(pick * 97) % ROCK.length];
      // Two flat pieces, split one way or the other.
      const pieces = rough(i, level + 20) > 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
      pieces.forEach((piece, k) => {
        if (k) shapes.color = shapes.color.map((value) => value * 0.95);
        shapes.polygon(piece, k === 0 || rough(i + 5, level) > 0.55);
      });
    }
  }
  const top = LEVELS.length - 1;
  shapes.color = LAWN;
  shapes.newPart();
  for (let i = 0; i < COLUMNS; i++) {
    const [a, b] = [corner(i, top), corner(i + 1, top)];
    shapes.polygon([[a[0], BACK, a[2]], [b[0], BACK, b[2]], b, a]);
  }
}

/** A fir, for the top of the cliff. The map's own trees all stand on the ground. */
function addFir(shapes: Shapes, [x, y]: Flat, floor: number, tall: number, color: number[]) {
  shapes.color = TRUNK;
  shapes.turned([x, y], [[0.35, floor - 0.5], [0.3, floor + tall * 0.25]], 6);
  shapes.color = color;
  for (const [low, high, wide] of [[0.14, 0.52, 0.24], [0.36, 0.76, 0.18], [0.6, 1, 0.12]]) {
    shapes.turned([x, y], [[wide * tall, floor + low * tall], [0.01, floor + high * tall]], 9);
  }
}

function addTop(shapes: Shapes) {
  const firs: [x: number, y: number, tall: number][] = [
    [7733, -3700, 10], [7741, -3703, 13], [7749, -3698, 11], [7756, -3704, 15], [7764, -3699, 12], [7771, -3704, 14], [7795, -3704, 13], [7801, -3700, 10], [7829, -3702, 12], [7836, -3701, 9],
  ];
  firs.forEach(([x, y, tall], i) => addFir(shapes, [x, y], between(SKYLINE, x), tall, FIR[i % FIR.length]));
  for (const [x, y, r, k] of [[7745, -3694.5, 1.5, 0], [7752, -3694, 1.2, 1], [7768, -3694.5, 1.4, 0], [7776, -3695, 1.2, 1], [7799, -3695, 1.4, 0]]) {
    addBush(shapes, [x, y], r, k ? BLOOMS[x % 3] : BUSHES[x % 3], true, between(SKYLINE, x));
  }
}

/** An arch on the rock, this far out from it. */
function arch(wide: number, tall: number, y: number, wobble = 0): Vec[] {
  const points = 13;
  return Array.from({ length: points }, (_, i): Vec => {
    const angle = Math.PI * (1 - i / (points - 1));
    const more = 1 + (rough(i, tall) - 0.5) * wobble;
    const up = Math.sin(angle) ** 0.7 * tall * more;
    // It leans with the rock.
    return [CAVE_X + Math.cos(angle) * wide * more, y - up * 0.125, up];
  });
}

function addCave(shapes: Shapes) {
  for (const [color, wide, tall, y, wobble] of [[CAVE, 7.2, 12, FOOT + 0.7, 0.16], [DEEP, 5.6, 10, FOOT + 0.85, 0.12]] as const) {
    shapes.color = color;
    shapes.polygon(arch(wide, tall, y, wobble), true);
  }
  // Ferns around the mouth.
  for (const [x, z, r] of [[-7, 7, 0.9], [-5.8, 10, 0.8], [6.6, 8.6, 1], [7.4, 5, 0.9], [3.6, 11.6, 0.7]]) addBush(shapes, [CAVE_X + x, FOOT + 0.6 - z * 0.125], r, BUSHES[2], true, z);

  // Steps up to it, and three stands of piled stone: an angel on each side and the Pietà in the middle.
  shapes.color = STEP;
  for (let i = 0; i < 3; i++) shapes.prism([[CAVE_X - 6 + i * 0.3, FOOT], [CAVE_X + 6 - i * 0.3, FOOT], [CAVE_X + 6 - i * 0.3, FOOT + 7 - i * 1.1], [CAVE_X - 6 + i * 0.3, FOOT + 7 - i * 1.1]], 0, 0.5 * (i + 1));
  const stand = (x: number, y: number, r: number, top: number) => {
    shapes.color = STONE;
    shapes.turned([x, y], [[r, 1.4], [r * 1.05, top * 0.6], [r * 0.72, top], [0.01, top]], 8);
  };
  stand(CAVE_X, FOOT + 1.8, 1.7, 4);
  for (const side of [-1, 1]) {
    stand(CAVE_X + side * 3.9, FOOT + 1.9, 1, 3);
    const { body } = figure([CAVE_X + side * 3.9, FOOT + 1.9], [0.3, 1], 1.1, 3);
    body(shapes, rgb("#c0a888"), [[0.3, 0.25, 0], [0.24, 0.2, 0.9], [0.27, 0.18, 1.4], [0.09, 0.09, 1.5], [0.14, 0.15, 1.7], [0.02, 0.02, 1.9]]);
    for (let i = -1; i <= 1; i++) {
      shapes.color = FLAME;
      shapes.turned([CAVE_X + side * 3.9 + i * 0.7, FOOT + 3.3], [[0.18, 2], [0.24, 2.5], [0.01, 3.2]], 6);
    }
  }
  addPieta(shapes, [CAVE_X, FOOT + 1.8], 4);

  // The altar, with flowers on it.
  shapes.color = MARBLE;
  shapes.prism([[CAVE_X - 1.5, FOOT + 4.3], [CAVE_X + 1.5, FOOT + 4.3], [CAVE_X + 1.5, FOOT + 5.3], [CAVE_X - 1.5, FOOT + 5.3]], 1.5, 2.7);
  for (const [i, color] of ["#e4577b", "#f6cf5b", "#e4577b"].entries()) addBush(shapes, [CAVE_X - 1 + i, FOOT + 4.8], 0.32, rgb(color), true, 2.7);
}

/** Mary holding her son, in white marble. About twice life size. */
function addPieta(shapes: Shapes, at: Flat, floor: number) {
  const { at: spot, body } = figure(at, [0.3, 1], 1.9, floor);
  body(shapes, MARBLE, [[0.72, 0.5, 0], [0.66, 0.52, 0.45], [0.5, 0.4, 0.75], [0.33, 0.24, 1], [0.3, 0.2, 1.25], [0.1, 0.1, 1.36]]);
  body(shapes, MARBLE, [[0.1, 0.1, 1.32], [0.19, 0.2, 1.45], [0.19, 0.2, 1.6], [0.08, 0.1, 1.72]]);
  shapes.newPart();
  shapes.beam(spot(0.62, 0.42, 0.95), spot(-0.3, 0.5, 0.72), 0.5);
  shapes.beam(spot(-0.3, 0.5, 0.72), spot(-0.72, 0.5, 0.2), 0.36);
  shapes.beam(spot(0.6, 0.42, 0.96), spot(0.82, 0.42, 1.08), 0.42);
}

function addPlaza(shapes: Shapes) {
  // The plaza's own edge in the map data, filled out to the foot of the cliff.
  shapes.color = PAVING;
  shapes.polygon(
    ([[7722, -3686], [7800, -3686], [7800, -3662], [7802.6, -3655.2], [7789.6, -3655], [7776, -3652], [7765, -3649.8], [7740, -3650.5], [7727.3, -3653], [7722.3, -3666.5]] as Flat[]).map(([x, y]): Vec => [x, y, 0.06]),
    true,
  );
  for (const side of [-1, 1]) {
    for (let row = 0; row < 7; row++) {
      const [x0, x1, y] = [CAVE_X + side * 2.4, CAVE_X + side * 13, FOOT + 11.5 + row * 3];
      const [a, b] = [Math.min(x0, x1), Math.max(x0, x1)];
      shapes.color = BENCH;
      shapes.prism([[a, y], [b, y], [b, y + 1], [a, y + 1]], 0.5, 0.9);
      shapes.prism([[a, y + 0.95], [b, y + 0.95], [b, y + 1.25], [a, y + 1.25]], 0.7, 1.8);
    }
  }
  // Two little roofs over the candles.
  for (const x of [CAVE_X - 11, CAVE_X + 11]) {
    shapes.color = rgb("#b5483f");
    shapes.prism([[x - 1.6, FOOT + 4.4], [x + 1.6, FOOT + 4.4], [x + 1.6, FOOT + 5.6], [x - 1.6, FOOT + 5.6]], 0.6, 1.8);
    shapes.color = DEEP;
    shapes.prism([[x - 2.3, FOOT + 3.6], [x + 2.3, FOOT + 3.6], [x + 2.3, FOOT + 6.2], [x - 2.3, FOOT + 6.2]], 2.6, 3.5, 0.3);
  }
  for (const [x, y, r] of [[7722, -3683, 2], [7727, -3685, 1.7], [7733, -3684.5, 1.8], [7739, -3684.5, 1.5], [7775, -3684, 1.5], [7794, -3683.5, 1.7], [7720, -3673, 1.8], [7721, -3664, 1.6], [7726, -3656, 1.6], [7737, -3649, 1.5], [7749, -3648, 1.7], [7762, -3647.5, 1.5], [7779, -3650, 1.6], [7790, -3652.5, 1.5]]) {
    addBush(shapes, [x, y], r, Math.round(x + y) % 3 ? BUSHES[Math.abs(Math.round(y)) % 3] : BLOOMS[Math.round(x) % 3]);
  }
}

/** The elevator: a bare concrete shaft up against the rock, with one tall thin window. */
function addElevator(shapes: Shapes) {
  const [x0, x1, y0, y1] = [7782.5, 7788.5, -3693, -3682.5];
  const TOP = 35.5;
  const box = (a: number, b: number, c: number, d: number): Flat[] => [[a, c], [b, c], [b, d], [a, d]];
  shapes.color = CONCRETE;
  shapes.prism(box(x0, x1, y0, y1), 0, TOP);
  shapes.color = RIB;
  for (const x of [x0 - 0.3, x1 - 1]) shapes.prism(box(x, x + 1.3, y1 - 1, y1 + 0.5), 0, TOP + 0.4);
  shapes.color = CONCRETE;
  shapes.prism(box(x0 - 0.6, x1 + 0.6, y0, y1 + 0.8), TOP, TOP + 1);
  const front = new Axis([x0, y1], [x1, y1]);
  shapes.color = TEAL;
  pane(shapes, front, 3, 1.2, 0.12, 6, 30);
  shapes.color = DEEP;
  pane(shapes, front, 3, 2.2, 0.12, 0, 3.4);
}

/** The glass chapel at the edge of the cliff, shaped like a kite. */
function addMeditationChapel(shapes: Shapes) {
  const here = new Axis([7812, -3697], [7815, -3690]); // Out from the cliff, toward us.
  const at = (t: number, side: number) => here.at(t, side, 0).slice(0, 2) as Flat;
  // Both walls that face the view curve in.
  const kite = (big: number): Flat[] => [at(-7 * big, 0), at(2 * big, -11 * big), at(4.6 * big, -5.4 * big), at(8.6 * big, 0), at(4.6 * big, 5.4 * big), at(2 * big, 11 * big)];
  shapes.color = GRANITE;
  shapes.prism([at(-2, -3), at(5, -3), at(7, 0), at(5, 3), at(-2, 3)], 0, 28);
  shapes.prism(kite(1), 28, 30.5);
  shapes.color = rgb("#f3efe6");
  shapes.windows = "lobby";
  shapes.prism(kite(0.96), 30.5, 37.5);
  shapes.windows = undefined;
  shapes.color = rgb("#dfe2e4");
  shapes.prism(kite(1.1), 37.5, 38.3);
}

/** The Chapel of Mary, on its outline in the map data. */
function addChapel(shapes: Shapes) {
  const WALLS = 7.5;
  const ring: Flat[] = [[7800.4, -3674.6], [7826, -3676.4], [7825, -3661.6], [7801.6, -3660.4]];
  shapes.color = WALL;
  shapes.prism(ring, 0, WALLS);
  // A hipped roof.
  const eaves = ring.map(([x, y]): Vec => [x + Math.sign(x - 7813) * 0.9, y + Math.sign(y + 3668) * 0.9, WALLS]);
  const ridge: Vec[] = [[7808.5, -3667.9, WALLS + 4.6], [7817.5, -3668.5, WALLS + 4.6]];
  shapes.color = ROOF;
  shapes.polygon([eaves[0], eaves[1], ridge[1], ridge[0]], true);
  shapes.polygon([eaves[1], eaves[2], ridge[1]], true);
  shapes.polygon([eaves[2], eaves[3], ridge[0], ridge[1]], true);
  shapes.polygon([eaves[3], eaves[0], ridge[0]], true);
  // The round end.
  shapes.color = WALL;
  shapes.turned([7826, -3672], [[6, 0], [6, 5.6]], 16);
  shapes.color = ROOF;
  shapes.turned([7826, -3672], [[6.5, 5.6], [0.01, 8]], 16);
  // The tower, pale on top, with a cross.
  const tower = (more: number): Flat[] => [[7819 - more, -3684 - more], [7827 + more, -3684 - more], [7827 + more, -3676 + more], [7819 - more, -3676 + more]];
  shapes.color = WALL;
  shapes.prism(tower(0), 0, 13);
  shapes.color = PANEL;
  shapes.prism(tower(0.3), 13, 17.5);
  shapes.color = ROOF;
  shapes.prism(tower(0.9), 17.5, 19, 0.6);
  shapes.color = rgb("#b98f4d");
  shapes.newPart();
  shapes.beam([7823, -3680, 18.8], [7823, -3680, 24], 0.5);
  shapes.beam([7821.4, -3680, 22.4], [7824.6, -3680, 22.4], 0.5);
  const south = new Axis([7801.6, -3660.4], [7825, -3661.6]);
  shapes.color = DEEP;
  for (let t = 3; t < 22; t += 3.5) pane(shapes, south, t, 1.3, 0.12, 2, 5.6);
  const face = new Axis([7819, -3676], [7827, -3676]);
  pane(shapes, face, 4, 1.8, 0.45, 14.4, 16.4);
}

function addGrotto(shapes: Shapes) {
  shapes.ownInk = true;
  addPlaza(shapes);
  addCliff(shapes);
  addTop(shapes);
  addCave(shapes);
  addElevator(shapes);
  addMeditationChapel(shapes);
  addChapel(shapes);
  shapes.ownInk = false;
}

export const grotto: Landmark = {
  add: addGrotto,
  // Everything that's in the model, and the real elevator and glass chapel, which moved.
  replaces: [
    { at: [7780, -3684.5], reach: 9 },
    { at: [7816.5, -3672.4], reach: 7 },
    { at: [7808.5, -3679.7], reach: 7 },
    { at: [7742, -3680], reach: 5 },
    { at: [7798, -3642], reach: 5 },
    { at: [7845, -3636], reach: 9 },
  ],
  clearings: [
    { from: [7728, -3680], to: [7838, -3680], reach: 28 },
    // The near side, where tall firs would hide the cave.
    { from: [7748, -3652], to: [7836, -3650], reach: 30 },
  ],
};
