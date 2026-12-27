// The courthouse and the buildings around it. How the walls look is in `facade` in shaders.ts.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { BANDS, GLASS, type Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline } from "./Shapes";

const PANEL = rgb("#4a4f63");
const FRAME = rgb("#eef1f4");

/** A low wall around the edge of a roof. */
function rim(shapes: Shapes, corners: Flat[], z: number, color: string) {
  shapes.color = rgb(color);
  shapes.newPart();
  corners.forEach(([x, y], i) => {
    const [u, v] = corners[(i + 1) % corners.length];
    shapes.beam([x, y, z], [u, v, z], 1.3);
  });
}

function box(shapes: Shapes, line: Axis, [t0, t1, s0, s1]: number[], low: number, high: number, walls: string, roof: string) {
  shapes.color = rgb(walls);
  shapes.prism(outline(line, t0, t1, s0, s1), low, high);
  shapes.color = rgb(roof);
  shapes.prism(outline(line, t0 + 0.8, t1 - 0.8, s0 + 0.8, s1 - 0.8), high, high + 0.2);
}

function addCourthouseRoof(shapes: Shapes) {
  const [south, east]: Flat[] = [[-287.9, 735.3], [-265.8, 678.4]];
  const line = new Axis(south, east);
  const top = 94;
  shapes.color = PANEL;
  shapes.prism(outline(line, 4, 57, -21, -4), top, top + 0.6);
  shapes.color = rgb("#8a90a3");
  shapes.newPart();
  for (let t = 9.3; t < 57; t += 5.3) shapes.beam(line.at(t, -21, top + 0.8), line.at(t, -4, top + 0.8), 0.4);
  for (let s = -16.75; s < -4; s += 4.25) shapes.beam(line.at(4, s, top + 0.8), line.at(57, s, top + 0.8), 0.4);
  box(shapes, line, [5, 11, -28, -22], top, top + 5, "#f4f2ec", "#fffdf6");
  box(shapes, line, [31, 36, -24, -19], top, top + 4, "#f4f2ec", "#fffdf6");
  // One of the boxes has a little meadow on it.
  box(shapes, line, [44, 57, -36, -25], top, top + 6, "#f4f2ec", "#c9a53f");
  rim(shapes, [south, east, [-319.9, 657.5], [-326.4, 675.1], [-302.1, 684.7], [-317.2, 723.6]], top + 0.6, "#fbfaf6");
}

function addRedRoof(shapes: Shapes) {
  const corners: Flat[] = [[-360.2, 767.9], [-313.8, 785.4], [-302.1, 754.9], [-348.5, 736.9]];
  const line = new Axis(corners[0], corners[1]);
  const top = 80;
  box(shapes, line, [15, 42, -22, -12], top, top + 6.5, "#9c4350", "#fbf8f1");
  for (const t of [21, 29]) box(shapes, line, [t, t + 6, -28.5, -24.5], top, top + 3, "#a84a56", "#8d929c");
  // A hole down to a courtyard, with two beams across it.
  shapes.color = rgb("#6f2a35");
  shapes.prism(outline(line, 7, 30, -9, -3.5), top, top + 0.3);
  rim(shapes, outline(line, 7, 30, -9, -3.5), top + 0.8, "#b85a66");
  shapes.newPart();
  for (const t of [13, 24]) shapes.beam(line.at(t, -9, top + 0.8), line.at(t, -3.5, top + 0.8), 1);
  rim(shapes, corners, top + 0.6, "#9c4350");
}

/** The federal building wears its solar panels like a hat that's too big, tipped back to catch the sun. */
function addSolarRoof(shapes: Shapes) {
  const line = new Axis([-468, 675.5], [-440, 602]);
  const [wide, thick] = [26.5, 1.8];
  const [low, high] = [83.5, 101];
  const middle = -2;
  const at = (t: number, s: number, up = 0): Vec => line.at(t, middle + s, low + ((high - low) * t) / line.length + up);
  const slab = ([t0, t1, s0, s1]: number[], up = 0) => shapes.polygon([at(t0, s0, up), at(t1, s0, up), at(t1, s1, up), at(t0, s1, up)]);
  // The roof underneath, and the posts that hold the hat up.
  shapes.color = rgb("#4d6473");
  shapes.prism([[-463.5, 604], [-423.7, 619.1], [-444.2, 673], [-483.9, 657.9]].map(([x, y]): Flat => [-453.8 + (x + 453.8) * 0.8, 638.5 + (y - 638.5) * 0.8]), 82, 86);
  shapes.color = rgb("#a9b6bf");
  shapes.newPart();
  for (const s of [-18, 18]) for (let t = 26; t < 74; t += 11) shapes.beam([...line.at(t, s, 0).slice(0, 2), 82] as Vec, at(t, s, -thick), 0.9);
  // A frame around a hole in the middle.
  const [end, far] = [line.length, wide];
  shapes.color = FRAME;
  shapes.newPart();
  for (const part of [[0, 24, -far, far], [end - 24, end, -far, far], [24, end - 24, -far, -8], [24, end - 24, 8, far]]) slab(part);
  shapes.color = rgb("#c3ccd3");
  for (const [a, b] of [[[0, -far], [0, far]], [[0, far], [end, far]], [[24, -8], [end - 24, -8]]]) {
    shapes.polygon([at(a[0], a[1]), at(b[0], b[1]), at(b[0], b[1], -thick), at(a[0], a[1], -thick)], true);
  }
  const panels = [[3, 21, -far + 3, far - 3], [end - 21, end - 3, -far + 3, far - 3], [27, end - 27, -far + 3, -11], [27, end - 27, 11, far - 3]];
  for (const panel of panels) {
    shapes.color = PANEL;
    shapes.newPart();
    slab(panel, 0.3);
    const [t0, t1, s0, s1] = panel;
    shapes.color = rgb("#8a90a3");
    shapes.newPart();
    for (let s = s0 + 4; s < s1 - 1; s += 4) shapes.beam(at(t0, s, 0.4), at(t1, s, 0.4), 0.4);
    shapes.beam(at((t0 + t1) / 2, s0, 0.4), at((t0 + t1) / 2, s1, 0.4), 0.4);
  }
}

function addCourthouse(shapes: Shapes) {
  addCourthouseRoof(shapes);
  addRedRoof(shapes);
  addSolarRoof(shapes);
}

const facades: Landmark["facades"] = [
  { at: [-302, 696], reach: 13, look: 10, color: "#fbfaf6", tall: 94 }, // The courthouse
  { at: [-331, 763], reach: 9, look: 11, color: "#822b39" }, // The red one
  { at: [-363, 847], reach: 12, look: BANDS, color: "#f6f3ec", over: 40 }, // The hotel with two wings
  { at: [-453.8, 638.5], reach: 9, look: GLASS, color: "#5b8fae" }, // Federal building
  { at: [-423, 564], reach: 12, look: BANDS, color: "#f1ecdf" }, // Justice Center
  { at: [-352, 590], reach: 9, look: GLASS, color: "#5e8496" },
  { at: [-397, 490], reach: 9, look: BANDS, color: "#dfe8f0" },
  { at: [-323, 522], reach: 18, look: BANDS, color: "#f3f4f4" },
  { at: [-250, 551], reach: 9, look: GLASS, color: "#a5c6d6", over: 30 }, // World Trade Center
  { at: [-408, 738], reach: 14, look: BANDS, color: "#ecd6b1" },
];

export const courthouse: Landmark = { add: addCourthouse, facades };
