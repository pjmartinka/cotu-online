// The Vista Bridge: a concrete arch high over Jefferson Street and the MAX tracks.
// In life it points almost straight at us, so here it's turned to show its side.
// src/map/vistaBend.ts has more on that, and raisedRoads.json has the road on both sides.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { PAVEMENT, STRIPE, listedRoads } from "./raisedRoads";
import { Axis, type Shapes, outline } from "./Shapes";

const [start, end] = listedRoads.find(({ name }) => name === "Vista Bridge")!.line;
const line = new Axis(start.slice(0, 2) as Flat, end.slice(0, 2) as Flat);
const DECK = start[2] + 0.3;
/** Underneath the roadway, where the columns stop. */
const UNDER = DECK - 1.9;
const HALF = 7;
/** Where the arch stands, along the bridge, and how high it gets. */
const FEET: Flat = [18, 94];
const CROWN = UNDER - 1.1;
const MIDDLE = (FEET[0] + FEET[1]) / 2;
const REACH = (FEET[1] - FEET[0]) / 2;
const RIBS = [-4.9, 4.9];

const ARCH = rgb("#dfd4bd");
const CONCRETE = rgb("#cdc2ac");
const SHADE = rgb("#ab9f8a");
const PALE = rgb("#e9e0cc");
const BRONZE = rgb("#55685c");
const LIGHT = rgb("#f6d98a");

const box = (shapes: Shapes, t0: number, t1: number, s0: number, s1: number, low: number, high: number) => shapes.prism(outline(line, t0, t1, s0, s1), low, high);
const archAt = (t: number) => CROWN * (1 - ((t - MIDDLE) / REACH) ** 2);

function addRib(shapes: Shapes, side: number) {
  const steps = 24;
  const joints = Array.from({ length: steps + 1 }, (_, i) => {
    const t = FEET[0] + ((FEET[1] - FEET[0]) * i) / steps;
    // Thinnest at the top.
    const thick = 2.3 + 1.7 * Math.abs((t - MIDDLE) / REACH) ** 2;
    return { t, top: archAt(t) + 0.1, low: Math.max(0, archAt(t) - thick) };
  });
  const [a, b] = [side - 1.1, side + 1.1];
  for (const [face, tone] of [[b, ARCH], [a, ARCH]] as const) {
    shapes.newPart();
    shapes.color = tone;
    for (let i = 1; i <= steps; i++) {
      const [p, q] = [joints[i - 1], joints[i]];
      shapes.polygon([line.at(p.t, face, p.top), line.at(q.t, face, q.top), line.at(q.t, face, q.low), line.at(p.t, face, p.low)]);
    }
  }
  for (const [edge, tone] of [["top", PALE], ["low", SHADE]] as const) {
    shapes.newPart();
    shapes.color = tone;
    for (let i = 1; i <= steps; i++) {
      const [p, q] = [joints[i - 1], joints[i]];
      shapes.polygon([line.at(p.t, a, p[edge]), line.at(q.t, a, q[edge]), line.at(q.t, b, q[edge]), line.at(p.t, b, p[edge])]);
    }
  }
}

/** A pair of columns with a beam across the top of them. */
function addColumns(shapes: Shapes, t: number, wide = 0.55) {
  shapes.color = CONCRETE;
  for (const side of RIBS) {
    const low = t > FEET[0] && t < FEET[1] ? archAt(t) : 0;
    if (UNDER - low < 1.2) continue;
    box(shapes, t - wide, t + wide, side - 0.7, side + 0.7, low, UNDER);
    box(shapes, t - wide - 0.3, t + wide + 0.3, side - 1, side + 1, UNDER - 0.8, UNDER);
  }
  shapes.color = SHADE;
  box(shapes, t - 0.35, t + 0.35, RIBS[0], RIBS[1], UNDER - 1, UNDER);
}

function addDeck(shapes: Shapes) {
  const { length } = line;
  shapes.color = CONCRETE;
  box(shapes, 0, length, -HALF, HALF, UNDER, DECK - 0.05);
  shapes.color = PAVEMENT;
  shapes.newPart();
  shapes.polygon([line.at(0, -HALF, DECK), line.at(length, -HALF, DECK), line.at(length, HALF, DECK), line.at(0, HALF, DECK)]);
  shapes.color = PALE;
  for (const s of [-1, 1]) shapes.polygon([line.at(0, s * 5.2, DECK + 0.05), line.at(length, s * 5.2, DECK + 0.05), line.at(length, s * HALF, DECK + 0.05), line.at(0, s * HALF, DECK + 0.05)], true);
  shapes.color = STRIPE;
  for (let t = 4; t < length - 4; t += 9) shapes.beam(line.at(t, 0, DECK + 0.05), line.at(t + 6, 0, DECK + 0.05), 0.5);
}

/** Posts and a rail, with a lamp on some of the posts. Bigger than life, to show up at all. */
function addRailings(shapes: Shapes) {
  for (const side of [-HALF, HALF]) {
    shapes.color = PALE;
    shapes.newPart();
    shapes.beam(line.at(0, side, DECK + 1.5), line.at(line.length, side, DECK + 1.5), 0.45);
    for (let t = 1; t < line.length; t += 2.2) shapes.beam(line.at(t, side, DECK), line.at(t, side, DECK + 1.5), 0.34);
  }
  for (const t of [1, FEET[0], 37, MIDDLE, 75, FEET[1], line.length - 1]) {
    for (const side of [-HALF, HALF]) {
      const [x, y] = line.at(t, side, 0);
      shapes.color = PALE;
      box(shapes, t - 0.6, t + 0.6, side - 0.6, side + 0.6, DECK, DECK + 2);
      shapes.turned([x, y], [[0.3, DECK + 2], [0.22, DECK + 5]], 6);
      shapes.color = LIGHT;
      shapes.turned([x, y], [[0.45, DECK + 5], [0.6, DECK + 6.2]], 8);
      shapes.color = BRONZE;
      shapes.turned([x, y], [[0.75, DECK + 6.2], [0.35, DECK + 6.8], [0.01, DECK + 7.5]], 8);
    }
  }
}

/** Over each end of the arch, a pier with a little balcony to sit on, on either side. */
function addPier(shapes: Shapes, t: number) {
  shapes.color = CONCRETE;
  for (const side of RIBS) box(shapes, t - 1.7, t + 1.7, side - 1.5, side + 1.5, 0, UNDER);
  for (const s of [-1, 1]) {
    const [inner, outer] = [s * (HALF - 0.4), s * (HALF + 2)];
    const [a, b] = [Math.min(inner, outer), Math.max(inner, outer)];
    shapes.color = CONCRETE;
    box(shapes, t - 2.6, t + 2.6, a, b, UNDER - 0.6, DECK + 0.1);
    shapes.color = PALE;
    box(shapes, t - 2.6, t + 2.6, s > 0 ? b - 0.5 : a, s > 0 ? b : a + 0.5, DECK, DECK + 1.5);
  }
}

function addVistaBridge(shapes: Shapes) {
  shapes.ownInk = true;
  for (const side of RIBS) addRib(shapes, side);
  const spans = 12;
  for (let i = 1; i < spans; i++) addColumns(shapes, FEET[0] + ((FEET[1] - FEET[0]) * i) / spans);
  // The ties between the two ribs.
  shapes.color = SHADE;
  for (const t of [29, 37, 45, 67, 75, 83]) box(shapes, t - 0.5, t + 0.5, RIBS[0], RIBS[1], archAt(t) - 1.8, archAt(t) - 0.5);
  for (const t of [2, 10, 101, 106.5]) addColumns(shapes, t, 0.8);
  for (const t of FEET) addPier(shapes, t);
  addDeck(shapes);
  addRailings(shapes);
  shapes.ownInk = false;
}

const flat = (t: number, side: number) => line.at(t, side, 0).slice(0, 2) as Flat;
export const vistaBridge: Landmark = {
  add: addVistaBridge,
  clearings: [
    { from: flat(0, 0), to: flat(line.length, 0), reach: 13 },
    // The side we see, where tall trees would hide the arch.
    { from: flat(10, -18), to: flat(line.length + 20, -18), reach: 17 },
  ],
  // The bank below its south end, where the map data leaves a gap in the woods for the real bridge.
  planted: [[-2052, 172], [-2045, 190], [-2054, 186], [-2051, 152], [-2040, 176]].map(([x, y]) => ({ at: [x, y] as Flat, conifer: true })),
};
