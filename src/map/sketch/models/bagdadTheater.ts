// The Bagdad Theater, on the corner of Hawthorne and 37th. In life its signs look north
// and west, away from us. Here they're turned around, and the marquee hangs higher, so it
// clears the building. The faces of the signs, which light up at night, are in
// src/traffic/bagdadSign.ts. The boards behind them are here.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Face, Landmark } from "./landmark";
import { arch } from "./schnitz";
import { Axis, type Shapes, type Vec, pane } from "./Shapes";

const STUCCO = rgb("#ecdcb8");
const SHADE = rgb("#d9c69e");
const ROOF = rgb("#d6d8d6");
const CLAY = rgb("#bf6a50");
const TRIM = rgb("#8f4a3e");
const DARK = rgb("#4a4650");
const RED = rgb("#a8382f");
const SLATE = rgb("#7e8d9c");
const GREEN = rgb("#3f7a68");

/** In meters. The blade and its onion are about half again their real size. */
export const SIGN = {
  blade: { low: 9.6, top: 22.6 },
  onion: { low: 22.2, top: 27.8 },
  board: { low: 6.4, top: 11.2 },
};
/** The edge where the red and the gray side of the blade meet. */
const NOSE: Flat = [3546.4, 919];
const from = (x: number, y: number): Flat => [NOSE[0] + x, NOSE[1] + y];
const BOARD_Y = 926.2;
export const FACES = {
  red: { from: from(-3.1, 0.45), to: NOSE },
  gray: { from: NOSE, to: from(1.15, -2.1) },
  onion: { from: from(-1.7, 1), to: from(1.7, -0.8) },
  board: { from: [3540.9, BOARD_Y], to: [3548.3, BOARD_Y] },
} satisfies Record<string, Face>;
/** On the sidewalk, under the marquee. */
export const UNDER: Flat = [3544.5, 926.5];

const box = (x0: number, y0: number, x1: number, y1: number): Flat[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
type Sides = [x0: number, y0: number, x1: number, y1: number];

function block(shapes: Shapes, color: number[], sides: Sides, low: number, high: number) {
  shapes.color = color;
  shapes.prism(box(...sides), low, high);
}

/** Clay tiles over a box: a slope up from each side to a smaller flat part, or a ridge. */
function tiles(shapes: Shapes, [x0, y0, x1, y1]: Sides, low: number, [u0, v0, u1, v1]: Sides, high: number) {
  const outer: Vec[] = [[x0, y0, low], [x1, y0, low], [x1, y1, low], [x0, y1, low]];
  const inner: Vec[] = [[u0, v0, high], [u1, v0, high], [u1, v1, high], [u0, v1, high]];
  shapes.color = CLAY;
  shapes.newPart();
  for (let i = 0; i < 4; i++) shapes.polygon([outer[i], outer[(i + 1) % 4], inner[(i + 1) % 4], inner[i]], true);
  // The dark edge under them.
  shapes.color = TRIM;
  shapes.prism(box(x0, y0, x1, y1), low - 0.35, low - 0.02);
}

function addBuilding(shapes: Shapes) {
  // The auditorium. Tiles go around the front of it, and down the west side.
  const [WALL, DECK] = [11.4, 14];
  block(shapes, STUCCO, [3553.4, 915.8, 3576.6, 959], 0, WALL);
  block(shapes, STUCCO, [3558, 921.5, 3576.2, 958.9], WALL, DECK);
  block(shapes, ROOF, [3558.5, 922, 3575.7, 958.4], DECK, DECK + 0.1);
  tiles(shapes, [3552.6, 915, 3577.4, 937], WALL + 0.35, [3558, 921.5, 3571.5, 936.5], DECK + 0.12);
  block(shapes, ROOF, [3558.5, 922, 3571, 937], DECK + 0.1, DECK + 0.2);
  shapes.color = CLAY;
  shapes.polygon([[3558, 936, DECK], [3558, 957, DECK], [3552.6, 957, WALL + 0.35], [3552.6, 936, WALL + 0.35]], true);
  for (const [x, y] of [[3563.5, 936], [3567, 936]]) {
    shapes.color = CLAY;
    shapes.turned([x, y], [[0.9, DECK], [0.9, DECK + 1], [1.2, DECK + 1.1], [0.01, DECK + 1.7]], 10);
  }
  block(shapes, rgb("#eceeee"), [3560.5, 941, 3564, 944.5], DECK, DECK + 1.7);

  // Everything that sticks out along 37th.
  block(shapes, STUCCO, [3546, 915.8, 3553.4, 925.4], 0, 7.4);
  tiles(shapes, [3545.3, 915, 3553.5, 926], 7.75, [3549.6, 919.5, 3553.4, 921.5], 10);
  block(shapes, STUCCO, [3548.6, 925.4, 3553.4, 933], 0, 6.6);
  block(shapes, STUCCO, [3548.6, 933, 3553.4, 943], 0, 5);
  tiles(shapes, [3548, 933, 3553.4, 943], 5.35, [3553.3, 933, 3553.4, 943], 7);
  block(shapes, STUCCO, [3548.4, 943, 3553.4, 959], 0, 6.8);
  tiles(shapes, [3547.8, 943, 3553.5, 949.5], 7.15, [3551.5, 945, 3553.4, 947.5], 9);

  // And the corner on the other side.
  block(shapes, STUCCO, [3576.6, 949.5, 3580.4, 959], 0, 7.4);
  tiles(shapes, [3576.6, 949, 3581, 958.9], 7.75, [3576.6, 949, 3576.8, 958.9], 9.6);

  // The stage, five stories of hardly anything, with a chimney.
  const TOP = 17.6;
  block(shapes, STUCCO, [3548.4, 958.9, 3576.8, 966.4], 0, TOP);
  block(shapes, ROOF, [3549, 959.5, 3576.2, 965.8], TOP, TOP + 0.1);
  block(shapes, STUCCO, [3549.4, 959, 3551.6, 961.2], TOP, TOP + 3.2);
  shapes.color = CLAY;
  shapes.prism(box(3549.1, 958.7, 3551.9, 961.5), TOP + 3.2, TOP + 4.1, 0.6);
  block(shapes, STUCCO, [3576.8, 958.9, 3580.9, 966.4], 0, 4.6);

  const south = new Axis([3548.4, 966.4], [3576.8, 966.4]);
  // Flat piers, a little tiled ledge on wooden brackets, and the door to the Back Stage Bar.
  for (const t of [0.5, 7.4, 14.2, 21, 27.9]) block(shapes, SHADE, [3548.4 + t - 0.45, 966.4, 3548.4 + t + 0.45, 966.75], 0, TOP - 1.2);
  shapes.color = CLAY;
  shapes.newPart();
  shapes.polygon([[3548, 966.4, TOP - 0.3], [3577.2, 966.4, TOP - 0.3], [3577.2, 967.5, TOP - 1], [3548, 967.5, TOP - 1]], true);
  shapes.color = TRIM;
  shapes.polygon([[3548, 967.5, TOP - 1], [3577.2, 967.5, TOP - 1], [3577.2, 967.5, TOP - 1.4], [3548, 967.5, TOP - 1.4]], true);
  shapes.color = DARK;
  for (const t of [4, 17.6]) for (const low of [8, 12]) pane(shapes, south, t, 1.2, 0.12, low, low + 2);
  arch(shapes, south, 10.8, 2.6, 0.12, 0, 3.6);
  for (const t of [4, 17.6, 24.4]) arch(shapes, south, t, 1.6, 0.12, 1, 3.4);
  const east = new Axis([3576.6, 949], [3576.6, 915.8]);
  for (let t = 4; t < 32; t += 5.6) pane(shapes, east, t, 1.3, 0.12, 8, 9.8);
}

function addSigns(shapes: Shapes) {
  const { blade, board } = SIGN;
  // The marquee wraps around the corner.
  block(shapes, GREEN, [3540.9, 914.5, 3546, BOARD_Y - 0.1], board.low + 0.1, board.top - 0.9);
  block(shapes, GREEN, [3546, 925.5, 3548.3, BOARD_Y - 0.1], board.low + 0.1, board.top - 0.9);
  block(shapes, GREEN, [3544.5, 911.2, 3554, 915.7], board.low + 0.1, board.top - 1.4);

  // The blade: two sides in front, and narrower at the foot on the red one.
  const { red, gray } = FACES;
  const back = from(-1.2, -2.6);
  const ring = (reach: number, z: number): Vec[] => [[back[0], back[1], z], [gray.to[0], gray.to[1], z], [NOSE[0], NOSE[1], z], [NOSE[0] + (red.from[0] - NOSE[0]) * reach, NOSE[1] + (red.from[1] - NOSE[1]) * reach, z]];
  const top = ring(0.97, blade.top - 0.15);
  shapes.color = RED;
  shapes.loft([ring(0.66, blade.low + 0.15), top]);
  shapes.polygon(top, true);
  shapes.color = SLATE;
  shapes.newPart();
  shapes.beam([gray.to[0], gray.to[1], blade.top - 5], [3554, 919, 12.3], 0.25);
}

export const bagdadTheater: Landmark = {
  add: (shapes) => {
    addBuilding(shapes);
    addSigns(shapes);
  },
  replaces: ([[3551, 953.5], [3551, 937.3], [3562.5, 936.3], [3565, 919.5], [3562.6, 962.6]] as Flat[]).map((at) => ({ at, reach: 3.5 })),
  clearings: [{ from: [3544, 912], to: [3545, 948], reach: 7 }],
};
