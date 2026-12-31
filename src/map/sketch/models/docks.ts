// The floating walkway of the Eastbank Esplanade, and the Duckworth dock beside it.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes } from "./Shapes";

const walkway: Flat[] = [
  [386.4, -271.6], [387.2, -327], [391, -371], [395, -406], [401.5, -448], [410.4, -494], [419.5, -540], [421, -549],
];
// Down from the shore to the north end of the walkway.
const ramp: Flat[] = [[421, -548], [428, -590], [440, -640]];
// South of the Burnside Bridge it floats a little further, then stands on posts.
const southFloat: Flat[] = [[386.4, -271.6], [387.6, -214]];
const southPier: Flat[] = [[387.6, -214], [388.6, -160]];
const lookout: Flat[] = [[381, -153], [400, -153]];
const dock: Flat[] = [[395.8, -606], [391.6, -556], [388.6, -515.5]];
const gangway: Flat[] = [[388.6, -515.5], [410, -511.3]];

type Look = { wide: number; top: number; deck: string; piles: number };

export function addDeck(shapes: Shapes, path: Flat[], { wide, top, deck, piles }: Look) {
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
        addPile(shapes, line.at(t, side, 0).slice(0, 2) as Flat, 5.4);
      }
    }
  }
}

/** A rust-red post with a white cap, that keeps a dock in place. */
export function addPile(shapes: Shapes, at: Flat, top: number) {
  shapes.color = rgb("#a5503f");
  shapes.turned(at, [[0.6, 0], [0.6, top]], 8);
  shapes.color = rgb("#f4efe4");
  shapes.turned(at, [[0.75, top], [0.01, top + 1.2]], 8);
}

/** A sloping walkway with a zigzag of steel on both sides, from a dock up to the shore. */
export function addGangway(shapes: Shapes, from: Flat, to: Flat, low: number, high: number) {
  const line = new Axis(from, to);
  const up = (t: number) => low + ((high - low) * t) / line.length;
  shapes.color = rgb("#c9ccd0");
  shapes.polygon([line.at(0, -1.5, low), line.at(line.length, -1.5, high), line.at(line.length, 1.5, high), line.at(0, 1.5, low)], true);
  shapes.color = rgb("#8b97a1");
  shapes.newPart();
  const step = line.length / 10;
  for (const side of [-1.5, 1.5]) {
    for (const rail of [0, 1.7]) shapes.beam(line.at(0, side, low + rail), line.at(line.length, side, high + rail), 0.35);
    for (let i = 0; i < 10; i++) {
      const [a, b] = [i * step, (i + 1) * step];
      shapes.beam(line.at(a, side, up(a) + (i % 2 ? 1.7 : 0)), line.at(b, side, up(b) + (i % 2 ? 0 : 1.7)), 0.22);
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

// The stairs from the shore up to the Burnside Bridge: a long flight inside a
// steel cage, with landings to catch your breath on.
const stairs = new Axis([409.5, -254], [411.5, -299]);
const STAIRS_TOP = 19;
const FLIGHTS = 3;

function addBridgeStairs(shapes: Shapes) {
  const flight = stairs.length / FLIGHTS;
  const rise = STAIRS_TOP / FLIGHTS;
  const climb: Flat[] = [[0, 0]];
  for (let i = 0; i < FLIGHTS; i++) climb.push([i * flight + flight * 0.72, (i + 1) * rise], [(i + 1) * flight, (i + 1) * rise]);
  for (let i = 1; i < climb.length; i++) {
    const [[t0, z0], [t1, z1]] = [climb[i - 1], climb[i]];
    shapes.color = rgb("#dfe3e6");
    shapes.polygon([stairs.at(t0, -2.4, z0), stairs.at(t1, -2.4, z1), stairs.at(t1, 2.4, z1), stairs.at(t0, 2.4, z0)], true);
    shapes.color = rgb("#8b97a1");
    shapes.newPart();
    const steps = Math.max(2, Math.round((t1 - t0) / 1.6));
    for (const side of [-2.4, 2.4]) {
      for (const up of [0, 3.4]) shapes.beam(stairs.at(t0, side, z0 + up), stairs.at(t1, side, z1 + up), 0.5);
      for (let k = 0; k < steps; k += 2) {
        const at = (share: number, up: number) => stairs.at(t0 + (t1 - t0) * share, side, z0 + (z1 - z0) * share + up);
        shapes.beam(at(k / steps, 0), at(Math.min(1, (k + 1) / steps), 3.4), 0.3);
        shapes.beam(at(Math.min(1, (k + 1) / steps), 3.4), at(Math.min(1, (k + 2) / steps), 0), 0.3);
      }
    }
    if (z0 !== z1) continue;
    for (const side of [-2.2, 2.2]) shapes.beam(stairs.at((t0 + t1) / 2, side, 0), stairs.at((t0 + t1) / 2, side, z0), 0.8);
  }
}

/** Keeps trees from hiding the stairs. */
const clearings: Landmark["clearings"] = [{ from: [410, -290], to: [416, -235], reach: 13 }];

function addDocks(shapes: Shapes) {
  addDeck(shapes, southFloat, { wide: 7, top: 1.5, deck: "#ded6c8", piles: 11 });
  addDeck(shapes, southPier, { wide: 6, top: 2.2, deck: "#d9d2c4", piles: 0 });
  addDeck(shapes, lookout, { wide: 14, top: 2.4, deck: "#d9d2c4", piles: 0 });
  for (const side of [-1, 1]) {
    addRailing(shapes, southFloat, side * 3.3, 1.5);
    addRailing(shapes, southPier, side * 2.8, 2.2);
    addRailing(shapes, lookout, side * 6.6, 2.4);
  }
  addBridgeStairs(shapes);
  addDeck(shapes, walkway, { wide: 7, top: 1.5, deck: "#ded6c8", piles: 15 });
  addRailing(shapes, walkway, 3.3, 1.5);
  addRailing(shapes, walkway, -3.3, 1.5);
  addDeck(shapes, ramp, { wide: 5, top: 1.6, deck: "#c9ccd0", piles: 0 });
  addRailing(shapes, ramp, 2.4, 1.6);
  addDeck(shapes, dock, { wide: 5.5, top: 1.2, deck: "#d8b98f", piles: 12 });
  addDeck(shapes, gangway, { wide: 3, top: 1.4, deck: "#c9ccd0", piles: 0 });
  addDuck(shapes, [381, -546]);
}

export const docks: Landmark = { add: addDocks, clearings };
