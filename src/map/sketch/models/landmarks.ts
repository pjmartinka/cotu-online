// Landmarks that would look wrong as plain boxes.
import { type Flat, toMeters } from "../../ground";
import type { Color, Shapes, Vec } from "./Shapes";

const rgb = (hex: string): Color => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Real buildings on the map that get their own walls. See `facade` in shaders.ts. */
export const facades: { name: string; at: Flat; reach: number; look: number }[] = [
  { name: "Big Pink", at: [-122.67595, 45.52274], reach: 70, look: 1 },
  { name: "Portland Building", at: [-122.67869, 45.51567], reach: 12, look: 2 },
  { name: "Wells Fargo Center", at: [-122.67936, 45.51432], reach: 12, look: 3 },
  { name: "KOIN Center", at: [-122.67761, 45.51317], reach: 14, look: 4 },
  { name: "Twelve West", at: [-122.68384, 45.52223], reach: 10, look: 5 },
];

/** Real buildings to leave out, because a model takes their place. */
export const replaced: { at: Flat; reach: number }[] = [{ at: [-122.58651, 45.54948], reach: 8 }];

function square([x, y]: Flat, size: number, degrees: number): Flat[] {
  const a = (degrees * Math.PI) / 180;
  const r = size / 2;
  return ([[-r, -r], [r, -r], [r, r], [-r, r]] as Flat[]).map(([u, v]) => [
    x + u * Math.cos(a) - v * Math.sin(a),
    y + u * Math.sin(a) + v * Math.cos(a),
  ]);
}

// The 1928 tavern shaped like a jug, a little larger than life so it can be found.
function addSandyJug(shapes: Shapes) {
  const [x, y] = toMeters(-122.58651, 45.54948);
  shapes.color = rgb("#f1e3c4");
  shapes.prism(square([x + 9, y + 1], 11, 22), 0, 4.5);
  shapes.color = rgb("#c98a4b");
  shapes.turned([x, y], [[5.6, 0], [6.8, 1.6], [7.3, 4.5], [6.9, 7.2], [5.6, 9.4], [3.6, 11]]);
  shapes.color = rgb("#7d4a2a");
  shapes.turned([x, y], [[3.6, 11], [2.2, 12.2], [1.9, 14.2], [2.6, 14.8], [2.6, 15.8], [0.01, 15.9]]);
  // The handle, on the side you can see.
  shapes.newPart();
  const handle: Vec[] = [[2, 0, 13.6], [4.4, 0, 14], [6.2, 0, 12.6], [6.6, 0, 10.6], [5.4, 0, 9]].map(
    ([u, , z]): Vec => [x - u, y + u * 0.35, z],
  );
  for (let i = 1; i < handle.length; i++) shapes.beam(handle[i - 1], handle[i], 1.1);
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

// The leaping stag inside an outline of Oregon, up on the roof in Old Town.
// Turned a little from its real direction, so it can be read.
function addWhiteStag(shapes: Shapes) {
  const [x, y] = toMeters(-122.67052, 45.52338);
  const spot = ([u, v]: Flat): Vec => [x + u * 1.1, y - u * 0.58, 21 + v * 1.25];
  const draw = (points: Flat[], width: number) => {
    for (let i = 1; i < points.length; i++) shapes.beam(spot(points[i - 1]), spot(points[i]), width);
  };
  shapes.newPart();
  shapes.color = rgb("#e2a92f");
  draw([[-15, 1], [-16, 6], [-14, 14], [-12, 17], [-7, 16], [-1, 16.5], [6, 18], [14, 18], [13, 12], [14, 9], [14, 1], [-15, 1]], 1);
  shapes.color = rgb("#5b8f86");
  draw([[-9, 6], [-4, 9], [3, 9.5], [6, 13], [9, 12.5]], 1.4);
  draw([[-9, 6], [-13, 4]], 0.7);
  draw([[-8, 7], [-11, 7.5]], 0.7);
  draw([[2, 9], [7, 7.5], [9, 9]], 0.7);
  draw([[6, 13], [4, 16]], 0.6);
  draw([[6.5, 13], [7, 16.4]], 0.6);
}

export function addLandmarks(shapes: Shapes) {
  addSandyJug(shapes);
  addTwelveWest(shapes);
  addKoinCrown(shapes);
  addUnionStation(shapes);
  addWhiteStag(shapes);
}
