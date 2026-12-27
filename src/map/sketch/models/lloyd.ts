// Two white buildings on Lloyd Boulevard: Bonneville Power, with its long
// curved front, and the State Office Building, with a dome that's all ribs.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { Axis, type Shapes, type Vec, outline } from "./Shapes";

const WHITE = rgb("#f4f4f0");
const ROOF = rgb("#e9eae7");
const GRAY = rgb("#b9bfc5");
const DARK = rgb("#8b929b");

export const lloydReplaces: { at: Flat; reach: number }[] = [
  { at: [1056.2, -903.5], reach: 9 },
  ...([[1077.5, -925], [1034.7, -925], [1075.2, -922.9], [1037.2, -922.9]] as Flat[]).map((at) => ({ at, reach: 2 })),
  ...([[1175.7, -988.7], [1175.7, -1002], [1215.6, -987.2], [1244.6, -1013.2], [1199.7, -1003], [1219, -1011], [1238.8, -1020.9]] as Flat[]).map((at) => ({ at, reach: 5 })),
];

const box = (x0: number, x1: number, y0: number, y1: number): Flat[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

function addStateOffice(shapes: Shapes) {
  const middle: Flat = [1056.2, -903.7];
  // Clockwise from above. The long slanted side is the one along the boulevard.
  const block = (outline: Flat[], low: number, high: number, windows: Shapes["windows"], color = WHITE) => {
    shapes.color = color;
    shapes.windows = windows;
    shapes.prism(outline, low, high);
    shapes.windows = undefined;
  };
  block([[1032.4, -927.3], [1121, -927.3], [1122.6, -924.8], [1122.2, -922.7], [1032.8, -864.6]], 0, 11, "stateOfficeBay");
  block([[1032.6, -921], [1044, -921], [1047, -874], [1040.5, -869.6], [1035, -870.5], [1032.6, -875]], 11, 33, "stateOfficeBay");
  block([[1068, -927.3], [1079.6, -927.3], [1079.6, -899], [1068, -899]], 11, 33, "stateOfficeBay");
  block([[1037, -924], [1074, -924], [1077.5, -920], [1077.5, -894], [1050.5, -876.2], [1046, -878], [1037, -890]], 11, 38, "stateOffice");
  block([[1041, -920], [1071.5, -920], [1071.5, -893.5], [1051, -884], [1041, -892]], 38, 41.5, undefined, ROOF);

  // The dome: a ring, then nothing but ribs. Taller than the real one.
  shapes.color = WHITE;
  shapes.turned(middle, [[13, 41.5], [13, 43.5]], 32);
  const floor = Array.from({ length: 32 }, (_, i): Vec => [middle[0] + Math.cos((i / 16) * Math.PI) * 12, middle[1] + Math.sin((i / 16) * Math.PI) * 12, 43.6]);
  shapes.color = WHITE;
  shapes.polygon(floor.map(([x, y]): Vec => [middle[0] + (x - middle[0]) * 1.08, middle[1] + (y - middle[1]) * 1.08, 43.5]), true);
  shapes.color = DARK;
  shapes.polygon(floor, true);
  const at = (turn: number, up: number): Vec => {
    const lean = up * 1.42;
    return [middle[0] + Math.cos(turn) * Math.cos(lean) * 12, middle[1] + Math.sin(turn) * Math.cos(lean) * 12, 43.5 + Math.sin(lean) * 12.5];
  };
  const RIBS = 14;
  const RINGS = [0.33, 0.66, 0.92];
  shapes.color = rgb("#ffffff");
  shapes.ownInk = true;
  shapes.newPart();
  for (let i = 0; i < RIBS; i++) {
    const [turn, next] = [(i / RIBS) * Math.PI * 2, ((i + 1) / RIBS) * Math.PI * 2];
    for (let k = 0; k < 6; k++) shapes.beam(at(turn, k / 6), at(turn, (k + 1) / 6), 0.75);
    for (const ring of RINGS) shapes.beam(at(turn, ring), at(next, ring), 0.6);
  }
  shapes.ownInk = false;
}

function addBonneville(shapes: Shapes) {
  const front: Flat[] = [
    [1280.2, -1025.5], [1278.9, -1014.2], [1275.6, -1005.5], [1269.7, -996.7], [1261.4, -987.5], [1253, -980.8], [1243, -975], [1226.3, -967.4], [1205.4, -960.3], [1185.7, -955.3], [1151.1, -949],
  ];
  const back: Flat[] = [[1151.1, -1006.7], [1209.3, -1006.7], [1209.6, -1015.9], [1229, -1015.9], [1229.2, -1025.5]];
  const edge = [...back, ...front];
  const [cx, cy]: Flat = [1212, -987];
  const inset = (much: number) => edge.map(([x, y]): Flat => [cx + (x - cx) * much, cy + (y - cy) * much]);
  shapes.color = WHITE;
  shapes.windows = "bonneville";
  shapes.prism(edge, 0, 30.1, 1, false);
  shapes.windows = undefined;
  shapes.prism(edge, 30.1, 32, 1, false);
  shapes.color = DARK;
  shapes.polygon(inset(0.95).map((p): Vec => [...p, 32.2]), true);
  shapes.color = ROOF;
  shapes.polygon(inset(0.88).map((p): Vec => [...p, 32.5]), true);
  // Raised strips, like the seams of a big tent.
  shapes.color = GRAY;
  for (const [x0, x1, y0, y1] of [[1166, 1196, -996, -992], [1196, 1200, -996, -978], [1200, 1244, -982, -978], [1240, 1244, -1008, -982], [1244, 1262, -1008, -1004]]) shapes.prism(box(x0, x1, y0, y1), 32.5, 34);
  shapes.color = WHITE;
  shapes.prism(box(1206, 1232, -1002, -990), 32.5, 35.5);

  // The antennas. The power company takes its radio seriously.
  shapes.color = WHITE;
  shapes.prism(box(1158, 1168, -1001, -992), 32.5, 37);
  shapes.color = rgb("#7d858e");
  shapes.newPart();
  const legs = box(1159.5, 1166.5, -1000, -993);
  const [tx, ty]: Flat = [1163, -996.5];
  const leg = (i: number, up: number): Vec => [tx + (legs[i % 4][0] - tx) * (1 - up * 0.75), ty + (legs[i % 4][1] - ty) * (1 - up * 0.75), 37 + up * 21];
  for (let i = 0; i < 4; i++) {
    shapes.beam(leg(i, 0), leg(i, 1), 0.7);
    for (let k = 0; k < 4; k++) {
      shapes.beam(leg(i, k / 4), leg(i + 1, (k + 1) / 4), 0.45);
      shapes.beam(leg(i, (k + 1) / 4), leg(i + 1, (k + 1) / 4), 0.45);
    }
  }
  for (const [x, y, z, size] of [[1166, -993, 52, 2.4], [1161, -992.5, 47, 2.8], [1254, -1001, 37, 4.2]]) addDish(shapes, [x, y, z], size);
  shapes.color = GRAY;
  shapes.newPart();
  shapes.beam([1254, -1002, 32.5], [1254, -1002, 37], 0.9);

  // The low building behind it has a lawn on its roof.
  shapes.color = rgb("#a9cc57");
  shapes.prism(box(1153, 1172, -1081, -1026), 4, 5);
}

/** A round dish that looks up over our heads. */
function addDish(shapes: Shapes, [x, y, z]: Vec, size: number) {
  const right: Vec = [0.88, -0.47, 0];
  const up: Vec = [-0.27, -0.5, 0.82];
  const out: Vec = [0.39, 0.73, 0.57];
  const ring = (radius: number, deep: number) =>
    Array.from({ length: 16 }, (_, i): Vec => {
      const [u, v] = [Math.cos((-i / 8) * Math.PI) * radius, Math.sin((-i / 8) * Math.PI) * radius];
      return [x, y, z].map((c, k) => c + right[k] * u + up[k] * v + out[k] * deep) as Vec;
    });
  shapes.color = WHITE;
  shapes.polygon(ring(size, 0), true);
  shapes.color = rgb("#d3d8dc");
  shapes.polygon(ring(size * 0.62, 0.15), true);
  shapes.color = DARK;
  shapes.newPart();
  shapes.beam([x, y, z], [x + out[0] * size * 0.7, y + out[1] * size * 0.7, z + out[2] * size * 0.7], 0.4);
}

export function addLloyd(shapes: Shapes) {
  addStateOffice(shapes);
  addBonneville(shapes);
}

// The printers' shop by the freeway, whose back wall is a row of giant color chips.
export const pantoneReplaces: { at: Flat; reach: number }[] = [
  { at: [3494.65, -1597.9], reach: 2 },
  { at: [3541.2, -1592], reach: 2 },
];
export const pantoneClearings: { from: Flat; to?: Flat; reach: number }[] = [{ from: [3462, -1572], to: [3530, -1549], reach: 13 }];
const CHIPS = ["#f2c230", "#f7941e", "#f15a29", "#e0263c", "#e0218a", "#f07cb5", "#8b5bb5", "#1f7fd1", "#62cbe8", "#119f63", "#35c04d"];

const NAME = "OREGON SCREEN IMPRESSIONS";
// Each stroke of the pen as a string of corners, across then up.
const LETTERS: Record<string, string[]> = {
  O: ["0002222000"], R: ["0002222101", "1120"], E: ["22020020", "0111"], G: ["220200202111"], N: ["00022022"],
  S: ["220201212000"], C: ["22020020"], I: ["1012"], M: ["0002112220"], P: ["0002222101"],
};

export function addPantoneWall(shapes: Shapes) {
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
