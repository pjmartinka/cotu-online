// The Grant Street Pier on Vancouver's waterfront: a wooden triangle with a hole in it, out
// over the Columbia with nothing under it, hung from one leaning mast. Traced from aerial
// photos. Like the real one, four cables hold up each side and two sets of four pull the
// other way. The mast is a bit taller and fatter than life, and so are the cables.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline } from "./Shapes";

const WOOD = rgb("#c49a78");
const CONCRETE = rgb("#eeece6");
const SHADOW = rgb("#aab4b8");
const STEEL = rgb("#fbfbf8");
const CABLE = rgb("#98a3ac");
const ROCKS = rgb("#c7c3ba");
const WATER = rgb("#a5d6e3");

// The deck is level with the ground, since that's where people walk. It's thick, and its
// edges go down below zero, so it looks like it's up above the river.
const DECK = 0.12;
const UNDER = -2.2;

const WEST: Flat = [-774.5, -11534.5]; // Where each leg comes ashore.
const EAST: Flat = [-743.5, -11521];
const TIP_WEST: Flat = [-788.5, -11513];
const TIP_EAST: Flat = [-786, -11508.2];
const HOLE: [shore: Flat, east: Flat, tip: Flat] = [[-771.7, -11528.8], [-759.5, -11519.7], [-778.2, -11514.5]];

const MAST: Flat = [-760.5, -11527];
const MAST_TOP: Vec = [-769.4, -11521.4, 26];
/** The two concrete blocks on shore that the mast leans away from. */
const ANCHORS: Flat[] = [[-748, -11524.4], [-757.7, -11539.6]];

const between = (a: Flat, b: Flat, t: number): Flat => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const onMast = (t: number): Vec => [...between(MAST, [MAST_TOP[0], MAST_TOP[1]], t), MAST_TOP[2] * t];

function addDeck(shapes: Shapes) {
  const [shore, east, tip] = HOLE;
  // What's under the hole: river on one side, rocks on the other.
  const down = (p: Flat): Vec => [...p, UNDER];
  shapes.color = WATER;
  shapes.polygon([down(shore), down(east), down(tip)], true);
  shapes.color = ROCKS;
  shapes.polygon([down(shore), down(east), down(between(east, tip, 0.45)), down(between(shore, tip, 0.4))], true);

  const up = (p: Flat): Vec => [...p, DECK];
  shapes.color = WOOD;
  shapes.newPart();
  shapes.polygon([up(WEST), up(shore), up(tip), up(TIP_WEST)]);
  shapes.polygon([up(TIP_WEST), up(tip), up(TIP_EAST)]);
  shapes.polygon([up(tip), up(east), up([-757, -11521.6]), up([-743.5, -11524]), up(EAST), up(TIP_EAST)]);
  shapes.polygon([up(WEST), up([-768.5, -11531.8]), up([-756, -11522.4]), up(east), up(shore)]);
  const edge = (a: Flat, b: Flat) => {
    shapes.color = CONCRETE;
    shapes.polygon([up(a), up(b), down(b), down(a)], true);
  };
  edge(WEST, TIP_WEST);
  edge(TIP_WEST, TIP_EAST);
  edge(TIP_EAST, EAST);
  edge(shore, east);
  edge(east, tip);
  edge(tip, shore);

  // Ribs along the side we see, and the railing all the way round.
  const front = new Axis(TIP_EAST, EAST);
  shapes.color = SHADOW;
  const ribs = 15;
  for (let i = 0; i < ribs; i++) {
    const [a, b] = [((i + 0.18) / ribs) * front.length, ((i + 0.9) / ribs) * front.length];
    shapes.polygon([front.at(a, 0.06, -0.6), front.at(b, 0.06, -0.6), front.at(b, 0.06, -1.8), front.at(a, 0.06, -1.8)], true);
  }
  for (const [a, b] of [[WEST, TIP_WEST], [TIP_WEST, TIP_EAST], [TIP_EAST, EAST], [shore, east], [east, tip], [tip, shore]]) {
    const line = new Axis(a, b);
    shapes.color = CABLE;
    shapes.newPart();
    shapes.beam(line.at(0, 0, 1.25), line.at(line.length, 0, 1.25), 0.14);
    const posts = Math.round(line.length / 3.5);
    for (let i = 0; i <= posts; i++) shapes.beam(line.at((i / posts) * line.length, 0, DECK), line.at((i / posts) * line.length, 0, 1.25), 0.12);
  }
}

function addMast(shapes: Shapes) {
  shapes.color = STEEL;
  const ring = ([x, y, z]: Vec, r: number) => Array.from({ length: 10 }, (_, i): Vec => [x + Math.cos((i / 5) * Math.PI) * r, y + Math.sin((i / 5) * Math.PI) * r, z]);
  shapes.loft([ring(onMast(0), 0.5), ring(onMast(0.15), 0.72), ring(onMast(0.75), 0.68), ring(onMast(1), 0.42)]);
  shapes.polygon(ring(onMast(1), 0.42), true);

  shapes.color = CABLE;
  const stay = (from: Vec, to: Vec) => {
    shapes.newPart();
    shapes.beam(from, to, 0.13);
  };
  // The farther out a cable goes, the higher up it starts.
  for (let i = 0; i < 4; i++) {
    const t = 0.34 + i * 0.205;
    const high = onMast(0.66 + i * 0.1);
    stay(high, [...between(WEST, TIP_WEST, t), DECK + 0.3]);
    stay(high, [...between(EAST, TIP_EAST, 0.28 + t * 0.72), DECK + 0.3]);
  }
  for (const spot of ANCHORS) {
    const away = new Axis(spot, MAST);
    for (let i = 0; i < 4; i++) stay(onMast(0.66 + i * 0.1), away.at(1.6, 0, 3.2));
    // A slab of white concrete, leaning back against the pull.
    shapes.color = CONCRETE;
    shapes.loft([outline(away, -1.6, 1.4, -0.9, 0.9), outline(away, 0.6, 2.2, -0.6, 0.6)].map((corners, i) => corners.map(([x, y]): Vec => [x, y, i * 3.4])));
    shapes.polygon(outline(away, 0.6, 2.2, -0.6, 0.6).map(([x, y]): Vec => [x, y, 3.4]), true);
    shapes.color = CABLE;
  }
}

export const grantStreetPier: Landmark = {
  add(shapes) {
    shapes.ownInk = true;
    addDeck(shapes);
    addMast(shapes);
    shapes.ownInk = false;
  },
  clearings: [{ from: [-780, -11514], to: [-756, -11528], reach: 16 }],
};
