// The gatehouses at the Mount Tabor reservoirs, which look like little castles. They
// follow the real outlines, but stand a bit taller, with fewer and bigger teeth on top.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec } from "./Shapes";

const STONE = rgb("#eee4cc");
const TRIM = rgb("#fbf5e4");
const ROOF = rgb("#77747c");
const DARK = rgb("#57525c");

const TOP = 11.5;
const TOOTH = { wide: 1.7, deep: 1, tall: 1.7 };

/** A window with a round top, lying on a wall. */
function arch(shapes: Shapes, wall: Axis, t: number, wide: number, low: number, high: number) {
  const r = wide / 2;
  const curve = Array.from({ length: 7 }, (_, i): Vec => {
    const angle = Math.PI * (1 - i / 6);
    return wall.at(t + Math.cos(angle) * r, -0.12, high - r + Math.sin(angle) * r);
  });
  shapes.color = DARK;
  shapes.polygon([...curve, wall.at(t + r, -0.12, low), wall.at(t - r, -0.12, low)], true);
}

/** Pushes an outline outward from its middle. */
function grow(walls: Flat[], by: number): Flat[] {
  const [cx, cy] = [0, 1].map((k) => walls.reduce((sum, corner) => sum + corner[k], 0) / walls.length);
  return walls.map(([x, y]): Flat => {
    const far = Math.hypot(x - cx, y - cy);
    return [cx + ((x - cx) * (far + by)) / far, cy + ((y - cy) * (far + by)) / far];
  });
}

/** One castle. Its corners go clockwise seen from above. A round one is drawn as one smooth wall. */
function addCastle(shapes: Shapes, walls: Flat[], round = false) {
  shapes.color = STONE;
  shapes.prism(walls, 0, TOP, 1, !round);
  shapes.color = TRIM;
  const ledge = grow(walls, 0.7);
  shapes.prism(ledge, TOP - 2.2, TOP, 1, !round);
  shapes.color = ROOF;
  shapes.prism(grow(walls, -0.5), TOP, TOP + 0.2, 1, !round);
  ledge.forEach((corner, i) => {
    const next = ledge[(i + 1) % ledge.length];
    const edge = new Axis(corner, next);
    const teeth = round ? 1 : Math.round(edge.length / 3.4);
    shapes.color = TRIM;
    for (let k = 0; k < teeth; k++) {
      const t = (edge.length * (k + 0.5)) / teeth;
      const box = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([a, b]) => edge.at(t + (a * TOOTH.wide) / 2, b * TOOTH.deep, 0).slice(0, 2) as Flat);
      shapes.prism(box, TOP, TOP + TOOTH.tall);
    }
    const wall = new Axis(walls[i], walls[(i + 1) % walls.length]);
    const windows = round ? i % 2 : 2;
    for (let k = 0; k < windows; k++) arch(shapes, wall, (wall.length * (k + 0.5)) / windows, 1.9, 3.6, 7.6);
  });
}

const ring = ([x, y]: Flat, [wide, deep]: Flat, sides = 14) =>
  Array.from({ length: sides }, (_, i): Flat => [x + Math.cos((i / sides) * Math.PI * 2) * wide, y + Math.sin((i / sides) * Math.PI * 2) * deep]);

export const taborReservoirs: Landmark = {
  add(shapes) {
    addCastle(shapes, ring([5744, 952.5], [7.4, 8.2]), true); // Reservoir 5, standing in the water
    addCastle(shapes, ring([6032.2, 1269.6], [8, 5.4]), true); // Reservoir 1
    // The two that face each other across Reservoir 6.
    addCastle(shapes, [[5614.5, 980], [5629.5, 980], [5629.5, 993.5], [5614.5, 993.5]]);
    addCastle(shapes, [[5444, 984], [5455, 984], [5455, 995.5], [5444, 995.5]]);
  },
  replaces: [
    { at: [5744, 952.5], reach: 4 },
    { at: [6032.2, 1269.6], reach: 4 },
    { at: [5622, 986.6], reach: 4 },
    { at: [5449.4, 989.8], reach: 4 },
  ],
  clearings: [
    { from: [5744, 952.5], reach: 14 },
    { from: [6032.2, 1269.6], to: [6049, 1300], reach: 11 },
    { from: [5623, 988], to: [5633, 1006], reach: 11 },
    { from: [5650, 1015], reach: 6 }, // One big spruce, right in front of it
    { from: [5450, 990], to: [5457, 1003], reach: 9 },
  ],
};
