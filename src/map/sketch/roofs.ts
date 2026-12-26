// Gable and hip roofs for houses, worked out from each house's outline.
import { type Point, type Vertices, faceNumber } from "./buildTile";

/** The "look" of a sloping roof, and of the walls of houses and churches. See the building shader. */
const PITCHED = 100;
export const HOUSE = 90;
export const CHAPEL = 91;

// The kinds that scripts/update-roofs.mjs sorts houses into, and churches.
export const CHURCH = 4;
const KINDS = [
  { pitch: 0.8, hip: false },
  { pitch: 0.62, hip: true },
  { pitch: 0.42, hip: false },
  { pitch: 0.38, hip: true },
  { pitch: 1.05, hip: false },
];
const EAVE_METERS = 0.7;
const TALLEST_RISE_METERS = 6;
/** The most of a building's height that can be roof. */
const MOST_ROOF = 0.46;
/** Outlines less full than this don't pass for a rectangle, or for two. */
const FULL = 0.76;
const LARGEST_SQUARE_METERS = 480;
const LARGEST_CHURCH_SQUARE_METERS = 1500;

/** Which kind of roof the city's records suggest for the building around a spot. */
export class RoofList {
  private readonly cells = new Map<number, { x: number; y: number; kind: number }[]>();
  private static readonly CELL = 32;
  /** About 4 meters, since the two maps don't agree to the inch. */
  private static readonly REACH = 10;

  constructor(packed: Uint32Array) {
    for (const roof of packed) {
      const spot = { x: (roof >>> 15) - 512, y: ((roof >>> 2) & 8191) - 512, kind: roof & 3 };
      const key = this.key(spot.x, spot.y);
      const cell = this.cells.get(key);
      if (cell) cell.push(spot);
      else this.cells.set(key, [spot]);
    }
  }

  private key(x: number, y: number) {
    return Math.floor(x / RoofList.CELL) * 1000 + Math.floor(y / RoofList.CELL);
  }

  near(x: number, y: number): number | undefined {
    let kind: number | undefined;
    let closest = RoofList.REACH;
    for (const dx of [-1, 0, 1]) {
      for (const dy of [-1, 0, 1]) {
        for (const spot of this.cells.get(this.key(x + dx * RoofList.CELL, y + dy * RoofList.CELL)) ?? []) {
          const distance = Math.hypot(spot.x - x, spot.y - y);
          if (distance < closest) [closest, kind] = [distance, spot.kind];
        }
      }
    }
    return kind;
  }
}

type Box = { u0: number; u1: number; v0: number; v1: number };
const areaOf = ({ u0, u1, v0, v1 }: Box) => Math.max(0, u1 - u0) * Math.max(0, v1 - v0);

function boxAround(points: Point[]): Box {
  const us = points.map((p) => p.x);
  const vs = points.map((p) => p.y);
  return { u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs) };
}

/** The part of an outline on one side of a line across it. */
function cut(points: Point[], axis: "x" | "y", at: number, keepLess: boolean): Point[] {
  const inside = (p: Point) => (keepLess ? p[axis] <= at : p[axis] >= at);
  return points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length];
    const kept = inside(a) ? [a] : [];
    if (inside(a) !== inside(b)) {
      const t = (at - a[axis]) / (b[axis] - a[axis]);
      kept.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
    return kept;
  });
}

/** One rectangle that fits the outline, or the best two for an L or a T. */
function split(points: Point[], area: number): Box[] | undefined {
  const whole = boxAround(points);
  if (area / areaOf(whole) > FULL) return [whole];
  let best: Box[] | undefined;
  let smallest = area / FULL;
  for (const axis of ["x", "y"] as const) {
    for (const corner of points) {
      const halves = [true, false].map((less) => cut(points, axis, corner[axis], less));
      if (halves.some((half) => half.length < 3)) continue;
      const boxes = halves.map(boxAround);
      const covered = areaOf(boxes[0]) + areaOf(boxes[1]);
      if (covered < smallest) [smallest, best] = [covered, boxes];
    }
  }
  return best;
}

/** Heights are in decimeters, like the map tiles' corners. */
export type Roof = {
  boxes: Box[];
  cos: number;
  sin: number;
  pitch: number;
  hip: boolean;
  /** Where the walls end and the roof begins. */
  walls: number;
  tallestRise: number;
};

/** The size of an outline, in the tile's own units. */
export function areaInside(ring: Point[]) {
  let twice = 0;
  for (let i = 1; i < ring.length; i++) twice += ring[i - 1].x * ring[i].y - ring[i].x * ring[i - 1].y;
  return Math.abs(twice) / 2;
}

// Some heights on record belong to the tree next door, or to a steeple.
function believable(top: number, squareMeters: number, narrow: number, church: boolean) {
  const most = church ? narrow + 2 : squareMeters < 45 ? 4.8 : squareMeters < 80 ? 8 : 12;
  return Math.min(top, most * 10);
}

/** Works out a sloping roof whose peak is at `top`. Finds none if the building's shape doesn't suit one. */
export function fitRoof(polygon: Point[][], kind: number, top: number, unit: number): Roof | undefined {
  if (polygon.length > 1) return undefined;
  const church = kind === CHURCH;
  const area = areaInside(polygon[0]);
  const squareMeters = area * unit * unit;
  if (squareMeters > (church ? LARGEST_CHURCH_SQUARE_METERS : LARGEST_SQUARE_METERS)) return undefined;
  const ring = polygon[0].slice(0, -1);
  // Turn the outline so its longest wall lies flat.
  let [longest, cos, sin] = [0, 1, 0];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length > longest) [longest, cos, sin] = [length, (b.x - a.x) / length, (b.y - a.y) / length];
  });
  const boxes = split(ring.map(({ x, y }) => ({ x: x * cos + y * sin, y: y * cos - x * sin })), area);
  if (!boxes) return undefined;

  const { pitch, hip } = KINDS[kind];
  const narrow = Math.max(...boxes.map(({ u0, u1, v0, v1 }) => Math.min(u1 - u0, v1 - v0))) * unit;
  const peak = believable(top, squareMeters, narrow, church);
  const tallestRise = Math.max(4, Math.min((narrow / 2) * pitch * 10, (church ? 1.6 : 1) * TALLEST_RISE_METERS * 10, peak * MOST_ROOF));
  return { boxes, cos, sin, pitch, hip, walls: Math.round(peak - tallestRise), tallestRise };
}

export function addRoof({ boxes, cos, sin, pitch, hip, walls: top, tallestRise }: Roof, unit: number, id: number, partStart: number, out: Vertices, indices: number[]) {
  const eave = EAVE_METERS / unit;
  // The ends match the walls below them.
  const wall = out.look;
  let part = partStart;

  for (const box of boxes) {
    // From here on, "along" follows the ridge and "aside" goes down the slopes.
    const flip = box.v1 - box.v0 > box.u1 - box.u0;
    const [a0, a1, s0, s1] = flip ? [box.v0, box.v1, box.u0, box.u1] : [box.u0, box.u1, box.v0, box.v1];
    const half = (s1 - s0) / 2;
    const middle = (s0 + s1) / 2;
    const rise = Math.max(4, Math.min(half * unit * pitch * 10, tallestRise));
    const ridge = Math.round(top + rise);
    const low = Math.max(0, Math.round(top - (rise * eave) / half));
    // A square house gets a point instead of a ridge.
    const inset = hip ? Math.min(half, (a1 - a0) / 2) : -eave;

    type Corner = [along: number, aside: number, z: number];
    const face = (corners: Corner[], towards: [number, number], look: number) => {
      const turn = (along: number, aside: number): [number, number] => {
        const [u, v] = flip ? [aside, along] : [along, aside];
        return [u * cos - v * sin, u * sin + v * cos];
      };
      const [nx, ny] = turn(...towards);
      out.look = look;
      const number = faceNumber(id, part++);
      const first = out.count;
      for (const [along, aside, z] of corners) {
        const [x, y] = turn(along, aside);
        out.add(Math.round(x), Math.round(y), z, (look === PITCHED ? 0 : aside - s0) * unit * 10, look === PITCHED ? ridge : top, number, Math.round(nx * 127), Math.round(ny * 127), id & 255);
      }
      for (let i = 2; i < corners.length; i++) indices.push(first, first + i - 1, first + i);
    };

    const [e0, e1, r0, r1] = [a0 - eave, a1 + eave, a0 + inset, a1 - inset];
    for (const way of [-1, 1]) {
      const edge = middle + way * (half + eave);
      face([[e0, edge, low], [e1, edge, low], [r1, middle, ridge], [r0, middle, ridge]], [0, way], PITCHED);
    }
    for (const way of [-1, 1]) {
      if (hip) {
        const [end, peak] = way < 0 ? [e0, r0] : [e1, r1];
        face([[end, s0 - eave, low], [end, s1 + eave, low], [peak, middle, ridge]], [way, 0], PITCHED);
      } else {
        const end = way < 0 ? a0 : a1;
        face([[end, s0, top], [end, s1, top], [end, middle, ridge]], [way, 0], wall);
      }
    }
  }
}
