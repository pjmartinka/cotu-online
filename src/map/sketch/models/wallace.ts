// The fields at Wallace Park and Chapman School.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { addField } from "./field";
import { Axis, type Shapes, type Vec } from "./Shapes";

const clearings: Landmark["clearings"] = [
  { from: [-2738, -1470], to: [-2738, -1392], reach: 24 },
  { from: [-2512, -1440], to: [-2500, -1385], reach: 30 },
  { from: [-2578, -1410], reach: 22 },
  { from: [-2690, -1440], to: [-2672, -1412], reach: 27 },
];

/** A dirt infield. "Out" is which way the batter faces: 1 or -1 east, and 1 or -1 south. */
function addDiamond(shapes: Shapes, [x, y]: Flat, [outX, outY]: Flat) {
  const at = (east: number, south: number, up: number): Vec => [x + east * outX, y + south * outY, up];
  shapes.ownInk = true;
  shapes.color = rgb("#dda583");
  shapes.newPart();
  const arc = Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 8) * (Math.PI / 2);
    return at(Math.cos(angle) * 27, Math.sin(angle) * 27, 0.25);
  });
  shapes.polygon([at(0, 0, 0.25), ...arc]);
  shapes.color = [1, 1, 1];
  shapes.newPart();
  const bases: Flat[] = [[2, 2], [18, 2], [18, 18], [2, 18]];
  bases.forEach(([a, b], i) => {
    const [c, d] = bases[(i + 1) % 4];
    shapes.beam(at(a, b, 0.4), at(c, d, 0.4), 0.35);
    shapes.beam(at(a - 0.5, b, 0.5), at(a + 0.5, b, 0.5), 1.2);
  });
  shapes.ownInk = false;
}

function addWallacePark(shapes: Shapes) {
  addField(shapes, { line: new Axis([-2738.6, -1470.5], [-2738.2, -1416]), wide: 36, greens: ["#57ad62", "#4a9e57"] });
  // Two diamonds in opposite corners, with open grass in between.
  addDiamond(shapes, [-2588, -1397], [1, -1]);
  addDiamond(shapes, [-2483, -1447], [-1, 1]);
}

export const wallacePark: Landmark = { add: addWallacePark, clearings };
