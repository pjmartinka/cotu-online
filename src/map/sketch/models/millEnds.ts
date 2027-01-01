// Mill Ends Park, at its real size: two feet across. Don't make it bigger. That's the joke.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import type { Shapes } from "./Shapes";

// On the line down the middle of Naito, just north of Taylor. In life that's the median, which
// is about 3 meters farther from the river than the map data's single line for the whole street.
export const MILL_ENDS: Flat = [-156.6, 443.9];

function addPark(shapes: Shapes) {
  const [x, y] = MILL_ENDS;
  shapes.ownInk = true;
  // A curb like a four-leaf clover.
  const curb = (far: number) => Array.from({ length: 24 }, (_, i): Flat => {
    const turn = (i / 12) * Math.PI;
    const r = 0.3 + far * (0.6 + 0.4 * Math.abs(Math.sin(turn * 2)));
    return [x + Math.cos(turn) * r, y + Math.sin(turn) * r];
  });
  shapes.color = rgb("#d9d3c6");
  shapes.prism(curb(0.16), 0, 0.14, 1, false);
  shapes.color = rgb("#7fae3f");
  shapes.turned([x, y], [[0.3, 0.14], [0.28, 0.2], [0.02, 0.24]], 12);
  // The one tree.
  shapes.color = rgb("#4f8a3c");
  shapes.turned([x - 0.08, y - 0.1], [[0.04, 0.2], [0.17, 0.34], [0.15, 0.52], [0.01, 0.85]], 8);
  // And the one leprechaun, who is as tall as a pint glass.
  const [lx, ly] = [x + 0.13, y + 0.1];
  shapes.color = rgb("#2f9a4d");
  shapes.turned([lx, ly], [[0.045, 0.2], [0.04, 0.29]], 6);
  shapes.color = rgb("#e8833a");
  shapes.turned([lx, ly], [[0.035, 0.29], [0.035, 0.33]], 6);
  shapes.color = rgb("#2f9a4d");
  shapes.turned([lx, ly], [[0.05, 0.33], [0.03, 0.335], [0.026, 0.37], [0.01, 0.37]], 6);
  shapes.ownInk = false;
}

export const millEnds: Landmark = { add: addPark, clearings: [{ from: MILL_ENDS, reach: 5 }] };
