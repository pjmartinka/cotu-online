// The floating walkway of the Eastbank Esplanade, and the Duckworth dock beside it.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import { Axis, type Shapes } from "./Shapes";

const walkway: Flat[] = [
  [386.4, -271.6], [387.2, -327], [391, -371], [395, -406], [401.5, -448], [410.4, -494], [419.5, -540], [421, -549],
];
// Down from the shore to the north end of the walkway.
const ramp: Flat[] = [[421, -548], [428, -590], [440, -640]];
const dock: Flat[] = [[395.8, -606], [391.6, -556], [388.6, -515.5]];
const gangway: Flat[] = [[388.6, -515.5], [410, -511.3]];

type Look = { wide: number; top: number; deck: string; piles: number };

function addDeck(shapes: Shapes, path: Flat[], { wide, top, deck, piles }: Look) {
  const r = wide / 2;
  for (let i = 1; i < path.length; i++) {
    const line = new Axis(path[i - 1], path[i]);
    const corner = (t: number, side: number) => line.at(t, side, 0).slice(0, 2) as Flat;
    shapes.color = rgb(deck);
    shapes.prism([corner(-0.4, -r), corner(line.length + 0.4, -r), corner(line.length + 0.4, r), corner(-0.4, r)], 0.2, top);
    // Planks.
    shapes.color = rgb("#a08a72");
    shapes.newPart();
    for (let t = 4; t < line.length; t += 4) shapes.beam(line.at(t, -r, top + 0.05), line.at(t, r, top + 0.05), 0.18);
    if (!piles) continue;
    for (let t = piles / 2; t < line.length; t += piles) {
      for (const side of [-r - 0.5, r + 0.5]) {
        const [x, y] = line.at(t, side, 0);
        shapes.color = rgb("#8a6b52");
        shapes.turned([x, y], [[0.6, 0], [0.6, 5.4]], 8);
        shapes.color = rgb("#f4efe4");
        shapes.turned([x, y], [[0.75, 5.4], [0.01, 6.6]], 8);
      }
    }
  }
}

function addRailing(shapes: Shapes, path: Flat[], side: number, top: number) {
  shapes.color = rgb("#7c8790");
  shapes.newPart();
  for (let i = 1; i < path.length; i++) {
    const line = new Axis(path[i - 1], path[i]);
    shapes.beam(line.at(0, side, top + 1.4), line.at(line.length, side, top + 1.4), 0.25);
    for (let t = 0; t < line.length; t += 5) shapes.beam(line.at(t, side, top), line.at(t, side, top + 1.4), 0.2);
  }
}

// It is called the Duckworth dock, after all.
function addDuck(shapes: Shapes, [x, y]: Flat) {
  shapes.color = rgb("#ffd23f");
  shapes.turned([x, y], [[2.2, 0], [3.1, 0.9], [3, 2], [1.9, 2.9], [0.01, 3.2]], 14);
  shapes.turned([x + 1, y + 0.8], [[1, 2.4], [1.7, 3.4], [1.7, 4.4], [1, 5.3], [0.01, 5.6]], 12);
  shapes.color = rgb("#f0803c");
  shapes.newPart();
  shapes.beam([x + 2.3, y + 1.8, 4], [x + 3.3, y + 2.5, 3.9], 0.9);
  shapes.color = rgb("#2b2a35");
  shapes.newPart();
  shapes.beam([x + 1.3, y + 2.45, 4.6], [x + 1.4, y + 2.45, 4.6], 0.4);
}

export function addDocks(shapes: Shapes) {
  addDeck(shapes, walkway, { wide: 7, top: 1.5, deck: "#ded6c8", piles: 15 });
  addRailing(shapes, walkway, 3.3, 1.5);
  addRailing(shapes, walkway, -3.3, 1.5);
  addDeck(shapes, ramp, { wide: 5, top: 1.6, deck: "#c9ccd0", piles: 0 });
  addRailing(shapes, ramp, 2.4, 1.6);
  addDeck(shapes, dock, { wide: 5.5, top: 1.2, deck: "#d8b98f", piles: 12 });
  addDeck(shapes, gangway, { wide: 3, top: 1.4, deck: "#c9ccd0", piles: 0 });
  addDuck(shapes, [381, -546]);
}
