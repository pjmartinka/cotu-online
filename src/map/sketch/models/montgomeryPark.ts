// Montgomery Park, once the Montgomery Ward warehouse: nine stories of windows
// around a glass atrium, with the biggest sign in town on the roof. The letters
// are drawn in src/traffic/montgomerySign.ts, since they light up at night.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const CREAM = rgb("#fff8ea");
const TRIM = rgb("#fffaf0");
const ROOF = rgb("#e4e2da");
const SOLAR = rgb("#46587f");
const ATRIUM = rgb("#9cc6d6");
const STEEL = rgb("#b7bec4");
const DARK = rgb("#5a606b");

const FLOOR = 4.1;
const TOP = FLOOR * 9;
const BAY_TOP = FLOOR * 10;
const RIM = 1.2;

/** The wall along Vaughn, from west to east. Below 0 is north, into the building. */
const south = new Axis([-2903.8, -1873.1], [-2817.3, -1875.6]);
const EAST = south.length;
const NORTH = -92.8;
/** The part that stands out on the east side. */
const BAY = { t: EAST + 12, from: -63, to: -30.5 };
const COURT = { t: 33, from: -54, to: -37 };

const spot = (t: number, side: number) => south.at(t, side, 0).slice(0, 2) as Flat;

/** Where the letters stand, facing east, and read from south to north. The real ones are about 5 meters tall, and hard to read from up here. */
export const SIGN = { t: EAST - 3, from: -6, long: 82, low: TOP + 6, tall: 10 };
export const signAt = (along: number, up: number) => south.at(SIGN.t, SIGN.from - along, up);

type Box = [t0: number, t1: number, s0: number, s1: number];
function block(shapes: Shapes, color: number[], box: Box, low: number, high: number) {
  shapes.color = color;
  shapes.prism(outline(south, ...box), low, high);
}

/** Walls around these corners, clockwise from above, with nothing on top. */
function walls(shapes: Shapes, corners: Flat[], low: number, high: number) {
  corners.forEach(([t, s], i) => {
    const [t1, s1] = corners[(i + 1) % corners.length];
    const long = Math.hypot(t1 - t, s1 - s);
    shapes.polygon([south.at(t, s, high), south.at(t1, s1, high), south.at(t1, s1, low), south.at(t, s, low)], true, [0, long, long, 0]);
  });
}

function addBuilding(shapes: Shapes) {
  // Wrapped around the atrium, which is open to the west.
  const around = (out: number): Flat[] => [
    [-out, NORTH - out], [EAST + out, NORTH - out], [EAST + out, out], [-out, out],
    [-out, COURT.to - out], [COURT.t - out, COURT.to - out], [COURT.t - out, COURT.from + out], [-out, COURT.from + out],
  ];
  const bay = (out: number): Box => [EAST - 1, BAY.t + out, BAY.from - out, BAY.to + out];
  shapes.windows = "montgomery";
  block(shapes, CREAM, bay(0), 0, BAY_TOP);
  walls(shapes, around(0), 0, TOP);
  shapes.windows = undefined;
  shapes.color = TRIM;
  walls(shapes, around(0.6), TOP, TOP + RIM);
  // Ledges above the second floor and below the ninth.
  for (const z of [FLOOR * 2, FLOOR * 8]) {
    for (const [t0, t1, s0, s1] of [[-0.5, EAST + 0.5, -0.2, 0.5], [EAST - 0.2, EAST + 0.5, BAY.to, 0.5], [EAST - 0.2, EAST + 0.5, NORTH, BAY.from]]) block(shapes, TRIM, [t0, t1, s0, s1], z - 0.4, z + 0.3);
    block(shapes, TRIM, bay(0.5), z - 0.4, z + 0.3);
  }
  block(shapes, TRIM, bay(0.6), BAY_TOP, BAY_TOP + RIM);
  block(shapes, ROOF, [EAST + 1, BAY.t - 1, BAY.from + 1, BAY.to - 1], BAY_TOP + RIM, BAY_TOP + RIM + 0.1);

  // One flat roof in three pieces.
  shapes.color = ROOF;
  shapes.newPart();
  for (const [t0, t1, s0, s1] of [[COURT.t - 0.6, EAST + 0.6, NORTH - 0.6, 0.6], [-0.6, COURT.t - 0.6, NORTH - 0.6, COURT.from + 0.6], [-0.6, COURT.t - 0.6, COURT.to - 0.6, 0.6]] as Box[]) {
    shapes.polygon(outline(south, t0, t1, s0, s1).map(([x, y]): Vec => [x, y, TOP + RIM]));
  }
}

function addRoof(shapes: Shapes) {
  const top = TOP + RIM;
  // The atrium: lower glass to the west, and a pointed skylight up here.
  block(shapes, ATRIUM, [1, COURT.t, COURT.from, COURT.to], 0, TOP - 6);
  const [t0, t1, s0, s1] = [COURT.t, 57, COURT.from, COURT.to];
  const middle = (s0 + s1) / 2;
  const [a, b, c, d] = [south.at(t0, s0, top), south.at(t1, s0, top), south.at(t1, s1, top), south.at(t0, s1, top)];
  const [from, to] = [south.at(t0, middle, top + 4.5), south.at(t1 - 6, middle, top + 4.5)];
  shapes.color = ATRIUM;
  for (const side of [[from, to, b, a], [to, c, b], [to, from, d, c], [from, a, d]]) shapes.polygon(side, true);

  // Solar panels nearly everywhere else, in long rows.
  for (const [t, wide, from, to] of [[4.5, 41, -88, -78], [4.5, 41, -76, -64], [6, 40, -32, -19], [6, 40, -17, -4], [62, 9, -88, -64], [62, 9, -61, -34], [62, 9, -31, -5]]) block(shapes, SOLAR, [t, t + wide, from, to], top, top + 0.6);
  for (const box of [[50, 59, -79, -66], [51, 59, -26, -8]] as Box[]) block(shapes, TRIM, box, top, top + 4);
}

/** The steel that holds up the letters. */
function addFrame(shapes: Shapes) {
  const roof = TOP + RIM;
  const { t, from, long, low, tall } = SIGN;
  const at = (back: number, along: number, up: number) => south.at(t - 0.5 - back, from - along, up);
  const high = low + tall - 0.6;
  shapes.color = STEEL;
  shapes.ownInk = true;
  shapes.newPart();
  for (const z of [low, low + tall / 2, high]) shapes.beam(at(0, 0, z), at(0, long, z), 0.3);
  shapes.beam(at(7, 0, low), at(7, long, low), 0.3);
  const bays = 8;
  for (let i = 0; i <= bays; i++) {
    const along = (i / bays) * long;
    shapes.beam(at(0, along, roof), at(0, along, high), 0.35);
    shapes.beam(at(7, along, roof), at(7, along, low), 0.3);
    shapes.beam(at(7, along, low), at(0, along, high), 0.3);
    if (i < bays) shapes.beam(at(0, along + (i % 2 ? long / bays : 0), roof), at(0, along + (i % 2 ? 0 : long / bays), low), 0.25);
  }
  shapes.ownInk = false;
}

/** The covered entrance on the east side. */
function addEntrance(shapes: Shapes) {
  const box: Box = [BAY.t, BAY.t + 9, BAY.from + 1, BAY.to - 1];
  block(shapes, CREAM, box, 0, 5);
  block(shapes, TRIM, [box[0], box[1] + 0.5, box[2] - 0.5, box[3] + 0.5], 5, 5.9);
  const front = new Axis(spot(box[1], box[3]), spot(box[1], box[2]));
  const side = new Axis(spot(box[0], box[3]), spot(box[1], box[3]));
  shapes.color = DARK;
  for (let i = 0; i < 5; i++) pane(shapes, front, (i + 0.5) * (front.length / 5), 4, 0.12, 0.3, 4);
  pane(shapes, side, side.length / 2, 5, 0.12, 0.3, 4);
}

export const montgomeryPark: Landmark = {
  add: (shapes) => {
    addBuilding(shapes);
    addRoof(shapes);
    addFrame(shapes);
    addEntrance(shapes);
  },
  replaces: [{ at: [-2862.7, -1920.8], reach: 6 }],
  clearings: [{ from: spot(EAST + 4, -5), reach: 8 }, { from: spot(EAST + 14, -20), to: spot(EAST + 14, -64), reach: 10 }],
};
