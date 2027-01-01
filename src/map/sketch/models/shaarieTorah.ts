// Congregation Shaarie Torah, in Northwest since 1965: a tall sanctuary with dark ribbed
// walls, held by a pale concrete frame that spreads its feet at the corners, and a low
// wing beside it. Laid out from aerial photos. The feet spread a little wider than life.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { addShrub } from "./kgw";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline } from "./Shapes";

const NAVY = rgb("#5b6c84");
const FRAME = rgb("#dccdb8");
const SHADE = rgb("#b5aea8");
const COPPER = rgb("#86b7a5");
const WHITE = rgb("#fbf9f3");
const WALL = rgb("#d5d2ce");
const GRAY = rgb("#aaa8a6");
const DARK = rgb("#4a5059");

const box = (x0: number, y0: number, x1: number, y1: number): Flat[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const [WEST, NORTH, EAST, SOUTH] = [-2413.6, -1020.8, -2389, -996.6];
const TOP = 14;
const BASE = 3;

// How the frame stands: how high, how wide each leg is, and how far it comes forward.
const LEG: [up: number, wide: number, out: number][] = [[0, 4.6, 3.2], [BASE, 3.5, 2.4], [6, 2.3, 1.6], [10, 1.5, 1], [TOP + 0.3, 1.1, 0.7]];

/** The concrete frame on one end: two legs that spread as they come down, and a beam between them. */
function addFrame(shapes: Shapes, wall: Axis) {
  const end = wall.length;
  for (const turn of [0, 1]) {
    // `across` is from the corner inward. Past the corner, the feet spread too.
    const at = (across: number, out: number, up: number) => wall.at(turn ? end - across : across, out, up);
    shapes.newPart();
    for (let i = 1; i < LEG.length; i++) {
      const [[low, wide0, out0], [high, wide1, out1]] = [LEG[i - 1], LEG[i]];
      const [past0, past1] = [out0 * 0.45, out1 * 0.45];
      const side = (color: number[], face: Vec[]) => {
        shapes.color = color;
        shapes.polygon(turn ? [...face].reverse() : face);
      };
      side(FRAME, [at(-past1, out1, high), at(wide1, out1, high), at(wide0, out0, low), at(-past0, out0, low)]);
      side(SHADE, [at(wide1, out1, high), at(wide1, -0.5, high), at(wide0, -0.5, low), at(wide0, out0, low)]);
      side(SHADE, [at(-past1, -1.6, high), at(-past1, out1, high), at(-past0, out0, low), at(-past0, -1.6, low)]);
    }
    const [high, wide, out] = LEG[LEG.length - 1];
    shapes.color = FRAME;
    shapes.polygon([at(-out * 0.45, -1.6, high), at(wide, -1.6, high), at(wide, out, high), at(-out * 0.45, out, high)], true);
  }
  shapes.color = FRAME;
  shapes.prism(outline(wall, 3, end - 3, -0.5, 1.9), 0.8, BASE);
  shapes.color = COPPER;
  shapes.prism(outline(wall, 3, end - 3, -0.5, 0.9), BASE, BASE + 0.35);
}

function addSanctuary(shapes: Shapes) {
  shapes.color = NAVY;
  shapes.windows = "ribbed";
  shapes.prism(box(WEST, NORTH, EAST, SOUTH), 0, TOP - 0.5);
  shapes.windows = undefined;
  shapes.color = COPPER;
  shapes.prism(box(WEST - 0.35, NORTH - 0.35, EAST + 0.35, SOUTH + 0.35), TOP - 0.5, TOP);
  shapes.color = WHITE;
  shapes.prism(box(WEST + 0.3, NORTH + 0.3, EAST - 0.3, SOUTH - 0.3), TOP, TOP + 0.15);
  addFrame(shapes, new Axis([EAST, SOUTH], [EAST, NORTH]));
  addFrame(shapes, new Axis([WEST, NORTH], [WEST, SOUTH]));
}

function addWing(shapes: Shapes) {
  // The low part in between, and the porch over the door.
  shapes.color = DARK;
  shapes.prism(box(-2416, -1031, -2393.2, NORTH), 0, 3.6);
  shapes.color = GRAY;
  shapes.prism(box(-2416.3, -1031, -2392.9, NORTH), 3.6, 4.2);
  shapes.prism(box(-2402, -1029.5, -2399.4, -1026.9), 4.2, 5.3);
  shapes.prism(box(-2397.4, -1029.5, -2395.8, -1026.9), 4.2, 5);
  shapes.color = FRAME;
  shapes.prism(box(-2393, -1029.4, -2388, -1025.2), 3, 3.6);
  for (const y of [-1029, -1025.9]) shapes.prism(box(-2388.9, y, -2388.3, y + 0.5), 0, 3);

  shapes.color = WALL;
  shapes.prism(box(-2432, -1046.6, -2393, -1030.9), 0, 4.9);
  shapes.color = COPPER;
  shapes.prism(box(-2432.3, -1046.9, -2392.7, -1030.6), 4.9, 5.3);
  shapes.color = WHITE;
  shapes.prism(box(-2431.8, -1046.4, -2393.2, -1031.1), 5.3, 5.4);

  // The walk up from the cars, between two low walls.
  shapes.color = rgb("#dccbb0");
  shapes.polygon([[-2388.2, -1031.6, 0.06], [-2381.6, -1031.6, 0.06], [-2381.6, -1023.6, 0.06], [-2388.2, -1023.6, 0.06]], true);
  shapes.color = FRAME;
  for (const y of [-1031.6, -1025.4]) shapes.prism(box(-2382.2, y, -2381.6, y + 1.8), 0, 1.5);
  for (const [x, y, r] of [[-2382.8, -1017, 1.3], [-2383, -1013.6, 1.1], [-2382.7, -1007, 1.4], [-2383, -1003.6, 1], [-2409, -992.8, 1.7], [-2404.6, -992.5, 1.3], [-2398, -992.8, 1.6]]) addShrub(shapes, [x, y], rgb(r > 1.2 ? "#9cba62" : "#b9c65c"), r);
}

export const shaarieTorah: Landmark = {
  add(shapes) {
    shapes.ownInk = true;
    addSanctuary(shapes);
    addWing(shapes);
    shapes.ownInk = false;
  },
  replaces: [{ at: [-2405, -1016], reach: 14 }],
  clearings: [
    { from: [-2410, -1008], to: [-2390, -1008], reach: 17 },
    { from: [-2382, -1040], to: [-2382, -992], reach: 9 },
    { from: [-2426, -1038], to: [-2395, -1038], reach: 9 },
    { from: [-2400, -988], to: [-2386, -988], reach: 9 },
  ],
};
