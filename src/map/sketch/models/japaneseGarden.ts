// The Portland Japanese Garden, up in Washington Park: the 1980 Pavilion with its raked
// gravel, and Kengo Kuma's village from 2017, whose roofs are planted. Laid out from aerial
// photos and the map data. Roofs here are straight and calm, unlike Lan Su's.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { addShrub } from "./kgw";
import { facing } from "./lanSu";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline } from "./Shapes";

const TILE = rgb("#a9b3c0");
const COPPER = rgb("#9fb5a4");
const TIMBER = rgb("#7a5a48");
const WHITE = rgb("#fffdf4");
const GRAVEL = rgb("#f6f3ea");
const RAKED = rgb("#d9d5c9");
const MOSS = rgb("#a3ba55");
const METAL = rgb("#d4d8d8");
const SEDUM = ["#a8b653", "#c39a58"].map(rgb);
const CEDAR = rgb("#dcb583");
const PAVING = rgb("#d6d3cd");
const GRANITE = rgb("#b9b8b6");
const LEAVES = ["#8fb25f", "#b5c45c", "#6f9a58"].map(rgb);
const MAPLE = rgb("#c65a43");

const UP: Vec = [0, 0, 1];
/** Which way the right-hand side of a line faces. */
function right(line: Axis): Flat {
  const [a, b] = [line.at(0, 0, 0), line.at(0, 1, 0)];
  return [b[0] - a[0], b[1] - a[1]];
}

const ring = ([x, y]: Flat, r: number, z: number, count = 18): Vec[] =>
  Array.from({ length: count }, (_, i): Vec => [x + Math.cos((i / count) * Math.PI * 2) * r, y + Math.sin((i / count) * Math.PI * 2) * r, z]);

/** The Pavilion: tiles on a tall gable, with a lower copper roof all the way around it. */
function addPavilion(shapes: Shapes) {
  const line = new Axis([-2844.5, 151.3], [-2839.8, 181.5]);
  const long = line.length;
  const [sx] = right(line);
  const box = (inset: number, side: number, low: number, high: number) => shapes.prism(outline(line, inset, long - inset, -side, side), low, high);
  shapes.color = GRANITE;
  box(0.6, 7.6, 0, 0.4);
  shapes.color = CEDAR;
  box(1.1, 7, 0.4, 0.9);
  shapes.color = TIMBER;
  shapes.windows = "shoji";
  box(2.9, 5.2, 0.9, 4.9);
  shapes.windows = undefined;
  for (const side of [-6.6, 6.6]) for (let i = 0; i <= 8; i++) shapes.prism(outline(line, 1.5 + (i / 8) * (long - 3) - 0.17, 1.5 + (i / 8) * (long - 3) + 0.17, side - 0.17, side + 0.17), 0.9, 4.1);

  // The copper skirt.
  const [eave, waist] = [4, 5.7];
  shapes.color = COPPER;
  const out = [line.at(0, -8, eave), line.at(long, -8, eave), line.at(long, 8, eave), line.at(0, 8, eave)];
  const inner = [line.at(3.4, -4.6, waist), line.at(long - 3.4, -4.6, waist), line.at(long - 3.4, 4.6, waist), line.at(3.4, 4.6, waist)];
  for (let i = 0; i < 4; i++) facing(shapes, UP, [inner[i], inner[(i + 1) % 4], out[(i + 1) % 4], out[i]], true);

  // The gable, with its white ends set back a little.
  const ridge = 10.4;
  shapes.color = WHITE;
  for (const t of [3.1, long - 3.1]) {
    const end = line.at(t, 0, 0);
    const middle = line.at(long / 2, 0, 0);
    facing(shapes, [end[0] - middle[0], end[1] - middle[1], 0], [line.at(t, -4.7, 5), line.at(t, 4.7, 5), line.at(t, 4.7, 5.7), line.at(t, 0, ridge - 0.5), line.at(t, -4.7, 5.7)], true);
  }
  for (const side of [-1, 1]) {
    // Steeper near the top, so it dips a little on the way down.
    const fold: Flat[] = [[0, ridge], [2.5, 7.8], [5.5, 5.7]];
    shapes.color = TILE;
    shapes.newPart();
    for (let i = 1; i < fold.length; i++) {
      const [[s0, z0], [s1, z1]] = [fold[i - 1], fold[i]];
      facing(shapes, UP, [line.at(2.2, side * s0, z0), line.at(long - 2.2, side * s0, z0), line.at(long - 2.2, side * s1, z1), line.at(2.2, side * s1, z1)]);
    }
    shapes.color = TIMBER;
    shapes.newPart();
    for (const t of [2.2, long - 2.2]) for (let i = 1; i < fold.length; i++) shapes.beam(line.at(t, side * fold[i - 1][0], fold[i - 1][1] - 0.2), line.at(t, side * fold[i][0], fold[i][1] - 0.2), 0.4);
  }
  shapes.color = rgb("#7c8794");
  shapes.prism(outline(line, 1.7, long - 1.7, -0.4, 0.4), ridge - 0.3, ridge + 0.5);
  for (const t of [1.7, long - 2.5]) shapes.prism(outline(line, t, t + 0.8, -0.6, 0.6), ridge - 0.3, ridge + 1.1);

  // The terrace that looks out to Mount Hood.
  const east = sx > 0 ? 1 : -1;
  shapes.color = PAVING;
  const [near, far] = [8.3 * east, 17 * east].sort((a, b) => a - b);
  shapes.polygon(outline(line, 4, 24, near, far).map(([x, y]): Vec => [x, y, 0.06]), true);
  shapes.color = TIMBER;
  shapes.newPart();
  for (const up of [0.6, 1.2]) shapes.beam(line.at(4, 17 * east, up), line.at(24, 17 * east, up), 0.2);
}

/** The Flat Garden: raked gravel, with a sake cup and a gourd of moss in it. */
function addGravel(shapes: Shapes) {
  const middle: Vec = [-2858.5, 178, 0.08];
  const edge: Flat[] = [[-2864, 166.4], [-2859, 167.3], [-2855, 167.4], [-2852.5, 160.5], [-2851.2, 161], [-2848, 180.8], [-2853.5, 180.2], [-2856, 183], [-2857.5, 187.4], [-2862, 188], [-2863, 192], [-2867, 189.5], [-2870.5, 187.2], [-2873.5, 184.2], [-2874, 181], [-2872, 179], [-2867.5, 181.8], [-2866.2, 180], [-2867, 175], [-2864, 173.5], [-2864.5, 170]];
  shapes.color = GRAVEL;
  shapes.newPart();
  edge.forEach(([x, y], i) => {
    const [nx, ny] = edge[(i + 1) % edge.length];
    facing(shapes, UP, [middle, [x, y, 0.08], [nx, ny, 0.08]]);
  });
  // Raked in long lines, the same way the veranda runs.
  shapes.color = RAKED;
  for (const [x0, y0, x1, y1] of [[-2871.6, 181.6, -2871, 185.6], [-2869.2, 182.6, -2868.4, 187], [-2866.8, 183, -2865.7, 189], [-2864.2, 176, -2862.3, 190], [-2861.9, 168.5, -2859.2, 187], [-2859.4, 168.6, -2859, 170.6], [-2858.2, 176, -2857, 183.6]]) {
    shapes.polygon([[x0, y0, 0.1], [x0 + 0.32, y0, 0.1], [x1 + 0.32, y1, 0.1], [x1, y1, 0.1]]);
  }
  const islands: [Flat, number][] = [[[-2853.3, 177.1], 1.9], [[-2854, 170.6], 2], [[-2857.4, 172.9], 1.35]];
  for (const [at, r] of islands) shapes.polygon(ring(at, r + 0.9, 0.11), true);
  shapes.color = MOSS;
  shapes.newPart();
  for (const [at, r] of islands) shapes.polygon(ring(at, r, 0.3));
  shapes.polygon([[-2854.6, 169.9, 0.3], [-2853.2, 172, 0.3], [-2857.2, 173.9, 0.3], [-2858, 172, 0.3]]);
  const bushes: [number, number, number, number][] = [
    [-2856.5, 163.8, 2.9, 3], [-2853.9, 157.6, 1.7, 3], [-2860.5, 163, 1.8, 2], [-2864.3, 160.5, 2.2, 0], [-2867, 167.5, 1.9, 2], [-2866.6, 171.6, 1.6, 0], [-2870, 173.5, 2.2, 2], [-2870.6, 177.4, 1.8, 0], [-2874.5, 172.5, 2.1, 3],
    [-2877, 177.5, 2.4, 1], [-2876.6, 183.5, 1.9, 3], [-2874.5, 188.5, 2.3, 1], [-2869.6, 192.2, 2.1, 0], [-2865, 195.5, 1.9, 2], [-2859.6, 191.5, 1.7, 0], [-2853.6, 186, 2.4, 2], [-2850.2, 187.5, 1.8, 1], [-2838, 186.2, 1.7, 2], [-2872, 164.5, 2.6, 1], [-2869, 156, 2.5, 0], [-2862.5, 154.5, 1.6, 1],
  ];
  for (const [x, y, r, kind] of bushes) addShrub(shapes, [x, y], LEAVES[kind] ?? MAPLE, r);
}

/** Kuma's buildings all stand square to this line. */
const village = new Axis([-2935.6, 99.1], [-2922.2, 104.6]);
/** One wing, as where it starts and ends along the village's line and across it. */
type Wing = [number, number, number, number];

const SLOPE = 0.52;
const EAVE = 6.2;

/** One hipped roof. Side by side at the same slope, they run together into one. */
function addHip(shapes: Shapes, [u0, u1, v0, v1]: Wing, low: number, inset: number, stop: number, color: number[]) {
  const reach = Math.min((u1 - u0) / 2, (v1 - v0) / 2, stop);
  const at = (d: number) => {
    const z = low + d * SLOPE;
    return [village.at(u0 + d, v0 + d, z), village.at(u1 - d, v0 + d, z), village.at(u1 - d, v1 - d, z), village.at(u0 + d, v1 - d, z)];
  };
  const [bottom, top] = [at(inset), at(reach)];
  shapes.color = color;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const face = [top[i], top[j], bottom[j], bottom[i]];
    // Where the ridge is a single point, or a side comes to one, the face has three corners.
    if (Math.hypot(top[i][0] - top[j][0], top[i][1] - top[j][1]) < 0.05) face.splice(1, 1);
    facing(shapes, UP, face, true);
  }
}

/** A building of overlapping wings that step back like geese in flight: cedar and glass, wide metal eaves, and plants on top. */
function addVillageHouse(shapes: Shapes, wings: Wing[], plants: number[]) {
  for (const [u0, u1, v0, v1] of wings) {
    shapes.color = CEDAR;
    shapes.windows = "cedar";
    shapes.prism(outline(village, u0 + 1.7, u1 - 1.7, v0 + 1.7, v1 - 1.7), 0, EAVE + 0.8);
    shapes.windows = undefined;
  }
  for (const wing of wings) {
    addHip(shapes, wing, EAVE, 0, 2.4, METAL);
    addHip(shapes, wing, EAVE + 0.35, 2, 99, plants);
  }
}

function addVillage(shapes: Shapes) {
  const flat = (color: number[], z: number, points: Flat[]) => {
    const [cx, cy] = [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length);
    shapes.color = color;
    shapes.newPart();
    points.forEach(([x, y], i) => facing(shapes, UP, [[cx, cy, z], [x, y, z], [...points[(i + 1) % points.length], z]]));
  };
  flat(PAVING, 0.06, [[-2957.5, 117.5], [-2944, 117], [-2929, 113], [-2913, 112], [-2904, 114], [-2892, 124], [-2898, 136], [-2903, 146], [-2913, 147], [-2932, 138], [-2942, 128]]);

  // The Learning Center along the north side, and the Garden House across from it.
  addVillageHouse(shapes, [[0, 12.6, -0.1, 19.7], [3, 26.8, 0, 12.6], [14.4, 34.4, -12.3, 3.1]], SEDUM[1]);
  const [hu, hv] = village.measure([-2953.5, 120.5]);
  addVillageHouse(shapes, [[hu, hu + 16, hv, hv + 10.7], [hu + 5.8, hu + 25.9, hv + 6.7, hv + 18.9]], SEDUM[0]);

  // The Umami Café: a wide metal roof over nothing but glass, out on the edge of the slope.
  const [cu, cv] = village.measure([-2905.9, 120.5]);
  const cafe: Wing = [cu, cu + 12.6, cv, cv + 10.3];
  shapes.color = TIMBER;
  shapes.windows = "shoji";
  shapes.prism(outline(village, cafe[0] + 1.9, cafe[1] - 1.9, cafe[2] + 1.7, cafe[3] - 1.7), 0, 5.2);
  shapes.windows = undefined;
  addHip(shapes, cafe, 4.7, 0, 99, METAL);

  // The castle wall at the far end, granite blocks stacked without mortar.
  const wall = new Axis([-2960.5, 116.5], [-2952.5, 89]);
  const courses = 4;
  for (let row = 0; row < courses; row++) {
    const lean = row * 0.35;
    const count = 7 - (row % 2);
    for (let i = 0; i < count; i++) {
      shapes.color = GRANITE.map((c) => c * (1 - ((i * 5 + row * 3) % 4) * 0.045));
      shapes.prism(outline(wall, (i / count) * wall.length, ((i + 1) / count) * wall.length, -1.5, 1.6 - lean), row * 1.45, (row + 1) * 1.45);
    }
  }

  // The bonsai terrace, and umbrellas on the courtyard.
  const bench = new Axis([-2930, 141.2], [-2915.5, 147]);
  shapes.color = rgb("#ead9b4");
  shapes.polygon(outline(bench, 0, bench.length, -1.6, 2.4).map(([x, y]): Vec => [x, y, 0.09]), true);
  for (let i = 0; i < 5; i++) {
    const at = bench.at(1.4 + i * 3.1, 0.4, 0).slice(0, 2) as Flat;
    shapes.color = TIMBER;
    shapes.prism(ring(at, 0.55, 0, 6).map(([x, y]): Flat => [x, y]), 0, 1);
    shapes.newPart();
    shapes.beam([...at, 1], [at[0] + 0.3, at[1], 1.7], 0.25);
    addShrub(shapes, [at[0] + 0.3, at[1]], LEAVES[i % 3], 0.85, 1.5);
  }
  for (const [x, y] of [[-2920, 124.5], [-2912.5, 128.5], [-2917.5, 133]]) {
    shapes.color = TIMBER;
    shapes.newPart();
    shapes.beam([x, y, 0], [x, y, 2.6], 0.2);
    shapes.color = rgb("#e0574c");
    shapes.turned([x, y], [[2, 2.3], [0.02, 3.3]], 10);
  }
  // Low trees on the near side, where tall ones would hide everything.
  for (const [x, y, r, kind] of [[-2935, 150.5, 2.2, 3], [-2929, 153, 2.6, 0], [-2922, 152.5, 2, 1], [-2943, 153, 2.4, 2], [-2912, 153, 2.3, 3], [-2950, 149.5, 2.1, 1], [-2893, 139, 2.5, 0], [-2887, 132, 2.2, 3], [-2889, 121, 2.4, 2], [-2895, 112, 2.6, 1], [-2892, 103, 2.2, 0], [-2900, 151, 2, 1], [-2885, 147, 2.4, 3], [-2963, 126, 2.3, 2]]) {
    addShrub(shapes, [x, y], LEAVES[kind] ?? MAPLE, r);
  }
}

// The map data has no woods inside the garden, which in life is mostly tall firs. These
// stand only where they don't come between us and the buildings.
const FIRS: Flat[] = [
  [-2890, 84], [-2880, 92], [-2868, 86], [-2873, 104], [-2881, 112], [-2862, 115], [-2850, 106], [-2852, 128], [-2867, 128], [-2835, 104], [-2828, 120], [-2838, 134],
  [-2815, 112], [-2895, 78], [-2845, 84], [-2822, 92], [-2806, 166], [-2802, 182], [-2798, 150], [-2890, 214], [-2918, 196], [-2930, 204], [-2940, 192], [-2925, 222],
  [-2908, 228], [-2895, 237], [-2878, 241], [-2845, 240], [-2815, 226], [-2800, 212], [-2963, 200], [-2968, 185],
];
const LEAFY: Flat[] = [[-2860, 97], [-2842, 118], [-2822, 135], [-2905, 84], [-2812, 150], [-2905, 205], [-2862, 240], [-2830, 232], [-2955, 192], [-2857, 84], [-2816, 104], [-2880, 207]];

export const japaneseGarden: Landmark = {
  add(shapes) {
    shapes.ownInk = true;
    addPavilion(shapes);
    addGravel(shapes);
    addVillage(shapes);
    shapes.ownInk = false;
  },
  replaces: [[-2842, 166], [-2924, 109], [-2937, 112], [-2908, 104], [-2944, 134], [-2902, 127.6]].map(([x, y]) => ({ at: [x, y] as Flat, reach: 5 })),
  planted: [FIRS, LEAFY].flatMap((spots, i) => spots.map((at) => ({ at, conifer: !i }))),
  clearings: [
    // The gravel and the Pavilion, then the slope below them.
    { from: [-2864, 176], to: [-2842, 166], reach: 20 },
    { from: [-2845, 194], to: [-2828, 190], reach: 17 },
    // The village, and the slope between it and the Pavilion.
    { from: [-2940, 108], to: [-2910, 108], reach: 22 },
    { from: [-2946, 134], to: [-2900, 130], reach: 20 },
    { from: [-2934, 160], to: [-2898, 148], reach: 17 },
  ],
};
