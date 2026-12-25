import { MercatorCoordinate } from "maplibre-gl";

// Models are measured in meters from one fixed spot by the river: x goes east,
// y goes south, z goes up.
export const ORIGIN = MercatorCoordinate.fromLngLat([-122.6712, 45.5202]);
export const METER = ORIGIN.meterInMercatorCoordinateUnits();

export type Color = number[];
export type Vec = [number, number, number];
export type Flat = [number, number];

export function toMeters(longitude: number, latitude: number): Flat {
  const at = MercatorCoordinate.fromLngLat([longitude, latitude]);
  return [(at.x - ORIGIN.x) / METER, (at.y - ORIGIN.y) / METER];
}

export const MESH_FLOATS = 11; // position, normal, color, own-ink flag, face
export const BEAM_FLOATS = 12; // from, to, width, color, own-ink flag, face

/** Collects the solid shapes and thin beams that make up every model. */
export class Shapes {
  readonly vertices: number[] = [];
  readonly indices: number[] = [];
  readonly beams: number[] = [];
  private face = 1;

  color: Color = [1, 1, 1];
  /** Outline in a darker shade of the model's own color, not in black ink. */
  ownInk = false;

  /** Everything added until the next call shares one outline. */
  newPart() {
    this.face++;
  }

  beam(from: Vec, to: Vec, width: number) {
    this.beams.push(...from, ...to, width, ...this.color, this.ownInk ? 1 : 0, this.face);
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
      this.vertices.push(...p, n[0] / length, n[1] / length, n[2] / length, ...this.color, this.ownInk ? 1 : 0, this.face);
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
    this.newPart();
    const at = (i: number, [radius, height]: Flat): Vec => {
      const angle = (i / sides) * Math.PI * 2;
      return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, height];
    };
    for (let level = 1; level < profile.length; level++) {
      const low = profile[level - 1];
      const high = profile[level];
      for (let i = 0; i < sides; i++) this.polygon([at(i, high), at(i + 1, high), at(i + 1, low), at(i, low)]);
    }
  }
}

/** Lets a model be described along a line on the ground instead of by compass. */
export class Axis {
  readonly length: number;
  private readonly along: Flat;

  constructor(
    private readonly start: Flat,
    end: Flat,
  ) {
    this.length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    this.along = [(end[0] - start[0]) / this.length, (end[1] - start[1]) / this.length];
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
