// Pioneer Courthouse Square: the brick floor, the steps curving around one corner of it,
// the fountain you can walk through, the columns (one broke), the Weather Machine and the
// man with the umbrella. People can stand on the steps, so `terraceAt` says how high they are.
// The water in the fountain moves, in src/traffic/falls.ts.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { figure } from "./figure";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

// Everything is measured from near the middle of the block: u runs along Morrison toward
// the river, and v from Morrison toward Yamhill.
const TILT = (20.8 * Math.PI) / 180;
const MIDDLE: Flat = [-627.17, 141.22];
const line = new Axis(MIDDLE, [MIDDLE[0] + Math.cos(TILT), MIDDLE[1] + Math.sin(TILT)]);
const spot = (u: number, v: number) => line.at(u, v, 0).slice(0, 2) as Flat;
const box = (u: Flat, v: Flat) => outline(line, u[0], u[1], v[0], v[1]);

const BRICK = rgb("#c9836b");
const PALE_BRICK = rgb("#d6967d");
const STEP = [rgb("#dba089"), rgb("#bd755d")];
const SEAM = rgb("#bb7560");
const STONE = rgb("#eee3cf");
const CAPITAL = rgb("#f7efe0");
const WATER = rgb("#86c5d3");
const FALL = rgb("#d3edf4");
const GLASS = rgb("#50758a");
const FRAME = rgb("#f4f1e8");
const IRON = rgb("#4b4a57");
const BRONZE = rgb("#7d6a55");
const COPPER = rgb("#6aa79c");
const GOLD = rgb("#f2b632");
const STEEL = rgb("#d5dde2");

// The block slopes in life. Here the street is flat, so the corner by Broadway and Yamhill is a low terrace.
const HIGH = 1.8;
const BACK = -31; // Its edge toward Broadway, before it slopes down to the sidewalk.
const FRONT = 33; // And toward Yamhill.
const SLOPE = 4;
const NORTH = -21;
const EAST = -13; // The wall beside the floor, below the glass building.

/** The steps: part of a circle, with a landing halfway up. */
const ROUND: Flat = [-0.7, 4.3];
const [FROM, TO] = [52, 152].map((degrees) => (degrees * Math.PI) / 180);
const TREADS = [16.4, 17.4, 18.4, 19.4, 21.7, 22.7, 23.7, 24.7]; // Where each one starts. In life there are about two dozen.
const OUTER = TREADS[TREADS.length - 1];
const RISE = HIGH / TREADS.length;

const around = (turn: number, r: number): Flat => [ROUND[0] + Math.cos(turn) * r, ROUND[1] + Math.sin(turn) * r];
/** From the middle of the steps, straight out to the edge of the terrace. */
const edgeAt = (turn: number) => {
  const reach = Math.min((FRONT - ROUND[1]) / Math.sin(turn), Math.cos(turn) < 0 ? (BACK - ROUND[0]) / Math.cos(turn) : Infinity);
  return around(turn, reach);
};
const RAMP = 7; // Past the last step, the terrace comes down toward Sixth.

/** How high the steps or the terrace are here. Nothing on the floor, or anywhere else. */
export function terraceAt(p: Flat): number | undefined {
  const [u, v] = line.measure(p);
  if (u < BACK - SLOPE || u > 30 || v < NORTH || v > FRONT + SLOPE) return undefined;
  if (Math.hypot(u - FOUNTAIN[0], v - FOUNTAIN[1]) < 6.6) return undefined;
  const down = Math.max(0, (BACK - u) / SLOPE, (v - FRONT) / SLOPE);
  const sloping = HIGH * Math.max(0, 1 - down);
  if (v < FOUNTAIN[1]) return u < (v < 0.4 ? EAST : FOUNTAIN[0]) ? sloping : undefined;
  const r = Math.hypot(u - ROUND[0], v - ROUND[1]);
  const turn = Math.atan2(v - ROUND[1], u - ROUND[0]);
  if (turn < FROM) {
    const past = (u - ROUND[0] - (v - ROUND[1]) / Math.tan(FROM)) / RAMP;
    return v > around(FROM, OUTER)[1] && past < 1 ? sloping * (1 - past) : undefined;
  }
  if (r < TREADS[0]) return undefined;
  return turn > TO ? sloping : Math.min(sloping, TREADS.filter((from) => from <= r).length * RISE);
}

/** Good places to sit and watch everybody. */
export const seats: Flat[] = [[70, 20.5], [95, 22.2], [118, 20.5], [135, 18.9]].map(([degrees, r]) => spot(...around((degrees * Math.PI) / 180, r)));

function addFloor(shapes: Shapes) {
  shapes.color = BRICK;
  shapes.polygon(box([-35.5, 31.3], [-26, 39.4]).map(([x, y]): Vec => [x, y, 0.06]), true);
  // The pattern in the bricks.
  shapes.color = SEAM;
  shapes.newPart();
  const z = 0.1;
  for (let u = -4.5; u < 28; u += 7.9) shapes.beam(line.at(u, -22, z), line.at(u, 20, z), 0.16);
  for (let v = -19.4; v < 20; v += 7.9) shapes.beam(line.at(v < 0 ? -12 : -4.5, v, z), line.at(27, v, z), 0.16);
  // The echo chamber: stand in the middle and talk, and only you can hear it ring.
  for (const r of [1.2, 2.6, 4]) {
    for (let i = 0; i < 18; i++) {
      const at = (k: number) => line.at(-8.2 + Math.cos((k / 9) * Math.PI) * r, -15.8 + Math.sin((k / 9) * Math.PI) * r, z);
      shapes.beam(at(i), at(i + 1), 0.16);
    }
  }
}

function addTerrace(shapes: Shapes) {
  const top = (points: Flat[]) => shapes.polygon(points.map(([u, v]) => line.at(u, v, HIGH)));
  const corner = Math.atan2(FRONT - ROUND[1], BACK - ROUND[0]);
  const parts = 14;
  const turns = [...Array.from({ length: parts + 1 }, (_, i) => FROM + ((TO - FROM) * i) / parts), corner].sort((a, b) => a - b);
  shapes.color = PALE_BRICK;
  shapes.newPart();
  top([[BACK, NORTH], [EAST, NORTH], [EAST, 0.4], [BACK, 0.4]]);
  top([[BACK, 0.4], [-21, 0.4], around(TO, OUTER), edgeAt(TO)]);
  for (let i = 1; i < turns.length; i++) top([around(turns[i], OUTER), around(turns[i - 1], OUTER), edgeAt(turns[i - 1]), edgeAt(turns[i])]);

  const wall = (a: Flat, b: Flat, low = 0) => shapes.polygon([line.at(...a, HIGH), line.at(...b, HIGH), line.at(...b, low), line.at(...a, low)], true);
  shapes.color = BRICK;
  wall([EAST, NORTH], [EAST, 0.4]);
  wall([EAST, 0.4], [-21, 0.4]);
  wall([BACK, NORTH], [EAST, NORTH]);
  const [tip, end] = [around(FROM, OUTER), edgeAt(FROM)];
  const slope = (...points: [u: number, v: number, z: number][]) => shapes.polygon(points.map((p) => line.at(...p)), true);
  slope([BACK, FRONT, HIGH], [end[0], FRONT, HIGH], [end[0], FRONT + SLOPE, 0.06], [BACK - SLOPE, FRONT + SLOPE, 0.06]);
  slope([BACK, NORTH, HIGH], [BACK, FRONT, HIGH], [BACK - SLOPE, FRONT + SLOPE, 0.06], [BACK - SLOPE, NORTH, 0.06]);
  slope([...tip, HIGH], [tip[0] + RAMP, tip[1], 0.06], [end[0] + RAMP, FRONT, 0.06], [...end, HIGH]);
  slope([...end, HIGH], [end[0] + RAMP, FRONT, 0.06], [end[0], FRONT + SLOPE, 0.06]);

  TREADS.slice(0, -1).forEach((r, i) => {
    const [low, high] = [i * RISE, (i + 1) * RISE];
    for (const side of [0, 1]) {
      shapes.color = STEP[side];
      shapes.newPart();
      for (let k = 1; k <= parts; k++) {
        const [a, b] = [k - 1, k].map((n) => FROM + ((TO - FROM) * n) / parts);
        const at = (turn: number, far: number, z: number) => line.at(...around(turn, far), z);
        // The top of the step, and then its front, which faces the middle.
        if (side) shapes.polygon([at(a, r, high), at(b, r, high), at(b, r, low), at(a, r, low)]);
        else shapes.polygon([at(b, r, high), at(a, r, high), at(a, TREADS[i + 1], high), at(b, TREADS[i + 1], high)]);
      }
    }
    // The end that shows, toward Sixth.
    shapes.color = BRICK;
    shapes.polygon([line.at(...around(FROM, r), high), line.at(...around(FROM, TREADS[i + 1]), high), line.at(...around(FROM, TREADS[i + 1]), 0), line.at(...around(FROM, r), 0)], true);
  });
}

const FOUNTAIN: Flat = [-17.2, 6.5];
const POOL = 0.45;
/** Each sheet of falling water, from its top left corner, clockwise as it's seen from the front. */
export const squareFalls: Vec[][] = [];
/** The stone blocks the water comes over, getting lower toward the floor, on both sides of the walkway. */
const blocks = [-1, 1].flatMap((side) =>
  Array.from({ length: 6 }, (_, i) => {
    const [a, b] = [i, i + 1].map((n) => Math.PI + side * (0.38 + n * 0.29));
    return { from: Math.min(a, b), to: Math.max(a, b), top: 3.1 - i * 0.4 };
  }),
);
for (const { from, to, top } of blocks) {
  const at = (turn: number, r: number, z: number) => line.at(FOUNTAIN[0] + Math.cos(turn) * r, FOUNTAIN[1] + Math.sin(turn) * r, z);
  squareFalls.push([at(from, 4.6, top), at(to, 4.6, top), at(to, 4.3, POOL), at(from, 4.3, POOL)]);
}

function addFountain(shapes: Shapes) {
  const at = (turn: number, r: number, z: number) => line.at(FOUNTAIN[0] + Math.cos(turn) * r, FOUNTAIN[1] + Math.sin(turn) * r, z);
  const ring = (r: number, z: number) => Array.from({ length: 32 }, (_, i) => at((i / 16) * Math.PI, r, z));
  shapes.color = STONE;
  shapes.loft([ring(6.1, 0), ring(6.1, POOL + 0.35), ring(5.6, POOL + 0.35)]);
  shapes.color = WATER;
  shapes.polygon(ring(5.6, POOL), true);
  for (const { from, to, top } of blocks) {
    shapes.color = STONE;
    shapes.prism(([[from, 6.6], [to, 6.6], [to, 4.6], [from, 4.6]] as Flat[]).map(([turn, r]) => at(turn, r, 0).slice(0, 2) as Flat), 0, top);
  }
  shapes.color = FALL;
  for (const sheet of squareFalls) shapes.polygon(sheet, true);
  // Straight through the middle, to the doors under the terrace.
  shapes.color = PALE_BRICK;
  shapes.prism(box([-22, -11], [FOUNTAIN[1] - 1.2, FOUNTAIN[1] + 1.2]), 0, POOL + 0.5);
  shapes.color = STONE;
  shapes.prism(box([-24, -21.6], [FOUNTAIN[1] - 2, FOUNTAIN[1] + 2]), 0, 3.5);
  shapes.color = IRON;
  const door = new Axis(spot(-21.6, FOUNTAIN[1] + 2), spot(-21.6, FOUNTAIN[1] - 2));
  pane(shapes, door, 2, 2.2, 0.08, POOL + 0.5, 2.9);
}

/** The glass building, at an angle to everything else. */
function addPavilion(shapes: Shapes) {
  const start: Flat = [-650.8, 113.8];
  const grid = new Axis(start, [start[0] + 83, start[1] - 37]);
  const [wide, deep] = [4.94, 4.77];
  const cell = (t0: number, t1: number, s0: number, s1: number, by = 0) => outline(grid, t0 * wide + by, t1 * wide - by, s0 * deep + by, s1 * deep - by);
  const bays: [number, number, number, number][] = [[-1, 0, 1, 4], [0, 1, 0, 4], [1, 2, 1, 3]];
  const roof = HIGH + 4.2;
  shapes.color = BRICK;
  shapes.prism(cell(-2.1, -1, 1, 2.8), 0, HIGH + 3.2);
  shapes.color = STEEL;
  shapes.prism(cell(-1.9, -1.2, 1.3, 2.4), HIGH + 3.2, HIGH + 4);
  for (const bay of bays) {
    shapes.color = BRICK;
    shapes.prism(cell(...bay, 0.5), 0, HIGH + 0.9);
    shapes.color = GLASS;
    shapes.prism(cell(...bay, 0.6), HIGH + 0.9, roof);
  }
  for (const bay of bays) {
    shapes.color = FRAME;
    shapes.prism(cell(...bay), roof, roof + 0.5);
  }
  for (const [t0, t1, s0, s1] of bays) {
    shapes.color = GLASS;
    for (let s = s0; s < s1; s++) shapes.polygon(cell(t0, t1, s, s + 1, 0.45).map(([x, y]): Vec => [x, y, roof + 0.56]), true);
  }
}

const COLUMNS: [u: number, v: number, high: number, broken?: boolean][] = [
  [-28.5, -23.6, 6.6], [-3.5, -23.6, 6.6], [-0.1, -23.6, 6.6], [4.7, -23.6, 6.6], [9.6, -23.6, 2.2, true], [14.4, -23.6, 4.1, true], [19.3, -23.6, 5.4, true], [24.4, -23.6, 6.6],
  [-24, 37.6, 6.2], [-4.5, 37.6, 6.2], [9.2, 37.6, 6.2], [21.1, 37.6, 6.2],
];

function addColumns(shapes: Shapes) {
  for (const [u, v, high, broken] of COLUMNS) {
    shapes.color = STONE;
    shapes.prism(box([u - 0.95, u + 0.95], [v - 0.95, v + 0.95]), 0, 0.5);
    const at = spot(u, v);
    if (broken) {
      shapes.turned(at, [[0.72, 0.5], [0.66, high - 0.5]], 12);
      // Snapped off at an angle.
      const rim = (z: (turn: number) => number) => Array.from({ length: 12 }, (_, i): Vec => [at[0] + Math.cos((i / 6) * Math.PI) * 0.66, at[1] + Math.sin((i / 6) * Math.PI) * 0.66, z((i / 6) * Math.PI)]);
      const snapped = rim((turn) => high - 0.1 - Math.sin(turn) * 0.38);
      shapes.loft([rim(() => high - 0.5), snapped]);
      shapes.color = CAPITAL;
      shapes.polygon(snapped, true);
      continue;
    }
    shapes.turned(at, [[0.72, 0.5], [0.6, high - 1.1], [0.95, high - 0.5]], 12);
    shapes.color = CAPITAL;
    shapes.prism(box([u - 1.05, u + 1.05], [v - 1.05, v + 1.05]), high - 0.5, high);
  }
  // What fell off one of them, lying around in slices. People play chess on them.
  for (const [u, v, turn] of [[7.2, -20.6, 0.2], [9, -19.9, 0.5], [10.6, -18.7, 0.9], [11.6, -17.1, 1.3]]) {
    const ring = (along: number): Vec[] =>
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 6) * Math.PI;
        return line.at(u + Math.cos(turn) * along - Math.sin(turn) * Math.cos(a) * 0.72, v + Math.sin(turn) * along + Math.cos(turn) * Math.cos(a) * 0.72, 0.75 + Math.sin(a) * 0.72);
      });
    shapes.color = STONE;
    const [near, far] = [ring(-0.6), ring(0.6)];
    shapes.loft([near, far]);
    shapes.color = CAPITAL;
    shapes.polygon(far, true);
    shapes.polygon([...near].reverse(), true);
  }
}

function addWeatherMachine(shapes: Shapes) {
  const at = spot(-8.9, -6.7);
  const up = (left: number, z: number): Vec => [at[0] + left * 0.88, at[1] - left * 0.47, z]; // Flat toward the usual view.
  shapes.color = BRONZE;
  shapes.turned(at, [[0.9, 0], [0.9, 0.3], [0.5, 0.6], [0.34, 1.2], [0.3, 7.2], [0.55, 7.5], [0.55, 7.8], [0.25, 7.9]], 12);
  // The thermometer, up one side.
  shapes.color = rgb("#d8503f");
  shapes.newPart();
  const face = (z: number): Vec => [at[0] + 0.17, at[1] + 0.34, z];
  shapes.beam(face(1.6), face(4.9), 0.2);
  shapes.color = FRAME;
  shapes.beam(face(4.9), face(6.9), 0.2);
  // Two scoops for the wind.
  shapes.color = BRONZE;
  for (const way of [-1, 1]) {
    shapes.newPart();
    shapes.beam(up(0, 7.6), up(way * 1.5, 7.3), 0.26);
    shapes.beam(up(way * 1.5, 7.3), up(way * 1.75, 8.3), 0.5);
  }
  shapes.color = STEEL;
  shapes.turned(at, [[0.2, 7.8], [0.72, 8.1], [0.95, 8.7], [0.72, 9.3]], 16);
  // The sun it puts up when the sky will be clear.
  shapes.color = GOLD;
  shapes.newPart();
  for (let i = 0; i < 9; i++) {
    const turn = ((i - 0.5) / 8) * Math.PI;
    shapes.beam(up(Math.cos(turn) * 0.5, 10.2 + Math.sin(turn) * 0.5), up(Math.cos(turn) * 1.35, 10.2 + Math.sin(turn) * 1.35), 0.22);
  }
  const [x, y] = at;
  shapes.turned([x, y], [[0.15, 9.3], [0.5, 9.6], [0.72, 10.2], [0.5, 10.75], [0.02, 10.95]], 14);
}

/** "Allow Me", about half again life size. He's hailing a cab, and pointing at the old Meier & Frank. */
function addUmbrellaMan(shapes: Shapes) {
  const here = spot(-7.4, 31.2);
  const { at, body } = figure(here, [0.62, -0.78], 1.6, HIGH + 0.3);
  shapes.color = STONE;
  shapes.prism(box([-8.5, -6.3], [30.1, 32.3]), HIGH, HIGH + 0.3);
  for (const side of [-1, 1]) body(shapes, BRONZE, [[0.1, 0.17, 0, side * 0.12, side * 0.3], [0.08, 0.09, 0.15, side * 0.12, side * 0.25], [0.12, 0.13, 0.9, side * 0.1, 0]]);
  body(shapes, BRONZE, [[0.25, 0.19, 0.72], [0.22, 0.16, 1.1], [0.27, 0.16, 1.45], [0.08, 0.08, 1.56]]);
  body(shapes, BRONZE, [[0.07, 0.07, 1.52], [0.13, 0.14, 1.64], [0.13, 0.14, 1.76], [0.05, 0.06, 1.88]]);
  shapes.newPart();
  shapes.beam(at(-0.24, 0, 1.4), at(-0.45, 0.35, 1.6), 0.2);
  shapes.beam(at(-0.45, 0.35, 1.6), at(-0.5, 0.75, 1.95), 0.17);
  shapes.beam(at(0.24, 0, 1.4), at(0.4, 0.12, 1.1), 0.2);
  shapes.beam(at(0.4, 0.12, 1.1), at(0.32, 0.25, 1.4), 0.17);
  shapes.color = IRON;
  shapes.beam(at(0.32, 0.25, 1.2), at(0.25, 0.1, 2.75), 0.09);
  const [x, y, z] = at(0.25, 0.1, 2.15);
  shapes.color = BRONZE;
  shapes.turned([x, y], [[1.3, z], [1.05, z + 0.45], [0.55, z + 0.8], [0.02, z + 0.95]], 8);
}

/** Wrought iron from the hotel that stood here until 1951. */
function addGate(shapes: Shapes) {
  const u = 27.3;
  const [from, to] = [-11, -1.6];
  const middle = (from + to) / 2;
  shapes.color = STONE;
  for (const v of [middle - 1.9, middle + 1.9]) shapes.prism(box([u - 0.4, u + 0.4], [v - 0.4, v + 0.4]), 0, 2.9);
  shapes.color = IRON;
  shapes.newPart();
  for (const [a, b] of [[from, middle - 2.3], [middle + 2.3, to]]) {
    for (const z of [0.3, 1.7]) shapes.beam(line.at(u, a, z), line.at(u, b, z), 0.14);
    for (let i = 0; i <= 4; i++) shapes.beam(line.at(u, a + ((b - a) * i) / 4, 0), line.at(u, a + ((b - a) * i) / 4, 2.1), 0.12);
  }
  const arch = (k: number): Vec => line.at(u, middle - Math.cos((k / 8) * Math.PI) * 1.9, 2.9 + Math.sin((k / 8) * Math.PI) * 1.6);
  for (let k = 0; k < 8; k++) shapes.beam(arch(k), arch(k + 1), 0.2);
  shapes.beam(arch(4), line.at(u, middle, 5.3), 0.2);
}

function addShelters(shapes: Shapes) {
  // Three glass umbrellas by the coffee.
  for (const [u, v] of [[-9.1, -23.1], [-6.3, -23.3], [-7.2, -20.6]]) {
    const [x, y] = spot(u, v);
    shapes.color = IRON;
    shapes.newPart();
    shapes.beam([x, y, 0], [x, y, 3], 0.2);
    shapes.color = COPPER;
    shapes.turned([x, y], [[1.65, 2.7], [0.9, 3.3], [0.02, 3.9]], 8);
  }
  // And two carts at the top of the steps.
  for (const [u, v, color] of [[7.5, 31, "#e0a63c"], [-18.5, 30.8, "#4f9aa3"]] as [number, number, string][]) {
    shapes.color = rgb(color);
    shapes.prism(box([u - 2, u + 2], [v - 1.1, v + 1.1]), HIGH, HIGH + 2.3);
    shapes.color = CAPITAL;
    shapes.prism(box([u - 2.2, u + 2.2], [v - 1.3, v + 1.3]), HIGH + 2.3, HIGH + 2.6);
    shapes.color = IRON;
    pane(shapes, new Axis(spot(u - 2, v + 1.1), spot(u + 2, v + 1.1)), 2, 2.4, 0.06, HIGH + 1.1, HIGH + 1.9);
  }
}

export const courthouseSquare: Landmark = {
  add(shapes) {
    shapes.ownInk = true;
    addFloor(shapes);
    addTerrace(shapes);
    addFountain(shapes);
    addPavilion(shapes);
    addColumns(shapes);
    addWeatherMachine(shapes);
    addUmbrellaMan(shapes);
    addGate(shapes);
    addShelters(shapes);
    shapes.ownInk = false;
  },
  replaces: [{ at: spot(-26, -10), reach: 14 }],
  // Two office buildings toward the river, really 73 and 40 meters tall. They would hide most of the square.
  facades: [
    { at: spot(82.8, 97.7), reach: 6, look: 0, tall: 46, over: 72 },
    { at: spot(12.9, 70.7), reach: 6, look: 0, tall: 24, over: 39 },
  ],
  clearings: [
    { from: spot(-18, 4), to: spot(4, 4), reach: 23 },
    { from: spot(-32, 36), to: spot(22, 36), reach: 8 },
    // Small ones that would be up to their necks in the slope by Broadway.
    { from: spot(-34, -8), to: spot(-34, 32), reach: 6 },
  ],
};
