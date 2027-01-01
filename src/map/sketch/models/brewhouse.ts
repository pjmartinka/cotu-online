// The Weinhard Brewhouse, with its smokestack, and the two steel tanks out front.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { type Box, block, gable } from "./newmark";
import { arch } from "./schnitz";
import { Axis, type Shapes, type Vec, outline } from "./Shapes";

const BRICK = rgb("#b3523f");
const BRICK_DARK = rgb("#8f4034");
const STONE = rgb("#e6d9bf");
const GLASS = rgb("#4d5866");
const ROOF = rgb("#dad8d2");
const SLATE = rgb("#6b7079");
const STEEL = rgb("#c9d2d8");
const STEEL_DARK = rgb("#a6b2ba");
const SKY = rgb("#a9c3cc");

/** Along Burnside from 12th. Below 0 is north, into the block. */
const burnside = new Axis([-923, -315], [-891, -316]);
const spot = (t: number, side: number) => burnside.at(t, side, 0).slice(0, 2) as Flat;

/** Arched windows in rows, one row for each height. */
function addWindows(shapes: Shapes, wall: Axis, from: number, to: number, count: number, rows: number[], tall = 2.3) {
  const bay = (to - from) / count;
  for (const low of rows)
    for (let i = 0; i < count; i++) {
      const t = from + bay * (i + 0.5);
      shapes.color = STONE;
      arch(shapes, wall, t, bay * 0.56, 0.1, low - 0.3, low + tall + 0.25);
      shapes.color = GLASS;
      arch(shapes, wall, t, bay * 0.42, 0.18, low, low + tall);
    }
}

/** Brick, with a wider edge at the top held up by rows of little steps. */
function addPart(shapes: Shapes, [t0, t1, s0, s1]: Box, low: number, top: number) {
  const wider = (by: number): Box => [t0 - by, t1 + by, s0 - by, s1 + by];
  block(shapes, BRICK, wider(0), low, top - 1.5, burnside);
  block(shapes, BRICK_DARK, wider(0.3), top - 1.5, top - 0.9, burnside);
  block(shapes, BRICK, wider(0.6), top - 0.9, top - 0.25, burnside);
  block(shapes, STONE, wider(0.7), top - 0.25, top, burnside);
  block(shapes, ROOF, wider(-0.3), top, top + 0.1, burnside);
}

/** In life about 29 meters, and lost behind the brewhouse from here. */
const STACK = { at: spot(15.4, -35.4), top: 45 };

function addStack(shapes: Shapes) {
  const { at, top } = STACK;
  shapes.color = BRICK;
  shapes.turned(at, [[3.1, 0], [2.3, top - 5]], 18);
  shapes.color = STONE;
  shapes.turned(at, [[2.45, top - 5.2], [2.45, top - 4.5]], 18);
  shapes.color = BRICK_DARK;
  shapes.turned(at, [[2.3, top - 4.5], [2.4, top - 2], [3, top - 0.9], [3, top - 0.2], [2.5, top]], 18);
  shapes.color = rgb("#3a3338");
  shapes.turned(at, [[2.5, top], [0.05, top + 0.02]], 18);
}

function addTanks(shapes: Shapes) {
  block(shapes, BRICK, [17, 31, -21, 0], 0, 5.4, burnside);
  block(shapes, STONE, [16.8, 31, -21, 0.2], 5.4, 5.8, burnside);
  for (const t of [20.6, 27.2]) {
    const at = spot(t, -4.2);
    shapes.color = STEEL;
    shapes.turned(at, [[2.9, 5.8], [2.9, 15.5]], 20);
    shapes.turned(at, [[3.05, 15.5], [0.4, 18.4], [0.4, 19.2], [0.02, 19.3]], 20);
    shapes.color = STEEL_DARK;
    for (const low of [8.8, 12]) shapes.turned(at, [[2.98, low], [2.98, low + 0.35]], 20);
  }
  // The walkway from one to the other.
  shapes.newPart();
  shapes.beam([...spot(20.6, -4.2), 19], [...spot(27.2, -4.2), 19], 0.25);
}

/** Four slopes up to a short ridge. */
function addHip(shapes: Shapes, [t0, t1, s0, s1]: Box, low: number, high: number) {
  const r = (t1 - t0) / 2;
  const [a, b, c, d] = [burnside.at(t0, s0, low), burnside.at(t1, s0, low), burnside.at(t1, s1, low), burnside.at(t0, s1, low)];
  const [far, near]: Vec[] = [burnside.at(t0 + r, s0 + r, high), burnside.at(t0 + r, s1 - r, high)];
  shapes.color = SLATE;
  for (const slope of [[far, b, a], [far, near, c, b], [near, d, c], [near, far, a, d]]) shapes.polygon(slope, true);
}

export const brewhouse: Landmark = {
  add: (shapes) => {
    // The brewhouse on the corner, the taller malt and hop house behind it, and its elevator.
    addPart(shapes, [0, 17, -10.5, 0], 0, 19);
    addPart(shapes, [0, 17, -31, -10.5], 0, 25);
    addPart(shapes, [5, 16.4, -30.6, -21], 25, 30);
    addPart(shapes, [17, 31, -31, -21], 0, 17);
    block(shapes, STONE, [-0.25, 17.25, -31.2, 0.25], 5.4, 6.2, burnside);

    const east = (s0: number, s1: number, t: number) => new Axis(spot(t, s0), spot(t, s1));
    addWindows(shapes, burnside, 0.8, 16.2, 3, [0.3], 4.2);
    addWindows(shapes, burnside, 0.8, 16.2, 5, [7.2, 10.8, 14.2]);
    addWindows(shapes, new Axis(spot(0, -10.5), spot(17, -10.5)), 0.8, 16.2, 5, [20.4]);
    addWindows(shapes, east(0, -10.5, 17), 0.6, 9.9, 3, [7.2, 10.8, 14.2]);
    addWindows(shapes, east(-10.5, -31, 17), 0.6, 20, 6, [18.4, 20.9], 1.9);
    addWindows(shapes, east(-10.5, -21, 17), 0.6, 9.9, 3, [8.5, 12.6]);
    addWindows(shapes, new Axis(spot(0, -31), spot(0, 0)), 0.8, 30.4, 9, [7.2, 10.8, 14.2]);

    addTanks(shapes);
    addStack(shapes);

    // Across the courtyard: the ice and power plant, and the condenser building.
    block(shapes, BRICK, [0, 13, -61.5, -46], 0, 6, burnside);
    for (const s of [-61.5, -53.75]) {
      gable(shapes, [0, 13, s, s + 7.75], 6, 9, true, SLATE, BRICK, burnside);
      shapes.ownInk = true;
      for (const t of [2.4, 6, 9.6]) {
        shapes.color = SKY;
        // Skylights, on the slope that faces us.
        const up = (side: number) => 9.06 - ((side - s - 3.875) / 3.875) * 3;
        shapes.polygon([burnside.at(t, s + 4.8, up(s + 4.8)), burnside.at(t + 1.6, s + 4.8, up(s + 4.8)), burnside.at(t + 1.6, s + 6.6, up(s + 6.6)), burnside.at(t, s + 6.6, up(s + 6.6))], true);
      }
      shapes.ownInk = false;
    }
    addPart(shapes, [14, 27, -61.5, -46], 0, 15);
    addHip(shapes, [13.4, 27.6, -62.1, -45.4], 15, 19);
    addWindows(shapes, new Axis(spot(14, -46), spot(27, -46)), 0.6, 12.4, 4, [7.4, 11]);
  },
  replaces: ([[-914, -320], [-914.5, -335], [-899, -341.5], [-898.5, -326], [-915, -368.5], [-902, -369], [-917.5, -349.5]] as Flat[]).map((at) => ({ at, reach: 2.5 })),
  clearings: [
    { from: spot(-6, 6), to: spot(36, 6), reach: 8 },
    { from: spot(8, -39), reach: 7 },
  ],
};
