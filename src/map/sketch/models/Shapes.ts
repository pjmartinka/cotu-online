import type { Flat } from "../../ground";

export type Color = number[];
export type Vec = [number, number, number];

export const MESH_FLOATS = 12; // position, normal, color, own-ink flag, face, move
export const BEAM_FLOATS = 13; // from, to, width, color, own-ink flag, face, move

/** A piece of a drawbridge that moves by itself. */
export type Move = {
  bridge: string;
  spot: Flat;
  /** How it's moved, as a matrix, when the bridge is this far open: from 0 to 1. */
  at: (open: number) => number[];
};

/** Collects the solid shapes and thin beams that make up every model. */
export class Shapes {
  readonly vertices: number[] = [];
  readonly indices: number[] = [];
  readonly beams: number[] = [];
  readonly moves: Move[] = [];
  private face = 1;
  private move = 0;

  color: Color = [1, 1, 1];
  /** Outline in a darker shade of the model's own color, not in black ink. */
  ownInk = false;

  /** Everything added until the next call shares one outline. */
  newPart() {
    this.face++;
  }

  /** Everything `draw` adds moves together. */
  moving(move: Move, draw: () => void) {
    this.move = this.moves.push(move);
    draw();
    this.move = 0;
  }

  beam(from: Vec, to: Vec, width: number) {
    this.beams.push(...from, ...to, width, ...this.color, this.ownInk ? 1 : 0, this.face, this.move);
  }

  polygon(points: Vec[], ownFace = false) {
    if (ownFace) this.face++;
    const [a, b, c] = points;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(n[0], n[1], n[2]) || 1;
    const first = this.vertices.length / MESH_FLOATS;
    for (const p of points) {
      this.vertices.push(...p, n[0] / length, n[1] / length, n[2] / length, ...this.color, this.ownInk ? 1 : 0, this.face, this.move);
    }
    for (let i = 2; i < points.length; i++) this.indices.push(first, first + i - 1, first + i);
  }

  /** A straight-sided block with this outline, listed clockwise seen from above. */
  prism(outline: Flat[], bottom: number, top: number, topScale = 1, eachSide = true) {
    const cx = outline.reduce((sum, p) => sum + p[0], 0) / outline.length;
    const cy = outline.reduce((sum, p) => sum + p[1], 0) / outline.length;
    const upper = outline.map(([x, y]): Vec => [cx + (x - cx) * topScale, cy + (y - cy) * topScale, top]);
    const lower = outline.map(([x, y]): Vec => [x, y, bottom]);
    this.newPart();
    outline.forEach((_, i) => {
      const j = (i + 1) % outline.length;
      this.polygon([upper[i], upper[j], lower[j], lower[i]], eachSide && i > 0);
    });
    if (topScale > 0.02) this.polygon(upper, true);
  }

  /** A shape turned on a wheel: pairs of radius and height, bottom to top. */
  turned([x, y]: Flat, profile: Flat[], sides = 20) {
    this.loft(
      profile.map(([radius, height]) =>
        Array.from({ length: sides }, (_, i): Vec => {
          const angle = (i / sides) * Math.PI * 2;
          return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, height];
        }),
      ),
    );
  }

  /** One smooth skin over a stack of rings, bottom to top, each clockwise seen from above. */
  loft(rings: Vec[][]) {
    this.newPart();
    for (let level = 1; level < rings.length; level++) {
      const low = rings[level - 1];
      const high = rings[level];
      for (let i = 0; i < low.length; i++) {
        const j = (i + 1) % low.length;
        this.polygon([high[i], high[j], low[j], low[i]]);
      }
    }
  }
}

/** Lets a model be described along a line on the ground instead of by compass. */
export class Axis {
  readonly length: number;
  /** Which way it runs, in turns of the map: 0 is east, a quarter turn is south. */
  readonly heading: number;
  private readonly along: Flat;

  constructor(
    private readonly start: Flat,
    end: Flat,
  ) {
    this.length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    this.heading = Math.atan2(end[1] - start[1], end[0] - start[0]);
    this.along = [Math.cos(this.heading), Math.sin(this.heading)];
  }

  /** `t` meters along, `side` meters to the right, `z` meters up. */
  at(t: number, side: number, z: number): Vec {
    const [ax, ay] = this.along;
    return [this.start[0] + ax * t - ay * side, this.start[1] + ay * t + ax * side, z];
  }

  /** The reverse: how far along and to the side a spot is. */
  measure([x, y]: Flat): Flat {
    const dx = x - this.start[0];
    const dy = y - this.start[1];
    const [ax, ay] = this.along;
    return [dx * ax + dy * ay, -dx * ay + dy * ax];
  }
}

/** A rectangle in an axis's own terms, listed the way `prism` wants it. */
export function outline(line: Axis, t0: number, t1: number, s0: number, s1: number): Flat[] {
  return ([[t0, s0], [t1, s0], [t1, s1], [t0, s1]] as Flat[]).map(([t, side]) => line.at(t, side, 0).slice(0, 2) as Flat);
}

/** A dark window or door lying on a wall that runs along an axis. */
export function pane(shapes: Shapes, line: Axis, t: number, wide: number, side: number, low: number, high: number) {
  const r = wide / 2;
  shapes.polygon([line.at(t - r, side, high), line.at(t + r, side, high), line.at(t + r, side, low), line.at(t - r, side, low)], true);
}
