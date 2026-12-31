// Revolution Hall, in the old Washington High School, with the bar on its roof. The
// field next door is where the dogs are (see Pet.ts).
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const BRICK = rgb("#c4614f");
const STONE = rgb("#ecdcc4");
const ROOF = rgb("#e6e6e2");
const DARK = rgb("#3d4653");
const TOP = 17.5;

const south = new Axis([1511, 165], [1461, 165]);
const east = new Axis([1511, 109], [1511, 165]);

/** A wall with groups of tall windows between brick piers. The street is on its left, less than 0. */
function addWall(shapes: Shapes, wall: Axis, groups: number[], piers: number[]) {
  for (const t of piers) {
    shapes.color = BRICK;
    shapes.prism(outline(wall, t - 1.3, t + 1.3, -0.9, 0), 0, TOP - 0.6);
  }
  for (const t of groups) {
    for (let floor = 0; floor < 4; floor++) {
      const low = 1.4 + floor * 3.9;
      shapes.color = DARK;
      pane(shapes, wall, t, 6, -0.15, low, low + 2.4);
      shapes.color = STONE;
      shapes.newPart();
      for (const s of [-1.5, 0, 1.5]) shapes.beam(wall.at(t + s, -0.25, low), wall.at(t + s, -0.25, low + 2.4), 0.3);
      shapes.beam(wall.at(t - 3.2, -0.25, low - 0.2), wall.at(t + 3.2, -0.25, low - 0.2), 0.4);
    }
  }
  // The stone band under the roof.
  shapes.color = STONE;
  shapes.prism(outline(wall, 0, wall.length, -0.7, 0), TOP - 1.7, TOP - 1);
}

function addUmbrella(shapes: Shapes, [x, y]: Flat, colors: [string, string]) {
  shapes.color = rgb("#6b5a4c");
  shapes.newPart();
  shapes.beam([x, y, TOP + 1], [x, y, TOP + 5], 0.3);
  const rim = (k: number): Vec => [x + Math.cos((k / 8) * Math.PI * 2) * 2.5, y + Math.sin((k / 8) * Math.PI * 2) * 2.5, TOP + 4.2];
  for (let k = 0; k < 8; k++) {
    shapes.color = rgb(colors[k % 2]);
    shapes.polygon([[x, y, TOP + 5.7], rim(k), rim(k + 1)]);
  }
}

function addRoofBar(shapes: Shapes) {
  const [x0, x1, y0, y1] = [1469, 1503, 150, 161];
  shapes.color = rgb("#c98f5e");
  shapes.prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], TOP, TOP + 1);
  shapes.color = rgb("#a8713f");
  shapes.newPart();
  for (let y = y0 + 2.2; y < y1; y += 2.2) shapes.beam([x0, y, TOP + 1.05], [x1, y, TOP + 1.05], 0.15);
  // The bar itself.
  shapes.color = rgb("#4f7f86");
  shapes.prism([[1503, 150], [1509, 150], [1509, 158], [1503, 158]], TOP, TOP + 4.4);
  shapes.color = rgb("#f4c763");
  pane(shapes, new Axis([1509, 158], [1503, 158]), 3, 4, -0.15, TOP + 1.9, TOP + 3.5);
  addUmbrella(shapes, [1473.5, 155], ["#e0633f", "#fbf3e2"]);
  addUmbrella(shapes, [1482, 157], ["#f0b13f", "#fbf3e2"]);
  addUmbrella(shapes, [1490.5, 154.5], ["#e0633f", "#fbf3e2"]);
  addUmbrella(shapes, [1498, 157.5], ["#f0b13f", "#fbf3e2"]);
  // Railing, and strings of lights over it.
  shapes.color = rgb("#59616b");
  shapes.newPart();
  const rail: Flat[] = [[x0, y0], [x0, y1], [x1, y1]];
  for (let i = 1; i < rail.length; i++) shapes.beam([...rail[i - 1], TOP + 2.2], [...rail[i], TOP + 2.2], 0.22);
  const posts = [0, 1, 2, 3, 4].map((i): Vec => [x0 + ((x1 - x0) * i) / 4, y1, TOP + 6.2]);
  for (const [x, y, z] of posts) shapes.beam([x, y, TOP + 1], [x, y, z], 0.25);
  shapes.color = rgb("#ffd76a");
  shapes.newPart();
  for (let i = 1; i < posts.length; i++) {
    for (let k = 0.5; k < 7; k++) {
      const t = k / 7;
      const [x, z] = [posts[i - 1][0] + (posts[i][0] - posts[i - 1][0]) * t, TOP + 6.2 - Math.sin(t * Math.PI) * 1.3];
      shapes.beam([x - 0.2, y1, z], [x + 0.2, y1, z], 0.6);
    }
  }
}

function addRevolutionHall(shapes: Shapes) {
  shapes.ownInk = true;
  shapes.color = BRICK;
  shapes.prism([[1461, 109], [1511, 109], [1511, 165], [1461, 165]], 0, TOP - 0.3);
  shapes.prism([[1457.8, 129.7], [1461, 129.7], [1461, 144.3], [1457.8, 144.3]], 0, TOP - 0.3);
  shapes.color = STONE;
  shapes.prism([[1460.6, 108.6], [1511.4, 108.6], [1511.4, 165.4], [1460.6, 165.4]], TOP - 0.6, TOP);
  shapes.color = ROOF;
  shapes.prism([[1462, 110], [1510, 110], [1510, 164], [1462, 164]], TOP, TOP + 0.15);
  // The roof of the hall itself, and the machines around it.
  const hall = new Axis([1490, 128], [1490, 146]);
  shapes.color = rgb("#f8f8f5");
  shapes.prism(outline(hall, 0, hall.length, -9, 9), TOP, TOP + 2);
  const at = (t: number, side: number): Vec => hall.at(t, side, TOP + 2);
  const [from, to] = [hall.at(0, 0, TOP + 5), hall.at(hall.length, 0, TOP + 5)];
  shapes.polygon([to, from, at(0, 9), at(hall.length, 9)], true);
  shapes.polygon([from, to, at(hall.length, -9), at(0, -9)], true);
  shapes.polygon([to, at(hall.length, 9), at(hall.length, -9)], true);
  shapes.color = rgb("#b5babd");
  for (const [x, y, r] of [[1468, 116, 1.6], [1473, 121, 2], [1486, 117, 1.8], [1504, 134, 1.8], [1504, 121, 1.4]]) shapes.prism([[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], TOP, TOP + 2);

  addWall(shapes, south, [6, 16.5, 33.5, 44], [1.3, 11.2, 21.8, 28.2, 38.8, 48.7]);
  addWall(shapes, east, [7, 18, 28, 38, 49], [1.3, 12.5, 23, 33, 43.5, 54.7]);
  // The stair tower over the front door.
  shapes.color = BRICK;
  shapes.prism(outline(south, 22.6, 27.4, -2, 0), 0, TOP + 1.6);
  shapes.color = STONE;
  shapes.prism(outline(south, 22.3, 27.7, -2.3, 0), TOP + 1.6, TOP + 2.2);
  pane(shapes, south, 25, 2.6, -2.15, TOP - 6, TOP - 1);
  pane(shapes, south, 25, 3.4, -2.15, 0, 4);
  shapes.color = DARK;
  pane(shapes, south, 25, 2.4, -2.3, 0, 3.3);
  addRoofBar(shapes);
  shapes.ownInk = false;
}

export const revolutionHall: Landmark = {
  add: addRevolutionHall,
  replaces: [{ at: [1486, 137], reach: 14 }],
  clearings: [{ from: [1466, 172], to: [1508, 180], reach: 9 }, { from: [1406, 130], to: [1406, 205], reach: 30 }, { from: [1446, 185], to: [1446, 215], reach: 14 }],
};
