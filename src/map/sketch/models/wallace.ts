// Wallace Park and Chapman School, whose chimney is famous for its swifts.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { addField } from "./field";
import { Axis, type Shapes } from "./Shapes";

/** The top of the chimney. Everyone wants in. */
export const chimney = { at: [-2701, -1447] as Flat, top: 34 };

export const wallaceClearings = [
  { from: [-2738, -1470] as Flat, to: [-2738, -1392] as Flat, reach: 24 },
  { from: [-2512, -1440] as Flat, to: [-2500, -1385] as Flat, reach: 30 },
  { from: [-2578, -1410] as Flat, reach: 22 },
  { from: [-2690, -1440] as Flat, to: [-2672, -1412] as Flat, reach: 27 },
];

export function addWallacePark(shapes: Shapes) {
  addField(shapes, { line: new Axis([-2738.6, -1470.5], [-2738.2, -1416]), wide: 36, greens: ["#57ad62", "#4a9e57"] });
  addField(shapes, { line: new Axis([-2536, -1422], [-2482, -1423.4]), wide: 40, greens: ["#a9d05f", "#9bc553"] });

  // The infield next to it.
  const [x, y]: Flat = [-2588, -1397];
  shapes.ownInk = true;
  shapes.color = rgb("#dda583");
  shapes.newPart();
  const arc = Array.from({ length: 9 }, (_, i): [number, number, number] => {
    const angle = (i / 8) * (Math.PI / 2);
    return [x + Math.cos(angle) * 27, y - Math.sin(angle) * 27, 0.25];
  });
  shapes.polygon([[x, y, 0.25], ...arc.reverse()]);
  shapes.color = [1, 1, 1];
  shapes.newPart();
  const bases: Flat[] = [[x + 2, y - 2], [x + 18, y - 2], [x + 18, y - 18], [x + 2, y - 18]];
  bases.forEach(([a, b], i) => {
    const [c, d] = bases[(i + 1) % 4];
    shapes.beam([a, b, 0.4], [c, d, 0.4], 0.35);
    shapes.beam([a - 0.5, b, 0.5], [a + 0.5, b, 0.5], 1.2);
  });
  shapes.ownInk = false;

  // The chimney, half again as tall as it should be.
  const [cx, cy] = chimney.at;
  const square = (r: number): Flat[] => [[cx - r, cy - r], [cx + r, cy - r], [cx + r, cy + r], [cx - r, cy + r]];
  const { top } = chimney;
  shapes.color = rgb("#c4705a");
  shapes.prism(square(2.7), 0, top - 3, 0.85);
  shapes.color = rgb("#f0dfc8");
  shapes.prism(square(2.9), top - 3, top - 2);
  shapes.color = rgb("#b5614d");
  shapes.prism(square(2.5), top - 2, top);
  shapes.color = rgb("#3a2f33");
  shapes.prism(square(1.7), top, top + 0.1);
}
