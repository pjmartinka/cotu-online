// Pittock Mansion: two wings that meet at an angle, with the round rooms in between. Half as
// big again as the real one, and the hats are taller.
import { type Flat, toMeters } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const STONE = rgb("#efe5cd");
const TILES = rgb("#cf5f4c");
const DARK = rgb("#5a5560");

/** One wing of the mansion: stone walls, three rows of windows, a steep red roof with dormers. */
function addWing(shapes: Shapes, line: Axis, half: number, walls: number, ridge: number) {
  const { length } = line;
  shapes.color = STONE;
  shapes.prism(outline(line, 0, length, -half, half), 0, walls);
  shapes.color = TILES;
  shapes.newPart();
  const eave = 1;
  const corners: Vec[] = [
    line.at(-eave, -half - eave, walls),
    line.at(length + eave, -half - eave, walls),
    line.at(length + eave, half + eave, walls),
    line.at(-eave, half + eave, walls),
  ];
  const from = line.at(half * 0.75, 0, ridge);
  const to = line.at(length - half * 0.75, 0, ridge);
  shapes.polygon([from, to, corners[1], corners[0]], true);
  shapes.polygon([to, from, corners[3], corners[2]], true);
  shapes.polygon([to, corners[2], corners[1]], true);
  shapes.polygon([from, corners[0], corners[3]], true);

  const count = Math.max(2, Math.round(length / 6));
  for (const way of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const t = ((i + 0.5) / count) * length;
      shapes.color = DARK;
      for (const low of [1.2, 5.4, 9.6]) pane(shapes, line, t, 2.4, way * (half + 0.1), low, low + 2.3);
      if (i % 2 === 1) continue;
      const side = way * (half - 1.6);
      shapes.color = STONE;
      shapes.prism(outline(line, t - 1.3, t + 1.3, side - 1.3, side + 1.3), walls, walls + 3.2);
      shapes.color = DARK;
      pane(shapes, line, t, 1.4, side + way * 1.4, walls + 1.1, walls + 2.8);
      shapes.color = TILES;
      shapes.prism(outline(line, t - 1.8, t + 1.8, side - 1.8, side + 1.8), walls + 3.2, walls + 6, 0.01);
    }
  }
  shapes.color = rgb("#d9c9ad");
  for (const t of [length * 0.3, length * 0.72]) shapes.prism(outline(line, t - 0.9, t + 0.9, -0.7, 0.7), ridge - 3, ridge + 3.5);
}

/** A round tower with a witch's hat. */
function addTurret(shapes: Shapes, at: Flat, radius: number, walls: number, tip: number) {
  shapes.color = STONE;
  shapes.turned(at, [[radius, 0], [radius, walls]], 16);
  shapes.color = DARK;
  for (const low of [5.4, 9.6]) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const spot = (turn: number, z: number): Vec => [at[0] + Math.cos(a + turn) * (radius + 0.1), at[1] + Math.sin(a + turn) * (radius + 0.1), z];
      const turn = 0.8 / radius;
      shapes.polygon([spot(-turn, low + 2.4), spot(turn, low + 2.4), spot(turn, low), spot(-turn, low)], true);
    }
  }
  shapes.color = TILES;
  shapes.turned(at, [[radius + 0.9, walls - 0.2], [radius * 0.5, walls + (tip - walls) * 0.4], [0.01, tip]], 16);
  shapes.newPart();
  shapes.beam([at[0], at[1], tip - 0.5], [at[0], at[1], tip + 2.5], 0.35);
}

function addPittockMansion(shapes: Shapes) {
  addWing(shapes, new Axis([-3533, -571], [-3498, -558.5]), 8.6, 13, 22);
  addWing(shapes, new Axis([-3517, -530], [-3504, -565]), 8.6, 13, 22);
  addTurret(shapes, [-3494.5, -555.5], 6, 14, 28);
  addTurret(shapes, [-3506, -529.5], 3.4, 12.5, 22);
  addTurret(shapes, [-3501, -571.5], 3.4, 12.5, 22);
  // The curved porch in front.
  shapes.color = STONE;
  shapes.turned([-3493, -554.5], [[9, 0], [9, 3.4]], 24);
  shapes.color = TILES;
  shapes.turned([-3493, -554.5], [[9.9, 3.3], [5.5, 5.4]], 24);
}

export const pittockMansion: Landmark = {
  add: addPittockMansion,
  replaces: [{ at: toMeters(-122.71629, 45.5252), reach: 8 }],
  // The mansion, and the view of it.
  clearings: [{ from: [-3513, -556], to: [-3492, -515], reach: 21 }],
};
