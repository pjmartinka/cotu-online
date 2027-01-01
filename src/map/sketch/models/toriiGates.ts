// "Voices of Remembrance" by Valerie Otani, at the Expo Center MAX station: five cedar
// gates hung with steel tags, for the Japanese Americans who were held here in 1942.
// This is a memorial. Everything is life size, nothing is played up, and people only
// walk past. The spots come from aerial photos; the heights are guesses.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, outline } from "./Shapes";

const CEDAR = rgb("#a67a5b");
const STEEL = rgb("#8f989d");
const TAG = rgb("#dfe4e6");

const HIGH = 4.6;
const LINTEL = 3.3;
const POST = 0.22; // Half as wide as a post.

/** Where the two posts of each gate stand. */
const gates: [Flat, Flat][] = [
  // Over the two ways in from the Expo Center.
  [[-1118.9, -9527.3], [-1117.1, -9531.4]],
  [[-1150, -9455], [-1148.2, -9459.1]],
  // Beside the sidewalk, south of the platforms.
  [[-1153.4, -9435.4], [-1151.6, -9439.5]],
  [[-1153.2, -9428.6], [-1151.4, -9432.7]],
  [[-1157.9, -9423.7], [-1156.1, -9427.8]],
];

const middles = gates.map(([a, b]): Flat => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
const PEACE = 40; // Meters around a gate where nobody stops to do things.

/** Close enough to the gates that playing around would be wrong. */
export const byTheGates = (x: number, y: number) => middles.some(([a, b]) => Math.hypot(x - a, y - b) < PEACE);

function addGate(shapes: Shapes, from: Flat, to: Flat) {
  const gate = new Axis(from, to);
  const wide = gate.length;
  for (const t of [0, wide]) {
    const post = (r: number) => outline(gate, t - r, t + r, -r, r);
    shapes.color = CEDAR;
    shapes.prism(post(POST), 0, HIGH);
    // Steel around the foot, etched with newspaper stories from 1942.
    shapes.color = STEEL;
    shapes.prism(post(POST + 0.05), 0, 1);
  }
  shapes.color = CEDAR;
  shapes.prism(outline(gate, -0.5, wide + 0.5, -0.14, 0.14), LINTEL, LINTEL + 0.35);
  shapes.prism(outline(gate, -0.9, wide + 0.9, -0.28, 0.28), HIGH, HIGH + 0.42);
  // The tags hang in rows between the two beams.
  shapes.color = TAG;
  shapes.newPart();
  const across = 9;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < across; i++) {
      const t = POST + ((wide - POST * 2) * (i + 0.5)) / across;
      const top = HIGH - 0.12 - row * 0.44;
      shapes.polygon([gate.at(t - 0.09, 0, top), gate.at(t + 0.09, 0, top), gate.at(t + 0.09, 0, top - 0.3), gate.at(t - 0.09, 0, top - 0.3)]);
    }
  }
}

export const toriiGates: Landmark = {
  add(shapes) {
    shapes.ownInk = true;
    for (const [from, to] of gates) addGate(shapes, from, to);
    shapes.ownInk = false;
  },
  clearings: [
    { from: [-1122, -9521], to: [-1116, -9532], reach: 8 },
    { from: [-1157, -9418], to: [-1146, -9460], reach: 8 },
  ],
};
