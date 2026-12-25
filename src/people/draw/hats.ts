// Hats and other things on the head, in the same space as the face.
import { COLORS, type Look } from "../look";
import type { Skull } from "./face";
import { INK, type Pen, type Spot, both, brightness, cloud, darker, dot, line, mix, outline, shape, star, through } from "./pen";

/** These sit on top of the hair, so it keeps its shape. */
const OPEN = new Set([0, 4, 6, 12, 13, 25, 29, 32, 33, 34, 35, 36, 38, 41, 42]);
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
  (pen, color, trim) => {
    // Gnome, as tall as they come
    shape(pen, color, () => outline(pen, [[-45, -20], [-34, -52], [-14, -92], [5, -124]], [[5, -124], [20, -90], [36, -50], [45, -20]], [[45, -20], [0, -34], [-45, -20]]), 5);
    line(pen, trim, 3, [-13, -70], [2, -64], [16, -70]);
    line(pen, trim, 3, [-8, -92], [3, -88], [12, -92]);
  },
  (pen, color, trim) => {
    // Propeller cap
    dome(pen, color, 12, -21, -31);
    shape(pen, "#f3cf4a", () => outline(pen, [[-14, -32], [-10, -56], [0, -66], [10, -56], [14, -32]]), 3);
    shape(pen, trim, () => outline(pen, [[-32, -29], [0, -36], [32, -29]], [[36, -19], [0, -14], [-36, -19]]), 5);
    line(pen, INK, 5, [0, -66], [0, -77]);
    for (const [s, fill] of [[-1, "#d63a3f"], [1, "#3c78c3"]] as const) shape(pen, fill, () => pen.ellipse(s * 15, -79, 15, 5.5, s * -0.14, 0, Math.PI * 2), 4);
    dot(pen, INK, 0, -79, 3.6);
  },
  (pen, color, trim) => {
    // Top hat
    shape(pen, color, () => outline(pen, [[-30, -34], [-35, -100]], [[-35, -100], [0, -105], [35, -100]], [[30, -34]]), 5);
    shape(pen, trim, () => outline(pen, [[-31, -50], [0, -46], [31, -50]], [[30, -36], [0, -32], [-30, -36]]), 3.4);
    shape(pen, color, () => pen.ellipse(0, -32, 53, 9, 0, 0, Math.PI * 2), 5);
  },
  (pen, color, trim) => {
    // Viking
    for (const s of [-1, 1]) shape(pen, "#fbf3dc", () => outline(pen, [[s * 32, -46], [s * 58, -50], [s * 64, -84]], [[s * 64, -84], [s * 44, -66], [s * 26, -62]]), 5);
    dome(pen, color, 12, -22, -30);
    shape(pen, trim, () => outline(pen, [[-42, -34], [0, -43], [42, -34]], [[42, -20], [0, -29], [-42, -20]]), 4);
    for (const x of [-28, 0, 28]) dot(pen, "#f3cf4a", x, -34 + Math.abs(x) * 0.18, 3.4);
  },
  (pen, color) => {
    // Pirate
    shape(pen, color, () => outline(pen, [[-62, -30], [-40, -58], [0, -78], [40, -58], [62, -30]], [[62, -30], [30, -28], [0, -36], [-30, -28], [-62, -30]]), 5);
    dot(pen, "#fbfaf5", 0, -56, 9, 8);
    dot(pen, "#fbfaf5", 0, -48, 5, 4);
    for (const s of [-1, 1]) {
      dot(pen, INK, s * 3.6, -56, 2.4);
      line(pen, "#fbfaf5", 3.4, [s * 13, -46], [s * -13, -40]);
    }
  },
  (pen, color, trim) => {
    // Party hat
    shape(pen, color, () => outline(pen, [[-24, -44], [4, -100]], [[24, -44], [0, -38], [-24, -44]]), 5);
    for (const [x, y] of [[-10, -50], [8, -54], [0, -68], [5, -82]]) dot(pen, trim, x, y, 3.4);
    for (let i = 0; i < 7; i++) line(pen, i % 2 ? "#e9668f" : "#f3cf4a", 4, [4, -100], [4 + Math.cos(i * 0.9) * 13, -103 + Math.sin(i * 0.9) * 11]);
  },
  (pen) => {
    // Chef
    cloud(pen, "#fbfaf5", [[-26, -68], [-13, -82], [4, -86], [20, -80], [29, -66], [14, -62], [-12, -62]], 13);
    shape(pen, "#fbfaf5", () => outline(pen, [[-34, -30], [-32, -60]], [[32, -60], [34, -30]], [[34, -30], [0, -37], [-34, -30]]), 5);
    for (const x of [-15, 0, 15]) line(pen, "#c9c8c6", 3, [x, -42], [x * 0.95, -58]);
  },
  (pen, color) => {
    // Mushroom
    shape(pen, color, () => outline(pen, [[-62, -24], [-56, -58], [-26, -84], [0, -88], [26, -84], [56, -58], [62, -24]], [[62, -24], [30, -20], [0, -30], [-30, -20], [-62, -24]]), 5);
    for (const [x, y, r] of [[-36, -48, 8], [-6, -66, 9], [30, -56, 10], [6, -42, 6], [-14, -36, 4.4], [48, -34, 5]]) dot(pen, "#fbfaf5", x, y, r, r * 0.85);
  },
  (pen) => {
    // Traffic cone
    shape(pen, "#ee7a2c", () => outline(pen, [[-33, -32], [-7, -112]], [[7, -112], [33, -32]]), 5);
    shape(pen, "#fbfaf5", () => outline(pen, [[-24, -62], [-16, -84]], [[16, -84], [24, -62]]), 3.4);
    shape(pen, "#ee7a2c", () => pen.roundRect(-46, -36, 92, 13, 4), 5);
  },
  (pen) => {
    // A rubber duck
    shape(pen, "#f7d13d", () => outline(pen, [[-34, -64], [-22, -56], [0, -62], [20, -62], [30, -52], [22, -38], [-14, -36], [-30, -46], [-34, -64]]), 5);
    shape(pen, "#f7d13d", () => pen.arc(15, -75, 15, 0, Math.PI * 2), 5);
    shape(pen, "#ee8434", () => outline(pen, [[27, -78], [42, -73]], [[28, -68]]), 4);
    dot(pen, INK, 18, -79, 3);
    line(pen, "#c79a3c", 3.4, [-16, -52], [-6, -46], [6, -50]);
  },
  (pen) => hood(pen, "#6fbf4a", () => {
    // Frog
    for (const s of [-1, 1]) {
      shape(pen, "#6fbf4a", () => pen.arc(s * 24, -62, 14, 0, Math.PI * 2), 5);
      shape(pen, "#fffdf6", () => pen.arc(s * 24, -63, 8.5, 0, Math.PI * 2), 3);
      dot(pen, INK, s * 23, -62, 4);
    }
  }),
  (pen) => {
    // Shark, mid-bite
    shape(pen, "#7d9db5", () => outline(pen, [[-4, -60], [6, -98]], [[6, -98], [20, -58]]), 5);
    hood(pen, "#7d9db5", () => undefined);
    for (let i = -3; i <= 3; i++) shape(pen, "#fffdf6", () => outline(pen, [[i * 9 - 5, -38 + Math.abs(i) * 3.4], [i * 9, -26 + Math.abs(i) * 3.4]], [[i * 9 + 5, -38 + Math.abs(i) * 3.4]]), 2.6);
    for (const s of [-1, 1]) dot(pen, INK, s * 31, -47, 3.6);
  },
  (pen, color) => ears(pen, color, [[14, -50], [36, -86]], [[45, -34]]), // Cat
  (pen, color) => ears(pen, color, [[6, -50], [6, -92], [18, -112], [30, -92], [30, -46]], [[30, -46]]), // Rabbit
  (pen, color) => {
    // Antennae
    line(pen, INK, 5, [-40, -26], [-34, -44], [0, -55], [34, -44], [40, -26]);
    for (const s of [-1, 1]) {
      line(pen, INK, 4.4, [s * 15, -52], [s * 14, -72], [s * 26, -88]);
      shape(pen, color, () => pen.arc(s * 28, -92, 9, 0, Math.PI * 2), 4.4);
    }
  },
  (pen) => {
    // Halo
    shape(pen, null, () => pen.ellipse(0, -73, 30, 9, 0, 0, Math.PI * 2), 12);
    shape(pen, null, () => pen.ellipse(0, -73, 30, 9, 0, 0, Math.PI * 2), 5.4, "#f7d13d");
  },
  (pen, color) => {
    // Space helmet
    shape(pen, "rgb(190 226 240 / 0.34)", () => pen.arc(0, -4, 66, 0, Math.PI * 2), 6);
    line(pen, "rgb(255 255 255 / 0.9)", 7, [-50, -20], [-42, -36], [-28, -49]);
    shape(pen, color, () => outline(pen, [[-50, 40], [0, 54], [50, 40]], [[52, 52], [0, 67], [-52, 52]]), 5);
  },
  (pen, color, trim) => {
    // Jester
    for (const [s, fill] of [[-1, color], [1, trim]] as const) {
      shape(pen, fill, () => outline(pen, [[0, -28], [s * 41, -22]], [[s * 41, -22], [s * 50, -56], [s * 68, -52]], [[s * 68, -52], [s * 48, -86], [s * 14, -72], [0, -60]]), 5);
      shape(pen, "#f3cf4a", () => pen.arc(s * 70, -48, 7, 0, Math.PI * 2), 4);
    }
  },
  (pen) => {
    // A pigeon
    shape(pen, "#8f97a8", () => outline(pen, [[-46, -52], [-20, -64], [2, -70], [22, -58], [18, -42], [-6, -37], [-46, -52]]), 5);
    shape(pen, "#5e7f86", () => pen.arc(19, -75, 11, 0, Math.PI * 2), 5);
    shape(pen, "#f0a93a", () => outline(pen, [[29, -78], [39, -73]], [[29, -70]]), 3.4);
    dot(pen, "#ee7a2c", 22, -77, 3.4);
    dot(pen, INK, 22, -77, 1.6);
    line(pen, "#5b6172", 3.4, [-24, -54], [-8, -48], [6, -54]);
  },
  (pen, color) => {
    // Donut
    shape(pen, "#d9a45f", () => pen.ellipse(0, -52, 44, 17, 0, 0, Math.PI * 2), 5);
    shape(pen, color, () => outline(pen, [[-42, -56], [-22, -72], [22, -72], [42, -56]], [[42, -56], [30, -45], [18, -50], [4, -42], [-12, -49], [-28, -44], [-42, -56]]), 3.4);
    for (const [i, [x, y]] of [[-26, -60], [-12, -65], [2, -57], [14, -66], [27, -58], [-6, -52]].entries()) line(pen, ["#fbfaf5", "#f3cf4a", "#7cc0e4"][i % 3], 3.4, [x, y], [x + 5, y + (i % 2 ? 3 : -3)]);
  },
  (pen) => {
    // Santa
    shape(pen, "#d63a3f", () => outline(pen, [[-39, -34], [-28, -66], [6, -84], [42, -64], [52, -34]], [[52, -34], [40, -48], [30, -38]]), 5);
    shape(pen, "#fbfaf5", () => pen.arc(53, -29, 10, 0, Math.PI * 2), 5);
    shape(pen, "#fbfaf5", () => outline(pen, [[-43, -39], [0, -48], [43, -39]], [[45, -22], [0, -31], [-45, -22]]), 5);
  },
  (pen, color, trim) => {
    // Flower crown
    line(pen, "#5aa24a", 7, [-40, -26], [-24, -40], [0, -46], [24, -40], [40, -26]);
    for (const [i, x] of [-34, -18, 0, 18, 34].entries()) {
      const y = -47 + Math.abs(x) ** 1.6 * 0.055;
      for (let k = 0; k < 5; k++) shape(pen, i % 2 ? trim : color, () => pen.arc(x + Math.cos(k * 1.257 - 1.57) * 6, y + Math.sin(k * 1.257 - 1.57) * 6, 4.6, 0, Math.PI * 2), 2.6);
      dot(pen, "#f3cf4a", x, y, 4);
    }
  },
  (pen) => {
    // A salmon
    shape(pen, "#ee8b76", () => outline(pen, [[-34, -56], [-6, -72], [32, -62], [47, -50]], [[47, -50], [30, -42], [-6, -40], [-34, -56]]), 5);
    shape(pen, "#ee8b76", () => outline(pen, [[-32, -56], [-60, -74], [-54, -56], [-60, -40]], [[-60, -40], [-32, -56]]), 5);
    dot(pen, INK, 32, -55, 3);
    line(pen, "#fbd2c4", 3.6, [-18, -51], [6, -48], [26, -48]);
  },
];

/** Hugs the whole head, with the face showing. */
function hood(pen: Pen, color: string, ears: () => void) {
  ears();
  shape(pen, color, () => outline(pen, [[-40, 30], [-51, -4], [-46, -42], [-22, -62], [0, -65], [22, -62], [46, -42], [51, -4], [40, 30]], [[40, 30], [40, -6], [30, -32], [0, -40], [-30, -32], [-40, -6], [-40, 30]]), 5);
}

/** A headband with a pair of ears on it. The pieces are the right ear. */
function ears(pen: Pen, color: string, ...pieces: Spot[][]) {
  const pink = mix(color, "#f7b3bd", 0.7);
  for (const s of [-1, 1]) {
    const turned = pieces.map((piece) => piece.map(([x, y]): Spot => [x * s, y]));
    shape(pen, color, () => outline(pen, ...turned), 5);
    const all = turned.flat();
    const middle = [0, 1].map((i) => all.reduce((sum, spot) => sum + spot[i], 0) / all.length);
    shape(pen, pink, () => outline(pen, ...turned.map((piece) => piece.map(([x, y]): Spot => [middle[0] + (x - middle[0]) * 0.5, middle[1] + (y - middle[1]) * 0.55 + 3]))), 0);
  }
  line(pen, INK, 9, [-41, -22], [-33, -43], [0, -54], [33, -43], [41, -22]);
  line(pen, color, 4.4, [-41, -22], [-33, -43], [0, -54], [33, -43], [41, -22]);
}

function beanie(pen: Pen, color: string, trim: string, high: number) {
  dome(pen, color, high, -24, -30);
  for (const x of [-22, -8, 8, 22]) line(pen, trim, 2, [x * 1.2, -36], [x, -50], [x * 0.55, -52 - high * 0.6]);
  shape(pen, color, () => outline(pen, [[-42, -37], [0, -45], [42, -37]], [[43, -21], [0, -29], [-43, -21]]), 5);
  for (let x = -34; x <= 34; x += 8.5) line(pen, trim, 1.8, [x, -38 - (34 - Math.abs(x)) * 0.12], [x, -25 - (34 - Math.abs(x)) * 0.16]);
}

/** A ball cap, with a big bill turned a little to the side. */
function cap(pen: Pen, color: string, trim: string, front = color) {
  shape(pen, front, () => outline(pen, [[2, -36], [40, -34], [70, -22], [74, -13]], [[74, -13], [44, -14], [6, -20], [-10, -26]]), 5);
  dome(pen, color, 13, -22, -27);
  shape(pen, front === color ? trim : front, () => outline(pen, [[-9, -28], [-5, -56], [14, -65], [30, -52], [35, -27]]), 3.4);
  line(pen, front === color ? color : trim, 5, [22, -50], [13, -50], [10, -42], [14, -35], [23, -36]);
  dot(pen, front, 0, -67, 5, 3.6);
  line(pen, INK, 3.4, [-5, -67], [0, -71], [5, -67]);
}

function brim(pen: Pen, color: string, trim: string, wide: number, deep: number) {
  shape(pen, color, () => outline(pen, [[-32, -34], [-30, -62], [-12, -72], [0, -67], [12, -72], [30, -62], [32, -34]], [[32, -34], [-32, -34]]), 5);
  shape(pen, trim, () => outline(pen, [[-32, -45], [0, -41], [32, -45]], [[33, -35], [0, -31], [-33, -35]]), 2.4);
  shape(pen, color, () => outline(pen, [[-wide, -28], [-32, -36], [0, -32], [32, -36], [wide, -28]], [[wide, -28], [wide * 0.6, -28 + deep * 0.7], [0, -28 + deep * 0.75], [-wide * 0.6, -28 + deep * 0.7], [-wide, -28]]), 5);
}
