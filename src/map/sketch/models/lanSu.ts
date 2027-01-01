// Lan Su Chinese Garden in Old Town: white walls around one city block, a lake in the
// middle, and dark tiled roofs whose corners kick up. Laid out from aerial photos and the
// map data, and measured in the map's own meters. The corners curl more than in life.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { addShrub } from "./kgw";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline } from "./Shapes";

const TILE = rgb("#969ba3");
const RIDGE = rgb("#f4f2e8");
const PLASTER = rgb("#fffdf4");
const WOOD = rgb("#a05a48");
const LATTICE = rgb("#6d4a48");
const STONE = rgb("#e9dfca");
const ROCK = rgb("#d3d2cb");
const WATER = rgb("#7fa79a");
const LILY = rgb("#a9c957");

const box = (x0: number, y0: number, x1: number, y1: number): Flat[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Adds a face that looks this way, whichever way round its corners come. */
export function facing(shapes: Shapes, [dx, dy, dz]: Vec, points: Vec[], ownFace = false) {
  const [a, b, c] = points;
  const [u, v] = [b, c].map((p) => p.map((value, i) => value - a[i]));
  const out = (u[1] * v[2] - u[2] * v[1]) * dx + (u[2] * v[0] - u[0] * v[2]) * dy + (u[0] * v[1] - u[1] * v[0]) * dz;
  shapes.polygon(out < 0 ? [...points].reverse() : points, ownFace);
}
const UP: Vec = [0, 0, 1];

/** Part of a roof between a straight edge and the eaves below it, which curl up at both ends. */
function addSlope(shapes: Shapes, [high0, high1]: [Vec, Vec], [low0, low1]: [Vec, Vec], curl: number) {
  const steps = 8;
  const mix = (a: Vec, b: Vec, t: number, lift = 0): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + lift];
  const lift = (t: number) => curl * Math.abs(2 * t - 1) ** 4;
  for (let i = 0; i < steps; i++) {
    const [t0, t1] = [i / steps, (i + 1) / steps];
    facing(shapes, UP, [mix(high0, high1, t0), mix(high0, high1, t1), mix(low0, low1, t1, lift(t1)), mix(low0, low1, t0, lift(t0))]);
  }
}

type Roof = { /** Half as long as the eaves, and half as deep. */ half: Flat; eave: number; top: number; curl?: number };

/** A tiled roof with a gable near each end and a skirt under it. The ridge runs along the axis, from its middle. */
function addRoof(shapes: Shapes, line: Axis, { half: [long, deep], eave, top, curl = 1.3 }: Roof) {
  const at = (t: number, side: number, z: number) => line.at(line.length / 2 + t, side, z);
  const gable = long - deep * 0.55;
  const waist = deep * 0.5;
  const mid = eave + (top - eave) * 0.4;
  for (const side of [-1, 1]) {
    shapes.color = TILE;
    shapes.newPart();
    facing(shapes, UP, [at(-gable, 0, top), at(gable, 0, top), at(gable, side * waist, mid), at(-gable, side * waist, mid)]);
    addSlope(shapes, [at(-gable, side * waist, mid), at(gable, side * waist, mid)], [at(-long, side * deep, eave), at(long, side * deep, eave)], curl);
    shapes.newPart();
    addSlope(shapes, [at(side * gable, -waist, mid), at(side * gable, waist, mid)], [at(side * long, -deep, eave), at(side * long, deep, eave)], curl);
    shapes.color = PLASTER;
    const [end, middle] = [at(side * gable, 0, 0), at(0, 0, 0)];
    facing(shapes, [end[0] - middle[0], end[1] - middle[1], 0], [at(side * (gable - 0.1), 0, top), at(side * (gable - 0.1), -waist, mid), at(side * (gable - 0.1), waist, mid)], true);
  }
  shapes.color = RIDGE;
  shapes.newPart();
  const over = top + 0.25;
  shapes.beam(at(-gable, 0, over), at(gable, 0, over), 0.55);
  for (const end of [-1, 1]) {
    shapes.beam(at(end * (gable - 1.2), 0, over), at(end * (gable + 0.5), 0, over + 0.8), 0.5);
    for (const side of [-1, 1]) {
      shapes.beam(at(end * gable, 0, over), at(end * gable, side * waist, mid + 0.15), 0.4);
      shapes.beam(at(end * gable, side * waist, mid + 0.15), at(end * (long - 0.9), side * (deep - 0.9), eave + curl * 0.55), 0.4);
      shapes.beam(at(end * (long - 0.9), side * (deep - 0.9), eave + curl * 0.55), at(end * (long + 0.4), side * (deep + 0.4), eave + curl * 1.5), 0.36);
    }
  }
}

/** A little pavilion with a pointed roof, open on all sides. */
function addTent(shapes: Shapes, [x, y]: Flat, { sides, radius, turn, eave, top, curl = 1.3 }: { sides: number; radius: number; turn: number; eave: number; top: number; curl?: number }) {
  const ring = (r: number, z: number) =>
    Array.from({ length: sides }, (_, i): Vec => {
      const angle = turn + (i / sides) * Math.PI * 2;
      return [x + Math.cos(angle) * r, y + Math.sin(angle) * r, z];
    });
  shapes.color = STONE;
  shapes.prism(ring(radius * 0.9, 0).map(([px, py]): Flat => [px, py]), 0, 0.5);
  shapes.color = WOOD;
  for (const [px, py] of ring(radius * 0.68, 0)) shapes.prism(box(px - 0.18, py - 0.18, px + 0.18, py + 0.18), 0.5, eave + 0.5);
  const [low, mid] = [ring(radius, eave), ring(radius * 0.42, eave + (top - eave) * 0.42)];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    shapes.color = TILE;
    shapes.newPart();
    facing(shapes, UP, [[x, y, top], mid[i], mid[j]]);
    addSlope(shapes, [mid[i], mid[j]], [low[i], low[j]], curl);
  }
  shapes.color = RIDGE;
  shapes.newPart();
  const tips = ring(radius + 0.5, eave + curl * 1.5);
  const bends = ring(radius * 0.78, eave + curl * 0.65);
  for (let i = 0; i < sides; i++) {
    shapes.beam([x, y, top], [mid[i][0], mid[i][1], mid[i][2] + 0.15], 0.34);
    shapes.beam([mid[i][0], mid[i][1], mid[i][2] + 0.15], bends[i], 0.34);
    shapes.beam(bends[i], tips[i], 0.3);
  }
  shapes.turned([x, y], [[0.3, top - 0.2], [0.5, top + 0.4], [0.16, top + 0.9], [0.01, top + 1.5]], 7);
}

/** A hall: white ends, and dark wooden doors with lattice down both long sides. */
function addHall(shapes: Shapes, line: Axis, half: Flat, eave: number, top: number) {
  const middle = line.length / 2;
  const [long, deep] = [half[0] - 1.3, half[1] - 1.2];
  shapes.color = PLASTER;
  shapes.prism(outline(line, middle - long, middle + long, -deep, deep), 0, eave + 0.7);
  shapes.color = WOOD;
  shapes.windows = "lattice";
  shapes.prism(outline(line, middle - long + 0.7, middle + long - 0.7, -deep - 0.12, deep + 0.12), 0, eave + 0.5);
  shapes.windows = undefined;
  addRoof(shapes, line, { half, eave, top });
}

/** The two-story teahouse at the north end. Its name is the Tower of Cosmic Reflections. */
function addTower(shapes: Shapes) {
  const line = new Axis([-144, -633.7], [-126, -634.1]);
  addHall(shapes, line, [8.9, 4.6], 3.9, 7.6);
  const upstairs = new Axis([-140, -633.8], [-130, -634]);
  shapes.color = WOOD;
  shapes.windows = "lattice";
  shapes.prism(outline(upstairs, 0.9, 9.1, -3, 3), 5, 9.3);
  shapes.windows = undefined;
  addRoof(shapes, upstairs, { half: [6.2, 4.5], eave: 8.7, top: 13, curl: 1.7 });
}

/** A roofed walkway on posts. */
function addWalkway(shapes: Shapes, path: Flat[]) {
  for (let i = 1; i < path.length; i++) {
    const line = new Axis(path[i - 1], path[i]);
    shapes.color = WOOD;
    for (let t = 0.3; t < line.length; t += 3) {
      for (const side of [-0.9, 0.9]) shapes.prism(outline(line, t, t + 0.25, side - 0.12, side + 0.12), 0, 2.9);
    }
    shapes.color = TILE;
    for (const side of [-1, 1]) facing(shapes, UP, [line.at(-0.3, 0, 3.9), line.at(line.length + 0.3, 0, 3.9), line.at(line.length + 0.3, side * 1.5, 2.9), line.at(-0.3, side * 1.5, 2.9)], true);
    shapes.color = RIDGE;
    shapes.newPart();
    shapes.beam(line.at(-0.3, 0, 4), line.at(line.length + 0.3, 0, 4), 0.34);
  }
}

/** The white garden wall with its cap of tiles. `windows` are the carved openings, on the side we see. */
function addGardenWall(shapes: Shapes, from: Flat, to: Flat, windows = true) {
  const line = new Axis(from, to);
  const end = line.length;
  shapes.color = PLASTER;
  shapes.prism(outline(line, 0, end, -0.25, 0.25), 0, 3.3);
  shapes.color = TILE;
  for (const side of [-1, 1]) facing(shapes, UP, [line.at(-0.3, 0, 4), line.at(end + 0.3, 0, 4), line.at(end + 0.3, side * 0.62, 3.3), line.at(-0.3, side * 0.62, 3.3)], true);
  if (!windows) return;
  const count = Math.floor(end / 4.2);
  shapes.color = LATTICE;
  for (let i = 0; i < count; i++) {
    const t = ((i + 0.5) / count) * end;
    // Square, round, square, round.
    const corners = i % 2 ? 8 : 4;
    for (const side of [-1, 1]) {
      const pane = Array.from({ length: corners }, (_, k): Vec => {
        const angle = ((k + 0.5) / corners) * Math.PI * 2;
        const r = i % 2 ? 0.78 : 0.95;
        return line.at(t + Math.cos(angle) * r, side * 0.29, 1.9 + Math.sin(angle) * r);
      });
      const [ax, ay] = line.at(0, 0, 0);
      const [bx, by] = line.at(0, side, 0);
      facing(shapes, [bx - ax, by - ay, 0], pane, true);
    }
  }
}

/** One of the tall, holey limestone rocks, hauled from Lake Tai. */
function addRock(shapes: Shapes, [x, y]: Flat, wide: number, high: number) {
  shapes.color = ROCK;
  const lumps: [number, number, number][] = [[1, 0, 0], [0.7, 0.3, 0.2], [1.05, 0.55, -0.15], [0.75, 0.8, 0.15], [0.25, 1, 0]];
  shapes.loft(
    lumps.map(([r, up, lean]) =>
      Array.from({ length: 6 }, (_, i): Vec => {
        const angle = (i / 6) * Math.PI * 2;
        const bump = r * wide * (i % 2 ? 0.75 : 1.1);
        return [x + lean * wide + Math.cos(angle) * bump, y + Math.sin(angle) * bump * 0.8, up * high];
      }),
    ),
  );
}

// The lake, from the map data, in pieces that are each simple enough to fill in.
const lake: Flat[][] = [
  [[-160.9, -608.8], [-160.9, -605.5], [-158.8, -603], [-139.5, -603], [-131.2, -603], [-131.6, -610.5], [-156.3, -610.5]],
  [[-156.3, -610.5], [-129.5, -610.5], [-129.5, -614.3], [-133.7, -616.8], [-133.7, -621], [-127.4, -623.5], [-127.8, -628.1], [-140.8, -626.8], [-151.7, -624.7], [-156.7, -623.1]],
  [[-139.5, -603], [-129.1, -603], [-129.9, -592.1], [-134.1, -591.3], [-137, -596.7]],
  [[-134.1, -591.3], [-129.9, -592.1], [-124.9, -587.9], [-124.5, -577.9], [-129.1, -577.9], [-130.6, -579.2], [-131.2, -584.2], [-133.5, -584.4]],
  [[-157, -622.9], [-154.2, -625.6], [-156, -628.3], [-151, -629.1], [-150.6, -623.6]],
];

function addGrounds(shapes: Shapes) {
  shapes.color = WATER;
  shapes.newPart();
  for (const piece of lake) facing(shapes, UP, piece.map(([x, y]): Vec => [x, y, 0.07]));
  shapes.color = LILY;
  for (const [x, y, r] of [[-151, -605, 1], [-148.2, -604.6, 0.8], [-145.5, -605.2, 1.1], [-142.6, -604.8, 0.9], [-135.6, -613, 1.1], [-134.6, -610.6, 0.9], [-136, -615.3, 0.8]]) {
    shapes.polygon(Array.from({ length: 7 }, (_, i): Vec => [x + Math.cos((i / 7) * 6.283) * r, y + Math.sin((i / 7) * 6.283) * r, 0.14]), true);
  }
  // Pale stone: the terrace by the lake, the courtyard behind the hall, and the square outside the gate.
  shapes.color = STONE;
  shapes.prism(box(-153.3, -603.3, -138.6, -597), 0, 0.45);
  for (const [x0, y0, x1, y1] of [[-152.4, -590, -142.2, -578], [-168, -585.5, -153.6, -572.5], [-122.4, -597.6, -117.4, -595]]) {
    shapes.polygon([[x0, y0, 0.06], [x1, y0, 0.06], [x1, y1, 0.06], [x0, y1, 0.06]], true);
  }
  for (const [x, y, wide, high] of [[-154.5, -629.5, 1.6, 4.2], [-151.6, -630.4, 1.9, 6], [-148.4, -629.6, 1.5, 4.6], [-149.6, -621.4, 1.5, 3], [-146.6, -622.6, 1.2, 2.2], [-145.5, -631, 1.1, 3.4], [-138, -589, 0.8, 2.6]]) {
    addRock(shapes, [x, y], wide, high);
  }
  const green = ["#9cba62", "#86ab5c", "#b9c65c"].map(rgb);
  const red = rgb("#d4704f");
  for (const [x, y, r, kind] of [[-165, -606, 1.9, 0], [-165, -613, 1.6, 2], [-164.6, -627, 2, 1], [-156, -598, 1.3, 2], [-157, -593, 1.9, 0], [-130.4, -621, 1.8, 3], [-123, -613, 2, 0], [-120, -609, 1.7, 2], [-113, -612, 1.9, 1], [-136, -586.4, 1.6, 2], [-138.6, -597, 1.5, 3], [-127.4, -593.6, 1.3, 0], [-146, -575.5, 1.2, 1], [-140.5, -577.4, 1.5, 0], [-112, -587, 1.3, 2], [-112, -580, 1.1, 0], [-120, -632, 1.7, 3], [-113, -631, 1.5, 1]]) {
    addShrub(shapes, [x, y], green[kind] ?? red, r);
  }
}

function addLanSu(shapes: Shapes) {
  shapes.ownInk = true;
  addGrounds(shapes);
  // All the way around, starting from the gate.
  const walls: Flat[][] = [
    [[-168, -594], [-168, -637]], [[-168, -637], [-143, -637.6]], [[-126, -637.9], [-108, -638.2]], [[-108, -638.2], [-107, -573]],
    [[-107, -573], [-138, -573]], [[-138, -573], [-153, -577.5]], [[-153, -577.5], [-153, -586.5]], [[-153, -586.5], [-159.6, -586.5]],
  ];
  for (const [from, to] of walls) addGardenWall(shapes, from, to);
  for (const [from, to] of [[[-152.4, -589], [-152.4, -579]], [[-141.6, -589], [-141.6, -582]]] as [Flat, Flat][]) addGardenWall(shapes, from, to, false);

  addTower(shapes);
  // The big hall by the lake, the scholar's study, the small one south of it, and the one by Everett.
  addHall(shapes, new Axis([-154, -594.2], [-141, -594.5]), [7.2, 5], 4.2, 8.6);
  addHall(shapes, new Axis([-122.8, -622.7], [-109.4, -623]), [7, 4.9], 3.9, 7.8);
  addHall(shapes, new Axis([-117.2, -600.2], [-108.9, -600.4]), [4.6, 3.9], 3.5, 6.6);
  addHall(shapes, new Axis([-119.9, -590], [-119.6, -576.6]), [7.2, 5.2], 3.9, 7.8);
  // The gate, and the boat that's tied up for good.
  addHall(shapes, new Axis([-163.9, -595], [-163.7, -586]), [4.8, 3.6], 3.7, 6.8);
  shapes.color = STONE;
  shapes.prism(box(-161.9, -623.2, -156, -608.8), 0, 0.6);
  addTent(shapes, [-159, -619.8], { sides: 4, radius: 4, turn: Math.PI / 4, eave: 4.1, top: 7.4 });
  addHall(shapes, new Axis([-158.9, -616.4], [-158.8, -610.4]), [3.2, 2.9], 2.7, 4.7);

  // In the lake, beside it, and over the fish.
  addTent(shapes, [-139.6, -619.3], { sides: 6, radius: 3.7, turn: 0.2, eave: 3.1, top: 7.4, curl: 1.5 });
  addTent(shapes, [-128.1, -606.4], { sides: 4, radius: 5.2, turn: Math.PI / 4, eave: 3.3, top: 7, curl: 1.5 });
  addTent(shapes, [-133, -581.7], { sides: 4, radius: 3.7, turn: Math.PI / 4, eave: 3, top: 6.2 });
  addWalkway(shapes, [[-141, -591.6], [-137.5, -591.7], [-129.5, -597], [-125.7, -597.7], [-125.3, -593], [-122.4, -593], [-122.3, -590.6]]);
  addWalkway(shapes, [[-126.5, -633], [-124.2, -630.6], [-124.2, -618]]);
  // Zigzag bridges, out to the moon and back.
  shapes.color = STONE;
  for (const [from, to] of [[[-146.2, -620.6], [-142, -619.4]], [[-137.4, -618.6], [-135.4, -619.2]], [[-135.4, -619.2], [-132.8, -617]]] as [Flat, Flat][]) {
    const line = new Axis(from, to);
    shapes.prism(outline(line, -0.4, line.length + 0.4, -0.7, 0.7), 0.1, 0.6);
  }
  shapes.ownInk = false;
}

export const lanSu: Landmark = {
  add: addLanSu,
  replaces: [
    [-164, -590], [-159, -617], [-147.5, -594.5], [-139.6, -619.3], [-135, -634], [-142, -634.6], [-128, -606.4], [-119.7, -583.3], [-133, -581.7], [-116, -622.8], [-113, -600.2],
  ].map(([x, y]) => ({ at: [x, y] as Flat, reach: 4 })),
  clearings: [
    { from: [-155, -618], to: [-120, -618], reach: 24 },
    { from: [-155, -590], to: [-120, -590], reach: 24 },
    // The street trees along Everett, which would hide the walls and the hall.
    { from: [-155, -566], to: [-112, -567], reach: 9 },
    { from: [-101, -600], to: [-101, -570], reach: 8 },
  ],
};
