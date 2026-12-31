// Salmon Street Springs, the steps down to the river, and the Portland Spirit tied up
// below them. The water itself moves, so it's in src/traffic/fountain.ts.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { addGangway, addPile } from "./docks";
import { PAVING, RIVER, addWall } from "./harborWall";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

/** The middle of the fountain, and how far out its paving goes. */
export const fountain = { at: [-164, 537] as Flat, radius: 9.5 };

const WHITE = rgb("#fdfcf8");
const NAVY = rgb("#2f4d7a");
const GLASS = rgb("#3d5268");
const TEAL = rgb("#3fa9ad");
const STONE = rgb("#ddd3c0");
const RISER = rgb("#a99e8c");

function addBasin(shapes: Shapes) {
  const [x, y] = fountain.at;
  const spot = (radius: number, turn: number, z: number): Vec => [x + Math.cos(turn) * radius, y + Math.sin(turn) * radius, z];
  const disc = (radius: number, color: string, z: number) => {
    shapes.color = rgb(color);
    shapes.polygon(Array.from({ length: 28 }, (_, i) => spot(radius, (i / 28) * Math.PI * 2, z)), true);
  };
  shapes.ownInk = true;
  disc(fountain.radius, "#a8644c", 0.1);
  // Paler stripes, like the spokes of a wheel.
  shapes.color = rgb("#d9b99c");
  shapes.newPart();
  for (let i = 0; i < 16; i++) {
    const turn = (i / 16) * Math.PI * 2;
    shapes.polygon([spot(4, turn - 0.05, 0.2), spot(fountain.radius, turn - 0.05, 0.2), spot(fountain.radius, turn + 0.05, 0.2), spot(4, turn + 0.05, 0.2)]);
  }
  disc(6.4, "#7f5346", 0.25);
  disc(3.2, "#bcd9dd", 0.35);
  shapes.ownInk = false;
}

// Half circles of steps around a landing. They go down below the park, as the wall does.
const MIDDLE: Flat = [-119.2, 553.7];
const NORTH = Math.atan2(-0.944, 0.329);
const RINGS = [17, 14.4, 11.8, 9.2, 6.6];
const STEP = 0.9;
const LANDING = -STEP * RINGS.length;

function addSteps(shapes: Shapes) {
  const parts = 16;
  // From north, around the land side, to south.
  const spot = (radius: number, i: number, z: number): Vec => {
    const turn = NORTH - (i / parts) * Math.PI;
    return [MIDDLE[0] + Math.cos(turn) * radius, MIDDLE[1] + Math.sin(turn) * radius, z];
  };
  const flat = (radius: number, i: number) => spot(radius, i, 0).slice(0, 2) as Flat;
  RINGS.forEach((radius, ring) => {
    const [high, low, inner] = [-STEP * ring, -STEP * (ring + 1), RINGS[ring + 1] ?? 0];
    shapes.color = RISER;
    shapes.newPart();
    for (let i = 0; i < parts; i++) shapes.polygon([spot(radius, i + 1, high), spot(radius, i, high), spot(radius, i, low), spot(radius, i + 1, low)]);
    shapes.color = STONE;
    shapes.newPart();
    for (let i = 0; i < parts; i++) shapes.polygon([spot(radius, i, low), spot(radius, i + 1, low), spot(inner, i + 1, low), spot(inner, i, low)]);
    if (!inner) return;
    addWall(shapes, flat(radius, 0), flat(inner, 0), low);
    addWall(shapes, flat(inner, parts), flat(radius, parts), low);
  });
  // The plaza between the steps and the fountain, and all around the fountain.
  const plaza = (i: number): Vec => {
    const turn = -1.45 + (i / parts) * 2.9;
    return [fountain.at[0] + Math.cos(turn) * 16, fountain.at[1] + Math.sin(turn) * 16, 0.05];
  };
  shapes.ownInk = true;
  shapes.color = PAVING;
  shapes.newPart();
  shapes.polygon(Array.from({ length: 28 }, (_, i): Vec => [fountain.at[0] + Math.cos((i / 28) * Math.PI * 2) * 16, fountain.at[1] + Math.sin((i / 28) * Math.PI * 2) * 16, 0.05]));
  for (let i = 0; i < parts; i++) shapes.polygon([plaza(i), spot(RINGS[0], i, 0.05), spot(RINGS[0], i + 1, 0.05), plaza(i + 1)]);
  shapes.ownInk = false;
  // The landing sticks out past the wall a little.
  shapes.color = STONE;
  shapes.prism([[-117, 547.4], [-112.6, 548.7], [-116.8, 562.1], [-121.4, 560.8]], RIVER, LANDING);
}

const boat = new Axis([-87, 508], [-107, 551]); // From the stern to the bow. The wall is on its right.

function addSpirit(shapes: Shapes) {
  const half: Flat[] = [[0, 4.6], [30, 4.8], [39, 3.6], [45, 1.6], [48, 0.2]];
  const hull = (more: number, z: number): Vec[] => {
    const side = (way: number) => half.map(([t, s]) => boat.at(t + (t > 38 ? more : 0), way * (s + more), z));
    return [...side(-1), ...side(1).reverse()];
  };
  shapes.color = NAVY;
  shapes.loft([hull(-0.9, RIVER), hull(-0.1, RIVER + 1.8)]);
  shapes.color = WHITE;
  shapes.loft([hull(-0.1, RIVER + 1.8), hull(0.5, RIVER + 3.4)]);
  shapes.polygon(hull(0.5, RIVER + 3.4), true);
  const story = (t0: number, t1: number, wide: number, low: number) => {
    const high = low + 3;
    shapes.color = WHITE;
    shapes.prism(outline(boat, t0, t1, -wide, wide), low, high);
    shapes.color = GLASS;
    const windows = Math.floor((t1 - t0 - 1) / 3.6);
    for (let i = 0; i < windows; i++) pane(shapes, boat, t0 + ((i + 0.5) / windows) * (t1 - t0), 2.6, -wide - 0.1, low + 0.9, high - 0.6);
    const front = new Axis(boat.at(t1, -wide, 0).slice(0, 2) as Flat, boat.at(t1, wide, 0).slice(0, 2) as Flat);
    pane(shapes, front, front.length / 2, front.length * 0.8, -0.1, low + 0.9, high - 0.6);
    // The deck above, with a blue edge.
    shapes.color = NAVY;
    shapes.prism(outline(boat, t0 - 1.2, t1 + 1, -wide - 0.5, wide + 0.5), high, high + 0.35);
    shapes.color = WHITE;
    shapes.prism(outline(boat, t0 - 1, t1 + 0.8, -wide - 0.3, wide + 0.3), high + 0.35, high + 0.6);
  };
  story(2, 37, 4.2, RIVER + 3.4);
  story(3, 33, 3.9, RIVER + 7);
  story(22, 29, 2.6, RIVER + 10.6);
  shapes.color = WHITE;
  shapes.prism(outline(boat, 11, 14, -1.2, 1.2), RIVER + 10.6, RIVER + 13.4, 0.8);
  shapes.color = GLASS;
  shapes.newPart();
  shapes.beam(boat.at(24, 0, RIVER + 14), boat.at(23, 0, RIVER + 18), 0.35);
}

function addDock(shapes: Shapes) {
  // A float along the foot of the wall, and the long blue-green ramp down to it.
  shapes.color = rgb("#ded6c8");
  shapes.prism([[-100.5, 508], [-96, 509.6], [-108.4, 545], [-112.9, 543.4]], RIVER, RIVER + 1.2);
  addGangway(shapes, [-102.5, 514], [-114, 547], RIVER + 1.3, LANDING + 0.3);
  shapes.color = TEAL;
  shapes.newPart();
  const ramp = new Axis([-102.5, 514], [-114, 547]);
  for (const side of [-1.5, 1.5]) shapes.beam(ramp.at(0, side, RIVER + 3.1), ramp.at(ramp.length, side, LANDING + 2.1), 0.5);
  for (const pile of [[-97, 507], [-110.4, 547.5]] as Flat[]) addPile(shapes, pile, 1.5);
}

function addSalmonSprings(shapes: Shapes) {
  addBasin(shapes);
  addSteps(shapes);
  addDock(shapes);
  addSpirit(shapes);
}

export const salmonSprings: Landmark = {
  add: addSalmonSprings,
  clearings: [
    { from: fountain.at, reach: 18 },
    { from: [-150, 555], to: [-128, 556], reach: 14 },
    { from: [-135, 572], reach: 10 },
  ],
};
