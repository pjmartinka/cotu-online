// Which freeways lead to which. Nobody lists that anywhere: where the end of one
// lies on another, at the same height and going the same way, cars can go on.
import type { Flat } from "../map/ground";
import type { Vec } from "../map/sketch/models/Shapes";
import { drawbridges } from "../map/sketch/models/bridges";
import type { FreewayPiece } from "./listedFreeways";

/** A way from one freeway onto another. */
export type Turnoff = {
  /** Meters along the first one, and along the second. */
  at: number;
  to: Freeway;
  toAt: number;
  /** The lane it leaves from or joins: -1 for the left one, 1 for the right one, 0 for either. */
  lane: -1 | 0 | 1;
};

const REACH = 12; // Meters between two that connect.
const CLIMB = 3.5; // The same, up and down.
const ALIKE = 0.8; // How much the same way they go: the cosine of the angle between them.
const AT_END = 22; // This close to its end, a turnoff counts as the end.
const GRIP = 4.2; // Sideways, in meters a second for every second.
const SLOWEST = 9;
const EASY = 2.2; // How soon they slow down for a curve.

export class Freeway {
  readonly far: number[] = [0];
  readonly length: number;
  /** The most anyone drives at each point, because of the curves ahead. */
  readonly most: number[];
  /** Along the way, in order. */
  exits: Turnoff[] = [];
  ends: Turnoff[] = [];
  /** Whether anything leads to its start. */
  isFed = false;
  readonly opens?: { bridge: string; from: number; to: number };

  constructor(readonly piece: FreewayPiece) {
    const { line } = piece;
    for (let i = 1; i < line.length; i++) this.far.push(this.far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    this.length = this.far[line.length - 1];
    this.most = line.map((_, i) => {
      const [a, b] = [Math.max(0, i - 2), Math.min(line.length - 1, i + 2)];
      if (b - a < 3) return Infinity;
      const turn = Math.abs(turnBetween(this.headings(a), this.headings(b - 1)));
      return Math.max(SLOWEST, Math.sqrt((GRIP * (this.far[b] - this.far[a])) / Math.max(0.01, turn)));
    });
    for (let i = line.length - 2; i >= 0; i--) this.most[i] = Math.min(this.most[i], Math.sqrt(this.most[i + 1] ** 2 + 2 * EASY * (this.far[i + 1] - this.far[i])));
    for (const { name, axis, opens, half } of drawbridges) {
      const on = line.flatMap((p, i) => {
        const [t, side] = axis.measure([p[0], p[1]]);
        return t > opens[0] - 5 && t < opens[1] + 5 && Math.abs(side) < half + 6 ? [this.far[i]] : [];
      });
      if (on.length) this.opens = { bridge: name, from: on[0], to: on[on.length - 1] };
    }
  }

  private headings(i: number) {
    const [a, b] = [this.piece.line[i], this.piece.line[i + 1]];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }

  /** The joint before this many meters along, and how far it is to the next, from 0 to 1. */
  index(along: number): [number, number] {
    let [low, high] = [0, this.far.length - 1];
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (this.far[middle] <= along) low = middle;
      else high = middle;
    }
    return [low, Math.min(1, Math.max(0, (along - this.far[low]) / (this.far[high] - this.far[low] || 1)))];
  }

  at(along: number): Vec {
    const [i, t] = this.index(along);
    const [a, b] = [this.piece.line[i], this.piece.line[i + 1]];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  /** Smoothed, so nobody jerks around at a joint. */
  headingAt(along: number) {
    const [a, b] = [this.at(Math.max(0, along - 6)), this.at(Math.min(this.length, along + 6))];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }

  /** Where this road is closest to a spot, if that's close enough to drive across. */
  meet(p: Vec, heading: number): { along: number; away: number } | undefined {
    let best: { along: number; away: number } | undefined;
    const { line } = this.piece;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      if (Math.abs(a[0] - p[0]) > 60 || Math.abs(a[1] - p[1]) > 60) continue;
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      if (Math.cos(Math.atan2(dy, dx) - heading) < ALIKE) continue;
      const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      const away = Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]);
      if (away > REACH || away >= (best?.away ?? Infinity) || Math.abs(a[2] + (b[2] - a[2]) * t - p[2]) > CLIMB) continue;
      best = { along: this.far[i - 1] + t * (this.far[i] - this.far[i - 1]), away };
    }
    return best;
  }

  /** How far to the right of this road a spot is. */
  sideOf(along: number, p: Vec) {
    const [x, y] = this.at(along);
    const heading = this.headingAt(along);
    return (p[1] - y) * Math.cos(heading) - (p[0] - x) * Math.sin(heading);
  }
}

export const turnBetween = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const laneOn = (side: number) => (Math.abs(side) < 1 ? 0 : side > 0 ? 1 : -1) as Turnoff["lane"];

/** Works out all the ways on, for a fresh set of freeways. */
export function connect(freeways: Freeway[]) {
  for (const road of freeways) [road.exits, road.ends, road.isFed] = [[], [], false];
  for (const road of freeways) {
    // Where its end lies on others.
    const end = road.at(road.length);
    const heading = road.headingAt(road.length);
    const found = freeways.flatMap((to) => {
      const met = to === road ? undefined : to.meet(end, heading);
      return met && to.length - met.along > 12 ? [{ to, ...met }] : [];
    });
    const closest = Math.min(...found.map(({ away }) => away));
    for (const { to, along, away } of found) {
      if (away > closest + 5) continue;
      const before = road.at(Math.max(0, road.length - 45));
      road.ends.push({ at: road.length, to, toAt: along, lane: along < AT_END ? 0 : laneOn(to.sideOf(Math.max(0, along - 45), before)) });
      if (along < AT_END) to.isFed = true;
    }
  }
  for (const to of freeways) {
    // Where its start lies on others.
    const start = to.at(0);
    const heading = to.headingAt(0);
    for (const road of freeways) {
      const met = road === to || road.ends.some((end) => end.to === to) ? undefined : road.meet(start, heading);
      if (!met || met.along < 5 || road.length - met.along < 5) continue;
      to.isFed = true;
      const after = Math.min(45, to.length);
      road.exits.push({ at: met.along, to, toAt: 0, lane: laneOn(road.sideOf(Math.min(road.length, met.along + after), to.at(after))) });
    }
  }
  for (const road of freeways) {
    road.exits.sort((a, b) => a.at - b.at);
    // Where the next road starts just before this one runs out, that's the way on.
    const last = road.exits[road.exits.length - 1];
    if (!road.ends.length && last && road.length - last.at < 60) road.ends.push(road.exits.pop()!);
  }
}

export const flat = ([x, y]: Vec): Flat => [x, y];
