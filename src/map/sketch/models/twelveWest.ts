// Two towers across the street from each other downtown: Twelve West, blue
// glass with a garden on top, and 11W, nearly black, with a pool halfway up.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Color, type Shapes, type Vec, outline } from "./Shapes";

const PALE = rgb("#eceae2");
const GRAY = rgb("#b3bbc4");
const GARDEN = rgb("#93a64e");
const DRY = rgb("#b98d55");
const SOLAR = rgb("#3d4f82");
const POOL = rgb("#6fd3c4");

const replaces: Landmark["replaces"] = [
  { at: [-984.4, -225.8], reach: 3 },
  { at: [-1007.4, -233.4], reach: 3 },
  { at: [-922, -150.1], reach: 3 },
  { at: [-922, -160], reach: 3 },
];

/** Both run along the street that slopes down to the right. More than 0 is the side we see. */
class Tower {
  constructor(
    readonly shapes: Shapes,
    readonly line: Axis,
  ) {}

  spot(t: number, side: number) {
    return this.line.at(t, side, 0).slice(0, 2) as Flat;
  }

  block(color: Color, [t0, t1, s0, s1]: number[], low: number, high: number) {
    this.shapes.color = color;
    this.shapes.prism(outline(this.line, t0, t1, s0, s1), low, high);
  }

  /** Walls of glass around these corners, clockwise from above, with a rim and a flat roof. */
  glass(corners: Flat[], top: number, color: Color, windows: Shapes["windows"], rim: Color, roof: Color, low = 0) {
    const { shapes } = this;
    const edge = corners.map(([t, s]) => this.spot(t, s));
    shapes.color = color;
    shapes.windows = windows;
    shapes.prism(edge, low, top);
    shapes.windows = undefined;
    shapes.color = rim;
    shapes.prism(edge, top, top + 1.2);
    shapes.color = roof;
    const [cx, cy] = [0, 1].map((k) => edge.reduce((sum, p) => sum + p[k], 0) / edge.length);
    shapes.polygon(edge.map(([x, y]): Vec => [cx + (x - cx) * 0.93, cy + (y - cy) * 0.9, top + 1.3]), true);
  }

  /** Solar panels in a row, each tipped toward the sun. */
  solar(t0: number, count: number, s0: number, s1: number, z: number, wide = 4.6) {
    this.shapes.color = SOLAR;
    for (let i = 0; i < count; i++) {
      const t = t0 + i * (wide + 1.2);
      this.shapes.polygon([this.line.at(t, s0, z + 0.3), this.line.at(t + wide, s0, z + 1.4), this.line.at(t + wide, s1, z + 1.4), this.line.at(t, s1, z + 0.3)], true);
    }
  }
}

const twelve = new Axis([-1008, -251.1], [-949.9, -229.4]);
const eleven = new Axis([-944.9, -175], [-888.1, -153.3]);

// They came down years ago, but not here.
const TURBINE_ROOF = 89;
const TURBINE_TALL = 15;
/** The middle of each wind turbine on Twelve West. The blades are drawn in SkyLayer.ts, since they spin. */
export const turbines = [6, 19.5, 33, 46.5].map((t) => twelve.at(t, 5, TURBINE_ROOF + TURBINE_TALL));

function addTwelveWest(shapes: Shapes) {
  const tower = new Tower(shapes, twelve);
  const [wall, rim, roof] = [rgb("#c3dbe1"), rgb("#8fa6b8"), rgb("#cfd3cf")];
  // The long low wing, and the tall slab that turns a little and comes out of it.
  tower.glass([[0, 0], [46, 0], [46, 27.4], [41.3, 28.3], [-0.3, 30.4]], 74, wall, "twelveWest", PALE, roof);
  tower.glass([[44, -1.5], [64, -1.5], [64, 12.5], [44, 12.5]], 77, wall, "twelveWest", PALE, PALE);
  tower.glass([[17, 9], [61.8, 9], [61.6, 32], [21, 23]], 85, wall, "twelveWest", rim, roof);

  // On the roof: gardens, long white boxes with solar panels, and a screen at the far end.
  tower.block(GARDEN, [3, 9, 24.5, 27.5], 75.3, 76.4);
  tower.block(DRY, [10, 18, 23.5, 27], 75.3, 76.2);
  tower.block(GARDEN, [36, 46, 21, 25], 86.3, 87.3);
  tower.block(DRY, [47, 57, 21, 27], 86.3, 87.1);
  tower.block(PALE, [5, 36, 13, 19.5], 75, 86.5);
  tower.solar(7, 5, 14, 18.4, 86.5);
  tower.block(GRAY, [2, 50, 1.5, 9], 75, TURBINE_ROOF);
  tower.solar(8, 7, 2.6, 7.8, TURBINE_ROOF, 4);
  tower.block(PALE, [42, 57, 10.5, 16.5], 86, 90);
  tower.block(DRY, [43.5, 51, 11.5, 15.5], 90, 90.8);
  for (const wallAt of [[-1, 15, -1.2, 0], [-1, 0.2, -1.2, 9]]) tower.block(rim, wallAt, 74, 94);
  // The canopy over the sidewalk.
  tower.block(POOL, [-1, 25, 29.4, 33.4], 4.6, 5.8);

  shapes.color = rgb("#7e8b96");
  shapes.newPart();
  for (const [x, y, z] of turbines) shapes.beam([x, y, TURBINE_ROOF], [x, y, z], 0.9);
  for (const [t, side, low] of [[1, 12, 75], [61, 3, 78]]) shapes.beam(twelve.at(t, side, low), twelve.at(t, side, low + 26), 0.4);
}

function addElevenWest(shapes: Shapes) {
  const tower = new Tower(shapes, eleven);
  const [wall, rim, cream] = [rgb("#5c6575"), rgb("#4a5160"), rgb("#f3e9d2")];
  const glass = (corners: Flat[], top: number, roof: Color, low = 0) => tower.glass(corners, top, wall, "elevenWest", rim, roof, low);
  const box = (t0: number, t1: number, s0: number, s1: number): Flat[] => [[t0, s0], [t1, s0], [t1, s1], [t0, s1]];
  // The low part in front: a pool on one half, a garden on the other.
  tower.glass(box(-0.6, 19, 20, 31), 39, wall, "elevenWestBase", rim, PALE);
  glass(box(19, 52, 20, 28.4), 34, PALE);
  tower.block(POOL, [3, 14.5, 26, 29], 40.3, 40.7);
  shapes.color = rgb("#3a3f4a");
  shapes.newPart();
  for (let t = 3; t < 16; t += 2) shapes.beam(eleven.at(t, 23.4, 40.8), eleven.at(t, 25, 40.8), 0.8);
  for (const [t, wide] of [[22, 4], [31, 3], [38, 3], [47, 3]]) tower.block(GARDEN, [t, t + wide, 24.5, 26.8], 35.3, 37.4);
  tower.block(rgb("#c9824d"), [41.6, 44.6, 24, 27], 35.3, 36);

  // The tower, with a notch in its near corner and taller blocks along the back.
  glass(box(0, 52, 0, 22), 84, cream);
  glass(box(52, 60.8, 0, 14), 82, cream);
  glass(box(1, 60.8, 0, 9), 91, cream);
  glass(box(17.5, 27, 8, 22.4), 91, cream, 74);
  glass(box(31, 50, 8, 17.5), 90, cream);
  for (const t of [3, 7, 11, 15]) tower.block(GARDEN, [t, t + 2.4, 16.5, 19.5], 85.3, 87.6);
  tower.block(POOL, [29, 50, 19.6, 21.2], 85.3, 85.8);
  for (const [t0, t1, s0, s1, high] of [[8, 13, 2, 6, 94], [17, 27, 2, 5, 94.5], [32, 38, 1.5, 6, 95], [20, 24, 11, 16, 94]]) tower.block(PALE, [t0, t1, s0, s1], 92, high);
  for (let t = 33; t < 48; t += 3) tower.block(GRAY, [t, t + 1.7, 10, 15.5], 91, 93);
}

function addTowers(shapes: Shapes) {
  addTwelveWest(shapes);
  addElevenWest(shapes);
}

export const twelveWest: Landmark = { add: addTowers, replaces };
