// Pioneer Courthouse, and the two halves of Pioneer Place in front of it: one with a
// glass pyramid, one with a glass dome, and a glass bridge over Fourth between them.
// The cupola, the pyramid and the dome are all taller than life.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { arch } from "./schnitz";
import { Axis, type Shapes, type Vec, outline, pane, windowKinds } from "./Shapes";

const STONE = rgb("#dfd0b3");
const TRIM = rgb("#f3e9d3");
const METAL = rgb("#a7b4c4");
const COPPER = rgb("#8a9a8c");
const DARK = rgb("#4b5260");
const PALE = rgb("#f3eef1");
const EAVES = rgb("#b9cbe0");
const WHITE = rgb("#f7f5ef");
const ASPHALT = rgb("#8f8988");
const GLASS = rgb("#5fb3ae");
const DEEP = rgb("#3c8a8c");
const FRAME = rgb("#d3efea");
const MACHINE = rgb("#cfd3d6");
const RED = rgb("#d8503f");

/** From the middle of a building: `t` is toward the river, `side` is toward Yamhill. */
const around = ([x, y]: Flat, [dx, dy]: Flat) => new Axis([x, y], [x + dx, y + dy]);
const court = around([-558.95, 173.95], [34.3, 13]);
const atrium = around([-472.65, 207.15], [57.3, 22.6]);
const rotunda = around([-393, 237.7], [57.7, 22.1]);

/** In a building's own terms: west, east, north, south. */
type Box = [t0: number, t1: number, s0: number, s1: number];
const square = (r: number, t = 0, s = 0): Box => [t - r, t + r, s - r, s + r];
const grow = ([t0, t1, s0, s1]: Box, by: number): Box => [t0 - by, t1 + by, s0 - by, s1 + by];

function block(shapes: Shapes, line: Axis, color: number[], box: Box, low: number, high: number, taper = 1) {
  shapes.color = color;
  shapes.prism(outline(line, ...box), low, high, taper);
}

/** Walls around an outline, with a whole number of windows on each. */
export function addWalls(shapes: Shapes, corners: Flat[], low: number, top: number, kind: keyof typeof windowKinds, color: number[]) {
  const every = windowKinds[kind].every[0];
  shapes.color = color;
  shapes.windows = kind;
  shapes.newPart();
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length];
    const end = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / every) * every;
    shapes.polygon([[...a, top], [...b, top], [...b, low], [...a, low]], true, [0, end, end, 0]);
  });
  shapes.windows = undefined;
}

/** Four slopes from one rectangle up to a smaller one, and the top if there's any left. */
function addSlopes(shapes: Shapes, line: Axis, color: number[], lower: Box, low: number, upper: Box, high: number) {
  const [a, b] = [outline(line, ...lower), outline(line, ...upper)];
  shapes.color = color;
  a.forEach((p, i) => {
    const j = (i + 1) % 4;
    shapes.polygon([[...a[j], low], [...p, low], [...b[i], high], [...b[j], high]], true);
  });
  if (upper[1] - upper[0] > 0.1 && upper[3] - upper[2] > 0.1) shapes.polygon(b.map((p): Vec => [...p, high]), true);
}

/** The bars between the panes, on all four slopes. */
function addBars(shapes: Shapes, line: Axis, lower: Box, low: number, upper: Box, high: number, count: number) {
  const [a, b] = [outline(line, ...lower), outline(line, ...upper)];
  // Where they'd all meet in a point, only the ones on the corners go to the top.
  const stop = upper[1] - upper[0] > 1 ? 1 : 0.72;
  const mix = (p: Flat, q: Flat, k: number): Flat => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  shapes.color = FRAME;
  shapes.newPart();
  a.forEach((p, i) => {
    const j = (i + 1) % 4;
    for (let k = 0; k < count; k++) {
      const [from, to, up] = [mix(p, a[j], k / count), mix(b[i], b[j], k / count), k ? stop : 1];
      shapes.beam([...from, low + 0.1], [...mix(from, to, up), low + (high - low) * up + 0.1], k ? 0.25 : 0.5);
    }
    const [from, to, z] = [mix(p, b[i], 0.5), mix(a[j], b[j], 0.5), (low + high) / 2 + 0.1];
    shapes.beam([...from, z], [...to, z], 0.25);
  });
}

/** A roof with a gable at the end `out` meters along, running back to `back`. */
function addGable(shapes: Shapes, line: Axis, color: number[], front: number[], back: number, out: number, middle: number, half: number, low: number, high: number) {
  const at = (t: number, s: number, z: number) => line.at(t, middle + s, z);
  shapes.color = color;
  shapes.polygon([at(back, -half, low), at(out, -half, low), at(out, 0, high), at(back, 0, high)], true);
  shapes.polygon([at(out, half, low), at(back, half, low), at(back, 0, high), at(out, 0, high)], true);
  shapes.color = front;
  shapes.polygon([at(out, 0, high), at(out, -half, low), at(out, half, low)], true);
}

function addCourthouse(shapes: Shapes) {
  const top = 14;
  const half = 18.9;
  // A long part along Fifth, and two wings reaching back toward the square.
  const parts: [box: Box, ridge: Box][] = [
    [[-18.2, 6, -half, -6.5], [-11.5, 10, -12.7, -12.7]],
    [[-18.2, 6, 6.5, half], [-11.5, 10, 12.7, 12.7]],
    [[2, 17.6, -half, half], [9.8, 9.8, -11.5, 11.5]],
  ];
  block(shapes, court, GLASS, [-15, 2, -6.5, 6.5], 0, 5);
  for (const [box, ridge] of parts) {
    addWalls(shapes, outline(court, ...box), 0, top - 1, "pioneer", STONE);
    block(shapes, court, TRIM, grow(box, 0.25), 4.3, 4.9);
    block(shapes, court, TRIM, grow(box, 0.7), top - 1, top);
    addSlopes(shapes, court, METAL, grow(box, 0.9), top, ridge, top + 4.6);
  }

  // The middle of the front on Fifth stands out a little, under a gable.
  block(shapes, court, STONE, [17, 19.4, -6.2, 6.2], 0, top);
  block(shapes, court, TRIM, [17, 19.9, -6.8, 6.8], top - 1, top);
  addGable(shapes, court, METAL, TRIM, 9.8, 20, 0, 7.2, top, top + 4.2);
  const corner = (t: number, s: number) => court.at(t, s, 0).slice(0, 2) as Flat;
  const front = new Axis(corner(19.4, 6.2), corner(19.4, -6.2));
  for (const s of [-3.9, 0, 3.9]) {
    shapes.color = DARK;
    arch(shapes, front, 6.2 + s, 2, 0.1, s ? 1.2 : 0, 3.7);
    pane(shapes, front, 6.2 + s, 1.5, 0.1, 5.7, 9);
    pane(shapes, front, 6.2 + s, 1.5, 0.1, 10.3, 11.9);
    shapes.color = TRIM;
    pane(shapes, front, 6.2 + s, 2.4, 0.15, 9.1, 9.6);
  }

  for (const s of [-15.6, -9.4, 9.4, 15.6]) {
    for (const t of [-5.5, 14]) {
      block(shapes, court, STONE, square(0.75, t, s), top + 1, top + 6);
      block(shapes, court, DARK, square(0.95, t, s), top + 6, top + 6.5);
    }
  }

  // The cupola: eight sides, an arched window in each, a copper dome and a flagpole.
  const [x, y] = corner(7.6, 0);
  const ring = (r: number) => Array.from({ length: 8 }, (_, i): Flat => [x + Math.cos(court.heading + ((i + 0.5) / 4) * Math.PI) * r, y + Math.sin(court.heading + ((i + 0.5) / 4) * Math.PI) * r]);
  const low = top + 3;
  shapes.color = TRIM;
  shapes.prism(ring(5), low, low + 2.6);
  shapes.prism(ring(4.1), low + 2.6, low + 9);
  shapes.color = DARK;
  ring(4.1).forEach((a, i, all) => {
    const side = new Axis(a, all[(i + 1) % 8]);
    arch(shapes, side, side.length / 2, 1.7, -0.1, low + 3.3, low + 8);
  });
  shapes.color = TRIM;
  shapes.prism(ring(4.9), low + 9, low + 9.9);
  shapes.color = COPPER;
  const dome = low + 9.9;
  shapes.turned([x, y], [[4.4, dome], [4.1, dome + 1.7], [3.1, dome + 3.4], [1.6, dome + 4.6], [0.7, dome + 5], [0.6, dome + 6.1], [0.05, dome + 6.6]], 16);
  shapes.color = rgb("#d9a63c");
  shapes.newPart();
  shapes.beam([x, y, dome + 6.4], [x, y, dome + 11.5], 0.35);
}

/** A glass gable in the middle of a wall, over a way in. `line` points out of the building. */
function addGlassDoor(shapes: Shapes, line: Axis, out: number, middle: number) {
  block(shapes, line, GLASS, [out - 4, out + 0.9, middle - 3.4, middle + 3.4], 0, 11.5);
  addGable(shapes, line, EAVES, GLASS, out - 7, out + 1.2, middle, 4, 11.5, 15.8);
}

function addAtrium(shapes: Shapes) {
  const [edge, top] = [30.7, 11];
  // The corner by the courthouse is a round one.
  const rim = (r: number): Flat[] => {
    const turn = 9 - (edge - r);
    const round = Array.from({ length: 7 }, (_, i): Flat => {
      const angle = Math.PI + (i / 12) * Math.PI;
      return [turn - r + Math.cos(angle) * turn, turn - r + Math.sin(angle) * turn];
    });
    return ([...round, [r, -r], [r, r], [-r, r]] as Flat[]).map(([t, s]) => atrium.at(t, s, 0).slice(0, 2) as Flat);
  };
  addWalls(shapes, rim(edge), 0, top, "pioneerPlace", PALE);
  // The roof leans in from every side, and then drops to a flat white one.
  const [outer, crest, inner] = [rim(edge + 0.6), rim(edge - 5), rim(edge - 5.5)];
  shapes.color = EAVES;
  shapes.newPart();
  const skirt = (a: Flat[], low: number, b: Flat[], high: number) =>
    a.forEach((p, i) => {
      const j = (i + 1) % a.length;
      // The round corner is one piece, and the straight sides each have their own.
      shapes.polygon([[...a[j], low], [...p, low], [...b[i], high], [...b[j], high]], i > 5);
    });
  skirt(outer, top, crest, top + 4);
  skirt(crest, top + 4, inner, top + 2.4);
  const roof = top + 2.4;
  shapes.color = WHITE;
  shapes.polygon(inner.map((p): Vec => [...p, roof]), true);
  block(shapes, atrium, EAVES, [-13, 11, -23.5, -18.5], roof, roof + 1.8);
  block(shapes, atrium, MACHINE, [-11.5, 9.5, -22.5, -19.5], roof + 1.8, roof + 2.2);

  // The skylight: a wide skirt of glass with four feet, and a pyramid on top.
  const [wide, neck] = [square(14), square(8.2)];
  for (const t of [-1, 1]) {
    for (const s of [-1, 1]) {
      const foot = square(3.2, t * 13.3, s * 13.3);
      addSlopes(shapes, atrium, DEEP, foot, roof, square(1.4, t * 11.7, s * 11.7), roof + 3.2);
    }
  }
  addSlopes(shapes, atrium, GLASS, wide, roof, neck, roof + 5);
  addBars(shapes, atrium, wide, roof, neck, roof + 5, 7);
  block(shapes, atrium, DEEP, neck, roof + 5, roof + 7);
  const [eave, tip] = [square(9), square(0.05)];
  addSlopes(shapes, atrium, GLASS, eave, roof + 7, tip, roof + 16);
  addBars(shapes, atrium, eave, roof + 7, tip, roof + 16, 5);

  const south = new Axis([-472.65, 207.15], atrium.at(0, 10, 0).slice(0, 2) as Flat);
  addGlassDoor(shapes, south, edge, 0);
  addGlassDoor(shapes, atrium, edge, 0.7);
}

/** Over Fourth, for anyone who would rather not go outside. */
function addBridge(shapes: Shapes) {
  const line = new Axis(atrium.at(31.6, 0.7, 0).slice(0, 2) as Flat, rotunda.at(-30.5, -4.6, 0).slice(0, 2) as Flat);
  const [end, half] = [line.length, 2.3];
  block(shapes, line, PALE, [0, end, -half, half], 6, 7);
  block(shapes, line, GLASS, [0, end, -half + 0.1, half - 0.1], 7, 9.6);
  const at = (t: number, s: number, z: number) => line.at(t, s, z);
  shapes.color = GLASS;
  shapes.polygon([at(0, -half, 9.6), at(end, -half, 9.6), at(end, 0, 11.2), at(0, 0, 11.2)], true);
  shapes.polygon([at(end, half, 9.6), at(0, half, 9.6), at(0, 0, 11.2), at(end, 0, 11.2)], true);
  shapes.color = FRAME;
  shapes.newPart();
  const count = 7;
  for (let k = 0; k <= count; k++) {
    const t = (end * k) / count;
    for (const s of [-half, half]) {
      shapes.beam(at(t, s, 7), at(t, s, 9.6), 0.3);
      shapes.beam(at(t, s, 9.7), at(t, 0, 11.3), 0.3);
    }
  }
}

function addRotunda(shapes: Shapes) {
  const [edge, notch] = [30.9, 6.6];
  const top = 24;
  // Each corner is a lower piece with a terrace, tucked into a notch of the tall part.
  const notched = (r: number): Flat[] => {
    const n = r - (edge - notch);
    const k = r - n;
    return ([[-k, -r], [k, -r], [k, -k], [r, -k], [r, k], [k, k], [k, r], [-k, r], [-k, k], [-r, k], [-r, -k], [-k, -k]] as Flat[]).map(([t, s]) => rotunda.at(t, s, 0).slice(0, 2) as Flat);
  };
  const cap = (color: number[], r: number, z: number) => {
    shapes.color = color;
    shapes.polygon(notched(r).map((p): Vec => [...p, z]), true);
  };
  const sides = (color: number[], r: number, low: number, high: number) => {
    shapes.color = color;
    shapes.newPart();
    notched(r).forEach((a, i, all) => {
      const b = all[(i + 1) % all.length];
      shapes.polygon([[...a, high], [...b, high], [...b, low], [...a, low]], i > 0);
    });
  };
  addWalls(shapes, notched(edge), 0, 17.4, "rotunda", PALE);
  sides(PALE, edge, 17.4, top - 2.6);
  sides(DEEP, edge - 0.2, top - 2.6, top);
  for (const t of [-1, 1]) {
    for (const s of [-1, 1]) {
      const middle = edge - notch / 2;
      const box = square(notch / 2, t * middle, s * middle);
      addWalls(shapes, outline(rotunda, ...box), 0, 12.5, "rotunda", PALE);
      block(shapes, rotunda, WHITE, grow(box, 0.3), 12.5, 13.3);
      block(shapes, rotunda, ASPHALT, grow(box, -0.8), 13.3, 13.4);
      // Glass all the way up inside the notch.
      const inside = edge - notch;
      block(shapes, rotunda, GLASS, [Math.min(t * inside, t * (inside + 0.4)), Math.max(t * inside, t * (inside + 0.4)), Math.min(s * inside, s * edge), Math.max(s * inside, s * edge)], 13.4, top - 0.4);
      block(shapes, rotunda, GLASS, [Math.min(t * inside, t * edge), Math.max(t * inside, t * edge), Math.min(s * inside, s * (inside + 0.4)), Math.max(s * inside, s * (inside + 0.4))], 13.4, top - 0.4);
    }
  }
  // A few small square windows high up, and red awnings near two corners.
  for (const turn of [0, 1]) {
    const out = turn ? rotunda : new Axis([-393, 237.7], rotunda.at(0, 10, 0).slice(0, 2) as Flat);
    const wall = new Axis(out.at(edge, 24, 0).slice(0, 2) as Flat, out.at(edge, -24, 0).slice(0, 2) as Flat);
    shapes.color = DARK;
    for (const t of [10.1, 17.1, 24, 30.9, 37.9]) pane(shapes, wall, t, 1.3, 0.1, 18.6, 19.9);
    shapes.color = RED;
    for (const t of turn ? [3.2, 10.1, 37.9, 44.8] : [37.9, 44.8]) pane(shapes, wall, t, 3.2, 0.5, 10.2, 11.8);
  }
  cap(EAVES, edge + 0.3, top);
  cap(ASPHALT, edge - 0.9, top + 0.15);

  // Machines in pale frames, on all four sides of the dome.
  const pit = (box: Box) => {
    block(shapes, rotunda, WHITE, box, top, top + 1);
    block(shapes, rotunda, DARK, grow(box, -0.7), top + 1, top + 1.1);
  };
  for (const [t, s] of [[0, -18.3], [-18.3, 0], [18.3, 0], [0, 18.3]]) {
    pit(square(5, t, s));
    block(shapes, rotunda, MACHINE, [t - 3, t + 2.6, s - 3, s - 0.4], top + 1.1, top + 2.7);
    block(shapes, rotunda, MACHINE, [t - 2, t + 3, s + 0.6, s + 3], top + 1.1, top + 2.2);
  }
  for (const box of [[24.5, 29, -20, -7], [24.5, 29, 8, 21], [-29, -24.5, -21, -11], [-29, -24.5, 11, 21]] as Box[]) pit(box);

  // The dome: glass in twelve slices, with a small dark one in the middle.
  const center = rotunda.at(0, 0, 0).slice(0, 2) as Flat;
  const profile: Flat[] = [[13.2, top + 1.6], [11.4, top + 4.4], [8, top + 7], [3.9, top + 8.8]];
  shapes.color = WHITE;
  shapes.turned(center, [[13.9, top], [13.9, top + 1.4], [13, top + 1.6]], 24);
  shapes.color = GLASS;
  shapes.turned(center, profile, 12);
  shapes.color = DEEP;
  shapes.turned(center, [[3.9, top + 8.8], [0.02, top + 10.4]], 12);
  shapes.color = FRAME;
  shapes.newPart();
  const spot = ([r, z]: Flat, i: number): Vec => [center[0] + Math.cos((i / 6) * Math.PI) * r, center[1] + Math.sin((i / 6) * Math.PI) * r, z + 0.12];
  for (let i = 0; i < 12; i++) {
    for (let k = 1; k < profile.length; k++) shapes.beam(spot(profile[k - 1], i), spot(profile[k], i), 0.45);
    for (const ring of profile.slice(1)) shapes.beam(spot(ring, i), spot(ring, i + 1), 0.3);
  }
}

export const pioneer: Landmark = {
  add(shapes) {
    shapes.ownInk = true;
    addCourthouse(shapes);
    addAtrium(shapes);
    addBridge(shapes);
    addRotunda(shapes);
    shapes.ownInk = false;
  },
  replaces: [
    { at: [-559, 176], reach: 16 },
    { at: [-472.5, 208.5], reach: 5 },
    { at: [-393, 237.7], reach: 5 },
    // The corners of the one with the dome.
    ...([[-377.4, 273], [-428.1, 253.4], [-409.1, 202.2], [-357.9, 222.2]] as Flat[]).map((at) => ({ at, reach: 3 })),
  ],
  // One tree on the map stands on the roof with the dome.
  clearings: [{ from: [-393, 237.7], reach: 27 }],
};
