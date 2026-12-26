import type { Flat } from "../map/ground";

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** From 0 to 1, starting and stopping gently. */
export const ease = (t: number) => {
  const part = Math.min(1, Math.max(0, t));
  return part * part * (3 - 2 * part);
};

/** The shortest way round from one heading to another. */
export const turnBetween = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** A line along the ground that can be asked for the spot so many meters along. */
export class Path {
  readonly points: Flat[];
  readonly far: number[] = [0];
  /** The heading of the part before each point. It keeps counting past a full turn, so it never jumps. */
  private readonly headings: number[] = [0];
  /** All the headings up to each point added up, meter by meter. */
  private readonly turned: number[] = [0];

  constructor(line: Flat[]) {
    this.points = line.filter(([x, y], i) => !i || Math.hypot(x - line[i - 1][0], y - line[i - 1][1]) > 0);
    for (let i = 1; i < this.points.length; i++) {
      const [a, b] = [this.points[i - 1], this.points[i]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const before = this.headings[i - 1];
      const heading = before + turnBetween(before, Math.atan2(b[1] - a[1], b[0] - a[0]));
      this.far.push(this.far[i - 1] + long);
      this.headings.push(heading);
      this.turned.push(this.turned[i - 1] + heading * long);
    }
  }

  get length() {
    return this.far[this.far.length - 1];
  }

  at(meters: number): { x: number; y: number; turned: number } {
    let i = this.far.findIndex((far) => far > meters);
    if (i < 1) i = meters <= 0 ? 1 : this.far.length - 1;
    const [a, b] = [this.points[i - 1], this.points[i]];
    const t = (meters - this.far[i - 1]) / (this.far[i] - this.far[i - 1]);
    return { x: mix(a[0], b[0], t), y: mix(a[1], b[1], t), turned: mix(this.turned[i - 1], this.turned[i], t) };
  }

  /**
   * Where something with wheels at both ends would be. They reach this far ahead
   * and behind, so corners come out round, even where a route doubles back.
   */
  ride(meters: number, reach: number) {
    const [from, to] = [Math.max(0, meters - reach), Math.min(this.length, meters + reach)];
    const [a, b] = [this.at(from), this.at(to)];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, heading: (b.turned - a.turned) / (to - from) };
  }

  /** How far along the closest spot is, and how far away. */
  nearest([x, y]: Flat): { along: number; away: number } {
    let best = { along: 0, away: Infinity };
    for (let i = 1; i < this.points.length; i++) {
      const [a, b] = [this.points[i - 1], this.points[i]];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const long = this.far[i] - this.far[i - 1];
      const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / long ** 2));
      const away = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
      if (away < best.away) best = { along: this.far[i - 1] + t * long, away };
    }
    return best;
  }
}

/** Out and back along a path, keeping to the right-hand side, with a U-turn at each end. */
export function shuttle(path: Path, meters: number, side: number, reach: number) {
  const { length } = path;
  const there = meters % (length * 2);
  const { x, y, heading } = path.ride(there > length ? length * 2 - there : there, reach);
  const turned = (past: number) => ease((past + reach) / (reach * 2));
  const start = there < length ? there : there - length * 2;
  const way = heading + Math.PI * (start < reach && start > -reach ? 1 + turned(start) : turned(there - length));
  return { x: x - Math.sin(way) * side, y: y + Math.cos(way) * side, heading: way };
}
