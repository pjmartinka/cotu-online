// Gable and hip roofs for houses, worked out from each house's outline.
import { type Point, type Vertices, faceNumber } from "./buildTile";

/** The "look" of a sloping roof. See the building shader. */
const PITCHED = 100;

// The kinds that scripts/update-roofs.mjs sorts houses into.
const KINDS = [
  { pitch: 0.8, hip: false },
  { pitch: 0.62, hip: true },
  { pitch: 0.42, hip: false },
  { pitch: 0.38, hip: true },
];
const EAVE_METERS = 0.7;
const TALLEST_RISE_METERS = 6;
/** Outlines less full than this don't pass for a rectangle, or for two. */
const FULL = 0.76;
const LARGEST_SQUARE_METERS = 480;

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

/** Adds a sloping roof. Says no if the building's shape doesn't suit one. */
export function addPitchedRoof(
  polygon: Point[][],
  kind: number,
  top: number,
  unit: number,
  id: number,
  partStart: number,
  out: Vertices,
  indices: number[],
): boolean {
  if (polygon.length > 1) return false;
  const ring = polygon[0].slice(0, -1);
  // Turn the outline so its longest wall lies flat.
  let [longest, cos, sin, area] = [0, 1, 0, 0];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    area += (a.x * b.y - b.x * a.y) / 2;
    if (length > longest) [longest, cos, sin] = [length, (b.x - a.x) / length, (b.y - a.y) / length];
  });
  area = Math.abs(area);
  if (area * unit * unit > LARGEST_SQUARE_METERS) return false;
  const boxes = split(ring.map(({ x, y }) => ({ x: x * cos + y * sin, y: y * cos - x * sin })), area);
  if (!boxes) return false;

  const { pitch, hip } = KINDS[kind];
  const eave = EAVE_METERS / unit;
  let part = partStart;

  for (const box of boxes) {
    // From here on, "along" follows the ridge and "aside" goes down the slopes.
    const flip = box.v1 - box.v0 > box.u1 - box.u0;
    const [a0, a1, s0, s1] = flip ? [box.v0, box.v1, box.u0, box.u1] : [box.u0, box.u1, box.v0, box.v1];
    const half = (s1 - s0) / 2;
    const middle = (s0 + s1) / 2;
    const rise = Math.max(4, Math.min(half * unit * pitch, TALLEST_RISE_METERS) * 10);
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
      const before = out.look;
      out.look = look;
      const number = faceNumber(id, part++);
      const first = out.count;
      for (const [along, aside, z] of corners) {
        const [x, y] = turn(along, aside);
        out.add(Math.round(x), Math.round(y), z, (look ? 0 : aside - s0) * unit * 10, look ? ridge : top, number, Math.round(nx * 127), Math.round(ny * 127), id & 255);
      }
      for (let i = 2; i < corners.length; i++) indices.push(first, first + i - 1, first + i);
      out.look = before;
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
        face([[end, s0, top], [end, s1, top], [end, middle, ridge]], [way, 0], 0);
      }
    }
  }
  return true;
}
