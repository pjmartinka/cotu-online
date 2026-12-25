// Faces, drawn around (0, 0): the top of the head is at -52 and the chin near 50.
import { EYE_COLORS, FRAME_COLORS, HAIR_COLORS, LIP_COLORS, type Look, SKINS, slide } from "../look";
import { INK, type Pen, type Spot, both, brightness, darker, dot, inside, line, mix, outline, shape, star, through } from "./pen";

export type Mood = "calm" | "blink" | "alarmed" | "dizzy";

// Half-widths at the temples, cheeks, jaw and chin, then how low the chin is.
const FACES = [
  [33, 37, 27, 11, 50], // Oval
  [35, 39, 32, 16, 46], // Round
  [35, 37, 34, 20, 48], // Square
  [31, 34, 27, 12, 55], // Long
  [37, 37, 23, 8, 50], // Heart
  [29, 38, 25, 9, 50], // Diamond
  [30, 36, 35, 18, 48], // Pear
  [33, 35, 32, 19, 54], // Tall square
  [34, 38, 36, 23, 50], // Wide jaw
  [31, 33, 23, 9, 51], // Slim
  [34, 38, 31, 14, 47], // Soft
  [32, 37, 31, 16, 52], // Chiseled
];

export type Skull = { temple: number; cheek: number; jaw: number; chinY: number; edge: Spot[] };

export function skullOf(look: Look): Skull {
  const wide = 1 + slide(look, "faceWidth") * 0.12;
  const [temple, cheek, jaw, chin, chinY] = FACES[look.face];
  const t = temple * wide;
  const c = cheek * wide;
  const j = jaw * wide + slide(look, "jaw") * 5;
  const n = Math.max(5, chin * wide + slide(look, "jaw") * 3);
  const low = chinY + slide(look, "chin") * 5;
  return {
    temple: t, cheek: c, jaw: j, chinY: low,
    edge: both([[0, -52], [t * 0.66, -46], [t, -27], [c, 0], [(c + j) / 2 + 1.5, 19], [j - 1, low - 17], [n, low - 3], [0, low]]),
  };
}

/** Draws the ears, the skin, and everything painted on it. */
export function drawSkin(pen: Pen, look: Look, skull: Skull) {
  const skin = SKINS[look.skin];
  const shade = mix(darker(skin, 0.22), "#b8503c", 0.18);
  const size = 1 + slide(look, "ears") * 0.35;
  for (const side of [-1, 1]) {
    shape(pen, skin, () => pen.ellipse(side * (skull.cheek + 1), 3, 7 * size, 11 * size, side * 0.15, 0, Math.PI * 2), 4.6);
    line(pen, shade, 2.4, [side * (skull.cheek + 3), -3 * size], [side * (skull.cheek + 5 * size), 2], [side * (skull.cheek + 2), 8 * size]);
  }
  const head = () => through(pen, skull.edge, "move", true);
  shape(pen, skin, head, 0);
  inside(pen, head, () => {
    const cheeks = [0, 0.16, 0.34, 0.1, 0.24][look.cheeks];
    pen.globalAlpha = cheeks;
    for (const side of [-1, 1]) dot(pen, look.cheeks > 2 ? "#a4553c" : "#ee5a5a", side * skull.cheek * 0.62, 17, 10, 7);
    pen.globalAlpha = 1;
    // A little shadow under the chin side of the face, to give it shape.
    pen.globalAlpha = 0.16;
    pen.beginPath();
    pen.rect(-80, -80, 160, 160);
    through(pen, skull.edge.map(([x, y]): Spot => [x * 0.94 - 3, y * 0.95 - 2]).reverse(), "move", true);
    pen.fillStyle = darker(skin, 0.6);
    pen.fill("evenodd");
    pen.globalAlpha = 1;
    freckles(pen, look.freckles, shade, skull);
    ageLines(pen, look.age, darker(skin, 0.38), skull);
  });
  mark(pen, look.mark, skin, skull);
}

function freckles(pen: Pen, amount: number, color: string, { cheek }: Skull) {
  const spots = [0, 5, 9, 16][amount];
  for (let i = 0; i < spots; i++) {
    for (const side of [-1, 1]) {
      const x = side * (7 + ((i * 7.3 + (side > 0 ? 2 : 0)) % (cheek - 13)));
      dot(pen, color, x, 9 + ((i * 5.7 + (side > 0 ? 3 : 0)) % (amount === 3 ? 18 : 11)), 1.15);
    }
  }
}

function ageLines(pen: Pen, age: number, color: string, { cheek }: Skull) {
  if (age === 0) return;
  for (const side of [-1, 1]) {
    if (age === 1 || age > 2) line(pen, color, 1.7, [side * 8, 8], [side * 15, 11], [side * 22, 8]); // Under the eyes
    if (age > 1) line(pen, color, 2, [side * 11, 15], [side * 16, 21], [side * 17, 28]); // Beside the mouth
    if (age > 2) for (const y of [-6, -1, 4]) line(pen, color, 1.5, [side * (cheek - 9), y * 0.6], [side * (cheek - 4), y * 1.3]);
  }
  if (age > 2) for (const y of [-31, ...(age > 3 ? [-37, -25] : [])]) line(pen, color, 1.6, [-15, y], [-5, y - 1.5], [6, y], [15, y - 1.2]);
}

function mark(pen: Pen, kind: number, skin: string, { cheek, chinY }: Skull) {
  const mole = darker(skin, 0.62);
  if (kind === 1) dot(pen, mole, 14, 21, 1.9);
  else if (kind === 2) dot(pen, mole, -21, 12, 1.9);
  else if (kind === 3) dot(pen, mole, 9, chinY - 9, 1.9);
  else if (kind === 4) for (const [x, y] of [[-19, 16], [22, 6], [-9, 33]]) dot(pen, mole, x, y, 1.6);
  else if (kind === 5) line(pen, mix(skin, "#a33a3a", 0.5), 2.6, [cheek - 16, 8], [cheek - 11, 15], [cheek - 9, 23]);
  else if (kind === 6) line(pen, mix(skin, "#fff4ea", 0.6), 3, [18, -25], [21, -17], [20, -11]);
  else if (kind === 7) dot(pen, mix(skin, "#a33a3a", 0.35), -cheek * 0.6, -8, 9, 12, 0.4);
}

// Half-width, how far the lids rise and drop, the slant, how much the upper lid
// covers, lashes, and whether there's a crease above.
type Eye = { w: number; up: number; low: number; slant?: number; lid?: number; lashes?: number; crease?: number; bag?: boolean; plain?: "dot" | "big" | "smile" | "tiny" };
const EYES: Eye[] = [
  { w: 0, up: 0, low: 0, plain: "dot" },
  { w: 9, up: 11, low: 9, crease: 4 },
  { w: 0, up: 0, low: 0, plain: "big" },
  { w: 0, up: 0, low: 0, plain: "smile" },
  { w: 10, up: 9, low: 7, lid: 0.45, crease: 3 },
  { w: 10, up: 11, low: 7, lashes: 3, crease: 4 },
  { w: 0, up: 0, low: 0, plain: "tiny" },
  { w: 10.5, up: 5, low: 4, slant: -1.6 },
  { w: 11, up: 9, low: 6, crease: 4 }, // Almond
  { w: 10.5, up: 7, low: 6, lid: 0.22, crease: 1.6 }, // Hooded
  { w: 11, up: 6.5, low: 4.5, slant: -1.2 }, // Single lid
  { w: 10, up: 8, low: 6, crease: 6 }, // Deep-set
  { w: 11.5, up: 13, low: 9, crease: 3 }, // Wide open
  { w: 11, up: 8.5, low: 6, slant: 2.2, crease: 3.5 }, // Turned down
  { w: 11, up: 9, low: 5.5, slant: -2.6, crease: 4 }, // Turned up
  { w: 11.5, up: 10, low: 6, slant: -1.4, lashes: 4, crease: 4 },
  { w: 11, up: 7, low: 5, slant: -1.4, lashes: 2 }, // Single lid, lashes
  { w: 10.5, up: 7.5, low: 6.5, lid: 0.35, crease: 3, bag: true }, // Tired
  { w: 11, up: 8, low: 2.4, crease: 4 }, // Smiling
  { w: 11.5, up: 5.5, low: 4.5, crease: 3.5 }, // Narrow
];

export function drawEyes(pen: Pen, look: Look, mood: Mood) {
  const eye = EYES[look.eyes];
  const size = 1 + slide(look, "eyeSize") * 0.3;
  const { x, y } = eyeSpot(look);
  const skin = SKINS[look.skin];
  for (const side of [-1, 1]) {
    pen.save();
    pen.translate(side * x, y);
    if (mood === "dizzy") {
      for (const way of [-1, 1]) line(pen, INK, 3.4, [-6, -6 * way], [6, 6 * way]);
    } else {
      pen.scale(side * size, size);
      pen.rotate(slide(look, "eyeTilt") * -0.28);
      if (mood === "alarmed") {
        shape(pen, "#fdfbf4", () => pen.ellipse(0, 0, 10, 12, 0, 0, Math.PI * 2), 3);
        dot(pen, INK, 0, 0, 3.4);
      } else if (mood === "blink" && eye.plain !== "smile") line(pen, INK, 3.2, [-9, 0], [0, 3], [9, 0]);
      else drawEye(pen, eye, EYE_COLORS[look.eyeColor], skin, look.makeup);
    }
    pen.restore();
  }
}

export const eyeSpot = (look: Look) => ({ x: 16 + slide(look, "eyeGap") * 4, y: -1 - slide(look, "eyeHeight") * 6 });

// Drawn for the right side of the page, so +x points away from the nose.
function drawEye(pen: Pen, eye: Eye, color: string, skin: string, makeup: number) {
  if (eye.plain === "smile") return line(pen, INK, 3.4, [-8, 3], [0, -4], [8, 3]);
  if (eye.plain) {
    const [rx, ry] = { dot: [4.2, 6], big: [7, 9], tiny: [3, 3] }[eye.plain];
    dot(pen, INK, 0, 0, rx, ry);
    if (eye.plain === "big") dot(pen, "#fff", 2, -3.4, 2.5, 3);
    return;
  }
  const { w, up, low, slant = 0, lid = 0, lashes = 0, crease, bag } = eye;
  const upper: Spot[] = [[-w, 1 - slant * 0.6], [-w * 0.35, -up * 0.72], [w * 0.35, -up * 0.7 + slant * 0.3], [w, slant]];
  const lower: Spot[] = [[w, slant], [w * 0.3, low * 0.75 + slant * 0.4], [-w * 0.4, low * 0.7], [-w, 1 - slant * 0.6]];
  const colored = [null, null, "#7d6a9e", "#4f8a86", "#b06a4a", "#c98fa0"][makeup];
  if (colored) {
    pen.globalAlpha = 0.6;
    shape(pen, colored, () => outline(pen, upper.map(([x, y]): Spot => [x * 1.12, y * 1.35 - 5]), [...upper].reverse()), 0);
    pen.globalAlpha = 1;
  }
  inside(pen, () => outline(pen, upper, lower), () => {
    pen.fillStyle = "#fdfbf4";
    pen.fillRect(-20, -20, 40, 40);
    const r = Math.min(6.4, up * 0.42 + 3);
    dot(pen, darker(color, 0.35), 0, -0.6, r);
    dot(pen, color, 0, -0.3, r - 1.3);
    dot(pen, "#16141a", 0, -0.6, r * 0.5);
    dot(pen, "#fff", 1.8, -2.6, 1.5);
    pen.fillStyle = darker(skin, 0.14);
    if (lid) pen.fillRect(-20, -20, 40, 20 - up * 0.7 + lid * (up + low) * 0.72);
  });
  if (lid) line(pen, INK, 2.8, [-w * 0.94, -up * 0.7 + lid * (up + low) * 0.72], [w * 0.94, -up * 0.7 + lid * (up + low) * 0.72 + slant * 0.5]);
  line(pen, INK, makeup ? 4.2 : 3.2, ...upper);
  line(pen, darker(skin, 0.5), 1.5, ...lower);
  if (makeup) line(pen, INK, 2.6, [w - 1, slant], [w + 4, slant - 3.4]);
  if (crease) line(pen, darker(skin, 0.42), 1.6, [-w * 0.8, -up * 0.45 - crease], [0, -up * 0.72 - crease], [w * 0.95, slant * 0.6 - crease * 0.9]);
  for (let i = 0; i < lashes; i++) line(pen, INK, 2, [w - 1 - i * 4, slant - 0.5 - i * 1.9], [w + 3.4 - i * 3.6, slant - 4.5 - i * 2.2]);
  if (bag) line(pen, darker(skin, 0.35), 1.8, [-w * 0.7, low + 2], [0, low + 5], [w * 0.8, low + 2]);
}

// Heights of the inner end, the arch and the outer end, then how thick.
const BROWS = [
  [0, -4, 0, 4.2], [0, -4, 0, 7.4], [4.5, -2, -3, 4.6], [-4, -3, 3, 4.2], [0, 0, 0, 0], // Soft, thick, cross, worried, none
  [1, -1, 0, 4.6], [2, -6, 1, 3.8], [1, -2, 0, 9], [0, -5, 3, 3], [2, -3, -3, 5.4], [0, -2, 2, 2.2], [1, -7, 3, 5],
];

export function drawBrows(pen: Pen, look: Look, mood: Mood) {
  const [inner, arch, outer, thick] = BROWS[look.brows];
  if (!thick) return;
  const { x, y } = eyeSpot(look);
  const hair = HAIR_COLORS[look.browColor ? look.browColor - 1 : look.hairColor];
  const skin = SKINS[look.skin];
  // Pale brows still have to show up against the skin.
  const color = brightness(hair) > 0.5 && !look.browColor ? mix(hair, darker(skin, 0.6), 0.5) : mix(hair, INK, 0.12);
  const heavy = Math.max(1.6, thick * (1 + slide(look, "browThickness") * 0.6));
  const lift = y - 16 - slide(look, "browHeight") * 6 - (mood === "alarmed" ? 7 : 0);
  for (const side of [-1, 1]) {
    pen.save();
    pen.translate(side * x, lift);
    pen.scale(side, 1);
    shape(pen, color, () =>
      outline(pen,
        [[-10, inner - heavy * 0.45], [2, arch - heavy * 0.55], [12.5, outer]],
        [[12.5, outer + 0.6], [2, arch + heavy * 0.45], [-10, inner + heavy * 0.5]]), 0);
    pen.restore();
  }
}

// Half-width at the nostrils, where the bridge starts, how far the tip hangs
// below the nostrils, which lines to draw, and how round the wings are.
type Nose = { w: number; from?: number; tip: number; bridge?: "one" | "both" | "hook"; wings?: number; holes?: boolean; ball?: boolean };
const NOSES: Nose[] = [
  { w: 4.5, tip: 3 }, { w: 5, from: 0, tip: 2, bridge: "hook" }, { w: 7, tip: 5, ball: true }, { w: 4, tip: 0, holes: true }, { w: 6, from: -3, tip: 1, bridge: "one" },
  { w: 5.5, from: -6, tip: 2.4, bridge: "one", wings: 2.6, holes: true }, // Straight
  { w: 8.5, from: -4, tip: 2.6, bridge: "one", wings: 3.4, holes: true }, // Straight, wide
  { w: 6, tip: 2.6, wings: 2.8 }, // Button
  { w: 6, from: -9, tip: 5, bridge: "one", wings: 2.8, holes: true }, // Long
  { w: 11, tip: 3, wings: 4.4, holes: true }, // Broad
  { w: 6.5, from: -8, tip: 4, bridge: "hook", wings: 3, holes: true }, // Curved bridge
  { w: 5.5, tip: -1.6, wings: 2.6, holes: true }, // Turned up
  { w: 8, from: -2, tip: 5, wings: 3.6, ball: true }, // Round tip
  { w: 4.6, from: -8, tip: 3.4, bridge: "one", wings: 2 }, // Fine
  { w: 9.5, from: -5, tip: 3.6, bridge: "both", wings: 4, holes: true }, // Strong
  { w: 7, from: -6, tip: 2, bridge: "both", wings: 3 }, // Flat bridge
];

export function drawNose(pen: Pen, look: Look) {
  const { w, from, tip, bridge, wings = 0, holes, ball } = NOSES[look.nose];
  const size = 1 + slide(look, "noseSize") * 0.32;
  const ink = mix(INK, SKINS[look.skin], 0.18);
  pen.save();
  pen.translate(0, 14 - slide(look, "noseHeight") * 5);
  pen.scale(size * (1 + slide(look, "noseWidth") * 0.35), size);
  if (ball) {
    pen.globalAlpha = 0.3;
    dot(pen, darker(SKINS[look.skin], 0.3), 1.5, 1.5, w * 0.8, w * 0.72);
    pen.globalAlpha = 1;
  }
  line(pen, ink, 2.7, [-w * 0.55, 1], [0, 1 + tip], [w * 0.55, 1]);
  if (wings) for (const side of [-1, 1]) line(pen, ink, 2.4, [side * w * 0.85, -wings], [side * (w + 0.8), -wings * 0.2], [side * w * 0.72, 1.4]);
  if (holes) for (const side of [-1, 1]) dot(pen, ink, side * w * 0.45, 0.6 + Math.min(0, tip), 1.9, 1.2);
  if (from !== undefined && bridge) {
    if (bridge === "hook") line(pen, ink, 2.4, [2, from - 3], [w * 0.8, from + 4], [w * 0.7, -4]);
    else line(pen, ink, 2.2, [w * 0.42, from - 3], [w * 0.4, -5]);
    if (bridge === "both") line(pen, ink, 1.6, [-w * 0.42, from], [-w * 0.4, -5]);
  }
  pen.restore();
}

export function drawMouth(pen: Pen, look: Look, mood: Mood) {
  const skin = SKINS[look.skin];
  const lip = LIP_COLORS[look.lipColor] || mix(skin, "#a8323f", 0.36);
  const wide = 1 + slide(look, "mouthWidth") * 0.35;
  const full = 1 + slide(look, "lips") * 0.7;
  pen.save();
  pen.translate(0, 29 - slide(look, "mouthHeight") * 5);
  pen.scale(wide, 1);
  if (mood === "alarmed") shape(pen, "#6d2230", () => pen.ellipse(0, 1, 7, 9, 0, 0, Math.PI * 2), 3);
  else if (mood === "dizzy") line(pen, INK, 3, [-11, 1], [-5, -3], [0, 2], [5, -3], [11, 1]);
  else MOUTHS[look.mouth](pen, lip, full, darker(skin, 0.4));
  pen.restore();
}

// Two lips around a line, which can curve up into a smile or down.
function lips(pen: Pen, color: string, full: number, smile: number, half = 12, share = 1) {
  const corner = -smile;
  const upper = 4.4 * full * share;
  const lower = 5.6 * full * share;
  shape(pen, color, () =>
    outline(pen,
      [[-half, corner], [-half * 0.3, -upper], [0, -upper * 0.72], [half * 0.3, -upper], [half, corner]],
      [[half, corner], [half * 0.45, lower * 0.8], [0, lower + smile * 0.35], [-half * 0.45, lower * 0.8], [-half, corner]]), 0);
  line(pen, INK, 2.6, [-half - 0.5, corner], [-half * 0.4, smile * 0.3], [0, smile * 0.4], [half * 0.4, smile * 0.3], [half + 0.5, corner]);
}

function openMouth(pen: Pen, color: string, full: number, half: number, deep: number, tongue: boolean) {
  const edge = () => outline(pen, [[-half, -4], [0, -2], [half, -4]], [[half, -4], [half * 0.6, deep * 0.75], [0, deep], [-half * 0.6, deep * 0.75], [-half, -4]]);
  shape(pen, null, edge, 3 + full * 3.4, color);
  shape(pen, "#6d2230", edge, 2.6);
  inside(pen, edge, () => {
    pen.fillStyle = "#fdfbf4";
    pen.fillRect(-half, -6, half * 2, tongue ? 7 : deep * 0.62 + 5);
    if (tongue) dot(pen, "#d9606c", 0, deep, half * 0.55, 6);
  });
}

type DrawMouth = (pen: Pen, lip: string, full: number, crease: string) => void;
const MOUTHS: DrawMouth[] = [
  (pen) => line(pen, INK, 3, [-10, -2], [0, 4], [10, -2]),
  (pen, lip, full) => openMouth(pen, lip, full * 0.3, 12, 11, true),
  (pen) => line(pen, INK, 3, [-9, 0], [9, 0]),
  (pen) => line(pen, INK, 3, [-9, 4], [0, -2], [9, 4]),
  (pen, lip) => shape(pen, "#6d2230", () => pen.ellipse(0, 0, 5, 6, 0, 0, Math.PI * 2), 3.4, darker(lip, 0.3)),
  (pen) => line(pen, INK, 3, [-8, 2], [3, 3], [11, -4]),
  (pen) => {
    shape(pen, "#e0707f", () => pen.ellipse(4, 3, 5, 7, 0, 0, Math.PI), 2.4);
    line(pen, INK, 3, [-10, 0], [0, 4], [10, 0]);
  },
  (pen, lip, full) => lips(pen, lip, full, 2.4, 11, 1.25),
  (pen, lip, full) => lips(pen, lip, full, 0), // At rest
  (pen, lip, full) => lips(pen, lip, full, 0, 12, 0.5), // Thin
  (pen, lip, full, crease) => {
    lips(pen, lip, full, 3.2, 13, 0.85); // Small smile
    for (const side of [-1, 1]) line(pen, crease, 1.8, [side * 14.5, -6], [side * 16.5, -2.5]);
  },
  (pen, lip, full, crease) => {
    lips(pen, lip, full, 5.5, 16, 0.7); // Big closed smile
    for (const side of [-1, 1]) line(pen, crease, 2, [side * 17, -9], [side * 19.5, -4.5]);
  },
  (pen, lip, full) => openMouth(pen, lip, full, 14, 9, false), // Teeth
  (pen, lip, full, crease) => {
    lips(pen, lip, full, 1, 10, 0.8); // Smirk
    line(pen, INK, 2.6, [9, 0], [13, -2], [15, -5.5]);
    line(pen, crease, 1.8, [17, -8], [18.5, -4]);
  },
  (pen, lip, full) => lips(pen, lip, full, 2.6, 13, 1.45), // Full smile
  (pen, lip, full) => openMouth(pen, lip, full, 15, 17, true), // Laugh
  (pen, lip, full) => lips(pen, lip, full, -1.2, 8, 1.5), // Pout
  (pen, lip, full) => lips(pen, lip, full, -3.4, 12, 0.85), // Frown
];

/** Facial hair that sits on the skin. Long beards also hang below the chin. */
export function drawBeard(pen: Pen, look: Look, skull: Skull) {
  const { beard } = look;
  if (!beard) return;
  const color = HAIR_COLORS[look.beardColor ? look.beardColor - 1 : look.hairColor];
  const dark = darker(color, 0.3);
  const { cheek, jaw, chinY } = skull;
  const mouth = 29 - slide(look, "mouthHeight") * 5;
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
  const size = 1 + slide(look, "glassesSize") * 0.18;
  const [w, h, rim] = [kind.w * size, kind.h * size, kind.rim ?? 3];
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

