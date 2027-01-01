// A very small bench, on the lawn between the Mount Tabor reservoirs, looking out over
// the water toward downtown. Nobody does anything on it. It has no name and no label.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes } from "./Shapes";

const BENCH: Flat = [5684, 944];
const LONG = 4.4; // Meters. About twice life size, which is still smaller than anyone's shoes.
const PEACE = 16; // Meters around it where nobody stops to do things.

/** Close enough to the bench to spoil it. */
export const byTheBench = (x: number, y: number) => Math.hypot(x - BENCH[0], y - BENCH[1]) < PEACE;

function addBench(shapes: Shapes) {
  // Along the seat from south to north, so "side" goes from the front, in the west, to the back.
  const seat = new Axis([BENCH[0], BENCH[1] + LONG / 2], [BENCH[0] + 0.9, BENCH[1] - LONG / 2]);
  const { length } = seat;
  shapes.ownInk = true;
  shapes.color = rgb("#4c4a55");
  shapes.newPart();
  for (const t of [0.5, length - 0.5]) {
    shapes.beam(seat.at(t, -0.7, 0), seat.at(t, -0.7, 1), 0.22);
    shapes.beam(seat.at(t, 0.7, 0), seat.at(t, 1, 2.3), 0.22);
    shapes.beam(seat.at(t, -0.7, 1), seat.at(t, 0.8, 1), 0.22);
  }
  shapes.color = rgb("#b97a45");
  shapes.newPart();
  for (const side of [-0.65, -0.1, 0.45]) shapes.beam(seat.at(0, side, 1.15), seat.at(length, side, 1.15), 0.42);
  for (const [side, up] of [[0.85, 1.75], [0.98, 2.3]]) shapes.beam(seat.at(0, side, up), seat.at(length, side, up), 0.42);
  shapes.ownInk = false;
}

export const bench: Landmark = { add: addBench, clearings: [{ from: BENCH, reach: 7 }] };
