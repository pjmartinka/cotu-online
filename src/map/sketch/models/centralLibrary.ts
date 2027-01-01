// Central Library: brick over limestone, tall arched windows all the way around, and
// a garden on the roof.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { type Box, block } from "./newmark";
import { arch } from "./schnitz";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const LIMESTONE = rgb("#e9e3d6");
const TRIM = rgb("#f8f4ea");
const BRICK = rgb("#c8654f");
const GLASS = rgb("#5c6b7c");
const BRONZE = rgb("#8a5a3a");
const PATINA = rgb("#8fc3b9");
const SEDUM = rgb("#b3b377");
const GRAVEL = rgb("#dcd6c8");
const MACHINE = rgb("#cfd3d6");
const HEDGE = rgb("#6fa04c");

/** The wall along Taylor, from 11th down to 10th. Below 0 is north, into the block. */
const taylor = new Axis([-970, 128.8], [-920.3, 147.2]);
const spot = (t: number, side: number) => taylor.at(t, side, 0).slice(0, 2) as Flat;
const LONG = taylor.length;
const DEPTH = 48.3;
const whole = (by = 0): Box => [-by, LONG + by, -DEPTH - by, by];

const [STONE, SILL, FRIEZE, CORNICE, TOP] = [7.4, 9, 17.6, 19.4, 21.8];
const BAYS = 9;

/** Three rows of windows, one over another. The ends stand out a little on Taylor. */
function addWall(shapes: Shapes, wall: Axis, front: boolean) {
  const corner = 2.6;
  const bay = (wall.length - corner * 2) / BAYS;
  shapes.color = LIMESTONE;
  const piers = [corner / 2, wall.length - corner / 2, ...(front ? [] : [corner + bay * 1.1, wall.length - corner - bay * 1.1])];
  for (const t of piers) pane(shapes, wall, t, piers.indexOf(t) < 2 ? corner : 1.1, 0.1, SILL, FRIEZE);
  for (let i = 0; i < BAYS; i++) {
    const t = corner + bay * (i + 0.5);
    shapes.color = TRIM;
    arch(shapes, wall, t, 3.4, 0.12, SILL, 14.6);
    pane(shapes, wall, t, 2.3, 0.12, 15.1, 17.2);
    shapes.color = GLASS;
    arch(shapes, wall, t, 2.7, 0.22, SILL + 0.2, 14.1);
    pane(shapes, wall, t, 1.8, 0.22, 15.4, 16.9);
    const door = front && Math.abs(i - 4) < 2;
    if (!door) for (const by of [-0.85, 0.85]) pane(shapes, wall, t + by, 1, 0.16, 3.2, 6);
    else {
      shapes.color = TRIM;
      arch(shapes, wall, t, 3.6, 0.16, 1.8, 6.9);
      shapes.color = BRONZE;
      arch(shapes, wall, t, 2.8, 0.26, 1.8, 6.5);
      // A balcony over each door.
      shapes.color = TRIM;
      shapes.prism(outline(wall, t - 1.9, t + 1.9, 0, 1.1), 7.5, 9);
    }
  }
  // The bars in the windows, thin enough to fade away from farther out.
  shapes.color = TRIM;
  shapes.newPart();
  for (let i = 0; i < BAYS; i++) {
    const t = corner + bay * (i + 0.5);
    for (const by of [-0.45, 0.45]) shapes.beam(wall.at(t + by, 0.25, SILL + 0.2), wall.at(t + by, 0.25, 13.6), 0.1);
    shapes.beam(wall.at(t - 1.3, 0.25, 12.6), wall.at(t + 1.3, 0.25, 12.6), 0.16);
  }
  // The railing along the top: dark gaps in a pale wall.
  shapes.color = rgb("#a9a294");
  for (let i = 0; i < BAYS; i++) pane(shapes, wall, corner + bay * (i + 0.5), bay - 1.3, 0.35, CORNICE + 1, TOP - 0.6);
}

function pyramid(shapes: Shapes, t: number, s: number, half: number, low: number, high: number) {
  const base = outline(taylor, t - half, t + half, s - half, s + half).map((p): Vec => [...p, low]);
  shapes.color = PATINA;
  base.forEach((p, i) => shapes.polygon([taylor.at(t, s, high), base[(i + 1) % 4], p], true));
}

function addRoof(shapes: Shapes) {
  block(shapes, GRAVEL, whole(-0.6), CORNICE, TOP - 1.2, taylor);
  const roof = TOP - 1.2;
  shapes.ownInk = true;
  for (const plot of [[12, 31, -46, -33], [9, 17, -15, -3], [35, 47, -46, -38], [37, 47, -13, -3], [25, 33, -32, -17]] as Box[]) block(shapes, SEDUM, plot, roof, roof + 0.2, taylor);
  shapes.ownInk = false;
  // The glass roof over the stairs, and its two little ones.
  block(shapes, TRIM, [6, 22, -32.5, -16.5], roof, roof + 1.2, taylor);
  pyramid(shapes, 14, -24.5, 8.6, roof + 1.2, roof + 6);
  pyramid(shapes, 29.5, -23.5, 2.4, roof, roof + 2.6);
  for (const box of [[20, 34, -13, -4], [36, 41, -33, -16]] as Box[]) block(shapes, MACHINE, box, roof, roof + 2, taylor);
}

/** The steps and low walls out on Tenth. */
function addFront(shapes: Shapes, tenth: Axis) {
  const middle = DEPTH / 2;
  for (const [out, high] of [[6, 0.6], [4.8, 1.2], [3.6, 1.8]]) {
    shapes.color = TRIM;
    shapes.prism(outline(tenth, middle - 8.5, middle + 8.5, 0, out), 0, high);
  }
  for (const way of [-1, 1]) {
    const beside = (near: number, far: number): Flat => (way < 0 ? [middle - far, middle - near] : [middle + near, middle + far]);
    shapes.color = LIMESTONE;
    shapes.prism(outline(tenth, ...beside(8.5, 10), 0, 6), 0, 2.6);
    shapes.color = HEDGE;
    shapes.prism(outline(tenth, ...beside(10.4, 22.5), 0.6, 4.6), 0, 1.8);
    shapes.color = TRIM;
    shapes.prism(outline(tenth, ...beside(10.2, 23.6), 5, 5.6), 0, 1.2);
    // A lamp like a full moon.
    const at = tenth.at(middle + way * 9.25, 4.6, 0);
    shapes.color = rgb("#3e4650");
    shapes.newPart();
    shapes.beam([at[0], at[1], 2.6], [at[0], at[1], 5], 0.35);
    shapes.color = rgb("#fff6d8");
    shapes.turned([at[0], at[1]], [[0.1, 4.9], [0.75, 5.4], [0.75, 6], [0.1, 6.5]], 10);
  }
}

export const centralLibrary: Landmark = {
  add: (shapes) => {
    block(shapes, LIMESTONE, whole(0.05), 0, STONE, taylor);
    block(shapes, TRIM, whole(0.35), STONE, STONE + 0.5, taylor);
    block(shapes, LIMESTONE, whole(0.05), STONE + 0.5, SILL, taylor);
    block(shapes, BRICK, whole(), SILL, FRIEZE, taylor);
    block(shapes, LIMESTONE, whole(0.15), FRIEZE, CORNICE, taylor);
    block(shapes, TRIM, whole(0.9), CORNICE, CORNICE + 0.6, taylor);
    // Low walls around the roof, so the garden inside shows.
    for (const [t0, t1, s0, s1] of [[0, LONG, -DEPTH, -DEPTH + 0.6], [0, LONG, -0.6, 0], [0, 0.6, -DEPTH, 0], [LONG - 0.6, LONG, -DEPTH, 0]] as Box[]) block(shapes, TRIM, [t0, t1, s0, s1], CORNICE + 0.6, TOP, taylor);
    const tenth = new Axis(spot(LONG, 0), spot(LONG, -DEPTH));
    addWall(shapes, taylor, false);
    addWall(shapes, tenth, true);
    addRoof(shapes);
    addFront(shapes, tenth);
  },
  replaces: [{ at: [-936.6, 115.2], reach: 4 }],
  clearings: [{ from: spot(4, 8), to: spot(LONG + 6, 8), reach: 9 }, { from: spot(LONG + 8, 4), to: spot(LONG + 8, -DEPTH), reach: 8 }],
};
