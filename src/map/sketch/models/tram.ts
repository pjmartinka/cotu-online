// The aerial tram, from South Waterfront up to the hospital. The map's ground is
// flat, so the hill is missing and the top station stands on longer legs.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { BANDS, GLASS, type Landmark } from "./landmark";
import { Axis, type Shapes, type Vec } from "./Shapes";

/** Each of the two tracks: from the bottom station, over the tower, to the top one. */
const TRACKS: Vec[][] = [
  [[8, 2319, 13], [-95, 2316.5, 66], [-994, 2295, 52]],
  [[8, 2329.3, 13], [-95, 2326.8, 66], [-994, 2305, 52]],
];
// How far the cable hangs down in the middle of each stretch.
const SAG = [2, 19];

const lengths = TRACKS[0].slice(1).map((spot, i) => Math.hypot(spot[0] - TRACKS[0][i][0], spot[2] - TRACKS[0][i][2]));
const whole = lengths[0] + lengths[1];

/** A spot on the cable: 0 is the bottom station and 1 the top. */
export function cableAt(track: number, along: number): Vec {
  const gone = along * whole;
  const part = gone > lengths[0] ? 1 : 0;
  const t = part ? (gone - lengths[0]) / lengths[1] : gone / lengths[0];
  const [a, b] = [TRACKS[track][part], TRACKS[track][part + 1]];
  const [x, y, z] = a.map((v, i) => v + (b[i] - v) * t);
  return [x, y, z - SAG[part] * 4 * t * (1 - t)];
}

const topStation: Flat = [-1006, 2301];

function addTram(shapes: Shapes) {
  shapes.color = rgb("#5d666e");
  shapes.newPart();
  for (const track of [0, 1]) {
    const steps = 48;
    for (let i = 0; i < steps; i++) shapes.beam(cableAt(track, i / steps), cableAt(track, (i + 1) / steps), 0.5);
  }

  // The tower leans back a little, narrows, and spreads out again at the top.
  shapes.color = rgb("#c3ccd2");
  const [foot, top]: Vec[] = [[-86, 2321.7, 0], [-95, 2321.7, 63]];
  const corners = (at: Vec, across: number, deep: number) =>
    ([[-across, -deep], [across, -deep], [across, deep], [-across, deep]] as Flat[]).map(([u, v]): Vec => [at[0] + u, at[1] + v, at[2]]);
  const waist: Vec = [foot[0] * 0.35 + top[0] * 0.65, 2321.7, 41];
  const levels = [corners(foot, 4.5, 4.5), corners(waist, 1.8, 1.8), corners(top, 2, 8.5)];
  for (let level = 1; level < levels.length; level++) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      shapes.polygon([levels[level][i], levels[level][j], levels[level - 1][j], levels[level - 1][i]], true);
    }
  }
  shapes.color = rgb("#8d99a3");
  shapes.prism(corners(top, 3.6, 9).map(([x, y]): Flat => [x, y]), 63, 65.5);

  // The bottom station: a floating roof over the platform.
  const bottom = new Axis([2, 2324], [28, 2324.6]);
  const box = (axis: Axis, t0: number, t1: number, r: number) =>
    ([[t0, -r], [t1, -r], [t1, r], [t0, r]] as Flat[]).map(([t, side]) => axis.at(t, side, 0).slice(0, 2) as Flat);
  shapes.color = rgb("#d9dee1");
  shapes.prism(box(bottom, 0, 26, 10), 0, 5);
  shapes.color = rgb("#7f8c96");
  shapes.newPart();
  for (const t of [3, 23]) for (const side of [-9, 9]) shapes.beam(bottom.at(t, side, 5), bottom.at(t, side, 15), 0.9);
  shapes.color = rgb("#eef2f3");
  shapes.prism(box(bottom, -3, 28, 12), 15, 17);

  // The top one, up on its legs, with a bridge over to the hospital.
  const high = new Axis([-992, 2299.6], [-1020, 2299]);
  shapes.color = rgb("#aab4bb");
  shapes.prism(box(high, 5, 24, 5), 0, 40);
  shapes.newPart();
  for (const side of [-9, 9]) {
    shapes.beam(high.at(4, side, 0), high.at(12, side, 40), 1.6);
    shapes.beam(high.at(24, side, 0), high.at(16, side, 40), 1.6);
  }
  shapes.color = rgb("#dce2e5");
  shapes.prism(box(high, -1, 27, 11), 40, 43);
  shapes.color = rgb("#7f8c96");
  shapes.newPart();
  for (const t of [1, 25]) for (const side of [-10, 10]) shapes.beam(high.at(t, side, 43), high.at(t, side, 54), 0.9);
  shapes.color = rgb("#f3f6f7");
  shapes.prism(box(high, -4, 30, 13), 54, 56.5);
  shapes.color = rgb("#9fc4cf");
  shapes.prism(box(new Axis([-1018, 2297], [-1040, 2277]), 0, 30, 2.4), 32, 37);
}

const facades: Landmark["facades"] = [
  // The hospital at the top. Taller here, to make up for the missing hill.
  { at: [-1030, 2260], reach: 14, look: BANDS, color: "#f0e4cf", tall: 36, over: 4 },
  { at: [-1117, 2331], reach: 25, look: BANDS, color: "#e9d9c6", tall: 30, over: 4 },
  { at: [-1090, 2241], reach: 9, look: GLASS, color: "#8fc0cc", tall: 44, over: 20 },
];

export const tram: Landmark = { add: addTram, replaces: [{ at: topStation, reach: 9 }], clearings: [{ from: topStation, to: [-985, 2335], reach: 28 }], facades };
