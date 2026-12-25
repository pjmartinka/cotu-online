// Hair, in the same space as the face. Most styles are a cap over the skull with
// some hairline, plus whatever hangs down behind. Everything is made for a head
// 38 units wide to each side, and stretched to fit.
import { HAIR_COLORS, type Look } from "../look";
import type { Skull } from "./face";
import { INK, type Pen, type Spot, cloud, darker, dot, flip, inside, line, mix, outline, shape, through } from "./pen";

// Hairlines, from the sideburn on the right over the forehead to the left.
const LINES: Record<string, Spot[]> = {
  round: [[36, -8], [31, -24], [15, -34], [0, -36], [-15, -34], [-31, -24], [-36, -8]],
  square: [[36, -10], [34, -27], [26, -33], [0, -34], [-26, -33], [-34, -27], [-36, -10]],
  side: [[36, -10], [32, -23], [14, -28], [-4, -32], [-15, -43], [-22, -32], [-32, -22], [-36, -10]],
  middle: [[36, -2], [31, -17], [15, -30], [0, -44], [-15, -30], [-31, -17], [-36, -2]],
  bangs: [[36, 2], [33, -11], [18, -15], [0, -16], [-18, -15], [-33, -11], [-36, 2]],
  wisps: [[36, -2], [31, -15], [22, -11], [14, -21], [5, -13], [-3, -22], [-12, -13], [-20, -21], [-30, -14], [-36, -2]],
  back: [[37, -14], [33, -31], [18, -40], [0, -41], [-18, -40], [-33, -31], [-37, -14]],
  receding: [[37, -13], [34, -29], [24, -45], [11, -37], [0, -35], [-11, -37], [-24, -45], [-34, -29], [-37, -13]],
  thin: [[37, -13], [34, -30], [27, -47], [10, -49], [0, -47], [-10, -49], [-27, -47], [-34, -30], [-37, -13]],
  swept: [[36, -6], [33, -17], [22, -20], [4, -20], [-14, -25], [-27, -35], [-35, -22], [-36, -8]],
};

type Edge = "smooth" | "wave" | "curl" | "spike";
type Style = {
  line?: keyof typeof LINES;
  /** How far it stands off the top and sides of the head. */
  top?: number;
  side?: number;
  /** Where it ends beside the ears. */
  end?: number;
  edge?: Edge;
  /** Hair behind the head: how far down, how wide, and its shape. */
  back?: { low: number; wide: number; edge?: Edge; taper?: number };
  /** How far down it falls in front of the shoulders. */
  front?: number;
  /** Shaved or faded: painted on the skin, this dark. */
  paint?: number;
  /** Combed lines: up from the forehead, or down to both sides. */
  comb?: "back" | "down" | "side";
  extra?: "buns" | "tail" | "highTail" | "topBun" | "lowBun" | "braids" | "oneBraid" | "mohawk" | "flatTop" | "locs" | "longLocs" | "rows" | "halfUp" | "puffs" | "quiff" | "horseshoe" | "manBun";
};

const STYLES: Style[] = [
  {}, // 0 Bald
  { line: "side", top: 7, side: 3, end: 0, comb: "side" },
  { paint: 0.72 },
  { line: "wisps", top: 6, side: 3, end: -4, edge: "spike" },
  { line: "bangs", top: 6, side: 5, end: 8, back: { low: 92, wide: 9 }, front: 84, comb: "down" },
  { line: "bangs", top: 7, side: 8, end: 30, back: { low: 38, wide: 12 }, comb: "down" }, // 5 Bob with bangs
  { line: "middle", top: 4, side: 2, end: -4, extra: "buns", comb: "down" },
  { line: "back", top: 5, side: 2, end: -4, extra: "tail", comb: "back" },
  { line: "round", top: 15, side: 13, end: 4, edge: "curl", back: { low: 24, wide: 22, edge: "curl" } },
  { line: "middle", top: 5, side: 3, end: 0, extra: "braids", comb: "down" },
  { paint: 0.45, extra: "mohawk" }, // 10
  { line: "swept", top: 12, side: 3, end: -4, comb: "side" },
  { line: "square", top: 4, side: 1, end: -10, paint: 0.7 }, // 12 Crew cut
  { line: "square", top: 11, side: 0, end: -20, edge: "curl", paint: 0.6 }, // Fade, texture on top
  { line: "back", top: 6, side: 1, end: -8, extra: "quiff", paint: 0.6 },
  { line: "back", top: 6, side: 3, end: 0, comb: "back" }, // 15 Slicked back
  { line: "middle", top: 8, side: 5, end: 2, comb: "down" }, // Curtains
  { line: "wisps", top: 9, side: 8, end: 14, edge: "wave", back: { low: 30, wide: 9, edge: "wave" } }, // Shaggy
  { line: "side", top: 8, side: 8, end: 26, edge: "wave", back: { low: 58, wide: 13, edge: "wave" }, comb: "side" }, // To the shoulders, wavy
  { line: "middle", top: 7, side: 7, end: 22, back: { low: 104, wide: 14, edge: "wave" }, front: 94, comb: "down" }, // Long, wavy
  { line: "middle", top: 5, side: 4, end: 20, back: { low: 104, wide: 8 }, front: 98, comb: "down" }, // 20 Long, straight
  { line: "side", top: 7, side: 5, end: 20, back: { low: 96, wide: 9 }, front: 88, comb: "side" },
  { line: "round", top: 10, side: 7, end: -2, edge: "curl" }, // Short curls
  { line: "round", top: 12, side: 11, end: 26, edge: "curl", back: { low: 46, wide: 17, edge: "curl" } }, // Curls to the chin
  { line: "middle", top: 11, side: 11, end: 28, edge: "curl", back: { low: 92, wide: 22, edge: "curl" } }, // Long curls
  { line: "wisps", top: 7, side: 4, end: 2, comb: "side" }, // 25 Pixie
  { line: "side", top: 6, side: 7, end: 32, back: { low: 52, wide: 9 }, comb: "side" }, // Long bob
  { line: "round", top: 5, side: 3, end: 0, extra: "topBun", comb: "back" },
  { line: "middle", top: 5, side: 2, end: 0, extra: "lowBun", comb: "down" },
  { line: "back", top: 5, side: 2, end: -6, extra: "highTail", comb: "back" },
  { line: "back", top: 6, side: 5, end: 18, back: { low: 90, wide: 10, edge: "wave" }, front: 80, extra: "halfUp", comb: "back" }, // 30 Half up
  { line: "back", top: 9, side: 4, end: 0, extra: "locs" },
  { line: "middle", top: 9, side: 5, end: 0, extra: "longLocs" },
  { line: "back", paint: 0.6, extra: "rows" },
  { line: "receding", top: 4, side: 2, end: -4, comb: "back" },
  { line: "thin", top: 2, side: 2, end: -2, paint: 0.25 }, // 35 Thinning
  { extra: "horseshoe" },
  { line: "wisps", top: 9, side: 4, end: 0, back: { low: 66, wide: 6, edge: "wave", taper: 0.8 } }, // Mullet
  { line: "swept", top: 13, side: 0, end: -22, paint: 0.65, comb: "side" }, // Undercut
  { line: "round", top: 8, side: 6, end: -4, edge: "curl", paint: 0.5 }, // Short afro
  { line: "square", top: 0, side: 0, end: -14, extra: "flatTop", paint: 0.6 }, // 40
  { line: "middle", top: 6, side: 4, end: -2, back: { low: 56, wide: 7 }, comb: "down" }, // Tucked behind the ears
  { line: "back", top: 5, side: 2, end: -4, extra: "manBun", paint: 0.5, comb: "back" },
  { line: "side", top: 6, side: 3, end: 2, extra: "oneBraid", comb: "side" },
  { line: "back", top: 6, side: 3, end: -4, extra: "puffs", comb: "back" },
  { line: "bangs", top: 6, side: 5, end: 10, back: { low: 66, wide: 10 }, comb: "down" }, // 45 Shoulder length with bangs
];

const colorOf = (look: Look) => HAIR_COLORS[look.hairColor];
/** Dark hair needs light strands to show any, and light hair needs dark ones. */
const strandOf = (color: string) => (color < "#4" ? mix(color, "#ffffff", 0.2) : darker(color, 0.3));

/** Heads are big and bodies short, so anything long has to stop sooner. */
const fall = (low: number) => (low > 40 ? 40 + (low - 40) * 0.55 : low);

/** Repeats a shape's edge as bumps, waves or points. */
function rough(spots: Spot[], edge: Edge, size: number): Spot[] {
  if (edge === "smooth") return spots;
  const out: Spot[] = [];
  spots.slice(1).forEach(([bx, by], i) => {
    const [ax, ay] = spots[i];
    const length = Math.hypot(bx - ax, by - ay) || 1;
    const count = Math.max(1, Math.round(length / size));
    for (let k = 0; k < count; k++) {
      const t = k / count;
      const push = (out.length % 2 ? 1 : -0.6) * (edge === "wave" ? 2.4 : 5);
      out.push([ax + (bx - ax) * t + ((by - ay) / length) * push, ay + (by - ay) * t - ((bx - ax) / length) * push]);
    }
  });
  out.push(spots[spots.length - 1]);
  return out;
}

/** Evenly spaced places along a line, for curls. */
function along(spots: Spot[], gap: number): Spot[] {
  const out: Spot[] = [];
  spots.slice(1).forEach(([bx, by], i) => {
    const [ax, ay] = spots[i];
    const count = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / gap));
    for (let k = 0; k < count; k++) out.push([ax + ((bx - ax) * k) / count, ay + ((by - ay) * k) / count]);
  });
  return [...out, spots[spots.length - 1]];
}

/** Behind the face, and behind the shoulders. */
export function hairBehind(pen: Pen, look: Look, skull: Skull, hat: boolean) {
  const { back, extra } = STYLES[look.hair];
  const color = colorOf(look);
  const dark = darker(color, 0.22);
  pen.save();
  pen.scale(skull.cheek / 38, 1);
  if (back) {
    const { wide, edge = "smooth", taper = 1 } = back;
    const low = fall(back.low);
    const w = 38 + wide;
    const half: Spot[] = [[0, -54], [w * 0.7, -44], [w, -14], [w + 1, low * 0.45], [(w - 1) * taper, low - 9], [w * 0.55 * taper, low], [0, low + 1]];
    if (edge === "curl") cloud(pen, dark, along([...half, ...flip(half)], 11), 9);
    else {
      const side = edge === "wave" ? rough(half.slice(2, 5), "wave", 9) : half.slice(2, 5);
      const right = [...half.slice(0, 2), ...side, ...half.slice(5)];
      shape(pen, dark, () => through(pen, [...right, ...flip(right).slice(1, -1)], "move", true), 5);
    }
  }
  if (extra === "tail") shape(pen, dark, () => outline(pen, [[20, -44], [58, -46], [62, 6], [47, 46]], [[47, 46], [46, 8], [38, -14], [20, -20]]), 5);
  if (extra === "highTail" && !hat) shape(pen, dark, () => outline(pen, [[-8, -52], [14, -84], [58, -64], [60, 0], [50, 36]], [[50, 36], [42, -4], [32, -40], [10, -46]]), 5);
  if (extra === "lowBun") for (const side of [-1, 1]) shape(pen, dark, () => pen.ellipse(side * 27, 36, 13, 12, 0, 0, Math.PI * 2), 5);
  if (extra === "longLocs") for (let x = -45; x <= 45; x += 10) lock(pen, dark, 8, [[x * 0.8, -30], [x, 20], [x * 1.05, 64 - Math.abs(x) * 0.3]]);
  pen.restore();
}

const lock = (pen: Pen, color: string, width: number, spots: Spot[]) => {
  line(pen, INK, width + 5, ...spots);
  line(pen, color, width, ...spots);
};

/** Over the forehead and down the sides. A hat with a crown flattens the top. */
export function hairInFront(pen: Pen, look: Look, skull: Skull, hat: boolean) {
  const style = STYLES[look.hair];
  const { line: name, side = 0, end = 0, edge = "smooth", paint, comb, extra } = style;
  const top = hat ? 0 : (style.top ?? 0);
  const front = style.front && fall(style.front);
  const color = colorOf(look);
  const strand = strandOf(color);
  const wide = skull.cheek / 38;

  if (paint || extra === "horseshoe") {
    inside(pen, () => through(pen, skull.edge, "move", true), () => {
      pen.scale(wide, 1);
      pen.globalAlpha = paint ?? 1;
      const hairline = extra === "horseshoe" ? ([[37, 2], [31, -14], [36, -30], [40, -34]] as Spot[]) : LINES[style.line === "thin" ? "thin" : "square"];
      if (extra === "horseshoe") for (const s of [-1, 1]) shape(pen, color, () => outline(pen, hairline.map(([x, y]): Spot => [x * s, y]), [[60 * s, -34], [60 * s, 2]]), 0);
      else shape(pen, color, () => outline(pen, [[-60, -9], [-60, -80], [60, -80], [60, -9]], hairline), 0);
      pen.globalAlpha = 1;
    });
  }
  pen.save();
  pen.scale(wide, 1);
  if (!hat && extra) behindCap(pen, extra, color, strand);
  if (name && style.top !== undefined) {
    const hairline = LINES[name];
    const s = 38 + side;
    const dome: Spot[] = [[-37 - side * 0.8, end], [-s - 0.5, -10], [-s * 0.93, -34 - top * 0.4], [-s * 0.55, -51 - top * 0.9], [0, -54 - top], [s * 0.55, -51 - top * 0.9], [s * 0.93, -34 - top * 0.4], [s + 0.5, -10], [37 + side * 0.8, end]];
    const cap = () => outline(pen, edge === "spike" ? rough(dome, "spike", 8) : edge === "wave" ? rough(dome, "wave", 9) : dome, [[37, Math.min(end, 24)], ...hairline, [-37, Math.min(end, 24)]].map(([x, y]): Spot => [x, y]));
    if (edge === "curl") {
      const size = top > 9 ? 9 : 6.5;
      const rim = along(dome.map(([x, y]): Spot => [x * 0.9, y * 0.9]), size * 1.25);
      const fringe = along(hairline.map(([x, y]): Spot => [x, y - size * 0.8]), size * 1.25);
      cloud(pen, color, [...rim, ...fringe], size, 5);
      for (const [i, [x, y]] of [...rim, ...fringe].entries()) if (i % 2) line(pen, strand, 1.8, [x - size * 0.4, y + 1], [x, y - size * 0.4], [x + size * 0.45, y]);
    } else {
      shape(pen, color, cap, 5);
      inside(pen, cap, () => {
        streaks(pen, look, color);
        combLines(pen, comb, strand, top, hairline);
      });
      shape(pen, null, cap, 5);
    }
  }
  if (front) {
    for (const s of [-1, 1]) {
      const fall = () => outline(pen,
        [[s * 36, -12], [s * (41 + side), 16], [s * (43 + side * 0.4), front * 0.6], [s * 37, front]],
        [[s * 37, front], [s * 25, front - 7], [s * 27, front * 0.58], [s * 34, 18], [s * 36, -12]]);
      shape(pen, color, fall, 5);
      inside(pen, fall, () => {
        if (look.streaks === 2) tips(pen, look, front - 34, front + 4);
        else if (look.streaks === 3 || look.streaks === 4) line(pen, HAIR_COLORS[look.streakColor], 6, [s * 37, -10], [s * 39, 20], [s * 35, front]);
      });
      line(pen, strand, 1.8, [s * 38, 14], [s * 38, front * 0.6], [s * 33, front - 9]);
    }
  }
  if (!hat && extra) overCap(pen, extra, color, strand);
  if (extra === "braids" || extra === "oneBraid") {
    for (const s of extra === "braids" ? [-1, 1] : [1]) {
      for (let i = 6; i >= 0; i--) shape(pen, color, () => pen.ellipse(s * (42 - i * 0.8), 18 + i * 8.5, 9 - i * 0.7, 8, s * 0.4, 0, Math.PI * 2), 4);
      dot(pen, "#d63a3f", s * 37, 74, 5);
    }
  }
  if (extra === "locs") for (let x = -36; x <= 36; x += 9) if (Math.abs(x) > 25 || !hat) lock(pen, color, 7, Math.abs(x) > 25 ? [[x, -34], [x * 1.18, -8], [x * 1.2, 14]] : [[x * 0.6, -56], [x, -48], [x * 1.12, -28]]);
  if (extra === "longLocs") for (const s of [-1, 1]) for (const x of [34, 43]) lock(pen, color, 7.5, [[s * x * 0.9, -26], [s * x * 1.1, 14], [s * x, 52 - (x - 34)]]);
  pen.restore();
}

function streaks(pen: Pen, look: Look, color: string) {
  const other = HAIR_COLORS[look.streakColor];
  if (look.streaks === 1) for (const s of [-1, 1]) shape(pen, mix(color, other, 0.8), () => outline(pen, [[s * 26, -30], [s * 60, -34]], [[s * 60, 40], [s * 30, 40]]), 0); // Temples
  else if (look.streaks === 3) line(pen, other, 9, [6, -70], [16, -44], [34, -12], [40, 30]);
  else if (look.streaks === 4) for (const x of [-30, -12, 6, 24]) line(pen, other, 4.5, [x * 0.4, -70], [x, -42], [x * 1.4, -8], [x * 1.5, 34]);
  else if (look.streaks === 2) tips(pen, look, 6, 40);
}

function tips(pen: Pen, look: Look, from: number, to: number) {
  const fade = pen.createLinearGradient(0, from, 0, to);
  const other = HAIR_COLORS[look.streakColor];
  fade.addColorStop(0, `${other}00`);
  fade.addColorStop(0.6, other);
  pen.fillStyle = fade;
  pen.fillRect(-70, from, 140, to - from + 40);
}

function combLines(pen: Pen, comb: Style["comb"], color: string, top: number, hairline: Spot[]) {
  if (!comb) return;
  const high = -54 - top;
  for (const [i, [x, y]] of hairline.entries()) {
    // Just a few bold lines.
    if (i % 2 === 0) continue;
    if (comb === "back") line(pen, color, 2.4, [x * 0.92, y - 3], [x * 0.8, (y + high) / 2], [x * 0.5, high + 5]);
    else if (comb === "down") line(pen, color, 2.4, [x * 0.12, high + 3], [x * 0.72, (y * 0.45 + high * 0.55)], [x, y - 2]);
    else line(pen, color, 2.4, [-15 + x * 0.12, high + 12], [x * 0.6, y * 0.4 + high * 0.6 + 2], [x, y - 3]);
  }
}

const bun = (pen: Pen, color: string, strand: string, x: number, y: number, size: number) => {
  shape(pen, color, () => pen.ellipse(x, y, size * 1.1, size, 0, 0, Math.PI * 2), 5);
  line(pen, strand, 2, [x - size * 0.6, y + size * 0.2], [x, y - size * 0.45], [x + size * 0.6, y]);
  line(pen, strand, 1.8, [x - size * 0.3, y + size * 0.5], [x + size * 0.2, y + size * 0.1], [x + size * 0.7, y + size * 0.4]);
};

function behindCap(pen: Pen, extra: NonNullable<Style["extra"]>, color: string, strand: string) {
  if (extra === "buns") for (const s of [-1, 1]) bun(pen, color, strand, s * 27, -54, 14);
  else if (extra === "topBun") bun(pen, color, strand, 2, -68, 16);
  else if (extra === "manBun") bun(pen, color, strand, 0, -62, 11);
  else if (extra === "puffs") for (const s of [-1, 1]) cloud(pen, color, Array.from({ length: 9 }, (_, i): Spot => [s * 33 + Math.cos(i * 0.7) * 11, -50 + Math.sin(i * 0.7) * 11]), 7);
}

function overCap(pen: Pen, extra: NonNullable<Style["extra"]>, color: string, strand: string) {
  if (extra === "mohawk") {
    shape(pen, color, () => outline(pen, [[-10, -40], [-14, -62], [-9, -80], [2, -86], [13, -79], [14, -60], [10, -40]], [[10, -40], [0, -34], [-10, -40]]), 5);
    for (const x of [-5, 1, 7]) line(pen, strand, 1.8, [x * 0.8, -44], [x * 1.1, -62], [x, -78]);
  } else if (extra === "quiff") {
    shape(pen, color, () => outline(pen, [[-31, -34], [-36, -56], [-14, -70], [16, -74], [36, -60], [33, -34]], [[33, -34], [14, -43], [-8, -40], [-31, -34]]), 5);
    for (const x of [-20, -6, 8, 22]) line(pen, strand, 1.8, [x, -42], [x - 4, -54], [x + 5, -66]);
  } else if (extra === "flatTop") {
    shape(pen, color, () => outline(pen, [[-37, -20], [-38, -44], [-36, -68]], [[-36, -68], [0, -70], [36, -68]], [[36, -68], [38, -44], [37, -20]], [[34, -28], [26, -33], [0, -34], [-26, -33], [-34, -28]]), 5);
  } else if (extra === "rows") {
    for (const x of [-29, -20, -10, 0, 10, 20, 29]) {
      line(pen, INK, 6.4, [x, -30 - (29 - Math.abs(x)) * 0.35], [x * 0.75, -47], [x * 0.4, -52]);
      line(pen, color, 4, [x, -30 - (29 - Math.abs(x)) * 0.35], [x * 0.75, -47], [x * 0.4, -52]);
    }
  } else if (extra === "halfUp") bun(pen, color, strand, 0, -62, 9);
}
