// 1000 Broadway: metallic pink, stepped at both ends, with a bronze glass
// cylinder down the front and a dome of rings that got it called the Ban Roll-On.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline } from "./Shapes";

const PINK = rgb("#fbd5d6");
const ROOF = rgb("#e9cfc9");

// From Main Street up to Salmon. More than 0 is away from Broadway, the side we see.
const line = new Axis([-752.3, 387.4], [-730.8, 330.6]);
const WIDE = 27.3;
const spot = (t: number, side: number) => line.at(t, side, 0).slice(0, 2) as Flat;

const replaces: Landmark["replaces"] = [
  { at: [-730, 364], reach: 24 },
  ...([[-732.6, 332.2], [-752.7, 385.4], [-707.1, 341.1], [-727.8, 395.1], [-739.1, 386.9]] as Flat[]).map((at) => ({ at, reach: 4 })),
  { at: [-702.1, 373.9], reach: 5 }, // The garage
];

function round([t, side]: Flat, radius: number, sides = 24): Flat[] {
  return Array.from({ length: sides }, (_, i) => spot(t + Math.cos((-i / sides) * Math.PI * 2) * radius, side + Math.sin((-i / sides) * Math.PI * 2) * radius));
}

function addDome(shapes: Shapes, low: number) {
  const [radius, tall] = [14.4, 10];
  const middle: Flat = [30.4, WIDE / 2];
  shapes.color = rgb("#ee9fa6");
  shapes.prism(round(middle, 12.6, 32), low, low + 5, 1, false);
  const at = (turn: number, lean: number): Vec => line.at(middle[0] + Math.cos(turn) * Math.cos(lean) * radius, middle[1] + Math.sin(turn) * Math.cos(lean) * radius, low + 5 + Math.sin(lean) * tall);
  const SIDES = 28;
  const ring = (lean: number) => Array.from({ length: SIDES }, (_, i) => at((-i / SIDES) * Math.PI * 2, lean));
  const rings = [0, 0.24, 0.48, 0.72, 0.96, 1.2, 1.45];
  shapes.color = rgb("#a08f93");
  shapes.loft(rings.map(ring));
  shapes.color = rgb("#f3dcd9");
  shapes.ownInk = true;
  shapes.newPart();
  for (const lean of rings) ring(lean).forEach((from, i, all) => shapes.beam(from, all[(i + 1) % SIDES], 0.9));
  shapes.ownInk = false;
}

function addBroadwayTower(shapes: Shapes) {
  // Every step is whole windows wide, so they line up all the way down.
  const steps: [inset: number, top: number][] = [[0, 45.6], [3.04, 60.8], [6.08, 76], [12.16, 89.3]];
  let low = 0;
  for (const [inset, top] of steps) {
    const edge = outline(line, inset, line.length - inset, 0, WIDE);
    shapes.color = PINK;
    shapes.windows = "metallicPink";
    shapes.prism(edge, low, top);
    shapes.windows = undefined;
    shapes.color = ROOF;
    shapes.prism(outline(line, inset + 0.9, line.length - inset - 0.9, 0.9, WIDE - 0.9), top, top + 0.3);
    low = top;
  }
  shapes.color = rgb("#7a4a4c");
  shapes.windows = "bronze";
  shapes.prism(round([30.4, WIDE - 5.5], 9), 24, 90.5, 1, false);
  shapes.windows = undefined;
  addDome(shapes, 89.6);

  const garage = outline(line, 0, line.length, WIDE + 0.2, WIDE + 30.5);
  shapes.color = rgb("#ece7e1");
  shapes.windows = "garage";
  shapes.prism(garage, 0, 19);
  shapes.windows = undefined;
  shapes.prism(garage, 19, 20.2);
}

export const broadwayTower: Landmark = { add: addBroadwayTower, replaces };
