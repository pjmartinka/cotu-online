// The Laurelhurst Theater on East Burnside: a plain blue box behind a marquee, an
// orange fan and a tall blade with its name. The faces of the sign, which light up
// at night, are in src/traffic/laurelhurstSign.ts. The boards behind them are here.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const BLUE = rgb("#a9cfd3");
const DEEP = rgb("#7fa9b0");
const ROOF = rgb("#f1f0ea");
const CHARCOAL = rgb("#59565f");
const ORANGE = rgb("#e9a23b");
const MAROON = rgb("#8e2243");
const DARK = rgb("#3f4a55");

/** The wall along Burnside, from west to east. Above 0 is south, over the sidewalk. */
const front = new Axis([2615.9, -310.4], [2633.1, -310.4]);
const WIDE = front.length;
const BACK = -55.2;
/** Where the lower front part ends and the auditorium starts. */
const SPLIT = -19.2;
const [LOW, HIGH] = [6, 8.6];

const spot = (t: number, side: number) => front.at(t, side, 0).slice(0, 2) as Flat;

/** The sign, about half again its real size. In meters along the front wall, out from it, and up. */
export const SIGN = {
  middle: 8.4,
  /** The fan and the two shoulders beside it, all in one plane. */
  fan: { side: 0.6, half: 6.4, low: 6.4, top: 14.6 },
  /** The boards with the movies on them come to a blunt point over the sidewalk. */
  boards: { half: 5.4, nose: 0.5, from: 0.5, out: 4.4, low: 3.5, top: 6.7 },
  /** A wedge, thin at the front so that we see more of the name. */
  blade: { from: 0.7, out: 3.5, nose: 0.4, half: 1.6, low: 7, top: 22.4, foot: 0.62 },
};

const { middle, fan, boards, blade } = SIGN;
export type Face = { from: Flat; to: Flat };
/** Left and right ends of every upright face, seen from in front of it. */
const face = (a: Flat, b: Flat): Face => ({ from: spot(middle + a[0], a[1]), to: spot(middle + b[0], b[1]) });
export const FACES = {
  fan: face([-fan.half, fan.side], [fan.half, fan.side]),
  westBoard: face([-boards.half, boards.from], [-boards.nose, boards.out]),
  eastBoard: face([boards.nose, boards.out], [boards.half, boards.from]),
  blade: face([blade.nose, blade.out], [blade.half, blade.from]),
};
/** On the sidewalk, under the boards. */
export const UNDER = spot(middle, 2.6);

function block(shapes: Shapes, color: number[], [t0, t1, s0, s1]: number[], low: number, high: number) {
  shapes.color = color;
  shapes.prism(outline(front, t0, t1, s0, s1), low, high);
}

function addBuilding(shapes: Shapes) {
  block(shapes, BLUE, [0, WIDE, SPLIT, 0], 0, LOW);
  block(shapes, DARK, [-0.2, WIDE + 0.2, SPLIT, 0.2], LOW, LOW + 0.3);
  block(shapes, ROOF, [0.5, WIDE - 0.5, SPLIT, -0.5], LOW + 0.3, LOW + 0.4);
  block(shapes, BLUE, [0, WIDE, BACK, SPLIT], 0, HIGH);
  block(shapes, DARK, [-0.2, WIDE + 0.2, BACK - 0.2, SPLIT + 0.2], HIGH, HIGH + 0.3);
  block(shapes, ROOF, [0.5, WIDE - 0.5, BACK + 0.5, SPLIT - 0.5], HIGH + 0.3, HIGH + 0.4);
  // The raised middle of the auditorium's roof, and the machines on the front one.
  block(shapes, ROOF, [4.5, WIDE - 4.3, BACK + 6.5, SPLIT - 7], HIGH + 0.4, HIGH + 1.5);
  for (const [t, s, r] of [[4.5, -9, 1.1], [7.5, -12, 1.5], [11.8, -10.5, 1]]) block(shapes, rgb("#c3c6c8"), [t - r, t + r, s - r, s + r], LOW + 0.4, LOW + 1.9);

  // Flat piers down the side, where the wall would be one long blank.
  const east = new Axis(spot(WIDE, 0), spot(WIDE, BACK));
  for (let t = -SPLIT + 0.8; t < east.length; t += 7) {
    shapes.color = DEEP;
    shapes.prism(outline(east, t - 0.6, t + 0.6, 0, 0.35), 0, HIGH - 0.5);
  }
  // Ledges along the sidewalk, and around the corner.
  block(shapes, DARK, [-0.2, 2.4, 0, 1.3], 3.1, 3.5);
  block(shapes, DARK, [14.2, WIDE + 1.1, 0, 1.3], 3.1, 3.5);
  block(shapes, DARK, [WIDE, WIDE + 1.1, -7, 0], 3.1, 3.5);
  shapes.color = DARK;
  pane(shapes, front, 1.3, 1.5, 0.12, 0, 2.5);
  pane(shapes, front, 15.5, 2, 0.12, 0.8, 2.7);
  pane(shapes, east, 3.5, 4.6, 0.12, 0.8, 2.7);
  // The way in, behind the boards.
  pane(shapes, front, middle, 7.6, 0.12, 0, 3);
  shapes.color = rgb("#f3c766");
  for (const t of [-2.4, 0, 2.4]) pane(shapes, front, middle + t, 1.7, 0.2, 0.2, 2.6);
}

function addSign(shapes: Shapes) {
  const at = (from: number, to: number) => [middle + from, middle + to];
  const { side, low } = fan;
  for (const sign of [-1, 1]) {
    const across = (from: number, to: number) => at(...((sign < 0 ? [-to, -from] : [from, to]) as Flat));
    block(shapes, CHARCOAL, [...across(3.9, 6.3), -2.6, side - 0.1], LOW, 8.3);
    block(shapes, CHARCOAL, [...across(3.9, 5.7), -3.4, side - 0.1], 8.3, 11.3);
  }
  block(shapes, ORANGE, [...at(-3.9, 3.9), -2.4, side - 0.1], low, fan.top - 0.3);

  const { half, nose, from, out } = boards;
  shapes.color = MAROON;
  shapes.prism([spot(middle - half, 0), spot(middle + half, 0), spot(middle + half, from), spot(middle + nose, out), spot(middle - nose, out), spot(middle - half, from)], boards.low, boards.top);

  // The blade is narrower at its foot.
  const ring = (reach: number, z: number): Vec[] => {
    const toward = (t: number, s: number): Vec => front.at(middle + t, s, z);
    const wide = blade.half + (blade.nose - blade.half) * reach;
    const end = blade.from + (blade.out - blade.from) * reach;
    return [toward(-blade.half, blade.from), toward(blade.half, blade.from), toward(wide, end), toward(-wide, end)];
  };
  const top = ring(1, blade.top - 0.2);
  shapes.loft([ring(blade.foot, blade.low + 0.2), top]);
  shapes.polygon(top, true);
  // What holds it up from behind.
  shapes.color = CHARCOAL;
  shapes.newPart();
  for (const t of [-1, 1]) shapes.beam(front.at(middle + t, 0.5, blade.top - 2.5), front.at(middle + t, -7, LOW), 0.25);
}

export const laurelhurstTheater: Landmark = {
  add: (shapes) => {
    addBuilding(shapes);
    addSign(shapes);
  },
  replaces: [{ at: [2624.5, -338], reach: 6 }],
  clearings: [{ from: spot(-2, 6), to: spot(WIDE + 5, 6), reach: 8 }, { from: spot(WIDE + 5, 0), to: spot(WIDE + 5, -14), reach: 5 }],
};
