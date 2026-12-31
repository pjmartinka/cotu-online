// The Tree Farm, an office building with trees in buckets hung all over it, by the
// Morrison Bridge's ramp. Fewer, bigger trees than in life, and none on the two
// sides we never see but what sticks out over the roof's edge.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, pane } from "./Shapes";

const [WEST, NORTH, EAST, SOUTH] = [666.4, 340.2, 692.8, 366.4];
const TOP = 23;
const ACROSS = 7;
const FLOORS = 6;

const BLUE = rgb("#2b6db3");
const TEAL = rgb("#7fd3e0");
const YELLOW = rgb("#e6d27c");
const GLASS = rgb("#2f3b4c");
const BLIND = rgb("#c9cfcf");
const BUCKET = rgb("#c3cbd0");
const GREENS = ["#3f7a45", "#4f8c4a", "#356b42"].map(rgb);

function addTree(shapes: Shapes, at: Flat, up: number, look: number) {
  shapes.color = BUCKET;
  shapes.turned(at, [[0.55, up - 0.9], [0.95, up + 1]], 8);
  shapes.color = GREENS[look % GREENS.length];
  shapes.turned(at, [[0.4, up + 0.9], [1.1, up + 1.6], [0.95, up + 2.4], [0.01, up + 3.6]], 7);
}

/** One wall, checkered with windows and trees. The street is on the wall's left, less than 0. */
function addWall(shapes: Shapes, wall: Axis) {
  const [wide, high] = [wall.length / ACROSS, TOP / FLOORS];
  const leaf = (t: number, z: number, angle: number, long: number) => {
    const at = (far: number, side: number) => wall.at(t + Math.cos(angle) * far - Math.sin(angle) * side, -0.12, z + Math.sin(angle) * far + Math.cos(angle) * side);
    shapes.polygon([at(0.5, 0), at(long * 0.65, 0.62), at(long, 0), at(long * 0.65, -0.62)]);
  };
  for (let floor = 0; floor < FLOORS; floor++) {
    for (let i = 0; i < ACROSS; i++) {
      const [t, z] = [(i + 0.5) * wide, (floor + 0.5) * high];
      if ((floor + i) % 2) {
        shapes.color = GLASS;
        pane(shapes, wall, t, 2.5, -0.2, z - 1.15, z + 1.15);
        if ((floor * 5 + i * 3) % 4 > 1) continue;
        shapes.color = BLIND;
        pane(shapes, wall, t, 2.2, -0.3, z + 0.1, z + 1);
        continue;
      }
      // The mural's flowers open up around every tree.
      shapes.color = TEAL;
      shapes.newPart();
      for (const angle of [0.75, 1.5, 2.4, 3.9, 4.7, 5.5]) leaf(t, z, angle, 2.9);
      shapes.color = YELLOW;
      shapes.newPart();
      for (const angle of [0.1, 3.05]) leaf(t, z, angle, 1.9);
      if (floor) addTree(shapes, wall.at(t, -1.3, 0).slice(0, 2) as Flat, z - 1, floor + i);
    }
  }
}

function addTreeFarm(shapes: Shapes) {
  shapes.ownInk = true;
  shapes.color = BLUE;
  shapes.prism([[WEST, NORTH], [EAST, NORTH], [EAST, SOUTH], [WEST, SOUTH]], 0, TOP);
  shapes.color = rgb("#f6f5ef");
  shapes.prism([[WEST + 0.6, NORTH + 0.6], [EAST - 0.6, NORTH + 0.6], [EAST - 0.6, SOUTH - 0.6], [WEST + 0.6, SOUTH - 0.6]], TOP, TOP + 0.15);
  shapes.color = rgb("#c4c8ca");
  for (const [x, y, r] of [[678, 347.5, 1.8], [671.5, 352, 1], [687, 352, 1], [673, 360, 1.3]]) shapes.prism([[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], TOP, TOP + 1.6);
  addWall(shapes, new Axis([EAST, SOUTH], [WEST, SOUTH]));
  addWall(shapes, new Axis([EAST, NORTH], [EAST, SOUTH]));
  for (const i of [0, 1, 2]) {
    addTree(shapes, [WEST + 4 + i * 8, NORTH - 1.3], TOP - 2.6, i);
    addTree(shapes, [WEST - 1.3, NORTH + 6 + i * 8], TOP - 2.6, i + 1);
  }
  shapes.ownInk = false;
}

export const treeFarm: Landmark = {
  add: addTreeFarm,
  replaces: [{ at: [679.4, 353], reach: 8 }],
  clearings: [{ from: [670, 371], to: [698, 376], reach: 8 }, { from: [698, 345], to: [698, 376], reach: 8 }],
};
