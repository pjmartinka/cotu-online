// The Commonwealth Building on Sixth, which opened as the Equitable: a flat grid of
// aluminum and sea-green glass. The top floor is open to the sky at its north end.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { type Box, block } from "./newmark";
import { addWalls } from "./pioneer";
import { Axis, type Shapes, outline, pane, windowKinds } from "./Shapes";

const METAL = rgb("#ececf0");
const PANEL = rgb("#9a92a3");
const GRANITE = rgb("#6b464a");
const DEEP = rgb("#2f6a68");
const TEAL = rgb("#52797c");
const ROOF = rgb("#e4e2dc");
const DECK = rgb("#b9a596");

/** The wall along Sixth, from Washington north. Above 0 is east, over the sidewalk. */
const sixth = new Axis([-529.5, -36.3], [-507.3, -93.5]);
const spot = (t: number, side: number) => sixth.at(t, side, 0).slice(0, 2) as Flat;
const LONG = sixth.length;
const DEPTH = 19.5;
const FLOOR = windowKinds.seaGreen.every[1];
const [BASE, TOP] = [FLOOR * 2, FLOOR * 13];
/** Where the open top floor starts. */
const TERRACE = LONG * 0.7;

/** A grid of bays over one wall. The glass itself is drawn by the shader. */
function addGrid(shapes: Shapes, wall: Axis, bays: number) {
  const bay = wall.length / bays;
  shapes.ownInk = true;
  shapes.newPart();
  shapes.color = PANEL;
  for (let z = BASE; z < TOP - 1; z += FLOOR) {
    for (let i = 0; i < bays; i++) {
      const [a, b] = [bay * (i + 0.07), bay * (i + 0.93)];
      shapes.polygon([wall.at(a, 0.06, z + 1.1), wall.at(b, 0.06, z + 1.1), wall.at(b, 0.06, z + 0.5), wall.at(a, 0.06, z + 0.5)]);
    }
  }
  shapes.color = METAL;
  for (let i = 0; i < bays; i++) pane(shapes, wall, bay * (i + 0.5), 0.14, 0.1, BASE, TOP - 0.6);
  shapes.ownInk = false;
  // Dark stone columns down at the sidewalk.
  shapes.color = GRANITE;
  for (let i = 0; i <= bays; i++) pane(shapes, wall, Math.min(wall.length - 0.5, Math.max(0.5, bay * i)), 1, 0.1, 0, BASE - 0.5);
}

function addTower(shapes: Shapes) {
  const whole: Box = [0, LONG, -DEPTH, 0];
  const south = new Axis(spot(0, -DEPTH), spot(0, 0));
  block(shapes, DEEP, whole, 0, BASE - 0.4, sixth);
  block(shapes, METAL, [-0.1, LONG + 0.1, -DEPTH, 0.1], BASE - 0.5, BASE + 0.2, sixth);
  addWalls(shapes, outline(sixth, ...whole), BASE, TOP - FLOOR, "seaGreen", METAL);
  addWalls(shapes, outline(sixth, 0, TERRACE, -DEPTH, 0), TOP - FLOOR, TOP, "seaGreen", METAL);
  block(shapes, ROOF, [0, TERRACE, -DEPTH, 0], TOP - 0.1, TOP, sixth);
  block(shapes, DECK, [TERRACE, LONG, -DEPTH, 0], TOP - FLOOR - 0.1, TOP - FLOOR, sixth);
  addGrid(shapes, sixth, 10);
  addGrid(shapes, south, 3);

  // The frame goes on around the terrace, with nothing in it.
  shapes.color = METAL;
  shapes.newPart();
  const high = TOP - 0.4;
  const posts: Flat[] = [[TERRACE + LONG * 0.1, 0], [TERRACE + LONG * 0.2, 0], [LONG, 0], [LONG, -DEPTH / 3], [LONG, (-DEPTH * 2) / 3], [LONG, -DEPTH]];
  for (const [t, s] of posts) shapes.beam(sixth.at(t - 0.4, s ? s : -0.4, TOP - FLOOR), sixth.at(t - 0.4, s ? s : -0.4, high), 0.8);
  shapes.beam(sixth.at(TERRACE, -0.4, high), sixth.at(LONG, -0.4, high), 0.8);
  shapes.beam(sixth.at(LONG - 0.4, 0, high), sixth.at(LONG - 0.4, -DEPTH, high), 0.8);
  // Somebody's lunch spot.
  shapes.color = rgb("#3fb0c4");
  for (const [t, s] of [[50, -6], [55, -11]]) shapes.turned(spot(t, s), [[1.7, TOP - 1.6], [0.1, TOP - 0.8]], 8);
}

function addRest(shapes: Shapes) {
  // What's on the roof, set back from the street.
  block(shapes, TEAL, [3, TERRACE - 2, -DEPTH, -9], TOP, TOP + 4, sixth);
  block(shapes, ROOF, [3.5, TERRACE - 2.5, -DEPTH + 0.5, -9.5], TOP + 4, TOP + 4.2, sixth);
  block(shapes, TEAL, [27, 37, -DEPTH - 4, -12], 0, 60, sixth);
  for (const t of [9, 23]) block(shapes, rgb("#c3c6c8"), [t, t + 6, -6.5, -3.5], TOP, TOP + 1.7, sixth);
  // The lower part behind, and the canopy over the door.
  block(shapes, ROOF, [0, LONG, -30, -DEPTH], 0, 30, sixth);
  block(shapes, METAL, [LONG * 0.7 + 0.5, LONG * 0.8 - 0.5, 0, 3], 3.6, 4, sixth);
}

export const commonwealth: Landmark = {
  add: (shapes) => {
    addTower(shapes);
    addRest(shapes);
  },
  replaces: [{ at: [-530, -69.5], reach: 5 }],
};
