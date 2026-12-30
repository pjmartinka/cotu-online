import type { Cell, Box } from "../map/PictureSheet";
import type { Corners, Quads } from "../map/Quads";
import { type View, byZoom } from "../map/View";
import { MY_ID } from "./me";
import { type Walker, sizeOf } from "./Crowd";
import type { Pair } from "./crew";
import type { Pen } from "./draw/pen";

// What color a line is, by how two people know each other. The first one that
// fits any of the pair's words, in the order they were said.
const COLORS: [RegExp, string][] = [
  [/budd|friend/, "#ffc93c"],
  [/school|college|undergrad|kindergarten|class/, "#4b93e0"],
  [/soccer|ball|tennis|hockey|team/, "#58b558"],
  [/work/, "#f08a3c"],
  [/neighbor|mates|family/, "#e2504f"],
  [/dinner|club|band|choir/, "#c86fd0"],
  [/apps|happenstance/, "#35b8b0"],
];
const ANY_OTHER = "#a79fc4";

export const colorOf = (how: string) => {
  for (const word of how.toLowerCase().split(",")) {
    const found = COLORS.find(([words]) => words.test(word));
    if (found) return found[1];
  }
  return ANY_OTHER;
};

/** A short piece of line, drawn wide. */
export const LINE: Cell = { left: -12, top: -12, width: 24, height: 24, detail: 2, count: COLORS.length + 1 };
const EDGE = 5; // How far the ink goes on either side, in those units.

const WIDTHS: [number, number][] = [[11, 4.2], [15, 5.6], [18, 7]]; // Pixels, with the empty part around it.
const OTHERS = 0.6; // How wide a line between two other people is, next to one of your own.
const PIECE = 12; // Pixels, at least. Each one is a little off, like a line drawn by hand.
const MARGIN = 60; // Pixels past the side of the screen.
const SAG = 0.07; // They hang a little, like strands of a spiderweb.
const MOST_SAG = 34;
const SECONDS = 0.55;
const HEART = 0.42; // Where on someone a line is tied, in heights of a person.
const DIM = 0.13;

/** Draws a line between everyone on the map who knows each other. */
export class Web {
  pairs: Pair[] = [];
  shown = false;
  /** Whose lines stand out, if anyone's. */
  lit?: string;
  /** How much of it is there, from 0 to 1. */
  strength = 0;

  /** Lets the lines come and go. False when there's nothing to draw. */
  grow(seconds: number, calm: boolean) {
    const step = calm ? 1 : seconds / SECONDS;
    this.strength = Math.min(1, Math.max(0, this.strength + (this.shown ? step : -step)));
    return this.strength > 0;
  }

  draw(quads: Quads, view: View, walkers: Walker[], tall: number, picture: (name: string, draw: (pen: Pen) => void) => Box) {
    const byId = new Map(walkers.map((walker) => [walker.person.id, walker]));
    const lit = this.lit !== undefined && this.pairs.some((pair) => pair.includes(this.lit!) && byId.has(pair[0]) && byId.has(pair[1])) ? this.lit : undefined;
    // The ones that stand out go on top.
    const pairs = lit ? [...this.pairs].sort((a, b) => Number(a.includes(lit)) - Number(b.includes(lit))) : this.pairs;
    const mine = byZoom(WIDTHS, view.zoom) / 2;
    for (const pair of pairs) {
      const [a, b] = [byId.get(pair[0]), byId.get(pair[1])];
      const ends = a && b && view.line(a, b);
      if (!ends) continue;
      const [from, to] = [ends[0], ends[1]].map(({ x, y }, i) => ({ x, y: y - tall * sizeOf(i ? b : a) * HEART }));
      const [wide, high] = [to.x - from.x, to.y - from.y];
      const sag = Math.min(MOST_SAG, Math.hypot(wide, high) * SAG);
      const seen = clip(from.x, from.y, wide, high, view.width, view.height);
      // They spin out from one person to the other, and fade on the way back.
      const until = seen && Math.min(seen[1], this.shown ? 1 - (1 - this.strength) ** 3 : 1);
      if (!seen || until === undefined || until <= seen[0]) continue;
      const half = pair.includes(MY_ID) ? mine : mine * OTHERS;
      const color = colorOf(pair[2]);
      const { u0, u1, v0, v1 } = picture(color, (pen) => drawPiece(pen, color));
      // Stays off the ends of the picture, which are blurry and would show as gaps.
      const inset = (u1 - u0) * 0.1;
      const box = { u0: u0 + inset, u1: u1 - inset, v0, v1 };
      const solid = (this.shown ? 1 : this.strength) * (lit && !pair.includes(lit) ? DIM : 1);
      // Twice as many pieces whenever there's room, so they stay put while people walk.
      const count = 2 ** Math.max(2, Math.floor(Math.log2(Math.hypot(wide, high) / PIECE)));
      const [first, last] = [Math.floor(seen[0] * count), Math.ceil(until * count)];
      // Both edges of the line, all the way along. Neighboring pieces share a corner, so there are no gaps.
      const edges = Array.from({ length: last - first + 1 }, (_, i) => {
        const t = Math.min(until, (first + i) / count);
        const [off, thick] = [(noise(first + i) - 0.5) * half * 0.5, half * (0.7 + noise(first + i + 0.5) * 0.6)];
        const [x, y] = [from.x + wide * t, from.y + high * t + sag * 4 * t * (1 - t)];
        const steep = high + sag * 4 * (1 - 2 * t);
        const long = Math.hypot(wide, steep) || 1;
        const [dx, dy] = [-steep / long, wide / long];
        return [[x + dx * (off - thick), y + dy * (off - thick)], [x + dx * (off + thick), y + dy * (off + thick)]] as Corners;
      });
      // Every other piece is turned around, so the grain doesn't repeat as plainly and still meets up.
      for (let i = 1; i < edges.length; i++) quads.add(view, box, [edges[i - 1][0], edges[i][0], edges[i][1], edges[i - 1][1]], { depth: -1, solid, hides: 0, flip: (first + i) % 2 === 0 });
    }
  }
}

/** Always the same "random" number for the same spot, from 0 to 1. */
const noise = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Which part of a line is on the screen, from 0 to 1 along it. */
function clip(x: number, y: number, wide: number, high: number, width: number, height: number): [number, number] | undefined {
  let [first, last] = [0, 1];
  for (const [start, change, most] of [[x, wide, width], [y, high, height]]) {
    if (Math.abs(change) < 0.01) {
      if (start < -MARGIN || start > most + MARGIN) return undefined;
      continue;
    }
    const [one, other] = [(-MARGIN - start) / change, (most + MARGIN - start) / change];
    first = Math.max(first, Math.min(one, other));
    last = Math.min(last, Math.max(one, other));
  }
  return first < last ? [first, last] : undefined;
}

/** Colored pencil over a thin dark edge, with the paper showing through here and there. */
function drawPiece(pen: Pen, color: string) {
  pen.fillStyle = "#2b2a35";
  pen.fillRect(-12, -EDGE - 1.6, 24, (EDGE + 1.6) * 2);
  pen.fillStyle = color;
  pen.fillRect(-12, -EDGE, 24, EDGE * 2);
  pen.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 46; i++) {
    pen.globalAlpha = 0.25 + noise(i + 0.3) * 0.5;
    pen.fillRect(-12 + noise(i) * 22, -7 + noise(i + 0.6) * 13, 1 + noise(i + 0.8) * 3, 0.9);
  }
}
