// Where the roads meet the ends of a bridge. The map's lines stop a little
// short of our straight bridges or run past their ends, and are narrower than
// their decks. Here they're cut or stretched to fit, and share the width.
import { ease } from "../../../traffic/Path";
import type { Flat } from "../../ground";
import { type RaisedRoad, far } from "./raisedRoads";
import type { Axis, Vec } from "./Shapes";

export type Deck = { axis: Axis; span: Flat; half: number; /** Two bridges side by side, so there's no shared deck to fill. */ twin?: boolean };

const REACH = 16; // How far from the end of a bridge a road can stop and still be meant to meet it.
const FLARE = 45; // Meters over which a road goes from its share of the deck to its own width.
const TOUCHING = 2.5;

/** Roads that the map data has in pieces, or twice where its squares overlap, as whole ones. */
export function wholeRoads(roads: RaisedRoad[]): RaisedRoad[] {
  const whole: RaisedRoad[] = [];
  const near = (a: Vec, b: Vec) => far(a, b) < TOUCHING;
  for (const road of [...roads].sort((a, b) => b.line.length - a.line.length)) {
    if (!whole.some((other) => road.line.every((p, i) => other.line.some((q, j) => near(p, q) || (i > 0 && i < road.line.length - 1 && j > 0 && between(other.line[j - 1], q, p)))))) whole.push(road);
  }
  for (let joined = true; joined; ) {
    joined = false;
    for (const a of whole) {
      const end = a.line[a.line.length - 1];
      const next = whole.filter((b) => b !== a && b.width === a.width && near(b.line[0], end) && straightOn(a.line, b.line));
      if (next.length !== 1) continue;
      whole.splice(whole.indexOf(next[0]), 1);
      a.line = [...a.line, ...next[0].line.slice(1)];
      joined = true;
      break;
    }
  }
  return whole;
}

function between(a: Vec, b: Vec, p: Vec) {
  return far(a, p) + far(p, b) < far(a, b) + 0.3;
}

function straightOn(a: Vec[], b: Vec[]) {
  const [[ax, ay], [bx, by]] = [a.slice(-2), b.slice(0, 2)].map(([p, q]) => [q[0] - p[0], q[1] - p[1]]);
  return ax * bx + ay * by > 0.8 * Math.hypot(ax, ay) * Math.hypot(bx, by);
}

type End = { road: RaisedRoad; first: boolean; low: number; high: number; ahead: number };

/** Makes every road that leads to a bridge start right at the end of its deck. */
export function meetDeck(roads: RaisedRoad[], { axis, span, half, twin }: Deck) {
  span.forEach((at, which) => {
    const way = which ? 1 : -1;
    const out = (p: Vec) => (axis.measure([p[0], p[1]])[0] - at) * way;
    const sideOf = (p: Vec) => axis.measure([p[0], p[1]])[1];
    const ends: End[] = [];
    for (const road of roads) {
      for (const first of [true, false]) {
        // As seen from the bridge.
        const line = first ? [...road.line] : [...road.line].reverse();
        if (line.length < 2 || Math.abs(out(line[0])) > REACH || line[0][2] < 1) continue;
        while (line.length > 2 && out(line[1]) <= 1) line.shift();
        const [a, b] = line;
        if (out(b) <= out(a) || out(b) <= 0) continue;
        const cut = Math.max(0, -out(a) / (out(b) - out(a)));
        const side = sideOf(a) + (sideOf(b) - sideOf(a)) * cut;
        if (Math.abs(side) > half + road.width / 2) continue;
        const start = axis.at(at, side, a[2]);
        if (out(a) > 0) line.unshift(start);
        else line[0] = start;
        road.line = first ? line : line.reverse();
        // Whichever is farther to one side a little way out gets that side of the deck.
        const ahead = sideOf((first ? road.line : [...road.line].reverse()).find((p) => out(p) > 25) ?? road.line[first ? road.line.length - 1 : 0]);
        ends.push({ road, first, low: side - road.width / 2, high: side + road.width / 2, ahead });
      }
    }
    const levels = new Set(ends.map((end) => heightOf(end)));
    for (const level of levels) if (!twin) share(ends.filter((end) => heightOf(end) === level), axis, at, half);
  });
}

const heightOf = ({ road, first }: End) => Math.round((first ? road.line[0] : road.line[road.line.length - 1])[2]);

/** Splits the end of a deck between the roads that lead to it, so there are no gaps and no loose corners. */
function share(ends: End[], axis: Axis, at: number, half: number) {
  // Roads that start out as one get the same piece.
  const pieces: { low: number; high: number; ahead: number; ends: End[] }[] = [];
  for (const end of [...ends].sort((a, b) => a.ahead - b.ahead)) {
    const same = pieces.find((piece) => Math.abs(piece.ahead - end.ahead) < TOUCHING && Math.abs(piece.low + piece.high - end.low - end.high) < TOUCHING * 2);
    if (same) Object.assign(same, { low: Math.min(same.low, end.low), high: Math.max(same.high, end.high), ends: [...same.ends, end] });
    else pieces.push({ low: end.low, high: end.high, ahead: end.ahead, ends: [end] });
  }
  const borders = [-half, ...pieces.slice(1).map((piece, i) => Math.min(half, Math.max(-half, (pieces[i].high + piece.low) / 2))), half];
  pieces.forEach((piece, k) => {
    const [low, high] = [borders[k], borders[k + 1]];
    for (const { road, first, low: ownLow, high: ownHigh } of piece.ends) {
      const { line, width } = road;
      const count = line.length;
      road.meets ??= [];
      let gone = 0;
      for (let n = 0; n < count; n++) {
        const i = first ? n : count - 1 - n;
        if (n) gone += far(line[i], line[first ? i - 1 : i + 1]);
        if (gone > FLARE) break;
        const near = 1 - ease(gone / FLARE);
        const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(count - 1, i + 1)]];
        const long = far(a, b) || 1;
        // Whether the road's right is also the bridge's.
        const along = (b[0] - a[0]) * Math.cos(axis.heading) + (b[1] - a[1]) * Math.sin(axis.heading) > 0;
        const across: Flat = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
        const edge = (side: number): Flat => [line[i][0] + across[0] * side, line[i][1] + across[1] * side];
        const [atLow, atHigh] = [axis.at(at, low, 0), axis.at(at, high, 0)].map(([x, y]): Flat => [x, y]);
        const [moreLow, moreHigh] = [(ownLow - low) * near, (high - ownHigh) * near];
        const [left, right] = along ? [-width / 2 - moreLow, width / 2 + moreHigh] : [-width / 2 - moreHigh, width / 2 + moreLow];
        road.meets[i] = n ? { left: edge(left), right: edge(right), near } : along ? { left: atLow, right: atHigh, near } : { left: atHigh, right: atLow, near };
      }
    }
  });
}
