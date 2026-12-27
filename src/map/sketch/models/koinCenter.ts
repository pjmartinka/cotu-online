// The KOIN Center and its blue crown.
import { type Flat, toMeters } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import type { Shapes } from "./Shapes";

function square([x, y]: Flat, size: number, degrees: number): Flat[] {
  const a = (degrees * Math.PI) / 180;
  const r = size / 2;
  return ([[-r, -r], [r, -r], [r, r], [-r, r]] as Flat[]).map(([u, v]) => [
    x + u * Math.cos(a) - v * Math.sin(a),
    y + u * Math.sin(a) + v * Math.cos(a),
  ]);
}

function addKoinCrown(shapes: Shapes) {
  shapes.color = rgb("#7fa6c0");
  shapes.prism(square(toMeters(-122.67762, 45.51316), 24, 20), 121, 155, 0.06);
}

export const koinCenter: Landmark = {
  add: addKoinCrown,
  facades: [{ at: toMeters(-122.67761, 45.51317), reach: 14, look: 4 }],
};
