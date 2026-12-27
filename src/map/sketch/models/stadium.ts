// Providence Park, home of the Timbers and the Thorns.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { addField } from "./field";
import { Axis, type Shapes, type Vec } from "./Shapes";

// The field, from the north goal to the south one.
const line = new Axis([-1587.5, -195], [-1623, -101]);
const MIDDLE = line.length / 2;

const clearings: Landmark["clearings"] = [{ from: line.at(-20, 0, 0).slice(0, 2) as Flat, to: line.at(105, 0, 0).slice(0, 2) as Flat, reach: 84 }];
const replaces: Landmark["replaces"] = [{ at: line.at(MIDDLE, 0, 0).slice(0, 2) as Flat, reach: 84 }];

// The stands wrap around three sides of the field like a horseshoe, open to the
// south. "Out" is 0 at the front row and 1 at the outside wall.
const STEPS = 7;
function horseshoe(out: number, up: number): Vec[] {
  const side = 37 + out * 45;
  const back = -6 - out * 40;
  const bend = 6 + out * 38;
  const spots: Flat[] = [[length(-1), side]];
  for (const way of [1, -1]) {
    for (let i = 0; i <= STEPS; i++) {
      const angle = ((way === 1 ? i : STEPS - i) / STEPS) * (Math.PI / 2);
      spots.push([back + bend - Math.sin(angle) * bend, way * (side - bend + Math.cos(angle) * bend)]);
    }
  }
  spots.push([length(1), -side]);
  return spots.map(([t, s]) => line.at(t, s, up));
}
// The west stand runs a little further than the east one.
const length = (way: number) => (way < 0 ? 104 : 98);

/** The surface between two horseshoes, or part of it. */
function band(shapes: Shapes, low: Vec[], high: Vec[], from = 0, to = low.length - 1) {
  shapes.newPart();
  for (let i = from; i < to; i++) shapes.polygon([low[i], low[i + 1], high[i + 1], high[i]]);
}

function addStadium(shapes: Shapes) {
  addField(shapes, { line, wide: 66, greens: ["#7cbd58", "#69ab4c"] });
  shapes.color = rgb("#2f7350");
  band(shapes, horseshoe(0, 1.2), horseshoe(0.42, 7.5));
  shapes.color = rgb("#3b8a60");
  band(shapes, horseshoe(0.45, 9), horseshoe(0.93, 18));
  shapes.color = rgb("#dfe3dd");
  band(shapes, horseshoe(0.42, 7.5), horseshoe(0.45, 9));
  shapes.color = rgb("#8d9a94");
  band(shapes, horseshoe(1, 0), horseshoe(1, 21));
  // The ends of the horseshoe.
  for (const end of [0, horseshoe(0, 0).length - 1]) {
    const [a, b, c, d] = [horseshoe(0, 1.2), horseshoe(0.93, 18), horseshoe(1, 21), horseshoe(1, 0)].map((ring) => ring[end]);
    shapes.color = rgb("#b9c2bc");
    shapes.polygon([a, b, c, d], true);
  }
  // One long white roof bends around the west and north; the east stand has its own.
  const last = horseshoe(0, 0).length - 1;
  const [front, back] = [horseshoe(0.5, 24), horseshoe(1.05, 21.5)];
  shapes.color = rgb("#f6f7f6");
  band(shapes, front, back, 0, last - 1);
  shapes.color = rgb("#ffffff");
  band(shapes, horseshoe(0.6, 21), horseshoe(1.08, 19), last - 1, last);
  shapes.color = rgb("#7f8c92");
  shapes.newPart();
  for (let i = 0; i < last - 1; i++) shapes.beam(front[i], front[i + 1], 1);

  // The Army behind the north goal: scarves up.
  const scarves = ["#f2d04b", "#ffffff", "#1f5a3c", "#f2d04b", "#c8323c"].map(rgb);
  for (let row = 0; row < 7; row++) {
    const out = 0.05 + row * 0.055;
    const spots = horseshoe(out, 1.8 + out * 15.5);
    const [from, to] = [spots[STEPS + 1], spots[STEPS + 2]];
    for (let i = 0; i < 17; i++) {
      const along = (i + (row % 2) * 0.5) / 17;
      const [x, y, z] = from.map((v, k) => v + (to[k] - v) * along);
      shapes.color = scarves[(i * 3 + row * 2) % scarves.length];
      shapes.newPart();
      shapes.beam([x - 0.7, y, z + 0.6], [x + 0.7, y, z + 0.6], 1);
    }
  }
  // A slab off the victory log, for whoever scores next.
  const [x, y] = line.at(-3.5, -16, 0);
  shapes.color = rgb("#7d5a3d");
  shapes.turned([x, y], [[3, 0], [3, 1.8]], 14);
  shapes.color = rgb("#e8c792");
  shapes.turned([x, y], [[3, 1.8], [1.6, 1.85]], 14);
  shapes.turned([x, y], [[1.6, 1.85], [0.01, 1.9]], 14);
}

export const stadium: Landmark = { add: addStadium, replaces, clearings };
