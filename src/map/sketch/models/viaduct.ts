// The viaduct that carries MLK and Grand over the rail yard: two roads side by
// side, railings with planters between them, and two pairs of art deco spires.
// The roads themselves are in raisedRoads.json.
import { type Flat, toMeters } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { jointed, listedRoads } from "./raisedRoads";
import { Axis, type Shapes, type Vec, outline } from "./Shapes";

const CREAM = rgb("#fbf3df");
const SHADE = rgb("#ece0c4");
const LEAVES = rgb("#8fae72");
const RAIL = 1.3;
const RAILS_ABOVE = 2.5; // Where the roads come down lower than this, they blend into the street.
const PLANTERS_EVERY = 26.7;

const west = listedRoads.find(({ name }) => name === "MLK viaduct, south")!;
const east = listedRoads.find(({ name }) => name === "MLK viaduct, north")!;
const spires = [toMeters(-122.6611, 45.50597), toMeters(-122.6607, 45.50597), toMeters(-122.66107, 45.50475), toMeters(-122.6607, 45.50475)];
// Down the gap between the two roads, from the north.
const gap = new Axis(toMeters(-122.6609, 45.50669), toMeters(-122.6609, 45.5044));

/** How high the nearest point of a road is. */
function heightAt(line: Vec[], [x, y]: Flat) {
  const away = (p: Vec) => Math.hypot(p[0] - x, p[1] - y);
  return line.reduce((best, p) => (away(p) < away(best) ? p : best))[2];
}

/** A low wall along both edges of a road, with a post at every other joint. */
function railings(shapes: Shapes, line: Vec[], width: number) {
  shapes.color = CREAM;
  for (const side of [-width / 2, width / 2]) {
    let last: Vec | undefined;
    line.forEach((p, i) => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const edge: Vec = [p[0] - ((b[1] - a[1]) / long) * side, p[1] + ((b[0] - a[0]) / long) * side, p[2] + RAIL];
      const drawn = p[2] > RAILS_ABOVE;
      if (drawn && last) shapes.beam(last, edge, 0.5);
      if (drawn && i % 2) shapes.beam([edge[0], edge[1], p[2]], [edge[0], edge[1], edge[2] + 0.4], 0.8);
      last = drawn ? edge : undefined;
    });
  }
}

/** A pier from the ground up past the road, then a stepped tower that ends in a point. */
function spire(shapes: Shapes, at: Flat, deck: number) {
  const line = new Axis(at, [at[0], at[1] + 1]);
  const block = (half: number, bottom: number, top: number, scale = 1) => shapes.prism(outline(line, -half, half, -half, half), bottom, top, scale);
  shapes.ownInk = true; // Black ink would swallow something this thin.
  shapes.color = SHADE;
  block(2.6, 0, deck - 1);
  shapes.color = CREAM;
  block(2.2, deck - 1, deck + 3);
  block(1.7, deck + 3, deck + 7.5, 0.94);
  block(1.2, deck + 7.5, deck + 11, 0.92);
  block(0.75, deck + 11, deck + 15.5, 0.01);
  // The upright ribs that make it art deco.
  shapes.color = SHADE;
  for (const [t, side] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    shapes.beam(line.at(t * 2.2, side * 2.2, 0), line.at(t * 1.8, side * 1.8, deck + 8.6), 0.9);
    shapes.beam(line.at(t * 1.2, side * 1.2, deck + 7.5), line.at(t * 1, side * 1, deck + 12), 0.6);
  }
  shapes.ownInk = false;
}

function planters(shapes: Shapes, line: Vec[]) {
  for (let t = PLANTERS_EVERY / 4; t < gap.length; t += PLANTERS_EVERY) {
    const deck = heightAt(line, gap.at(t, 0, 0).slice(0, 2) as Flat);
    if (deck < RAILS_ABOVE) continue;
    shapes.color = CREAM;
    shapes.prism(outline(gap, t - 4.3, t + 4.3, -1.7, 1.7), deck - 1.4, deck + 0.8);
    shapes.color = LEAVES;
    shapes.prism(outline(gap, t - 3.6, t + 3.6, -1.1, 1.1), deck + 0.8, deck + 2, 0.7);
  }
}

function add(shapes: Shapes) {
  const lines = [west, east].map(({ line }) => jointed(line));
  lines.forEach((line, i) => railings(shapes, line, [west, east][i].width));
  planters(shapes, lines[0]);
  spires.forEach((at, i) => spire(shapes, at, heightAt(lines[i % 2], at)));
}

export const viaduct: Landmark = {
  add,
  clearings: spires.map((at) => ({ from: at, reach: 10 })),
};
