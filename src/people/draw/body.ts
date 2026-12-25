// Bodies and clothes, standing on (0, 0) with y pointing down the page.
import { COLORS, type Look, SKINS, slide } from "../look";
import { INK, type Pen, type Spot, brightness, darker, dot, inside, limb, line, mix, outline, shape, star } from "./pen";

export const FACE_SCALE = 0.46;

export type Frame = {
  hip: number;
  shoulder: number;
  /** Half-widths. */
  shoulders: number;
  waist: number;
  hips: number;
  armWidth: number;
  legWidth: number;
  /** Where the middle of the face goes. */
  faceY: number;
};

export function frameOf(look: Look): Frame {
  const tall = 1 + slide(look, "stature") * 0.1;
  const build = slide(look, "build");
  const legs = 55 * tall * (1 + slide(look, "legs") * 0.09);
  const torso = 42 * tall * (1 - slide(look, "legs") * 0.06);
  const heavy = 1 + build * (build > 0 ? 0.42 : 0.22);
  const shoulder = -legs - torso;
  return {
    hip: -legs,
    shoulder,
    shoulders: (18.5 + slide(look, "shoulders") * 3) * (1 + (heavy - 1) * 0.6),
    waist: 13.5 * heavy + look.belly * 1.1,
    hips: 14.5 * heavy + look.belly * 0.35,
    armWidth: 7.2 * (1 + (heavy - 1) * 0.8),
    legWidth: 10.5 * (1 + (heavy - 1) * 0.85),
    faceY: shoulder - 29,
  };
}

// How far down the leg each reaches (0 to 1), and its width at the hem.
type Bottom = { long: number; hem: number; skirt?: number; cuff?: boolean; pocket?: boolean; tight?: boolean };
const BOTTOMS: Bottom[] = [
  { long: 0.95, hem: 1.02 }, // Straight
  { long: 0.93, hem: 0.72, tight: true }, // Slim
  { long: 0.98, hem: 1.6 }, // Wide
  { long: 0.42, hem: 1.25 }, // Shorts
  { long: 0.6, hem: 1.3 }, // Long shorts
  { long: 0.36, hem: 1, skirt: 7 }, // Short skirt
  { long: 0.7, hem: 1, skirt: 11 }, // Long skirt
  { long: 0.94, hem: 0.62, tight: true }, // Leggings
  { long: 0.94, hem: 1.2, pocket: true }, // Cargo
  { long: 0.84, hem: 1.05, cuff: true }, // Rolled up
  { long: 0.9, hem: 0.85, cuff: true }, // Sweatpants
  { long: 0.97, hem: 1.45 }, // Flared
];

export type Feet = { x: number; lift: number }[];

export function drawLegs(pen: Pen, look: Look, frame: Frame, feet: Feet) {
  const skin = SKINS[look.skin];
  const color = COLORS[look.pantsColor];
  const bottom = BOTTOMS[look.bottom];
  const { hip, legWidth } = frame;
  const apart = Math.max(6.4, frame.hips * 0.5);
  feet.forEach(({ x, lift }, i) => {
    const side = i ? 1 : -1;
    const from: Spot = [side * apart, hip - 1];
    const to: Spot = [side * apart + x, -6 - lift];
    const at = (t: number): Spot => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
    if (bottom.long < 0.9) limb(pen, skin, legWidth * 0.68, at(0.2), at(1));
    drawShoe(pen, look, to[0], to[1], side, skin);
    if (bottom.skirt) return;
    const wide = legWidth / 2;
    const hem = at(bottom.long);
    const leg = () => outline(pen,
      [[from[0] - wide * 1.12, from[1] - 2], [at(0.5)[0] - wide * (bottom.tight ? 0.86 : 0.98), at(0.5)[1]], [hem[0] - wide * bottom.hem, hem[1]]],
      [[hem[0] + wide * bottom.hem, hem[1]], [at(0.5)[0] + wide * (bottom.tight ? 0.86 : 0.98), at(0.5)[1]], [from[0] + wide * 1.12, from[1] - 2]]);
    shape(pen, color, leg, 3);
    if (bottom.cuff) shape(pen, look.bottom === 9 ? mix(color, "#ffffff", 0.35) : darker(color, 0.15), () => pen.roundRect(hem[0] - wide * bottom.hem - 0.8, hem[1] - 4, wide * bottom.hem * 2 + 1.6, 5, 1.5), 2.2);
    if (bottom.pocket) shape(pen, darker(color, 0.12), () => pen.rect(at(0.55)[0] + (side > 0 ? -1 : -wide), at(0.55)[1] - 5, wide + 1, 9), 1.8);
  });
  if (bottom.skirt) {
    const low = hip - hip * bottom.long;
    const flare = frame.hips + bottom.skirt;
    const skirt = () => outline(pen, [[-frame.hips - 1, hip - 5], [-flare, low]], [[-flare, low], [0, low + 3], [flare, low]], [[frame.hips + 1, hip - 5]]);
    shape(pen, color, skirt, 3);
    for (const x of [-0.5, 0, 0.5]) line(pen, darker(color, 0.25), 1.4, [x * frame.hips, hip + 2], [x * flare, low - 1]);
  } else {
    // The seat joins the legs.
    shape(pen, color, () => outline(pen, [[-frame.hips - 0.5, hip - 6], [-frame.hips - 0.5, hip + 5]], [[0, hip + 9]], [[frame.hips + 0.5, hip + 5], [frame.hips + 0.5, hip - 6]]), 0);
    line(pen, INK, 2.2, [0, hip + 3], [0, hip + 10]);
  }
}

function drawShoe(pen: Pen, look: Look, x: number, y: number, side: number, skin: string) {
  const color = COLORS[look.shoeColor];
  const sole = brightness(color) > 0.8 ? darker(color, 0.2) : "#fbfaf5";
  const toe = x + side * 2.4;
  const upper = (high: number, wide = 7) => outline(pen, [[x - 4.4, y - high], [x + 4.4, y - high]], [[toe + wide, y + 2], [toe + wide * 0.8, y + 5.4]], [[toe - wide * 0.8, y + 5.4], [toe - wide, y + 2]]);
  const { shoes } = look;
  if (shoes === 2) {
    // Sandals
    shape(pen, skin, () => upper(2, 6.4), 2.4);
    line(pen, color, 3, [toe - 5.6, y + 1], [toe, y - 1.4], [toe + 5.6, y + 1]);
    line(pen, INK, 2.8, [toe - 7, y + 5.4], [toe + 7, y + 5.4]);
  } else if (shoes === 8) shape(pen, skin, () => upper(2, 6), 2.4); // Barefoot
  else {
    const high = [2, 12, 0, 8, 1, 17, 2, 6][shoes];
    shape(pen, color, () => upper(high), 2.8);
    if (shoes === 0 || shoes === 3) {
      line(pen, sole, 2.6, [toe - 6, y + 4], [toe + 6, y + 4]); // Sneakers, high tops
      for (const row of shoes ? [-6, -3, 0] : [-1]) line(pen, sole, 1.5, [x - 2.4, y + row], [x + 2.6, y + row]);
    } else if (shoes === 1) line(pen, darker(color, 0.4), 1.6, [x - 3, y - 6], [x + 3, y - 6]); // Boots
    else if (shoes === 6) dot(pen, darker(color, 0.4), toe, y - 0.4, 3.6, 1.7); // Flats
    else if (shoes === 7) line(pen, mix(color, "#ffffff", 0.4), 1.8, [toe - 5, y + 1], [toe + 5, y + 1]); // Clogs
    line(pen, INK, 2.8, [toe - 6.6, y + 5.6], [toe + 6.6, y + 5.6]);
  }
}

// How long the sleeves are (0 none, 1 to the wrist), the neckline, and how far
// below the hip it hangs.
type Top = { sleeve: number; neck: "round" | "v" | "high" | "collar" | "strap" | "open" | "hood"; low?: number; flare?: number; loose?: number; pattern?: "stripes" | "plaid" | "star" | "band" | "knit" | "quilt" | "dots" | "waves" | "number"; buttons?: boolean; bib?: boolean; pocket?: boolean };
const TOPS: Top[] = [
  { sleeve: 0.42, neck: "round" }, // T-shirt
  { sleeve: 0.42, neck: "round", pattern: "stripes" },
  { sleeve: 0.42, neck: "round", pattern: "star" },
  { sleeve: 0.45, neck: "round", pattern: "number", loose: 1.5 }, // Jersey
  { sleeve: 0.42, neck: "v" },
  { sleeve: 0, neck: "strap" }, // 5 Tank top
  { sleeve: 1, neck: "collar", buttons: true },
  { sleeve: 1, neck: "collar", buttons: true, pattern: "plaid", loose: 1 }, // Flannel
  { sleeve: 0.45, neck: "collar", buttons: true, pattern: "dots", loose: 1.5 }, // Party shirt
  { sleeve: 1, neck: "open", loose: 1.5 }, // Jacket
  { sleeve: 1, neck: "hood", loose: 2, pocket: true }, // 10 Hoodie
  { sleeve: 1, neck: "round", pattern: "knit", loose: 1.5 }, // Sweater
  { sleeve: 0.42, neck: "round", bib: true }, // Overalls
  { sleeve: 0.3, neck: "round", low: 22, flare: 8 }, // Dress
  { sleeve: 0.42, neck: "round", pattern: "band" },
  { sleeve: 1, neck: "high" }, // 15 Turtleneck
  { sleeve: 1, neck: "open", buttons: true, loose: 1, low: 2 }, // Cardigan
  { sleeve: 1, neck: "open", low: 24, loose: 3 }, // Long coat
  { sleeve: 0, neck: "open", pattern: "quilt", loose: 3 }, // Puffy vest
  { sleeve: 1, neck: "high", buttons: true, low: 11, loose: 3, pocket: true }, // Raincoat
  { sleeve: 1, neck: "v", buttons: true, loose: 1.5, low: 1 }, // 20 Blazer
  { sleeve: 1, neck: "round", pattern: "stripes" },
  { sleeve: 0, neck: "strap", low: 30, flare: 9 }, // Sundress
  { sleeve: 1, neck: "round", pattern: "waves", loose: 2 }, // Patterned sweater
];

const reach = (from: Spot, to: Spot, t: number): Spot => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];

/** One arm, from the shoulder by way of the elbow to the hand. */
export function drawArm(pen: Pen, look: Look, frame: Frame, side: number, elbow: Spot, hand: Spot) {
  const skin = SKINS[look.skin];
  const top = TOPS[look.top];
  // Under a vest or overalls, the sleeve is the shirt's.
  const under = top.bib || top.pattern === "quilt";
  const color = COLORS[under ? look.topColor2 : look.topColor];
  const { armWidth } = frame;
  const start: Spot = [side * (frame.shoulders - armWidth * 0.42), frame.shoulder + armWidth * 0.75];
  const sleeve = top.pattern === "quilt" ? 1 : top.sleeve;
  if (sleeve < 1) limb(pen, skin, armWidth * 0.84, start, elbow, hand);
  shape(pen, skin, () => pen.arc(hand[0], hand[1] + 1.4, armWidth * 0.62, 0, Math.PI * 2), 2.6);
  if (!sleeve) return;
  const wide = armWidth + (sleeve < 1 ? 2 : 1) + (top.loose ?? 0) * 0.7;
  const parts: Spot[] = sleeve < 0.5 ? [start, reach(start, elbow, sleeve * 1.9)] : [start, elbow, reach(elbow, hand, 0.86)];
  pen.save();
  pen.lineCap = "butt";
  line(pen, INK, wide + 5, ...parts);
  const last = parts[parts.length - 1];
  const before = parts[parts.length - 2];
  const long = Math.hypot(last[0] - before[0], last[1] - before[1]) || 1;
  // The outline closes off the end of the sleeve.
  line(pen, INK, wide + 5, last, [last[0] + ((last[0] - before[0]) / long) * 1.8, last[1] + ((last[1] - before[1]) / long) * 1.8]);
  line(pen, color, wide, ...parts);
  if (top.pattern === "stripes") for (let t = 0.25; t < (sleeve < 1 ? 0.7 : 1); t += 0.3) line(pen, COLORS[look.topColor2], wide, reach(start, elbow, t), reach(start, elbow, t + 0.14));
  pen.restore();
  dot(pen, color, start[0], start[1], wide / 2);
}

export function drawTorso(pen: Pen, look: Look, frame: Frame) {
  const top = TOPS[look.top];
  const { hip, shoulder, shoulders, waist, hips } = frame;
  const loose = top.loose ?? 0;
  const color = COLORS[look.topColor];
  const second = COLORS[look.topColor2];
  const skin = SKINS[look.skin];
  const fold = darker(color, 0.3);
  const low = hip + (top.low ?? 0) + 1;
  const mid = (shoulder * 0.45 + hip * 0.55);
  const chest = look.chest * 1.1;
  const flare = top.flare ?? 0;
  const right: Spot[] = [[shoulders * 0.42, shoulder - 1.5], [shoulders - 2, shoulder + 1.5], [shoulders - 0.5, shoulder + 9]];
  const down: Spot[] = [[shoulders - 0.5, shoulder + 9], [Math.max(waist + loose, shoulders * 0.72 + chest * 0.4), mid - 4], [Math.max(waist, look.belly > 3 ? waist + 1.5 : waist) + loose, mid + 7], [hips + loose * 0.8 + flare * 0.2, hip - 2], [hips + loose + flare, low]];
  const mirror = (spots: Spot[]) => spots.map(([x, y]): Spot => [-x, y]).reverse();
  const edge = () => outline(pen, right, down, [[hips + loose + flare, low], [0, low + 2.4], [-hips - loose - flare, low]], mirror(down), mirror(right));
  shape(pen, top.bib ? second : color, edge, 3);
  inside(pen, edge, () => {
    if (top.pattern) drawPattern(pen, top.pattern, color, second, frame, low);
    if (top.neck === "open") {
      shape(pen, second, () => outline(pen, [[-shoulders * 0.4, shoulder - 6], [-4.4, shoulder + 14], [-5, low + 5]], [[5, low + 5], [4.4, shoulder + 14], [shoulders * 0.4, shoulder - 6]]), 2.2);
      if (look.top === 9 || look.top === 17) for (const s of [-1, 1]) shape(pen, darker(color, 0.12), () => outline(pen, [[s * shoulders * 0.3, shoulder - 3], [s * shoulders * 0.62, shoulder + 6]], [[s * 5, shoulder + 17]]), 1.8);
    }
    if (top.bib) {
      shape(pen, color, () => outline(pen, [[-9.5, shoulder + 12], [9.5, shoulder + 12]], [[waist + 3, mid + 5], [waist + 6, low + 6]], [[-waist - 6, low + 6], [-waist - 3, mid + 5]]), 2.4);
      for (const s of [-1, 1]) {
        line(pen, INK, 6.4, [s * 11, shoulder - 3], [s * 8, shoulder + 14]);
        line(pen, color, 3.6, [s * 11, shoulder - 3], [s * 8, shoulder + 14]);
        dot(pen, "#f3cf4a", s * 7.8, shoulder + 14, 1.6);
      }
    }
    if (look.chest > 1 && !top.bib) for (const s of [-1, 1]) line(pen, darker(color, 0.18), 1.6, [s * 7, shoulder + 17.4 + chest], [s * 11, shoulder + 16.6 + chest], [s * (13 + chest * 0.5), shoulder + 13 + chest * 0.6]);
    if (top.buttons && top.neck !== "open") {
      line(pen, fold, 1.4, [0, shoulder + 6], [0, low + 3]);
      const from = top.neck === "v" ? shoulder + 23 : shoulder + 9;
      for (let y = from; y < low - 2; y += 7.5) dot(pen, brightness(color) > 0.6 ? darker(color, 0.55) : "#fbfaf5", top.neck === "v" ? 1.6 : 0, y, 1.1);
    }
    if (top.pocket) line(pen, fold, 1.7, [-9, hip - 1], [-6, hip - 10], [6, hip - 10], [9, hip - 1]);
  });
  shape(pen, null, edge, 3);

  // The neckline.
  if (top.neck === "round") shape(pen, skin, () => outline(pen, [[-6.6, shoulder - 2.6], [0, shoulder + 3.4], [6.6, shoulder - 2.6]]), 2.2, darker(top.bib ? second : color, 0.45));
  else if (top.neck === "strap") inside(pen, edge, () => shape(pen, skin, () => outline(pen, [[-shoulders - 4, shoulder - 6], [-shoulders * 0.55, shoulder - 1], [-8, shoulder + 5], [0, shoulder + 7.5], [8, shoulder + 5], [shoulders * 0.55, shoulder - 1], [shoulders + 4, shoulder - 6]]), 0));
  if (top.neck === "strap") {
    line(pen, darker(color, 0.45), 2, [-shoulders * 0.55, shoulder - 0.6], [-8, shoulder + 5], [0, shoulder + 7.5], [8, shoulder + 5], [shoulders * 0.55, shoulder - 0.6]);
    line(pen, INK, 2.6, [-shoulders * 0.95, shoulder + 2], [-shoulders * 0.45, shoulder - 2]);
    line(pen, INK, 2.6, [shoulders * 0.95, shoulder + 2], [shoulders * 0.45, shoulder - 2]);
  } else if (top.neck === "v") {
    const deep = look.top === 20 ? 21 : 9;
    shape(pen, look.top === 20 ? second : skin, () => outline(pen, [[-7.4, shoulder - 2.6], [0, shoulder + deep]], [[7.4, shoulder - 2.6]]), 2.2);
    if (look.top === 20) for (const s of [-1, 1]) shape(pen, darker(color, 0.14), () => outline(pen, [[s * 7, shoulder - 3], [s * 12.5, shoulder + 7]], [[0, shoulder + 21]]), 1.8);
  } else if (top.neck === "high") shape(pen, color, () => pen.roundRect(-8, shoulder - 7, 16, 9, 3), 2.6);
  else if (top.neck === "collar") {
    shape(pen, skin, () => outline(pen, [[-6, shoulder - 3], [0, shoulder + 6]], [[6, shoulder - 3]]), 0);
    for (const s of [-1, 1]) shape(pen, look.top === 7 ? color : mix(color, "#ffffff", 0.12), () => outline(pen, [[s * 6.4, shoulder - 5], [s * 11.5, shoulder + 1.5]], [[s * 5.5, shoulder + 7]], [[s * 0.4, shoulder + 5]]), 2);
  } else if (top.neck === "hood") {
    shape(pen, darker(color, 0.14), () => outline(pen, [[-14, shoulder - 3], [-9, shoulder + 5], [0, shoulder + 7.5], [9, shoulder + 5], [14, shoulder - 3]], [[7, shoulder - 4], [0, shoulder + 1], [-7, shoulder - 4]]), 2.6);
    for (const s of [-1, 1]) line(pen, "#fbfaf5", 1.5, [s * 4, shoulder + 7], [s * 4.4, shoulder + 16]);
  }
}

function drawPattern(pen: Pen, pattern: NonNullable<Top["pattern"]>, color: string, second: string, { shoulder }: Frame, low: number) {
  const contrast = color === second ? darker(color, 0.3) : second;
  if (pattern === "stripes") for (let y = shoulder + 6; y < low; y += 8.5) line(pen, contrast, 3.8, [-50, y], [0, y + 1.4], [50, y]);
  else if (pattern === "band") line(pen, contrast, 11, [-50, shoulder + 18], [50, shoulder + 18]);
  else if (pattern === "star") shape(pen, contrast, () => star(pen, 0, shoulder + 20, 9), 0);
  else if (pattern === "dots") for (let i = 0; i < 26; i++) dot(pen, contrast, ((i * 17.3) % 52) - 26, shoulder + 2 + ((i * 10.7) % 48), 2.2 + (i % 3) * 0.7, 1.7, i);
  else if (pattern === "plaid") {
    pen.globalAlpha = 0.6;
    for (let x = -36; x <= 36; x += 9) line(pen, contrast, 2.8, [x, shoulder - 5], [x, low + 4]);
    for (let y = shoulder + 4; y < low + 4; y += 9) line(pen, contrast, 2.8, [-50, y], [50, y]);
    pen.globalAlpha = 1;
  } else if (pattern === "knit") for (const y of [shoulder + 6, low - 4]) for (let x = -34; x <= 34; x += 3.6) line(pen, darker(color, 0.22), 1.2, [x, y], [x, y + 5]);
  else if (pattern === "quilt") for (let y = shoulder + 9; y < low; y += 8.5) line(pen, darker(color, 0.4), 1.8, [-50, y], [0, y + 1.8], [50, y]);
  else if (pattern === "waves") {
    for (const y of [shoulder + 12, shoulder + 21]) {
      line(pen, contrast, 2.6, ...Array.from({ length: 21 }, (_, i): Spot => [-40 + i * 4, y + (i % 2 ? 2.6 : -2.6)]));
    }
  } else {
    pen.fillStyle = contrast;
    pen.font = "bold 17px sans-serif";
    pen.textAlign = "center";
    pen.fillText("7", 0, shoulder + 27);
  }
}

export function drawNeck(pen: Pen, look: Look, { shoulder, faceY }: Frame) {
  const skin = SKINS[look.skin];
  const wide = 6.4 + slide(look, "build") * 1.5;
  shape(pen, darker(skin, 0.13), () => pen.rect(-wide, faceY + 12, wide * 2, shoulder - faceY - 8), 2.8);
}

/** Bags go behind the body, so this is called once before it and once after. */
export function drawExtra(pen: Pen, look: Look, frame: Frame, behind: boolean) {
  const { extra } = look;
  if (!extra) return;
  const color = COLORS[look.extraColor];
  const dark = darker(color, 0.3);
  const { shoulder, shoulders, hip, waist } = frame;
  if (extra === 1) {
    // Backpack
    if (behind) shape(pen, color, () => pen.roundRect(-shoulders - 4, shoulder + 2, shoulders * 2 + 8, 36, 9), 3);
    else for (const s of [-1, 1]) {
      line(pen, INK, 6, [s * shoulders * 0.62, shoulder], [s * shoulders * 0.66, shoulder + 12], [s * (shoulders * 0.95), shoulder + 25]);
      line(pen, color, 3.2, [s * shoulders * 0.62, shoulder], [s * shoulders * 0.66, shoulder + 12], [s * (shoulders * 0.95), shoulder + 25]);
    }
    return;
  }
  if (behind) return;
  if (extra === 2) {
    // Bag across the body
    line(pen, INK, 5, [-shoulders * 0.6, shoulder], [waist + 5, hip - 4]);
    line(pen, color, 2.4, [-shoulders * 0.6, shoulder], [waist + 5, hip - 4]);
    shape(pen, color, () => pen.roundRect(waist - 5, hip - 6, 17, 15, 3), 2.8);
    line(pen, dark, 1.8, [waist - 4, hip - 1], [waist + 11, hip - 1]);
  } else if (extra === 3) {
    // Scarf
    shape(pen, color, () => outline(pen, [[5, shoulder + 2], [4, shoulder + 25]], [[11, shoulder + 25], [12, shoulder]]), 2.8);
    shape(pen, color, () => outline(pen, [[-13, shoulder - 5], [0, shoulder - 1], [13, shoulder - 5]], [[14, shoulder + 2], [0, shoulder + 7], [-14, shoulder + 2]]), 2.8);
    for (const x of [5.5, 7.6, 9.8]) line(pen, dark, 1.2, [x, shoulder + 19], [x, shoulder + 25]);
  } else if (extra === 4) {
    line(pen, color, 1.8, [-7, shoulder - 1], [0, shoulder + 13], [7, shoulder - 1]); // Necklace
    shape(pen, color, () => pen.arc(0, shoulder + 14, 2.8, 0, Math.PI * 2), 1.6);
  } else if (extra === 5) {
    // Tie
    shape(pen, color, () => outline(pen, [[-2.6, shoulder + 2], [2.6, shoulder + 2]], [[4.4, shoulder + 26], [0, shoulder + 31]], [[-4.4, shoulder + 26]]), 2.2);
  } else if (extra === 6) {
    for (const s of [-1, 1]) shape(pen, color, () => outline(pen, [[0, shoulder + 3], [s * 9, shoulder - 2]], [[s * 9, shoulder + 8]]), 2.2); // Bow tie
    dot(pen, dark, 0, shoulder + 3, 2);
  } else if (extra === 7) {
    // Camera
    line(pen, INK, 2.2, [-8, shoulder - 2], [-5, shoulder + 15]);
    line(pen, INK, 2.2, [8, shoulder - 2], [5, shoulder + 15]);
    shape(pen, "#4b4a53", () => pen.roundRect(-9, shoulder + 14, 18, 12, 2.5), 2.4);
    shape(pen, "#8fb0cf", () => pen.arc(0, shoulder + 20, 4, 0, Math.PI * 2), 2);
  } else if (extra === 8) {
    line(pen, INK, 7, [-waist - 1, hip - 6], [0, hip - 4], [waist + 1, hip - 6]); // Fanny pack
    line(pen, dark, 3.6, [-waist - 1, hip - 6], [0, hip - 4], [waist + 1, hip - 6]);
    shape(pen, color, () => pen.roundRect(-9, hip - 9, 18, 11, 5), 2.6);
  } else if (extra === 9) {
    // Lanyard
    line(pen, color, 2.2, [-6, shoulder - 1], [0, shoulder + 21], [6, shoulder - 1]);
    shape(pen, "#fbfaf5", () => pen.roundRect(-4.5, shoulder + 20, 9, 11, 1.5), 2);
  } else if (extra === 10) {
    shape(pen, color, () => outline(pen, [[-10, shoulder - 4], [0, shoulder + 1], [10, shoulder - 4]], [[0, shoulder + 15]]), 2.6); // Bandana
    for (const [x, y] of [[-3, 1], [3, 1], [0, 6]]) dot(pen, "#fbfaf5", x, shoulder + y + 1, 1.1);
  } else {
    // Apron
    shape(pen, color, () => outline(pen, [[-8, shoulder + 9], [8, shoulder + 9]], [[waist * 0.9, hip - 14], [waist * 0.95, hip + 20]], [[-waist * 0.95, hip + 20], [-waist * 0.9, hip - 14]]), 2.6);
    for (const s of [-1, 1]) line(pen, INK, 1.8, [s * 7, shoulder - 2], [s * 7.4, shoulder + 9]);
    line(pen, dark, 1.6, [-7, hip - 4], [-7, hip + 6], [7, hip + 6], [7, hip - 4]);
  }
}
