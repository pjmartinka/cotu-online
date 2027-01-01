// The New Market Theater, the cast-iron arches beside it, and Skidmore Fountain across
// First. The dripping water is in src/traffic/falls.ts.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { figure } from "./figure";
import type { Landmark } from "./landmark";
import { arch } from "./schnitz";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const BRICK = rgb("#c26a51");
const BRICK_DARK = rgb("#a95843");
const CREAM = rgb("#e8c894");
const IRON = rgb("#fbf7ec");
const ROOF = rgb("#eeece8");
const GLASS = rgb("#4f6273");
const SKYLIGHT = rgb("#a9cbd6");

// Along the north side of the theater, from Second toward First. South is to the right.
const main = new Axis([-66, -242.3], [-11.2, -221.4]);
const [LONG, WIDE, TALL] = [58.65, 20.2, 19];
const WING = { from: 28.6, wide: 21.5, tall: 10.5 };
const spot = (t: number, side: number) => main.at(t, side, 0).slice(0, 2) as Flat;
const box = (t0: number, t1: number, s0: number, s1: number) => outline(main, t0, t1, s0, s1);

/** An arched window with a pale edge. */
function addWindow(shapes: Shapes, wall: Axis, t: number, wide: number, low: number, high: number, trim = IRON) {
  // Black ink around this many small things would smudge.
  shapes.ownInk = true;
  shapes.color = trim;
  arch(shapes, wall, t, wide + 0.7, -0.08, low - 0.35, high + 0.35);
  shapes.color = GLASS;
  arch(shapes, wall, t, wide, -0.16, low, high);
  shapes.ownInk = false;
}

/** The heavy cornice along the top, on its brackets. */
function addCornice(shapes: Shapes, [t0, t1, s0, s1]: number[], top: number, walls: Axis[]) {
  shapes.color = IRON;
  shapes.prism(box(t0 - 0.25, t1 + 0.25, s0 - 0.25, s1 + 0.25), top - 2, top - 1.5);
  shapes.prism(box(t0 - 0.9, t1 + 0.9, s0 - 0.9, s1 + 0.9), top - 0.8, top);
  shapes.newPart();
  for (const wall of walls) for (let t = 0.6; t < wall.length; t += 1.9) shapes.beam(wall.at(t, -0.45, top - 1.5), wall.at(t, -0.45, top - 0.8), 0.5);
  shapes.color = ROOF;
  shapes.prism(box(t0 + 0.2, t1 - 0.2, s0 + 0.2, s1 - 0.2), top, top + 0.15);
}

function addTheater(shapes: Shapes) {
  const [east, south] = [new Axis(spot(LONG, 0), spot(LONG, WIDE)), new Axis(spot(LONG, WIDE), spot(0, WIDE))];
  shapes.color = BRICK;
  shapes.prism(box(0, LONG, 0, WIDE), 0, TALL - 0.8);
  addCornice(shapes, [0, LONG, 0, WIDE], TALL, [east, south]);
  // The front on First: iron arches, tall windows for the grand hall, and small ones on top.
  shapes.color = CREAM;
  shapes.prism(box(LONG - 0.2, LONG + 0.3, 0, WIDE), 0, TALL - 2);
  const front = new Axis(spot(LONG + 0.3, 0), spot(LONG + 0.3, WIDE));
  const bay = WIDE / 5;
  for (let i = 0; i < 5; i++) {
    const t = (i + 0.5) * bay;
    addWindow(shapes, front, t, 2.5, 0.3, 4.9);
    addWindow(shapes, front, t, 1.7, 6.7, 11.4);
    addWindow(shapes, front, t, 1.5, 13, 16);
  }
  shapes.color = IRON;
  shapes.prism(box(LONG, LONG + 0.8, -0.1, WIDE + 0.1), 5.5, 6);
  shapes.prism(box(LONG, LONG + 0.65, -0.1, WIDE + 0.1), 12, 12.35);
  shapes.newPart();
  shapes.ownInk = true;
  for (let i = 0; i <= 5; i++) shapes.beam(front.at(Math.min(WIDE - 0.3, Math.max(0.3, i * bay)), -0.2, 0), front.at(Math.min(WIDE - 0.3, Math.max(0.3, i * bay)), -0.2, TALL - 2), 0.5);
  shapes.ownInk = false;
  for (let t = 3; t < LONG; t += 5.6) addWindow(shapes, south, t, 1.5, 12.2, 15.6, BRICK_DARK);
  // Skylights, and all those little chimneys.
  shapes.color = SKYLIGHT;
  for (const [t, s] of [[40, 9.5], [25.5, 11.5]]) shapes.prism(box(t, t + 4.4, s, s + 5), TALL + 0.1, TALL + 0.7);
  shapes.color = BRICK;
  for (let t = 4; t < LONG - 2; t += 6) for (const s of [0.9, WIDE - 0.9]) shapes.prism(box(t - 0.45, t + 0.45, s - 0.45, s + 0.45), TALL, TALL + 1.8);
}

/** The older brick building next door, with its arched windows in threes. */
function addSouthWing(shapes: Shapes) {
  const [t0, s0, s1] = [WING.from, WIDE, WIDE + WING.wide];
  const [east, south] = [new Axis(spot(LONG, s0), spot(LONG, s1)), new Axis(spot(LONG, s1), spot(t0, s1))];
  shapes.color = BRICK_DARK;
  shapes.prism(box(t0, LONG, s0, s1), 0, WING.tall - 0.8);
  addCornice(shapes, [t0, LONG, s0, s1], WING.tall, [east, south]);
  // Two wide arches over the alley, where the wagons went in.
  for (const t of [2.2, 5]) addWindow(shapes, east, t, 1.9, 0, 4);
  for (const t of [2.2, 5]) addWindow(shapes, east, t, 1.2, 5.2, 7.9);
  for (const middle of [10.4, 17.4]) {
    shapes.color = GLASS;
    pane(shapes, east, middle, 5.6, -0.12, 0.3, 3.8);
    for (const by of [-1.9, 0, 1.9]) addWindow(shapes, east, middle + by, 1.2, 5.2, 7.9);
  }
  shapes.color = IRON;
  shapes.prism(box(LONG, LONG + 0.5, s0 + 0.2, s1), 4.2, 4.6);
  for (let t = 3; t < south.length; t += 4.4) addWindow(shapes, south, t, 1.3, 5.2, 7.9, BRICK);
}

/** The low glass shops along the parking lot. */
function addShops(shapes: Shapes) {
  shapes.color = rgb("#dfe7e6");
  shapes.prism(box(1, LONG - 1.5, -5.8, 0), 0, 3.6);
  shapes.color = SKYLIGHT;
  shapes.polygon([main.at(1, 0, 5.4), main.at(LONG - 1.5, 0, 5.4), main.at(LONG - 1.5, -6.2, 3.6), main.at(1, -6.2, 3.6)], true);
}

// What's left of the iron front of the building that used to be here, put back up in the
// 1980s with nothing behind it. North to south, and about half again as tall as in life.
const ARCADE: [Flat, number][] = [[[-17.6, -254.4], 1], [[-14.4, -252.9], 8], [[-9.1, -227.2], 2], [[-11.7, -221.7], 0]];
const SPRING = 4.9;
const BEAM = 6.8;

function addArcade(shapes: Shapes) {
  shapes.color = IRON;
  for (let i = 1; i < ARCADE.length; i++) {
    const wall = new Axis(ARCADE[i - 1][0], ARCADE[i][0]);
    const count = ARCADE[i - 1][1];
    const bay = wall.length / count;
    const r = bay / 2 - 0.42;
    for (let k = 0; k <= count; k++) {
      const at = (half: number) => outline(wall, k * bay - half, k * bay + half, -half, half);
      shapes.prism(at(0.55), 0, 1.3);
      shapes.prism(at(0.4), 1.3, SPRING);
      shapes.prism(at(0.58), SPRING - 0.5, SPRING);
    }
    for (let k = 0; k < count; k++) {
      const middle = (k + 0.5) * bay;
      for (const side of [-0.32, 0.32]) {
        shapes.newPart();
        const curve = Array.from({ length: 11 }, (_, n): Flat => [middle - Math.cos((n / 10) * Math.PI) * r, SPRING + Math.sin((n / 10) * Math.PI) * r]);
        const edge: Flat[] = [[middle - bay / 2, SPRING], ...curve, [middle + bay / 2, SPRING]];
        for (let n = 1; n < edge.length; n++) {
          const [[a, low], [b, next]] = [edge[n - 1], edge[n]];
          const strip: Vec[] = [wall.at(a, side, BEAM), wall.at(b, side, BEAM), wall.at(b, side, next), wall.at(a, side, low)];
          shapes.polygon(side < 0 ? strip : strip.reverse());
        }
      }
    }
    shapes.prism(outline(wall, -0.3, wall.length + 0.3, -0.5, 0.5), BEAM, BEAM + 0.8);
    shapes.prism(outline(wall, -0.5, wall.length + 0.5, -1, 1), BEAM + 0.8, BEAM + 1.4);
  }
}

/** The middle of the fountain, how high its bowl and its pool are, and how wide the bowl is. */
export const skidmore = { at: [10.3, -245.4] as Flat, bowl: 10.4, pool: 2.8, reach: 2.7 };
const GRANITE = rgb("#dcae9d");
const GRANITE_DARK = rgb("#c99584");
const BRONZE = rgb("#79a08b");
const WATER = rgb("#86c5d3");

function addFountain(shapes: Shapes) {
  const { at, bowl, pool, reach } = skidmore;
  const [x, y] = at;
  const eight = (radius: number, z: number): Vec[] =>
    Array.from({ length: 8 }, (_, i) => {
      const turn = ((i + 0.5) / 8) * Math.PI * 2;
      return [x + Math.cos(turn) * radius, y + Math.sin(turn) * radius, z];
    });
  const tier = (radius: number, low: number, high: number, color = GRANITE) => {
    shapes.color = color;
    shapes.prism(eight(radius, 0).map(([px, py]): Flat => [px, py]), low, high);
  };
  tier(5.7, 0, 0.45);
  tier(5.1, 0.45, 0.9);
  tier(4.3, 0.9, 2.2, GRANITE_DARK);
  tier(4.7, 2.2, 2.7);
  shapes.color = WATER;
  shapes.polygon(eight(4, pool), true);
  // A trough on every other side, low enough for a horse, and the overflow lower still for a dog.
  for (const turn of [0, 1, 2, 3]) {
    const way = new Axis(at, [x + Math.cos((turn * Math.PI) / 2), y + Math.sin((turn * Math.PI) / 2)]);
    shapes.color = GRANITE;
    shapes.prism(outline(way, 3.6, 5.9, -1.5, 1.5), 0, 1.5);
    shapes.color = WATER;
    shapes.polygon(outline(way, 4.5, 5.6, -1.2, 1.2).map(([px, py]): Vec => [px, py, 1.58]), true);
  }
  const square = (half: number): Flat[] => [[x - half, y - half], [x + half, y - half], [x + half, y + half], [x - half, y + half]];
  shapes.color = GRANITE_DARK;
  shapes.prism(square(1.6), 2.7, 4.2);
  shapes.color = GRANITE;
  shapes.prism(square(0.55), 4.2, bowl - 1.2);
  shapes.ownInk = true;
  // One of the two holds up the near side, and the other has her back to us.
  for (const [side, facing] of [[1, [0.35, 1]], [-1, [-0.35, -1]]] as [number, Flat][]) {
    const { at: up, body } = figure([x + side * 0.25, y + side * 1.15], facing, 2.7, 4.2);
    body(shapes, BRONZE, [[0.24, 0.18, 0], [0.22, 0.17, 0.35], [0.17, 0.13, 0.85], [0.2, 0.14, 1.12], [0.19, 0.12, 1.33], [0.07, 0.07, 1.42]]);
    body(shapes, BRONZE, [[0.07, 0.07, 1.4], [0.13, 0.13, 1.52], [0.14, 0.13, 1.64], [0.09, 0.09, 1.76]]);
    shapes.newPart();
    for (const way of [-1, 1]) {
      shapes.beam(up(way * 0.18, 0, 1.3), up(way * 0.36, 0.06, 1.52), 0.24);
      shapes.beam(up(way * 0.36, 0.06, 1.52), up(way * 0.26, 0, 1.84), 0.2);
    }
  }
  shapes.ownInk = false;
  shapes.color = BRONZE;
  shapes.turned(at, [[0.6, bowl - 1.3], [1.3, bowl - 1], [reach - 0.3, bowl - 0.35], [reach, bowl - 0.1], [reach, bowl], [reach - 0.3, bowl]], 24);
  shapes.color = WATER;
  shapes.turned(at, [[reach - 0.3, bowl], [0.01, bowl + 0.05]], 24);
}

export const newMarket: Landmark = {
  add(shapes) {
    addTheater(shapes);
    addSouthWing(shapes);
    addShops(shapes);
    shapes.ownInk = true;
    addArcade(shapes);
    shapes.ownInk = false;
    addFountain(shapes);
  },
  // The theater, the shops, both of them together, and the building next door.
  replaces: [[-42.2, -222.5], [-37.6, -234.5], [-41.2, -225.2], [-36.1, -198]].map((at) => ({ at: at as Flat, reach: 3 })),
  clearings: [
    { from: [8, -244], to: [18, -228], reach: 9 },
    // Along First, in front of the theater and the arches.
    { from: [-22, -256], to: [-16, -240], reach: 9 },
    { from: [-10, -208], to: [0, -186], reach: 10 },
    { from: [4, -222], to: [-2, -208], reach: 8 },
    { from: [-54, -192], reach: 6 },
  ],
};
