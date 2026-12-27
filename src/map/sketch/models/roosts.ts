// The two chimneys the swifts go back and forth between: Chapman School's, and
// the one at the Greek Orthodox church on NE Glisan.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import type { Shapes } from "./Shapes";

type Roost = { at: Flat; /** Where the chimney ends, in meters up. */ top: number };

/** Everyone wants in. */
export const roosts: Roost[] = [
  { at: [-2701, -1447], top: 34 },
  { at: [3032, -758], top: 27 },
];

const dome: Flat = [3057, -737];
const clearings: Landmark["clearings"] = [{ from: [3032, -752], to: [3060, -712], reach: 26 }];

// Half again as tall as they should be.
function addChimney(shapes: Shapes, { at: [x, y], top }: Roost) {
  const square = (r: number): Flat[] => [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]];
  shapes.color = rgb("#c4705a");
  shapes.prism(square(2.7), 0, top - 3, 0.85);
  shapes.color = rgb("#f0dfc8");
  shapes.prism(square(2.9), top - 3, top - 2);
  shapes.color = rgb("#b5614d");
  shapes.prism(square(2.5), top - 2, top);
  shapes.color = rgb("#3a2f33");
  shapes.prism(square(1.7), top, top + 0.1);
}

function addChurchDome(shapes: Shapes) {
  shapes.color = rgb("#f3e6cf");
  shapes.turned(dome, [[9.5, 9], [9.5, 14], [10.2, 14.2], [10.2, 15]], 16);
  shapes.color = rgb("#8fb3b8");
  shapes.turned(dome, [[9.8, 15], [9.2, 18.5], [7, 21.8], [3.6, 23.8], [0.8, 24.6], [0.8, 26], [0.01, 26.4]], 20);
  shapes.color = rgb("#d9a93c");
  shapes.newPart();
  const [x, y] = dome;
  shapes.beam([x, y, 26], [x, y, 31], 0.6);
  shapes.beam([x - 1.4, y + 0.7, 29.4], [x + 1.4, y - 0.7, 29.4], 0.6);
}

function addRoosts(shapes: Shapes) {
  for (const roost of roosts) addChimney(shapes, roost);
  addChurchDome(shapes);
}

const facades: Landmark["facades"] = [
  { at: [-2680, -1448], reach: 9, look: 9, color: "#cf8068", tall: 13, over: 4 }, // Chapman School
  { at: [3047.2, -739.7], reach: 6, look: 9, color: "#dba888", tall: 9, over: 4 }, // The church
];

export const swiftRoosts: Landmark = { add: addRoosts, clearings, facades };
