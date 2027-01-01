// Jackson Tower, by Pioneer Courthouse Square: white glazed brick under a clock. Its
// hands, and the light bulbs at night, are in src/traffic/jacksonLights.ts.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { type Box, block } from "./newmark";
import { addWalls } from "./pioneer";
import { arch } from "./schnitz";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const WHITE = rgb("#f8f6f1");
const CREAM = rgb("#efe7d8");
const SHADE = rgb("#d9d3cb");
const DARK = rgb("#4f5766");

/** The south wall, from Broadway east. Below 0 is north, toward the square. */
const south = new Axis([-684.5, 199.9], [-666.2, 206.6]);
const WIDE = south.length;
const MIDDLE = WIDE / 2;
const spot = (t: number, side: number) => south.at(t, side, 0).slice(0, 2) as Flat;
const box = (half: number): Box => [MIDDLE - half, MIDDLE + half, -MIDDLE - half, -MIDDLE + half];

const FLOOR = 3.7;
const ROOF = 39;
const TIER = { half: 7.3, top: 45 };
/** The clock and the part it's on are about a third bigger than life. */
export const CLOCK = { half: 4.7, top: 55.2, middle: 50, radius: 3.3 };

/** The two walls we can see of a square this far from the middle, each from left to right. */
export function walls(half: number): { from: Flat; to: Flat }[] {
  const [t0, t1, s0, s1] = box(half);
  return [
    { from: spot(t0, s1), to: spot(t1, s1) },
    { from: spot(t1, s1), to: spot(t1, s0) },
  ];
}

/** Every ledge with light bulbs along it: how far from the middle, and how high. */
export const LEDGES = [
  { half: MIDDLE + 0.5, up: FLOOR * 2 + 0.3 },
  { half: MIDDLE + 0.5, up: FLOOR * 3 + 0.3 },
  { half: MIDDLE + 0.5, up: FLOOR * 9 + 0.2 },
  { half: MIDDLE + 1.5, up: ROOF - 0.6 },
  { half: TIER.half + 0.6, up: TIER.top - 0.4 },
  { half: CLOCK.half + 0.7, up: CLOCK.top - 0.5 },
  { half: 3, up: CLOCK.top + 1.9 },
];

/** And up the corners: how far from the middle, from where, and to where. */
export const EDGES = [
  { half: MIDDLE + 0.1, low: FLOOR * 3 + 1, high: ROOF - 2 },
  { half: TIER.half, low: ROOF + 0.3, high: TIER.top - 1 },
  { half: CLOCK.half, low: TIER.top + 0.3, high: CLOCK.top - 1.4 },
];

const faces = (half: number) => walls(half).map(({ from, to }) => new Axis(from, to));

function addShaft(shapes: Shapes) {
  addWalls(shapes, outline(south, ...box(MIDDLE)), FLOOR * 3, ROOF - 1.6, "jackson", WHITE);
  block(shapes, CREAM, box(MIDDLE + 0.1), 0, FLOOR * 3, south);
  for (const [floors, out] of [[2, 0.4], [3, 0.4], [9, 0.35]]) block(shapes, WHITE, box(MIDDLE + out), FLOOR * floors, FLOOR * floors + 0.6, south);
  block(shapes, SHADE, box(MIDDLE + 0.8), ROOF - 2.2, ROOF - 1.3, south);
  block(shapes, WHITE, box(MIDDLE + 1.4), ROOF - 1.3, ROOF, south);
  for (const face of faces(MIDDLE + 0.1)) {
    const bay = face.length / 5;
    shapes.color = DARK;
    for (let i = 0; i < 5; i++) {
      arch(shapes, face, bay * (i + 0.5), 2.5, 0.1, 0.4, 6.6);
      pane(shapes, face, bay * (i + 0.5), 1.8, 0.1, FLOOR * 2 + 1, FLOOR * 3 - 0.5);
    }
    // Shields between the windows of the top floor.
    shapes.color = CREAM;
    shapes.newPart();
    for (let i = 0; i < 6; i++) shapes.beam(face.at(0.6 + (i * (face.length - 1.2)) / 5, 0.15, FLOOR * 9 + 1.3), face.at(0.6 + (i * (face.length - 1.2)) / 5, 0.15, ROOF - 2.8), 0.9);
  }
}

function addTop(shapes: Shapes) {
  const { half, top } = TIER;
  block(shapes, WHITE, box(half), ROOF, top - 1, south);
  block(shapes, WHITE, box(half + 0.5), top - 1, top, south);
  for (const face of faces(half)) {
    shapes.color = DARK;
    for (let i = 0; i < 5; i++) pane(shapes, face, face.length / 2 + (i - 2) * 2.25, 1.5, 0.1, ROOF + 1.5, top - 1.7);
  }
  // A round medallion on every corner, over the street.
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const at = spot(MIDDLE + x * (half - 1.2), -MIDDLE + y * (half - 1.2));
    shapes.color = CREAM;
    shapes.turned(at, [[1.25, top], [1.4, top + 1.1], [1.1, top + 2.3], [0.5, top + 3], [0.05, top + 3.2]], 10);
  }

  const { half: r, top: high, middle } = CLOCK;
  block(shapes, WHITE, box(r), top, high - 1.4, south);
  for (const face of faces(r)) {
    shapes.color = DARK;
    pane(shapes, face, r, r * 2 - 2, 0.08, top + 0.8, high - 1.6);
    // A plain white face, for under the one with hands.
    shapes.color = WHITE;
    shapes.polygon(Array.from({ length: 24 }, (_, i): Vec => face.at(r - Math.cos((i / 12) * Math.PI) * CLOCK.radius, 0.2, middle + Math.sin((i / 12) * Math.PI) * CLOCK.radius)), true);
  }
  block(shapes, SHADE, box(r + 0.25), high - 1.4, high - 0.9, south);
  block(shapes, WHITE, box(r + 0.7), high - 0.9, high, south);
  block(shapes, WHITE, box(r - 0.6), high, high + 1, south);
  block(shapes, WHITE, box(2.9), high + 1, high + 2.3, south);
  const tip = spot(MIDDLE, -MIDDLE);
  shapes.color = WHITE;
  shapes.turned(tip, [[1.3, high + 2.3], [0.7, high + 3], [1, high + 3.8], [0.1, high + 4.8]], 10);
  shapes.newPart();
  shapes.beam([...tip, high + 4], [...tip, 74], 0.3);
  const flag = (t: number, z: number): Vec => south.at(MIDDLE + t, -MIDDLE, z);
  shapes.color = rgb("#d5544f");
  shapes.polygon([flag(0.1, 73.6), flag(4, 73), flag(4, 70.6), flag(0.1, 71.2)], true);
  shapes.color = rgb("#3f5d94");
  shapes.polygon([south.at(MIDDLE + 0.1, -MIDDLE + 0.1, 73.6), south.at(MIDDLE + 1.7, -MIDDLE + 0.1, 73.35), south.at(MIDDLE + 1.7, -MIDDLE + 0.1, 72.1), south.at(MIDDLE + 0.1, -MIDDLE + 0.1, 72.4)], true);
}

export const jacksonTower: Landmark = {
  add: (shapes) => {
    addShaft(shapes);
    addTop(shapes);
  },
  replaces: [{ at: [-672, 194], reach: 3 }],
  // Neighbors that would hide everything but the clock. They're really 40 to 59 meters.
  facades: [
    { at: [-640.2, 212], reach: 4, look: 0, tall: 17, over: 30 },
    { at: [-666.2, 234.6], reach: 2, look: 0, tall: 26, over: 30 },
    { at: [-657.6, 237.7], reach: 2, look: 0, tall: 29, over: 30 },
    { at: [-686, 236], reach: 10, look: 0, tall: 20, over: 30 },
  ],
};
