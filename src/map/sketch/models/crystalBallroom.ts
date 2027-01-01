// The Crystal Ballroom. In life the big arched windows look north onto Burnside, away
// from us. Here the back wall has a copy of them, with the dance under way.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { arch } from "./schnitz";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const BRICK = rgb("#9c4a40");
const PIER = rgb("#b65b4b");
const BUFF = rgb("#e3c48f");
const TRIM = rgb("#efe3cc");
const TIN = rgb("#a8323a");
const GLASS = rgb("#4c5566");
const GLOW = rgb("#f6cf78");
const DANCER = rgb("#5b3340");
const ROOF = rgb("#dddcd8");

const [NW, NE, SE, SW]: Flat[] = [[-1084, -292], [-1034, -293], [-1045, -265], [-1088, -282]];
const TOP = 17;
const ARCHES = 7;
const [SILL, CROWN] = [8.8, 14.7];

/** Somebody in the window, partway through a bounce. */
function dancer(shapes: Shapes, wall: Axis, t: number, lean: number, up: number) {
  const low = SILL + up;
  const at = (x: number, z: number) => wall.at(t + x, 0.36, low + z);
  shapes.color = DANCER;
  shapes.polygon([at(lean - 0.28, 1.5), at(lean + 0.28, 1.5), at(0.34, 0), at(-0.34, 0)], true);
  shapes.polygon(Array.from({ length: 8 }, (_, i) => at(lean * 1.35 + Math.cos((-i / 4) * Math.PI) * 0.34, 1.9 + Math.sin((-i / 4) * Math.PI) * 0.36)), true);
  shapes.newPart();
  shapes.beam(at(lean - 0.2, 1.4), at(lean - 0.75, 2.1), 0.16);
  shapes.beam(at(lean + 0.2, 1.4), at(lean + 0.75, lean > 0 ? 2.2 : 1), 0.16);
}

/** The Burnside front: a plain bay at each end, seven arches between, and a red tin eave. */
function addFront(shapes: Shapes, wall: Axis) {
  const end = 5;
  const bay = (wall.length - end * 2) / ARCHES;
  shapes.color = TRIM;
  shapes.prism(outline(wall, 0, wall.length, 0, 0.35), 4.9, 5.4);
  for (const t of [end / 2, wall.length - end / 2]) {
    shapes.color = TRIM;
    pane(shapes, wall, t, 3.6, 0.1, 15.3, 16.5);
    shapes.color = GLASS;
    for (const by of [-0.95, 0.95]) for (const low of [6, 9.4]) pane(shapes, wall, t + by, 1.3, 0.1, low, low + 2.3);
    pane(shapes, wall, t, 3.2, 0.1, 13, 14.4);
  }
  for (let i = 0; i < ARCHES; i++) {
    const t = end + bay * (i + 0.5);
    shapes.color = TRIM;
    arch(shapes, wall, t, bay - 0.9, 0.12, SILL - 0.3, CROWN + 0.3);
    shapes.color = GLOW;
    arch(shapes, wall, t, bay - 1.5, 0.22, SILL, CROWN);
    shapes.color = GLASS;
    for (const by of [-1.1, 1.1]) pane(shapes, wall, t + by, 1.5, 0.1, 6, 7.9);
    pane(shapes, wall, t, bay - 1.2, 0.1, 0.5, 4.1);
    for (const [by, up] of [[-0.75, (i * 0.37) % 0.8], [0.8, (i * 0.53 + 0.4) % 0.8]]) dancer(shapes, wall, t + by, i % 2 ? 0.15 : -0.15, up);
    // The bars, behind a dancer but thin enough not to mind.
    shapes.color = TRIM;
    shapes.newPart();
    shapes.beam(wall.at(t - bay / 2 + 0.8, 0.28, 12.4), wall.at(t + bay / 2 - 0.8, 0.28, 12.4), 0.14);
    shapes.beam(wall.at(t, 0.28, SILL), wall.at(t, 0.28, CROWN), 0.12);
  }
  for (let i = 0; i <= ARCHES; i++) {
    const t = end + bay * i;
    shapes.color = PIER;
    shapes.prism(outline(wall, t - 0.35, t + 0.35, 0, 0.5), 5.4, 15);
    shapes.color = BUFF;
    pane(shapes, wall, t, 0.5, 0.56, 13.2, 13.7);
  }
  const [from, to] = [end - 0.5, wall.length - end + 0.5];
  shapes.color = TIN;
  shapes.newPart();
  shapes.polygon([wall.at(from, -2.6, TOP + 1.5), wall.at(to, -2.6, TOP + 1.5), wall.at(to, 1.3, 15.4), wall.at(from, 1.3, 15.4)], true);
  shapes.polygon([wall.at(from, 1.3, 15.4), wall.at(to, 1.3, 15.4), wall.at(to, 1.3, 15), wall.at(from, 1.3, 15)], true);
  for (const [t, far] of [[from, false], [to, true]] as const) {
    const side: Vec[] = [wall.at(t, -2.6, TOP + 1.5), wall.at(t, 1.3, 15.4), wall.at(t, -2.6, 15)];
    shapes.polygon(far ? side.reverse() : side, true);
  }
  // Two eyebrow windows in it.
  for (const i of [1, 5]) {
    const t = end + bay * (i + 0.5);
    shapes.color = TIN;
    arch(shapes, wall, t, 2.8, 0.75, 15.7, 17.3);
    shapes.color = GLASS;
    arch(shapes, wall, t, 1.9, 0.85, 15.9, 16.9);
  }
}

export const crystalBallroom: Landmark = {
  add: (shapes) => {
    shapes.color = BRICK;
    shapes.prism([NW, NE, SE, SW], 0, TOP);
    shapes.color = TRIM;
    shapes.prism([NW, NE, SE, SW], TOP, TOP + 0.4);
    const inside = (by: number) => [NW, NE, SE, SW].map(([x, y]): Flat => [-1062.5 + (x + 1062.5) * by, -281 + (y + 281) * by]);
    shapes.color = ROOF;
    shapes.prism(inside(0.97), TOP + 0.4, TOP + 0.5);
    addFront(shapes, new Axis(NE, NW));
    addFront(shapes, new Axis(SW, SE));
    // Two eight-sided vents, over the dance floor.
    for (const at of [[-1069, -283.5], [-1054, -281.5]] as Flat[]) {
      shapes.color = TRIM;
      shapes.turned(at, [[2, TOP + 0.4], [2, TOP + 1.5]], 8);
      shapes.color = GLASS;
      shapes.turned(at, [[2.4, TOP + 1.5], [0.05, TOP + 2.9]], 8);
    }
    const west = new Axis(NW, SW);
    shapes.color = GLASS;
    arch(shapes, west, west.length / 2, 3.4, 0.12, 0, 4.4);
    for (const low of [6, 9.4]) for (const t of [3, 7.6]) pane(shapes, west, t, 1.8, 0.12, low, low + 2.3);
  },
  replaces: [{ at: [-1061, -279], reach: 4 }],
  clearings: [{ from: [-1070, -262], to: [-1036, -254], reach: 12 }, { from: [-1028, -256], reach: 5 }],
  // The shops behind it, which the map data has at 15 meters. From the air they look lower, and they would hide the dancing.
  facades: [{ at: [-1079, -262], reach: 5, look: 0, tall: 6, over: 10 }, { at: [-1078.5, -261.5], reach: 2, look: 0, tall: 6, over: 10 }],
};
