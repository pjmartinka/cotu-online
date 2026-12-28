// The Portland Art Museum: a low red brick front on the park, an old Masonic
// temple in tan brick, and the frosted glass pavilion that joins them.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { type Box, block, gable } from "./newmark";
import { main } from "./schnitz";
import { Axis, type Shapes, outline, pane } from "./Shapes";

const RED = rgb("#cd6450");
const TAN = rgb("#dcae88");
const TRIM = rgb("#fbf3e4");
const STONE = rgb("#ead2b0");
const ROOF = rgb("#d9d8d0");
const PALE = rgb("#f4f1e6");
const SKYLIGHT = rgb("#8fc3dc");
const COPPER = rgb("#6fae9f");
const DARK = rgb("#4f4a57");

// Main Street again, the same line the Schnitz is on. The park is toward more, and south is more than 0.
const spot = (t: number, side: number) => main.at(t, side, 0).slice(0, 2) as Flat;

const replaces: Landmark["replaces"] = ([[-950.4, 408.4], [-966.9, 442.1], [-937.8, 368.3]] as Flat[]).map((at) => ({ at, reach: 4 }));

/** Brick with a pale band around the top and a flat roof. */
function brick(shapes: Shapes, [t0, t1, s0, s1]: Box, low: number, high: number, wall: number[], trim: number[], band = 1.3) {
  block(shapes, wall, [t0, t1, s0, s1], low, high - band);
  block(shapes, trim, [t0 - 0.3, t1 + 0.3, s0 - 0.3, s1 + 0.3], high - band, high);
  block(shapes, ROOF, [t0 + 0.7, t1 - 0.7, s0 + 0.7, s1 - 0.7], high, high + 0.2);
}

/** A row of dark windows on the wall that faces the park, or with `south` the one that faces us. */
function windows(shapes: Shapes, wall: number, [from, to]: Flat, count: number, wide: number, low: number, high: number, south = false) {
  const line = south ? new Axis(spot(from, wall), spot(to, wall)) : new Axis(spot(wall, to), spot(wall, from));
  for (let i = 0; i < count; i++) {
    const t = ((i + 0.5) * line.length) / count;
    shapes.color = TRIM;
    pane(shapes, line, t, wide + 0.9, 0.12, low - 0.5, high + 0.5);
    shapes.color = DARK;
    pane(shapes, line, t, wide, 0.24, low, high);
  }
}

function addBrickFront(shapes: Shapes) {
  // The galleries behind, each with its own idea of a roof.
  brick(shapes, [-121.5, -81, 137, 151], 0, 14.5, RED, TRIM);
  block(shapes, RED, [-121.5, -81, 118, 137], 0, 10.5);
  block(shapes, PALE, [-121, -81.5, 118.5, 136.5], 10.5, 10.8);
  brick(shapes, [-120, -101, 119, 134], 10.8, 14.5, TRIM, TRIM);
  gable(shapes, [-99, -83, 121, 128], 10.8, 14.6, true, PALE, TRIM);
  gable(shapes, [-99, -83, 128, 135], 10.8, 14.6, true, PALE, TRIM);
  // The tall one is a pair of long gables with a strip of skylight in the valley.
  block(shapes, RED, [-121.5, -81, 97, 118], 0, 15);
  block(shapes, TRIM, [-121.9, -80.6, 96.7, 118.4], 15, 15.8);
  gable(shapes, [-121.5, -81, 97, 107.5], 15.8, 19.3, true, PALE, RED);
  gable(shapes, [-121.5, -81, 107.5, 118], 15.8, 19.3, true, PALE, RED);
  block(shapes, SKYLIGHT, [-121.5, -81, 106, 109], 15.8, 17.3);
  windows(shapes, -81, [99, 106], 1, 4, 11.4, 13.8);

  // The long front on the park, with the entrance standing out in the middle.
  brick(shapes, [-81, -67.6, 96.7, 158], 0, 9.6, RED, TRIM);
  brick(shapes, [-81, -65.2, 119.5, 135.5], 0, 10.8, RED, TRIM);
  windows(shapes, -65.2, [121.5, 133.5], 3, 2.3, 1, 7);
  windows(shapes, -67.6, [103, 118], 5, 2, 5, 6.8);
  windows(shapes, -67.6, [137, 152], 5, 2, 5, 6.8);
  windows(shapes, 158, [-80, -69], 2, 2, 2, 7, true);
  for (const [s0, s1] of [[98, 102], [103.5, 118], [122, 133], [137, 151], [152.5, 156.5]]) block(shapes, rgb("#c3ccca"), [-78, -71.5, s0, s1], s0 === 122 ? 11 : 9.8, s0 === 122 ? 11.8 : 10.6);
}

function addTemple(shapes: Shapes) {
  brick(shapes, [-116, -67.7, 20.3, 75], 0, 15, TAN, STONE, 1.6);
  block(shapes, STONE, [-116.2, -67.4, 20, 75.3], 5, 5.7);
  // Green glass set back on both wings, then the tall windowless middle.
  for (const [s0, s1] of [[22.5, 34], [63, 72.8]]) {
    block(shapes, COPPER, [-113, -70.5, s0, s1], 15.2, 18.6);
    block(shapes, ROOF, [-113.5, -70, s0 - 0.5, s1 + 0.5], 18.6, 19.2);
  }
  brick(shapes, [-121.5, -65.3, 33.2, 63.8], 0, 20.5, TAN, STONE, 1.6);
  brick(shapes, [-119, -70, 36.5, 60.5], 20.5, 28, TAN, STONE);
  // Somebody had to put all that machinery somewhere.
  block(shapes, rgb("#c97a5c"), [-98, -84, 46, 50.5], 28.2, 30.2);
  shapes.color = PALE;
  for (const s of [42, 47.5, 53]) shapes.turned(spot(-76.5, s), [[2, 28.2], [2, 30.6], [0.2, 30.8]], 14);

  // A row of columns over the park, in front of a dark porch.
  const front = new Axis(spot(-65.3, 63.8), spot(-65.3, 33.2));
  shapes.color = DARK;
  pane(shapes, front, front.length / 2, 21, 0.2, 10, 17.4);
  for (let i = 0; i < 8; i++) {
    const [x, y] = main.at(-64.8, 38.5 + i * 2.86, 0);
    shapes.color = STONE;
    shapes.turned([x, y], [[0.62, 10], [0.52, 17.4]], 8);
  }
  block(shapes, STONE, [-65.3, -63.9, 37, 60], 9.2, 10);
  windows(shapes, -67.7, [65, 74], 2, 1.5, 9, 12);
  windows(shapes, 75, [-114, -110], 1, 1.8, 8, 12, true);
}

/** Boxes of frosted glass, stacked a little out of line. */
function addPavilion(shapes: Shapes) {
  const glass = (color: string, box: Box, low: number, high: number, kind: Shapes["windows"]) => {
    shapes.color = rgb(color);
    shapes.windows = kind;
    shapes.prism(outline(main, ...box), low, high);
    shapes.windows = undefined;
    block(shapes, rgb("#ffffff"), [box[0] - 0.4, box[1] + 0.4, box[2] - 0.2, box[3] + 0.2], high, high + 0.7);
  };
  // The lobby stops short on the north side, for the walkway that goes through.
  glass("#eef6f4", [-108, -72, 79.4, 94], 0, 9, "lobby");
  glass("#ffffff", [-108, -76.5, 94, 96.6], 0, 11.5, "frosted");
  glass("#ffffff", [-108, -74.8, 75.4, 96.6], 11.5, 20.5, "frosted");
  glass("#ffffff", [-105, -80, 78, 93], 21.2, 25, "frosted");
  // The railing of the balcony over the door.
  shapes.color = rgb("#8fa7ab");
  shapes.newPart();
  for (const [a, b] of [[[-74.8, 93.5], [-72.4, 93.5]], [[-72.4, 93.5], [-72.4, 80]], [[-72.4, 80], [-74.8, 80]]]) shapes.beam(main.at(a[0], a[1], 10.8), main.at(b[0], b[1], 10.8), 0.25);
  shapes.color = DARK;
  pane(shapes, new Axis(spot(-72, 94), spot(-72, 79.4)), 4.2, 3.4, 0.15, 0.2, 3.6);
}

export const artMuseum: Landmark = {
  add: (shapes) => {
    addBrickFront(shapes);
    addTemple(shapes);
    addPavilion(shapes);
  },
  replaces,
  clearings: [
    ...[36, 60, 86, 110, 138].map((s) => ({ from: spot(-105, s), to: spot(-82, s), reach: 16 })),
    { from: spot(-68, 84), to: spot(-58, 88), reach: 8 },
  ],
};
