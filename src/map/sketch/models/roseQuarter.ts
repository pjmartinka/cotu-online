// The Rose Quarter: the Moda Center, the Coliseum, and the grain silos by the river.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const flat = (line: Axis, t: number, side: number) => line.at(t, side, 0).slice(0, 2) as Flat;

// The arena, from its north end to its south end.
const arena = new Axis([329, -1353], [351, -1178]);
// The Coliseum's four corners, clockwise from the west.
const box: Flat[] = [[62.7, -1337.7], [148.8, -1405.4], [217, -1318.9], [131, -1251.2]];
// The row of silos, from the tall end down.
const silos = new Axis([108, -1039], [179, -962]);

export const roseQuarterReplaces: { at: Flat; reach: number }[] = [
  { at: [340, -1265.4], reach: 14 },
  { at: [140, -1328], reach: 14 },
  { at: [138, -997.5], reach: 9 },
  { at: [141.3, -1038.7], reach: 7 },
  { at: [154, -1008.8], reach: 7 },
];
export const roseQuarterClearings: { from: Flat; to?: Flat; reach: number }[] = [
  { from: [336, -1300], to: [352, -1185], reach: 72 },
  { from: [140, -1328], to: [152, -1300], reach: 60 },
  { from: [100, -1045], to: [200, -935], reach: 28 },
];

function addArena(shapes: Shapes) {
  const half = arena.length / 2;
  const [LONG, WIDE] = [half + 2, 71];
  const SIDES = 48;
  const ring = (size: number, z: number) =>
    Array.from({ length: SIDES }, (_, i): Vec => {
      const angle = (i / SIDES) * Math.PI * 2;
      return arena.at(half + Math.cos(angle) * LONG * size, Math.sin(angle) * WIDE * size, z);
    });
  shapes.color = rgb("#efe3cb");
  shapes.loft([ring(0.95, 0), ring(0.95, 7)]);
  shapes.color = rgb("#3f8f8a");
  shapes.loft([ring(0.945, 7), ring(0.945, 12)]);
  shapes.color = rgb("#efe3cb");
  shapes.loft([ring(0.96, 12), ring(0.96, 19)]);

  // A big white mushroom cap of a roof.
  const RIM = 20;
  const RISE = 20;
  const roof = (out: number) => RIM + RISE * (1 - out ** 2.4);
  shapes.color = rgb("#ffffff");
  shapes.loft([ring(0.96, 18.6), ring(1.03, 18.6), ring(1.03, RIM), ...[0.9, 0.75, 0.6, 0.45, 0.3, 0.15, 0.001].map((out) => ring(out, roof(out)))]);
  shapes.color = rgb("#c3ccd3");
  shapes.ownInk = true;
  shapes.newPart();
  for (let across = -5; across <= 5; across++) {
    const u = across / 5.8;
    const reach = Math.sqrt(1 - u * u) * 0.99;
    const spots = Array.from({ length: 15 }, (_, i): Vec => {
      const v = (i / 7 - 1) * reach;
      return arena.at(half + u * LONG, v * WIDE, roof(Math.min(1, Math.hypot(u, v))) + 0.7);
    });
    for (let i = 1; i < spots.length; i++) shapes.beam(spots[i - 1], spots[i], 0.5);
  }
  shapes.ownInk = false;
  // The round glass lobby at the corner.
  const lobby: Flat = [297, -1205];
  shapes.color = rgb("#7fb9bd");
  shapes.turned(lobby, [[11, 0], [11, 15]], 20);
  shapes.color = rgb("#ffffff");
  shapes.turned(lobby, [[12, 15], [12, 16.4], [0.01, 17.4]], 20);

  // Somebody's three-pointer never came down.
  const [ballT, ballSide] = [half + LONG * 0.66, -WIDE * 0.3];
  const [x, y, low] = arena.at(ballT, ballSide, roof(Math.hypot(0.66, 0.3)) - 1);
  const R = 7;
  shapes.color = rgb("#e8833a");
  shapes.turned([x, y], Array.from({ length: 11 }, (_, i): Flat => {
    const angle = (i / 10 - 0.5) * Math.PI;
    return [Math.max(0.01, Math.cos(angle) * R), low + R + Math.sin(angle) * R];
  }), 20);
  shapes.color = rgb("#4a3630");
  shapes.newPart();
  const seams: ((angle: number) => Vec)[] = [
    (a) => [Math.cos(a), Math.sin(a), 0],
    (a) => [Math.cos(a) * 0.88, Math.cos(a) * -0.47, Math.sin(a)],
    (a) => [Math.cos(a) * 0.47, Math.cos(a) * 0.88, Math.sin(a)],
  ];
  for (const seam of seams) {
    for (let i = 0; i < 24; i++) {
      const [a, b] = [i, i + 1].map((k) => seam((k / 24) * Math.PI * 2).map((v, axis) => [x, y, low + R][axis] + v * (R + 0.1)) as Vec);
      shapes.beam(a, b, 0.6);
    }
  }
}

// The fountain on the plaza. It really does shoot fire.
function addFountain(shapes: Shapes, at: Flat) {
  shapes.color = rgb("#d8d2c6");
  shapes.turned(at, [[10, 0], [10, 0.8], [0.01, 0.9]], 24);
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const [x, y] = [at[0] + Math.cos(angle) * 7, at[1] + Math.sin(angle) * 7];
    shapes.color = rgb("#8ccbe6");
    shapes.turned([x, y], [[0.3, 0.8], [0.5, 5 + (i % 3)], [0.9, 6 + (i % 3)], [0.01, 7 + (i % 3)]], 6);
  }
  for (const way of [-1, 1]) {
    const [x, y] = [at[0] + way * 2.6, at[1] - way * 1.4];
    shapes.color = rgb("#77818a");
    shapes.turned([x, y], [[0.9, 0.8], [0.9, 9]], 8);
    shapes.color = rgb("#f08a3a");
    shapes.turned([x, y], [[0.9, 9], [1.9, 11], [1.2, 13.4], [0.01, 16]], 8);
    shapes.color = rgb("#ffd75e");
    shapes.turned([x + 0.9, y + 1.6], [[0.4, 9.2], [0.9, 10.6], [0.01, 13]], 8);
  }
}

// A glass box with a concrete bowl inside, which you can see right through the walls.
function addColiseum(shapes: Shapes) {
  const TOP = 27;
  box.forEach((corner, i) => {
    const wall = new Axis(corner, box[(i + 1) % 4]);
    const { length } = wall;
    shapes.color = rgb("#9cc3cf");
    pane(shapes, wall, length / 2, length, 0, 0, TOP);
    shapes.color = rgb("#e6dcc6");
    const curve = Array.from({ length: 13 }, (_, k): Flat => {
      const angle = (k / 12) * Math.PI;
      return [length / 2 + Math.cos(angle) * length * 0.43, TOP - 2 - Math.sin(angle) ** 0.7 * (TOP - 8)];
    });
    shapes.polygon(curve.map(([t, z]) => wall.at(t, -0.3, z)), true);
    shapes.color = rgb("#54636e");
    shapes.newPart();
    const COLUMNS = 14;
    for (let k = 0; k <= COLUMNS; k++) shapes.beam(wall.at((k / COLUMNS) * length, -0.6, 0), wall.at((k / COLUMNS) * length, -0.6, TOP), k % 7 ? 0.45 : 1);
    for (const z of [6, 13, 20]) shapes.beam(wall.at(0, -0.6, z), wall.at(length, -0.6, z), 0.4);
  });
  shapes.color = rgb("#ffffff");
  const middle: Flat = [140, -1328];
  shapes.prism(box.map(([x, y]): Flat => [middle[0] + (x - middle[0]) * 1.03, middle[1] + (y - middle[1]) * 1.03]), TOP, TOP + 3.4);
  shapes.color = rgb("#dde2e5");
  const across = new Axis(box[0], box[1]);
  for (const [t, side] of [[30, 30], [78, 30], [30, 80], [78, 80]]) shapes.prism(outline(across, t - 4, t + 4, side - 3, side + 3), TOP + 3.4, TOP + 6);
}

function addSilos(shapes: Shapes) {
  const { length } = silos;
  const TOP = 36;
  const R = 5.6;
  const count = 9;
  const concrete = rgb("#e4d8be");
  const shade = rgb("#cfc3ab");
  const steel = rgb("#9aa7af");
  shapes.color = concrete;
  for (let i = 0; i < count; i++) {
    for (const side of [-R, R]) shapes.turned(flat(silos, 16 + R + i * ((length - 16 - 2 * R) / (count - 1)), side), [[R, 0], [R, TOP]], 18);
  }
  shapes.color = rgb("#f3ecdc");
  shapes.prism(outline(silos, 14, length + 1, -2 * R - 0.6, 2 * R + 0.6), TOP, TOP + 1.6);
  shapes.color = concrete;
  shapes.prism(outline(silos, 14, length - 4, -4, 4), TOP + 1.6, TOP + 8);
  shapes.color = rgb("#66727b");
  for (let t = 20; t < length - 6; t += 7) {
    pane(shapes, silos, t, 2.6, -4.1, TOP + 3.4, TOP + 6);
    shapes.polygon([silos.at(t + 1.3, 4.1, TOP + 6), silos.at(t - 1.3, 4.1, TOP + 6), silos.at(t - 1.3, 4.1, TOP + 3.4), silos.at(t + 1.3, 4.1, TOP + 3.4)], true);
  }
  // The tall house at the end, where the grain goes up.
  shapes.color = shade;
  shapes.prism(outline(silos, -4, 15, -9, 9), 0, 60);
  shapes.color = concrete;
  shapes.prism(outline(silos, -5, 16, -10, 10), 60, 63);
  shapes.prism(outline(silos, 1, 10, -5, 5), 63, 70);

  // The loading dock out in the river, and the chutes that lean over to it.
  const out = 34;
  shapes.color = rgb("#b9ab95");
  shapes.prism(outline(silos, -8, 88, out - 5, out + 5), 0.2, 3);
  for (const t of [2, 40, 78]) {
    shapes.color = steel;
    shapes.newPart();
    for (const [dt, ds] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) shapes.beam(silos.at(t + dt, out + ds, 3), silos.at(t + dt, out + ds, 24), 0.9);
    for (const z of [10, 17]) {
      shapes.beam(silos.at(t - 3, out - 3, z), silos.at(t + 3, out + 3, z - 6), 0.5);
      shapes.beam(silos.at(t + 3, out - 3, z), silos.at(t + 3, out + 3, z), 0.5);
      shapes.beam(silos.at(t - 3, out + 3, z), silos.at(t + 3, out + 3, z), 0.5);
    }
    shapes.color = rgb("#dfe4e6");
    shapes.prism(outline(silos, t - 4.5, t + 4.5, out - 4.5, out + 4.5), 24, 30);
    shapes.color = steel;
    shapes.newPart();
    shapes.beam(silos.at(t, out + 4, 26), silos.at(t, out + 15, 12), 1.6);
  }
  shapes.color = steel;
  shapes.newPart();
  shapes.beam(silos.at(5, 9, 52), silos.at(2, out - 4, 28), 3);
  shapes.newPart();
  shapes.beam(silos.at(78, 11, TOP + 3), silos.at(78, out - 4, 27), 3);
  shapes.newPart();
  shapes.beam(silos.at(2, out, 28), silos.at(78, out, 28), 2);
}

export function addRoseQuarter(shapes: Shapes) {
  addArena(shapes);
  addFountain(shapes, [274, -1192]);
  addColiseum(shapes);
  addSilos(shapes);
}
