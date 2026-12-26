// Landmarks that would look wrong as plain boxes.
import { type Flat, toMeters } from "../../ground";
import { rgb } from "../../palette";
import { addGardens, gardenClearings } from "./gardens";
import { addDocks } from "./docks";
import { Axis, type Shapes, type Vec } from "./Shapes";

/** Real buildings on the map that get their own walls. See `facade` in shaders.ts. */
export const facades: { name: string; at: Flat; reach: number; look: number }[] = [
  { name: "Big Pink", at: [-122.67595, 45.52274], reach: 70, look: 1 },
  { name: "Portland Building", at: [-122.67869, 45.51567], reach: 12, look: 2 },
  { name: "Wells Fargo Center", at: [-122.67936, 45.51432], reach: 12, look: 3 },
  { name: "KOIN Center", at: [-122.67761, 45.51317], reach: 14, look: 4 },
  { name: "Twelve West", at: [-122.68384, 45.52223], reach: 10, look: 5 },
];

/** Real buildings to leave out, because a model takes their place. */
export const replaced: { at: Flat; reach: number }[] = [
  { at: [-122.58651, 45.54948], reach: 8 }, // Sandy Jug
  { at: [-122.71629, 45.5252], reach: 8 }, // Pittock Mansion
];

/** Where no trees go, so they don't hide a model: around a spot, or along a line. In meters. */
export const clearings: { from: Flat; to?: Flat; reach: number }[] = [
  { from: [6612, -3258], to: [6586, -3236], reach: 15 }, // Sandy Jug
  { from: [-3513, -556], to: [-3492, -515], reach: 21 }, // Pittock Mansion, and the view of it
  ...gardenClearings,
];

function square([x, y]: Flat, size: number, degrees: number): Flat[] {
  const a = (degrees * Math.PI) / 180;
  const r = size / 2;
  return ([[-r, -r], [r, -r], [r, r], [-r, r]] as Flat[]).map(([u, v]) => [
    x + u * Math.cos(a) - v * Math.sin(a),
    y + u * Math.sin(a) + v * Math.cos(a),
  ]);
}

// The 1928 tavern shaped like a jug. The jug is a good deal bigger than life,
// as it is in everyone's memory.
function addSandyJug(shapes: Shapes) {
  const jug: Flat = [6607, -3261];
  // From the jug along the low building behind it. "Side" is towards Sandy, less than 0.
  const line = new Axis(jug, [6586.3, -3248.9]);

  // The low white building, its red band and flat roof.
  const box = (t0: number, t1: number, s0: number, s1: number) => outline(line, t0, t1, s0, s1);
  shapes.color = rgb("#fbf8f1");
  shapes.prism(box(2, 23, -4.5, 9), 0, 4.2);
  shapes.color = rgb("#a8323a");
  shapes.prism(box(1.6, 23.4, -4.9, 9.4), 4.2, 5.8);
  shapes.color = rgb("#f4f2ee");
  shapes.prism(box(2.2, 22.8, -4.3, 8.8), 5.8, 6);
  shapes.color = rgb("#c3c7cb");
  shapes.prism(box(13, 16, 1, 4), 6, 8);
  shapes.color = rgb("#4b3a3c");
  for (const [t, wide, low, high] of [[8.2, 1.6, 0, 3], [12, 2, 1.8, 3], [15, 2, 1.8, 3], [18.6, 1.6, 0, 3]]) {
    pane(shapes, line, t, wide, -4.6, low, high);
  }

  // The patio: a wooden fence, and a red roof over the good table.
  shapes.color = rgb("#cf9350");
  const fence: Flat[] = [[6.5, -4.6], [6.5, -14], [27, -14], [27, -4.6]];
  for (let i = 1; i < fence.length; i++) {
    const [a, b] = [fence[i - 1], fence[i]];
    const [t0, t1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
    const [s0, s1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    shapes.prism(box(t0 - 0.2, t1 + 0.2, s0 - 0.2, s1 + 0.2), 0, 1.7);
  }
  shapes.color = rgb("#8a5a35");
  shapes.newPart();
  for (const [t, side] of [[16, -12], [22, -12], [16, -7], [22, -7]]) shapes.beam(line.at(t, side, 0), line.at(t, side, 3), 0.4);
  shapes.color = rgb("#cf4a4f");
  shapes.prism(box(15, 23, -12.8, -6.2), 3, 3.5);

  // The jug itself.
  shapes.color = rgb("#fdfcf8");
  shapes.turned(jug, [[5.5, 0], [6.4, 0.8], [6.7, 3], [6.6, 6], [6.1, 8.4], [4.9, 10.4], [3, 11.8]], 24);
  shapes.color = rgb("#8b5136");
  shapes.turned(jug, [[3.1, 11.6], [2.2, 12.6], [1.6, 14], [1.6, 16], [2.2, 16.6], [2.1, 18], [0.01, 18.8]]);
  shapes.newPart();
  for (const way of [-1, 1]) {
    const loop: Flat[] = [[1.6, 15.4], [3.6, 15.7], [4.5, 14.2], [3.9, 12.4], [2.9, 11.4]];
    // Both ears sit square to the view.
    const spots = loop.map(([out, z]): Vec => [jug[0] + way * out * 0.88, jug[1] - way * out * 0.47, z]);
    for (let i = 1; i < spots.length; i++) shapes.beam(spots[i - 1], spots[i], 0.9);
  }
  // Tall thin windows round the front, and one round one like an eye.
  shapes.color = rgb("#55606b");
  for (const degrees of [18, 42, 66, 90, 114]) {
    const a = (degrees * Math.PI) / 180;
    const at = (turn: number, z: number): Vec => [jug[0] + Math.cos(a + turn) * 6.75, jug[1] + Math.sin(a + turn) * 6.75, z];
    shapes.polygon([at(-0.09, 5), at(0.09, 5), at(0.09, 1.8), at(-0.09, 1.8)], true);
  }
  shapes.newPart();
  shapes.beam([jug[0] + 2.6, jug[1] + 5.5, 7.6], [jug[0] + 2.7, jug[1] + 5.5, 7.6], 1.5);
}

/** A rectangle in an axis's own terms, listed the way `prism` wants it. */
function outline(line: Axis, t0: number, t1: number, s0: number, s1: number): Flat[] {
  return ([[t0, s0], [t1, s0], [t1, s1], [t0, s1]] as Flat[]).map(([t, side]) => line.at(t, side, 0).slice(0, 2) as Flat);
}

/** A dark window or door lying on a wall that runs along an axis. */
function pane(shapes: Shapes, line: Axis, t: number, wide: number, side: number, low: number, high: number) {
  const r = wide / 2;
  shapes.polygon([line.at(t - r, side, high), line.at(t + r, side, high), line.at(t + r, side, low), line.at(t - r, side, low)], true);
}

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

// Two wings that meet at an angle, with the round rooms in between. Half as
// big again as the real one, and the hats are taller.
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

// The helicopter pad on top of Big Pink.
function addBigPinkRoof(shapes: Shapes) {
  const line = new Axis([-385, -291], [-353, -291]);
  shapes.color = rgb("#c2605a");
  shapes.prism(outline(line, 4, 28, 0, 18), 162, 164);
  shapes.color = rgb("#d9cfca");
  shapes.prism(outline(line, 6, 26, 2, 16), 164, 164.4);
  shapes.color = rgb("#ffffff");
  shapes.newPart();
  for (const t of [13, 19]) shapes.beam(line.at(t, 5, 164.6), line.at(t, 13, 164.6), 1.2);
  shapes.beam(line.at(13, 9, 164.6), line.at(19, 9, 164.6), 1.2);
}

// Four small wind turbines stand on the roof.
function addTwelveWest(shapes: Shapes) {
  const [x, y] = toMeters(-122.68384, 45.52223);
  shapes.color = rgb("#8d99a3");
  for (let i = 0; i < 4; i++) {
    shapes.newPart();
    const at: Flat = [x - 14 + i * 9.5, y - 6 + i * 3.6];
    const hub: Vec = [at[0], at[1], 96];
    shapes.beam([at[0], at[1], 81], hub, 0.8);
    for (let blade = 0; blade < 3; blade++) {
      const angle = i * 0.7 + (blade * Math.PI * 2) / 3;
      shapes.beam(hub, [hub[0] + Math.cos(angle) * 6, hub[1] + 1, hub[2] + Math.sin(angle) * 6], 0.8);
    }
  }
}

function addKoinCrown(shapes: Shapes) {
  shapes.color = rgb("#7fa6c0");
  shapes.prism(square(toMeters(-122.67762, 45.51316), 24, 20), 121, 155, 0.06);
}

function addUnionStation(shapes: Shapes) {
  const at = toMeters(-122.67663, 45.5289);
  shapes.color = rgb("#dfd0bd");
  shapes.prism(square(at, 9, 27), 30, 37);
  shapes.color = rgb("#c4715c");
  shapes.prism(square(at, 11, 27), 37, 46, 0.05);
}

export function addLandmarks(shapes: Shapes) {
  addSandyJug(shapes);
  addPittockMansion(shapes);
  addBigPinkRoof(shapes);
  addTwelveWest(shapes);
  addKoinCrown(shapes);
  addUnionStation(shapes);
  addGardens(shapes);
  addDocks(shapes);
}
