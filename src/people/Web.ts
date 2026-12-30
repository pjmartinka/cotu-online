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

/** A short piece of line, drawn wide. Only the middle of it gets used. */
export const LINE: Cell = { left: -12, top: -12, width: 24, height: 24, detail: 1, count: COLORS.length + 1 };
const EDGE = 5; // How far the ink goes on either side, in those units.

const WIDTHS: [number, number][] = [[11, 6], [15, 9], [18, 14]]; // Pixels, with the empty part around it.
const OTHERS = 0.5; // How wide a line between two other people is, next to one of your own.
const PIECES = 10;
const LOOP_PIECES = 20;
const LOOPED = 0.4; // The share of lines with a loop in them.
const LEAST_LOOPED = 110; // Pixels. Shorter ones have no room for a loop.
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
      const middle = (u0 + u1) / 2;
      const box = { u0: middle, u1: middle, v0, v1 };
      const solid = (this.shown ? 1 : this.strength) * (lit && !pair.includes(lit) ? DIM : 1);
      const length = Math.hypot(wide, high) || 1;
      const loop = length > LEAST_LOOPED ? loopOf(pair, length) : undefined;
      const along = (t: number) => {
        const [x, y] = [from.x + wide * t, from.y + high * t + sag * 4 * t * (1 - t)];
        const turn = loop && Math.min(1, Math.max(0, (t - loop.start) / loop.share)) * Math.PI * 2;
        if (!loop || !turn) return [x, y];
        // Once around, ahead and to the side, and back to where it left off.
        const [ahead, aside] = [(Math.sin(turn) * loop.size) / length, ((1 - Math.cos(turn)) * loop.size * loop.side) / length];
        return [x + wide * ahead - high * aside, y + high * ahead + wide * aside];
      };
      const steps = (count: number, first: number, last: number) => Array.from({ length: count + 1 }, (_, i) => first + ((last - first) * i) / count);
      const stops = steps(PIECES, seen[0], until);
      if (loop) stops.push(...steps(LOOP_PIECES, loop.start, loop.start + loop.share).filter((t) => t > seen[0] && t < until));
      stops.sort((one, other) => one - other);
      // Both edges of the line, all the way along. Neighboring pieces share a corner, so there are no gaps.
      const edges = stops.map((t) => {
        const [x, y] = along(t);
        const [[x0, y0], [x1, y1]] = [along(t - 0.001), along(t + 0.001)];
        const long = Math.hypot(x1 - x0, y1 - y0) || 1;
        const [dx, dy] = [(-(y1 - y0) / long) * half, ((x1 - x0) / long) * half];
        return [[x - dx, y - dy], [x + dx, y + dy]] as Corners;
      });
      for (let i = 1; i < edges.length; i++) quads.add(view, box, [edges[i - 1][0], edges[i][0], edges[i][1], edges[i - 1][1]], { depth: -1, solid, hides: 0 });
    }
  }
}

/** Where a line loops the loop, if it's one that does. Always the same for the same two people. */
function loopOf([one, other]: Pair, length: number) {
  const luck = [...(one < other ? one + other : other + one)].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7);
  if ((luck % 100) / 100 >= LOOPED) return undefined;
  const size = Math.min(26, length * 0.07);
  return { size, side: luck % 2 ? 1 : -1, start: 0.25 + (luck % 7) * 0.05, share: (size * 1.6) / length };
}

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

function drawPiece(pen: Pen, color: string) {
  pen.fillStyle = "#2b2a35";
  pen.fillRect(-12, -EDGE - 2, 24, (EDGE + 2) * 2);
  pen.fillStyle = color;
  pen.fillRect(-12, -EDGE, 24, EDGE * 2);
}
