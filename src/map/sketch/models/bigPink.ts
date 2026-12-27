// Big Pink, with the helicopter pad on top.
import { toMeters } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, outline } from "./Shapes";

function addBigPinkRoof(shapes: Shapes) {
  const line = new Axis([-385, -291], [-353, -291]);
  shapes.color = rgb("#c2605a");
  shapes.prism(outline(line, 4, 28, 0, 18), 162, 164);
  shapes.color = rgb("#d9cfca");
  shapes.prism(outline(line, 6, 26, 2, 16), 164, 164.4);
  shapes.color = rgb("#ffffff");
  shapes.newPart();
  for (const t of [13, 19]) shapes.beam(line.at(t, 5, 164.6), line.at(t, 13, 164.6), 1.2);
  shapes.beam(line.at(13, 9, 164.6), line.at(19, 9, 164.6), 1.2);
}

export const bigPink: Landmark = {
  add: addBigPinkRoof,
  facades: [{ at: toMeters(-122.67595, 45.52274), reach: 70, look: 1 }],
};
