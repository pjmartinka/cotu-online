// The Armory: an 1890s brick fortress with a theater inside. The front is on 10th.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { type Box, block } from "./newmark";
import { arch } from "./schnitz";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const BASALT = rgb("#6f6a72");
const BRICK = rgb("#b75a45");
const BRICK_DARK = rgb("#98483a");
const STONE = rgb("#d9cdb8");
const ROOF = rgb("#8b8d93");
const GLASS = rgb("#46505f");
const SKY = rgb("#b9ced5");
const DARK = rgb("#3b3540");

/** The back wall, from 11th to 10th. Below 0 is north, toward Davis. */
const back = new Axis([-845, -425], [-785, -427]);
const LONG = back.length;
const DEPTH = 33;
const spot = (t: number, side: number) => back.at(t, side, 0).slice(0, 2) as Flat;
const [STONES, WALL, PARAPET] = [4.6, 11.6, 12.6];

/** A ring of teeth on top of something round. */
function teeth(shapes: Shapes, [x, y]: Flat, radius: number, low: number, count: number, size: number) {
  for (let i = 0; i < count; i++) {
    const turn = (i / count) * Math.PI * 2;
    const way = new Axis([x, y], [x + Math.cos(turn), y + Math.sin(turn)]);
    shapes.prism(outline(way, radius - size * 0.6, radius + 0.05, -size / 2, size / 2), low, low + size * 1.15);
  }
}

/** A turret that grows out of the wall. About twice as stout as life, and taller. */
function addTurret(shapes: Shapes, at: Flat) {
  shapes.color = BRICK;
  shapes.turned(at, [[0.1, 5.6], [1.75, 8], [1.75, 17.6]], 14);
  shapes.color = BRICK_DARK;
  shapes.turned(at, [[1.75, 17.2], [2.25, 18], [2.25, 19.2], [0.05, 19.2]], 14);
  teeth(shapes, at, 2.25, 19.2, 7, 1.05);
  shapes.color = DARK;
  for (const turn of [-0.25, 0.6, 1.45]) {
    const way = new Axis([at[0] + Math.cos(turn) * 1.8 + Math.sin(turn), at[1] + Math.sin(turn) * 1.8 - Math.cos(turn)], [at[0] + Math.cos(turn) * 1.8 - Math.sin(turn), at[1] + Math.sin(turn) * 1.8 + Math.cos(turn)]);
    const facing = new Axis(way.at(way.length, 0, 0).slice(0, 2) as Flat, way.at(0, 0, 0).slice(0, 2) as Flat);
    pane(shapes, facing, 1, 0.45, 0, 13, 15.4);
  }
}

/** Windows upstairs with a slit between each, for shooting out of, and smaller ones in the stone. */
function addWindows(shapes: Shapes, wall: Axis, from: number, to: number, count: number) {
  const bay = (to - from) / count;
  for (let i = 0; i < count; i++) {
    const t = from + bay * (i + 0.5);
    shapes.color = STONE;
    arch(shapes, wall, t, 1.9, 0.1, 6, 10.2);
    shapes.color = GLASS;
    arch(shapes, wall, t, 1.4, 0.18, 6.3, 9.9);
    arch(shapes, wall, t, 1.5, 0.12, 1.2, 3.7);
    if (i === 0) continue;
    shapes.color = DARK;
    pane(shapes, wall, t - bay / 2, 0.3, 0.1, 7, 9.2);
  }
}

/** One long low curve from side to side, held up by wooden trusses. */
function addRoof(shapes: Shapes) {
  const parts = 8;
  const at = (i: number): Flat => [-DEPTH + 0.6 + ((DEPTH - 1.2) / parts) * i, WALL + Math.sin((i / parts) * Math.PI) * 4.4];
  shapes.color = ROOF;
  shapes.newPart();
  for (let i = 0; i < parts; i++) {
    const [[s0, z0], [s1, z1]] = [at(i), at(i + 1)];
    shapes.polygon([back.at(7, s0, z0), back.at(LONG - 7, s0, z0), back.at(LONG - 7, s1, z1), back.at(7, s1, z1)]);
    shapes.polygon([back.at(LONG - 7, s0, z0), back.at(LONG - 0.6, s0, WALL), back.at(LONG - 0.6, s1, WALL), back.at(LONG - 7, s1, z1)]);
    shapes.polygon([back.at(0.6, s0, WALL), back.at(7, s0, z0), back.at(7, s1, z1), back.at(0.6, s1, WALL)]);
    if (i !== 2 && i !== 5) continue;
    // Skylights, lying on the curve.
    shapes.ownInk = true;
    shapes.color = SKY;
    const on = (t: number, share: number) => back.at(t, s0 + (s1 - s0) * share, z0 + (z1 - z0) * share + 0.08);
    for (let t = 13; t < LONG - 12; t += 6.5) shapes.polygon([on(t, 0.3), on(t + 1.8, 0.3), on(t + 1.8, 0.75), on(t, 0.75)]);
    shapes.ownInk = false;
    shapes.color = ROOF;
  }
}

export const armory: Landmark = {
  add: (shapes) => {
    const whole = (by: number): Box => [-by, LONG + by, -DEPTH - by, by];
    block(shapes, BASALT, whole(0.3), 0, STONES, back);
    block(shapes, BRICK, whole(0), STONES, WALL, back);
    for (const [t0, t1, s0, s1] of [[0, LONG, -DEPTH, -DEPTH + 0.6], [0, LONG, -0.6, 0], [0, 0.6, -DEPTH, 0], [LONG - 0.6, LONG, -DEPTH, 0]] as Box[]) block(shapes, BRICK_DARK, [t0, t1, s0, s1], WALL, PARAPET, back);
    addRoof(shapes);

    const east = new Axis(spot(LONG, 0), spot(LONG, -DEPTH));
    const north = new Axis(spot(LONG, -DEPTH), spot(0, -DEPTH));
    shapes.color = STONE;
    shapes.prism(outline(east, 0, DEPTH, 0, 0.35), STONES, STONES + 0.45);
    shapes.color = BRICK_DARK;
    shapes.prism(outline(east, 0, DEPTH, 0, 0.4), 10.7, 11.2);
    for (let t = 1; t < DEPTH; t += 2.1) if (Math.abs(t - 18) > 6) shapes.prism(outline(east, t - 0.6, t + 0.6, -0.6, 0), PARAPET, PARAPET + 1.1);
    for (let t = 3; t < LONG; t += 3) shapes.prism(outline(north, t - 0.7, t + 0.7, -0.6, 0), PARAPET, PARAPET + 1);

    addWindows(shapes, east, 0.8, 12.4, 4);
    addWindows(shapes, east, 23.6, 29.6, 2);
    addWindows(shapes, north, 4, LONG - 1, 14);

    // The way in, between the turrets.
    const middle = 18;
    shapes.color = BRICK;
    shapes.prism(outline(east, middle - 4.4, middle + 4.4, -1.6, 1), 0, 15);
    shapes.color = BRICK_DARK;
    for (const by of [-1.9, 0, 1.9]) shapes.prism(outline(east, middle + by - 0.6, middle + by + 0.6, -1.6, 1), 15, 16.1);
    shapes.color = STONE;
    arch(shapes, east, middle, 6, 1.1, 0, 7.4);
    shapes.color = DARK;
    arch(shapes, east, middle, 4.5, 1.2, 0, 6.6);
    // Little blind arches over it.
    shapes.color = STONE;
    for (let i = -2; i <= 2; i++) arch(shapes, east, middle + i * 1.1, 0.8, 1.1, 9.4, 12.4);
    for (const way of [-4.4, 4.4]) addTurret(shapes, east.at(middle + way, 1, 0).slice(0, 2) as Flat);

    // The one corner tower that's left of three.
    const tower = east.at(DEPTH - 0.6, -0.4, 0).slice(0, 2) as Flat;
    const sides = (radius: number) => Array.from({ length: 8 }, (_, i): Flat => [tower[0] + Math.cos(((i + 0.5) / 4) * Math.PI) * radius, tower[1] + Math.sin(((i + 0.5) / 4) * Math.PI) * radius]);
    shapes.color = BASALT;
    shapes.prism(sides(3.5), 0, STONES);
    shapes.color = BRICK;
    shapes.prism(sides(3.2), STONES, 16);
    shapes.color = BRICK_DARK;
    shapes.prism(sides(3.7), 16, 17.2);
    teeth(shapes, tower, 3.4, 17.2, 8, 1.3);
    shapes.color = DARK;
    const face = new Axis([tower[0] + 3, tower[1] + 1.2], [tower[0] + 3, tower[1] - 1.2]);
    for (const low of [7, 12]) pane(shapes, face, 1.2, 0.6, 0.1, low, low + 2.6);

    // On 11th, a gable like stairs, with two square turrets and cannonballs.
    const west = new Axis(spot(0, -DEPTH), spot(0, 0));
    for (const [half, high] of [[3.4, 13.6], [2.2, 14.8], [1, 16]]) block(shapes, BRICK, [-0.5, 0.6, -20.5 - half, -20.5 + half], WALL, high, back);
    shapes.color = DARK;
    arch(shapes, west, DEPTH - 20.5, 4, 0.6, 0, 6);
    for (const way of [-4.2, 4.2]) {
      block(shapes, BRICK, [-0.8, 0.8, -20.5 + way - 0.8, -20.5 + way + 0.8], 0, 15.4, back);
      shapes.color = STONE;
      shapes.turned(spot(0, -20.5 + way), [[0.2, 15.4], [0.65, 15.9], [0.65, 16.3], [0.05, 16.9]] as Flat[], 10);
    }
  },
  replaces: [{ at: [-815.5, -442.5], reach: 4 }],
  clearings: [{ from: [-777, -424], to: [-777, -466], reach: 8 }, { from: [-770, -412], reach: 5 }],
  // The Henry, the condos across the way in. They're really 51 meters, and would hide the whole roof.
  facades: [{ at: [-814.5, -412], reach: 5, look: 0, tall: 16, over: 40 }],
};
