// The printers' shop by the freeway, whose back wall is a row of giant color chips.
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, outline } from "./Shapes";

const replaces: Landmark["replaces"] = [
  { at: [3494.65, -1597.9], reach: 2 },
  { at: [3541.2, -1592], reach: 2 },
];
const clearings: Landmark["clearings"] = [{ from: [3462, -1572], to: [3530, -1549], reach: 13 }];
const CHIPS = ["#f2c230", "#f7941e", "#f15a29", "#e0263c", "#e0218a", "#f07cb5", "#8b5bb5", "#1f7fd1", "#62cbe8", "#119f63", "#35c04d"];

const NAME = "OREGON SCREEN IMPRESSIONS";
// Each stroke of the pen as a string of corners, across then up.
const LETTERS: Record<string, string[]> = {
  O: ["0002222000"], R: ["0002222101", "1120"], E: ["22020020", "0111"], G: ["220200202111"], N: ["00022022"],
  S: ["220201212000"], C: ["22020020"], I: ["1012"], M: ["0002112220"], P: ["0002222101"],
};

function addPantoneWall(shapes: Shapes) {
  const wall = new Axis([3467.3, -1583.9], [3522, -1565.1]);
  const TOP = 10; // About twice what it really is.
  const face = (t0: number, t1: number, low: number, high: number, out: number, color: string) => {
    shapes.color = rgb(color);
    shapes.polygon([wall.at(t0, out, high), wall.at(t1, out, high), wall.at(t1, out, low), wall.at(t0, out, low)], true);
  };
  shapes.color = rgb("#dcdcd8");
  shapes.prism([[3467.3, -1614.4], [3471.9, -1614.4], [3471.9, -1630.7], [3514.9, -1630.7], [3514.9, -1621.1], [3522, -1621.1], [3522, -1565.1], [3467.3, -1583.9]], 0, TOP);
  face(0, wall.length, TOP - 1.7, TOP, 0.15, "#2b2b33");
  shapes.color = rgb("#ffffff");
  [...NAME].forEach((letter, i) => {
    const at = ([x, y]: string) => wall.at(2.4 + i * 2.05 + Number(x) * 0.62, 0.3, TOP - 1.35 + Number(y) * 0.5);
    for (const stroke of LETTERS[letter] ?? []) for (let k = 2; k < stroke.length; k += 2) shapes.beam(at(stroke.slice(k - 2)), at(stroke.slice(k)), 0.26);
  });
  const each = wall.length / CHIPS.length;
  CHIPS.forEach((color, i) => {
    const [t0, t1] = [i * each + 0.25, (i + 1) * each - 0.25];
    face(t0, t1, 0.4, TOP - 1.9, 0.2, "#ffffff");
    face(t0, t1, 0.4, TOP - 3.9, 0.35, color);
    // A chip's number.
    face(t0 + 0.6, t0 + 3, TOP - 3.2, TOP - 2.7, 0.35, "#8d8d95");
  });
  shapes.color = rgb("#41507d");
  for (const [x0, x1, y0, rows] of [[3471, 3481, -1611, 5], [3484, 3496, -1604, 6], [3501, 3515, -1597, 6], [3476, 3490, -1627, 2], [3497, 3512, -1626, 2]]) {
    for (let i = 0; i < rows; i++) shapes.polygon([[x0, y0 + i * 3.4, TOP + 1.2], [x1, y0 + i * 3.4, TOP + 1.2], [x1, y0 + i * 3.4 + 2.5, TOP + 0.3], [x0, y0 + i * 3.4 + 2.5, TOP + 0.3]], true);
  }

  // The old motel wrapped around its parking lot next door.
  const roof = (line: Axis, wide: number) => {
    const [walls, ridge] = [5, 7.6];
    shapes.color = rgb("#eceae4");
    shapes.windows = "screen";
    shapes.prism(outline(line, 0, line.length, -wide, wide), 0, walls);
    shapes.windows = undefined;
    const [a, b, c, d] = [[0, -wide], [line.length, -wide], [line.length, wide], [0, wide]].map(([t, s]) => line.at(t, s, walls));
    const [from, to] = [line.at(0, 0, ridge), line.at(line.length, 0, ridge)];
    shapes.color = rgb("#969ca4");
    shapes.polygon([from, to, b, a], true);
    shapes.polygon([to, from, d, c], true);
    shapes.color = rgb("#eceae4");
    shapes.polygon([to, c, b], true);
    shapes.polygon([from, a, d], true);
  };
  roof(new Axis([3526.8, -1621], [3526.8, -1564]), 4.6);
  roof(new Axis([3527, -1615.8], [3560, -1615.8]), 5.4);
  roof(new Axis([3555.9, -1621], [3555.9, -1579]), 4.6);
}

export const pantoneWall: Landmark = { add: addPantoneWall, replaces, clearings };
