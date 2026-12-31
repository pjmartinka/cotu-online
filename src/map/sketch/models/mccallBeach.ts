// Audrey McCall Beach, just south of the Hawthorne Bridge, and the swimming dock
// beside it. The sand is about twice as wide as in life, so it shows from above.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { addDeck, addGangway, addPile } from "./docks";
import type { Shapes, Vec } from "./Shapes";

const waterline: Flat[] = [[237, 886], [236, 902], [236.5, 918], [238.5, 934], [240.5, 950], [240, 966], [243, 978], [249, 988]];
const grass: Flat[] = [[243, 885], [247, 896], [250, 912], [253, 930], [256.5, 948], [256, 964], [256.5, 978], [254, 988]];

/** A strip between two edges, drawn as one piece. */
function strip(shapes: Shapes, left: Flat[], right: Flat[], up: number) {
  const at = ([x, y]: Flat): Vec => [x, y, up];
  shapes.newPart();
  for (let i = 1; i < left.length; i++) shapes.polygon([at(left[i - 1]), at(right[i - 1]), at(right[i]), at(left[i])]);
}

function addTowel(shapes: Shapes, [x, y]: Flat, color: string) {
  shapes.color = rgb(color);
  shapes.prism([[x, y], [x + 3.4, y + 1], [x + 2.9, y + 2.7], [x - 0.5, y + 1.7]], 0.3, 0.5);
}

function addBeach(shapes: Shapes) {
  // Wet sand along the water, then dry.
  shapes.color = rgb("#d9c08d");
  strip(shapes, waterline, grass, 0.15);
  shapes.color = rgb("#f3dfab");
  strip(shapes, waterline.map(([x, y]): Flat => [x + 2.6, y]), grass, 0.28);

  addTowel(shapes, [243.5, 909], "#e8524f");
  addTowel(shapes, [246.5, 941], "#3fa7a0");
  addTowel(shapes, [247, 955], "#f0a63c");
  // One umbrella.
  shapes.color = rgb("#fdfcf8");
  shapes.newPart();
  shapes.beam([252, 951, 0.3], [252, 951, 4.4], 0.3);
  for (let i = 0; i < 8; i++) {
    const rim = (k: number): Vec => [252 + Math.cos((k / 8) * Math.PI * 2) * 3, 951 + Math.sin((k / 8) * Math.PI * 2) * 3, 3.6];
    shapes.color = rgb(i % 2 ? "#fdfcf8" : "#e8524f");
    shapes.polygon([[252, 951, 5], rim(i), rim(i + 1)]);
  }
  // Driftwood.
  shapes.color = rgb("#a08a72");
  shapes.newPart();
  shapes.beam([242, 924, 0.7], [248, 921, 0.7], 0.9);
  shapes.beam([244.5, 973, 0.7], [250, 976, 0.7], 0.8);
}

function addSwimmingDock(shapes: Shapes) {
  addDeck(shapes, [[225.8, 969.6], [244.5, 990.6]], { wide: 3.6, top: 1.2, deck: "#ded6c8", piles: 0 });
  for (const pile of [[224.2, 970.2], [227.2, 967.6], [234.2, 982], [242.4, 991.2]] as Flat[]) addPile(shapes, pile, 6);
  addGangway(shapes, [243.8, 989.8], [265.8, 1016], 1.4, 2.6);
  shapes.color = rgb("#e3d8c4");
  shapes.prism([[266.4, 1013.6], [269.4, 1017], [266, 1020], [263, 1016.6]], 0, 2.6);
  shapes.polygon([[269.4, 1017, 2.6], [274, 1022.4, 0.1], [270.6, 1025.4, 0.1], [266, 1020, 2.6]], true);
  // A ladder, for getting back out.
  shapes.color = rgb("#7c8790");
  shapes.newPart();
  const [x, y] = [234.8, 976.8];
  for (const s of [0, 1]) shapes.beam([x + s, y + s * 1.12, 0], [x + s, y + s * 1.12, 3], 0.3);
  for (const up of [0.4, 1.5, 2.6]) shapes.beam([x, y, up], [x + 1, y + 1.12, up], 0.25);
}

export const mccallBeach: Landmark = {
  add(shapes) {
    addBeach(shapes);
    addSwimmingDock(shapes);
  },
  clearings: [
    { from: [248, 900], to: [253, 990], reach: 8 },
    { from: [255, 1002], to: [270, 1020], reach: 7 },
  ],
};
