// The big green water tanks on legs in North Portland.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import type { Shapes, Vec } from "./Shapes";

const GREEN = rgb("#74cfa6");
const LEGS = rgb("#63bd98");
const RUST = rgb("#d08a55");

// The one by Beach School isn't in the map data. This spot is worked out from an
// aerial photo and the streets around it, so it's right to about 10 meters.
const overlook: Flat = [-1242, -4064];
const stJohns: Flat = [-6244.5, -7350.3];
const standpipe: Flat = [-6235.7, -7374];

const replaces: Landmark["replaces"] = [
  { at: stJohns, reach: 4 },
  { at: standpipe, reach: 3 },
];
const clearings: Landmark["clearings"] = [
  { from: overlook, to: [-1234, -4048], reach: 21 },
  { from: stJohns, to: standpipe, reach: 17 },
  { from: stJohns, to: [-6236, -7334], reach: 13 },
];

const around = ([x, y]: Flat, radius: number, turn: number, z: number): Vec => [x + Math.cos(turn) * radius, y + Math.sin(turn) * radius, z];

/** Legs in a circle, a little wider at the bottom, with crossed rods between them. */
function addLegs(shapes: Shapes, at: Flat, count: number, foot: number, head: number, top: number, thick: number) {
  const joint = (i: number, up: number) => around(at, foot + (head - foot) * up, ((i + 0.5) / count) * Math.PI * 2, top * up);
  for (let i = 0; i < count; i++) {
    shapes.newPart();
    shapes.color = LEGS;
    shapes.beam(joint(i, 0), joint(i, 1), thick);
    shapes.newPart();
    shapes.beam(joint(i, 0.5), joint(i + 1, 0.5), 0.5);
    for (const [low, high] of [[0, 0.5], [0.5, 1]]) {
      shapes.beam(joint(i, low), joint(i + 1, high), 0.3);
      shapes.beam(joint(i + 1, low), joint(i, high), 0.3);
    }
  }
}

function addBalcony(shapes: Shapes, at: Flat, radius: number, z: number) {
  shapes.color = LEGS;
  shapes.newPart();
  for (let i = 0; i < 32; i++) {
    const [a, b] = [(i / 32) * Math.PI * 2, ((i + 1) / 32) * Math.PI * 2];
    shapes.beam(around(at, radius, a, z), around(at, radius, b, z), 0.7);
    shapes.beam(around(at, radius, a, z + 1.6), around(at, radius, b, z + 1.6), 0.25);
  }
}

function addWaterTowers(shapes: Shapes) {
  addLegs(shapes, overlook, 14, 16.5, 14.6, 23, 1.7);
  shapes.color = rgb("#4f9d7f");
  shapes.turned(overlook, [[0.01, 15], [8, 17], [14.4, 23]], 32);
  shapes.color = GREEN;
  shapes.turned(overlook, [[14.4, 23], [15.4, 25], [15.6, 30], [14.6, 33.6], [11.5, 36.4], [6, 38], [0.01, 38.4]], 32);
  shapes.color = LEGS;
  shapes.newPart();
  for (const [radius, z] of [[11.6, 36.5], [10.2, 37]]) {
    for (let i = 0; i < 32; i++) shapes.beam(around(overlook, radius, (i / 32) * Math.PI * 2, z), around(overlook, radius, ((i + 1) / 32) * Math.PI * 2, z), 0.2);
  }
  addBalcony(shapes, overlook, 15.7, 23.6);

  addLegs(shapes, stJohns, 10, 12.2, 11.4, 16, 1.7);
  shapes.color = rgb("#5aa587");
  shapes.turned(stJohns, [[0.01, 9.5], [7, 11], [12.6, 17]], 32);
  shapes.color = GREEN;
  shapes.turned(stJohns, [[12.6, 17], [13.6, 19], [13.6, 25.5], [12.4, 29], [9.2, 31.8]], 32);
  // Rain has been at the top for a while.
  shapes.color = rgb("#a9c398");
  shapes.turned(stJohns, [[9.2, 31.8], [5, 33.4], [0.01, 34]], 32);
  shapes.color = GREEN;
  shapes.turned(stJohns, [[1.6, 33.6], [1.6, 34.8], [0.01, 35]], 10);
  addBalcony(shapes, stJohns, 14.2, 18.8);

  shapes.color = RUST;
  shapes.turned(standpipe, [[5.1, 0], [4.9, 4]], 20);
  shapes.color = GREEN;
  shapes.turned(standpipe, [[4.9, 4], [4.9, 35], [6, 36.4], [6, 38.4]], 20);
  shapes.color = rgb("#a9c398");
  shapes.turned(standpipe, [[6, 38.4], [5.4, 38.6], [5, 37.8], [0.01, 38.2]], 20);
  // Stairs wind up around it.
  shapes.color = rgb("#3f8d6f");
  shapes.newPart();
  for (let i = 0; i < 40; i++) {
    const [a, b] = [i / 40, (i + 1) / 40];
    shapes.beam(around(standpipe, 5.5, a * 9, 1 + a * 34), around(standpipe, 5.5, b * 9, 1 + b * 34), 0.9);
  }
}

export const waterTowers: Landmark = { add: addWaterTowers, replaces, clearings };
