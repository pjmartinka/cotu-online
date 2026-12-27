// OMSI, the science museum in an old power station, and its submarine.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { addDeck } from "./docks";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

// The submarine, from its tail to its nose. The real one is 67 meters long.
const sub = new Axis([329.5, 1337], [343, 1404]);

const replaces: Landmark["replaces"] = [
  { at: [407.4, 1318], reach: 9 },
  { at: [336.9, 1370.3], reach: 7 },
];
const clearings: Landmark["clearings"] = [
  { from: [336, 1365], to: [350, 1395], reach: 17 },
  { from: [408, 1250], to: [436, 1415], reach: 34 },
];

const BRICK = rgb("#cf8463");
const ROOF = rgb("#ffffff");
const GLASS = rgb("#5f94a6");
const DARK = rgb("#4d5a66");


/** A flat-roofed brick block, with windows along its south and east walls. */
function addBlock(shapes: Shapes, x0: number, y0: number, x1: number, y1: number, top: number, wall = BRICK) {
  shapes.color = wall;
  shapes.prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 0, top);
  shapes.color = ROOF;
  shapes.prism([[x0 + 1, y0 + 1], [x1 - 1, y0 + 1], [x1 - 1, y1 - 1], [x0 + 1, y1 - 1]], top, top + 0.5);
  shapes.color = DARK;
  for (const [from, to] of [[[x1, y1], [x0, y1]], [[x1, y0], [x1, y1]]] as [Flat, Flat][]) {
    const line = new Axis(from, to);
    for (let t = 5; t < line.length - 3; t += 6) pane(shapes, line, t, 2.6, -0.15, top * 0.45, top * 0.45 + 2.6);
  }
}

function addMuseum(shapes: Shapes) {
  // The turbine hall, with its long red roof.
  const hall = new Axis([357, 1239], [375, 1315]);
  const { length } = hall;
  shapes.color = BRICK;
  shapes.prism(outline(hall, 0, length, -11, 11), 0, 14);
  const ridge = 24;
  const corner = (t: number, side: number): Vec => hall.at(t, side, 14);
  shapes.color = rgb("#c9353f");
  shapes.polygon([hall.at(0, 0, ridge), hall.at(length, 0, ridge), corner(length + 1, -12), corner(-1, -12)], true);
  shapes.polygon([hall.at(length, 0, ridge), hall.at(0, 0, ridge), corner(-1, 12), corner(length + 1, 12)], true);
  shapes.color = BRICK;
  shapes.polygon([hall.at(length, 0, ridge), corner(length, 11), corner(length, -11)], true);
  shapes.color = DARK;
  const front = new Axis(hall.at(length, -11, 0).slice(0, 2) as Flat, hall.at(length, 11, 0).slice(0, 2) as Flat);
  for (const t of [5, 11, 17]) pane(shapes, front, t, 3, -0.15, 2.5, 10);

  addBlock(shapes, 371, 1219, 406, 1241, 19, rgb("#f4f2ec"));
  addBlock(shapes, 381, 1241, 407, 1306, 10);
  shapes.color = BRICK;
  shapes.turned([397, 1262], [[12.5, 10], [12.5, 15]], 24);
  shapes.color = ROOF;
  shapes.turned([397, 1262], [[12.5, 15], [11.4, 15.6], [0.01, 15.8]], 24);

  // The smokestack, a third taller than life.
  shapes.color = rgb("#d8434c");
  shapes.turned([389, 1284], [[4.2, 8], [3.5, 47], [4.1, 47.2], [4.1, 50]], 16);
  shapes.color = DARK;
  shapes.turned([389, 1284], [[4.1, 50], [3, 50.1], [0.01, 50.1]], 16);

  // The main hall, with a field of solar panels on the roof.
  addBlock(shapes, 404, 1316, 458, 1400, 15);
  addBlock(shapes, 426, 1400, 458, 1418, 8);
  shapes.color = rgb("#46688c");
  for (const [y0, y1] of [[1331, 1358], [1361, 1388]]) shapes.prism([[409, y0], [436, y0], [436, y1], [409, y1]], 15.6, 16.4);
  shapes.color = rgb("#a9c0d6");
  shapes.newPart();
  for (const y0 of [1331, 1361]) {
    for (let i = 1; i < 5; i++) shapes.beam([409, y0 + i * 5.4, 16.6], [436, y0 + i * 5.4, 16.6], 0.4);
    for (let i = 1; i < 5; i++) shapes.beam([409 + i * 5.4, y0, 16.6], [409 + i * 5.4, y0 + 27, 16.6], 0.4);
  }

  // The big ribbed dome.
  const dome: Flat = [457, 1343];
  shapes.color = BRICK;
  shapes.turned(dome, [[20, 0], [20, 14]], 28);
  shapes.color = rgb("#f1ece2");
  shapes.turned(dome, [[20, 14], [20, 15.4], [18, 15.6]], 28);
  shapes.color = rgb("#8a9098");
  shapes.turned(dome, [[18, 15.4], [16.8, 20], [13.6, 24.4], [8.6, 27.8], [3, 29.2], [0.01, 29.4]], 28);
  shapes.color = rgb("#5f666f");
  shapes.newPart();
  for (const [r, z] of [[16.9, 20], [13.7, 24.5], [8.7, 27.9]]) {
    for (let i = 0; i < 28; i++) {
      const [a, b] = [i, i + 1].map((k): Vec => [dome[0] + Math.cos((k / 28) * Math.PI * 2) * r, dome[1] + Math.sin((k / 28) * Math.PI * 2) * r, z]);
      shapes.beam(a, b, 0.35);
    }
  }

  // The glass lobby under its pyramid.
  const [x0, y0, x1, y1, top] = [383, 1303, 410, 1328, 18];
  shapes.color = GLASS;
  shapes.prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 0, top);
  shapes.color = rgb("#c4dfe4");
  shapes.newPart();
  for (let i = 1; i < 5; i++) {
    const x = x0 + ((x1 - x0) * i) / 5;
    shapes.beam([x, y1 + 0.2, 0], [x, y1 + 0.2, top], 0.4);
  }
  for (const z of [6, 12]) shapes.beam([x0, y1 + 0.2, z], [x1, y1 + 0.2, z], 0.4);
  shapes.color = rgb("#a9d6d3");
  shapes.prism([[x0 - 1, y0 - 1], [x1 + 1, y0 - 1], [x1 + 1, y1 + 1], [x0 - 1, y1 + 1]], top, 33, 0.01);

  // The round lawn by the river door.
  shapes.color = rgb("#f1ece2");
  shapes.turned([379.5, 1333], [[9, 0], [9, 0.4], [6, 0.5]], 24);
  shapes.color = rgb("#8dbb4f");
  shapes.turned([379.5, 1333], [[6.2, 0.4], [6, 0.9], [0.01, 1]], 24);
}

// The Blueback, a little rounder than the Navy drew it.
function addSubmarine(shapes: Shapes) {
  const { length } = sub;
  const hull: Flat[] = [[0, 0.1], [0.06, 0.9], [0.16, 2.3], [0.3, 3.9], [0.48, 5], [0.68, 5.3], [0.84, 4.8], [0.93, 3.6], [0.98, 1.9], [1, 0.1]];
  shapes.color = rgb("#4a505b");
  shapes.loft(hull.map(([share, r]) =>
    Array.from({ length: 16 }, (_, i): Vec => {
      const angle = (i / 16) * Math.PI * 2;
      return sub.at(share * length, Math.cos(angle) * r, 1.2 + Math.sin(angle) * r);
    }),
  ));
  // The flat walkway on its back.
  shapes.color = rgb("#6b727d");
  shapes.prism(outline(sub, length * 0.3, length * 0.9, -1.3, 1.3), 5, 6.5);
  // The tail fin.
  shapes.color = rgb("#3f444e");
  shapes.prism(outline(sub, 2, 8, -0.7, 0.7), 1, 9, 0.7);
  shapes.prism(outline(sub, 5, 9, -6, 6), 1.2, 2);

  // The sail, its two little wings, and more periscopes than strictly needed.
  const [back, front] = [length * 0.57, length * 0.57 + 13];
  const sail: Flat[] = [[back, 0], [back + 4, -1.8], [front - 2, -1.8], [front, 0], [front - 2, 1.8], [back + 4, 1.8]];
  shapes.color = rgb("#4a505b");
  shapes.prism(sail.map(([t, side]) => sub.at(t, side, 0).slice(0, 2) as Flat), 5, 16);
  shapes.prism(outline(sub, front - 6, front - 3, -6, 6), 11.5, 12.2);
  shapes.color = rgb("#7d8792");
  for (const [t, high] of [[back + 4, 24], [back + 6.4, 21], [back + 8.6, 22.5]]) {
    shapes.newPart();
    shapes.beam(sub.at(t, 0, 16), sub.at(t, 0, high), 0.6);
    shapes.beam(sub.at(t, 0, high), sub.at(t, -1.5, high), 0.8);
  }
  const pier = { top: 1.6, deck: "#cfc3ae", piles: 0 };
  addDeck(shapes, [[341.5, 1352], [349, 1383]], { ...pier, wide: 7, piles: 14 });
  addDeck(shapes, [[352, 1383], [358, 1412]], { ...pier, wide: 3.4 });
  addDeck(shapes, [[359, 1412.8], [338, 1406.8]], { ...pier, wide: 3.6 });
  addDeck(shapes, [[350, 1380], [389, 1409.5]], { ...pier, wide: 3.4, deck: "#a9abb0" });
}

function addOmsi(shapes: Shapes) {
  addMuseum(shapes);
  addSubmarine(shapes);
}

export const omsi: Landmark = { add: addOmsi, replaces, clearings };
