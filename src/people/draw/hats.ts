// Hats and other things on the head, in the same space as the face.
import { COLORS, type Look } from "../look";
import type { Skull } from "./face";
import { INK, type Pen, type Spot, both, brightness, darker, dot, line, mix, outline, shape, star, through } from "./pen";

/** These sit on top of the hair, so it keeps its shape. */
const OPEN = new Set([0, 4, 6, 12, 13]);
export const flattensHair = (look: Look) => !OPEN.has(look.hat);

export function drawHat(pen: Pen, look: Look, skull: Skull) {
  if (!look.hat) return;
  pen.save();
  pen.scale(skull.cheek / 38, 1);
  const color = COLORS[look.hatColor];
  HATS[look.hat](pen, color, brightness(color) < 0.35 ? mix(color, "#ffffff", 0.28) : darker(color, 0.28));
  pen.restore();
}

// Over the top of the head, from temple to temple.
const crown = (high: number, low = -20, wide = 41): Spot[] => [[-wide, low], [-wide - 0.5, -36], [-wide * 0.62, -52 - high * 0.8], [0, -54 - high], [wide * 0.62, -52 - high * 0.8], [wide + 0.5, -36], [wide, low]];
const dome = (pen: Pen, color: string, high: number, low = -20, bend = -25) =>
  shape(pen, color, () => outline(pen, crown(high, low), [[41, low], [0, bend], [-41, low]]), 5);

const HATS: ((pen: Pen, color: string, trim: string) => void)[] = [
  () => undefined,
  (pen, color, trim) => {
    // Beanie with a pom-pom
    beanie(pen, color, trim, 14);
    shape(pen, "#fbfaf5", () => pen.arc(0, -72, 10, 0, Math.PI * 2), 5);
  },
  (pen, color, trim) => cap(pen, color, trim),
  (pen, color) => {
    // Wizard
    shape(pen, color, () => outline(pen, [[-36, -30], [-20, -68], [4, -104], [24, -112]], [[24, -112], [20, -78], [36, -30]]), 5);
    shape(pen, color, () => pen.ellipse(0, -29, 62, 10, 0, 0, Math.PI * 2), 5);
    shape(pen, "#f3cf4a", () => star(pen, 2, -58, 9), 0);
  },
  (pen) => {
    // Crown
    shape(pen, "#f3cf4a", () => outline(pen, [[-28, -40], [-34, -68]], [[-15, -56], [0, -76]], [[15, -56], [34, -68]], [[28, -40], [0, -35], [-28, -40]]), 5);
    for (const [x, y] of [[-15, -47], [0, -45], [15, -47]]) dot(pen, "#d63a3f", x, y, 3.2);
  },
  (pen, color, trim) => {
    // Bucket hat
    shape(pen, color, () => outline(pen, [[-33, -32], [-27, -62], [0, -67], [27, -62], [33, -32]], [[33, -32], [0, -36], [-33, -32]]), 5);
    shape(pen, color, () => outline(pen, [[-34, -34], [0, -39], [34, -34]], [[34, -34], [56, -15]], [[56, -15], [0, -25], [-56, -15]], [[-56, -15], [-34, -34]]), 5);
    line(pen, trim, 1.8, [-46, -23], [0, -32], [46, -23]);
  },
  (pen, color) => {
    // A flower
    for (let i = 0; i < 5; i++) shape(pen, color, () => pen.arc(-29 + Math.cos(i * 1.257) * 9, -40 + Math.sin(i * 1.257) * 9, 7, 0, Math.PI * 2), 3.4);
    shape(pen, "#f3cf4a", () => pen.arc(-29, -40, 5.4, 0, Math.PI * 2), 3);
  },
  (pen, color, trim) => beanie(pen, color, trim, 12),
  (pen, color, trim) => {
    // Cap, worn backwards
    dome(pen, color, 11, -21, -31);
    line(pen, trim, 2, [0, -64], [0, -30]);
    shape(pen, null, () => outline(pen, [[-13, -29], [-11, -40], [0, -44], [11, -40], [13, -29]]), 3, trim);
  },
  (pen, color, trim) => brim(pen, color, trim, 72, 16), // Sun hat
  (pen, color, trim) => {
    // Cowboy
    shape(pen, color, () => outline(pen, [[-33, -34], [-31, -66], [-17, -80], [0, -72], [17, -80], [31, -66], [33, -34]], [[33, -34], [-33, -34]]), 5);
    shape(pen, trim, () => outline(pen, [[-33, -44], [0, -40], [33, -44]], [[33, -36], [0, -32], [-33, -36]]), 2.4);
    shape(pen, color, () => outline(pen, [[-72, -48], [-44, -33], [0, -28], [44, -33], [72, -48]], [[72, -48], [50, -19], [0, -20], [-50, -19], [-72, -48]]), 5);
  },
  (pen, color, trim) => {
    // Bike helmet
    dome(pen, color, 16, -25, -33);
    for (const x of [-19, 0, 19]) shape(pen, INK, () => outline(pen, [[x * 1.15 - 4, -39], [x * 0.75, -62], [x * 1.15 + 4, -39]]), 0);
    line(pen, trim, 3, [-38, -31], [0, -36], [38, -31]);
    for (const s of [-1, 1]) line(pen, INK, 3, [s * 39, -26], [s * 37, 12], [s * 20, 45]);
  },
  (pen, color) => shape(pen, color, () => outline(pen, [[-40, -30], [0, -41], [40, -30]], [[40, -20], [0, -31], [-40, -20]]), 4.4), // Headband
  (pen, color) => {
    // Headphones
    line(pen, INK, 11, [-43, -4], [-42, -42], [0, -68], [42, -42], [43, -4]);
    line(pen, color, 6, [-43, -4], [-42, -42], [0, -68], [42, -42], [43, -4]);
    for (const s of [-1, 1]) shape(pen, color, () => pen.roundRect(s * 45 - 8, -14, 16, 30, 7), 5);
  },
  (pen, color) => {
    // Bandana
    for (const s of [0, 1]) shape(pen, color, () => outline(pen, [[38, -26], [58, -18 + s * 12], [50, -8 + s * 14]], [[50, -8 + s * 14], [38, -20]]), 4.4);
    dome(pen, color, 5, -21, -31);
    for (const [x, y] of [[-24, -40], [-8, -48], [9, -41], [25, -46], [-14, -33], [18, -32], [1, -56]]) dot(pen, "#fbfaf5", x, y, 2.4);
  },
  (pen, color, trim) => {
    // Trucker cap
    cap(pen, "#ece2cc", trim, color);
  },
  (pen, color) => {
    // Beret
    shape(pen, color, () => through(pen, [[-42, -32], [-52, -52], [-20, -70], [26, -66], [42, -44], [38, -28], [0, -36]], "move", true), 5);
    line(pen, INK, 4.4, [0, -67], [3, -76]);
  },
  (pen, color, trim) => {
    // Rain hood
    shape(pen, color, () => outline(pen, both([[0, -66], [34, -56], [51, -18], [48, 28], [34, 58]]).slice(0, 5), [[34, 58], [35, 24], [37, -8], [28, -30], [0, -39], [-28, -30], [-37, -8], [-35, 24], [-34, 58]], [[-34, 58], [-48, 28], [-51, -18], [-34, -56], [0, -66]]), 5);
    line(pen, trim, 2, [40, 40], [42, -6], [32, -36], [0, -45], [-32, -36], [-42, -6], [-40, 40]);
  },
  (pen, color, trim) => {
    // Flat cap
    shape(pen, color, () => through(pen, [[-42, -28], [-44, -44], [-18, -62], [22, -63], [48, -44], [46, -27], [0, -31]], "move", true), 5);
    shape(pen, trim, () => outline(pen, [[-34, -31], [0, -36], [34, -31]], [[36, -23], [0, -26], [-36, -23]]), 4.4);
  },
  (pen, color, trim) => brim(pen, color, trim, 54, 9), // Fedora
];

function beanie(pen: Pen, color: string, trim: string, high: number) {
  dome(pen, color, high, -24, -30);
  for (const x of [-22, -8, 8, 22]) line(pen, trim, 2, [x * 1.2, -36], [x, -50], [x * 0.55, -52 - high * 0.6]);
  shape(pen, color, () => outline(pen, [[-42, -37], [0, -45], [42, -37]], [[43, -21], [0, -29], [-43, -21]]), 5);
  for (let x = -34; x <= 34; x += 8.5) line(pen, trim, 1.8, [x, -38 - (34 - Math.abs(x)) * 0.12], [x, -25 - (34 - Math.abs(x)) * 0.16]);
}

function cap(pen: Pen, color: string, trim: string, front = color) {
  dome(pen, color, 12, -21, -31);
  if (front !== color) shape(pen, front, () => outline(pen, [[-22, -31], [-17, -56], [0, -62], [17, -56], [22, -31]]), 2.4);
  line(pen, trim, 1.8, [-24, -31], [-17, -54], [0, -65]);
  line(pen, trim, 1.8, [24, -31], [17, -54], [0, -65]);
  dot(pen, front, 0, -66, 3.4, 2.4);
  // The bill comes toward us.
  shape(pen, front, () => outline(pen, [[-30, -31], [0, -37], [30, -31]], [[30, -31], [35, -19], [0, -15], [-35, -19], [-30, -31]]), 5);
}

function brim(pen: Pen, color: string, trim: string, wide: number, deep: number) {
  shape(pen, color, () => outline(pen, [[-32, -34], [-30, -62], [-12, -72], [0, -67], [12, -72], [30, -62], [32, -34]], [[32, -34], [-32, -34]]), 5);
  shape(pen, trim, () => outline(pen, [[-32, -45], [0, -41], [32, -45]], [[33, -35], [0, -31], [-33, -35]]), 2.4);
  shape(pen, color, () => outline(pen, [[-wide, -28], [-32, -36], [0, -32], [32, -36], [wide, -28]], [[wide, -28], [wide * 0.6, -28 + deep * 0.7], [0, -28 + deep * 0.75], [-wide * 0.6, -28 + deep * 0.7], [-wide, -28]]), 5);
}
