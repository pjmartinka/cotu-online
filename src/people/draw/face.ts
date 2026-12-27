// Faces, drawn around (0, 0): the top of the head is at -52 and the chin near 50.
import { EYE_COLORS, FRAME_COLORS, HAIR_COLORS, LIP_COLORS, type Look, SKINS, slide } from "../look";
import { INK, type Pen, type Spot, both, brightness, darker, dot, heart, inside, line, mix, outline, shape, star, through } from "./pen";

/** "calm" is the face they were given. Go easy on "happy": a town where everyone grins has no charm. */
export type Mood = "calm" | "blink" | "alarmed" | "dizzy" | "happy" | "yell" | "glum" | "wonder" | "focus";

// Half-widths at the temples, cheeks, jaw and chin, then how low the chin is.
const FACES = [
  [35, 40, 33, 14, 44], // Egg
  [38, 43, 36, 18, 41], // Ball
  [41, 41, 40, 30, 43], // Block
  [30, 32, 29, 15, 53], // Pill
  [43, 41, 24, 8, 45], // Turnip
  [26, 42, 27, 9, 44], // Lemon
  [26, 36, 42, 26, 43], // Pear
  [33, 34, 34, 27, 51], // Brick
  [32, 40, 43, 32, 43], // Lunchbox
  [27, 30, 26, 12, 49], // Bean
  [42, 48, 41, 21, 38], // Potato
  [37, 40, 38, 25, 47], // Bread
  [27, 36, 46, 31, 43], // Gumdrop
  [38, 30, 38, 21, 48], // Peanut
];

export type Skull = { temple: number; cheek: number; jaw: number; chinY: number; edge: Spot[] };

export function skullOf(look: Look): Skull {
  const wide = 1 + slide(look, "faceWidth") * 0.16;
  const [temple, cheek, jaw, chin, chinY] = FACES[look.face];
  const t = temple * wide;
  const c = cheek * wide;
  const j = jaw * wide + slide(look, "jaw") * 6;
  const n = Math.max(5, chin * wide + slide(look, "jaw") * 4);
  const low = chinY + slide(look, "chin") * 6;
  return {
    temple: t, cheek: c, jaw: j, chinY: low,
    edge: both([[0, -52], [t * 0.66, -46], [t, -27], [c, 0], [(c + j) / 2 + 1.5, 19], [j - 1, low - 15], [n, low - 3], [0, low]]),
  };
}

/** Draws the ears, the skin, and everything painted on it. All flat color, like cut-out painted wood. */
export function drawSkin(pen: Pen, look: Look, skull: Skull) {
  const skin = SKINS[look.skin];
  const shade = blush(skin);
  const size = 1 + slide(look, "ears") * 0.55;
  for (const side of [-1, 1]) {
    shape(pen, skin, () => pen.ellipse(side * (skull.cheek + 1), 3, 8 * size, 9.5 * size, 0, 0, Math.PI * 2), EDGE);
    line(pen, INK, 2.6, [side * (skull.cheek + 2 + 3 * size), 0], [side * (skull.cheek + 2), 3], [side * (skull.cheek + 2 + 2.6 * size), 6]);
  }
  const head = () => through(pen, skull.edge, "move", true);
  shape(pen, skin, head, 0);
  inside(pen, head, () => {
    const pink = brightness(skin) < 0.35 ? mix(skin, "#e0564f", 0.42) : mix(skin, "#ff6f61", 0.5);
    const cheek = skull.cheek * 0.7;
    for (const side of [-1, 1]) {
      if (look.cheeks === 1 || look.cheeks === 2) dot(pen, pink, side * cheek, 16, look.cheeks * 5, look.cheeks * 3.8);
      else if (look.cheeks === 3) for (const x of [-4, 1, 6]) line(pen, pink, 3, [side * cheek + x, 12], [side * cheek + x - 3, 20]);
      else if (look.cheeks === 4) {
        pen.beginPath();
        pen.arc(side * cheek, 16, 6, 0, Math.PI * 2.6);
        pen.arc(side * cheek, 16, 2.5, 0, Math.PI * 2);
        pen.strokeStyle = pink;
        pen.lineWidth = 2.6;
        pen.stroke();
      }
    }
    freckles(pen, look.freckles, shade, skull);
    ageLines(pen, look.age, darker(skin, 0.5), skull);
  });
  mark(pen, look.mark, skin, skull);
}

/** The outline around the head and hair, bolder than anything inside it. */
const EDGE = 4.8;
const blush = (skin: string) => mix(darker(skin, 0.22), "#c8503c", 0.3);

function freckles(pen: Pen, amount: number, color: string, { cheek }: Skull) {
  const spots = [[], [[20, 13], [26, 18], [18, 20]], [[16, 11], [23, 10], [29, 15], [20, 17], [26, 21]], [[14, 9], [21, 8], [28, 12], [17, 15], [24, 16], [31, 19], [20, 22], [27, 24]]][amount];
  for (const [x, y] of spots) for (const side of [-1, 1]) dot(pen, color, side * x * (cheek / 40), y, 1.9);
}

function ageLines(pen: Pen, age: number, color: string, { cheek }: Skull) {
  for (const side of [-1, 1]) {
    if (age === 1 || age > 2) line(pen, color, 2.2, [side * 9, 14], [side * 16, 16.5], [side * 22, 13]); // Under the eyes
    if (age > 1) line(pen, color, 2.4, [side * 13, 18], [side * 18, 24], [side * 18.5, 31]); // Beside the mouth
    if (age > 3) for (const y of [-4, 3]) line(pen, color, 2, [side * (cheek - 9), y * 0.6], [side * (cheek - 3), y * 1.3]);
  }
  if (age > 2) for (const y of age > 3 ? [-39, -33] : [-35]) line(pen, color, 2.2, [-14, y], [-5, y - 1.8], [5, y], [14, y - 1.6]);
}

function mark(pen: Pen, kind: number, skin: string, { cheek, chinY }: Skull) {
  const mole = darker(skin, 0.75);
  if (kind === 1) dot(pen, mole, 17, 21, 2.6);
  else if (kind === 2) dot(pen, mole, -24, 13, 2.6);
  else if (kind === 3) dot(pen, mole, 11, chinY - 7, 2.6);
  else if (kind === 4) for (const [x, y] of [[-23, 16], [26, 9], [-13, 32]]) dot(pen, mole, x, y, 2.2);
  else if (kind === 5) {
    line(pen, mole, 2.4, [cheek - 18, 11], [cheek - 8, 25]); // A scar with stitches
    for (const t of [0.25, 0.55, 0.85]) line(pen, mole, 2, [cheek - 21 + t * 10, 14 + t * 14], [cheek - 15 + t * 10, 9 + t * 14]);
  } else if (kind === 6) {
    pen.save();
    pen.translate(20, -32);
    pen.rotate(0.5);
    shape(pen, "#f0cf9c", () => pen.roundRect(-9, -3.5, 18, 7, 3.5), 2.2); // A bandage
    shape(pen, "#fbfaf5", () => pen.rect(-2.6, -3.5, 5.2, 7), 1.4);
    pen.restore();
  } else if (kind === 7) dot(pen, mix(skin, "#b8433a", 0.45), -cheek * 0.62, -10, 12, 14, 0.4);
}

// Round white eyes with simple pupils, or no whites at all. `lid` is how much is
// covered from above, `low` from below, and `lean` tips the lids: up is cross.
type Eye = {
  white?: [number, number];
  pupil?: number;
  /** Where the pupils look: out from the nose, and down. */
  at?: [number, number];
  lid?: number;
  low?: number;
  lean?: number;
  lashes?: number;
  bag?: boolean;
  /** How much smaller the right one is. */
  odd?: number;
  plain?: "dot" | "big" | "smile" | "tiny" | "flat" | "wink" | "spiral" | "star" | "heart" | "button";
};
const EYES: Eye[] = [
  { plain: "dot" },
  { white: [12, 13], pupil: 5 },
  { plain: "big" },
  { plain: "smile" },
  { white: [12, 12], pupil: 5, lid: 0.5 },
  { white: [11.5, 13], pupil: 5.5, lashes: 3 },
  { plain: "tiny" },
  { white: [11, 5.5], pupil: 4 },
  { white: [9, 9.5], pupil: 4.4 }, // Small and round
  { white: [12, 12], pupil: 4.6, lid: 0.36 }, // Relaxed
  { white: [11.5, 7.5], pupil: 5 }, // Almond
  { white: [12.5, 13.5], pupil: 4.4, odd: 0.62 }, // One big, one small
  { white: [14, 15.5], pupil: 3 }, // Startled
  { white: [12, 12.5], pupil: 5, lid: 0.34, lean: 0.38 }, // Worried
  { white: [12, 12], pupil: 5, lid: 0.36, lean: -0.42 }, // Cross
  { white: [13, 14], pupil: 6.4, lashes: 4, lid: 0.12 },
  { plain: "dot", lashes: 2 },
  { white: [12, 11], pupil: 4, lid: 0.42, bag: true }, // Tired
  { white: [12, 11], pupil: 5, low: 0.42 }, // Beaming
  { white: [9.5, 15], pupil: 5 }, // Tall
  { white: [13, 13.5], pupil: 4.4, at: [-5.5, 1] }, // Crossed
  { white: [12.5, 13], pupil: 4.6, at: [5.5, -3] }, // Wandering
  { plain: "wink" },
  { plain: "button" },
  { plain: "spiral" },
  { plain: "star" },
  { plain: "heart" },
  { plain: "flat" },
];

export const eyeSpot = (look: Look) => ({ x: 15.5 + slide(look, "eyeGap") * 5, y: -5 - slide(look, "eyeHeight") * 7 });

export function drawEyes(pen: Pen, look: Look, mood: Mood) {
  const eye = EYES[look.eyes];
  const size = 1 + slide(look, "eyeSize") * 0.35;
  const { x, y } = eyeSpot(look);
  for (const side of [-1, 1]) {
    pen.save();
    pen.translate(side * x, y);
    const own = size * (side > 0 ? (eye.odd ?? 1) : 1);
    pen.scale(side * own, own);
    pen.rotate(slide(look, "eyeTilt") * -0.35);
    if (mood === "dizzy") for (const way of [-1, 1]) line(pen, INK, 4.4, [-7, -7 * way], [7, 7 * way]);
    else if (mood === "alarmed") {
      shape(pen, "#fffdf6", () => pen.ellipse(0, 0, 13, 15, 0, 0, Math.PI * 2), 3.6);
      dot(pen, INK, 0, 0, 3.2);
    } else if (mood === "wonder") {
      // Looking up at nothing in particular.
      shape(pen, "#fffdf6", () => pen.ellipse(0, 0, 10, 12, 0, 0, Math.PI * 2), 3.6);
      dot(pen, INK, side * 3, -6, 4);
    } else if (mood === "yell") line(pen, INK, 4.4, [8, -6], [-7, 0], [8, 5]);
    else if (mood === "blink" && eye.plain !== "smile") line(pen, INK, 4, [-9, 0], [0, 3], [9, 0]);
    else if (mood === "happy") line(pen, INK, 4.4, [-9, 4], [0, -5], [9, 4]);
    else drawEye(pen, eye, look, side);
    pen.restore();
  }
}

// Drawn for the right side of the page, so +x points away from the nose.
function drawEye(pen: Pen, eye: Eye, look: Look, side: number) {
  const { white, pupil = 5, at = [0, 0.5], lid = 0, low = 0, lean = 0, lashes = 0, bag, plain } = eye;
  const skin = SKINS[look.skin];
  const color = EYE_COLORS[look.eyeColor];
  const powder = [null, null, "#9b7fd1", "#43a99f", "#e8834a", "#e58aa8"][look.makeup];
  const [rx, ry] = white ?? [7, 9];
  if (powder) shape(pen, powder, () => pen.ellipse(0, -4, rx + 3, ry + 2, 0, Math.PI, Math.PI * 2), 0);
  for (let i = 0; i < Math.max(lashes, look.makeup ? 2 : 0); i++) {
    const angle = -0.25 - i * 0.36;
    line(pen, INK, 3, [Math.cos(angle) * rx, Math.sin(angle) * ry], [Math.cos(angle) * (rx + 7), Math.sin(angle) * (ry + 6)]);
  }
  if (plain) return PLAIN[plain](pen, color, side);
  if (bag) line(pen, darker(skin, 0.5), 2.4, [-rx * 0.7, ry + 3], [0, ry + 6], [rx * 0.7, ry + 3]);
  const edge = () => pen.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  shape(pen, "#fffdf6", edge, 0);
  inside(pen, edge, () => {
    // Pale pupils need a dark middle to look at anything.
    const pale = brightness(color) > 0.25;
    dot(pen, pale ? darker(color, 0.1) : INK, at[0] * (at[0] < 0 || side > 0 ? 1 : -1), at[1], pupil + (pale ? 1.2 : 0));
    if (pale) dot(pen, INK, at[0] * (at[0] < 0 || side > 0 ? 1 : -1), at[1], pupil * 0.55);
    pen.save();
    pen.rotate(lean);
    const cover = powder ?? darker(skin, 0.14);
    if (lid) shape(pen, cover, () => pen.rect(-24, -30, 48, 30 - ry + lid * ry * 2), 3.2);
    if (low) shape(pen, darker(skin, 0.06), () => pen.ellipse(0, ry + 7, 18, 7 + low * ry * 1.5, 0, 0, Math.PI * 2), 3.2);
    pen.restore();
  });
  shape(pen, null, edge, look.makeup ? 4.4 : 3.6);
}

const PLAIN: Record<NonNullable<Eye["plain"]>, (pen: Pen, color: string, side: number) => void> = {
  dot: (pen) => dot(pen, INK, 0, 0, 4.6, 6.6),
  tiny: (pen) => dot(pen, INK, 0, 0, 3.2),
  big: (pen) => {
    dot(pen, INK, 0, 0, 8, 10);
    dot(pen, "#fffdf6", 2, -4, 2.8, 3.2);
  },
  smile: (pen) => line(pen, INK, 4.2, [-8, 3], [0, -4], [8, 3]),
  flat: (pen) => line(pen, INK, 4.4, [-8, 0], [8, 0]),
  wink: (pen, _, side) => (side > 0 ? line(pen, INK, 4.2, [-8, -4], [5, 0], [-8, 4]) : dot(pen, INK, 0, 0, 5, 7)),
  spiral: (pen) => line(pen, INK, 2.8, ...Array.from({ length: 22 }, (_, i): Spot => [Math.cos(i * 0.75) * i * 0.52, Math.sin(i * 0.75) * i * 0.52])),
  star: (pen) => shape(pen, "#f3cf4a", () => star(pen, 0, 0, 13), 3.4),
  heart: (pen) => shape(pen, "#e84a5f", () => heart(pen, 0, 0, 12), 3.4),
  button: (pen, color) => {
    shape(pen, color, () => pen.arc(0, 0, 9, 0, Math.PI * 2), 3.4);
    for (const [x, y] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) dot(pen, INK, x, y, 1.6);
  },
};

// Heights of the inner end, the arch and the outer end, then how thick.
const BROWS = [
  [0, -4, 0, 4.6], [0, -4, 0, 8.5], [5, -2, -4, 5.4], [-5, -4, 4, 5], [0, 0, 0, 0], // Soft, thick, cross, worried, none
  [1, -1, 0, 5], [2, -7, 1, 4.4], [1, -2, 0, 11], [0, -6, 3, 3.4], [2, -3, -4, 6.4], [0, -2, 2, 2.6], [1, -9, 4, 6],
];

export function drawBrows(pen: Pen, look: Look, mood: Mood) {
  const [inner, arch, outer] = mood === "yell" ? BROWS[2] : mood === "glum" ? BROWS[3] : BROWS[look.brows];
  const thick = BROWS[look.brows][3];
  if (!thick) return;
  const { x, y } = eyeSpot(look);
  const hair = HAIR_COLORS[look.browColor ? look.browColor - 1 : look.hairColor];
  // Pale brows still have to show up against the skin.
  const color = brightness(hair) > 0.5 && !look.browColor ? mix(hair, darker(SKINS[look.skin], 0.6), 0.45) : mix(hair, INK, 0.12);
  const heavy = Math.max(2, thick * (1 + slide(look, "browThickness") * 0.6));
  const lift = y - 20 - slide(look, "browHeight") * 6 - (mood === "alarmed" || mood === "wonder" ? 7 : 0);
  for (const side of [-1, 1]) {
    pen.save();
    pen.translate(side * x, lift);
    pen.scale(side, 1);
    line(pen, color, heavy, [-9, inner], [1, arch], [10, outer]);
    pen.restore();
  }
}

type DrawNose = (pen: Pen, fill: string, skin: string) => void;
const NOSES: DrawNose[] = [
  (pen) => line(pen, INK, 3.4, [-4, -1], [0, 2.5], [4, -1]),
  (pen) => line(pen, INK, 3.4, [1, -12], [8, 1], [-1, 3]),
  (pen, fill) => shape(pen, fill, () => pen.arc(0, -1, 7, 0, Math.PI * 2), 3.4),
  (pen) => [-1, 1].forEach((side) => dot(pen, INK, side * 3.6, 0, 1.9, 2.3)),
  (pen, fill) => shape(pen, fill, () => pen.ellipse(0, -5, 5, 9, 0, 0, Math.PI * 2), 3.4),
  (pen, fill) => {
    shape(pen, fill, () => outline(pen, [[-4, -12], [-7, -1], [0, 5], [7, -1], [4, -12]]), 0); // Long
    line(pen, INK, 3.4, [-4, -12], [-7, -1], [0, 5], [7, -1], [4, -12]);
  },
  (pen, fill) => shape(pen, fill, () => pen.ellipse(0, -1, 12, 7, 0, 0, Math.PI * 2), 3.4), // Potato
  (pen, fill) => shape(pen, fill, () => pen.arc(0, 0, 4.4, 0, Math.PI * 2), 3), // Button
  (pen, fill) => {
    shape(pen, fill, () => outline(pen, [[-3.5, -14], [-9, 0], [0, 12], [9, 0], [3.5, -14]]), 0); // Very long
    line(pen, INK, 3.4, [-3.5, -14], [-9, 0], [0, 12], [9, 0], [3.5, -14]);
  },
  (pen, fill) => {
    for (const side of [-1, 1]) shape(pen, fill, () => pen.arc(side * 8, 0, 4.6, 0, Math.PI * 2), 3.2); // Broad
    shape(pen, fill, () => pen.arc(0, -1, 7.5, 0, Math.PI * 2), 3.2);
    dot(pen, fill, 0, -2, 7);
  },
  (pen, fill) => shape(pen, fill, () => outline(pen, [[-1, -14], [9, -9], [10, 0]], [[10, 0], [3, 3], [-3, 1]]), 3.2), // Hooked
  (pen, fill) => {
    shape(pen, fill, () => outline(pen, [[-8, 3], [0, -8], [8, 3]], [[8, 3], [0, 5], [-8, 3]]), 3.2); // Turned up
    for (const side of [-1, 1]) dot(pen, INK, side * 2.8, 1, 1.5);
  },
  (pen, fill) => {
    shape(pen, fill, () => pen.arc(0, 0, 10.5, 0, Math.PI * 2), 3.6); // Honker
    dot(pen, "rgb(255 255 255 / 0.65)", 3.4, -4, 2.6);
  },
  (pen) => line(pen, INK, 3.2, [0, -9], [0, 1]), // A line
  (pen, fill) => shape(pen, fill, () => outline(pen, [[0, -11], [8, 3]], [[8, 3], [-8, 3]]), 3.4), // Triangle
  (pen) => line(pen, INK, 3.4, [-8, -2], [-3, 2], [3, 2], [8, -2]), // Flat
  (pen) => {
    shape(pen, "#e23b3b", () => pen.arc(0, 0, 9.5, 0, Math.PI * 2), 3.6); // Clown
    dot(pen, "rgb(255 255 255 / 0.75)", 3, -3.6, 2.4);
  },
  () => undefined, // None
  (pen) => {
    shape(pen, INK, () => outline(pen, [[-6, -3], [0, -4], [6, -3]], [[6, -3], [0, 4], [-6, -3]]), 2); // Animal
    line(pen, INK, 2.8, [0, 3], [0, 8]);
  },
  (pen, _, skin) => shape(pen, mix(skin, "#ee8434", 0.85), () => outline(pen, [[-5, -5], [22, 1]], [[22, 1], [-5, 5]], [[-5, 5], [-7, 0], [-5, -5]]), 3.2), // Carrot
];

export function drawNose(pen: Pen, look: Look) {
  const skin = SKINS[look.skin];
  const size = 1 + slide(look, "noseSize") * 0.45;
  pen.save();
  pen.translate(0, 11 - slide(look, "noseHeight") * 6);
  pen.scale(size * (1 + slide(look, "noseWidth") * 0.4), size);
  NOSES[look.nose](pen, brightness(skin) < 0.35 ? mix(skin, "#e0564f", 0.28) : mix(skin, "#f0705c", 0.3), skin);
  pen.restore();
}

export function drawMouth(pen: Pen, look: Look, mood: Mood) {
  const lip = LIP_COLORS[look.lipColor];
  pen.save();
  pen.translate(0, 26 - slide(look, "mouthHeight") * 5);
  pen.scale(1 + slide(look, "mouthWidth") * 0.4, 1);
  if (mood === "alarmed") shape(pen, MOUTH, () => pen.ellipse(0, 2, 8, 10, 0, 0, Math.PI * 2), 3.4);
  else if (mood === "dizzy") line(pen, INK, 3.6, [-13, 2], [-6, -3], [0, 3], [6, -3], [13, 2]);
  else if (mood === "happy") openMouth(pen, 15, 14, true);
  else if (mood === "yell") {
    // Mostly mouth.
    const edge = () => outline(pen, [[-9, -9], [0, -11], [9, -9]], [[9, -9], [21, 12], [0, 17], [-21, 12], [-9, -9]]);
    shape(pen, MOUTH, edge, 0);
    inside(pen, edge, () => dot(pen, "#e8707c", 0, 16, 11, 9));
    shape(pen, null, edge, 3.6);
  } else if (mood === "glum") line(pen, INK, 3.6, [-10, 6], [0, -1], [10, 6]);
  else if (mood === "wonder") line(pen, INK, 3.6, [-3, 1], [4, 0], [9, 2]);
  else if (mood === "focus") line(pen, INK, 3.6, [-8, 1], [8, 1]);
  else MOUTHS[look.mouth](pen, lip || mix(SKINS[look.skin], "#c23b46", 0.5), 1 + slide(look, "lips") * 0.6, Boolean(lip));
  pen.restore();
}

const MOUTH = "#6d2230";
const TEETH = "#fffdf6";

/** A curve, with a fat colored lip behind it if they're wearing lipstick. */
function smile(pen: Pen, color: string, painted: boolean, full: number, ...spots: Spot[]) {
  if (painted) {
    line(pen, INK, 9 * full + 4, ...spots);
    line(pen, color, 9 * full, ...spots);
  }
  line(pen, INK, 3.6, ...spots);
}

// Two fat lips.
function lips(pen: Pen, color: string, full: number, half: number, bend: number) {
  shape(pen, color, () =>
    outline(pen, [[-half, -bend], [-half * 0.4, -6 * full], [0, -4 * full], [half * 0.4, -6 * full], [half, -bend]], [[half, -bend], [half * 0.5, 7 * full], [-half * 0.5, 7 * full], [-half, -bend]]), 3);
  line(pen, INK, 2.8, [-half + 1, -bend], [0, bend * 0.6], [half - 1, -bend]);
}

function openMouth(pen: Pen, half: number, deep: number, tongue: boolean, teeth?: (pen: Pen) => void) {
  const edge = () => outline(pen, [[-half, -5], [0, -3], [half, -5]], [[half, -5], [half * 0.7, deep * 0.72], [0, deep], [-half * 0.7, deep * 0.72], [-half, -5]]);
  shape(pen, MOUTH, edge, 0);
  inside(pen, edge, () => {
    if (tongue) dot(pen, "#e8707c", 0, deep + 1, half * 0.6, 7);
    if (teeth) teeth(pen);
    else shape(pen, TEETH, () => pen.rect(-half, -8, half * 2, 8.5), 0);
  });
  shape(pen, null, edge, 3.6);
}

const tooth = (pen: Pen, x: number, y: number, w: number, h: number, color = TEETH) => shape(pen, color, () => pen.roundRect(x, y, w, h, [0, 0, 2, 2]), 2.6);

type DrawMouth = (pen: Pen, lip: string, full: number, painted: boolean) => void;
const MOUTHS: DrawMouth[] = [
  (pen, lip, full, painted) => smile(pen, lip, painted, full, [-10, -2], [0, 4], [10, -2]),
  (pen) => openMouth(pen, 14, 13, true),
  (pen, lip, full, painted) => smile(pen, lip, painted, full, [-10, 0], [10, 0]),
  (pen, lip, full, painted) => smile(pen, lip, painted, full, [-10, 5], [0, -2], [10, 5]),
  (pen, lip, full, painted) => shape(pen, MOUTH, () => pen.ellipse(0, 1, 6, 7, 0, 0, Math.PI * 2), painted ? 7 * full : 3.6, painted ? lip : INK),
  (pen, lip, full, painted) => smile(pen, lip, painted, full, [-9, 2], [4, 3], [14, -5]),
  (pen) => {
    shape(pen, "#e8707c", () => outline(pen, [[-1, 2], [0, 14], [5, 17], [10, 14], [10, 1]]), 3); // Tongue out
    line(pen, INK, 3.6, [-13, -2], [0, 4], [13, -2]);
  },
  (pen, lip, full) => lips(pen, lip, full, 14, 3),
  (pen, lip, full, painted) => smile(pen, lip, painted, full, [-6, 0], [0, 2.5], [6, 0]), // Little
  (pen, lip, full, painted) => smile(pen, lip, painted, full, [-13, 1], [-7, -3], [0, 2], [7, -3], [13, 1]), // Wobbly
  (pen, lip, full, painted) => {
    smile(pen, lip, painted, full, [-17, -5], [-9, 3], [0, 5.5], [9, 3], [17, -5]); // Wide
    for (const side of [-1, 1]) line(pen, INK, 3, [side * 14, -7], [side * 20, -3]);
  },
  (pen, lip, full, painted) => {
    smile(pen, lip, painted, full, [-24, -9], [-14, 4], [0, 8], [14, 4], [24, -9]); // Ear to ear
    for (const side of [-1, 1]) line(pen, INK, 3, [side * 20, -11], [side * 27, -6]);
  },
  (pen) => {
    const edge = () => outline(pen, [[-16, -5], [0, -3], [16, -5]], [[16, -5], [11, 7], [0, 10], [-11, 7], [-16, -5]]); // Grin
    shape(pen, TEETH, edge, 3.6);
    inside(pen, edge, () => {
      for (const x of [-9.5, -3.2, 3.2, 9.5]) line(pen, INK, 1.8, [x, -6], [x, 12]);
    });
  },
  (pen, lip, full, painted) => {
    smile(pen, lip, painted, full, [-8, 1], [5, 3], [15, -4]); // One tooth
    tooth(pen, 4, 2.4, 6, 6);
  },
  (pen, lip, full) => lips(pen, lip, full * 1.35, 12, 1),
  (pen) => openMouth(pen, 20, 20, true), // Roaring
  (pen, lip, full) => lips(pen, lip, full, 8, -1), // Kiss
  (pen, lip, full, painted) => smile(pen, lip, painted, full, [-16, 8], [-8, 0], [0, -2], [8, 0], [16, 8]), // Big frown
  (pen, lip, full, painted) => {
    smile(pen, lip, painted, full, [-14, -3], [0, 3], [14, -3]); // Buck teeth
    tooth(pen, -7, 2.4, 7, 9);
    tooth(pen, 0, 2.4, 7, 9);
  },
  (pen) => openMouth(pen, 15, 14, true, () => [-13, 3.4].forEach((x) => tooth(pen, x, -6, 9.4, 9))), // Gap
  (pen) => {
    shape(pen, TEETH, () => pen.roundRect(-15, -5, 30, 13, 5), 3.6); // Gritted
    line(pen, INK, 2, [-14, 1.5], [14, 1.5]);
    for (const x of [-8, 0, 8]) line(pen, INK, 2, [x, -4], [x, 7]);
  },
  (pen) => {
    line(pen, INK, 3.6, [-13, -2], [0, 3], [13, -2]); // Fangs
    for (const side of [-1, 1]) shape(pen, TEETH, () => outline(pen, [[side * 5, 2], [side * 10.5, 0]], [[side * 8, 10]]), 2.6);
  },
  (pen) => line(pen, INK, 3.6, [-12, -1], [-6, 4], [0, -2], [6, 4], [12, -1]), // Cat
  (pen) => {
    shape(pen, "#f0a93a", () => outline(pen, [[-11, -1], [0, -7], [11, -1]], [[11, -1], [0, 9], [-11, -1]]), 3.4); // Beak
    line(pen, INK, 2.8, [-10, -1], [0, 2], [10, -1]);
  },
  (pen) => {
    line(pen, INK, 3.6, [-12, 0], [0, 3], [9, -1]); // Chewing on some grass
    line(pen, "#8a7a2f", 2.8, [7, 0], [20, -5], [30, -4]);
    dot(pen, "#c79a3c", 31, -5, 4, 2.4, -0.2);
  },
];

/** Facial hair that sits on the skin. Long beards also hang below the chin. */
export function drawBeard(pen: Pen, look: Look, skull: Skull) {
  const { beard } = look;
  if (!beard) return;
  const color = HAIR_COLORS[look.beardColor ? look.beardColor - 1 : look.hairColor];
  const dark = darker(color, 0.3);
  const { cheek, jaw, chinY } = skull;
  const mouth = 27 - slide(look, "mouthHeight") * 5;
  const head = () => through(pen, skull.edge, "move", true);
  const mustache = (half: number, thick: number, droop: number) =>
    shape(pen, color, () =>
      outline(pen,
        [[0, mouth - 11], [half * 0.5, mouth - 11.5], [half, mouth - 5 + droop]],
        [[half, mouth - 4 + droop], [half * 0.45, mouth - 11 + thick], [0, mouth - 11.5 + thick], [-half * 0.45, mouth - 11 + thick], [-half, mouth - 4 + droop]],
        [[-half, mouth - 5 + droop], [-half * 0.5, mouth - 11.5], [0, mouth - 11]]), 0);
  // Everything below a line from the ears, except around the mouth.
  const full = (cheeks: number, alpha = 1, gap = 1) => {
    pen.globalAlpha = alpha;
    shape(pen, color, () => {
      outline(pen,
        [[-cheek - 8, -12], [-cheek + 5, cheeks - 8], [-cheek * 0.6, cheeks + 3], [-13, mouth - 9], [0, mouth - 11], [13, mouth - 9], [cheek * 0.6, cheeks + 3], [cheek - 5, cheeks - 8], [cheek + 8, -12]],
        [[cheek + 8, 80], [-cheek - 8, 80]]);
      if (gap) pen.ellipse(0, mouth + 0.6, 13.5 * gap, 6.2 * gap, 0, 0, Math.PI * 2, true);
    }, 0);
    pen.globalAlpha = 1;
  };
  const chinPatch = (half: number, top: number) => shape(pen, color, () => outline(pen, [[-half, top], [-half * 0.4, top + 1.5], [half * 0.4, top + 1.5], [half, top]], [[half, top], [half * 0.9, 70], [-half * 0.9, 70], [-half, top]]), 0);
  const hang = (half: number, low: number) => {
    shape(pen, color, () =>
      outline(pen, [[-jaw - 2, chinY - 22], [-half, chinY], [-half * 0.55, low - 6], [0, low], [half * 0.55, low - 6], [half, chinY], [jaw + 2, chinY - 22]], [[jaw - 4, chinY - 26], [0, mouth + 9], [-jaw + 4, chinY - 26]]), 4.6);
    for (const x of [-0.4, 0, 0.4]) line(pen, dark, 1.8, [half * x, chinY - 4], [half * x * 0.8, low - 9]);
  };
  const onSkin = (draw: () => void) => inside(pen, head, draw);

  if (beard === 1) mustache(16, 5.5, 1);
  else if (beard === 2) onSkin(() => full(12));
  else if (beard === 3) onSkin(() => chinPatch(9, mouth + 11));
  else if (beard === 4) onSkin(() => full(10, 0.34, 0));
  else if (beard === 5) onSkin(() => full(12, 0.18, 0));
  else if (beard === 6) onSkin(() => full(20)); // Short, neat
  else if (beard === 7) {
    onSkin(() => full(12));
    hang(jaw * 0.95, chinY + 14);
  } else if (beard === 8) {
    mustache(17, 6, -1); // Handlebar
    for (const side of [-1, 1]) line(pen, color, 3.4, [side * 15, mouth - 5], [side * 21, mouth - 5], [side * 23, mouth - 11]);
  } else if (beard === 9) {
    mustache(14, 5, 1); // Mustache and a goatee
    onSkin(() => chinPatch(8, mouth + 9));
  } else if (beard === 10) {
    onSkin(() => { // Around the mouth
      shape(pen, color, () => {
        pen.ellipse(0, mouth + 4, 18, 17, 0, 0, Math.PI * 2);
        pen.ellipse(0, mouth + 0.6, 12.5, 6, 0, 0, Math.PI * 2, true);
      }, 0);
    });
  } else if (beard === 11) shape(pen, color, () => outline(pen, [[-3.4, mouth + 8], [0, mouth + 9], [3.4, mouth + 8]], [[3.4, mouth + 8], [0, mouth + 15], [-3.4, mouth + 8]]), 0);
  else if (beard === 12) {
    onSkin(() => { // Sideburns
      for (const side of [-1, 1]) shape(pen, color, () => outline(pen, [[side * (cheek + 9), -14], [side * (cheek - 7), -10], [side * (cheek - 11), 14], [side * (jaw - 16), chinY - 20]], [[side * (jaw - 12), chinY - 12], [side * (cheek + 9), chinY - 16]]), 0);
    });
  } else if (beard === 13) {
    onSkin(() => line(pen, color, 13, ...skull.edge.filter(([, y]) => y >= 0))); // Along the jaw
  } else if (beard === 14) mustache(18, 9, 2.5); // Big mustache
  else if (beard === 15) mustache(12, 2.6, 0); // Pencil
  else if (beard === 16) {
    onSkin(() => full(12));
    hang(jaw * 0.9, chinY + 42); // Wizard
  } else if (beard === 17) {
    mustache(16, 6, 3); // Horseshoe
    for (const side of [-1, 1]) line(pen, color, 5, [side * 15, mouth - 3], [side * 16, mouth + 6], [side * 14.5, mouth + 15]);
  }
}

export function drawEarrings(pen: Pen, look: Look, { cheek }: Skull) {
  if (!look.earring) return;
  const color = FRAME_COLORS[look.earringColor];
  const y = 14 + slide(look, "ears") * 3;
  for (const side of look.earring === 6 ? [1] : [-1, 1]) {
    const x = side * (cheek + 3);
    if (look.earring === 1 || look.earring === 6) shape(pen, color, () => pen.arc(x, y - 1, 2.8, 0, Math.PI * 2), 1.6);
    else if (look.earring === 2) shape(pen, null, () => pen.arc(x, y + 5, 5, 0, Math.PI * 2), 2.6, color);
    else if (look.earring === 3) shape(pen, null, () => pen.arc(x, y + 10, 10, 0, Math.PI * 2), 2.8, color);
    else if (look.earring === 4) {
      line(pen, color, 1.8, [x, y], [x, y + 10]);
      shape(pen, color, () => pen.ellipse(x, y + 13, 3.4, 5, 0, 0, Math.PI * 2), 1.6);
    } else {
      // A stretched lobe.
      shape(pen, color, () => pen.arc(x, y - 1, 5, 0, Math.PI * 2), 2);
      dot(pen, INK, x, y - 1, 2.4);
    }
  }
}

type Glasses = { w: number; h: number; round: number; dark?: boolean; rim?: number; cat?: boolean; star?: boolean; low?: boolean; aviator?: boolean };
const GLASSES: (Glasses | null)[] = [
  null,
  { w: 12, h: 12, round: 12, rim: 3 },
  { w: 13, h: 9.5, round: 4, rim: 3 },
  { w: 14, h: 10, round: 6, dark: true, rim: 3.4 },
  { w: 15, h: 15, round: 0, star: true, rim: 3 },
  { w: 12, h: 12, round: 12, rim: 1.8 }, // Wire
  { w: 14, h: 10.5, round: 4, rim: 5 }, // Thick
  { w: 13.5, h: 10, round: 6, rim: 3.6, cat: true },
  { w: 14, h: 13, round: 7, rim: 2, aviator: true, dark: true },
  { w: 13, h: 8.5, round: 5, rim: 0.7 }, // Rimless
  { w: 13.5, h: 9.5, round: 5, rim: 3.4, low: true }, // Half rim
  { w: 15.5, h: 15.5, round: 15.5, rim: 2.8 }, // Big and round
  { w: 11.5, h: 7.5, round: 7.5, rim: 2.2 }, // Small ovals
  { w: 14, h: 11, round: 5, rim: 4.6, dark: true }, // Thick, dark
];

export function drawGlasses(pen: Pen, look: Look, { cheek }: Skull) {
  const kind = GLASSES[look.glasses];
  if (!kind) return;
  const color = FRAME_COLORS[look.frameColor];
  const { x, y } = eyeSpot(look);
  const size = 1.22 + slide(look, "glassesSize") * 0.24;
  const [w, h, rim] = [kind.w * size, kind.h * size, (kind.rim ?? 3) * 1.25];
  const edge = (draw: (width: number, ink: string) => void) => {
    // Light frames get a thin dark edge, or they'd vanish on light skin.
    if (brightness(color) > 0.45 && rim > 1) draw(rim + 1.8, INK);
    draw(rim, color);
  };
  for (const side of [-1, 1]) {
    pen.save();
    pen.translate(side * Math.max(x, w + 2), y + 1);
    pen.scale(side, 1);
    const lens = () => {
      if (kind.star) star(pen, 0, 0, w);
      else if (kind.cat) outline(pen, [[-w, -h * 0.5], [0, -h * 0.85], [w + 4, -h - 2.5]], [[w + 4, -h - 2.5], [w * 0.85, h * 0.5], [0, h], [-w * 0.8, h * 0.6], [-w, -h * 0.5]]);
      else if (kind.aviator) outline(pen, [[-w * 0.8, -h * 0.75], [w, -h * 0.8]], [[w, -h * 0.8], [w * 0.95, h * 0.3], [w * 0.2, h], [-w * 0.7, h * 0.45], [-w * 0.8, -h * 0.75]]);
      else pen.roundRect(-w, -h, w * 2, h * 2, Math.min(kind.round * size, h));
    };
    shape(pen, kind.dark ? "rgb(38 36 46 / 0.88)" : "rgb(255 255 255 / 0.2)", lens, 0);
    line(pen, "rgb(255 255 255 / 0.5)", 2, [-w * 0.5, -h * 0.1], [-w * 0.1, -h * 0.6]);
    if (kind.low) edge((width, ink) => line(pen, ink, width + 1, [-w, h * 0.1], [-w, -h * 0.9], [0, -h], [w, -h * 0.9], [w, h * 0.1]));
    else edge((width, ink) => shape(pen, null, lens, width, ink));
    edge((width, ink) => line(pen, ink, Math.max(1.6, width * 0.8), [w, -h * 0.35], [cheek + 2 - Math.max(x, w + 2), -h * 0.2]));
    pen.restore();
  }
  const gap = Math.max(x, w + 2) - w;
  edge((width, ink) => line(pen, ink, Math.max(1.6, width * 0.85), [-gap, y - h * 0.25], [0, y - h * 0.45], [gap, y - h * 0.25]));
  if (kind.aviator) edge((width, ink) => line(pen, ink, width, [-gap - 3, y - h * 0.7], [gap + 3, y - h * 0.7]));
}

