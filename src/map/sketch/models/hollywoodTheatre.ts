// The Hollywood Theatre on Sandy Boulevard. In life its tiled tower, its marquee and its
// tall sign all look northwest, away from us. Here the tower has the same face on its
// back, and both signs are turned around. The faces of the signs, which light up at
// night, are in src/traffic/hollywoodSign.ts. The boards behind them are here.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Face, Landmark } from "./landmark";
import { type Box, block } from "./newmark";
import { arch } from "./schnitz";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const STUCCO = rgb("#efe0c8");
const ROOF = rgb("#d3d5d2");
const CLAY = rgb("#c4765c");
const TILE = rgb("#f4ecdb");
const SHADE = rgb("#d9cdb6");
const GREEN = rgb("#7fab8d");
const BLUE = rgb("#6d8fd0");
const ROSE = rgb("#d99a8c");
const DARK = rgb("#4a5060");
const STEEL = rgb("#59565f");
const MAROON = rgb("#7d2230");
const NAVY = rgb("#34486e");

/** The back of the tower, left to right as we see it. Above 0 is toward us. */
const tower = new Axis([3922.3, -1708.2], [3931.7, -1714.8]);
const MIDDLE = tower.length / 2;

/** In meters. The tall sign is about half again its real size, and stands farther down the sidewalk. */
export const SIGN = {
  blade: { low: 8.5, top: 24 },
  board: { low: 5, top: 9.9 },
};
const bladeAt: Flat = [3933.6, -1721.2];
/** Square to our usual view. */
const ACROSS: Flat = [0.883, -0.469];
const along = (meters: number): Flat => [bladeAt[0] + ACROSS[0] * meters, bladeAt[1] + ACROSS[1] * meters];
const BOARD_Y = -1709.6;
export const FACES = {
  blade: { from: along(-2.3), to: along(2.3) },
  board: { from: [3914, BOARD_Y], to: [3922.8, BOARD_Y] },
} satisfies Record<string, Face>;
/** On the sidewalk, under the marquee. */
export const UNDER: Flat = [3919, -1710];

const box = (x0: number, y0: number, x1: number, y1: number): Flat[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** A plain building with a flat roof behind a low wall. */
function hall(shapes: Shapes, walls: Flat[], roof: Flat[], top: number) {
  shapes.color = STUCCO;
  shapes.prism(walls, 0, top);
  shapes.color = ROOF;
  shapes.prism(roof, top, top + 0.1);
}

function addHalls(shapes: Shapes) {
  // The shops along Sandy, which come to a point.
  hall(shapes, [[3927, -1715], [3955.4, -1731], [3955.4, -1709], [3927, -1709]], [[3934, -1717], [3953.6, -1727.8], [3953.6, -1714], [3934, -1714]], 7.6);
  hall(shapes, box(3945, -1710, 3955.4, -1682), box(3946, -1709, 3954.8, -1683), 5.6);
  hall(shapes, box(3948.4, -1682, 3955.4, -1669.6), box(3949, -1681, 3954.8, -1670.2), 5.6);
  hall(shapes, box(3942.9, -1680.5, 3948.4, -1669.6), box(3943.4, -1680, 3947.9, -1670.1), 8);

  // The auditorium, with clay tiles curving around the back of it.
  const top = 10.4;
  const inner: Flat[] = [[3927.5, -1710], [3936, -1711], [3947.5, -1709], [3951, -1705.5]];
  const outer: Flat[] = [[3927.5, -1715.5], [3936, -1717.3], [3948, -1715.4], [3955.4, -1711]];
  hall(shapes, [[3926.7, -1705.5], ...inner, [3946.4, -1683], [3942.5, -1678.2], [3931, -1678.2], [3926.7, -1683.5]], [[3927.3, -1705.4], [3928, -1709.3], [3936, -1710.3], [3947.2, -1708.4], [3950.2, -1705.3], [3945.8, -1683.2], [3942.2, -1678.8], [3931.3, -1678.8], [3927.3, -1683.7]], top);
  shapes.color = CLAY;
  shapes.newPart();
  const up = ([x, y]: Flat, z: number): Vec => [x, y, z];
  for (let i = 0; i < 3; i++) shapes.polygon([up(outer[i], 7.8), up(outer[i + 1], 7.8), up(inner[i + 1], top), up(inner[i], top)], true);
  shapes.polygon([up([3951, -1705.5], top), up([3955.4, -1711], 7.8), up([3955.4, -1699], 7), up([3949.7, -1699], top)], true);
  // Small tiled roofs over the ways out, down the east side.
  for (const [y0, y1] of [[-1695.5, -1690.5], [-1686.5, -1682]]) shapes.polygon([up([3947.9, y0], 7.6), up([3955.9, y0], 5.9), up([3955.9, y1], 5.9), up([3947.9, y1], 7.6)], true);
  for (const [x, y] of [[3933, -1704], [3939, -1704.5], [3931.5, -1692], [3941, -1691]]) block(shapes, rgb("#eceeee"), [x - 3926.7, x - 3925, y + 1683.5, y + 1685], top + 0.1, top + 1.3, new Axis([3926.7, -1683.5], [3950, -1683.5]));

  // The stage, with three blank panels and a pointless little balcony.
  const south = new Axis([3926.7, -1669.6], [3942.9, -1669.6]);
  hall(shapes, box(3926.7, -1678.2, 3942.9, -1669.6), box(3927.3, -1677.6, 3942.3, -1670.2), 11.6);
  shapes.color = SHADE;
  for (const t of [3, 8.1, 13.2]) pane(shapes, south, t, 3.9, 0.12, 3.4, 9.8);
  shapes.color = DARK;
  pane(shapes, south, 8.1, 1.5, 0.24, 5, 7.6);
  block(shapes, DARK, [7, 9.2, 0, 0.8], 4.7, 5.6, south);
  pane(shapes, south, 14.6, 1.4, 0.24, 0, 2.3);

  const east = new Axis([3955.4, -1669.6], [3955.4, -1731]);
  for (const t of [3, 6, 9, 17, 21, 25, 29, 33]) arch(shapes, east, t, 1.1, 0.12, 2.2, 4.4);
  for (let t = 42; t < 60; t += 4) {
    pane(shapes, east, t, 2.6, 0.12, 4.4, 6.5);
    pane(shapes, east, t, 3, 0.12, 0.6, 3);
  }
  shapes.color = CLAY;
  shapes.prism([[3953.8, -1731.3], [3956, -1731.9], [3956, -1711], [3953.8, -1711]], 7.6, 8.1);
}

/** A flat shape standing on edge: how far along the tower and how far up, clockwise as we see it. */
function slab(shapes: Shapes, edge: Flat[], back: number, front: number) {
  shapes.newPart();
  edge.forEach(([t, z], i) => {
    const [t1, z1] = edge[(i + 1) % edge.length];
    shapes.polygon([tower.at(t, back, z), tower.at(t1, back, z1), tower.at(t1, front, z1), tower.at(t, front, z)]);
  });
  shapes.polygon(edge.map(([t, z]) => tower.at(t, back, z)).reverse(), true);
  shapes.polygon(edge.map(([t, z]) => tower.at(t, front, z)), true);
}

/** Both halves of a shape, from a list of how far out from the middle each corner of the right half is. */
const even = (half: Flat[]): Flat[] => [...[...half].reverse().map(([t, z]): Flat => [MIDDLE - t, z]), ...half.map(([t, z]): Flat => [MIDDLE + t, z])];

const spot = (t: number, side: number) => tower.at(MIDDLE + t, side, 0).slice(0, 2) as Flat;

function urn(shapes: Shapes, t: number, side: number, low: number, size: number, color = TILE) {
  shapes.color = color;
  shapes.turned(spot(t, side), ([[0.3, 0], [0.55, 0.15], [0.25, 0.4], [0.62, 0.95], [0.5, 1.35], [0.15, 1.5], [0.22, 1.75], [0.01, 2.2]] as Flat[]).map(([r, z]) => [r * size, low + z * size]), 8);
}

function addTower(shapes: Shapes) {
  const wide = (half: number, back: number, front: number): Box => [MIDDLE - half, MIDDLE + half, back, front];
  const [BACK, FLAT] = [-4, 0];
  block(shapes, TILE, wide(5.8, BACK, FLAT), 0, 12, tower);
  block(shapes, GREEN, wide(6.1, BACK - 0.3, 0.3), 12, 12.5, tower);
  block(shapes, TILE, wide(5.4, BACK, FLAT), 12.5, 18, tower);
  block(shapes, TILE, wide(6.1, BACK - 0.4, 0.7), 18, 18.6, tower);
  block(shapes, GREEN, wide(5.8, BACK - 0.2, 0.45), 18.6, 19, tower);

  // A frieze of little arches, right above the auditorium's roof.
  for (let i = 0; i < 7; i++) {
    shapes.color = i % 2 ? BLUE : ROSE;
    arch(shapes, tower, MIDDLE + (i - 3) * 1.5, 1, 0.12, 10.5, 11.8);
  }
  // Three niches of blue tile, and the striped columns between them.
  for (const t of [-3.3, 0, 3.3]) {
    shapes.color = GREEN;
    arch(shapes, tower, MIDDLE + t, 2.5, 0.12, 12.6, 17.8);
    shapes.color = DARK;
    arch(shapes, tower, MIDDLE + t, 2, 0.24, 12.6, 17.5);
    shapes.color = BLUE;
    pane(shapes, tower, MIDDLE + t, 2, 0.34, 12.6, 15.8);
    shapes.color = TILE;
    pane(shapes, tower, MIDDLE + t, 0.22, 0.44, 12.6, 15.8);
  }
  for (const t of [-4.95, -1.65, 1.65, 4.95]) {
    const [x, y] = spot(t, 0.55);
    shapes.color = TILE;
    shapes.turned([x, y], [[0.75, 12.5], [0.75, 13], [0.46, 13.2], [0.46, 17.2], [0.8, 17.6], [0.8, 18]], 10);
    shapes.color = GREEN;
    shapes.ownInk = true;
    shapes.newPart();
    // Only the stripes on our side of each column.
    for (let z = 13.2; z < 16.7; z += 0.95) {
      const at = (turn: number, up: number): Vec => tower.at(MIDDLE + t + Math.cos(turn) * 0.52, 0.55 + Math.sin(turn) * 0.52, up);
      for (let k = 0; k < 3; k++) shapes.beam(at((k / 3) * Math.PI, z + k * 0.25), at(((k + 1) / 3) * Math.PI, z + (k + 1) * 0.25), 0.3);
    }
    shapes.ownInk = false;
  }

  // The top, which swoops up to an open arch.
  shapes.color = TILE;
  const low = 19;
  slab(shapes, even([[1.9, 23.2], [2.6, 22], [3.4, 21.5], [4.2, 21.5], [4.9, 20.6], [5.5, 20.4], [5.5, low]]), -2.6, -0.2);
  shapes.color = GREEN;
  slab(shapes, even([[1.6, 20.9], [3.6, 20.2], [5, 19.8], [5, 19.4]]), -0.2, 0);
  shapes.color = BLUE;
  for (const t of [-3.3, 3.3]) arch(shapes, tower, MIDDLE + t, 0.9, 0.12, 19.6, 21);
  shapes.color = ROSE;
  arch(shapes, tower, MIDDLE, 1.7, 0.12, 19.3, 21.6);
  for (const way of [-1, 1]) {
    block(shapes, TILE, [MIDDLE + way * 1.75 - 0.55, MIDDLE + way * 1.75 + 0.55, -2.4, -0.1], 22, 26.4, tower);
    block(shapes, GREEN, [MIDDLE + way * 1.75 - 0.22, MIDDLE + way * 1.75 + 0.22, -0.1, 0.1], 23.3, 26, tower);
    for (const [t, z, size] of [[5.1, 20.4, 0.95], [3.8, 21.5, 0.75], [1.75, 27.2, 1.05]]) urn(shapes, way * t, -1.2, z, size);
  }
  // The head of the arch, in straight pieces around the hole.
  shapes.color = TILE;
  const curve = Array.from({ length: 7 }, (_, i): Flat => [-Math.cos((i / 6) * Math.PI) * 1.2, 25.2 + Math.sin((i / 6) * Math.PI) * 1.2]);
  curve.slice(1).forEach(([t, z], i) => slab(shapes, [[MIDDLE + curve[i][0], 26.5], [MIDDLE + t, 26.5], [MIDDLE + t, z], [MIDDLE + curve[i][0], curve[i][1]]], -2.4, -0.1));
  block(shapes, GREEN, wide(2.6, -2.7, 0.2), 26.4, 26.8, tower);
  block(shapes, TILE, wide(2.35, -2.5, 0), 26.8, 27.2, tower);
  urn(shapes, 0, -1.2, 27.2, 1.35, GREEN);
  // A small iron railing in the arch.
  shapes.color = DARK;
  shapes.newPart();
  shapes.beam(tower.at(MIDDLE - 1.2, 0, 24), tower.at(MIDDLE + 1.2, 0, 24), 0.16);
  for (const t of [-0.8, 0, 0.8]) shapes.beam(tower.at(MIDDLE + t, 0, 23), tower.at(MIDDLE + t, 0, 24), 0.12);
}

function addSigns(shapes: Shapes) {
  // The marquee, over the sidewalk.
  const { board, blade } = SIGN;
  shapes.color = NAVY;
  shapes.prism([[3914, BOARD_Y - 0.1], [3915.5, -1715], [3922, -1719.5], [3927.5, -1716], [3922.8, BOARD_Y - 0.1]], board.low + 0.1, board.top - 1);

  shapes.color = MAROON;
  const behind = new Axis(along(-1.5), along(1.5));
  shapes.prism(outline(behind, 0, behind.length, -0.9, -0.15), blade.low + 1, blade.top - 1.9);
  // The ladders on both sides of it, and the rods that hold it to the building.
  shapes.color = STEEL;
  shapes.newPart();
  for (const t of [-2.3, behind.length + 2.3]) {
    shapes.beam(behind.at(t, -0.8, blade.low + 1.5), behind.at(t, -0.8, blade.top - 1.5), 0.2);
    for (let z = blade.low + 2; z < blade.top - 1; z += 2.4) shapes.beam(behind.at(t, -0.8, z), behind.at(t < 0 ? 0 : behind.length, -0.8, z), 0.14);
  }
  for (const z of [11, 17.5]) shapes.beam(behind.at(-2.3, -0.8, z), tower.at(tower.length - 0.5, -2, z), 0.25);
  shapes.beam(behind.at(1.3, -0.8, blade.low + 1), behind.at(1.3, 2, 7.6), 0.35);
}

export const hollywoodTheatre: Landmark = {
  add: (shapes) => {
    addHalls(shapes);
    addTower(shapes);
    addSigns(shapes);
  },
  replaces: [{ at: [3940, -1700.3], reach: 8 }],
  clearings: [{ from: [3915, -1708], to: [3940, -1727], reach: 9 }],
};
