// A trial of bodies that start from one whole shape, the way a cartoonist
// blocks someone in, instead of one body made wider or taller. Clothes are cut
// out of the shape. Not used by the site yet.
import { COLORS, type Look, SKINS, repairLook } from "../look";
import { BOTTOMS, PRINTS, SLEEVES, SLOGANS, TOPS, contrast, drawShoe, printColor } from "./body";
import { type Mood, drawBeard, drawBrows, drawEarrings, drawEyes, drawGlasses, drawMouth, drawNose, drawSkin, skullOf } from "./face";
import { hairBehind, hairInFront } from "./hair";
import { drawHat, flattensHair } from "./hats";
import { INK, type Pen, type Spot, brightness, darker, dot, flip, inside, line, mix, outline, poster, shape, through } from "./pen";

/** Half-widths going down from the neck (0) to the hips (1), as shares of the widest. */
const SHAPES = {
  column: [[0, 0.55], [0.07, 0.9], [0.25, 1], [1, 0.96]],
  cone: [[0, 0.24], [0.08, 0.36], [0.5, 0.64], [1, 1]],
  bell: [[0, 0.3], [0.09, 0.46], [0.4, 0.58], [0.72, 0.86], [1, 1]],
  wedge: [[0, 0.4], [0.07, 0.86], [0.22, 1], [0.6, 0.78], [1, 0.56]],
  block: [[0, 0.45], [0.05, 0.86], [0.16, 0.99], [1, 0.95]],
  egg: [[0, 0.42], [0.12, 0.66], [0.42, 0.92], [0.7, 1], [1, 0.82]],
  ball: [[0, 0.36], [0.1, 0.66], [0.32, 0.93], [0.55, 1], [0.8, 0.94], [1, 0.74]],
  pear: [[0, 0.32], [0.08, 0.5], [0.4, 0.58], [0.75, 0.94], [1, 1]],
  hourglass: [[0, 0.34], [0.08, 0.72], [0.24, 0.8], [0.52, 0.58], [0.85, 0.96], [1, 1]],
  diamond: [[0, 0.3], [0.08, 0.52], [0.35, 0.6], [0.75, 0.88], [1, 1]],
} satisfies Record<string, Spot[]>;
export type Shape = keyof typeof SHAPES;
export const SHAPE_NAMES = Object.keys(SHAPES) as Shape[];

export type Arms = "hang" | "hips" | "wave" | "out" | "back" | "pockets";
export type Build = {
  shape: Shape;
  /** Neck to hips, the widest half-width, and hips to ankles. */
  torso: number;
  wide: number;
  leg: number;
  legWidth: number;
  /** How far apart the ankles are, as a share of the hips. */
  stance: number;
  armWidth: number;
  arm: number;
  neck: number;
  /** Head size (1 is today's), then how much it's stretched each way. */
  head: number;
  headWide: number;
  headTall: number;
  /** Which way the body leans, from -1 to 1. */
  lean: number;
  arms: Arms;
};

const EDGE = 3.6;

function sample(spots: Spot[], per = 10): Spot[] {
  const at = (i: number) => spots[Math.max(0, Math.min(spots.length - 1, i))];
  const out: Spot[] = [];
  for (let i = 0; i < spots.length - 1; i++) {
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const mixed = [0, 1].map((d) => 0.5 * (2 * at(i)[d] + (at(i + 1)[d] - at(i - 1)[d]) * t + (2 * at(i - 1)[d] - 5 * at(i)[d] + 4 * at(i + 1)[d] - at(i + 2)[d]) * t * t + (3 * at(i)[d] - at(i - 1)[d] - 3 * at(i + 1)[d] + at(i + 2)[d]) * t ** 3));
      out.push([mixed[0], mixed[1]]);
    }
  }
  return [...out, spots[spots.length - 1]];
}

/** Both sides of a limb that gets thinner toward the end. */
function sidesOf(spots: Spot[], from: number, to: number): [Spot[], Spot[]] {
  const n = spots.length - 1;
  const left: Spot[] = [];
  const right: Spot[] = [];
  spots.forEach(([x, y], i) => {
    const [a, b] = [spots[Math.max(0, i - 1)], spots[Math.min(n, i + 1)]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const half = (from + (to - from) * (i / n)) / 2;
    const [nx, ny] = [(-(b[1] - a[1]) / long) * half, ((b[0] - a[0]) / long) * half];
    left.push([x + nx, y + ny]);
    right.push([x - nx, y - ny]);
  });
  return [left, right];
}

const trace = (pen: Pen, spots: Spot[]) => spots.forEach((spot, i) => (i ? pen.lineTo(...spot) : pen.moveTo(...spot)));

export function drawFigure(pen: Pen, look: Look, build: Build, mood: Mood = "calm") {
  const { torso, wide, leg } = build;
  const top = TOPS[look.top];
  const bottom = BOTTOMS[look.bottom];
  const skin = SKINS[look.skin];
  const color = COLORS[look.topColor];
  const second = contrast(color, COLORS[look.topColor2]);
  const profile = SHAPES[build.shape] as Spot[];
  const hip = -6 - leg;
  const shoulder = hip - torso;
  // A dress carries the shape on down over the legs.
  const flares = build.shape === "cone" || build.shape === "bell";
  const isDress = (top.flare ?? 0) > 4 || Boolean(top.bib && flares);
  const drop = isDress ? leg * 0.42 : Math.min(leg * 0.5, top.low ?? 0) + 1;
  const long = torso + drop;
  const width = (t: number) => {
    const i = Math.max(1, profile.findIndex(([at]) => at >= t));
    const [[a, from], [b, to]] = [profile[i - 1], profile[i]];
    return (from + (to - from) * Math.min(1, (t - a) / (b - a))) * wide;
  };
  // The body leans from the hips up, and the head comes back over the feet a little.
  const spine = (y: number) => build.lean * 9 * Math.max(0, (hip - y) / torso);
  const right = profile.map(([t, w]): Spot => [w * wide + spine(shoulder + t * long), shoulder + t * long]);
  const left = profile.map(([t, w]): Spot => [-w * wide + spine(shoulder + t * long), shoulder + t * long]);
  const low = shoulder + long;
  const edge = () => outline(pen, right, [right[right.length - 1], [spine(low), low + 2.5], left[left.length - 1]], [...left].reverse());
  const neckHalf = Math.max(4.5, Math.min(11, profile[0][1] * wide * 0.9));
  const headAt: Spot = [spine(shoulder) * 1.15, 0];

  const size = 0.74 * build.head;
  const faceY = shoulder - build.neck - (skullOf(look).chinY - 5) * size * build.headTall;
  // Lines stay equally thick on every size of head.
  const face = (draw: () => void, stretched = true) => {
    const native = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, "lineWidth") as Required<PropertyDescriptor>;
    const thick = Math.min(1.35, 1 / (build.head * (stretched ? Math.sqrt(build.headWide * build.headTall) : 1)));
    pen.save();
    pen.translate(headAt[0], faceY);
    pen.rotate(build.lean * 0.05);
    pen.scale(size * (stretched ? build.headWide : 1), size * (stretched ? build.headTall : 1));
    Object.defineProperty(pen, "lineWidth", { configurable: true, get: () => native.get.call(pen), set: (v: number) => native.set.call(pen, v * thick) });
    draw();
    delete (pen as { lineWidth?: number }).lineWidth;
    pen.restore();
  };

  pen.save();
  pen.lineCap = "round";
  pen.lineJoin = "round";
  const skull = skullOf(look);
  const flat = flattensHair(look);
  face(() => hairBehind(pen, look, skull, flat));

  // Legs. Pants are one shape, cut from the hips.
  const hips = isDress ? Math.min(width(0.7), 20) : width(1) * (flares ? 0.62 : 0.96);
  const ankle = Math.max(build.legWidth / 2 + 1.6, hips * build.stance);
  const pants = COLORS[look.pantsColor];
  const bare = bottom.long < 0.8 || isDress;
  for (const s of [-1, 1]) {
    const from = bare ? hip : hip * 0.4;
    const thick = build.legWidth * (bare ? 0.82 : 0.6);
    pen.lineCap = "butt";
    line(pen, INK, thick + EDGE * 1.6, [s * ankle, from], [s * ankle, -7]);
    line(pen, skin, thick, [s * ankle, from], [s * ankle, -6]);
    pen.lineCap = "round";
    // Bigger legs get bigger feet.
    const foot = Math.max(1, Math.min(1.5, build.legWidth / 11.5));
    pen.save();
    pen.translate(s * ankle, 6);
    pen.scale(foot, foot);
    drawShoe(pen, look, 0, -12, s, skin);
    pen.restore();
  }
  if (!isDress) {
    const hem = Math.min(-8, hip + Math.max(leg * bottom.long, 10));
    const pantsSecond = contrast(pants, second);
    const legs = () => {
      if (bottom.skirt) return outline(pen, [[-hips, hip - 5], [-hips - bottom.skirt, hem]], [[-hips - bottom.skirt, hem], [0, hem + 3], [hips + bottom.skirt, hem]], [[hips + bottom.skirt, hem], [hips, hip - 5]]);
      const half = (build.legWidth / 2) * Math.max(0.9, Math.min(1.4, bottom.hem));
      const reach = bottom.long;
      const outer = hips + (ankle + half - hips) * reach;
      const inner = Math.max(1, (ankle - half) * (0.35 + reach * 0.65));
      const crotch = hip + Math.min(leg * 0.3, 7);
      const side: Spot[] = [[hips, hip - 5], [hips + (outer - hips) * 0.42 + (build.shape === "diamond" ? 2 : 0), hip + (hem - hip) * 0.45], [outer, hem]];
      return outline(pen, side, [[outer, hem], [inner, hem]], [[inner, hem], [0, crotch], [-inner, hem]], [[-inner, hem], [-outer, hem]], flip(side));
    };
    shape(pen, pants, legs, 0);
    const { print } = bottom;
    if (print) inside(pen, legs, () => PRINTS[print](pen, pants, pantsSecond, { top: hip - 8, low: 0, wide: hips + 10 }));
    shape(pen, null, legs, EDGE);
  }

  // Neck, then the body itself.
  if (build.neck > 1) {
    const w = Math.min(neckHalf * 1.5, 13 * build.head);
    line(pen, INK, w + EDGE * 1.6, [spine(shoulder), shoulder + 3], [headAt[0], faceY + 24 * size]);
    line(pen, skin, w, [spine(shoulder), shoulder + 5], [headAt[0], faceY + 24 * size]);
  }
  const drawArms = (behind: boolean) => {
    for (const s of [-1, 1]) if ((build.arms === "back") === behind) drawArm(s);
  };
  const under = top.bib || top.print === "quilt";
  const sleeveColor = under ? COLORS[look.topColor2] : color;
  const allOver = ["stripes", "dots", "flowers", "plaid", "leopard", "checks", "hearts"];
  const drawArm = (s: number) => {
    const { arm, armWidth } = build;
    const t0 = Math.min(0.22, (armWidth * 0.5 + 3) / long);
    const y0 = shoulder + t0 * long;
    const x0 = Math.max(3, width(t0) - armWidth * (top.slogan ? 0.1 : 0.42));
    const by = (t: number) => width(Math.min(1, t));
    const out = armWidth * 0.5;
    const places: Record<Arms, [Spot, Spot]> = {
      hang: [[Math.max(x0 + 2, x0 * 0.4 + by(t0 + (arm * 0.5) / long) * 0.6 + out * 0.8), y0 + arm * 0.5], [Math.max(x0 + 3, x0 * 0.35 + by(t0 + arm / long) * 0.65 + out), y0 + arm]],
      hips: [[Math.max(x0, by(0.5)) + arm * 0.2 + armWidth, y0 + arm * 0.42], [by(0.78) + armWidth * 0.25, shoulder + torso * 0.84]],
      wave: [[x0 + arm * 0.42, y0 + arm * 0.24], [x0 + arm * 0.62, y0 - arm * 0.3]],
      out: [[x0 + arm * 0.48, y0 + arm * 0.12], [x0 + arm * 0.95, y0 - arm * 0.12]],
      back: [[Math.max(x0, by(0.45)) + out + 3, y0 + arm * 0.5], [by(0.7) * 0.7, shoulder + torso * 0.78]],
      pockets: [[Math.max(x0, by(0.5)) + out + 5, y0 + arm * 0.48], [hips * 0.86, hip + 1]],
    };
    const pose = build.arms === "wave" && s < 0 ? "hang" : build.arms;
    const [elbow, hand] = places[pose];
    const spots = sample([[x0, y0], elbow, hand]).map(([x, y]): Spot => [s * x + spine(y), y]);
    const tip = spots[spots.length - 1];
    const [a, b] = sidesOf(spots, armWidth, armWidth * 0.8);
    const hidden = top.sleeve || top.print === "quilt" ? 7 : 0;
    shape(pen, skin, () => { trace(pen, a.slice(hidden)); trace2(pen, b.slice(hidden)); }, EDGE);
    if (pose !== "pockets") {
      const near = spots[spots.length - 5];
      const turn = Math.atan2(tip[1] - near[1], tip[0] - near[0]);
      const r = armWidth * 0.36 + 2;
      pen.save();
      pen.translate(...tip);
      pen.rotate(turn);
      // A mitten with a thumb on the side nearest the body.
      line(pen, INK, r * 0.8 + EDGE * 1.6, [0, s * r * 0.5], [r * 0.75, s * r * 1.05]);
      shape(pen, skin, () => pen.ellipse(r * 0.45, 0, r * 1.25, r, 0, 0, Math.PI * 2), EDGE);
      line(pen, skin, r * 0.8, [0, s * r * 0.3], [r * 0.75, s * r * 1.05]);
      dot(pen, skin, -r * 0.5, 0, r * 0.8, armWidth * 0.4 - 1.4);
      pen.restore();
    }
    const sleeve = top.print === "quilt" ? 1 : top.sleeve;
    if (!sleeve) {
      dot(pen, skin, ...spots[0], armWidth * 0.36);
      return;
    }
    const part = spots.slice(0, Math.round(spots.length * (sleeve < 0.5 ? 0.42 : 0.86)));
    const w = armWidth + 2 + (top.loose ?? 0) * 0.8;
    const [c, d] = sidesOf(part, w, sleeve < 0.5 ? w * 1.06 : w * 0.88);
    const [outer, inner] = s > 0 ? [d, c] : [c, d];
    const [fill, bands] = SLEEVES[top.print as keyof typeof SLEEVES]?.(second) ?? [sleeveColor, null];
    const area = () => { trace(pen, outer); trace2(pen, inner); };
    const sleeveFill = fill ?? color;
    shape(pen, sleeveFill, area, 0);
    dot(pen, sleeveFill, ...part[0], w * 0.38);
    const { print } = top;
    if (print && allOver.includes(print)) inside(pen, area, () => PRINTS[print](pen, color, second, { top: y0 - 40, low: hip + 20, wide: wide + arm + 10 }));
    else if (bands) for (let i = 5; i < part.length - 3; i += 6) line(pen, bands, w * 0.5, outer[i], inner[i]);
    // The line stops short at the armpit and the shoulder, so the arm grows out of the body.
    const pit = build.arms === "hang" || build.arms === "back" || build.arms === "pockets" ? 0.3 : 0.24;
    shape(pen, null, () => trace(pen, [...outer.slice(1), ...inner.slice(Math.round(inner.length * pit * (sleeve < 0.5 ? 1.5 : 1))).reverse()]), EDGE);
  };
  drawArms(true);

  const main = top.bib ? second : top.bare ? skin : color;
  shape(pen, main, edge, 0);
  const n = neckHalf / 9;
  const bibColor = pants;
  inside(pen, edge, () => {
    pen.translate(spine(shoulder + long / 2), 0);
    if (top.print) PRINTS[top.print](pen, color, second, { top: shoulder, low, wide: wide + 12 });
    if (top.slogan) {
      const half = Math.min(width(0.3), width(0.55), width(0.85)) - (build.arms === "hang" ? build.armWidth * 0.25 : 0);
      poster(pen, SLOGANS[top.slogan], shoulder + long * 0.2, half * 1.62, Math.min(long * 0.68, half * 2.1), printColor(color, COLORS[look.topColor2]));
    }
    if (top.neck === "open") shape(pen, second, () => outline(pen, [[-neckHalf, shoulder - 6], [-5, shoulder + 14], [-6, low + 5]], [[6, low + 5], [5, shoulder + 14], [neckHalf, shoulder - 6]]), 2.8);
    if (top.bib) {
      const high = shoulder + long * 0.27;
      const bib = Math.min(width(0.3) * 0.72, 17);
      shape(pen, bibColor, () => outline(pen, [[-bib, high], [bib, high]], [[bib, high], [width(0.55) * 0.95, shoulder + long * 0.55], [width(0.66) + 6, shoulder + long * 0.62]], [[wide + 9, low + 9]], [[-wide - 9, low + 9]], [[-width(0.66) - 6, shoulder + long * 0.62], [-width(0.55) * 0.95, shoulder + long * 0.55], [-bib, high]]), 3);
      for (const s of [-1, 1]) {
        line(pen, INK, 7.4, [s * neckHalf, shoulder - 3], [s * (bib - 2.4), high + 2]);
        line(pen, bibColor, 3.8, [s * neckHalf, shoulder - 3], [s * (bib - 2.4), high + 3]);
      }
      if (bib > 9) shape(pen, null, () => pen.roundRect(-bib * 0.5, high + long * 0.13, bib, bib * 0.8, 2), 2.4, darker(bibColor, 0.55));
    }
    if (top.buttons && top.neck !== "open") {
      line(pen, darker(color, 0.45), 2, [0, shoulder + 6], [0, low + 3]);
      for (let y = shoulder + 14; y < low - 3; y += 10) dot(pen, brightness(color) > 0.6 ? darker(color, 0.6) : "#fffdf6", 3.6, y, 1.6);
    }
    if (top.pocket) line(pen, darker(color, 0.32), 2.4, [-11 * n, hip - 2], [-8 * n, hip - 12], [8 * n, hip - 12], [11 * n, hip - 2]);
    if (isDress) for (const s of [-1, 1]) line(pen, darker(color, 0.32), 2.2, [s * width(0.7) * 0.4, shoulder + long * 0.72], [s * wide * 0.5, low - 4]);
  });
  shape(pen, null, edge, EDGE);
  // Overalls run on into their own legs.
  if (top.bib && !bare) line(pen, bibColor, EDGE + 2.4, [-hips + 3.4, low], [0, low + 2.4], [hips - 3.4, low]);

  drawArms(false);
  const cx = spine(shoulder);
  pen.save();
  pen.translate(cx, shoulder);
  pen.scale(n, n);
  const trim = darker(main, 0.4);
  if (top.neck === "round") line(pen, trim, 2.8 / n, [-8, 1], [0, 6.5], [8, 1]);
  else if (top.neck === "v") shape(pen, skin, () => outline(pen, [[-8, -1], [0, 12]], [[8, -1]]), 2.6 / n);
  else if (top.neck === "strap") shape(pen, skin, () => outline(pen, [[-9, -1], [-6, 8], [0, 10], [6, 8], [9, -1]]), 2.6 / n);
  else if (top.neck === "collar") for (const s of [-1, 1]) shape(pen, mix(color, "#ffffff", 0.14), () => outline(pen, [[s * 8, -3], [s * 13, 4]], [[s * 6, 10]], [[s * 0.4, 4]]), 2.5 / n);
  else if (top.neck === "high") shape(pen, color, () => pen.roundRect(-10, -5, 20, 10, 4), 3 / n);
  else if (top.neck === "hood") shape(pen, darker(color, 0.14), () => outline(pen, [[-13, 0], [-8, 7], [0, 9], [8, 7], [13, 0]], [[8, -5], [-8, -5]]), 3 / n);
  pen.restore();

  face(() => {
    drawSkin(pen, look, skull);
    drawBeard(pen, look, skull);
    shape(pen, null, () => through(pen, skull.edge, "move", true), 4.8);
  });
  face(() => {
    drawEyes(pen, look, mood);
    drawMouth(pen, look, mood);
    drawNose(pen, look);
    drawBrows(pen, look, mood);
  }, false);
  face(() => {
    hairInFront(pen, look, skull, flat);
    drawGlasses(pen, look, skull);
    drawEarrings(pen, look, skull);
    drawHat(pen, look, skull);
  });
  pen.restore();
}

const trace2 = (pen: Pen, spots: Spot[]) => {
  for (let i = spots.length - 1; i >= 0; i--) pen.lineTo(...spots[i]);
  pen.closePath();
};

// What each shape tends to be: ranges for the torso, half-width, legs, and
// limb thickness. 
type Range = [number, number];
const TENDS: Record<Shape, { torso: Range; wide: Range; leg: Range; limb: Range; stance: Range; neck: Range; head: Range }> = {
  column: { torso: [40, 78], wide: [10, 15], leg: [34, 80], limb: [4.4, 6.6], stance: [0.42, 0.6], neck: [0, 11], head: [0.62, 1.05] },
  cone: { torso: [46, 70], wide: [29, 45], leg: [16, 46], limb: [4.6, 7], stance: [0.2, 0.36], neck: [0, 8], head: [0.58, 0.88] },
  bell: { torso: [42, 64], wide: [25, 38], leg: [16, 46], limb: [5, 8], stance: [0.3, 0.5], neck: [0, 6], head: [0.66, 1.05] },
  wedge: { torso: [46, 68], wide: [30, 44], leg: [16, 54], limb: [9, 15], stance: [0.6, 0.9], neck: [-4, 3], head: [0.55, 0.85] },
  block: { torso: [42, 68], wide: [26, 38], leg: [13, 40], limb: [10, 17], stance: [0.55, 0.72], neck: [-4, 1], head: [0.68, 1.05] },
  egg: { torso: [48, 70], wide: [30, 45], leg: [11, 32], limb: [7, 14], stance: [0.4, 0.6], neck: [-7, 0], head: [0.64, 1] },
  ball: { torso: [46, 62], wide: [35, 47], leg: [11, 48], limb: [5.5, 11], stance: [0.35, 0.6], neck: [-7, 0], head: [0.56, 0.95] },
  pear: { torso: [46, 72], wide: [26, 40], leg: [14, 42], limb: [6, 10], stance: [0.42, 0.62], neck: [0, 8], head: [0.6, 0.95] },
  hourglass: { torso: [46, 62], wide: [25, 38], leg: [24, 60], limb: [6, 11], stance: [0.34, 0.55], neck: [0, 7], head: [0.66, 1] },
  diamond: { torso: [44, 66], wide: [22, 36], leg: [36, 68], limb: [5.5, 8.5], stance: [0.16, 0.32], neck: [1, 9], head: [0.66, 1] },
};
const POSES: Arms[] = ["hang", "hang", "hang", "hang", "hips", "back", "pockets", "wave", "out"];

/** A body nobody else has: a shape first, then how it's pulled about. */
export function randomBuild(random: () => number = Math.random, shapeName?: Shape): Build {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  // Leans toward the ends, because a crowd of in-betweens all looks alike.
  const within = ([low, high]: Range) => {
    const t = random() * 2 - 1;
    return low + (high - low) * (0.5 + (Math.sign(t) * Math.abs(t) ** 0.55) / 2);
  };
  const name = shapeName ?? pick(SHAPE_NAMES);
  const tends = TENDS[name];
  const torso = within(tends.torso);
  const limb = within(tends.limb);
  const headWide = 0.88 + random() * 0.28;
  return {
    shape: name, torso, wide: within(tends.wide), leg: within(tends.leg),
    legWidth: limb * (1 + random() * 0.35) + 1, stance: within(tends.stance),
    armWidth: limb, arm: torso * (0.68 + random() * 0.3), neck: within(tends.neck),
    head: within(tends.head), headWide, headTall: 1 / headWide ** 0.6,
    lean: random() < 0.6 ? 0 : random() * 1.6 - 0.8, arms: pick(POSES),
  };
}

export { repairLook };
