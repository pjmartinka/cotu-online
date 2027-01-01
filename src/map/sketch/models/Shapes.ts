import type { Flat } from "../../ground";

export type Color = number[];
export type Vec = [number, number, number];

export const MESH_FLOATS = 13; // position, normal, color, look, face, move, how far along the wall
export const BEAM_FLOATS = 13; // from, to, width, color, own-ink flag, face, move

/** A piece of a drawbridge that moves by itself. */
export type Move = {
  bridge: string;
  spot: Flat;
  /** How it's moved, as a matrix, when the bridge is this far open: from 0 to 1. */
  at: (open: number) => number[];
};

type Windows = { /** Meters from one window to the next, along the wall and up. */ every: Flat; /** How much of that is glass. */ open: Flat; /** Two shades, mostly the first. */ glass: [string, string] };
/** Rows of windows for the walls of a model, drawn by the shader so they stay soft from far away. */
export const windowKinds = {
  twelveWest: { every: [2.5, 3.9], open: [0.86, 0.78], glass: ["#5f93a6", "#35677d"] },
  elevenWest: { every: [3.05, 3.9], open: [0.8, 0.7], glass: ["#232a39", "#3b4c63"] },
  elevenWestBase: { every: [30, 3.9], open: [1, 0.6], glass: ["#1f2532", "#1f2532"] },
  stateOffice: { every: [3.6, 4.1], open: [0.42, 0.46], glass: ["#565f6e", "#565f6e"] },
  stateOfficeBay: { every: [30, 4.1], open: [1, 0.56], glass: ["#454e5e", "#454e5e"] },
  bonneville: { every: [3.4, 4.3], open: [0.84, 0.56], glass: ["#4d5866", "#66727f"] },
  metallicPink: { every: [3.04, 3.8], open: [0.74, 0.64], glass: ["#a9697a", "#dfb6c4"] },
  bronze: { every: [1.75, 3.8], open: [0.86, 0.84], glass: ["#6a3f45", "#8f5d5c"] },
  frosted: { every: [1.75, 60], open: [0.88, 1], glass: ["#cfe6e8", "#c0dde1"] },
  lobby: { every: [2.4, 60], open: [0.88, 1], glass: ["#97bcc3", "#d9dcc0"] },
  garage: { every: [30, 3.4], open: [1, 0.46], glass: ["#7c7a80", "#7c7a80"] },
  screen: { every: [1.4, 1.4], open: [0.5, 0.5], glass: ["#c4c6cb", "#d5d7da"] },
  montgomery: { every: [6.19, 4.1], open: [0.8, 0.7], glass: ["#b9c1c7", "#9ea8b1"] },
  dairy: { every: [1.7, 4.6], open: [0.84, 0.56], glass: ["#39424f", "#54697c"] },
  school: { every: [2.5, 4.9], open: [0.58, 0.68], glass: ["#eef1f0", "#c9d6de"] },
  schoolNew: { every: [2.8, 4.6], open: [0.66, 0.5], glass: ["#667482", "#8796a3"] },
  pioneer: { every: [4.05, 4.7], open: [0.4, 0.62], glass: ["#565f6e", "#6c7684"] },
  pioneerPlace: { every: [5.1, 5.3], open: [0.74, 0.62], glass: ["#7f9fb0", "#5d7f93"] },
  rotunda: { every: [6.6, 5.8], open: [0.5, 0.5], glass: ["#5d6674", "#748494"] },
  lattice: { every: [1.25, 60], open: [0.68, 1], glass: ["#6b4644", "#7d5650"] },
  shoji: { every: [1.9, 60], open: [0.84, 1], glass: ["#fbf6e8", "#f1e9d3"] },
  cedar: { every: [2.7, 3.1], open: [0.6, 0.68], glass: ["#7d8f92", "#5f7278"] },
  ribbed: { every: [1.1, 60], open: [0.5, 1], glass: ["#34435a", "#2c3a50"] },
  boards: { every: [0.95, 90], open: [0.14, 1], glass: ["#d6cbc2", "#d6cbc2"] },
  jackson: { every: [3.9, 3.7], open: [0.44, 0.56], glass: ["#566071", "#8c98a3"] },
  seaGreen: { every: [6.14, 3.85], open: [0.86, 0.74], glass: ["#8fdccd", "#68bdb3"] },
  classroom: { every: [3.6, 5.5], open: [0.68, 0.5], glass: ["#5f7480", "#8ea4ad"] },
} satisfies Record<string, Windows>;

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

  /** What the sides of a `prism` have on them. */
  windows?: keyof typeof windowKinds;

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

  /** `along` is for windows. Below 0, it's how far a road has faded into the street, down to -1. `colors` is for one that changes from corner to corner. */
  polygon(points: Vec[], ownFace = false, along?: number[], colors?: Color[]) {
    if (ownFace) this.face++;
    const [a, b, c] = points;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(n[0], n[1], n[2]) || 1;
    const first = this.vertices.length / MESH_FLOATS;
    // 0 is outlined in black ink, 1 in its own color, and the rest have windows.
    const look = along && this.windows ? Object.keys(windowKinds).indexOf(this.windows) + 2 : this.ownInk ? 1 : 0;
    points.forEach((p, i) => {
      this.vertices.push(...p, n[0] / length, n[1] / length, n[2] / length, ...(colors?.[i] ?? this.color), look, this.face, this.move, along?.[i] ?? 0);
    });
    for (let i = 2; i < points.length; i++) this.indices.push(first, first + i - 1, first + i);
  }

  /** A straight-sided block with this outline, listed clockwise seen from above. */
  prism(outline: Flat[], bottom: number, top: number, topScale = 1, eachSide = true) {
    const cx = outline.reduce((sum, p) => sum + p[0], 0) / outline.length;
    const cy = outline.reduce((sum, p) => sum + p[1], 0) / outline.length;
    const upper = outline.map(([x, y]): Vec => [cx + (x - cx) * topScale, cy + (y - cy) * topScale, top]);
    const lower = outline.map(([x, y]): Vec => [x, y, bottom]);
    this.newPart();
    let along = 0;
    outline.forEach(([x, y], i) => {
      const j = (i + 1) % outline.length;
      const end = along + Math.hypot(outline[j][0] - x, outline[j][1] - y);
      this.polygon([upper[i], upper[j], lower[j], lower[i]], eachSide && i > 0, [along, end, end, along]);
      along = end;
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
