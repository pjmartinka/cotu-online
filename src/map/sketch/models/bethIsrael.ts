// Congregation Beth Israel: a dome almost as wide as the synagogue, a barrel-roofed
// entrance between two small domed towers, and the school with the red roofs across the
// courtyard. The dome and the towers are a little taller than life.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { type Box, addHip, block } from "./franklin";
import type { Landmark } from "./landmark";
import { arch } from "./schnitz";
import { Axis, type Shapes, type Vec, pane } from "./Shapes";

const BRICK = rgb("#d97a58");
const STONE = rgb("#ecdcc0");
const DOME = rgb("#a86f68");
const DOME_LIGHT = rgb("#b97f74");
const LEAD = rgb("#8f8f9c");
const LANTERN = rgb("#a9c9c4");
const RED = rgb("#d5565c");
const DARK = rgb("#4a4455");
const GRAVEL = rgb("#ecd3a8");

const [X, Y] = [-1536.4, -646.8];
const WALLS = 15;
const SPRING = 17;
const RISE = 15;
const RADIUS = 13.3;

const eight = (r: number, turn = 0.5) =>
  Array.from({ length: 8 }, (_, i): Flat => [X + Math.cos(((i + turn) / 4) * Math.PI) * r, Y + Math.sin(((i + turn) / 4) * Math.PI) * r]);

function addSanctuary(shapes: Shapes) {
  const walls = eight(15);
  shapes.color = BRICK;
  shapes.prism(walls, 0, WALLS);
  shapes.color = STONE;
  shapes.prism(eight(15.4), WALLS, WALLS + 0.9);
  shapes.turned([X, Y], [[RADIUS + 0.6, WALLS], [RADIUS + 0.6, SPRING]], 32);

  // Three tall windows in a stone frame, on the three sides we see.
  for (const i of [0, 1, 2]) {
    const side = new Axis(walls[i + 1], walls[i]);
    const middle = side.length / 2;
    shapes.color = STONE;
    pane(shapes, side, middle, 6.2, 0.12, 2.6, 12.2);
    shapes.color = DARK;
    for (const by of [-1.9, 0, 1.9]) {
      pane(shapes, side, middle + by, 1.15, 0.25, 6, 11.5);
      pane(shapes, side, middle + by, 1.15, 0.25, 3.3, 5.2);
    }
  }

  // The dome, in strips of two browns, with a lead cap and a glass lantern.
  const at = (turn: number, up: number): Vec => {
    const a = (turn / 32) * Math.PI * 2;
    const r = Math.cos(up) * RADIUS;
    return [X + Math.cos(a) * r, Y + Math.sin(a) * r, SPRING + Math.sin(up) * RISE];
  };
  shapes.newPart();
  for (let i = 0; i < 32; i++) {
    shapes.color = i % 2 ? DOME : DOME_LIGHT;
    for (let k = 0; k < 6; k++) {
      const [low, high] = [k, k + 1].map((step) => (step / 6) * 1.28);
      shapes.polygon([at(i, high), at(i + 1, high), at(i + 1, low), at(i, low)]);
    }
  }
  const cap = SPRING + Math.sin(1.28) * RISE;
  shapes.color = STONE;
  shapes.turned([X, Y], [[4.1, cap - 0.3], [4.1, cap + 0.3]], 24);
  shapes.color = LEAD;
  shapes.turned([X, Y], [[4, cap + 0.3], [2, cap + 1]], 24);
  shapes.color = LANTERN;
  shapes.turned([X, Y], [[2, cap + 0.9], [2, cap + 1.7], [0.1, cap + 2.7]], 16);
}

/** A roof like half a barrel, running east and west. */
function addBarrel(shapes: Shapes, [x0, x1, y0, y1]: Box, low: number, rise: number, color: number[], ends: number[]) {
  const [middle, half] = [(y0 + y1) / 2, (y1 - y0) / 2];
  const rib = (x: number) => Array.from({ length: 11 }, (_, i): Vec => [x, middle - Math.cos((i / 10) * Math.PI) * half, low + Math.sin((i / 10) * Math.PI) * rise]);
  const [west, east] = [rib(x0), rib(x1)];
  shapes.color = color;
  shapes.newPart();
  for (let i = 0; i < 10; i++) shapes.polygon([west[i + 1], east[i + 1], east[i], west[i]]);
  shapes.color = ends;
  shapes.polygon(west, true);
  shapes.polygon(east, true);
}

function addTower(shapes: Shapes, y: number) {
  const x = -1556.3;
  const box = (r: number): Box => [x - r, x + r, y - r, y + r];
  block(shapes, STONE, box(3.2), 0, 4);
  block(shapes, BRICK, box(3), 4, 12);
  block(shapes, STONE, box(3.3), 12, 13);
  block(shapes, STONE, box(2.5), 13, 18);
  shapes.color = DARK;
  for (const [from, to] of [[[x - 2.5, y + 2.5], [x + 2.5, y + 2.5]], [[x + 2.5, y + 2.5], [x + 2.5, y - 2.5]], [[x - 2.5, y - 2.5], [x - 2.5, y + 2.5]]] as [Flat, Flat][]) {
    const side = new Axis(from, to);
    arch(shapes, side, side.length / 2, 2.4, 0.12, 13.8, 17.2);
  }
  block(shapes, STONE, box(2.9), 18, 18.7);
  shapes.color = DOME;
  shapes.turned([x, y], [[2.6, 18.7], [2.5, 20], [1.9, 21.5], [1, 22.4], [0.1, 22.7]], 16);
}

function addEntrance(shapes: Shapes) {
  const hall: Box = [-1560.5, -1548, -651.8, -640.4];
  block(shapes, BRICK, hall, 0, 10);
  addBarrel(shapes, [hall[0] + 0.8, hall[1], hall[2], hall[3]], 10, 5, RED, STONE);
  addBarrel(shapes, [hall[0] - 0.3, hall[0] + 0.8, hall[2] - 0.3, hall[3] + 0.3], 10, 5.6, STONE, STONE);
  block(shapes, STONE, [hall[0] - 0.3, hall[0] + 0.8, hall[2] - 0.3, hall[3] + 0.3], 0, 10);
  // Three doors under a round window, facing the courtyard.
  const front = new Axis([hall[0] - 0.3, hall[2]], [hall[0] - 0.3, hall[3]]);
  shapes.color = DARK;
  for (const by of [-3.2, 0, 3.2]) arch(shapes, front, front.length / 2 + by, 2.1, 0.12, 0.2, 5);
  shapes.polygon(Array.from({ length: 16 }, (_, i) => front.at(5.7 + Math.cos((i / 8) * Math.PI) * 1.9, 0.12, 9.5 + Math.sin((i / 8) * Math.PI) * 1.9)), true);
  for (const y of [-654.7, -637.5]) addTower(shapes, y);

  // The low end toward 19th, where the ark is.
  const back: Box = [-1524, -1514.2, -652.3, -641.6];
  block(shapes, BRICK, back, 0, 8.5);
  addHip(shapes, back, 8.5, 12.4, 3, DOME);
  block(shapes, LEAD, [-1523, -1517.4, -649, -645], 12.3, 12.7);
}

/** Brick walls with a red roof, and a row of windows on the sides we see. */
function addRoom(shapes: Shapes, box: Box, low: number, high: number, inset: number) {
  const [x0, x1, , y1] = box;
  block(shapes, BRICK, box, 0, low);
  addHip(shapes, box, low, high, inset, RED);
  for (const side of [new Axis([x0, y1], [x1, y1]), new Axis([x1, y1], [x1, box[2]])]) {
    const count = Math.max(1, Math.round(side.length / 4));
    for (let i = 0; i < count; i++) {
      const t = ((i + 0.5) / count) * side.length;
      shapes.color = STONE;
      pane(shapes, side, t, 2, 0.1, low - 3.5, low - 0.9);
      shapes.color = DARK;
      for (const by of [-1, 1]) pane(shapes, side, t + by * 0.42, 0.66, 0.2, low - 3.2, low - 1.2);
    }
  }
}

function addSchool(shapes: Shapes) {
  addRoom(shapes, [-1611, -1597, -663, -631], 7.5, 13, 7.5);
  addRoom(shapes, [-1603, -1595, -669, -660], 6, 9.5, 4);
  addRoom(shapes, [-1598, -1578, -665, -656], 5, 9, 4.6);
  addRoom(shapes, [-1598, -1578, -636, -626], 5, 9, 4.6);
  addRoom(shapes, [-1608.5, -1599, -628, -614], 5, 8, 5);
  block(shapes, BRICK, [-1598, -1580, -627, -614], 0, 4.4);
  block(shapes, LEAD, [-1597.4, -1580.6, -626.4, -614.6], 4.4, 4.6);
  // The low part in the middle, and the little porch on it.
  block(shapes, BRICK, [-1597, -1588, -656, -636], 0, 4);
  block(shapes, LEAD, [-1596.6, -1591, -655, -637], 4, 4.2);
  addHip(shapes, [-1590.6, -1588, -655.5, -636.5], 4, 5.2, 1.6, RED);
  for (const y of [-654, -638]) addRoom(shapes, [-1593.5, -1588.6, y - 2.6, y + 2.6], 6.4, 8.8, 3);
  shapes.color = BRICK;
  shapes.turned([-1588, -646], [[2, 0], [2, 4.6]], 12);
  shapes.color = RED;
  shapes.turned([-1588, -646], [[2.5, 4.6], [0.05, 6.6]], 12);
  block(shapes, BRICK, [-1605.4, -1603.6, -666.4, -664.6], 0, 17);

  // The courtyard in between, with a path from door to door.
  shapes.ownInk = true;
  block(shapes, GRAVEL, [-1578, -1567.4, -668, -628], 0, 0.1);
  block(shapes, STONE, [-1567.4, -1564.6, -676, -628], 0, 0.14);
  block(shapes, STONE, [-1586, -1560.8, -647.4, -644.6], 0, 0.16);
  shapes.ownInk = false;
}

export const bethIsrael: Landmark = {
  add: (shapes) => {
    addSanctuary(shapes);
    addEntrance(shapes);
    addSchool(shapes);
  },
  replaces: [{ at: [X, Y], reach: 12 }, { at: [-1555, -646], reach: 10 }, { at: [-1520, -647], reach: 6 }, { at: [-1594, -641], reach: 4 }],
  clearings: [
    { from: [-1572, -660], to: [-1572, -632], reach: 9 },
    { from: [X, Y], reach: 17 },
    { from: [-1550, -622], to: [-1512, -622], reach: 11 },
    { from: [-1600, -645], reach: 20 },
    { from: [-1590, -612], to: [-1570, -616], reach: 9 },
  ],
  // The apartments across Flanders. They're really 48 meters, and would hide the front.
  facades: [{ at: [-1512.7, -568], reach: 5, look: 0, tall: 20, over: 40 }],
};
