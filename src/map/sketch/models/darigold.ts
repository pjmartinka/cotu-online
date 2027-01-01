// The Darigold dairy on SE 6th, kept to a few plain blocks. The point of it is the
// sign on its tower, which turns, so that's drawn in src/traffic/darigoldSign.ts.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, pane } from "./Shapes";

const WHITE = rgb("#f6f8f8");
const PALE = rgb("#dfe4e6");
const DARK_ROOF = rgb("#838893");
const CONCRETE = rgb("#b5ab9c");
const RED = rgb("#c9353c");
const BLUE = rgb("#7fb0cc");
const STEEL = rgb("#c3c9cd");

const OFFICE = 13.8; // Meters to the office roof.
const TOWER = { x: 930, y: 1903.2, top: 21 };
/** The top of the thin white post, which the sign turns on. */
export const POST: Vec = [TOWER.x, TOWER.y, 33];

type Box = [x0: number, x1: number, y0: number, y1: number];
const corners = ([x0, x1, y0, y1]: Box): Flat[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

function block(shapes: Shapes, box: Box, top: number, roof = PALE, walls = WHITE, low = 0) {
  shapes.color = walls;
  shapes.prism(corners(box), low, top);
  const [x0, x1, y0, y1] = box;
  shapes.color = roof;
  shapes.prism(corners([x0 + 0.5, x1 - 0.5, y0 + 0.5, y1 - 0.5]), top, top + 0.1);
}

function addOffice(shapes: Shapes) {
  // An L with two rows of windows, around the white roof of the loading hall.
  shapes.windows = "dairy";
  shapes.color = WHITE;
  shapes.prism(corners([897, 912, 1881, 1942]), 0, OFFICE);
  shapes.prism(corners([912, 937, 1881, 1906]), 0, OFFICE);
  shapes.windows = undefined;
  shapes.prism(corners([937, 957.5, 1881, 1906]), 0, OFFICE);
  shapes.color = DARK_ROOF;
  shapes.newPart();
  for (const box of [[897.5, 911.5, 1881.5, 1941.5], [911.5, 957, 1881.5, 1905.5]] as Box[]) shapes.polygon(corners(box).map(([x, y]): Vec => [x, y, OFFICE + 0.1]));
  block(shapes, [912, 952.3, 1906, 1963], 7.5);
  block(shapes, [937, 960.5, 1906, 1946.5], 12.4, DARK_ROOF);
  for (const y of [1916, 1931]) block(shapes, [946.5, 952, y, y + 8], 14, DARK_ROOF, WHITE, 12.4);
  block(shapes, [896.5, 914.5, 1942, 1978.5], 4.5, DARK_ROOF);
  // Doors for the trucks.
  const dock = new Axis([952.3, 1963], [952.3, 1946.5]);
  shapes.color = rgb("#7d848d");
  for (const t of [3, 7, 11]) pane(shapes, dock, t, 2.8, 0.12, 0.8, 4.4);
}

function addTower(shapes: Shapes) {
  const { x, y, top } = TOWER;
  shapes.color = WHITE;
  shapes.prism(corners([x - 2.9, x + 2.9, y - 2.9, y + 3.4]), 0, top - 3.4);
  shapes.prism(corners([x - 3.2, x + 3.2, y - 3.2, y + 3.7]), top - 3.4, top);
  // The post has a red stripe down the middle of each side.
  const r = 1.1;
  const high = POST[2] - 0.8;
  shapes.prism(corners([x - r, x + r, y - r, y + r]), top, high);
  shapes.prism(corners([x - r, x + r, y - r, y + r]), high, high + 0.8, 0.4);
  shapes.color = RED;
  shapes.ownInk = true;
  pane(shapes, new Axis([x - r, y + r], [x + r, y + r]), r, 0.75, 0.08, top + 0.6, high - 0.4);
  pane(shapes, new Axis([x + r, y + r], [x + r, y - r]), r, 0.75, 0.08, top + 0.6, high - 0.4);
  shapes.ownInk = false;
}

/** Where the milk gets made, and the silos it waits in. */
function addWorks(shapes: Shapes) {
  block(shapes, [896.5, 958, 1842, 1881], 11);
  block(shapes, [958, 965.5, 1842, 1877], 6);
  block(shapes, [896.5, 919.5, 1812.5, 1842], 8.5, DARK_ROOF);
  block(shapes, [919.5, 959.5, 1820.5, 1842], 7, DARK_ROOF);
  block(shapes, [911.5, 931.5, 1803, 1812.5], 5);
  shapes.ownInk = true;
  for (const [x0, x1, y0, y1, high] of [[937, 949, 1822, 1830, 11], [930, 948, 1833, 1838, 10]]) block(shapes, [x0, x1, y0, y1], high, STEEL, STEEL, 7);
  for (const [x0, x1, y0, y1, high] of [[924, 929, 1846, 1852, 14], [937, 946, 1857, 1862, 13], [932, 946, 1869, 1873, 12.6]]) block(shapes, [x0, x1, y0, y1], high, STEEL, STEEL, 11);
  for (const [x, y, r, high, cap] of [[909, 1805, 1.9, 15, 1], [913, 1802, 1.9, 15, 1], [917, 1801.5, 1.9, 15, 1], [924.5, 1799.5, 2.2, 20, 0], [929.3, 1800, 1.9, 19, 1], [961, 1879.5, 1.8, 7, 1], [961, 1884, 1.6, 6, 0]]) {
    shapes.color = WHITE;
    shapes.turned([x, y], [[r, 0], [r, high]], 12);
    shapes.color = cap ? BLUE : PALE;
    shapes.turned([x, y], [[r + 0.1, high - 1.4], [r + 0.1, high], [0.1, high + 0.7]], 12);
  }
  // The tall stack, rusty at the top.
  shapes.color = PALE;
  shapes.turned([955, 1840], [[1, 0], [0.9, 24]], 10);
  shapes.color = rgb("#7c5b4c");
  shapes.turned([955, 1840], [[0.95, 24], [0.95, 26]], 10);
  shapes.ownInk = false;
}

/** The old concrete tower across the lot, left from when this was the Dairy Cooperative. */
function addOldTower(shapes: Shapes) {
  const [x0, x1, y0, y1] = [978.3, 992.5, 1892, 1915.2];
  block(shapes, [x0, x1, 1901, y1], 15, DARK_ROOF, CONCRETE);
  block(shapes, [x0, x1, y0, 1901], 20, DARK_ROOF, CONCRETE);
  const south = new Axis([x0, y1], [x1, y1]);
  const east = new Axis([x1, y1], [x1, y0]);
  shapes.color = rgb("#8d8479");
  for (const t of [3.6, 7.1, 10.6]) pane(shapes, south, t, 1.1, 0.1, 1, 11.4);
  shapes.color = rgb("#f1ece0");
  pane(shapes, south, 7.1, 11, 0.1, 12.4, 13.6);
  // Tags along the side.
  shapes.ownInk = true;
  ["#3b3a46", "#8a6bb0", "#3b3a46", "#5f9fb5", "#3b3a46"].forEach((color, i) => {
    shapes.color = rgb(color);
    pane(shapes, east, 3 + i * 4.2, 3.2, 0.1, 6.2 + (i % 2) * 0.6, 8.9 + (i % 3) * 0.5);
  });
  shapes.ownInk = false;
}

export const darigold: Landmark = {
  add: (shapes) => {
    addOffice(shapes);
    addTower(shapes);
    addWorks(shapes);
    addOldTower(shapes);
  },
  // The whole plant is one outline in the map data, plus a piece inside it and the silos.
  replaces: [{ at: [931.2, 1890.9], reach: 8 }, { at: [925.4, 1909], reach: 3 }, { at: [912.5, 1804], reach: 5.5 }, { at: [918.4, 1787.9], reach: 2 }, { at: [922.9, 1800.2], reach: 3 }, { at: [928.3, 1800.6], reach: 3 }, { at: [917.5, 1802.9], reach: 2 }].map(({ at, reach }) => ({ at: at as Flat, reach })),
  clearings: [{ from: [905, 1985], to: [960, 1985], reach: 12 }],
};
