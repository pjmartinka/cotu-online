// Fire Station 21's boathouse, just north of the Hawthorne Bridge, and the dock and
// ramp that lead down to it. Everything but the ramp's top end floats, held in place
// by rust-red piles with white caps. Traced from aerial photos.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { addDeck } from "./docks";
import { Axis, type Shapes, outline, pane } from "./Shapes";

const FLOAT = 1.2; // Meters from the water to the top of the dock.
const SHORE = 4;
const EAVES = 8;
const CONCRETE = rgb("#e3d8c4");
const STEEL = rgb("#8b97a1");
const DARK = rgb("#4a5863");
const RED = rgb("#d2454a");
const WHITE = rgb("#fdfcf8");

// From the north wall to the south one. West is more than 0.
const shed = new Axis([172.5, 713.5], [173.7, 738.6]);
const HALF = 8.6;
const south = new Axis([165.1, 739], [182.3, 738.2]);

const piles: Flat[] = [
  [164.7, 712.2], [172.2, 711.9], [180, 711.6], [167, 740], [173.6, 739.7], [180.4, 739.4], // Around the shed.
  [185.4, 718.7], [185.8, 732], [186.2, 745.5], [186.8, 759], // Along the walkway.
  [193.6, 765.5], [194.6, 772.6], [189.4, 780], [183.6, 771], // Around the landing.
  [197.8, 713.7], [198.7, 727.9], [199.1, 738.2], [196.3, 743.9], // On their own.
];

function addShed(shapes: Shapes) {
  shapes.color = rgb("#7f9fb8");
  shapes.prism(outline(shed, 0, shed.length, -HALF, HALF), 0, EAVES);
  shapes.color = rgb("#dfe8ec");
  shapes.prism(outline(shed, -0.6, shed.length + 0.6, -HALF - 0.6, HALF + 0.6), EAVES, EAVES + 0.7);
  shapes.color = rgb("#b9c8d0");
  shapes.newPart();
  for (let t = 2.5; t < shed.length; t += 3) shapes.beam(shed.at(t, -HALF, EAVES + 0.75), shed.at(t, HALF, EAVES + 0.75), 0.2);
  // A big door for the boats and a small one for the crew.
  shapes.color = WHITE;
  pane(shapes, south, 6, 8.4, 0.12, FLOAT, 6.4);
  shapes.color = DARK;
  pane(shapes, south, 13.8, 2, 0.12, FLOAT, 4.2);
  const east = new Axis(shed.at(shed.length, -HALF, 0).slice(0, 2) as Flat, shed.at(0, -HALF, 0).slice(0, 2) as Flat);
  for (const t of [5, 12.5, 20]) pane(shapes, east, t, 3, 0.12, 4.2, 6);
}

/** A little rescue boat on its float, with its nose to the east. */
function addBoat(shapes: Shapes, y: number) {
  shapes.color = rgb("#c9ccd0");
  shapes.prism([[186.2, y - 1.7], [190.4, y - 1.7], [190.4, y + 1.7], [186.2, y + 1.7]], 0.2, 0.8);
  shapes.color = RED;
  shapes.prism([[186.6, y - 1.2], [190.6, y - 1.2], [192.6, y], [190.6, y + 1.2], [186.6, y + 1.2]], 0.8, 2);
  shapes.color = WHITE;
  shapes.prism([[187.4, y - 0.8], [189.4, y - 0.8], [189.4, y + 0.8], [187.4, y + 0.8]], 2, 3.2);
}

function addRamp(shapes: Shapes) {
  const ramp = new Axis([188.6, 772.6], [209, 795.6]);
  const up = (t: number) => FLOAT + 0.2 + ((SHORE - FLOAT - 0.2) * t) / ramp.length;
  shapes.color = rgb("#c9ccd0");
  shapes.polygon([ramp.at(0, -1.5, up(0)), ramp.at(ramp.length, -1.5, up(ramp.length)), ramp.at(ramp.length, 1.5, up(ramp.length)), ramp.at(0, 1.5, up(0))], true);
  shapes.color = STEEL;
  shapes.newPart();
  const step = ramp.length / 10;
  for (const side of [-1.5, 1.5]) {
    for (const high of [0, 1.7]) shapes.beam(ramp.at(0, side, up(0) + high), ramp.at(ramp.length, side, up(ramp.length) + high), 0.35);
    for (let i = 0; i < 10; i++) {
      const [a, b] = [i * step, (i + 1) * step];
      shapes.beam(ramp.at(a, side, up(a) + (i % 2 ? 1.7 : 0)), ramp.at(b, side, up(b) + (i % 2 ? 0 : 1.7)), 0.22);
    }
  }
}

/** The landing on posts at the top, and the slope from there to the street. */
function addShoreEnd(shapes: Shapes) {
  shapes.color = STEEL;
  for (const post of [[205, 798], [205, 805], [213, 805]] as Flat[]) shapes.turned(post, [[0.5, 0], [0.5, SHORE - 0.6]], 8);
  shapes.color = CONCRETE;
  shapes.prism([[204, 796.6], [208, 796.6], [212, 792.6], [216, 796.6], [218, 796.6], [218, 806], [204, 806]], SHORE - 0.6, SHORE);
  shapes.polygon([[218, 796.6, SHORE], [231, 796.6, 0.1], [231, 806, 0.1], [218, 806, SHORE]], true);
  shapes.polygon([[218, 806, SHORE], [231, 806, 0.1], [218, 806, 0.1]], true);
}

function addFireboatDock(shapes: Shapes) {
  // The boom that keeps driftwood out.
  shapes.color = rgb("#a08a72");
  shapes.newPart();
  shapes.beam([163.5, 739.4, 0.4], [184, 760, 0.4], 0.9);
  shapes.color = CONCRETE;
  shapes.prism([[165.4, 739], [184, 738.2], [184.6, 750.5]], 0.2, FLOAT - 0.25);
  shapes.prism([[183.8, 764.6], [194, 764.4], [194.4, 776.2], [189.8, 780.8], [184.4, 775.8]], 0.2, FLOAT - 0.1);
  addDeck(shapes, [[183.2, 711.5], [185.4, 764.6]], { wide: 4, top: FLOAT, deck: "#e3d8c4", piles: 0 });
  addShed(shapes);
  for (const y of [718, 723, 728, 735]) addBoat(shapes, y);
  for (const pile of piles) {
    shapes.color = rgb("#a5503f");
    shapes.turned(pile, [[0.5, 0], [0.5, 9]], 8);
    shapes.color = WHITE;
    shapes.turned(pile, [[0.65, 9], [0.01, 10.2]], 8);
  }
  addShoreEnd(shapes);
  addRamp(shapes);
}

export const fireboatDock: Landmark = {
  add: addFireboatDock,
  replaces: [{ at: [173.1, 726.1], reach: 8 }],
  clearings: [{ from: [207, 800], to: [224, 814], reach: 12 }],
};
