// The sunken rose garden at Peninsula Park, with its fountain and bandstand. The moving
// water is in src/traffic/fountain.ts.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { ROSES, addBush } from "./gardens";
import type { Landmark } from "./landmark";
import type { Shapes, Vec } from "./Shapes";

/** The garden is the same on all four sides of its fountain, so everything is measured from there. */
const [X, Y] = [-188, -5219.5];
/** How far down it is. Like the harbor wall, it goes below zero, since the map's ground is flat. */
const FLOOR = -2;
const BANDSTAND: Flat = [-187.8, -5280.3];

/** The middle of the fountain, where the water comes up. */
export const roseFountain = { at: [X, Y] as Flat, up: FLOOR + 1, radius: 9 };

const LAWN = rgb("#a9c957");
const BANK = rgb("#8db352");
const BED = rgb("#6f9650");
const BRICK = rgb("#d9917f");
const PALE = rgb("#f0d9c9");
const STONE = rgb("#efe6d4");
const TOPIARY = rgb("#b9dc4b");

// Half the width of the paths, and the ring around the fountain.
const PATH = 3.2;
const RING: Flat = [19.5, 16];

const QUARTERS: Flat[] = [[1, 1], [-1, 1], [-1, -1], [1, -1]];

/** Mirrors a shape from the southeast quarter into another one, still clockwise and from the same first corner. */
function mirrored(points: Flat[], [across, down]: Flat): Flat[] {
  const [first, ...rest] = points.map(([u, v]): Flat => [X + u * across, Y + v * down]);
  return across * down > 0 ? [first, ...rest] : [first, ...rest.reverse()];
}

const oval = ([wide, deep]: Flat, count = 40): Flat[] =>
  Array.from({ length: count }, (_, i): Flat => {
    const turn = (i / count) * Math.PI * 2;
    return [X + Math.cos(turn) * wide, Y + Math.sin(turn) * deep];
  });

const box = (u0: number, v0: number, u1: number, v1: number): Flat[] => [[X + u0, Y + v0], [X + u1, Y + v0], [X + u1, Y + v1], [X + u0, Y + v1]];

function flat(shapes: Shapes, color: number[], points: Flat[], z: number) {
  shapes.color = color;
  shapes.polygon(points.map(([x, y]): Vec => [x, y, z]), true);
}

// The edge of the garden's floor in one quarter, and the edge of the lawn above it.
const foot: Flat[] = [[65, 0], [65, 27], [54, 38], [36, 38], [36, 31], [20, 31], [0, 31]];
const rim: Flat[] = [[73, 0], [73, 29], [57, 46], [28, 46], [20, 45], [20, 37.5], [0, 37.5]];

/** The sloped beds around the outside. */
function addBanks(shapes: Shapes, quarter: Flat) {
  const [low, high] = [foot, rim].map((edge) => edge.map(([u, v]): Flat => [X + u * quarter[0], Y + v * quarter[1]]));
  for (let i = 1; i < foot.length; i++) {
    shapes.color = BANK;
    const bank: Vec[] = [[...low[i - 1], FLOOR], [...high[i - 1], 0], [...high[i], 0], [...low[i], FLOOR]];
    shapes.polygon(quarter[0] * quarter[1] > 0 ? bank : bank.reverse(), true);
    if (i === 4 || i === 6) continue; // A short side, and the brick terraces.
    const length = Math.max(...[foot, rim].map((edge) => Math.hypot(edge[i][0] - edge[i - 1][0], edge[i][1] - edge[i - 1][1])));
    const count = Math.floor(length / 3.8);
    // Only one row fits beside the terraces.
    for (const [row, out] of (i === 5 ? [0.28] : [0.28, 0.74]).entries()) {
      for (let k = 0; k < count; k++) {
        const t = (k + 0.5) / count;
        const mix = (axis: 0 | 1) => {
          const inner = low[i - 1][axis] + (low[i][axis] - low[i - 1][axis]) * t;
          const outer = high[i - 1][axis] + (high[i][axis] - high[i - 1][axis]) * t;
          return inner + (outer - inner) * out;
        };
        const spot: Flat = [mix(0), mix(1)];
        if (Math.abs(spot[1] - Y) < PATH + 1.6) continue;
        addBush(shapes, spot, 1.3, ROSES[row ? 4 : 1], true, FLOOR * (1 - out));
      }
    }
  }
}

type Bed = { edge: Flat[]; /** One kind of rose for every row. */ rows: number[]; from: Flat; to: Flat };
const curve = Array.from({ length: 8 }, (_, i): Flat => {
  // Around the ring, from beside the path that goes south to the one that goes east.
  const [start, end] = [Math.acos((PATH + 0.5) / RING[0]), Math.asin((PATH + 0.5) / RING[1])];
  const turn = start + ((end - start) * i) / 7;
  return [Math.cos(turn) * (RING[0] + 0.6), Math.sin(turn) * (RING[1] + 0.6)];
});
const beds: Bed[] = [
  { edge: [[43.3, 18.8], [3.7, 18.8], ...curve, [43.3, 3.7]], rows: [3, 1, 0, 2], from: [3.7, 3.7], to: [43.3, 18.8] },
  { edge: [[43.3, 30.6], [3.7, 30.6], [3.7, 22.2], [43.3, 22.2]], rows: [4, 2], from: [3.7, 22.2], to: [43.3, 30.6] },
  { edge: [[43.3, 37.4], [35.6, 37.4], [35.6, 30.8], [43.3, 30.8]], rows: [2, 2], from: [35.6, 30.8], to: [43.3, 37.4] },
  { edge: [[64.4, 18.8], [46.7, 18.8], [46.7, 3.7], [64.4, 3.7]], rows: [5, 3, 1, 4], from: [46.7, 3.7], to: [64.4, 18.8] },
  { edge: [[64.4, 26.8], [53.8, 37.4], [46.7, 37.4], [46.7, 22.2], [64.4, 22.2]], rows: [0, 0, 5, 1], from: [46.7, 22.2], to: [64.4, 37.4] },
];

function addBeds(shapes: Shapes, quarter: Flat) {
  for (const { edge, rows, from, to } of beds) {
    shapes.color = BED;
    shapes.prism(mirrored(edge, quarter), FLOOR, FLOOR + 0.7);
    const count = Math.round((to[0] - from[0]) / 3.6);
    rows.forEach((kind, row) => {
      const v = from[1] + ((row + 0.5) / rows.length) * (to[1] - from[1]);
      for (let i = 0; i < count; i++) {
        const u = from[0] + ((i + 0.5) / count) * (to[0] - from[0]);
        // Not over the ring, or past the cut-off corner.
        if (Math.hypot(u / (RING[0] + 2), v / (RING[1] + 2)) < 1 || u + v > 89) continue;
        addBush(shapes, [X + u * quarter[0], Y + v * quarter[1]], 1.5, ROSES[kind], true, FLOOR + 0.4);
      }
    });
  }
}

function addPaths(shapes: Shapes) {
  const paths = [box(-65, -PATH, 65, PATH), box(-PATH, -31, PATH, 31)];
  for (const path of paths) flat(shapes, BRICK, path, FLOOR + 0.12);
  flat(shapes, BRICK, oval(RING), FLOOR + 0.24);
  // Paler brick down the middle.
  for (const side of [-1, 1]) {
    for (const [near, far] of [[22, 40], [43, 62]]) flat(shapes, PALE, box(Math.min(side * near, side * far), -1.7, Math.max(side * near, side * far), 1.7), FLOOR + 0.3);
    flat(shapes, PALE, box(-1.7, Math.min(side * 18, side * 29), 1.7, Math.max(side * 18, side * 29)), FLOOR + 0.3);
  }
  flat(shapes, PALE, oval([17.7, 14]), FLOOR + 0.36);
  flat(shapes, BRICK, oval([16, 12.2]), FLOOR + 0.48);
}

// A terrace across the north and south ends with steps down the middle, and steps at the
// east and west ends.
function addSteps(shapes: Shapes) {
  const steps = 5;
  const flight = (place: (near: number, far: number) => Flat[], from: number, to: number) => {
    for (let i = 0; i < steps; i++) {
      shapes.color = i % 2 ? BRICK : PALE;
      const near = from + ((to - from) * i) / steps;
      shapes.prism(place(near, to), FLOOR + (i ? (-FLOOR * i) / steps : 0), FLOOR + (-FLOOR * (i + 1)) / steps + 0.1);
    }
  };
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      shapes.color = BRICK;
      const [u0, u1] = [end * PATH, end * 20].sort((a, b) => a - b);
      const [v0, v1] = [side * 30.5, side * 37.5].sort((a, b) => a - b);
      shapes.prism(box(u0, v0, u1, v1), FLOOR, 0.15);
      // A pale rail along the edge.
      shapes.color = STONE;
      const [r0, r1] = [side * 30.1, side * 31.1].sort((a, b) => a - b);
      shapes.prism(box(u0, r0, u1, r1), FLOOR, 1.1);
    }
    flight((near, far) => box(-PATH, Math.min(side * near, side * far), PATH, Math.max(side * near, side * far)), 30.5, 37.5);
    flight((near, far) => box(Math.min(side * near, side * far), -PATH, Math.max(side * near, side * far), PATH), 65, 73);
  }
}

function addFountain(shapes: Shapes) {
  shapes.color = STONE;
  shapes.prism(oval([14.6, 10.6]), FLOOR, FLOOR + 1, 1, false);
  // The water has a notch in each corner.
  const corner: Flat[] = [[12.8, 0], [12.5, 4], [11, 6], [8.6, 6], [8.6, 7.7], [6, 8.8], [0, 9]];
  shapes.color = rgb("#74b3bd");
  shapes.newPart();
  for (const quarter of QUARTERS) {
    const edge = corner.map(([u, v]): Vec => [X + u * quarter[0], Y + v * quarter[1], FLOOR + 1.15]);
    for (let i = 1; i < edge.length; i++) {
      const slice: Vec[] = [[X, Y, FLOOR + 1.15], edge[i - 1], edge[i]];
      shapes.polygon(quarter[0] * quarter[1] > 0 ? slice : slice.reverse());
    }
  }
  shapes.color = STONE;
  shapes.turned([X, Y], [[1.5, FLOOR + 1], [1, FLOOR + 1.9], [0.01, FLOOR + 2]], 8);
}

/** Four round bushes at every crossing, which make a clover from above. */
function addTopiary(shapes: Shapes) {
  for (const [across, down] of QUARTERS) {
    for (const [du, dv] of QUARTERS) {
      shapes.color = TOPIARY;
      const r = 2.4;
      const ball = Array.from({ length: 6 }, (_, i): Flat => {
        const turn = -1.1 + (i / 5) * (Math.PI / 2 + 1.1);
        return [Math.max(0.01, Math.cos(turn) * r), FLOOR + 2.3 + Math.sin(turn) * r];
      });
      shapes.turned([X + across * 45 + du * 2.2, Y + down * 20.5 + dv * 2.2], ball, 10);
    }
  }
}

function addBandstand(shapes: Shapes) {
  const ring = (radius: number, z: number) =>
    Array.from({ length: 8 }, (_, i): Vec => {
      const turn = ((i + 0.5) / 8) * Math.PI * 2;
      return [BANDSTAND[0] + Math.cos(turn) * radius, BANDSTAND[1] + Math.sin(turn) * radius, z];
    });
  const block = (color: string, ...rings: Flat[]) => {
    shapes.color = rgb(color);
    shapes.loft(rings.map(([radius, z]) => ring(radius, z)));
    shapes.polygon(ring(...rings[rings.length - 1]), true);
  };
  block("#b9654f", [6.6, 0], [6.6, 2]);
  block("#efe6d4", [6.9, 2], [6.9, 2.4]);
  shapes.color = rgb("#fbf6ea");
  for (const [x, y] of ring(6.1, 0)) shapes.prism([[x - 0.4, y - 0.4], [x + 0.4, y - 0.4], [x + 0.4, y + 0.4], [x - 0.4, y + 0.4]], 2.4, 6.6);
  block("#fbf6ea", [6.7, 6.2], [6.7, 6.8]);
  block("#a8574a", [8, 6.8], [3.2, 10]);
  block("#fbf6ea", [2.5, 10], [2.5, 11.2]);
  block("#ddd8cf", [3.3, 11.2], [0.6, 12.8]);
}

function addPeninsulaPark(shapes: Shapes) {
  // Its own colors for outlines: black ones on this many small things would smudge.
  shapes.ownInk = true;
  // The plaza by the bandstand, with its long oval of grass.
  flat(shapes, rgb("#e6dfd2"), box(-20, -70, 20, -37), 0.05);
  flat(shapes, LAWN, oval([13.5, 3]).map(([x, y]): Flat => [x, y - 49]), 0.15);
  const floor = QUARTERS.flatMap((quarter, i) => {
    const edge = foot.map(([u, v]): Flat => [X + u * quarter[0], Y + v * quarter[1]]);
    return i % 2 ? edge.reverse() : edge;
  });
  flat(shapes, LAWN, [[X, Y], ...floor, floor[0]], FLOOR);
  addPaths(shapes);
  for (const quarter of QUARTERS) {
    addBanks(shapes, quarter);
    addBeds(shapes, quarter);
  }
  addSteps(shapes);
  addTopiary(shapes);
  shapes.ownInk = false;
  addFountain(shapes);
  addBandstand(shapes);
}

export const peninsulaPark: Landmark = {
  add: addPeninsulaPark,
  replaces: [{ at: BANDSTAND, reach: 7 }],
  clearings: [
    { from: [X - 48, Y - 22], to: [X + 48, Y - 22], reach: 32 },
    { from: [X - 48, Y + 22], to: [X + 48, Y + 22], reach: 32 },
    // The near side, where tall trees would hide the roses.
    { from: [X - 40, Y + 52], to: [X + 50, Y + 52], reach: 17 },
    { from: [X + 70, Y + 32], reach: 17 },
    { from: [X, Y - 58], reach: 22 },
  ],
};
