// Franklin High School: red brick, white trim and a clock tower with a belfry, the way
// Thomas Jefferson would have liked it. The tower is about half again as tall as the
// real one. The gym and the bleachers by the track are here too, and so is Ben.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { figure } from "./figure";
import type { Landmark } from "./landmark";
import { arch } from "./schnitz";
import { Axis, type Shapes, type Vec, pane, windowKinds } from "./Shapes";

const BRICK = rgb("#c05a4a");
const TRIM = rgb("#fbf8ef");
const SLATE = rgb("#7d8593");
const WHITE = rgb("#f1f1ec");
const DARK = rgb("#4d5866");
const METAL = rgb("#cbd0d4");
const SOLAR = rgb("#4a628c");
const STONE = rgb("#eadfc6");
const MACHINE = rgb("#c3c8ca");

const EAVES = 11;
const MIDDLE = 5010.2;

/** West, east, north, south. */
export type Box = [x0: number, x1: number, y0: number, y1: number];

const corners = ([x0, x1, y0, y1]: Box): Flat[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const grow = ([x0, x1, y0, y1]: Box, by: number): Box => [x0 - by, x1 + by, y0 - by, y1 + by];
const around = (x: number, y: number, r: number): Box => [x - r, x + r, y - r, y + r];

export function block(shapes: Shapes, color: number[], box: Box, low: number, high: number, taper = 1) {
  shapes.color = color;
  shapes.prism(corners(box), low, high, taper);
}

/** Brick walls, with a whole number of windows on each. */
function addWalls(shapes: Shapes, box: Box, top: number, kind: "school" | "schoolNew", color = BRICK) {
  const every = windowKinds[kind].every[0];
  shapes.windows = kind;
  shapes.color = color;
  shapes.newPart();
  corners(box).forEach((a, i, all) => {
    const b = all[(i + 1) % 4];
    const end = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / every) * every;
    shapes.polygon([[...a, top], [...b, top], [...b, 0], [...a, 0]], true, [0, end, end, 0]);
  });
  shapes.windows = undefined;
}

/** A roof that slopes in from every side. It ends in a ridge, or flat if there's room left. */
export function addHip(shapes: Shapes, box: Box, low: number, high: number, inset: number, color = SLATE) {
  const [x0, x1, y0, y1] = grow(box, 0.7);
  const [dx, dy] = [Math.min(inset, (x1 - x0) / 2), Math.min(inset, (y1 - y0) / 2)];
  const lower = corners([x0, x1, y0, y1]);
  const upper = corners([x0 + dx, x1 - dx, y0 + dy, y1 - dy]);
  shapes.color = color;
  lower.forEach((a, i) => {
    const j = (i + 1) % 4;
    shapes.polygon([[...lower[j], low], [...a, low], [...upper[i], high], [...upper[j], high]], true);
  });
  if (dx < (x1 - x0) / 2 && dy < (y1 - y0) / 2) shapes.polygon(upper.map((p): Vec => [...p, high]), true);
}

/** One of the old parts: brick, a white cornice and a slate roof. */
function addWing(shapes: Shapes, box: Box, top: number, rise: number, inset: number) {
  addWalls(shapes, box, top - 0.9, "school");
  block(shapes, TRIM, grow(box, 0.55), top - 1, top);
  addHip(shapes, box, top, top + rise, inset);
}

/** White stones up the corners of a wall, long and short by turns. The street is on its left. */
function addQuoins(shapes: Shapes, wall: Axis, top: number) {
  shapes.color = TRIM;
  for (let k = 0; k < 7; k++) {
    const [low, wide] = [0.4 + ((top - 1.4) * k) / 7, k % 2 ? 0.9 : 1.5];
    for (const t of [wide / 2, wall.length - wide / 2]) pane(shapes, wall, t, wide, -0.12, low, low + (top - 1.4) / 7 - 0.25);
  }
}

/** A white gable standing out over a door, with the roof behind it running back. The street is on its left. */
function addPediment(shapes: Shapes, wall: Axis, half: number, [out, back]: Flat, low: number, high: number) {
  const t = wall.length / 2;
  const at = (along: number, side: number, z: number) => wall.at(t + along, side, z);
  shapes.color = SLATE;
  shapes.polygon([at(0, back, high), at(0, -out, high), at(-half, -out, low), at(-half, back, low)], true);
  shapes.polygon([at(0, -out, high), at(0, back, high), at(half, back, low), at(half, -out, low)], true);
  shapes.color = TRIM;
  shapes.polygon([at(0, -out, high), at(half, -out, low), at(-half, -out, low)], true);
  shapes.color = BRICK;
  shapes.polygon([at(0, -out - 0.1, high - 1), at(half - 2.1, -out - 0.1, low + 0.55), at(2.1 - half, -out - 0.1, low + 0.55)], true);
}

function addTower(shapes: Shapes, y: number, low: number) {
  const box = (r: number) => around(MIDDLE, y, r);
  const [, east, south, west] = corners(box(3.6));
  block(shapes, TRIM, box(4.4), low, low + 4);
  block(shapes, TRIM, box(4.9), low + 4, low + 4.8);
  const clocks = low + 4.8;
  block(shapes, TRIM, box(3.6), clocks, clocks + 7);
  for (const face of [new Axis(south, east), new Axis(west, south)]) {
    // Clocks on the two sides we see, stuck at ten past ten like the ones in shop windows.
    const spot = (angle: number, r: number, out: number): Vec => {
      const turn = (angle / 12) * Math.PI * 2;
      return face.at(face.length / 2 - Math.sin(turn) * r, out, clocks + 3.6 + Math.cos(turn) * r);
    };
    const disc = (r: number, out: number) => shapes.polygon(Array.from({ length: 16 }, (_, i) => spot(12 - i * 0.75, r, out)), true);
    shapes.color = DARK;
    disc(2.4, 0.15);
    shapes.color = WHITE;
    disc(1.95, 0.25);
    shapes.color = DARK;
    shapes.newPart();
    shapes.beam(spot(0, 0, 0.35), spot(10.15, 1.1, 0.35), 0.4);
    shapes.beam(spot(0, 0, 0.35), spot(2, 1.6, 0.35), 0.32);
  }
  block(shapes, TRIM, box(4.3), clocks + 7, clocks + 7.9);
  const belfry = clocks + 7.9;
  for (const [x, v] of corners(box(3.5))) block(shapes, TRIM, around(x, v, 0.6), belfry, belfry + 2.4, 0.3);
  // The belfry has eight sides, each with an arch.
  const ring = (r: number) => Array.from({ length: 8 }, (_, i): Flat => [MIDDLE + Math.cos(((i + 0.5) / 4) * Math.PI) * r, y + Math.sin(((i + 0.5) / 4) * Math.PI) * r]);
  shapes.color = TRIM;
  shapes.prism(ring(2.9), belfry, belfry + 6.4);
  shapes.color = DARK;
  ring(2.9).forEach((a, i, all) => {
    const side = new Axis(a, all[(i + 1) % 8]);
    arch(shapes, side, side.length / 2, 1.35, -0.1, belfry + 1, belfry + 5.4);
  });
  shapes.color = TRIM;
  shapes.prism(ring(3.5), belfry + 6.4, belfry + 7.2);
  const cap = belfry + 7.2;
  shapes.color = SLATE;
  shapes.turned([MIDDLE, y], [[3.2, cap], [2.5, cap + 1.1], [2, cap + 2.4], [1.1, cap + 3.5], [0.35, cap + 4.2], [0.2, cap + 5]], 12);
  // The weathervane is an arrow.
  shapes.color = rgb("#d9a63c");
  shapes.newPart();
  shapes.beam([MIDDLE, y, cap + 4.8], [MIDDLE, y, cap + 7.4], 0.3);
  shapes.beam([MIDDLE - 2.2, y, cap + 7.4], [MIDDLE + 1.6, y, cap + 7.4], 0.35);
  shapes.polygon([[MIDDLE + 1.3, y, cap + 8.4], [MIDDLE + 3, y, cap + 7.4], [MIDDLE + 1.3, y, cap + 6.4]]);
  shapes.polygon([[MIDDLE - 2.9, y, cap + 8.3], [MIDDLE - 1.7, y, cap + 8.3], [MIDDLE - 1.2, y, cap + 7.4], [MIDDLE - 1.7, y, cap + 6.5], [MIDDLE - 2.9, y, cap + 6.5], [MIDDLE - 2.3, y, cap + 7.4]]);
}

function addOldSchool(shapes: Shapes) {
  // The long part across the middle, and what joins it to the wings.
  addWing(shapes, [4984, 5035, 1982.2, 1996.2], EAVES, 4.6, 7.7);
  addWing(shapes, [4960, 4982, 1990, 1997], EAVES - 0.8, 2.8, 4.2);
  addWing(shapes, [5038, 5060, 1990, 1996], EAVES - 0.8, 2.8, 3.7);
  // The four wings, with a strip of white roof down the middle of each.
  const wings: [wing: Box, roof: Box][] = [
    [[4976, 4995.7, 1982, 2035.8], [4982.8, 4988.9, 2009, 2028.5]],
    [[5022.2, 5043.6, 1982, 2035.8], [5029.2, 5036.6, 2009, 2028.5]],
    [[4943.2, 4965.5, 1940.2, 2011], [4950.3, 4958.4, 1947.5, 2003]],
    [[5055.4, 5076.8, 1940.2, 2003], [5062.4, 5069.8, 1947.5, 1995.5]],
  ];
  for (const [wing, roof] of wings) {
    addWing(shapes, wing, EAVES, 4.8, 6.6);
    block(shapes, WHITE, roof, EAVES + 4.8, EAVES + 5.1);
  }
  for (const [[x0, x1, , y1]] of wings.slice(0, 2)) {
    addQuoins(shapes, new Axis([x1, y1], [x0, y1]), EAVES);
    addQuoins(shapes, new Axis([x1, 1997], [x1, y1]), EAVES);
    addQuoins(shapes, new Axis([x0, y1], [x0, 1997]), EAVES);
  }
}

function addMiddle(shapes: Shapes) {
  const top = EAVES + 1.5;
  const box: Box = [4995.5, 5025, 1981.8, 2003];
  addWing(shapes, box, top, 5, 7.2);
  block(shapes, WHITE, [5003, 5017.5, 1989.2, 1995.6], top + 5, top + 5.3);

  // The front we see, by the lawn: three doors, and three tall arched windows over them.
  const front = new Axis([5025, 2003], [4995.5, 2003]);
  const t = front.length / 2;
  addQuoins(shapes, front, top);
  block(shapes, BRICK, [MIDDLE - 6.6, MIDDLE + 6.6, 2002, 2004], 0, top - 0.5);
  block(shapes, TRIM, [MIDDLE - 7.2, MIDDLE + 7.2, 2002, 2004.5], top - 1, top);
  addPediment(shapes, front, 7.4, [1.6, 9], top, top + 4.6);
  for (const s of [-4, 0, 4]) {
    shapes.color = TRIM;
    pane(shapes, front, t + s, 3, -1.12, 0, 4.6);
    arch(shapes, front, t + s, 3.1, -1.12, 5.2, 10.9);
    shapes.color = DARK;
    pane(shapes, front, t + s, 1.9, -1.22, 0, 3.6);
    arch(shapes, front, t + s, 2.2, -1.22, 5.7, 10.4);
  }

  // The real front door is on the far side, behind a porch with columns. From here
  // there's only its roof to see.
  block(shapes, TRIM, [5003.2, 5017.2, 1976.6, 1982], 0, top);
  addPediment(shapes, new Axis([5003.4, 1981.8], [5017, 1981.8]), 7.2, [5.2, 7], top, top + 4.4);

  addTower(shapes, 1992.4, top + 5.3);
}

/** What was added in 2017: flat roofs, with the machines up on top. */
function addNewParts(shapes: Shapes) {
  const flat = (box: Box, top: number, color = BRICK) => {
    addWalls(shapes, box, top - 0.6, "schoolNew", color);
    block(shapes, WHITE, grow(box, 0.25), top - 0.7, top);
  };
  flat([4942.6, 4965, 2011, 2072.2], 10);
  flat([5055.2, 5077, 2003, 2053.2], 10);
  flat([4869, 4942.5, 2043.8, 2071.9], 8.5, METAL);
  flat([5060, 5091.2, 1785.6, 1858.3], 12.5, METAL);
  block(shapes, BRICK, [5071, 5091.6, 1852, 1858.7], 0, 9);

  const machines: [x: number, y: number, r: number][] = [[4953, 2019, 3.2], [4954, 2030, 2.6], [4952.5, 2041, 3], [5066, 2012, 3.2], [5067, 2024, 2.8], [5064, 2036, 2.3], [5069, 2045, 1.8]];
  for (const [x, y, r] of machines) block(shapes, MACHINE, around(x, y, r), 10, 12);
  for (const [x, y, r] of [[4890, 2057, 3], [4915, 2056, 3.6]]) block(shapes, MACHINE, around(x, y, r), 8.5, 10.4);
  for (const [x, y, r] of [[5075, 1842, 4], [5074, 1831, 3]]) block(shapes, MACHINE, around(x, y, r), 12.5, 14.6);

  const panels = (x0: number, x1: number, y0: number, rows: number, z: number) => {
    shapes.color = SOLAR;
    for (let k = 0; k < rows; k++) {
      const y = y0 + k * 3.4;
      shapes.polygon([[x0, y, z + 0.9], [x1, y, z + 0.9], [x1, y + 2.4, z + 0.3], [x0, y + 2.4, z + 0.3]], true);
    }
  };
  panels(4945.5, 4962.5, 2051, 6, 10);
  panels(5064, 5087, 1790, 9, 12.5);
}

/** The walkway from the school to the gym, under a row of solar panels. */
function addWalkway(shapes: Shapes) {
  const path: Flat[] = [[5054.8, 1936], [5054.3, 1926], [5055.8, 1915], [5058.6, 1902], [5061, 1895.5], [5069, 1891.5], [5077, 1888.3], [5081.6, 1883], [5083.6, 1876], [5083.9, 1863]];
  for (let i = 1; i < path.length; i++) {
    const leg = new Axis(path[i - 1], path[i]);
    const count = Math.round(leg.length / 4.4);
    const wide = leg.length / count;
    for (let k = 0; k < count; k++) {
      const [from, to] = [k * wide + 0.25, (k + 1) * wide - 0.25];
      shapes.color = TRIM;
      shapes.newPart();
      shapes.beam(leg.at(from, 0, 0), leg.at(from, 0, 4), 0.35);
      shapes.polygon([leg.at(from, -2.3, 4.2), leg.at(to, -2.3, 4.2), leg.at(to, 2.3, 4.2), leg.at(from, 2.3, 4.2)]);
      shapes.color = SOLAR;
      shapes.polygon([leg.at(from + 0.4, -1.8, 4.35), leg.at(to - 0.4, -1.8, 4.35), leg.at(to - 0.4, 1.8, 4.35), leg.at(from + 0.4, 1.8, 4.35)], true);
    }
  }
}

/** Two sets, facing the field. */
function addBleachers(shapes: Shapes) {
  for (const [y0, y1, steps] of [[1810, 1834, 7], [1838, 1858, 5]]) {
    for (let k = 0; k < steps; k++) block(shapes, k % 2 ? METAL : WHITE, [4960.4 - (k + 1) * 1.9, 4960.4 - k * 1.9, y0, y1], 0, 1 + k * 0.95);
  }
}

/** Benjamin Franklin, by the track, looking at his school. About twice as big as he is. */
function addBen(shapes: Shapes) {
  const [x, y] = [5010.3, 1947.7];
  block(shapes, STONE, around(x, y, 2.6), 0, 0.8);
  block(shapes, STONE, around(x, y, 1.9), 0.8, 4);
  const { at, body } = figure([x, y], [0, 1], 4);
  for (const side of [-1, 1]) body(shapes, STONE, [[0.1, 0.13, 1, side * 0.12], [0.1, 0.11, 1.5, side * 0.12]]);
  // His long coat, a belly, and the hair that only starts halfway back.
  body(shapes, STONE, [[0.3, 0.24, 1.35], [0.28, 0.25, 1.8, 0, 0.02], [0.27, 0.19, 2.2], [0.1, 0.1, 2.35]]);
  body(shapes, rgb("#cfc2a6"), [[0.2, 0.13, 2.25, 0, -0.06], [0.22, 0.15, 2.5, 0, -0.05], [0.17, 0.13, 2.66, 0, -0.05]]);
  body(shapes, STONE, [[0.1, 0.1, 2.3, 0, 0.03], [0.16, 0.15, 2.45, 0, 0.04], [0.16, 0.15, 2.62, 0, 0.03], [0.07, 0.07, 2.74, 0, 0.01]]);
  shapes.color = STONE;
  for (const side of [-1, 1]) {
    shapes.newPart();
    shapes.beam(at(side * 0.27, 0, 2.1), at(side * 0.36, 0.05, 1.75), 0.55);
    shapes.beam(at(side * 0.36, 0.05, 1.75), at(side * 0.16, 0.28, 1.72), 0.5);
  }
}

export const franklin: Landmark = {
  add(shapes) {
    shapes.ownInk = true;
    addOldSchool(shapes);
    addMiddle(shapes);
    addNewParts(shapes);
    addWalkway(shapes);
    addBleachers(shapes);
    addBen(shapes);
    shapes.ownInk = false;
  },
  replaces: [
    // The edge of a map square runs through the school, so its outline comes in pieces.
    ...[4932.2, 4945.5, 4972.7, 4996, 5009.5].map((x) => ({ at: [x, 2006.2] as Flat, reach: 5 })),
    { at: [5075.7, 1821.9], reach: 4 },
    { at: [5056.9, 1913.4], reach: 3 },
    { at: [5072.8, 1880], reach: 3 },
    { at: [4953.5, 1834.5], reach: 5 },
  ],
  clearings: [
    { from: [5010, 2012], to: [5010, 2075], reach: 15 },
    { from: [4970, 2016], to: [4970, 2040], reach: 6 },
    { from: [5049, 2008], to: [5049, 2040], reach: 6 },
    { from: [4985, 2046], to: [5035, 2046], reach: 10 },
    { from: [5010, 1948], to: [5010, 1965], reach: 9 },
  ],
};
