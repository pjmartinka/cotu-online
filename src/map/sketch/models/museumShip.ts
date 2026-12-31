// The sternwheeler moored by Waterfront Park, home of the maritime museum. It
// stays put. The one that goes up and down the river is in drawVehicle.ts.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const WHITE = rgb("#fdfcf8");
const DECK = rgb("#3fc4d2");
const DARK = rgb("#4a5863");
const WHEEL = rgb("#a4523f");

// From the paddlewheel to the bow. The shore is on the right, more than 0.
const ship = new Axis([126, -27], [100, 40]);

const replaces: Landmark["replaces"] = [
  { at: [112.4, 4.2], reach: 9 },
  { at: [98.8, 2.6], reach: 5 },
];

/** The hull seen from above, this much wider than the plain one. */
const hull = (more: number, z: number): Vec[] => {
  const half: Flat[] = [[0, 5], [3, 6.4], [50, 6.4], [59, 5], [67, 2.6], [72, 0.3]];
  const side = (way: number) => half.map(([t, s]) => ship.at(t + (t > 60 ? more : 0), way * (s + more), z));
  return [...side(-1), ...side(1).reverse()];
};

function addHull(shapes: Shapes) {
  shapes.color = WHITE;
  shapes.loft([hull(-0.8, 0), hull(0.2, 3.4)]);
  shapes.color = DECK;
  shapes.loft([hull(0.5, 3.4), hull(0.5, 4)]);
  shapes.polygon(hull(0.5, 4), true);
}

/** One story, with a turquoise deck on top that sticks out all around. */
function addStory(shapes: Shapes, t0: number, t1: number, half: number, low: number, high: number, every: number) {
  shapes.color = WHITE;
  shapes.prism(outline(ship, t0, t1, -half, half), low, high);
  shapes.color = DECK;
  shapes.prism(outline(ship, t0 - 1, t1 + 1.4, -half - 0.9, half + 0.9), high, high + 0.6);
  shapes.color = DARK;
  for (let t = t0 + every; t < t1 - 1; t += every) pane(shapes, ship, t, every * 0.45, -half - 0.1, low + 1.3, high - 0.9);
  const front = new Axis(ship.at(t1, -half, 0).slice(0, 2) as Flat, ship.at(t1, half, 0).slice(0, 2) as Flat);
  for (const s of [0.25, 0.5, 0.75]) pane(shapes, front, front.length * s, 1.4, -0.1, low + 1.3, high - 0.9);
}

function addWheel(shapes: Shapes) {
  const [middle, up, radius, half] = [-5.6, 5.4, 5.2, 5];
  const rim = (i: number, s: number, r = radius): Vec => {
    const angle = (i / 12) * Math.PI * 2;
    return ship.at(middle + Math.cos(angle) * r, s, up + Math.sin(angle) * r);
  };
  shapes.color = WHEEL;
  for (let i = 0; i < 12; i++) shapes.polygon([rim(i, -half), rim(i, half), rim(i, half, radius - 1.7), rim(i, -half, radius - 1.7)], true);
  shapes.newPart();
  for (const s of [-half, 0, half]) {
    for (let i = 0; i < 12; i++) {
      shapes.beam(rim(i, s), rim(i + 1, s), 0.5);
      if (i % 2) shapes.beam(rim(i, s), rim(i, s, 0), 0.35);
    }
  }
  shapes.color = WHITE;
  shapes.newPart();
  for (const s of [-half - 0.7, half + 0.7]) shapes.beam(ship.at(1, s, 3.8), ship.at(middle, s, up), 1);
}

function addMuseumShip(shapes: Shapes) {
  // A barge to tie up to, with a shed on it.
  shapes.color = rgb("#7d7f80");
  shapes.prism(outline(ship, 5, 56, 8, 17), 0, 2.2);
  shapes.color = WHITE;
  shapes.prism(outline(ship, 34, 46, 11.5, 16), 2.2, 5);
  shapes.color = DECK;
  shapes.prism(outline(ship, 33, 47, 10.8, 16.7), 5, 5.8);

  addHull(shapes);
  addWheel(shapes);
  addStory(shapes, 3, 55, 5.3, 4, 8, 3.6);
  addStory(shapes, 6, 51, 5, 8.6, 12.2, 3.2);
  addStory(shapes, 20, 47, 3.6, 12.8, 15.2, 3);
  // The pilot house, and the one tall stack.
  addStory(shapes, 40, 46, 2.7, 15.8, 19.4, 2);
  const stack = ship.at(35.5, 0, 0).slice(0, 2) as Flat;
  shapes.color = rgb("#3b4148");
  shapes.turned(stack, [[1.25, 15], [1.25, 26], [1.7, 26.4], [1.7, 27.2]], 12);
  shapes.color = rgb("#d9573f");
  shapes.turned(stack, [[1.3, 22.6], [1.3, 24]], 12);
  // A party tent on the roof.
  shapes.color = WHITE;
  shapes.prism(outline(ship, 24, 32, -4, 4), 16.4, 20.6, 0.05);
  // Lifeboats.
  for (const [t, s] of [[9, -4], [9, 4], [15, -4], [15, 4]]) {
    const ring = (scale: number, z: number) =>
      ([[-2.4, 0], [-1.2, -0.9], [1.2, -0.9], [2.4, 0], [1.2, 0.9], [-1.2, 0.9]] as Flat[]).map(([a, b]) => ship.at(t + a * scale, s + b * scale, z));
    shapes.color = WHITE;
    shapes.loft([ring(0.6, 13), ring(1.1, 14.6)]);
    shapes.polygon(ring(1.1, 14.6), true);
  }
  // The gangway, down from the seawall.
  shapes.color = rgb("#3f86c4");
  const plank = (t: number, s: number, z: number) => [ship.at(t, s, z), ship.at(t + 2.4, s, z)];
  const [[a, b], [c, d]] = [plank(12, 24, 0.5), plank(12, 5, 9.4)];
  shapes.polygon([a, b, d, c], true);
  shapes.newPart();
  for (const [from, to] of [[a, c], [b, d]]) shapes.beam([from[0], from[1], from[2] + 1.6], [to[0], to[1], to[2] + 1.6], 0.5);
  // The flag at the bow.
  shapes.color = DARK;
  shapes.newPart();
  shapes.beam(ship.at(69, 0, 4), ship.at(70, 0, 12), 0.35);
}

export const museumShip: Landmark = { add: addMuseumShip, replaces };
