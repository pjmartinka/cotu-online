// The rose gardens in Ladd's Addition and Washington Park, and Lone Fir Cemetery.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import type { Shapes } from "./Shapes";

/** The middle of each diamond garden. All four are the same size. */
const roseGardens: Flat[] = [
  [1532, 1295.7], // West
  [1698.6, 1095.3], // North
  [1862.8, 1297], // East
  [1697.7, 1498], // South
];
const HALF_WIDE = 24;
const HALF_TALL = 28;
export const ROSES = ["#e4577b", "#f3a0b4", "#d8353f", "#f6cf5b", "#fff3ec", "#f08a5d"].map(rgb);

/** Ladd's Circle: the rose from the app icon, lying on the lawn with the camellias around it. */
const CIRCLE: Flat = [1697.5, 1296];
const ICON_ROSE = 25;

// Lone Fir's own lanes, east to west and north to south.
const lanes: { from: Flat; to: Flat }[] = [
  { from: [2040, 153], to: [2266, 155] },
  { from: [2126, 229.5], to: [2488, 231] },
  { from: [2037, 308], to: [2417, 308.5] },
  { from: [2126, 118], to: [2126, 308] },
  { from: [2266, 120], to: [2266, 230] },
  { from: [2214, 230], to: [2214, 308] },
  { from: [2419, 121], to: [2419, 304] },
];

// The International Rose Test Garden: long beds between straight paths, as
// left, right, top and bottom.
const testBeds: [number, number, number, number][] = [
  [-2658, -2605, 125, 156],
  [-2657, -2628, 101, 121],
  [-2626, -2605, 101, 121],
  [-2674, -2664, 92, 155],
  [-2695, -2683, 55, 118],
  [-2695, -2683, 127, 165],
  [-2695, -2683, 21, 45],
  [-2695, -2683, 174, 203],
  [-2675, -2663, 174, 203],
];
const SHAKESPEARE: Flat = [-2638, 184];
const STAGE: Flat = [-2627, 52];

const clearings: Landmark["clearings"] = [
  { from: [-2660, 60], to: [-2650, 185], reach: 38 },
  { from: [-2628, 60], to: [-2612, 200], reach: 34 },
  // Each garden, and the trees on the near side that would hide it.
  ...roseGardens.map(([x, y]) => ({ from: [x, y] as Flat, to: [x + 9, y + 17] as Flat, reach: 25 })),
  { from: [1697, 1296], reach: 34 },
  ...lanes.map((lane) => ({ ...lane, reach: 7 })),
  // The open lawn at the southwest corner, and room for the stones along the south side.
  { from: [2060, 326], to: [2060, 250], reach: 26 },
  { from: [2085, 335], to: [2480, 336], reach: 16 },
  { from: [2150, 268], to: [2195, 268], reach: 17 },
  { from: [2300, 268], to: [2390, 268], reach: 20 },
];

/** A round bush: a green dome, dotted with flowers if it has a color. */
export function addBush(shapes: Shapes, [x, y]: Flat, radius: number, color: number[], simple = false, z = 0) {
  shapes.color = color;
  if (simple) return shapes.turned([x, y], [[radius, z], [radius * 0.85, z + radius], [0.01, z + radius * 1.4]], 5);
  shapes.turned([x, y], [[radius * 0.8, 0], [radius, radius * 0.6], [radius * 0.6, radius * 1.2], [0.01, radius * 1.4]], 7);
}

function addRoseGarden(shapes: Shapes, [x, y]: Flat, which: number) {
  // Squares are easier to divide than diamonds: u and v run along two sides, -1 to 1.
  const at = (u: number, v: number): Flat => [x + ((u + v) / 2) * HALF_WIDE, y + ((v - u) / 2) * HALF_TALL];
  // Three rings of beds, cut by paths into eight slices, like the real ones.
  const rings: Flat[] = [[0.17, 0.36], [0.46, 0.64], [0.74, 0.93]];
  for (const [ring, [inner, outer]] of rings.entries()) {
    for (let side = 0; side < 4; side++) {
      for (const half of [-1, 1]) {
        // Turn a bed on the "v" side round to each of the four sides in turn.
        const turned = (along: number, out: number): Flat => {
          const [u, v] = [[along, -out], [out, along], [-along, out], [-out, -along]][side];
          return at(u, v);
        };
        const [from, to] = half < 0 ? [-1, 0] : [0, 1];
        const reach = (out: number, end: number) => end * (out - 0.05) + (end === 0 ? half * 0.05 : 0);
        shapes.color = rgb("#7da851");
        shapes.prism(
          [turned(reach(outer, from), outer), turned(reach(outer, to), outer), turned(reach(inner, to), inner), turned(reach(inner, from), inner)].reverse(),
          0,
          0.7,
        );
        const middle = (inner + outer) / 2;
        const color = ROSES[(ring * 2 + side + (half < 0 ? 0 : 2) * (ring % 2) + which) % ROSES.length];
        const bushes = ring + 1;
        for (let i = 0; i < bushes; i++) addBush(shapes, turned(half * middle * ((i + 0.72) / (bushes + 0.25)), middle), 1.5, color);
      }
    }
  }
  addBush(shapes, [x, y], 2.4, ROSES[which % ROSES.length]);
}

/** The icon's rose as one big flower bed, a petal pointing north. */
function addIconRose(shapes: Shapes) {
  const [x, y] = CIRCLE;
  const around = (turn: number, out: number): Flat => {
    const angle = (turn - 0.25) * Math.PI * 2;
    return [x + Math.cos(angle) * out * ICON_ROSE, y + Math.sin(angle) * out * ICON_ROSE];
  };
  const disc = ([cx, cy]: Flat, radius: number, bottom: number, top: number) => {
    const edge = Array.from({ length: 22 }, (_, i): Flat => {
      const angle = (i / 22) * Math.PI * 2;
      return [cx + Math.cos(angle) * radius * ICON_ROSE, cy + Math.sin(angle) * radius * ICON_ROSE];
    });
    shapes.prism(edge, bottom, top, 1, false);
  };
  for (let i = 0; i < 5; i++) {
    shapes.color = rgb("#3f9a4f");
    shapes.prism([around((i + 0.25) / 5, 0.6), around((i + 0.5) / 5, 1.12), around((i + 0.75) / 5, 0.6)], 0, 0.4);
    // Each petal sits a touch higher than the last, so they overlap cleanly.
    shapes.color = rgb("#c92a4a");
    disc(around(i / 5, 0.56), 0.42, 0, 0.7 + i * 0.12);
    shapes.color = rgb("#fff6d8");
    disc(around(i / 5, 0.4), 0.2, 0, 1.6);
    // A pair of camellias between every two petals.
    for (const side of [0.42, 0.58]) addBush(shapes, around((i + side) / 5, 1.2), 2.6, rgb(side < 0.5 ? "#6f9a4f" : "#86ad55"));
  }
  shapes.color = rgb("#ffd55e");
  disc(CIRCLE, 0.27, 0, 2);
}

function addTestGarden(shapes: Shapes) {
  for (const [b, [left, right, top, bottom]] of testBeds.entries()) {
    // Beds run in pairs of rows with grass between them.
    const rows = Math.max(1, Math.round((bottom - top) / 5));
    const deep = (bottom - top) / rows;
    for (let row = 0; row < rows; row++) {
      const y = top + (row + 0.5) * deep;
      shapes.color = rgb("#7da851");
      shapes.prism([[left, y - 1.5], [right, y - 1.5], [right, y + 1.5], [left, y + 1.5]], 0, 0.6);
      const count = Math.round((right - left) / 3.6);
      // Every kind gets its own stretch of a row.
      for (let i = 0; i < count; i++) {
        const kind = Math.floor(i / 4) * 2 + row + b * 2;
        addBush(shapes, [left + ((i + 0.5) / count) * (right - left), y], 1.45, ROSES[kind % ROSES.length], true);
      }
    }
  }
  // Shakespeare has a round one to himself.
  const [x, y] = SHAKESPEARE;
  for (let i = 0; i < 12; i++) {
    if (i % 3 === 0) continue;
    const angle = (i / 12) * Math.PI * 2;
    addBush(shapes, [x + Math.cos(angle) * 9.5, y + Math.sin(angle) * 9.5], 1.9, ROSES[i % ROSES.length]);
  }
  shapes.color = rgb("#d98a72");
  shapes.turned(SHAKESPEARE, [[4, 0], [4, 0.8], [0.01, 0.9]], 14);
  shapes.color = rgb("#f2ece0");
  shapes.turned(SHAKESPEARE, [[1.1, 0.8], [0.7, 3], [1.2, 3.3], [0.9, 4.6], [0.01, 5.2]], 8);
}

/** Grass steps around a stage, for the free concerts. */
function addAmphitheater(shapes: Shapes) {
  const [x, y] = STAGE;
  for (let row = 0; row < 7; row++) {
    const r = 17 + row * 4.6;
    const up = 0.5 + row * 0.75;
    const arc = (radius: number, z: number) =>
      Array.from({ length: 13 }, (_, i): [number, number, number] => {
        // From south-southwest around to north.
        const angle = Math.PI * (0.62 + (i / 12) * 0.82);
        return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z];
      });
    const [front, lip, back] = [arc(r, 0), arc(r, up), arc(r + 4.6, up)];
    for (const [color, near, far] of [["#c9c0ae", front, lip], [row % 2 ? "#bfd968" : "#b1cf5c", lip, back]] as const) {
      shapes.color = rgb(color);
      shapes.newPart();
      for (let i = 1; i < near.length; i++) shapes.polygon([near[i - 1], near[i], far[i], far[i - 1]]);
    }
  }
  shapes.color = rgb("#e2cda6");
  shapes.prism([[x + 1, y - 9], [x + 10, y - 9], [x + 10, y + 7], [x + 1, y + 7]], 0, 1.4);
}

// Headstones face the lanes in rows, big enough to see and none of them quite
// straight. The spots are the same on every visit.
function addHeadstones(shapes: Shapes) {
  const stones = ["#d9d8d2", "#c5c8c8", "#e8e4da", "#b4b6ba"].map(rgb);
  const rows: { y: number; from: number; to: number }[] = [
    { y: 262, from: 2045, to: 2075 },
    { y: 278, from: 2045, to: 2075 },
    { y: 262, from: 2138, to: 2204 },
    { y: 275, from: 2138, to: 2204 },
    { y: 260, from: 2290, to: 2400 },
    { y: 275, from: 2290, to: 2400 },
    { y: 325, from: 2085, to: 2475 },
    { y: 339, from: 2085, to: 2475 },
  ];
  for (const [r, { y, from, to }] of rows.entries()) {
    for (let x = from, i = 0; x < to; x += 7, i++) {
      const chance = Math.abs(Math.sin(i * 12.9 + r * 78.2) * 43758.5) % 1;
      if (chance < 0.22) continue;
      const cx = x + chance * 2;
      const cy = y + Math.sin(i * 1.7) * 1.6;
      const wide = 1.1 + chance * 0.5;
      const tall = 2.2 + chance * 2;
      const lean = (chance - 0.6) * 1.1;
      shapes.color = stones[(i + r) % stones.length];
      if (chance > 0.93) {
        // Here and there somebody important.
        shapes.prism([[cx - 1.4, cy - 1.4], [cx + 1.4, cy - 1.4], [cx + 1.4, cy + 1.4], [cx - 1.4, cy + 1.4]], 0, 1.6);
        shapes.prism([[cx - 0.9, cy - 0.9], [cx + 0.9, cy - 0.9], [cx + 0.9, cy + 0.9], [cx - 0.9, cy + 0.9]], 1.6, 9, 0.35);
        continue;
      }
      // A slab with a rounded top.
      const shape: Flat[] = [[-1, 0], [-1, 0.7], [-0.7, 0.93], [0, 1], [0.7, 0.93], [1, 0.7], [1, 0]];
      const face = (back: number) =>
        shape.map(([u, z]): [number, number, number] => [cx + u * wide + z * lean, cy + back, z * tall]);
      const front = face(0.35);
      const behind = face(-0.35);
      shapes.newPart();
      for (let k = 1; k < shape.length; k++) shapes.polygon([front[k - 1], behind[k - 1], behind[k], front[k]]);
      shapes.polygon(front, true);
    }
  }
}

function addGardens(shapes: Shapes) {
  // Black outlines on this many small things would turn into a smudge.
  shapes.ownInk = true;
  for (const [i, garden] of roseGardens.entries()) addRoseGarden(shapes, garden, i);
  addTestGarden(shapes);
  shapes.ownInk = false;
  addIconRose(shapes);
  addAmphitheater(shapes);
  addHeadstones(shapes);
}

export const gardens: Landmark = { add: addGardens, clearings };
