// The Nite Hawk on Interstate: a low dark diner under a tall sign with a bird's head.
// The building is its real size. The sign is about half again life size, and the head
// and beak a bit more than that.
import { type Flat, toMeters } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { LETTERS, type Surface, spray } from "./lettering";
import { Axis, type Shapes, outline, pane } from "./Shapes";

const SLATE = rgb("#5d6576");
const FEATHERS = rgb("#414a5e");
const WHITE = rgb("#fbf8f1");
const SILVER = rgb("#c9ced6");

const [WEST, EAST] = [-899.5, -870.7];
const [NORTH, SOUTH] = [-5492.1, -5480.6];
const ROOF = 4.8;

const box = (x0: number, y0: number, x1: number, y1: number): Flat[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** A striped awning along a wall, with the street on its left. */
function addAwning(shapes: Shapes, wall: Axis) {
  const count = Math.round(wall.length / 0.9);
  const wide = wall.length / count;
  shapes.newPart();
  for (let i = 0; i < count; i++) {
    shapes.color = i % 2 ? FEATHERS : WHITE;
    const [a, b] = [i * wide, (i + 1) * wide];
    shapes.polygon([wall.at(b, 0, 4.1), wall.at(a, 0, 4.1), wall.at(a, -1.7, 2.9), wall.at(b, -1.7, 2.9)]);
    shapes.polygon([wall.at(b, -1.7, 2.9), wall.at(a, -1.7, 2.9), wall.at(a, -1.7, 2.4), wall.at(b, -1.7, 2.4)]);
  }
}

function addDiner(shapes: Shapes) {
  shapes.color = SLATE;
  shapes.prism([[WEST, NORTH], [EAST, NORTH], [EAST, SOUTH], [-878.8, SOUTH], [-878.8, -5474], [WEST, -5474]], 0, ROOF);
  shapes.color = rgb("#f1f0ec");
  shapes.prism(box(WEST + 0.5, NORTH + 0.5, EAST - 0.5, SOUTH - 0.5), ROOF, ROOF + 0.1);
  shapes.prism(box(WEST + 0.5, SOUTH - 0.5, -879.3, -5474.5), ROOF, ROOF + 0.1);
  shapes.color = SILVER;
  shapes.prism(box(-884, -5487.6, -881.6, -5485.2), ROOF, ROOF + 1.5);

  const front = new Axis([EAST, NORTH], [EAST, SOUTH]);
  const side = new Axis([EAST, SOUTH], [-878.8, SOUTH]);
  shapes.color = rgb("#8a6a5c"); // The stone along the bottom.
  pane(shapes, new Axis([EAST, SOUTH], [EAST, NORTH]), front.length / 2, front.length, 0.1, 0, 1);
  addAwning(shapes, front);
  addAwning(shapes, side);

  // The way in, right under the bird.
  shapes.color = SLATE;
  shapes.prism(box(EAST, SIGN_Y - 1.5, EAST + 2, SIGN_Y + 1.5), 0, ROOF);

  // Evergreens in pots on the sidewalk.
  for (const y of [-5480, -5483.4]) {
    shapes.color = rgb("#a9654a");
    shapes.turned([-867.9, y], [[0.5, 0], [0.7, 1], [0.01, 1]], 8);
    shapes.color = rgb("#5f8f58");
    shapes.turned([-867.9, y], [[0.8, 1], [0.6, 2], [0.01, 3.4]], 8);
  }
}

// The sign stands square to the street, with the beak over the sidewalk.
const SIGN_Y = -5487.6;
const SIGN_X = -874.4;
const BOARD = 5.7;
const THICK = 0.65; // Half of it.
const PAINT = 0.25; // How far paint stands off the board, or it flickers from far away.

/** Both faces of the sign. Each side reads the right way around, and the bird always looks at the street. */
const south: Surface = (across, up, out) => [SIGN_X + across, SIGN_Y + THICK + out, up];
const north: Surface = (across, up, out) => [SIGN_X + across, SIGN_Y - THICK - out, up];

/** A flat shape standing on edge, listed clockwise seen from the south: across and up. */
function addSlab(shapes: Shapes, edge: Flat[], out = 0) {
  shapes.newPart();
  edge.forEach(([x, z], i) => {
    const [x1, z1] = edge[(i + 1) % edge.length];
    shapes.polygon([north(x, z, out), north(x1, z1, out), south(x1, z1, out), south(x, z, out)]);
  });
  shapes.polygon(edge.map(([x, z]) => north(x, z, out)).reverse(), true);
  shapes.polygon(edge.map(([x, z]) => south(x, z, out)), true);
}

/** One line of lettering, as wide as it's told to be. No outline, so it stays crisp. */
function addLine(shapes: Shapes, surface: Surface, text: string, [x, z]: Flat, wide: number, tall: number, fat: number) {
  const step = wide / text.length;
  [...text].forEach((letter, i) => {
    for (const stroke of LETTERS[letter] ?? []) spray(shapes, surface, stroke.map(([u, v]): Flat => [x + step * (i + 0.16 + u * 0.68), z + v * tall]), fat, PAINT);
  });
}

function addSign(shapes: Shapes) {
  shapes.color = FEATHERS;
  addSlab(shapes, [[-1.7, 6.6], [-0.3, 12.6], [0.4, 12.6], [0.4, 6.6]], -0.3); // The tail.
  addSlab(shapes, [[0, 4], [0, 12.2], [0.5, 13.6], [BOARD, 13.6], [BOARD, 4]]);
  // A little thicker than the board, so the two don't flicker where they overlap.
  addSlab(shapes, [[0.5, 13.3], [0.1, 15.6], [0.9, 18], [2.2, 18.9], [5.3, 19.2], [6.3, 18.2], [6.3, 14.6], [BOARD, 13.3]], 0.12);
  addSlab(shapes, [[6.1, 15.5], [9.5, 15.5], [8.4, 14.9], [6.1, 14.5]], -0.15);
  shapes.color = SILVER;
  addSlab(shapes, [[6.1, 17.6], [9.7, 17.3], [10.9, 16.5], [11.2, 14.6], [10.1, 15.5], [6.1, 15.6]]);

  for (const surface of [south, north]) {
    const facing: Surface = surface === south ? south : (across, up, out) => north(BOARD - across, up, out);
    shapes.newPart();
    shapes.color = WHITE;
    addLine(shapes, facing, "NITE", [0.1, 10.5], 5.5, 2.1, 0.28);
    addLine(shapes, facing, "HAWK", [0.1, 7.8], 5.5, 2.1, 0.28);
    addLine(shapes, facing, "CAFE&", [0.5, 6.55], 4.7, 0.8, 0.14);
    addLine(shapes, facing, "LOUNGE", [0.5, 5.4], 4.7, 0.8, 0.14);
    spray(shapes, facing, [[0.5, 12.8], [5.2, 12.8]], 0.18, PAINT);

    // One white eye, unimpressed, under a heavy brow.
    const face: Surface = surface === south ? (a, up, out) => south(a, up, out + 0.12 + PAINT) : (a, up, out) => north(6.4 - a, up, out + 0.12 + PAINT);
    const flip = (x: number) => (surface === south ? x : 6.4 - x);
    const eye = (points: Flat[]) => shapes.polygon((surface === south ? points : [...points].reverse()).map(([x, z]) => face(flip(x), z, 0)));
    eye([[1.9, 16.5], [2.4, 17.2], [5.1, 16.5], [4.8, 15.7], [3.4, 15.3], [2.3, 15.7]]);
    spray(shapes, face, [[flip(1.5), 17.4], [flip(2.4), 17.9], [flip(5.6), 17]], 0.3, 0);
    shapes.color = rgb("#1d1f28");
    spray(shapes, face, [[flip(3.9), 16.2]], 1, 0.15);
  }

  // The rods that hold it up from behind.
  shapes.color = FEATHERS;
  shapes.newPart();
  shapes.beam([SIGN_X + 0.3, SIGN_Y, 12], [SIGN_X - 8, SIGN_Y, ROOF], 0.35);
}

export const niteHawk: Landmark = {
  add(shapes) {
    shapes.ownInk = true;
    addDiner(shapes);
    addSign(shapes);
    shapes.ownInk = false;
  },
  replaces: [{ at: toMeters(-122.68247, 45.56953), reach: 12 }],
  clearings: [{ from: [-873, -5487], to: [-864, -5468], reach: 9 }],
};
