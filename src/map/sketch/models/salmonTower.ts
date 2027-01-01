// The Salmon Run bell tower in Esther Short Park, Vancouver: brick, bells, four clocks and
// a salmon on the very top. It stands on its real outline, but it's about 1.7 times as tall as
// life, and the salmon are bigger still.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec } from "./Shapes";

const BRICK = rgb("#bf6853");
const SHINGLE = rgb("#8d8073");
const STONE = rgb("#f4eddd");
const ROCK = rgb("#c9a67f");
const WATER = rgb("#a5d6e3");
const BRONZE = rgb("#b98a5c");
const SALMON = rgb("#cf7a62");
const DARK = rgb("#4a4450");

const CENTER: Flat = [-247.8, -11763.05];
/** Which way the wall to the right of the nearest corner looks, in turns of the map. */
const FACING = Math.atan2(4.1, 2.55);
const TOP = 27.6;

/** How far the walls are from the middle: wide at the foot, straight from the bells up. */
const reach = (z: number) => 2.9 + 1.1 * Math.max(0, 1 - z / 14);

/** One wall. `across` runs left to right as you look at it, zero in the middle. */
function wallOf(side: number) {
  const angle = FACING + (side * Math.PI) / 2;
  const [nx, ny] = [Math.cos(angle), Math.sin(angle)];
  return (across: number, z: number, out = 0): Vec => {
    const r = reach(z) + out;
    return [CENTER[0] + nx * r + ny * across, CENTER[1] + ny * r - nx * across, z];
  };
}
type Wall = ReturnType<typeof wallOf>;

/** A salmon swimming along a bend. It's `long` meters, and starts out with its nose pitched up by `climb`. */
function addSalmon(shapes: Shapes, middle: Vec, heading: number, long: number, climb: number, bend: number) {
  // From the nose to where the tail begins: how far along, how tall, how thick.
  const body = [[-0.5, 0.02, 0.01], [-0.42, 0.07, 0.05], [-0.28, 0.13, 0.08], [-0.05, 0.16, 0.09], [0.15, 0.13, 0.07], [0.32, 0.06, 0.035], [0.4, 0.045, 0.02]];
  const at = (along: number, up: number, side: number): Vec => {
    const tilt = climb + bend * along;
    // The middle of an arc, near enough.
    const half = climb + (bend * along) / 2;
    const forward = -along * Math.cos(half) - up * Math.sin(tilt);
    return [
      middle[0] + (Math.cos(heading) * forward - Math.sin(heading) * side) * long,
      middle[1] + (Math.sin(heading) * forward + Math.cos(heading) * side) * long,
      middle[2] + (-along * Math.sin(half) + up * Math.cos(tilt)) * long,
    ];
  };
  shapes.color = SALMON;
  shapes.loft(body.map(([along, tall, thick]) => Array.from({ length: 8 }, (_, i) => at(along, Math.sin((i / 8) * Math.PI * 2) * tall, Math.cos((i / 8) * Math.PI * 2) * thick))));
  shapes.polygon([at(0.38, 0, 0), at(0.58, 0.19, 0), at(0.51, 0, 0), at(0.58, -0.19, 0)], true);
  shapes.polygon([at(-0.12, 0.13, 0), at(0.02, 0.27, 0), at(0.1, 0.12, 0)], true);
  shapes.polygon([at(-0.05, -0.13, 0), at(0.09, -0.25, 0), at(0.1, -0.11, 0)], true);
}

/** Brick above and beside an arched opening. */
function addArch(shapes: Shapes, wall: Wall, half: number, low: number, spring: number, high: number) {
  const edge = reach(14);
  shapes.color = BRICK;
  shapes.newPart();
  for (const side of [-1, 1]) {
    shapes.polygon([wall(side * edge, high), wall(side * half, high), wall(side * half, low), wall(side * edge, low)]);
    // The thickness of the wall, on the inside of the opening.
    shapes.polygon([wall(side * half, spring), wall(side * half, spring, -0.7), wall(side * half, low, -0.7), wall(side * half, low)]);
  }
  const curve = (i: number): Flat => [Math.cos((i / 8) * Math.PI) * half, spring + Math.sin((i / 8) * Math.PI) * half];
  for (let i = 0; i < 8; i++) {
    const [[a, p], [b, q]] = [curve(i), curve(i + 1)];
    shapes.polygon([wall(a, high), wall(b, high), wall(b, q), wall(a, p)]);
  }
}

function addClock(shapes: Shapes, wall: Wall, z: number) {
  const spot = (hour: number, r: number, out: number) => wall(Math.sin((hour / 6) * Math.PI) * r, z + Math.cos((hour / 6) * Math.PI) * r, out);
  const disc = (r: number, out: number) => shapes.polygon(Array.from({ length: 20 }, (_, i) => spot(i * 0.6, r, out)), true);
  shapes.color = DARK;
  disc(2.35, 1);
  shapes.color = STONE;
  disc(2.05, 1.1);
  shapes.color = DARK;
  shapes.newPart();
  // Noon, two and four are when it puts on its show. This is two.
  shapes.beam(spot(0, 0, 1.2), spot(2, 1.1, 1.2), 0.36);
  shapes.beam(spot(0, 0, 1.2), spot(0, 1.7, 1.2), 0.28);
}

export const salmonTower: Landmark = {
  add(shapes) {
    shapes.ownInk = true;
    const walls = [0, 1, 2, 3].map(wallOf);
    const [sill, spring, head] = [13.6, 20, 22.4];
    for (const wall of walls) {
      shapes.color = BRICK;
      const ring = [0, 14 * 0.5, sill];
      shapes.newPart();
      for (let i = 1; i < ring.length; i++) {
        const [low, high] = [ring[i - 1], ring[i]];
        shapes.polygon([wall(-reach(high), high), wall(reach(high), high), wall(reach(low), low), wall(-reach(low), low)]);
      }
      addArch(shapes, wall, 1.75, sill, spring, TOP);
      shapes.color = STONE;
      shapes.polygon([wall(-1.95, sill + 0.3, 0.12), wall(1.95, sill + 0.3, 0.12), wall(1.95, sill - 0.2, 0.12), wall(-1.95, sill - 0.2, 0.12)], true);
      // Water runs down the rocks at the bottom, under a white stone.
      shapes.polygon([wall(-2, 9, 0.2), wall(2, 9, 0.2), wall(2, 8.1, 0.2), wall(-2, 8.1, 0.2)], true);
      shapes.color = ROCK;
      shapes.polygon([wall(-1.6, 8.1, 0.12), wall(1.6, 8.1, 0.12), wall(2.2, 0, 0.12), wall(-2.2, 0, 0.12)], true);
      shapes.color = WATER;
      shapes.polygon([wall(-0.7, 8.1, 0.18), wall(0.6, 8.1, 0.18), wall(1, 0, 0.18), wall(-0.5, 0, 0.18)], true);
      addClock(shapes, wall, 24.9);
    }
    // The floor and ceiling of the bell room.
    shapes.color = STONE;
    shapes.polygon(walls.map((wall) => wall(-reach(sill), sill, 0)), true);
    // Bells, biggest at the bottom.
    const bell = (spot: Flat, z: number, r: number) => {
      shapes.color = BRONZE;
      shapes.turned(spot, [[r, z], [r * 0.78, z + r * 0.45], [r * 0.6, z + r * 1.1], [r * 0.45, z + r * 1.5], [0.01, z + r * 1.65]], 10);
    };
    for (const wall of walls) {
      const [x, y] = wall(0, 14, -1.35);
      bell([x, y], 14, 1.15);
      bell([x, y], 16.5, 0.95);
      bell([x, y], 18.7, 0.75);
      shapes.color = DARK;
      shapes.newPart();
      for (const z of [16.2, 18.4, 20.3]) shapes.beam(wall(-1.8, z, -1.2), wall(1.8, z, -1.2), 0.25);
    }
    // The roof hangs out past the clocks.
    shapes.color = SHINGLE;
    const eaves = walls.map((wall) => wall(-3.7, 27.4, 0.8));
    const peak: Vec = [...CENTER, 35];
    eaves.forEach((a, i) => shapes.polygon([peak, eaves[(i + 1) % 4], a], true));
    shapes.color = DARK;
    shapes.newPart();
    shapes.beam([...CENTER, 34.5], [...CENTER, 36.6], 0.35);
    addSalmon(shapes, [CENTER[0], CENTER[1], 38.2], 0.2, 6.4, 0.85, -1.5);
    // Two more on their way up the falls.
    for (const [side, across, z, climb, heading] of [[0, 0.5, 6.6, 1.2, FACING - 1.3], [1, -0.4, 5, 0.9, FACING + 2.9]] as const) addSalmon(shapes, walls[side](across, z, 0.9), heading, 4.6, climb, 1.3);
    // Boulders around the foot.
    shapes.color = rgb("#c9bba6");
    for (const [side, across, out, r] of [[0, -2.6, 3, 1.3], [0, 2.4, 3.4, 1.6], [1, 2.2, 2.8, 1.2], [1, -2.8, 3.6, 1.5], [0, 5.4, 2.4, 1.1]]) {
      const [x, y] = walls[side](across, 0, out);
      shapes.turned([x, y], [[r, 0], [r * 0.9, r * 0.5], [r * 0.5, r * 0.85], [0.01, r * 0.9]], 6);
    }
    shapes.ownInk = false;
  },
  replaces: [{ at: CENTER, reach: 3 }],
  // The hotel across the street is drawn 18 meters tall instead of 26, or it would hide the falls.
  facades: [{ at: [-253.6, -11681.5], reach: 8, look: 0, tall: 18, over: 20 }],
  clearings: [{ from: [-266, -11814], to: [-240, -11738], reach: 15 }],
};
