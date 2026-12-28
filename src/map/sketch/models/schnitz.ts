// The Schnitz: a big brick box with tall arches along Main Street, and a front
// on Broadway with a marquee and the tall Portland sign.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { BANDS, type Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const BRICK = rgb("#dd9467");
const TRIM = rgb("#f6dfbd");
const ROOF = rgb("#d3d0c4");
const DARK = rgb("#574a55");
const GOLD = rgb("#f2bd4b");

/** The wall along Main Street, from the Park Blocks down to Broadway. Below 0 is north, into the block. */
export const main = new Axis([-834.6, 356.2], [-777.7, 377.5]);
const spot = (t: number, side: number) => main.at(t, side, 0).slice(0, 2) as Flat;
const FRONT = 60.8;
const LOBBY = 17;

/** The Portland sign sticks out over Broadway, 35 meters tall instead of the real 20. The lights are in schnitzSign.ts. */
export const BLADE = { from: FRONT + 0.6, wide: 8, side: -2.6, low: 6.5, tall: 35 };

const replaces: Landmark["replaces"] = ([[-804.1, 338.2], [-808.7, 336.5], [-786.1, 331.1], [-784.6, 341.6], [-793, 356.2], [-788, 367.3], [-798.2, 307.9], [-810.8, 303.1]] as Flat[]).map((at) => ({ at, reach: 3 }));

/** An arch lying on a wall: straight sides with half a circle on top. */
export function arch(shapes: Shapes, line: Axis, t: number, wide: number, side: number, low: number, high: number) {
  const r = wide / 2;
  const top = Array.from({ length: 9 }, (_, i): Vec => line.at(t - Math.cos((i / 8) * Math.PI) * r, side, high - r + Math.sin((i / 8) * Math.PI) * r));
  shapes.polygon([...top, line.at(t + r, side, low), line.at(t - r, side, low)], true);
}

function box(shapes: Shapes, [t0, t1, s0, s1]: number[], top: number) {
  shapes.color = BRICK;
  shapes.prism(outline(main, t0, t1, s0, s1), 0, top - 1.4);
  shapes.color = TRIM;
  shapes.prism(outline(main, t0 - 0.5, t1 + 0.5, s0 - 0.5, s1 + 0.5), top - 1.4, top);
  shapes.color = ROOF;
  shapes.prism(outline(main, t0 + 0.6, t1 - 0.6, s0 + 0.6, s1 - 0.6), top, top + 0.2);
}

function addSchnitz(shapes: Shapes) {
  box(shapes, [0, 34.4, -55, 0], 27);
  box(shapes, [34.4, FRONT, -11.8, 0], LOBBY);
  // The stage end is a little higher, and somebody left a shed up there.
  shapes.color = ROOF;
  shapes.prism(outline(main, 2, 32, -53, -42), 27, 29);
  shapes.color = BRICK;
  shapes.prism(outline(main, 1.5, 7, -7, -1.5), 27, 30);

  for (let i = 0; i < 5; i++) {
    const t = 4.6 + i * 6.3;
    shapes.color = TRIM;
    arch(shapes, main, t, 4.4, 0.15, 7, 23);
    shapes.color = rgb("#c97d55");
    arch(shapes, main, t, 3.2, 0.3, 7.6, 22.2);
  }
  for (const t of [39, 45, 51]) {
    shapes.color = DARK;
    pane(shapes, main, t, 2.4, 0.15, 6.5, 12);
  }

  // The front: one great arched window above the marquee.
  const front = new Axis(spot(FRONT, 0), spot(FRONT, -11.8));
  shapes.color = TRIM;
  arch(shapes, front, 7.2, 7.6, 0.6, 5, 15.2);
  shapes.color = DARK;
  arch(shapes, front, 7.2, 5.8, 0.75, 5, 14.2);
  shapes.color = TRIM;
  shapes.newPart();
  for (const t of [5.9, 8.5]) shapes.beam(front.at(t, 0.9, 5), front.at(t, 0.9, 13.6), 0.4);
  shapes.color = DARK;
  pane(shapes, front, 5.9, 9.5, 0.6, 0.2, 3.8);

  // The marquee, gold on the edges and white where the names go.
  shapes.color = GOLD;
  shapes.prism(outline(main, FRONT, FRONT + 5, -12.4, 0.8), 3.9, 6.6);
  shapes.color = rgb("#fffaf0");
  pane(shapes, new Axis(spot(FRONT + 5, 0.8), spot(FRONT + 5, -12.4)), 6.6, 11.6, 0.12, 4.4, 6.1);
  pane(shapes, new Axis(spot(FRONT, 0.8), spot(FRONT + 5, 0.8)), 2.5, 3.8, 0.12, 4.4, 6.1);

  // The board of the sign. Its lit face is a picture on top of this.
  shapes.color = rgb("#1d5f74");
  shapes.prism(outline(main, BLADE.from + 0.5, BLADE.from + BLADE.wide - 0.5, BLADE.side - 1.6, BLADE.side), BLADE.low + 1.5, BLADE.low + BLADE.tall - 2.5);
}

export const schnitz: Landmark = {
  add: addSchnitz,
  replaces,
  facades: [
    { at: [-773, 339.9], reach: 4, look: 0, color: "#f0cf9f", over: 30 }, // The Heathman, next door
    // PacWest Center, two blocks toward us. It's really 127 meters, and would hide the sign.
    { at: [-696.7, 538.4], reach: 4, look: BANDS, color: "#c2ccd6", tall: 98, over: 90 },
    { at: [-696.7, 538.4], reach: 20, look: BANDS, color: "#c2ccd6", over: 20 },
  ],
  clearings: [{ from: spot(36, 6), to: spot(72, 6), reach: 9 }, { from: spot(68, 0), to: spot(68, -14), reach: 6 }],
};
