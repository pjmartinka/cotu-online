// Powell's City of Books: four buildings that grew into one block, with the marquee on
// the corner of 10th and Burnside. The faces of the marquee are in
// src/traffic/powellsSign.ts. The boards behind them are here.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Face, Landmark } from "./landmark";
import { type Box, block } from "./newmark";
import { Axis, type Shapes, pane } from "./Shapes";

const WHITE = rgb("#f4f1ea");
const TAN = rgb("#dcc9a6");
const CREAM = rgb("#ece0c8");
const BRICK = rgb("#b9654f");
const RED = rgb("#c23a31");
const ROOF = rgb("#eceae4");
const GLASS = rgb("#4f6070");
const PALE = rgb("#a9c3cc");

/** Along Burnside, from 11th to 10th. Below 0 is north, into the block. */
const burnside = new Axis([-843, -317], [-782, -319]);
const LONG = burnside.length;
const HALF = 30.5;
const spot = (t: number, side: number) => burnside.at(t, side, 0).slice(0, 2) as Flat;

/** In meters. The marquee is about half again its real size, and has to clear the door. */
export const SIGN = { low: 4.3, top: 10.3 };
const OUT = 2.3;
const WIDE = 11;
const corner = spot(LONG + OUT, OUT);
export const FACES = {
  south: { from: spot(LONG + OUT - WIDE, OUT), to: corner },
  east: { from: corner, to: spot(LONG + OUT, OUT - WIDE) },
} satisfies Record<string, Face>;
/** On the sidewalk, at the door. */
export const UNDER = spot(LONG + 1, 1);

/** Shop windows: a wide pane with a pale strip over it, as many as fit between two spots. */
function addShopfront(shapes: Shapes, wall: Axis, from: number, to: number, count: number, high: number) {
  const bay = (to - from) / count;
  for (let i = 0; i < count; i++) {
    const t = from + bay * (i + 0.5);
    shapes.color = GLASS;
    pane(shapes, wall, t, bay - 1.1, 0.12, 0.6, high - 1);
    shapes.color = PALE;
    pane(shapes, wall, t, bay - 1.1, 0.12, high - 0.75, high);
  }
}

function addUpstairs(shapes: Shapes, wall: Axis, from: number, to: number, count: number, low: number, high: number) {
  const bay = (to - from) / count;
  shapes.color = GLASS;
  for (let i = 0; i < count; i++) pane(shapes, wall, from + bay * (i + 0.5), bay - 1.7, 0.12, low, high);
}

function addQuarter(shapes: Shapes, color: number[], [t0, t1, s0, s1]: Box, top: number, edge: number[]) {
  block(shapes, color, [t0, t1, s0, s1], 0, top - 0.7, burnside);
  block(shapes, edge, [t0 - 0.25, t1 + 0.25, s0 - 0.25, s1 + 0.25], top - 0.7, top, burnside);
  block(shapes, ROOF, [t0 + 0.4, t1 - 0.4, s0 + 0.4, s1 - 0.4], top, top + 0.12, burnside);
}

export const powells: Landmark = {
  add: (shapes) => {
    const [south, east] = [burnside, new Axis(spot(LONG, 0), spot(LONG, -HALF * 2))];
    // The tall one in back, from 1999, then the one on 10th and the two on Burnside.
    addQuarter(shapes, BRICK, [0, HALF, -HALF * 2, -HALF], 15.5, WHITE);
    addQuarter(shapes, CREAM, [HALF, LONG, -HALF * 2, -HALF], 11.5, WHITE);
    addQuarter(shapes, TAN, [0, HALF, -HALF, 0], 10, WHITE);
    addQuarter(shapes, WHITE, [HALF, LONG, -HALF, 0], 7.4, RED);

    addShopfront(shapes, south, 1, HALF - 0.5, 5, 4.6);
    addUpstairs(shapes, south, 1, HALF - 0.5, 5, 6, 8.5);
    addShopfront(shapes, south, HALF + 0.5, LONG - 5, 4, 5.4);
    addShopfront(shapes, east, 5, HALF - 0.5, 4, 5.4);
    addShopfront(shapes, east, HALF + 0.5, HALF * 2 - 1, 5, 4.4);
    addUpstairs(shapes, east, HALF + 0.5, HALF * 2 - 1, 5, 6.2, 9.8);
    // Doors, right on the corner.
    shapes.color = RED;
    pane(shapes, south, LONG - 2.3, 3.6, 0.12, 0, 3.9);
    pane(shapes, east, 2.3, 3.6, 0.12, 0, 3.9);
    shapes.color = GLASS;
    for (const by of [-0.8, 0.8]) {
      pane(shapes, south, LONG - 2.3 + by, 1.2, 0.2, 0.3, 3.4);
      pane(shapes, east, 2.3 + by, 1.2, 0.2, 0.3, 3.4);
    }
    // Skylights.
    shapes.ownInk = true;
    for (const t of [36, 42.5, 49]) for (const s of [-24, -12]) block(shapes, PALE, [t, t + 2.6, s, s + 3.6], 7.4, 8, burnside);
    block(shapes, PALE, [HALF - 2.4, HALF - 0.6, -38, -31.5], 15.5, 16.1, burnside);
    shapes.ownInk = false;
    block(shapes, WHITE, [54, 58.6, -38, -33], 11.5, 13.4, burnside);

    // Behind the faces of the marquee.
    const { low, top } = SIGN;
    block(shapes, RED, [LONG + OUT - WIDE, LONG + OUT - 0.12, 0.1, OUT - 0.12], low + 0.1, top - 0.1, burnside);
    block(shapes, RED, [LONG + 0.1, LONG + OUT - 0.12, OUT - WIDE, 0.1], low + 0.1, top - 0.1, burnside);
  },
  replaces: ([[-797.5, -333.5], [-828, -333], [-798.5, -364], [-829, -363.5]] as Flat[]).map((at) => ({ at, reach: 4 })),
  clearings: [
    { from: spot(-2, 6), to: spot(LONG + 8, 6), reach: 8 },
    { from: spot(LONG + 7, 4), to: spot(LONG + 7, -HALF - 8), reach: 7 },
  ],
};
