// Pointed plum-colored roofs on the little hotel by the river.
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import type { Shapes } from "./Shapes";

function addRiverHotel(shapes: Shapes) {
  shapes.color = rgb("#8a5a6b");
  for (const [x, y, r, tip] of [[-229, 960, 17, 29], [-245.5, 1008, 11, 24], [-226, 990, 9, 22]]) {
    shapes.turned([x, y], [[r, 14.5], [0.01, tip]], 8);
  }
}

export const riverHotel: Landmark = { add: addRiverHotel };
