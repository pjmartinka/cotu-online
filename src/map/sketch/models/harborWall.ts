// The harbor wall along Waterfront Park, from the Steel Bridge to the Hawthorne Bowl.
// The map's ground is flat and level with the river, so instead of raising the park,
// the wall goes down below zero. From above that looks the same as a park up high.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, outline } from "./Shapes";

/** Where the river is, below the park. For whatever is tied up right by the wall. */
export const RIVER = -6;
const CONCRETE = rgb("#bfc0b6");
const WET = rgb("#7d8b8a");
const COPING = rgb("#e9e1d0");
export const PAVING = rgb("#f1eadb");
const RAILING = rgb("#4a5863");

// Exactly where the map data has the edge of the water, north to south.
const north: Flat[] = [
  [64.4, -741.7], [76.5, -713.3], [86.1, -687.8], [95.3, -663.2], [104.1, -636], [125.4, -537], [133.1, -487.2], [154.3, -352.6], [156.4, -333.4], [154.7, -307.5], [149.2, -257.4],
  [146.3, -248], [149.2, -237.7], [149.2, -225.6], [144.7, -216.4], [136.3, -169.6], [128.4, -130.7], [120, -95.2], [108.3, -53.4], [97.4, -21.6], [-4.6, 235], [-48.9, 349.5], [-114.4, 537.6],
];
const south: Flat[] = [[-124, 569.7], [-156.7, 694.3], [-160, 717.7], [-161.3, 748.6], [-161.3, 782.9], [-165, 785.4]];

/** One stretch of wall, up to this height. The river is on its left. */
export function addWall(shapes: Shapes, from: Flat, to: Flat, top = 0) {
  const line = new Axis(from, to);
  const { length } = line;
  shapes.color = CONCRETE;
  shapes.prism(outline(line, 0, length, 0, 1.4), RIVER, top);
  shapes.color = WET;
  shapes.prism(outline(line, 0, length, -0.35, 1.4), RIVER, RIVER + 1.6);
}

function addRailing(shapes: Shapes, line: Axis) {
  // The path along the top.
  shapes.ownInk = true;
  shapes.color = PAVING;
  shapes.polygon([line.at(0, 1, 0.04), line.at(line.length, 1, 0.04), line.at(line.length, 6.5, 0.04), line.at(0, 6.5, 0.04)], true);
  shapes.ownInk = false;
  shapes.color = COPING;
  shapes.prism(outline(line, -0.2, line.length + 0.2, -0.5, 1.7), -0.7, 0.3);
  shapes.color = RAILING;
  shapes.newPart();
  shapes.beam(line.at(0, 0.3, 1.6), line.at(line.length, 0.3, 1.6), 0.22);
  const posts = Math.max(1, Math.round(line.length / 7));
  for (let i = 0; i <= posts; i++) shapes.beam(line.at((i / posts) * line.length, 0.3, 0.3), line.at((i / posts) * line.length, 0.3, 1.7), 0.3);
  // Joints in the concrete.
  shapes.color = WET;
  shapes.newPart();
  for (let i = 1; i < posts; i += 2) shapes.beam(line.at((i / posts) * line.length, -0.06, -0.8), line.at((i / posts) * line.length, -0.06, RIVER + 1.6), 0.2);
}

function addHarborWall(shapes: Shapes) {
  for (const path of [north, south]) {
    for (let i = 1; i < path.length; i++) {
      addWall(shapes, path[i - 1], path[i]);
      addRailing(shapes, new Axis(path[i - 1], path[i]));
    }
  }
}

export const harborWall: Landmark = { add: addHarborWall };
