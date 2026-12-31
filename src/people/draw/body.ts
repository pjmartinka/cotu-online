// Bodies and clothes, standing on (0, 0) with y pointing down the page.
import { COLORS, type Look, SKINS, slide } from "../look";
import { INK, type Pen, type Spot, brightness, darker, dot, flip, heart, inside, poster, limb, line, mix, outline, shape, star, through, unmirror } from "./pen";

export const FACE_SCALE = 0.74;

export type Frame = {
  hip: number;
  shoulder: number;
  /** Half-widths. */
  shoulders: number;
  waist: number;
  hips: number;
  /** 0 for a bean, up to 1 for a box. */
  square: number;
  /** 0 for a bean, up to 1 for an hourglass. */
  curvy: number;
  armWidth: number;
  legWidth: number;
  /** Where the middle of the face goes. */
  faceY: number;
};

/** A big head on a bean with little legs. */
export function frameOf(look: Look): Frame {
  const tall = 1 + slide(look, "stature") * 0.15;
  const build = slide(look, "build");
  const long = slide(look, "legs");
  // Past where the sliders used to end, small things shrink slower, so there's always someone left.
  const legs = Math.max(11, 25 * tall * (long < -1 ? 0.66 * 0.55 ** (-long - 1) : 1 + long * 0.34));
  const torso = 48 * tall * (1 - Math.min(1, Math.max(-1, long)) * 0.1);
  const heavy = build < -1 ? 0.7 + (build + 1) * 0.12 : 1 + build * (build > 0 ? 0.45 : 0.3);
  const shape = slide(look, "square");
  const square = Math.max(0, shape);
  const curvy = Math.max(0, -shape);
  const waist = (19 * heavy + (look.belly - 1) * 1.7) * (1 - curvy * 0.3);
  // On the very biggest, the rest of the body widens along with the middle.
  const extra = Math.max(0, waist - 36.1);
  const shoulders = Math.min(56, Math.max(9, 17 + slide(look, "shoulders") * 4.5) * (1 + (heavy - 1) * 0.6) + extra * 0.8);
  const hips = (17.5 * heavy + (look.belly - 1) * 0.8) * (1 + curvy * 0.12) + extra * 0.35;
  const widest = Math.max(shoulders, waist, hips);
  const shoulder = -legs - torso;
  return {
    hip: -legs,
    shoulder,
    shoulders: shoulders + (widest - shoulders) * square,
    waist: waist + (widest - waist) * square,
    hips: hips + (widest - hips) * square,
    square,
    curvy,
    armWidth: 7 * (1 + (heavy - 1) * 0.6),
    legWidth: 10.5 * (1 + (heavy - 1) * 0.7),
    faceY: shoulder - 31,
  };
}

const EDGE = 3.6;

// How far down the leg each reaches (0 to 1), and its width at the hem.
type Bottom = { long: number; hem: number; skirt?: number; cuff?: boolean; pocket?: boolean; ruffle?: boolean; print?: Print };
const BOTTOMS: Bottom[] = [
  { long: 0.86, hem: 1.05 }, // Straight
  { long: 0.84, hem: 0.8 }, // Slim
  { long: 0.94, hem: 1.6 }, // Wide
  { long: 0.4, hem: 1.25 }, // Shorts
  { long: 0.6, hem: 1.35 }, // Long shorts
  { long: 0.3, hem: 1, skirt: 7 }, // Short skirt
  { long: 0.74, hem: 1, skirt: 11 }, // Long skirt
  { long: 0.86, hem: 0.72 }, // Leggings
  { long: 0.88, hem: 1.2, pocket: true }, // Cargo
  { long: 0.66, hem: 1.1, cuff: true }, // Rolled up
  { long: 0.84, hem: 0.95, cuff: true }, // Sweatpants
  { long: 0.96, hem: 1.8 }, // Flared
  { long: 0.86, hem: 1.2, print: "dots" },
  { long: 0.86, hem: 1.2, print: "uprights" },
  { long: 0.9, hem: 1.3, print: "flames" },
  { long: 0.24, hem: 1, skirt: 17, ruffle: true }, // Tutu
  { long: 0.55, hem: 1, skirt: 7, print: "plaid" }, // Kilt
  { long: 0.86, hem: 0.95, print: "leopard" },
  { long: 0.9, hem: 1.5, print: "checks" }, // Chef
  { long: 0.4, hem: 1.4, print: "hearts" }, // Boxers
];

export type Feet = { x: number; lift: number }[];

export function drawLegs(pen: Pen, look: Look, frame: Frame, feet: Feet) {
  const skin = SKINS[look.skin];
  const color = COLORS[look.pantsColor];
  const second = contrast(color, COLORS[look.topColor2]);
  const bottom = BOTTOMS[look.bottom];
  const { hip, legWidth, hips } = frame;
  const apart = Math.max(6.6, hips * 0.46);
  const paint = (edge: () => void) => {
    shape(pen, color, edge, 0);
    const { print } = bottom;
    if (print) inside(pen, edge, () => PRINTS[print](pen, color, second, { top: hip - 8, low: 0, wide: hips + 10 }));
    shape(pen, null, edge, EDGE);
  };
  feet.forEach(({ x, lift }, i) => {
    const side = i ? 1 : -1;
    const from: Spot = [side * apart, hip - 3];
    const to: Spot = [side * apart + x, -6 - lift];
    const at = (t: number): Spot => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
    if (bottom.long < 0.8) limb(pen, skin, 6.4, at(0.1), at(1));
    drawShoe(pen, look, to[0], to[1], side, skin);
    if (bottom.skirt) return;
    const wide = legWidth / 2;
    // Long pants stay as close to the shoes on the longest legs.
    const hem = at(bottom.long < 0.8 ? bottom.long : 1 - (1 - bottom.long) * Math.min(1, 38.6 / -hip));
    paint(() => outline(pen, [[from[0] - wide * 1.12, from[1] - 2], [hem[0] - wide * bottom.hem, hem[1]]], [[hem[0] + wide * bottom.hem, hem[1]], [from[0] + wide * 1.12, from[1] - 2]]));
    if (bottom.cuff) shape(pen, look.bottom === 9 ? mix(color, "#ffffff", 0.4) : darker(color, 0.15), () => pen.roundRect(hem[0] - wide * bottom.hem - 1, hem[1] - 3, wide * bottom.hem * 2 + 2, 5.5, 2), 2.6);
    if (bottom.pocket) shape(pen, darker(color, 0.14), () => pen.rect(at(0.5)[0] + (side > 0 ? -1 : -wide), at(0.5)[1] - 4, wide + 1, 8), 2.2);
  });
  if (bottom.skirt) {
    const low = hip - hip * bottom.long;
    const flare = hips + bottom.skirt;
    const ends: Spot[] = bottom.ruffle
      ? Array.from({ length: 13 }, (_, i): Spot => [-flare + (i * flare) / 6, low + (i % 2 ? 5 : -1)])
      : [[-flare, low], [0, low + 3], [flare, low]];
    paint(() => outline(pen, [[-hips - 1, hip - 7], [-flare, low]], ends, [[flare, low], [hips + 1, hip - 7]]));
    if (!bottom.print) for (const x of [-0.45, 0.45]) line(pen, darker(color, 0.25), 2, [x * hips, hip], [x * flare, low - 2]);
  } else {
    // The seat joins the legs.
    shape(pen, color, () => outline(pen, [[-hips - 0.5, hip - 9], [-hips * 0.9, hip + 1]], [[0, hip + 4]], [[hips * 0.9, hip + 1], [hips + 0.5, hip - 9]]), 0);
  }
}

function drawShoe(pen: Pen, look: Look, x: number, y: number, side: number, skin: string) {
  const color = COLORS[look.shoeColor];
  const pale = brightness(color) > 0.8 ? darker(color, 0.2) : "#fbfaf5";
  const { shoes } = look;
  const toe = x + side * 3.4;
  const upper = (high: number, wide = 9) => outline(pen, [[x - 4.6, y - high], [x + 4.6, y - high]], [[toe + wide, y + 1.4], [toe + wide * 0.86, y + 6]], [[toe - wide * 0.8, y + 6], [toe - wide * 0.8, y + 1]]);
  if (shoes === 2 || shoes === 8 || shoes === 13) {
    // Sandals, bare feet, and socks with sandals.
    shape(pen, shoes === 13 ? "#fbfaf5" : skin, () => upper(shoes === 13 ? 11 : 1, 7.6), 3);
    if (shoes === 13) for (const [i, stripe] of ["#d63a3f", "#f3cf4a", "#3c78c3"].entries()) line(pen, stripe, 2.2, [x - 4, y - 9 + i * 3], [x + 4, y - 9 + i * 3]);
    if (shoes !== 8) {
      line(pen, INK, 5.6, [toe - 6, y + 2], [toe, y - 1], [toe + 6.6, y + 2]);
      line(pen, color, 2.8, [toe - 6, y + 2], [toe, y - 1], [toe + 6.6, y + 2]);
    }
    return;
  }
  if (shoes === 9) {
    // Clown shoes
    shape(pen, color, () => pen.ellipse(toe + side * 5, y + 1, 14, 7, 0, 0, Math.PI * 2), 3.4);
    dot(pen, pale, toe + side * 11, y - 0.6, 5, 3.6);
  } else if (shoes === 10) {
    shape(pen, color, () => upper(11, 7.4), 3); // Roller skates
    line(pen, pale, 2, [x - 3, y - 7], [x + 3, y - 7]);
    for (const w of [-5, 5]) shape(pen, "#ee8434", () => pen.arc(toe + w, y + 5.6, 2.8, 0, Math.PI * 2), 2.4);
  } else if (shoes === 11) {
    // Flippers
    shape(pen, color, () => outline(pen, [[x - 4, y - 3], [x + side * 18, y + 6]], [[x - side * 5, y + 6]], [[x - 4 * side, y - 3]]), 3.2);
    line(pen, darker(color, 0.35), 1.8, [x + side * 3, y + 2], [x + side * 12, y + 5]);
  } else if (shoes === 12) {
    // Bunny slippers
    for (const e of [-3, 3]) shape(pen, color, () => pen.ellipse(toe + e, y - 7, 2.6, 6.4, e * 0.06, 0, Math.PI * 2), 2.6);
    shape(pen, color, () => pen.ellipse(toe, y + 1.4, 9.4, 6, 0, 0, Math.PI * 2), 3.2);
    for (const e of [-3.2, 3.2]) dot(pen, INK, toe + e, y + 0.4, 1.3);
    dot(pen, "#e9668f", toe, y + 3, 1.5);
  } else {
    const high = [1, 9, 0, 7, 0, 13, 0, 3][shoes];
    shape(pen, color, () => upper(high), 3.2);
    if (shoes === 0 || shoes === 3) line(pen, pale, 3, [toe - 6, y + 4], [toe + 7, y + 4]); // Sneakers, high tops
    else if (shoes === 1) line(pen, darker(color, 0.4), 2.2, [x - 3, y - 4], [x + 3, y - 4]); // Boots
    else if (shoes === 6) dot(pen, darker(color, 0.4), toe, y + 0.6, 4, 2); // Flats
    else if (shoes === 7) line(pen, mix(color, "#ffffff", 0.4), 2.2, [toe - 5, y + 1.6], [toe + 5, y + 1.6]); // Clogs
  }
}

type Area = { top: number; low: number; wide: number };
type Print = keyof typeof PRINTS;

/** A second color that can be told apart from the first. */
const contrast = (color: string, second: string) => (Math.abs(brightness(color) - brightness(second)) < 0.12 && mix(color, second, 0.5) === color ? darker(color, 0.35) : second);

const RAINBOW = ["#d63a3f", "#ee8434", "#f3cf4a", "#5aa24a", "#3c78c3", "#7d55ab"];
const LIGHT = "#fffdf6";

// A staggered grid of spots, for anything printed all over.
function scatter({ top, low, wide }: Area, gap: number, draw: (x: number, y: number, i: number) => void) {
  let i = 0;
  for (let row = 0; top + 5 + row * gap * 0.82 < low + gap; row++) {
    for (let x = -Math.ceil(wide / gap) * gap + (row % 2) * gap * 0.5; x < wide + gap; x += gap) draw(x, top + 5 + row * gap * 0.82, i++);
  }
}

// Patterns and pictures. They're cut off at the edge of the clothes. The middle
// of a shirt is about 24 below its top.
const PRINTS = {
  stripes: (pen: Pen, _: string, second: string, { top, low }: Area) => {
    for (let y = top + 7; y < low + 6; y += 10) line(pen, second, 5, [-60, y], [0, y + 2], [60, y]);
  },
  uprights: (pen: Pen, _: string, second: string, { top, low }: Area) => {
    for (let x = -50; x < 52; x += 8) line(pen, second, 3.4, [x, top - 6], [x, low + 6]);
  },
  band: (pen: Pen, _: string, second: string, { top }: Area) => line(pen, second, 13, [-60, top + 21], [0, top + 23], [60, top + 21]),
  star: (pen: Pen, _: string, second: string, { top }: Area) => shape(pen, second, () => star(pen, 0, top + 25, 12), 2.6),
  dots: (pen: Pen, _: string, second: string, area: Area) => scatter(area, 11, (x, y) => dot(pen, second, x, y, 3)),
  flowers: (pen: Pen, _: string, second: string, area: Area) =>
    scatter(area, 17, (x, y, i) => {
      if (i % 3 === 2) return dot(pen, "#2f9c5a", x, y, 6, 2.6, i);
      for (let k = 0; k < 5; k++) dot(pen, i % 3 ? "#fffdf6" : second, x + Math.cos(k * 1.257) * 4.2, y + Math.sin(k * 1.257) * 4.2, 3.3);
      dot(pen, "#f3cf4a", x, y, 2.4);
    }),
  plaid: (pen: Pen, _: string, second: string, { top, low }: Area) => {
    pen.globalAlpha = 0.6;
    for (let x = -55; x <= 55; x += 11) line(pen, second, 4, [x, top - 5], [x, low + 6]);
    for (let y = top + 6; y < low + 6; y += 11) line(pen, second, 4, [-60, y], [60, y]);
    pen.globalAlpha = 1;
  },
  knit: (pen: Pen, color: string, _: string, { top, low }: Area) => {
    for (let x = -45; x <= 45; x += 5) line(pen, darker(color, 0.24), 1.8, [x, low - 6], [x, low + 4]);
    for (const x of [-8, 8]) line(pen, darker(color, 0.24), 2.4, ...Array.from({ length: 7 }, (_, i): Spot => [x + (i % 2 ? 2.6 : -2.6), top + 4 + i * 6]));
  },
  quilt: (pen: Pen, color: string, _: string, { top, low }: Area) => {
    for (let y = top + 11; y < low; y += 11) line(pen, darker(color, 0.4), 2.6, [-60, y], [0, y + 2], [60, y]);
  },
  waves: (pen: Pen, _: string, second: string, { top }: Area) => {
    for (const y of [top + 15, top + 26]) line(pen, second, 3.8, ...Array.from({ length: 23 }, (_, i): Spot => [-55 + i * 5, y + (i % 2 ? 3.4 : -3.4)]));
  },
  number: (pen: Pen, _: string, second: string, { top }: Area) => {
    unmirror(pen);
    pen.font = "bold 27px sans-serif";
    pen.textAlign = "center";
    pen.lineWidth = 4;
    pen.strokeStyle = INK;
    pen.strokeText("67", 0, top + 36);
    pen.fillStyle = second;
    pen.fillText("67", 0, top + 36);
  },
  tieDye: (pen: Pen, _: string, __: string, { top }: Area) => {
    pen.lineCap = "butt";
    for (let ring = 7; ring >= 0; ring--) {
      for (let k = 0; k < 6; k++) {
        pen.beginPath();
        pen.moveTo(0, top + 23);
        pen.arc(0, top + 23, 6 + ring * 7, k * 1.047 + ring * 0.42, k * 1.047 + ring * 0.42 + 1.06);
        pen.fillStyle = RAINBOW[(k + (ring % 2)) % 6];
        pen.fill();
      }
    }
    pen.lineCap = "round";
  },
  egg: (pen: Pen, _: string, __: string, { top }: Area) => {
    shape(pen, LIGHT, () => through(pen, [[-13, top + 16], [0, top + 13], [14, top + 18], [12, top + 30], [2, top + 38], [-10, top + 33], [-17, top + 26]], "move", true), 2.8);
    shape(pen, "#f6b92f", () => pen.arc(0, top + 25, 6.4, 0, Math.PI * 2), 2.4);
  },
  pizza: (pen: Pen, _: string, __: string, { top }: Area) => {
    shape(pen, "#f7cf5a", () => outline(pen, [[-14, top + 15], [0, top + 41]], [[14, top + 15]]), 2.8);
    shape(pen, "#c98a43", () => pen.roundRect(-17, top + 10, 34, 7, 3.5), 2.8);
    for (const [x, y] of [[-5, 22], [5, 24], [0, 32]]) dot(pen, "#d63a3f", x, top + y, 2.9);
  },
  flames: (pen: Pen, _: string, __: string, { top, low }: Area) => {
    for (const [tall, fill] of [[0.62, "#ee7a2c"], [0.38, "#f7d13d"]] as const) {
      const up = (low - top) * tall;
      shape(pen, fill, () => outline(pen, Array.from({ length: 13 }, (_, i): Spot => [-54 + i * 9, low - (i % 2 ? up * (i % 4 === 1 ? 1 : 0.72) : up * 0.2)]), [[56, low + 10], [-56, low + 10]]), 2.4);
    }
  },
  ribs: (pen: Pen, _: string, __: string, { top }: Area) => {
    line(pen, LIGHT, 4.4, [0, top + 7], [0, top + 42]);
    for (const [y, w] of [[11, 14], [19, 16], [27, 13]]) for (const s of [-1, 1]) line(pen, LIGHT, 4, [0, top + y], [s * w * 0.7, top + y - 1], [s * w, top + y + 5]);
    dot(pen, LIGHT, 0, top + 41, 10, 5);
  },
  tuxedo: (pen: Pen, _: string, __: string, { top, low }: Area) => {
    shape(pen, LIGHT, () => outline(pen, [[-13, top - 4], [0, low - 10]], [[13, top - 4]]), 2.8);
    for (const y of [17, 25]) dot(pen, INK, 0, top + y, 1.7);
    for (const s of [-1, 1]) shape(pen, "#d63a3f", () => outline(pen, [[0, top + 9], [s * 9, top + 4]], [[s * 9, top + 14]]), 2.4);
  },
  leopard: (pen: Pen, color: string, _: string, area: Area) =>
    scatter(area, 12, (x, y, i) => {
      dot(pen, darker(color, 0.3), x, y, 3.4, 2.8);
      pen.beginPath();
      pen.arc(x, y, 4.3, i, i + 4.4);
      pen.strokeStyle = INK;
      pen.lineWidth = 2.2;
      pen.stroke();
    }),
  checks: (pen: Pen, _: string, second: string, { top, low }: Area) => {
    pen.fillStyle = second;
    for (let row = 0; top - 4 + row * 8 < low + 8; row++) for (let x = -56 + (row % 2) * 8; x < 56; x += 16) pen.fillRect(x, top - 4 + row * 8, 8, 8);
  },
  rainbow: (pen: Pen, _: string, __: string, { top, low }: Area) => {
    const tall = (low - top + 6) / 6;
    RAINBOW.forEach((color, i) => {
      pen.fillStyle = color;
      pen.fillRect(-60, top - 2 + i * tall, 120, tall + 1);
    });
  },
  bolt: (pen: Pen, _: string, second: string, { top }: Area) => shape(pen, second, () => outline(pen, [[4, top + 8], [-10, top + 27]], [[-1, top + 27], [-5, top + 42]], [[11, top + 21], [2, top + 21]], [[10, top + 8]]), 2.8),
  smiley: (pen: Pen, _: string, __: string, { top }: Area) => {
    shape(pen, "#f7d13d", () => pen.arc(0, top + 25, 13, 0, Math.PI * 2), 2.8);
    for (const s of [-1, 1]) dot(pen, INK, s * 4.4, top + 21, 1.9, 3);
    line(pen, INK, 2.8, [-7, top + 28], [0, top + 33], [7, top + 28]);
  },
  mushroom: (pen: Pen, _: string, __: string, { top }: Area) => {
    shape(pen, "#f3e6c8", () => outline(pen, [[-5, top + 25], [-6, top + 40]], [[6, top + 40], [5, top + 25]]), 2.8);
    shape(pen, "#d63a3f", () => outline(pen, [[-16, top + 27], [-10, top + 13], [0, top + 9], [10, top + 13], [16, top + 27]], [[16, top + 27], [0, top + 30], [-16, top + 27]]), 2.8);
    for (const [x, y, r] of [[-7, 20, 2.8], [2, 15, 2.6], [8, 22, 2.8]]) dot(pen, LIGHT, x, top + y, r);
  },
  cow: (pen: Pen, _: string, second: string, area: Area) =>
    scatter(area, 21, (x, y, i) => {
      dot(pen, second, x, y, 8, 5, i * 1.3);
      dot(pen, second, x + 4, y + 4, 5, 4.4, i);
    }),
  watermelon: (pen: Pen, _: string, __: string, { top, low }: Area) => {
    pen.fillStyle = "#ef5665";
    pen.fillRect(-60, top - 6, 120, 80);
    shape(pen, "#e9f5cf", () => pen.rect(-60, low - 11, 120, 20), 0);
    shape(pen, "#3f9a4d", () => pen.rect(-60, low - 7, 120, 20), 0);
    scatter({ top: top + 4, low: low - 26, wide: 45 }, 13, (x, y) => dot(pen, INK, x, y, 1.6, 2.8));
  },
  cat: (pen: Pen, _: string, second: string, { top }: Area) => {
    shape(pen, second, () => outline(pen, [[-13, top + 26], [-13, top + 10]], [[-6, top + 15], [6, top + 15]], [[13, top + 10], [13, top + 26]], [[13, top + 26], [0, top + 38], [-13, top + 26]]), 2.8);
    for (const s of [-1, 1]) {
      dot(pen, INK, s * 5.4, top + 23, 1.8, 2.6);
      line(pen, INK, 1.6, [s * 7, top + 29], [s * 19, top + 27]);
    }
    line(pen, INK, 2, [-4, top + 29], [-2, top + 31], [0, top + 28.4], [2, top + 31], [4, top + 29]);
  },
  bananas: (pen: Pen, _: string, __: string, area: Area) =>
    scatter(area, 19, (x, y, i) => {
      const turn = i % 2 ? 1 : -1;
      line(pen, INK, 7.6, [x - 6 * turn, y - 4], [x - 2 * turn, y + 3], [x + 6 * turn, y + 3]);
      line(pen, "#f7d13d", 4.6, [x - 6 * turn, y - 4], [x - 2 * turn, y + 3], [x + 6 * turn, y + 3]);
    }),
  eyeballs: (pen: Pen, _: string, __: string, area: Area) =>
    scatter(area, 18, (x, y, i) => {
      shape(pen, LIGHT, () => pen.arc(x, y, 6.4, 0, Math.PI * 2), 2.4);
      dot(pen, ["#3c78c3", "#5aa24a", "#ee8434"][i % 3], x + Math.cos(i * 2) * 2, y + Math.sin(i * 2) * 2, 3.4);
      dot(pen, INK, x + Math.cos(i * 2) * 2.4, y + Math.sin(i * 2) * 2.4, 1.8);
    }),
  space: (pen: Pen, _: string, __: string, area: Area) => {
    scatter(area, 14, (x, y, i) => (i % 4 ? dot(pen, LIGHT, x + (i % 3) * 2, y, 1.2 + (i % 2) * 0.6) : shape(pen, "#f7d13d", () => star(pen, x, y, 5), 0)));
    shape(pen, "#ee8434", () => pen.arc(2, area.top + 27, 8, 0, Math.PI * 2), 2.4);
    pen.save();
    pen.translate(2, area.top + 27);
    pen.rotate(-0.35);
    shape(pen, null, () => pen.ellipse(0, 0, 15, 4, 0, -0.3, Math.PI + 0.3), 3.4, "#f3cf4a");
    pen.restore();
  },
  bee: (pen: Pen, _: string, __: string, { top, low }: Area) => {
    pen.fillStyle = "#f7d13d";
    pen.fillRect(-60, top - 6, 120, 90);
    for (let y = top + 13; y < low + 6; y += 15) line(pen, INK, 7.4, [-60, y], [0, y + 3], [60, y]);
  },
  dinosaur: (pen: Pen, color: string, _: string, { top, low }: Area) => {
    shape(pen, mix(color, "#fff3b8", 0.7), () => pen.ellipse(0, (top + low) / 2 + 6, 13, 24, 0, 0, Math.PI * 2), 2.6);
    for (let y = top + 16; y < low; y += 8) line(pen, darker(color, 0.1), 2.2, [-10, y], [0, y + 1.6], [10, y]);
  },
  bellyButton: (pen: Pen, color: string, _: string, { top, low }: Area) => {
    line(pen, darker(color, 0.6), 2.6, [-2, low - 12], [0, low - 10], [2, low - 12]);
    shape(pen, "#d63a3f", () => heart(pen, 9, top + 15, 4.6), 2);
  },
  barrel: (pen: Pen, color: string, _: string, { top, low }: Area) => {
    for (const x of [-16, -5, 6, 17]) line(pen, darker(color, 0.35), 2.4, [x * 0.9, top], [x * 1.15, (top + low) / 2], [x, low + 4]);
    for (const y of [top + 14, low - 8]) {
      line(pen, INK, 8.4, [-60, y], [0, y + 3], [60, y]);
      line(pen, "#c9c8c6", 4.4, [-60, y], [0, y + 3], [60, y]);
    }
  },
  hearts: (pen: Pen, _: string, second: string, area: Area) => scatter(area, 13, (x, y) => shape(pen, second, () => heart(pen, x, y, 4.4), 0)),
  poncho: (pen: Pen, _: string, second: string, { top, low }: Area) => {
    for (const [y, fill] of [[15, second], [22, "#f3cf4a"], [32, second]] as const) line(pen, fill, y === 22 ? 3 : 5, [-60, top + y - 4], [0, top + y + 8], [60, top + y - 4]);
    for (let x = -48; x < 50; x += 6) line(pen, INK, 1.8, [x, low - 3], [x, low + 6]);
  },
};

// Shirts with something to say. The words fill the whole front.
const SLOGANS = {
  sports: ["EVERYBODY", "WATCHES", "WOMEN’S", "SPORTS"],
  polycule: ["POLYCULE", "SOFTBALL"],
  union: ["EMOTIONAL", "LABOR", "LOCAL 503"],
  merge: ["YOU GO.", "NO, YOU", "GO."],
  tour: ["LATE", "CAPITALISM", "WORLD TOUR"],
  zgf: ["ONE", "ZGF"],
  fine: ["I’M NORMAL", "ABOUT", "TRAINS"],
  house: ["IN THIS HOUSE", "WE BELIEVE", "LOVE IS", "LOVE"],
};
type Slogan = keyof typeof SLOGANS;

/** Whether there's anything to read on their shirt. */
export const hasWords = ({ top }: Look) => TOPS[top].slogan !== undefined || TOPS[top].print === "number";

/** The color for words on a shirt. If the chosen one would be hard to read, it's black or white. */
const printColor = (shirt: string, wanted: string) => (Math.abs(brightness(shirt) - brightness(wanted)) > 0.3 ? wanted : brightness(shirt) > 0.5 ? INK : LIGHT);

// How long the sleeves are (0 none, 1 to the wrist), the neckline, and how far
// below the hip it hangs.
type Top = { sleeve: number; neck: "round" | "v" | "high" | "collar" | "strap" | "open" | "hood" | "none"; low?: number; flare?: number; loose?: number; print?: Print; buttons?: boolean; bib?: boolean; pocket?: boolean; bare?: boolean; straps?: boolean; slogan?: Slogan };
const TOPS: Top[] = [
  { sleeve: 0.42, neck: "round" }, // T-shirt
  { sleeve: 0.42, neck: "round", print: "stripes" },
  { sleeve: 0.42, neck: "round", print: "star" },
  { sleeve: 0.45, neck: "round", print: "number", loose: 1.5 }, // Jersey
  { sleeve: 0.42, neck: "v" },
  { sleeve: 0, neck: "strap" }, // 5 Tank top
  { sleeve: 1, neck: "collar", buttons: true },
  { sleeve: 1, neck: "collar", buttons: true, print: "plaid", loose: 1 }, // Flannel
  { sleeve: 0.45, neck: "collar", buttons: true, print: "dots", loose: 1.5 }, // Party shirt
  { sleeve: 1, neck: "open", loose: 1.5 }, // Jacket
  { sleeve: 1, neck: "hood", loose: 2, pocket: true }, // 10 Hoodie
  { sleeve: 1, neck: "round", print: "knit", loose: 1.5 }, // Sweater
  { sleeve: 0.42, neck: "round", bib: true }, // Overalls
  { sleeve: 0.3, neck: "round", low: 14, flare: 8 }, // Dress
  { sleeve: 0.42, neck: "round", print: "band" },
  { sleeve: 1, neck: "high" }, // 15 Turtleneck
  { sleeve: 1, neck: "open", buttons: true, loose: 1, low: 2 }, // Cardigan
  { sleeve: 1, neck: "open", low: 13, loose: 3 }, // Long coat
  { sleeve: 0, neck: "open", print: "quilt", loose: 3 }, // Puffy vest
  { sleeve: 1, neck: "high", buttons: true, low: 7, loose: 3, pocket: true }, // Raincoat
  { sleeve: 1, neck: "v", buttons: true, loose: 1.5, low: 1 }, // 20 Blazer
  { sleeve: 1, neck: "round", print: "stripes" },
  { sleeve: 0, neck: "strap", low: 16, flare: 9 }, // Sundress
  { sleeve: 1, neck: "round", print: "waves", loose: 2 }, // Patterned sweater
  { sleeve: 0.45, neck: "round", print: "tieDye", loose: 1 },
  { sleeve: 0.45, neck: "collar", print: "flowers", loose: 2, buttons: true }, // 25 Hawaiian
  { sleeve: 0.42, neck: "round", print: "egg" },
  { sleeve: 0.42, neck: "round", print: "pizza" },
  { sleeve: 0.45, neck: "collar", print: "flames", loose: 1.5 },
  { sleeve: 1, neck: "round", print: "ribs" },
  { sleeve: 1, neck: "none", print: "tuxedo" }, // 30
  { sleeve: 1, neck: "round", print: "leopard" },
  { sleeve: 1, neck: "round", print: "checks" },
  { sleeve: 1, neck: "round", print: "rainbow", loose: 1 },
  { sleeve: 0.42, neck: "round", print: "bolt" },
  { sleeve: 0.42, neck: "round", print: "smiley" }, // 35
  { sleeve: 0.42, neck: "round", print: "mushroom" },
  { sleeve: 1, neck: "round", print: "cow" },
  { sleeve: 0, neck: "strap", print: "watermelon", low: 14, flare: 8 },
  { sleeve: 1, neck: "round", print: "cat", loose: 1 },
  { sleeve: 0.45, neck: "collar", print: "bananas", loose: 1.5 }, // 40
  { sleeve: 0.42, neck: "round", print: "eyeballs" },
  { sleeve: 1, neck: "round", print: "space", loose: 1 },
  { sleeve: 1, neck: "round", print: "bee", loose: 3 },
  { sleeve: 1, neck: "none", print: "dinosaur", loose: 3, low: 4 },
  { sleeve: 0, neck: "none", print: "bellyButton", bare: true }, // 45
  { sleeve: 0, neck: "none", print: "barrel", loose: 6, low: 8, straps: true },
  { sleeve: 1, neck: "round", print: "hearts", loose: 1 },
  { sleeve: 0, neck: "none", print: "poncho", low: 5, flare: 14 },
  ...(Object.keys(SLOGANS) as Slogan[]).map((slogan): Top => ({ sleeve: 0.45, neck: "round", loose: 3.5, low: 6, slogan })), // 49 to 56
];

const reach = (from: Spot, to: Spot, t: number): Spot => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];

/** One floppy arm, from the shoulder by way of the elbow to the hand. */
export function drawArm(pen: Pen, look: Look, frame: Frame, side: number, elbow: Spot, hand: Spot) {
  const skin = SKINS[look.skin];
  const top = TOPS[look.top];
  // Under a vest or overalls, the sleeve is the shirt's.
  const under = top.bib || top.print === "quilt";
  const color = COLORS[under ? look.topColor2 : look.topColor];
  const second = contrast(color, COLORS[look.topColor2]);
  const { armWidth } = frame;
  // Bigger arms hang from farther out and lower, and a belly pushes them along its slope.
  const thick = Math.max(0, armWidth - 7);
  const slope = Math.max(0, frame.waist - frame.shoulders - 2) * 0.6;
  const start: Spot = [side * (frame.shoulders - 3 + slope), frame.shoulder + 9 + thick * 1.2 + slope * 0.6];
  const sleeve = top.print === "quilt" ? 1 : top.sleeve;
  limb(pen, skin, armWidth * 0.8, start, elbow, hand);
  shape(pen, skin, () => pen.arc(hand[0], hand[1], armWidth * 0.72, 0, Math.PI * 2), 3);
  dot(pen, skin, ...reach(hand, elbow, 0.12), armWidth * 0.4);
  if (!sleeve) return;
  const wide = armWidth + 2 + (top.loose ?? 0) * 0.8;
  const parts: Spot[] = sleeve < 0.5 ? [start, reach(start, elbow, sleeve * 2)] : [start, elbow, reach(elbow, hand, 0.68)];
  const last = parts[parts.length - 1];
  const before = parts[parts.length - 2];
  const long = Math.hypot(last[0] - before[0], last[1] - before[1]) || 1;
  pen.save();
  pen.lineCap = "butt";
  // The outline closes off the end of the sleeve.
  const end: Spot = [last[0] + ((last[0] - before[0]) / long) * 2.6, last[1] + ((last[1] - before[1]) / long) * 2.6];
  // Drawn apart from the rest, because one curve can double back there and leave a blot.
  line(pen, INK, wide + 6, ...parts);
  line(pen, INK, wide + 6, last, end);
  const [fill, bands] = SLEEVES[top.print as keyof typeof SLEEVES]?.(second) ?? [color, null];
  line(pen, fill, wide, ...parts);
  if (bands) for (let t = 0.3; t < (sleeve < 1 ? 0.75 : 1); t += 0.34) line(pen, bands, wide, reach(start, elbow, t), reach(start, elbow, t + 0.17));
  pen.restore();
  dot(pen, fill, ...start, wide / 2);
}

/** Sleeves that aren't plain: their color, and the color of any bands. */
const SLEEVES = {
  stripes: (second: string) => [null, second],
  bee: () => ["#f7d13d", INK],
  rainbow: () => ["#d63a3f", "#ee8434"],
  tieDye: () => ["#7d55ab", "#f3cf4a"],
  ribs: () => [null, LIGHT],
  checks: (second: string) => [null, second],
} as unknown as Record<string, (second: string) => [string, string | null]>;

/**
 * The right side of the middle, from the neck to the hem. It only ever bends one
 * way: out for a belly, straight for a wedge, in for an hourglass.
 */
function sideOf({ shoulder, hip, square, curvy }: Frame, { up, mid, down, low }: { up: number; mid: number; down: number; low: number }): Spot[] {
  const top = shoulder - 1;
  const tall = low - top;
  const belt = (hip - 15 - top) / tall;
  const bend = Math.max(-curvy * 0.3 * mid, mid - (up + (down - up) * belt));
  const pull: Spot = [(up + down) / 2 + bend * 2, top + tall * (bend > 0 ? 0.62 : 0.5)];
  const at = (t: number): Spot => [0, 1].map((i) => (1 - t) ** 2 * [up, top][i] + 2 * t * (1 - t) * pull[i] + t * t * [down, low][i]) as Spot;
  // Round off both corners, the shoulder most.
  const corner = (from: Spot, by: Spot, to: Spot, t: number): Spot => [0, 1].map((i) => (1 - t) ** 2 * from[i] + 2 * t * (1 - t) * by[i] + t * t * to[i]) as Spot;
  const [high, foot] = [0.24 - square * 0.13, 0.92];
  const neck: Spot = [up * (0.42 + square * 0.4), top];
  const end: Spot = [down - Math.min(4, down * 0.18), low];
  const ease = [0.25, 0.5, 0.75];
  return [neck, ...ease.map((t) => corner(neck, at(0.02), at(high), t)), ...[0, 0.25, 0.5, 0.75, 1].map((t) => at(high + (foot - high) * t)), ...ease.map((t) => corner(at(foot), at(0.99), end, t)), end];
}

export function drawTorso(pen: Pen, look: Look, frame: Frame) {
  const top = TOPS[look.top];
  const { hip, shoulder, shoulders, waist, hips } = frame;
  const loose = top.loose ?? 0;
  const skin = SKINS[look.skin];
  const color = top.bare ? skin : COLORS[look.topColor];
  const second = contrast(color, COLORS[look.topColor2]);
  const fold = darker(color, 0.32);
  const low = hip + (top.low ?? 0) + 1;
  const chest = look.chest * 1.2;
  const flare = top.flare ?? 0;
  // The whole middle is one shape: a top, a hem, and a single curve down each side.
  const cut = { up: shoulders + chest * 0.5 + loose * 0.5, mid: waist + chest * 0.3 + loose, down: hips + loose + flare, low };
  const right = sideOf(frame, cut);
  const wordsWide = (Math.max(10, Math.min(shoulders, waist)) + loose) * 1.62;
  const hem = right[right.length - 1];
  const dip = Math.min(3, hem[0] * 0.17);
  const edge = () => outline(pen, right, [hem, [hem[0] * 0.55, low + dip * 0.75], [0, low + dip], [-hem[0] * 0.55, low + dip * 0.75], [-hem[0], low]], flip(right));
  shape(pen, top.bib ? second : color, edge, 0);
  inside(pen, edge, () => {
    if (top.print) PRINTS[top.print](pen, color, second, { top: shoulder, low, wide: waist + 14 });
    if (top.slogan) poster(pen, SLOGANS[top.slogan], shoulder + 9, wordsWide, low - shoulder - 13, printColor(color, COLORS[look.topColor2]));
    if (top.neck === "open") {
      shape(pen, second, () => outline(pen, [[-shoulders * 0.4, shoulder - 6], [-5, shoulder + 14], [-6, low + 5]], [[6, low + 5], [5, shoulder + 14], [shoulders * 0.4, shoulder - 6]]), 2.8);
    }
    if (top.bib) {
      shape(pen, color, () => outline(pen, [[-11, shoulder + 14], [11, shoulder + 14]], [[waist + 4, hip - 14]], [[waist + 8, low + 6]], [[-waist - 8, low + 6]], [[-waist - 4, hip - 14]]), 3);
      for (const s of [-1, 1]) {
        line(pen, INK, 8, [s * 12, shoulder - 3], [s * 9, shoulder + 16]);
        line(pen, color, 4.2, [s * 12, shoulder - 3], [s * 9, shoulder + 16]);
        dot(pen, "#f3cf4a", s * 9, shoulder + 17, 2.4);
      }
    }
    if (look.chest > 1 && !top.bib && !top.print && !top.slogan) for (const s of [-1, 1]) line(pen, fold, 2.2, [s * 4, shoulder + 19 + chest], [s * 9, shoulder + 21 + chest], [s * 14, shoulder + 18 + chest]);
    if (top.buttons && top.neck !== "open") for (let y = shoulder + (top.neck === "v" ? 24 : 12); y < low - 3; y += 9) dot(pen, brightness(color) > 0.6 ? darker(color, 0.6) : LIGHT, 0, y, 1.9);
    if (top.pocket) line(pen, fold, 2.4, [-11, hip - 2], [-8, hip - 12], [8, hip - 12], [11, hip - 2]);
  });
  if (top.straps) for (const s of [-1, 1]) {
    line(pen, INK, 7.6, [s * 9, shoulder - 3], [s * 11, shoulder + 7]);
    line(pen, "#c7a97c", 3.6, [s * 9, shoulder - 3], [s * 11, shoulder + 7]);
  }
  shape(pen, null, edge, EDGE);

  // The neckline.
  const trim = darker(top.bib ? second : color, 0.4);
  if (top.neck === "round") line(pen, trim, 3, [-9, shoulder + 2], [0, shoulder + 7.5], [9, shoulder + 2]);
  else if (top.neck === "strap") {
    inside(pen, edge, () => shape(pen, skin, () => outline(pen, [[-shoulders - 6, shoulder - 8], [-shoulders * 0.66, shoulder + 1], [-9, shoulder + 9], [0, shoulder + 11], [9, shoulder + 9], [shoulders * 0.66, shoulder + 1], [shoulders + 6, shoulder - 8]]), 2.6));
    shape(pen, null, edge, EDGE);
  } else if (top.neck === "v") {
    const deep = look.top === 20 ? 22 : 13;
    shape(pen, look.top === 20 ? second : skin, () => outline(pen, [[-9, shoulder - 2], [0, shoulder + deep]], [[9, shoulder - 2]]), 2.8);
    if (look.top === 20) for (const s of [-1, 1]) shape(pen, darker(color, 0.14), () => outline(pen, [[s * 8, shoulder - 3], [s * 14, shoulder + 8]], [[0, shoulder + 22]]), 2.4);
  } else if (top.neck === "high") shape(pen, color, () => pen.roundRect(-13, shoulder - 5, 26, 11, 4), 3);
  else if (top.neck === "collar") {
    for (const s of [-1, 1]) shape(pen, look.top === 7 || top.print ? color : mix(color, "#ffffff", 0.14), () => outline(pen, [[s * 9, shoulder - 3], [s * 15, shoulder + 4]], [[s * 7, shoulder + 11]], [[s * 0.4, shoulder + 5]]), 2.6);
  } else if (top.neck === "hood") {
    shape(pen, darker(color, 0.14), () => outline(pen, [[-17, shoulder], [-10, shoulder + 8], [0, shoulder + 10.5], [10, shoulder + 8], [17, shoulder]], [[8, shoulder - 5], [-8, shoulder - 5]]), 3);
    for (const s of [-1, 1]) line(pen, LIGHT, 2.4, [s * 4.4, shoulder + 10], [s * 5, shoulder + 19]);
  }
}

/** Bags go behind the body, so this is called once before it and once after. */
export function drawExtra(pen: Pen, look: Look, frame: Frame, behind: boolean) {
  const { extra } = look;
  if (!extra) return;
  const color = COLORS[look.extraColor];
  const dark = darker(color, 0.3);
  const { shoulder, shoulders, hip, waist } = frame;
  if (extra >= 12) return EXTRAS[extra - 12](pen, color, frame, behind);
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

type DrawExtra = (pen: Pen, color: string, frame: Frame, behind: boolean) => void;
const EXTRAS: DrawExtra[] = [
  (pen, color, { shoulder, waist, hip }, behind) => {
    // Cape
    if (behind) shape(pen, color, () => outline(pen, [[-12, shoulder - 2], [-waist - 13, hip + 6]], Array.from({ length: 7 }, (_, i): Spot => [(-1 + i / 3) * (waist + 13), hip + (i % 2 ? 12 : 6)]), [[waist + 13, hip + 6], [12, shoulder - 2]]), EDGE);
    else {
      line(pen, INK, 7, [-13, shoulder + 1], [0, shoulder + 7], [13, shoulder + 1]);
      line(pen, color, 3.4, [-13, shoulder + 1], [0, shoulder + 7], [13, shoulder + 1]);
      dot(pen, "#f3cf4a", 0, shoulder + 7, 3.4);
    }
  },
  (pen, color, { shoulder }, behind) => {
    // Butterfly wings
    if (!behind) return;
    for (const s of [-1, 1]) {
      shape(pen, color, () => outline(pen, [[s * 8, shoulder + 22], [s * 26, shoulder - 8], [s * 52, shoulder - 6], [s * 48, shoulder + 20], [s * 8, shoulder + 24]]), EDGE);
      shape(pen, color, () => outline(pen, [[s * 8, shoulder + 24], [s * 42, shoulder + 26], [s * 40, shoulder + 48], [s * 20, shoulder + 46], [s * 8, shoulder + 28]]), EDGE);
      dot(pen, mix(color, "#ffffff", 0.65), s * 40, shoulder + 5, 5.4);
      dot(pen, mix(color, "#ffffff", 0.65), s * 33, shoulder + 36, 4);
    }
  },
  (pen, _, { hip, waist }, behind) => {
    // Duck float
    const y = hip - 8;
    if (behind) return shape(pen, "#f7d13d", () => pen.ellipse(0, y, waist + 13, 11, 0, 0, Math.PI * 2), EDGE);
    shape(pen, "#f7d13d", () => outline(pen, [[-waist - 13, y], [-waist * 0.6, y + 13], [0, y + 16], [waist * 0.6, y + 13], [waist + 13, y]], [[waist + 13, y], [waist * 0.6, y + 1], [0, y + 3], [-waist * 0.6, y + 1], [-waist - 13, y]]), EDGE);
    shape(pen, "#f7d13d", () => pen.arc(waist * 0.55, y - 9, 10, 0, Math.PI * 2), EDGE);
    shape(pen, "#ee8434", () => outline(pen, [[waist * 0.55 + 7, y - 11], [waist * 0.55 + 18, y - 7]], [[waist * 0.55 + 7, y - 4]]), 2.8);
    dot(pen, INK, waist * 0.55 + 2, y - 12, 2);
  },
  (pen, color, { shoulder, shoulders, hip }, behind) => {
    // Jetpack
    if (!behind) {
      for (const s of [-1, 1]) line(pen, INK, 4.4, [s * shoulders * 0.6, shoulder + 3], [s * shoulders * 0.7, shoulder + 18]);
      return;
    }
    for (const s of [-1, 1]) {
      shape(pen, "#f3cf4a", () => outline(pen, [[s * 24 - 5, hip - 8], [s * 24, hip + 10], [s * 24 + 5, hip - 8]]), 2.8);
      shape(pen, color, () => pen.roundRect(s * 24 - 9, shoulder + 2, 18, 38, 9), EDGE);
      line(pen, LIGHT, 3, [s * 24 - 4, shoulder + 12], [s * 24 - 4, shoulder + 22]);
    }
  },
  (pen, color, frame, behind) => {
    if (!behind) drawGuitar(pen, color, 0, frame.hip - 12);
  },
  (pen, color, { shoulder, shoulders }, behind) => {
    // A cat on the shoulder
    if (behind) return;
    const x = shoulders + 7;
    line(pen, INK, 7.4, [x + 6, shoulder + 5], [x + 15, shoulder + 12], [x + 12, shoulder + 22]);
    line(pen, color, 3.6, [x + 6, shoulder + 5], [x + 15, shoulder + 12], [x + 12, shoulder + 22]);
    shape(pen, color, () => pen.ellipse(x, shoulder + 3, 10, 8, 0, 0, Math.PI * 2), 3.2);
    shape(pen, color, () => outline(pen, [[x - 9, shoulder - 5], [x - 9, shoulder - 20]], [[x - 4, shoulder - 15], [x + 4, shoulder - 15]], [[x + 9, shoulder - 20], [x + 9, shoulder - 5]], [[x + 9, shoulder - 5], [x, shoulder + 1], [x - 9, shoulder - 5]]), 3);
    for (const s of [-1, 1]) dot(pen, INK, x + s * 3.8, shoulder - 8, 1.7);
  },
  (pen, _, { hip, waist }, behind) => {
    // A baguette, held like a sword
    if (behind) return;
    const x = waist + 6;
    line(pen, INK, 13, [x, hip + 1], [x + 12, hip - 42]);
    line(pen, "#dba75c", 8.4, [x, hip + 1], [x + 12, hip - 42]);
    for (const t of [0.35, 0.55, 0.75]) line(pen, "#f7dfae", 2.6, [x + t * 12 - 3, hip + 1 - t * 43], [x + t * 12 + 3, hip - 3 - t * 43]);
  },
  (pen, color, { shoulder, hip, waist }, behind) => {
    // Turtle shell
    if (behind) shape(pen, color, () => pen.ellipse(0, (shoulder + hip) / 2 + 2, waist + 16, 31, 0, 0, Math.PI * 2), EDGE);
    else for (const s of [-1, 1]) line(pen, darker(color, 0.3), 5, [s * 13, shoulder + 2], [s * 15, shoulder + 20]);
  },
];

export function drawGuitar(pen: Pen, color: string, x: number, y: number) {
  line(pen, INK, 9, [x + 8, y - 5], [x + 40, y - 24]);
  line(pen, "#8a5a34", 4.6, [x + 8, y - 5], [x + 40, y - 24]);
  shape(pen, "#8a5a34", () => pen.roundRect(x + 37, y - 31, 10, 10, 2), 2.8);
  for (const fill of [null, color]) {
    for (const [cx, cy, r] of [[-10, 5, 13], [6, -4, 10]]) shape(pen, fill, () => pen.arc(x + cx, y + cy, r, 0, Math.PI * 2), fill ? 0 : 7);
  }
  dot(pen, INK, x + 1, y - 1, 4);
  line(pen, LIGHT, 1.6, [x - 14, y + 7], [x + 38, y - 24]);
}
