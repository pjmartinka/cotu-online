// A trial of drawing people in the order a cartoonist does. First the gesture,
// then one lopsided mass that carries the weight, then the head, feet and
// limbs placed to answer it, and clothes last. Everything is measured off the
// mass, so there's no base body underneath. Not used by the site yet.
//
// Everyone here faces right. Turn the pen around for the other way.
import { COLORS, type Look, SKINS } from "../look";
import { BOTTOMS, PRINTS, SLEEVES, SLOGANS, TOPS, contrast, drawShoe, printColor } from "./body";
import { type Mood, drawBeard, drawBrows, drawEarrings, drawEyes, drawGlasses, drawMouth, drawNose, drawSkin, skullOf } from "./face";
import { hairBehind, hairInFront } from "./hair";
import { drawHat, flattensHair } from "./hats";
import { INK, type Pen, type Spot, brightness, darker, dot, inside, line, mix, outline, poster, shape, through } from "./pen";

/** How far down, then where the back edge and the front edge are. The two sides are never the same. */
type Rib = [number, number, number];
type MassKind = {
  ribs: Rib[];
  /** Half the width, as a share of the height. */
  wide: [number, number];
  /** How far down the arms start. */
  shoulder: number;
  neck: [number, number];
};
const MASSES = {
  // Chest high at the back, belly sliding down the front.
  sag: { ribs: [[0, -0.36, 0.3], [0.1, -0.8, 0.5], [0.34, -1, 0.8], [0.62, -0.78, 1.02], [0.84, -0.4, 0.95], [1, -0.2, 0.6]], wide: [0.42, 0.62], shoulder: 0.17, neck: [-3, 7] },
  belly: { ribs: [[0, -0.3, 0.24], [0.1, -0.52, 0.36], [0.35, -0.6, 0.72], [0.6, -0.52, 1.12], [0.82, -0.52, 1.1], [1, -0.55, 0.66]], wide: [0.42, 0.6], shoulder: 0.15, neck: [-2, 5] },
  // One side nearly plumb, the other a long slope.
  triangle: { ribs: [[0, -0.14, 0.14], [0.08, -0.26, 0.24], [0.5, -0.74, 0.38], [1, -1.3, 0.56]], wide: [0.42, 0.72], shoulder: 0.13, neck: [0, 8] },
  wedge: { ribs: [[0, -0.36, 0.34], [0.05, -1, 0.82], [0.16, -1.08, 1], [0.55, -0.62, 0.78], [1, -0.4, 0.42]], wide: [0.38, 0.56], shoulder: 0.13, neck: [-3, 4] },
  pillow: { ribs: [[0, -0.34, 0.34], [0.1, -0.7, 0.66], [0.34, -1.02, 1], [0.58, -1.06, 1.12], [0.82, -0.9, 1.02], [1, -0.62, 0.7]], wide: [0.62, 0.86], shoulder: 0.24, neck: [-9, -3] },
  sliver: { ribs: [[0, -0.36, 0.36], [0.06, -0.98, 0.84], [0.45, -0.58, 0.5], [0.72, -0.62, 0.42], [1, -0.78, 0.5]], wide: [0.2, 0.3], shoulder: 0.11, neck: [4, 12] },
  slab: { ribs: [[0, -0.42, 0.4], [0.05, -0.96, 0.88], [0.14, -1.05, 1], [0.6, -0.96, 1.06], [1, -0.76, 1]], wide: [0.36, 0.52], shoulder: 0.15, neck: [-5, 1] },
  noodle: { ribs: [[0, -0.5, 0.45], [0.07, -0.95, 0.85], [0.5, -0.85, 1.05], [1, -1, 0.95]], wide: [0.13, 0.22], shoulder: 0.12, neck: [2, 13] },
  pear: { ribs: [[0, -0.24, 0.22], [0.09, -0.46, 0.36], [0.4, -0.52, 0.46], [0.74, -1.18, 0.74], [0.9, -1.2, 0.8], [1, -1.02, 0.72]], wide: [0.36, 0.56], shoulder: 0.15, neck: [0, 8] },
  // All upper back, with the head hung out in front.
  hunch: { ribs: [[0, -0.6, 0.3], [0.08, -1, 0.4], [0.32, -1.16, 0.6], [0.65, -0.8, 0.82], [1, -0.5, 0.62]], wide: [0.36, 0.56], shoulder: 0.2, neck: [-4, 3] },
} satisfies Record<string, MassKind>;
export type Mass = keyof typeof MASSES;
export const MASS_NAMES = Object.keys(MASSES) as Mass[];

export type ArmPose = "hang" | "hip" | "pocket" | "belly" | "wave" | "chin" | "back" | "fold" | "reach";

/** An attitude, as a whole: the parts only mean something together. */
type Gesture = {
  /** How far the shoulders are ahead of the hips, and how the spine bows between, as shares of the mass's height. */
  lean: number;
  bow: number;
  /** Tips of the shoulders and hips. They mostly oppose each other. */
  shoulders: number;
  hips: number;
  /** The head: how far ahead of the neck, and its tip. */
  ahead: number;
  nod: number;
  /** Where the back and front foot go, as shares of the leg, from under the weight. */
  feet: [number, number];
  /** How much each knee gives. */
  knees: [number, number];
  /** The near arm, then the far one. */
  arms: [ArmPose, ArmPose][];
};
const GESTURES = {
  slouch: { lean: -0.16, bow: 0.13, shoulders: 0.05, hips: -0.08, ahead: 0.3, nod: 0.05, feet: [-0.12, 0.3], knees: [0.02, 0.08], arms: [["pocket", "pocket"], ["hang", "hang"], ["hang", "pocket"]] },
  hipshot: { lean: 0.04, bow: -0.12, shoulders: 0.13, hips: -0.16, ahead: 0.05, nod: -0.07, feet: [-0.05, 0.5], knees: [-0.02, 0.1], arms: [["hip", "hang"], ["hang", "hip"], ["hip", "wave"]] },
  proud: { lean: -0.12, bow: 0.14, shoulders: -0.1, hips: 0.04, ahead: -0.05, nod: -0.1, feet: [-0.22, 0.28], knees: [-0.03, -0.02], arms: [["hip", "hip"], ["back", "back"], ["fold", "fold"]] },
  droop: { lean: 0.17, bow: -0.15, shoulders: 0.12, hips: 0, ahead: 0.42, nod: 0.14, feet: [-0.14, 0.16], knees: [0.09, 0.09], arms: [["hang", "hang"]] },
  plant: { lean: 0.03, bow: -0.03, shoulders: 0.09, hips: 0.03, ahead: 0.05, nod: 0.02, feet: [-0.42, 0.4], knees: [-0.04, 0.05], arms: [["hang", "hang"], ["fold", "fold"], ["hip", "hang"]] },
  sway: { lean: 0.24, bow: 0.07, shoulders: -0.08, hips: 0.1, ahead: 0.05, nod: -0.06, feet: [-0.32, 0.12], knees: [-0.05, 0.06], arms: [["hang", "reach"], ["hip", "reach"], ["back", "hip"]] },
  shy: { lean: 0.07, bow: -0.06, shoulders: -0.08, hips: 0.09, ahead: 0.12, nod: 0.12, feet: [-0.08, 0.1], knees: [0.05, -0.04], arms: [["belly", "back"], ["back", "back"], ["belly", "hang"]] },
  hello: { lean: -0.08, bow: 0.08, shoulders: -0.13, hips: 0.1, ahead: 0.06, nod: 0.07, feet: [-0.1, 0.34], knees: [0, 0.07], arms: [["hang", "wave"], ["pocket", "wave"], ["hip", "wave"]] },
  ponder: { lean: 0.02, bow: -0.09, shoulders: 0.09, hips: -0.07, ahead: 0.22, nod: 0.1, feet: [-0.05, 0.32], knees: [0, 0.08], arms: [["chin", "hang"], ["chin", "hip"]] },
} satisfies Record<string, Gesture>;
export type GestureName = keyof typeof GESTURES;
export const GESTURE_NAMES = Object.keys(GESTURES) as GestureName[];

export type Sketch = {
  gesture: GestureName;
  /** How strongly it's played. 1 is as written. */
  push: number;
  arms: [ArmPose, ArmPose];
  mass: Mass;
  /** Heights of the head, the mass and the legs. One is big, one middling and one small. */
  head: number;
  body: number;
  legs: number;
  /** Half the width of the mass. */
  wide: number;
  neck: number;
  /** Limbs, at the thick end. They taper. */
  armWidth: number;
  legWidth: number;
  arm: number;
  headWide: number;
  /** How far the face is turned, from 0 to 1. */
  turn: number;
};

const EDGE = 3.6;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: Spot, b: Spot, t: number): Spot => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** Every spot along a smooth line through these. */
function sample(spots: Spot[], per = 10): Spot[] {
  const at = (i: number) => spots[Math.max(0, Math.min(spots.length - 1, i))];
  const out: Spot[] = [];
  for (let i = 0; i < spots.length - 1; i++) {
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const [x, y] = [0, 1].map((d) => 0.5 * (2 * at(i)[d] + (at(i + 1)[d] - at(i - 1)[d]) * t + (2 * at(i - 1)[d] - 5 * at(i)[d] + 4 * at(i + 1)[d] - at(i + 2)[d]) * t * t + (3 * at(i)[d] - at(i - 1)[d] - 3 * at(i + 1)[d] + at(i + 2)[d]) * t ** 3));
      out.push([x, y]);
    }
  }
  return [...out, spots[spots.length - 1]];
}

/** Both sides of a limb that changes thickness along the way. */
function sidesOf(spots: Spot[], from: number, to: number): [Spot[], Spot[]] {
  const n = spots.length - 1;
  const sides: [Spot[], Spot[]] = [[], []];
  spots.forEach(([x, y], i) => {
    const [a, b] = [spots[Math.max(0, i - 1)], spots[Math.min(n, i + 1)]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const half = lerp(from, to, i / n) / 2;
    const [nx, ny] = [(-(b[1] - a[1]) / long) * half, ((b[0] - a[0]) / long) * half];
    sides[0].push([x + nx, y + ny]);
    sides[1].push([x - nx, y - ny]);
  });
  return sides;
}
const trace = (pen: Pen, spots: Spot[]) => spots.forEach((spot, i) => (i ? pen.lineTo(...spot) : pen.moveTo(...spot)));
const loop = (pen: Pen, a: Spot[], b: Spot[]) => {
  trace(pen, [...a, ...[...b].reverse()]);
  pen.closePath();
};

/** The construction: where everything goes, before anything is drawn. */
export function construct(look: Look, sketch: Sketch) {
  const { body, legs, wide, push } = sketch;
  const gesture: Gesture = GESTURES[sketch.gesture];
  const mass: MassKind = MASSES[sketch.mass];
  const hipY = -6 - legs;
  // 1. The gesture: a line from the hips to the neck.
  const hip: Spot = [0, hipY];
  const top: Spot = [gesture.lean * push * body, hipY - body];
  const middle: Spot = [top[0] / 2 + gesture.bow * push * body * 2, hipY - body / 2];
  const spine = (t: number): Spot => {
    if (t > 1) return [hip[0] - (middle[0] - hip[0]) * (t - 1) * 0.5, hipY + (t - 1) * body];
    return between(between(top, middle, t), between(middle, hip, t), t);
  };
  const tip = (t: number) => lerp(gesture.shoulders, gesture.hips, Math.min(1, t)) * push;
  // 2. The mass, hung on that line.
  const ribs = mass.ribs;
  const edges = [1, 2].map((side) => sample(ribs.map((rib): Spot => [rib[0], rib[side]]), 8));
  const edgeAt = (side: -1 | 1, t: number) => {
    const edge = edges[side < 0 ? 0 : 1];
    const i = Math.max(1, edge.findIndex(([at]) => at >= Math.min(1, t)));
    const [a, b] = [edge[i - 1], edge[i]];
    return lerp(a[1], b[1], Math.min(1, (Math.min(1, t) - a[0]) / (b[0] - a[0] || 1)));
  };
  /** A place on the mass: `across` is 0 on the spine, -1 at the back edge and 1 at the front one. */
  const on = (across: number, t: number, out = 0): Spot => {
    const side = across < 0 ? -1 : 1;
    const u = edgeAt(side, t) * Math.abs(across) * wide + side * out;
    const [x, y] = spine(t);
    // Clothes that run past the mass spread a little on their own.
    return [x + Math.cos(tip(t)) * u, y + Math.sin(tip(t)) * u];
  };
  // 3. The head answers the mass: ahead of it, or back over it.
  const size = sketch.head / 96;
  const skull = skullOf(look);
  const chin = (skull.chinY - 4) * size;
  const neckAt = on(0, 0);
  const headAt: Spot = [neckAt[0] + gesture.ahead * push * (10 + sketch.head * 0.16), neckAt[1] - Math.max(-body * 0.2, sketch.neck) - chin];
  // 4. The feet go wherever they hold all that up.
  const bulk = [0.25, 0.5, 0.75].map((t) => (on(-1, t)[0] + on(1, t)[0]) / 2).reduce((a, b) => a + b) / 3;
  const area = body * wide * 1.6;
  const headArea = sketch.head * sketch.head * 0.7;
  const balance = (bulk * area + headAt[0] * headArea) / (area + headArea);
  const narrow = Math.min(legs, 48);
  const base = lerp(on(-1, 1)[0], on(1, 1)[0], 0.5);
  const under = lerp(base, balance, 0.75);
  const least = sketch.legWidth * 0.62;
  const spread = Math.max(1, (least * 2) / ((gesture.feet[1] - gesture.feet[0]) * narrow));
  const hipAt = (i: number) => between(on(-1, 0.95), on(1, 0.95), i ? 0.7 : 0.3);
  // Short legs can't reach far sideways.
  const stride = legs * 0.4 + 4;
  const feet = gesture.feet.map((x, i): Spot => {
    const at = under + x * narrow * spread + (i ? 1 : -1) * wide * 0.12;
    return [Math.max(hipAt(i)[0] - stride, Math.min(hipAt(i)[0] + stride, at)), -6];
  });
  const legPath = (i: 0 | 1): Spot[] => {
    const joint = hipAt(i);
    const knee = between(joint, feet[i], 0.52);
    return sample([joint, [knee[0] + gesture.knees[i] * push * legs * 1.3, knee[1]], feet[i]]);
  };
  // 5. Arms reach for somewhere on the figure, not off into the air.
  const armPath = (i: 0 | 1): Spot[] => {
    const side = i ? 1 : -1;
    const pose = sketch.arms[i];
    const long = sketch.arm;
    const from = on(side * 0.84, mass.shoulder);
    // Hanging hands stay out by the hips, wherever the lean has put the shoulders.
    const clear = on(side * 0.8, 0.95)[0];
    const down: Spot = [side < 0 ? Math.min(from[0] - 3, clear) : Math.max(from[0] + 3, clear), from[1] + long];
    const targets: Record<ArmPose, Spot> = {
      hang: down,
      hip: on(side * 0.92, 0.82, 1),
      pocket: on(side * 0.72, 1.02),
      belly: on(0.45, 0.58),
      wave: [from[0] + long * 0.46, from[1] - long * 0.6],
      chin: [headAt[0] + size * 14, headAt[1] + chin + 3],
      back: on(side * 0.55, 0.72),
      fold: on(-side * 0.5, side < 0 ? 0.4 : 0.5),
      reach: [from[0] + long * 0.8, from[1] + long * 0.32],
    };
    const hand = targets[pose];
    const span = Math.hypot(hand[0] - from[0], hand[1] - from[1]) || 1;
    const bend = Math.min(long * 0.42, Math.sqrt(Math.max(0, (long * long - span * span) / 4)));
    const [nx, ny] = [-(hand[1] - from[1]) / span, (hand[0] - from[0]) / span];
    // Elbows go out from the body, or down when the hand is up.
    const want: Spot = pose === "wave" || pose === "reach" || pose === "chin" ? [0.3, 1] : pose === "fold" || pose === "belly" ? [side, 0.8] : [side, 0.1];
    const way = Math.sign(nx * want[0] + ny * want[1]) || 1;
    const give = pose === "hang" ? long * 0.07 : Math.max(bend, long * 0.08);
    const elbow = between(from, hand, 0.5);
    return sample([from, [elbow[0] + nx * way * give, elbow[1] + ny * way * give], hand]);
  };
  return { spine, on, tip, headAt, neckAt, size, chin, feet, legPath, armPath, balance, gesture, skull, nod: gesture.nod * push };
}

/** The gesture and the mass on their own, the way they'd be roughed in. */
export function drawRough(pen: Pen, look: Look, sketch: Sketch, color = "#2f49d1") {
  const { spine, on, headAt, feet } = construct(look, sketch);
  const steps = Array.from({ length: 25 }, (_, i) => i / 24);
  pen.save();
  pen.lineCap = pen.lineJoin = "round";
  shape(pen, null, () => loop(pen, steps.map((t) => on(-1, t)), steps.map((t) => on(1, t))), 4.6, color);
  line(pen, "#d63a3f", 3, headAt, spine(0), spine(0.5), spine(1), between(feet[0], feet[1], 0.5));
  pen.restore();
}

export function drawFigure(pen: Pen, look: Look, sketch: Sketch, mood: Mood = "calm") {
  const { spine, on, tip, headAt, neckAt, size, chin, feet, legPath, armPath, skull, nod } = construct(look, sketch);
  const { body, legs, wide, armWidth, legWidth } = sketch;
  const top = TOPS[look.top];
  const bottom = BOTTOMS[look.bottom];
  const skin = SKINS[look.skin];
  const color = COLORS[look.topColor];
  const second = contrast(color, COLORS[look.topColor2]);
  const pants = COLORS[look.pantsColor];
  const flat = flattensHair(look);
  const isDress = (top.flare ?? 0) > 4;
  const isSkirt = !isDress && bottom.skirt !== undefined;

  // Lines stay equally thick on every size of head.
  const face = (draw: () => void, turned = 0) => {
    const native = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, "lineWidth") as Required<PropertyDescriptor>;
    const thick = Math.min(1.4, 0.74 / size);
    pen.save();
    pen.translate(...headAt);
    pen.rotate(nod);
    pen.scale(size, size);
    if (turned) pen.translate(turned * sketch.turn * skull.cheek * 0.24, 0);
    else pen.scale(sketch.headWide, 1 / Math.sqrt(sketch.headWide));
    Object.defineProperty(pen, "lineWidth", { configurable: true, get: () => native.get.call(pen), set: (v: number) => native.set.call(pen, v * thick) });
    draw();
    delete (pen as { lineWidth?: number }).lineWidth;
    pen.restore();
  };

  pen.save();
  pen.lineCap = "round";
  pen.lineJoin = "round";
  face(() => hairBehind(pen, look, skull, flat));

  const steps = (from: number, to: number) => Array.from({ length: 21 }, (_, i) => lerp(from, to, i / 20));
  /** A piece of clothing cut from the mass, between two heights. Its hem wraps around. */
  const cut = (from: number, to: number, loose = 0, flare = 0) => {
    const out = (t: number) => loose + Math.max(0, t - Math.min(1, from + 0.5)) * flare;
    const back = steps(from, to).map((t) => on(-1, t, out(t)));
    const front = steps(from, to).map((t) => on(1, t, out(t)));
    const [a, b] = [back[20], front[20]];
    const hem = sample([a, [lerp(a[0], b[0], 0.55), lerp(a[1], b[1], 0.55) + 2 + wide * 0.07], b], 8);
    return { back, front, hem, path: () => { trace(pen, [...back, ...hem, ...[...front].reverse()]); pen.closePath(); } };
  };

  // Far arm, when it's behind everything.
  const arm = (i: 0 | 1) => {
    const pose = sketch.arms[i];
    const spots = armPath(i);
    const [a, b] = sidesOf(spots, armWidth, armWidth * 0.72);
    const covered = top.sleeve || top.print === "quilt" ? 7 : 0;
    const behind = i === 1;
    shape(pen, skin, () => loop(pen, a.slice(covered), b.slice(covered)), EDGE);
    if (pose !== "pocket" && pose !== "back") {
      const end = spots[spots.length - 1];
      const near = spots[spots.length - 5];
      const r = armWidth * 0.34 + 2.2;
      const thumb = pose === "wave" || pose === "reach" ? -1 : i ? 1 : -1;
      pen.save();
      pen.translate(...end);
      pen.rotate(Math.atan2(end[1] - near[1], end[0] - near[0]));
      line(pen, INK, r * 0.8 + EDGE * 1.6, [0, thumb * r * 0.5], [r * 0.8, thumb * r * 1.1]);
      shape(pen, skin, () => pen.ellipse(r * 0.55, 0, r * 1.35, r, 0, 0, Math.PI * 2), EDGE);
      line(pen, skin, r * 0.8, [0, thumb * r * 0.3], [r * 0.8, thumb * r * 1.1]);
      dot(pen, skin, -r * 0.5, 0, r * 0.8, armWidth * 0.36 - 1.2);
      pen.restore();
    }
    if (!covered) {
      if (!behind) dot(pen, skin, ...spots[0], armWidth * 0.4);
      return;
    }
    const sleeve = top.print === "quilt" ? 1 : top.sleeve;
    const part = spots.slice(0, Math.round(spots.length * (sleeve < 0.5 ? 0.46 : 0.86)));
    const w = armWidth + 2.4 + (top.loose ?? 0) * 0.8;
    const [c, d] = sidesOf(part, w, sleeve < 0.5 ? w * 1.04 : w * 0.82);
    const [outer, inner] = i ? [d, c] : [c, d];
    const [bandFill, bands] = SLEEVES[top.print as keyof typeof SLEEVES]?.(second) ?? [null, null];
    const fill = bandFill ?? (top.bib || top.print === "quilt" ? COLORS[look.topColor2] : color);
    const area = () => loop(pen, outer, inner);
    shape(pen, fill, area, 0);
    dot(pen, fill, ...part[0], w * 0.44);
    const { print } = top;
    if (print && ["stripes", "dots", "flowers", "plaid", "leopard", "checks", "hearts"].includes(print)) inside(pen, area, () => PRINTS[print](pen, color, second, { top: part[0][1] - 40, low: part[0][1] + 70, wide: wide * 1.4 + sketch.arm + 14 }));
    else if (bands) for (let k = 5; k < part.length - 3; k += 6) line(pen, bands, w * 0.5, outer[k], inner[k]);
    // The line opens at the shoulder, so the arm grows out of the mass.
    const open = Math.round(part.length * (sleeve < 0.5 ? 0.42 : 0.26));
    const crosses = pose === "fold" || pose === "belly" || pose === "chin";
    shape(pen, null, () => trace(pen, [...outer.slice(crosses ? 3 : 1), ...inner.slice(open).reverse()]), EDGE);
  };
  const inFront = (i: 0 | 1) => (i === 0 ? sketch.arms[0] !== "back" : sketch.arms[1] === "fold" || sketch.arms[1] === "belly");
  for (const i of [1, 0] as const) if (!inFront(i)) arm(i);

  // Legs: one line each from the mass to the ground. The front one is farther off.
  const long = Math.max(bottom.long, 9 / legs);
  const bare = isDress || isSkirt || long < 0.8;
  const across = Math.hypot(on(1, 0.95)[0] - on(-1, 0.95)[0], on(1, 0.95)[1] - on(-1, 0.95)[1]);
  const thigh = Math.max(legWidth * 1.1, across * 0.5);
  const paint = (path: () => void) => {
    shape(pen, pants, path, 0);
    const { print } = bottom;
    if (print) inside(pen, path, () => PRINTS[print](pen, pants, contrast(pants, second), { top: -legs - body * 0.4, low: 0, wide: wide * 2 + 20 }));
  };
  const seat = cut(0.7, 1);
  if (!isDress && !isSkirt) shape(pen, null, seat.path, EDGE * 2);
  for (const i of [1, 0] as const) {
    const spots = legPath(i);
    if (bare || long < 0.93) {
      const [a, b] = sidesOf(spots, bare ? Math.min(thigh * 0.8, legWidth * 1.25) : legWidth * 0.7, legWidth * 0.66);
      shape(pen, skin, () => loop(pen, a, b), EDGE);
    }
    const foot = Math.max(0.95, Math.min(1.3, legWidth / 10));
    pen.save();
    pen.translate(feet[i][0], 6);
    pen.scale(foot * 1.12, foot);
    drawShoe(pen, look, 0, -12, i === 0 && sketch.turn < 0.35 ? -1 : 1, skin);
    pen.restore();
    if (isDress || isSkirt) continue;
    const part = spots.slice(0, Math.max(6, Math.round(spots.length * Math.min(0.94, long))));
    const reach = part.length / spots.length;
    const [a, b] = sidesOf(part, thigh, lerp(thigh, legWidth * Math.min(1.5, bottom.hem) * 1.05, reach));
    const area = () => loop(pen, a, b);
    paint(area);
    shape(pen, null, area, EDGE);
  }
  if (!isDress && !isSkirt) paint(seat.path);

  // Neck.
  const neckWide = Math.max(4.5, Math.min(14, sketch.head * 0.2, wide * 0.9));
  if (sketch.neck > 0) {
    const under: Spot = [headAt[0], headAt[1] + chin * 0.6];
    const low = on(0, 0.05);
    line(pen, INK, neckWide + EDGE * 1.7, low, under);
    line(pen, skin, neckWide, on(0, 0.08), under);
  }

  // The mass, dressed.
  const tucked = !isDress && !top.loose && !top.low && !top.bib && look.top % 2 === 0;
  const hemAt = isDress ? 1 + (legs / body) * 0.5 : tucked ? 0.84 : 1 + Math.min(0.28, (top.low ?? 0) / body) + 0.02;
  if (isSkirt) {
    const skirt = cut(0.7, 1 + (legs / body) * Math.min(0.8, bottom.long), 0.5, (bottom.skirt ?? 0) * 1.6);
    paint(skirt.path);
    shape(pen, null, skirt.path, EDGE);
  }
  const shirt = cut(0, hemAt, tucked || top.bib ? 0 : 0.8 + (top.loose ?? 0) * 0.4, isDress ? 16 : top.bib ? 0 : 3);
  const main = top.bib ? second : top.bare ? skin : color;
  shape(pen, main, shirt.path, 0);
  const slant = (t: number) => Math.atan2(spine(t)[0] - spine(Math.max(0, t - 0.4))[0], spine(t)[1] - spine(Math.max(0, t - 0.4))[1]);
  const center = (t: number): Spot => between(on(-1, t), on(1, t), 0.5 + 0.1 * sketch.turn);
  inside(pen, shirt.path, () => {
    const y0 = neckAt[1];
    const low = y0 + hemAt * body;
    if (top.print) {
      pen.save();
      const [cx, cy] = center(0.45);
      pen.translate(cx, cy);
      pen.rotate(tip(0.45) - slant(0.6) * 0.3);
      PRINTS[top.print](pen, color, second, { top: -0.45 * body, low: (hemAt - 0.45) * body + 6, wide: wide * 1.5 + 14 });
      pen.restore();
    }
    if (top.slogan) {
      // Lettered to the widest clear stretch, tipped with the chest.
      const t = 0.48;
      const half = Math.min(...[0.3, 0.45, 0.62].map((v) => Math.hypot(on(1, v)[0] - on(-1, v)[0], on(1, v)[1] - on(-1, v)[1]) / 2));
      const high = Math.min(body * 0.62, half * 1.5);
      pen.save();
      pen.translate(...center(t));
      pen.rotate(tip(t));
      poster(pen, SLOGANS[top.slogan], -high / 2, half * 1.35, high, printColor(color, COLORS[look.topColor2]));
      pen.restore();
    }
    // The middle of the front, bent around the mass.
    const seam = [0, 0.25, 0.5, 0.75, 1].map((v): Spot => center(v * hemAt));
    if (top.neck === "open") {
      line(pen, INK, 13, ...seam);
      line(pen, second, 8, ...seam);
    } else if (top.buttons) {
      line(pen, darker(color, 0.45), 2, ...seam);
      for (let v = 0.2; v < hemAt - 0.05; v += 10 / body) {
        const [x, y] = center(v);
        dot(pen, brightness(color) > 0.6 ? darker(color, 0.6) : "#fffdf6", x + 3.6, y, 1.6);
      }
    }
    if (top.bib) {
      const high = 0.3;
      const [a, b] = [between(on(-1, high), on(1, high), 0.26), between(on(-1, high), on(1, high), 0.84)];
      const bib = () => outline(pen, [a, b], [b, on(0.97, 0.6), on(1, 0.66, 5)], [on(1, hemAt, 9), on(-1, hemAt, 9)], [on(-1, 0.66, 5), on(-0.95, 0.6), a]);
      shape(pen, pants, bib, 3);
      for (const [spot, s] of [[a, -1], [b, 1]] as const) {
        const over: Spot = [neckAt[0] + s * neckWide * 0.8, neckAt[1] - 3];
        line(pen, INK, 7.4, over, spot);
        line(pen, pants, 3.8, over, [spot[0], spot[1] + 1.6]);
      }
    }
    if (isDress) for (const v of [-0.45, 0.4]) line(pen, darker(color, 0.32), 2.2, on(v * 0.8, hemAt * 0.72), on(v, hemAt - 0.04));
  });
  shape(pen, null, shirt.path, EDGE);
  if (top.bib) line(pen, pants, EDGE + 6, ...shirt.hem.slice(2, -2));
  if (tucked) {
    // A belt, wrapped around the weight.
    line(pen, INK, 6.6, ...shirt.hem);
    line(pen, darker(pants, 0.35), 2.6, ...shirt.hem);
  }

  // The neckline, tipped with the shoulders.
  const n = Math.max(0.55, neckWide / 13);
  const neckline = () => {
    pen.save();
    pen.translate(neckAt[0] + sketch.turn * 2, neckAt[1]);
    pen.rotate(tip(0));
    pen.scale(n, n);
    if (top.neck === "round") line(pen, darker(main, 0.4), 2.8 / n, [-8, 2], [0, 7], [8, 2]);
    else if (top.neck === "v") shape(pen, skin, () => outline(pen, [[-8, -1], [1, 13]], [[8, -1]]), 2.6 / n);
    else if (top.neck === "strap") shape(pen, skin, () => outline(pen, [[-9, -1], [-6, 8], [0, 10], [6, 8], [9, -1]]), 2.6 / n);
    else if (top.neck === "collar") for (const s of [-1, 1]) shape(pen, mix(color, "#ffffff", 0.14), () => outline(pen, [[s * 8, -3], [s * 13, 5]], [[s * 6, 11]], [[s * 0.4, 4]]), 2.5 / n);
    else if (top.neck === "high") shape(pen, color, () => pen.roundRect(-10, -5, 20, 10, 4), 3 / n);
    else if (top.neck === "hood") shape(pen, darker(color, 0.14), () => outline(pen, [[-14, 0], [-8, 8], [0, 10], [8, 8], [14, 0]], [[8, -5], [-8, -5]]), 3 / n);
    pen.restore();
  };

  const late = sketch.arms[0] === "chin";
  if (inFront(1)) arm(1);
  if (inFront(0) && !late) arm(0);
  neckline();

  const hood = 6; // Room for the lines around the skull.
  face(() => {
    pen.save();
    // Turned heads only show the near ear.
    if (sketch.turn > 0.45) {
      pen.beginPath();
      pen.rect(-120, -120, 120 + skull.cheek * 0.9, 240);
      through(pen, skull.edge, "move", true);
      pen.clip();
    }
    drawSkin(pen, look, skull);
    pen.restore();
    if (look.beard !== 1) drawBeard(pen, look, skull);
    shape(pen, null, () => through(pen, skull.edge, "move", true), 4.8);
  });
  face(() => {
    if (look.beard === 1) drawBeard(pen, look, skull);
    drawEyes(pen, look, mood);
    drawMouth(pen, look, mood);
    drawNose(pen, look);
    drawBrows(pen, look, mood);
  }, 1);
  face(() => hairInFront(pen, look, skull, flat));
  face(() => {
    inside(pen, () => pen.rect(-skull.cheek - hood - sketch.turn * 12, -60, skull.cheek * 2 + hood * 2 + 4, 130), () => drawGlasses(pen, look, skull));
  }, 1);
  face(() => {
    drawEarrings(pen, look, skull);
    drawHat(pen, look, skull);
  });
  if (late) arm(0);
  pen.restore();
}

const SHARES = [0.5, 0.32, 0.18];
/** Which attitudes sit well on which mass. The rest are left out. */
const SUITS: Record<Mass, GestureName[]> = {
  sag: ["slouch", "slouch", "hipshot", "ponder", "hello"],
  belly: ["proud", "slouch", "plant", "hello", "shy"],
  triangle: ["hipshot", "droop", "shy", "sway", "proud"],
  wedge: ["proud", "hipshot", "plant", "droop"],
  pillow: ["proud", "shy", "hello", "plant"],
  sliver: ["sway", "hipshot", "sway", "slouch", "ponder"],
  slab: ["plant", "hipshot", "proud", "droop"],
  noodle: ["slouch", "droop", "sway", "hello", "ponder", "shy"],
  pear: ["hipshot", "shy", "sway", "hello", "ponder"],
  hunch: ["droop", "ponder", "slouch"],
};

/** Someone new, decided in order: attitude and mass, what's biggest, then everything that has to answer that. */
export function roughOut(random: () => number = Math.random, wanted?: Mass): Sketch {
  const any = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  const within = ([low, high]: readonly [number, number]) => low + (high - low) * random();
  const mass = wanted ?? any(MASS_NAMES);
  const kind: MassKind = MASSES[mass];
  const name = any(SUITS[mass]);
  // Big, middling and small, never three alike. Heads and bodies are seldom the small one.
  const order = any([["body", "head", "legs"], ["body", "head", "legs"], ["head", "body", "legs"], ["legs", "body", "head"], ["body", "legs", "head"], ["legs", "head", "body"]]);
  const total = within([118, 178]);
  const share = Object.fromEntries(order.map((part, i) => [part, SHARES[i] * within([0.93, 1.07])])) as Record<string, number>;
  const heavy = mass === "pillow" || mass === "belly";
  const head = Math.max(38, Math.min(84, total * share.head));
  const body = Math.max(38, Math.min(heavy ? 70 : 92, total * share.body));
  const legs = Math.max(19, Math.min(heavy ? 38 : 84, total * share.legs));
  const wide = Math.max(8.5, Math.min(mass === "pillow" ? 44 : 36, body * within(kind.wide)));
  // Limbs contrast with the mass: thin on something big, or as heavy as it can carry.
  const stout = mass === "slab" || mass === "wedge" ? random() < 0.7 : random() < 0.3;
  const armWidth = Math.max(4.6, Math.min(16, wide * (stout ? 0.42 : 0.2)));
  return {
    gesture: name, push: within([0.8, 1.35]), arms: any(GESTURES[name].arms as [ArmPose, ArmPose][]), mass, head, body, legs, wide,
    neck: within(kind.neck), armWidth, legWidth: Math.max(5.4, Math.min(17, armWidth * within([1.05, 1.35]))),
    arm: Math.min(body * within([0.72, 0.95]), body + legs * 0.5), headWide: within([0.92, 1.16]), turn: within([0.45, 1]),
  };
}
