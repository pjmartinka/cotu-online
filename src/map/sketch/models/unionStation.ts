// Union Station: red roofs, the clock tower, the round waiting room, and the
// long canopies along the tracks.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const BRICK = rgb("#bd6f56");
const STONE = rgb("#ead7ba");
const ROOF = rgb("#e07c69");
const EDGE = rgb("#bd5a4c");
const DARK = rgb("#574a55");
const GRAY = rgb("#a9b0b8");

// Along the tracks, from the Broadway ramp to Irving Street. The town side is
// on the right, more than 0, and the trains are on the left.
const line = new Axis([-450, -1035], [-385.3, -958.75]);
const spot = (t: number, side: number) => line.at(t, side, 0).slice(0, 2) as Flat;
type Box = [t0: number, t1: number, s0: number, s1: number];

const replaces: Landmark["replaces"] = [
  ...([[60, 27], [52, -8], [-26, 10], [69, 23], [118, 16], [168, 9]] as Flat[]).map(([t, s]) => ({ at: spot(t, s), reach: 12 })),
  ...([[171, 6], [176, 6], [160, 6]] as Flat[]).map(([t, s]) => ({ at: spot(t, s), reach: 8 })),
  { at: [-433.6, -987.8], reach: 9 },
  { at: [-425.4, -1003.5], reach: 5 },
  { at: [-471.5, -1041.2], reach: 5 },
  { at: [-447.3, -976.2], reach: 6 },
];
const clearings: Landmark["clearings"] = [
  { from: spot(-50, 10), to: spot(205, 10), reach: 20 },
  { from: spot(-60, -18), to: spot(215, -18), reach: 16 },
  { from: spot(45, 45), reach: 16 },
];

/** Walls with a row of dark windows for every story, on the two sides that show. */
function block(shapes: Shapes, [t0, t1, s0, s1]: Box, top: number, wall = BRICK, stories = 1) {
  shapes.color = wall;
  shapes.prism(outline(line, t0, t1, s0, s1), 0, top);
  shapes.color = DARK;
  const front = new Axis(spot(t0, s1), spot(t1, s1));
  const end = new Axis(spot(t1, s1), spot(t1, s0));
  for (const side of [front, end]) {
    for (let story = 0; story < stories; story++) {
      const [low, high] = [((story + 0.28) * top) / stories, ((story + 0.8) * top) / stories];
      for (let t = 2.5; t < side.length - 1.5; t += 4) pane(shapes, side, t, 1.8, 0.12, low, high);
    }
  }
}

/** A red roof with its ridge along the tracks. `hip` is how far each end leans in. */
function roof(shapes: Shapes, [t0, t1, s0, s1]: Box, low: number, high: number, hip = 0, over = 1) {
  const middle = (s0 + s1) / 2;
  const [a, b, c, d] = [[t0, s0], [t1, s0], [t1, s1], [t0, s1]].map(([t, s]) => line.at(t + (t === t0 ? -over : over), s + (s === s0 ? -over : over), low));
  const [from, to] = [line.at(t0 - over + hip, middle, high), line.at(t1 + over - hip, middle, high)];
  shapes.color = ROOF;
  shapes.polygon([from, to, b, a], true);
  shapes.polygon([to, from, d, c], true);
  shapes.color = hip ? ROOF : BRICK;
  shapes.polygon([to, c, b], true);
  shapes.polygon([from, a, d], true);
}

function addTower(shapes: Shapes) {
  const [t, s, r] = [69.3, 24, 4.9];
  const box = (grow: number) => outline(line, t - r - grow, t + r + grow, s - r - grow, s + r + grow);
  shapes.color = BRICK;
  shapes.prism(box(0), 0, 40);
  // Pale stone between brick corners, with narrow windows.
  const faces = [new Axis(spot(t - r, s + r), spot(t + r, s + r)), new Axis(spot(t + r, s + r), spot(t + r, s - r))];
  for (const face of faces) {
    const on = (color: number[], wide: number, low: number, high: number, out: number) => {
      shapes.color = color;
      pane(shapes, face, r, wide, out, low, high);
    };
    on(STONE, 6.4, 11, 25, 0.1);
    on(STONE, 6.4, 27, 38, 0.1);
    for (const low of [13, 19, 30]) on(DARK, 1.8, low, low + 4, 0.2);
    // The clock, a good bit bigger than life, under the band with the sign.
    const middle = 42.5;
    on(BRICK, r * 2 + 1.2, 39, 47, 0.7);
    const disc = (radius: number, out: number) =>
      Array.from({ length: 20 }, (_, i) => face.at(r + Math.cos((i / 20) * Math.PI * 2) * radius, out, middle + Math.sin((i / 20) * Math.PI * 2) * radius));
    shapes.color = DARK;
    shapes.polygon(disc(3.7, 0.8), true);
    shapes.color = rgb("#fffaf0");
    shapes.polygon(disc(3.1, 0.9), true);
    shapes.color = DARK;
    shapes.newPart();
    shapes.beam(face.at(r, 1, middle), face.at(r, 1, middle + 2.4), 0.45);
    shapes.beam(face.at(r, 1, middle), face.at(r + 1.6, 1, middle + 0.9), 0.45);
  }
  shapes.color = BRICK;
  shapes.prism(box(0.5), 40, 47);
  shapes.color = DARK;
  shapes.prism(box(1), 47, 50.5);
  // The neon letters are too small to read from up here.
  shapes.color = rgb("#ffd27a");
  shapes.newPart();
  for (const face of faces) {
    for (let i = 0; i < 7; i++) {
      const at = r * 2 * ((i + 0.5) / 7);
      shapes.beam(face.at(at, 1.15, 47.8), face.at(at, 1.15, 49.8), 0.6);
    }
  }
  shapes.color = ROOF;
  shapes.prism(box(2), 50.5, 60, 0.04);
  shapes.newPart();
  shapes.beam(line.at(t, s, 59), line.at(t, s, 63), 0.4);
}

/** The round waiting room, with the red awning that wraps around it. */
function addRoundRoom(shapes: Shapes) {
  const [t, s, r] = [45, 39, 10.5];
  const ring = (radius: number, z: number, back: number): Vec[] => [
    line.at(t - radius, back, z),
    line.at(t + radius, back, z),
    ...Array.from({ length: 13 }, (_, i) => line.at(t + Math.cos((i / 12) * Math.PI) * radius, s + Math.sin((i / 12) * Math.PI) * radius, z)),
  ];
  shapes.color = STONE;
  shapes.loft([ring(r, 0, 18), ring(r, 11, 18)]);
  shapes.color = BRICK;
  shapes.loft([ring(r + 0.3, 9.6, 18), ring(r + 0.3, 11, 18)]);
  shapes.loft([ring(r + 0.3, 4.6, 18), ring(r + 0.3, 5.6, 18)]);
  shapes.color = DARK;
  for (let i = 0; i < 9; i++) {
    const at = (turn: number, z: number) => {
      const angle = ((i + 0.5) / 9) * Math.PI + turn;
      return line.at(t + Math.cos(angle) * (r + 0.15), s + Math.sin(angle) * (r + 0.15), z);
    };
    shapes.polygon([at(-0.09, 9), at(0.09, 9), at(0.09, 6.2), at(-0.09, 6.2)], true);
  }
  // Half a cone on the round end, running into a plain gable.
  const [peak, tip] = [line.at(t, 14, 19), line.at(t, s, 19)];
  const eave = ring(r + 1.2, 11, 14);
  shapes.color = ROOF;
  shapes.newPart();
  shapes.polygon([peak, tip, eave[eave.length - 1], eave[0]]);
  shapes.polygon([tip, peak, eave[1], eave[2]]);
  for (let i = 3; i < eave.length; i++) shapes.polygon([tip, eave[i - 1], eave[i]]);

  const awning = ([
    [82, 20], [87, 31.6], [73.5, 32], [65, 42], [60, 43], [57, 49], [52, 53.5], [45.5, 55], [39, 54], [33, 51], [21, 47.5], [3, 47.5], [3, 43.5], [33, 43.5], [33, 20],
  ] as Flat[]).map(([a, b]) => spot(a, b));
  shapes.color = ROOF;
  shapes.prism(awning, 4.2, 5);
  shapes.color = EDGE;
  shapes.newPart();
  for (const [a, b] of [[80, 30.8], [73.5, 31], [65, 41], [56.5, 48], [45.5, 54], [38.5, 53], [28, 49], [16, 46.8], [5, 46.8]]) shapes.beam(line.at(a, b, 0), line.at(a, b, 4.2), 0.5);
}

/** Red roofs on posts, along the platforms and past the footbridge. */
function addPlatforms(shapes: Shapes) {
  for (const s of [-12.2, -24.4]) {
    const pieces: Flat[] = [[-150, 36], [54, 208]];
    for (const [t0, t1] of pieces) {
      shapes.color = EDGE;
      shapes.prism(outline(line, t0, t1, s - 2.6, s + 2.6), 4, 4.5);
      roof(shapes, [t0, t1, s - 2.6, s + 2.6], 4.5, 5.6, 0, 0.2);
      shapes.color = DARK;
      shapes.newPart();
      for (let t = t0 + 3; t < t1; t += 13) shapes.beam(line.at(t, s, 0), line.at(t, s, 4), 0.5);
    }
  }
  // The covered way across the tracks, behind the tower.
  shapes.color = BRICK;
  shapes.prism(outline(line, 36, 54, -28, 3), 5.4, 8);
  const [low, high] = [8, 14.5];
  const at = (t: number, s: number, z: number) => line.at(t, s, z);
  shapes.color = ROOF;
  shapes.polygon([at(45, 6, high), at(45, -29, high), at(55, -29, low), at(55, 6, low)], true);
  shapes.polygon([at(45, -29, high), at(45, 6, high), at(35, 6, low), at(35, -29, low)], true);
  shapes.color = BRICK;
  shapes.polygon([at(45, -28, high), at(36, -28, low), at(54, -28, low)], true);
  shapes.color = DARK;
  shapes.newPart();
  for (const t of [37, 53]) for (const s of [-27, -14.5, -1]) shapes.beam(at(t, s, 0), at(t, s, 5.4), 0.7);
}

/** The footbridge over the tracks, on its thin steel arch. */
function addFootbridge(shapes: Shapes) {
  const over = new Axis([-376.9, -915.2], [-300, -954.1]);
  const deck = 8.6;
  shapes.color = rgb("#d6d4cc");
  shapes.prism(outline(over, 0, over.length, -1.8, 1.8), deck - 0.8, deck);
  shapes.color = GRAY;
  shapes.newPart();
  const [from, to] = [16, 62];
  const arch = (t: number) => deck + 1.2 + 6.5 * (1 - ((2 * (t - from)) / (to - from) - 1) ** 2);
  for (const s of [-1.9, 1.9]) {
    shapes.beam(over.at(0, s, deck + 1.2), over.at(over.length, s, deck + 1.2), 0.3);
    for (let i = 0; i < 10; i++) {
      const [a, b] = [from + ((to - from) * i) / 10, from + ((to - from) * (i + 1)) / 10];
      shapes.beam(over.at(a, s, arch(a)), over.at(b, s, arch(b)), 0.6);
      shapes.beam(over.at(b, s, deck), over.at(b, s, arch(b)), 0.3);
    }
  }
  for (const t of [15, 63]) shapes.beam(over.at(t, 0, 0), over.at(t, 0, deck - 0.8), 1.4);
  // An elevator at each end.
  for (const t of [-2, over.length + 2]) {
    shapes.color = rgb("#6f7a84");
    shapes.prism(outline(over, t - 2.2, t + 2.2, -2.4, 2.4), 0, deck + 3.4);
    shapes.color = rgb("#e6e9ec");
    shapes.prism(outline(over, t - 2.6, t + 2.6, -2.8, 2.8), deck + 3.4, deck + 4);
  }
}

function chimney(shapes: Shapes, t: number, s: number, top: number) {
  shapes.color = BRICK;
  shapes.prism(outline(line, t - 1.4, t + 1.4, s - 1.4, s + 1.4), 0, top);
  shapes.color = STONE;
  shapes.prism(outline(line, t - 1.8, t + 1.8, s - 1.8, s + 1.8), top - 3, top - 2);
  shapes.color = DARK;
  shapes.prism(outline(line, t - 1.7, t + 1.7, s - 1.7, s + 1.7), top, top + 1);
}

function addUnionStation(shapes: Shapes) {
  // The old baggage shed up against the ramp, and the wings next to it.
  block(shapes, [-44, -9, 1, 19], 5, rgb("#a8655a"));
  shapes.color = rgb("#b9756c");
  shapes.prism(outline(line, -45, -8, 0, 20), 5, 5.8);
  block(shapes, [-25, -9, 21, 37], 6);
  roof(shapes, [-25, -9, 21, 37], 6, 12, 5);
  block(shapes, [-8, 33, 22, 43], 6);
  shapes.color = rgb("#8d99a6");
  shapes.prism(outline(line, -8, 32, 23, 42.5), 6, 6.4);
  shapes.color = rgb("#cfdde6");
  for (const [t, s] of [[4, 28], [4, 36], [18, 28], [18, 36]]) shapes.prism(outline(line, t, t + 5, s, s + 3), 6.4, 7.2);

  // The long hall along the tracks, with a row of dormers.
  block(shapes, [-8, 84, 4, 20], 10, STONE, 2);
  roof(shapes, [-8, 84, 4, 20], 10, 18);
  for (let t = -2; t < 33; t += 6) {
    shapes.color = STONE;
    shapes.prism(outline(line, t, t + 3, 16, 19.6), 11, 14);
    shapes.color = ROOF;
    shapes.prism(outline(line, t - 0.5, t + 3.5, 15.4, 20.2), 14, 16.5, 0.05);
  }
  addRoundRoom(shapes);
  addTower(shapes);

  // The taller wing at the south end, then the low bits it trails off in.
  block(shapes, [86, 97, 4, 31], 14, BRICK, 3);
  roof(shapes, [86, 97, 4, 31], 14, 21, 5.9, 1.6);
  block(shapes, [95, 117, 7, 26], 13, BRICK, 3);
  roof(shapes, [95, 117, 7, 26], 13, 22, 8, 1.4);
  block(shapes, [117, 131, 9, 27], 5);
  roof(shapes, [117, 131, 9, 27], 5, 9, 6);
  chimney(shapes, 119.5, 16, 29);
  shapes.color = BRICK;
  shapes.turned(spot(112, 28), [[6, 0], [6, 6]], 20);
  shapes.color = GRAY;
  shapes.turned(spot(112, 28), [[5.4, 6], [0.01, 6.3]], 20);
  shapes.color = rgb("#2f8f86");
  shapes.prism(outline(line, 98, 102.5, 32, 47), 2.8, 4);
  shapes.newPart();
  for (const s of [33, 40, 46]) shapes.beam(line.at(100, s, 0), line.at(100, s, 2.8), 0.6);

  // The little building down the tracks, round at one end.
  block(shapes, [152, 184, 0, 12], 6);
  roof(shapes, [152, 167, -1.5, 13.5], 6, 13, 6);
  roof(shapes, [166, 184, 0, 12], 6, 11, 0);
  shapes.color = BRICK;
  shapes.turned(spot(184, 6), [[6, 0], [6, 6]], 20);
  shapes.color = ROOF;
  shapes.turned(spot(184.5, 6), [[7.1, 6], [0.01, 11.1]], 20);
  chimney(shapes, 169, 12.6, 25);

  addPlatforms(shapes);
  addFootbridge(shapes);
}

export const unionStation: Landmark = { add: addUnionStation, replaces, clearings };
