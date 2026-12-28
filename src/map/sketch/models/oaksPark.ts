// Oaks Park: the big coaster, the ride that swings and spins, the Ferris wheel and
// the carousel. Everything that moves on them is drawn by src/traffic/rides.ts.
import { type Flat, toMeters } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec } from "./Shapes";

const add = (a: Vec, b: Vec, times = 1): Vec => [a[0] + b[0] * times, a[1] + b[1] * times, a[2] + b[2] * times];
const minus = (a: Vec, b: Vec) => add(a, b, -1);
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec): Vec => {
  const long = Math.hypot(...a) || 1;
  return [a[0] / long, a[1] / long, a[2] / long];
};
/** A direction on the ground, by compass. */
const compass = (degrees: number): Vec => [Math.sin((degrees * Math.PI) / 180), -Math.cos((degrees * Math.PI) / 180), 0];

const PINK = rgb("#d8479c");
const BLUE = rgb("#3c6fc9");
const TEAL = rgb("#45bdb6");
const CREAM = rgb("#f7efdc");
const PAD = rgb("#dcdad3");

// Adrenaline Peak. The real one is 22 meters tall. Its footprint is from the map
// data. In between, it's simplified: straight up, straight down, a loop, a turn
// high over the station, and a roll.
const SOUTH = toMeters(-122.662391, 45.471151);
const coaster = new Axis(SOUTH, toMeters(-122.662312, 45.471655));
const TALL = 28;
const LOOP = 8.6;
const loop = Array.from({ length: 11 }, (_, i): Vec => {
  const angle = ((i + 1) / 12) * Math.PI * 2;
  return [2.6 - i * 0.3, Math.sin(angle) * LOOP, 2 + (1 - Math.cos(angle)) * LOOP];
});
/** Along the pad from its south end, to the right, and up. */
const corners: Vec[] = [
  [36, -7.5, 3], [28, -7.6, 3], [22, -7.7, 3.6], [19.6, -7.8, 7], [19.2, -7.8, 14], [19.2, -7.8, 22], [18.2, -7.8, TALL - 1], [16.2, -7.8, TALL],
  [14.2, -7.8, TALL - 1.6], [13.6, -7.8, 21], [13.4, -7.8, 13], [12.4, -7.8, 6.5], [9.5, -7.8, 3], [5.6, -6.6, 2], [3.2, -3.4, 2],
  [2.8, 0, 2], ...loop, [-0.5, 0, 2], [-0.3, 3.6, 2.1], [2.4, 7.2, 2.6], [8, 8.6, 5], [17, 8.6, 11.5], [28, 8.8, 16.5], [40, 8.8, 18.4], [49, 8.2, 18.6],
  [54.5, 4.4, 18.2], [54.6, -1, 17.2], [50, -3.6, 15.8], [43, -1.6, 13.8], [35, 1.6, 11.6], [27, 3.6, 9.6], [20.5, 3.4, 7.6], [17.4, 0.6, 6], [20, -2, 4.8], [27, -1.6, 4],
  [35, -1.4, 3.3], [40.5, -2.8, 3], [41.4, -5.8, 3],
];
const ROLL: Flat = [44, 24]; // The part of the way back, along the pad, where it goes around once.

export type OnTrack = { at: Vec; ahead: Vec; right: Vec; up: Vec };
const STEPS = 5;
/** The whole track, a little more than a meter at a time. It ends where it starts. */
export const track: OnTrack[] = (() => {
  const n = corners.length;
  const spots = corners.flatMap((_, i) => {
    const [p, a, b, q] = [-1, 0, 1, 2].map((k) => corners[(i + k + n) % n]);
    return Array.from({ length: STEPS }, (_, k): Vec => {
      const t = k / STEPS;
      return a.map((v, j) => 0.5 * (2 * v + (b[j] - p[j]) * t + (2 * p[j] - 5 * v + 4 * b[j] - q[j]) * t * t + (3 * v - p[j] - 3 * b[j] + q[j]) * t ** 3)) as Vec;
    });
  });
  const places = spots.map((spot) => coaster.at(...spot));
  let right = coaster.at(0, 1, 0).map((v, i) => v - coaster.at(0, 0, 0)[i]) as Vec;
  // It starts out heading south, so its right is the pad's left.
  right = [-right[0], -right[1], 0];
  return places.map((at, i) => {
    const ahead = unit(minus(places[(i + 1) % places.length], places[(i - 1 + places.length) % places.length]));
    // Keep the rails level, even upside down.
    right = minus(right, [ahead[0] * dot(right, ahead), ahead[1] * dot(right, ahead), 0]);
    right = unit([right[0], right[1], 0]);
    right = unit(minus(right, ahead.map((v) => v * dot(right, ahead)) as Vec));
    const up = cross(ahead, right);
    const [t, , z] = spots[i];
    const share = i > places.length / 2 && z > 7 && z < 15 ? Math.min(1, Math.max(0, (ROLL[0] - t) / (ROLL[0] - ROLL[1]))) : 0;
    const turn = share * Math.PI * 2;
    return { at, ahead, right: add(right.map((v) => v * Math.cos(turn)) as Vec, up, Math.sin(turn)), up: add(up.map((v) => v * Math.cos(turn)) as Vec, right, -Math.sin(turn)) };
  });
})();

function addCoaster(shapes: Shapes) {
  shapes.color = PAD;
  shapes.prism(([[-3, -11.5], [58, -11.5], [58, 11.5], [-3, 11.5]] as Flat[]).map(([t, side]) => coaster.at(t, side, 0).slice(0, 2) as Flat), 0, 0.5);

  shapes.color = BLUE;
  // The tower it climbs, straight up.
  shapes.newPart();
  const posts = ([[21.5, -10], [21.5, -5.6], [15.9, -5.6], [15.9, -10]] as Flat[]);
  posts.forEach(([t, side], i) => {
    const [t1, side1] = posts[(i + 1) % 4];
    shapes.beam(coaster.at(t, side, 0), coaster.at(t, side, TALL - 3), 0.9);
    for (let z = 5; z < TALL; z += 5) shapes.beam(coaster.at(t, side, z), coaster.at(t1, side1, z), 0.5);
  });
  // Posts under the high parts, and two that lean against the loop.
  shapes.newPart();
  for (const [t, side, z] of [[17, 8.6, 11.5], [28, 8.8, 16.5], [40, 8.8, 18.4], [54.5, 4.4, 18.2], [54.6, -1, 17.2], [27, 3.6, 9.6]] as Vec[]) {
    shapes.beam(coaster.at(t, side, 0), coaster.at(t, side, z - 0.8), 1);
  }
  for (const side of [-1, 1]) shapes.beam(coaster.at(7, side * 8.5, 0), coaster.at(1.6, side * 5.5, 16.6), 0.9);

  shapes.color = PINK;
  shapes.newPart();
  track.forEach(({ at, right }, i) => {
    const next = track[(i + 1) % track.length];
    for (const s of [-1, 1]) shapes.beam(add(at, right, s), add(next.at, next.right, s), 0.75);
    if (i % 2 === 0) shapes.beam(add(at, right, -1), add(at, right, 1), 0.4);
  });
}

// AtmosFEAR, a third bigger than life. It swings across the screen, between its legs.
export const swing = { at: [...toMeters(-122.662605, 45.472869), 24] as Vec, along: compass(72), axle: compass(162), arm: 18.5 };

function addSwing(shapes: Shapes) {
  const { at, along, axle } = swing;
  const foot: Vec = [at[0], at[1], 0];
  const spot = (a: number, b: number, z: number): Vec => add(add([foot[0], foot[1], z], along, a), axle, b);
  shapes.color = PAD;
  shapes.prism(([[-12, -10], [12, -10], [12, 10], [-12, 10]] as Flat[]).map(([a, b]) => spot(a, b, 0).slice(0, 2) as Flat), 0, 0.6);
  shapes.color = BLUE;
  for (const b of [-1, 1]) {
    shapes.newPart();
    for (const a of [-1, 1]) shapes.beam(spot(a * 11, b * 8.5, 0), spot(0, b * 2.2, at[2]), 1.7);
    shapes.beam(spot(-5.8, b * 5.5, at[2] * 0.47), spot(5.8, b * 5.5, at[2] * 0.47), 0.8);
  }
  shapes.newPart();
  shapes.beam(spot(0, -3, at[2]), spot(0, 3, at[2]), 2.6);
}

// The Ferris wheel. In life it's nearly edge-on to the map's camera, so here it's turned to face it.
export const wheel = { at: [...toMeters(-122.661645, 45.472475), 13.5] as Vec, along: compass(40), axle: compass(130), radius: 10.5 };

function addWheel(shapes: Shapes) {
  const { at, along, axle } = wheel;
  shapes.color = rgb("#f4f2ec");
  for (const b of [-1, 1]) {
    shapes.newPart();
    for (const a of [-1, 1]) shapes.beam(add(add([at[0], at[1], 0], along, a * 6), axle, b * 3), add(at, axle, b * 1.5), 1);
  }
  shapes.color = TEAL;
  shapes.prism(([[-7, -4], [7, -4], [7, 4], [-7, 4]] as Flat[]).map(([a, b]) => add(add(at, along, a), axle, -b).slice(0, 2) as Flat).reverse(), 0, 1);
}

// The carousel from 1912, under its big teal roof, and the round one next door.
const CAROUSEL = toMeters(-122.66216, 45.472735);
const ROUND = toMeters(-122.661855, 45.47252);

function addRoundOnes(shapes: Shapes) {
  const ring = (radius: number, z: number) =>
    Array.from({ length: 8 }, (_, i): Vec => {
      const angle = ((i + 0.5) / 8) * Math.PI * 2;
      return [CAROUSEL[0] + Math.cos(angle) * radius, CAROUSEL[1] + Math.sin(angle) * radius, z];
    });
  shapes.color = CREAM;
  shapes.prism(ring(11.4, 0).map(([x, y]): Flat => [x, y]), 0, 5);
  shapes.color = TEAL;
  shapes.loft([ring(13, 4.6), ring(13, 5.4), ring(4, 9.6)]);
  shapes.loft([ring(3.6, 9.4), ring(3.6, 11), ring(4.4, 11), ring(0.01, 14)]);
  shapes.color = CREAM;
  shapes.newPart();
  ring(13, 5.5).forEach((low, i) => shapes.beam(low, ring(4, 9.7)[i], 0.45));

  for (const [color, profile] of [
    ["#3f7fd1", [[7.6, 0], [7.6, 3.4]]],
    ["#f6cf3f", [[7.9, 3.4], [7.9, 4], [5, 5]]],
    ["#e8524f", [[5, 5], [2.4, 5.9], [0.01, 6]]],
  ] as [string, Flat[]][]) {
    shapes.color = rgb(color);
    shapes.turned(ROUND, profile, 24);
  }
}

export const oaksPark: Landmark = {
  add(shapes) {
    addCoaster(shapes);
    addSwing(shapes);
    addWheel(shapes);
    addRoundOnes(shapes);
  },
  replaces: [{ at: CAROUSEL, reach: 7 }],
  clearings: [
    { from: SOUTH, to: coaster.at(58, 0, 0).slice(0, 2) as Flat, reach: 22 },
    { from: swing.at.slice(0, 2) as Flat, to: wheel.at.slice(0, 2) as Flat, reach: 22 },
  ],
};
