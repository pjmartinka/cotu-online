// Turns one square of raw map data into shapes the graphics card can draw:
// walls and roofs for every building, and a spot for every tree.
import { VectorTile, type VectorTileFeature, classifyRings } from "@mapbox/vector-tile";
import earcut from "earcut";
import { PbfReader } from "pbf";
import { type LngLat, fromMeters, toWorld } from "../ground";
import { CHAPEL, CHURCH, HOUSE, RoofList, addRoof, areaInside, fitRoof } from "./roofs";
import { clearings, facades, planted, replaced } from "./models/landmarks";
import { underRoads } from "./models/raisedRoads";

export type TileAddress = { z: number; x: number; y: number };

export type TileShapes = {
  /** Interleaved building corners, VERTEX_BYTES each. See the layout below. */
  vertices: ArrayBuffer;
  indices: Uint32Array;
  /** Four numbers per tree: x, y, height in decimeters, random seed plus 256 times its color. */
  trees: Int16Array;
};

// Layout of one building corner:
//   int16 x, y        position in the tile (0 to 4096)
//   uint16 z          height above ground, decimeters
//   uint16 along      distance along the wall, decimeters
//   uint16 top        height of the whole building, decimeters
//   uint16 face       number shared by all corners of one flat face
//   int8 nx, ny       direction the wall faces; 0, 0 for roofs
//   uint8 seed        random number, the same for the whole building
//   uint8 look        which landmark facade to use, 0 for none. Houses and sloping roofs have their own
//   uint8 r, g, b, a  the real color, if a is not 0
export const VERTEX_BYTES = 20;
export const EXTENT = 4096;

/** For buildings of unknown height, which is all of them in the squares for zoom 13. */
export const DEFAULT_HEIGHT_METERS = 5;
/** Up to this tall and this large, a building is drawn like a house. */
const SMALL_METERS = 12;
const SMALL_SQUARE_METERS = 260;
const CORNER_COS = Math.cos((25 * Math.PI) / 180);
const PORTLAND_LATITUDE_COS = Math.cos((45.52 * Math.PI) / 180);

export type Point = { x: number; y: number };

function hash(a: number, b: number): number {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}

export class Vertices {
  private buffer = new ArrayBuffer(1 << 20);
  private view = new DataView(this.buffer);
  count = 0;
  look = 0;
  /** Real color as 0xrrggbb, or -1. */
  real = -1;

  add(x: number, y: number, z: number, along: number, top: number, face: number, nx: number, ny: number, seed: number) {
    let at = this.count * VERTEX_BYTES;
    if (at + VERTEX_BYTES > this.buffer.byteLength) {
      const bigger = new ArrayBuffer(this.buffer.byteLength * 2);
      new Uint8Array(bigger).set(new Uint8Array(this.buffer));
      this.buffer = bigger;
      this.view = new DataView(bigger);
    }
    const v = this.view;
    v.setInt16(at, x, true);
    v.setInt16((at += 2), y, true);
    v.setUint16((at += 2), z, true);
    v.setUint16((at += 2), along, true);
    v.setUint16((at += 2), top, true);
    v.setUint16((at += 2), face, true);
    v.setInt8((at += 2), nx);
    v.setInt8(at + 1, ny);
    v.setUint8(at + 2, seed);
    v.setUint8(at + 3, this.look);
    v.setUint32(at + 4, this.real < 0 ? 0 : ((this.real << 8) | 255) >>> 0);
    return this.count++;
  }

  finish() {
    return this.buffer.slice(0, this.count * VERTEX_BYTES);
  }
}

function metersPerUnit(z: number) {
  return (40075016.7 * PORTLAND_LATITUDE_COS) / 2 ** z / EXTENT;
}

export function faceNumber(seed: number, part: number) {
  // Zero means "no building here", so it is never used for a face.
  return 1 + (hash(seed, part) % 65535);
}

function addWalls(ring: Point[], base: number, top: number, unit: number, id: number, partStart: number, out: Vertices, indices: number[]) {
  const points = ring.slice(0, -1).filter((p, i, all) => {
    const next = all[(i + 1) % all.length];
    return p.x !== next.x || p.y !== next.y;
  });
  const n = points.length;
  if (n < 3) return partStart;

  const sides = points.map((a, i) => {
    const b = points[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    return { a, b, length, nx: dy / length, ny: -dx / length };
  });
  // Nearly straight joints are treated as one face, so a round tower gets no
  // vertical lines. Begin at a real corner to keep the first face whole.
  const turns = (i: number) => {
    const s = sides[i];
    const before = sides[(i + n - 1) % n];
    return s.nx * before.nx + s.ny * before.ny < CORNER_COS;
  };
  let start = sides.findIndex((_, i) => turns(i));
  if (start < 0) start = 0;

  let part = partStart;
  let along = 0;
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n;
    if (k > 0 && turns(i)) {
      part++;
      along = 0;
    }
    const { a, b, length, nx, ny } = sides[i];
    const end = along + length * unit * 10;
    const face = faceNumber(id, part);
    const seed = id & 255;
    const inx = Math.round(nx * 127);
    const iny = Math.round(ny * 127);
    const v = out.add(a.x, a.y, base, along, top, face, inx, iny, seed);
    out.add(b.x, b.y, base, end, top, face, inx, iny, seed);
    out.add(b.x, b.y, top, end, top, face, inx, iny, seed);
    out.add(a.x, a.y, top, along, top, face, inx, iny, seed);
    indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
    along = end;
  }
  return part + 1;
}

// Where a spot given in longitude and latitude falls in this tile.
function inTile([longitude, latitude]: LngLat, { z, x, y }: TileAddress): Point {
  const [across, down] = toWorld(longitude, latitude);
  return { x: (across * 2 ** z - x) * EXTENT, y: (down * 2 ** z - y) * EXTENT };
}

function churchesIn(tile: VectorTile): Point[] {
  const places = tile.layers.poi;
  return Array.from({ length: places?.length ?? 0 }, (_, i) => places.feature(i))
    .filter(({ type, properties }) => type === 1 && properties.class === "place_of_worship")
    .map((place) => place.loadGeometry()[0][0]);
}

function isInside({ x, y }: Point, ring: Point[]) {
  let inside = false;
  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1];
    const b = ring[i];
    if (a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)) inside = !inside;
  }
  return inside;
}

type Block = { polygon: Point[][]; base: number; top: number; listed: number; minX: number; minY: number; maxX: number; maxY: number };

/** Whether one building is entirely within another, give or take a meter. */
function isWithin(inner: Block, outer: Block, slack: number) {
  if (inner.base < outer.base || inner.top > outer.top || outer.polygon.length > 1) return false;
  if (inner.minX < outer.minX - slack || inner.minY < outer.minY - slack || inner.maxX > outer.maxX + slack || inner.maxY > outer.maxY + slack) return false;
  const ring = outer.polygon[0];
  const isNearEdge = ({ x, y }: Point) =>
    ring.some((b, i) => {
      if (!i) return false;
      const a = ring[i - 1];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(a.x + dx * t - x, a.y + dy * t - y) <= slack;
    });
  // The middles of the walls too, or one could reach across a courtyard.
  return inner.polygon[0].every((b, i, corners) => {
    const a = corners[Math.max(0, i - 1)];
    return [b, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } as Point].every((p) => isInside(p, ring) || isNearEdge(p));
  });
}

/** Leaves out buildings that are in the map data twice, or hidden inside another. Their walls would flicker through each other. */
function withoutDoubles(blocks: Block[], slack: number): Block[] {
  const extra = new Set<Block>();
  const sorted = [...blocks].sort((a, b) => a.minX - b.minX);
  sorted.forEach((a, i) => {
    for (let j = i + 1; j < sorted.length && sorted[j].minX < a.maxX; j++) {
      const b = sorted[j];
      if (b.minY >= a.maxY || b.maxY <= a.minY || extra.has(a) || extra.has(b)) continue;
      if (isWithin(b, a, slack)) extra.add(b);
      else if (isWithin(a, b, slack)) extra.add(a);
    }
  });
  return blocks.filter((block) => !extra.has(block));
}

function addBuildings(tile: VectorTile, address: TileAddress, out: Vertices, indices: number[], roofs?: RoofList) {
  const layer = tile.layers.building;
  if (!layer) return;
  const unit = metersPerUnit(address.z);
  const near = <T extends { at: LngLat; reach: number }>(list: T[]) =>
    list.map((item) => ({ item, ...inTile(item.at, address), reach: item.reach / unit }));
  const special = near(facades);
  const hidden = near(replaced);
  const churches = roofs ? churchesIn(tile) : [];

  const blocks: Block[] = [];
  for (let f = 0; f < layer.length; f++) {
    const feature = layer.feature(f);
    if (feature.type !== 3 || feature.properties.hide_3d) continue;
    const top = Math.round(Number(feature.properties.render_height ?? DEFAULT_HEIGHT_METERS) * 10);
    const base = Math.round(Number(feature.properties.render_min_height ?? 0) * 10);
    // A few entries in the data are underground or upside down.
    if (base < 0 || top <= base) continue;
    const color = /^#([0-9a-f]{6})$/i.exec(String(feature.properties.colour ?? ""));
    const listed = color ? parseInt(color[1], 16) : -1;

    for (const polygon of classifyRings(feature.loadGeometry())) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const p of polygon[0]) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
      blocks.push({ polygon, base, top, listed, minX, minY, maxX, maxY });
    }
  }

  for (const { polygon, base, top: given, listed, minX, minY, maxX, maxY } of withoutDoubles(blocks, 1.2 / unit)) {
    const isNear = (spot: { x: number; y: number; reach: number }) =>
      Math.hypot(spot.x - (minX + maxX) / 2, spot.y - (minY + maxY) / 2) < spot.reach;
    if (hidden.some(isNear)) continue;
    const styled = special.find((spot) => given > (spot.item.over ?? 60) * 10 && isNear(spot))?.item;
    out.look = styled?.look ?? 0;
    out.real = styled?.color ? parseInt(styled.color.slice(1), 16) : listed;
    // Only the part that reaches the roof is stretched.
    let top = styled?.tall ? styled.tall * 10 : given;
    const id = hash(address.x * EXTENT + minX, address.y * EXTENT + minY);

    const worship = churches.some((spot) => isInside(spot, polygon[0]));
    const kind = styled || base > 0 ? undefined : worship ? CHURCH : roofs?.near((minX + maxX) / 2, (minY + maxY) / 2);
    const sloping = kind === undefined ? undefined : fitRoof(polygon, kind, top, unit);
    if (sloping) top = sloping.walls;
    // Small buildings get finer pencil work.
    if (!styled && (sloping || (top < SMALL_METERS * 10 && areaInside(polygon[0]) * unit * unit < SMALL_SQUARE_METERS))) out.look = kind === CHURCH ? CHAPEL : HOUSE;

    let part = 1;
    for (const ring of polygon) part = addWalls(ring, base, top, unit, id, part, out, indices);
    if (sloping) {
      addRoof(sloping, unit, id, part, out, indices);
      continue;
    }

    const flat: number[] = [];
    const holes: number[] = [];
    for (const [r, ring] of polygon.entries()) {
      if (r > 0) holes.push(flat.length / 2);
      for (const p of ring.slice(0, -1)) flat.push(p.x, p.y);
    }
    const first = out.count;
    const roof = faceNumber(id, 0);
    for (let i = 0; i < flat.length; i += 2) {
      out.add(flat[i], flat[i + 1], top, 0, top, roof, 0, 0, id & 255);
    }
    for (const i of earcut(flat, holes)) indices.push(first + i);
  }
}

// Places in foliage.json. From FIR on they are conifers.
const FIR = 12;
// Colors for invented trees, listed more than once to come up more often.
const LEAFY = [0, 0, 0, 0, 1, 1, 1, 1, 2, 3, 3, 4, 4, 5, 6, 7, 8, 10, 10, 11];
const CONIFERS = [FIR, FIR, FIR, FIR, FIR, 13, 13, 14];

function addTree(trees: number[], x: number, y: number, random: number, color: number, meters: number) {
  if (x < 0 || y < 0 || x >= EXTENT || y >= EXTENT) return;
  trees.push(Math.round(x), Math.round(y), Math.round(meters * 10) + (random % 10), ((random >>> 8) & 255) + color * 256);
}

function inventTree(trees: number[], x: number, y: number, random: number, conifer: boolean) {
  const colors = conifer ? CONIFERS : LEAFY;
  const color = colors[hash(Math.round(x), Math.round(y)) % colors.length];
  addTree(trees, x, y, random, color, conifer ? 18 + (random % 16) : 9 + (random % 6));
}

/** Remembers where the city's own list has trees, so invented ones keep clear. */
class RealTrees {
  private readonly spots = new Set<number>();
  private static readonly CELL = 28; // About 12 meters.

  constructor(packed: Uint32Array | undefined, trees: number[]) {
    for (const tree of packed ?? []) {
      const x = tree >>> 20;
      const y = (tree >>> 8) & 4095;
      const random = hash(x, y);
      // Heights are kept in steps of 4 meters, so blur the steps again.
      const meters = 3 + ((tree >>> 4) & 15) * 4 + (random % 33) / 10 - 1.2;
      addTree(trees, x, y, random, tree & 15, meters);
      this.spots.add(this.cell(x, y));
    }
  }

  private cell(x: number, y: number) {
    return Math.floor(x / RealTrees.CELL) * 1000 + Math.floor(y / RealTrees.CELL);
  }

  /** Is there a real tree within so many cells of here? */
  near(x: number, y: number, cells: number) {
    for (let dx = -cells; dx <= cells; dx++) {
      for (let dy = -cells; dy <= cells; dy++) {
        if (this.spots.has(this.cell(x + dx * RealTrees.CELL, y + dy * RealTrees.CELL))) return true;
      }
    }
    return false;
  }
}

// Scatters trees evenly over a green area, one per `spacing` square meters.
function addGrove(
  feature: VectorTileFeature,
  spacing: number,
  unit: number,
  trees: number[],
  real: RealTrees,
  clearance: number,
  conifers: number,
) {
  for (const polygon of classifyRings(feature.loadGeometry())) {
    const step = Math.sqrt(spacing) / unit;
    const xs = polygon[0].map((p) => p.x);
    const ys = polygon[0].map((p) => p.y);
    const minX = Math.max(0, Math.min(...xs));
    const maxX = Math.min(EXTENT, Math.max(...xs));
    const minY = Math.max(0, Math.min(...ys));
    const maxY = Math.min(EXTENT, Math.max(...ys));
    for (let row = Math.floor(minY / step); row * step < maxY; row++) {
      const crossings: number[] = [];
      const y = (row + 0.5) * step;
      for (const ring of polygon) {
        for (let i = 1; i < ring.length; i++) {
          const a = ring[i - 1];
          const b = ring[i];
          if (a.y > y !== b.y > y) crossings.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
        }
      }
      crossings.sort((a, b) => a - b);
      for (let c = 0; c + 1 < crossings.length; c += 2) {
        for (let col = Math.floor(Math.max(minX, crossings[c]) / step); col * step < Math.min(maxX, crossings[c + 1]); col++) {
          const random = hash(col, row);
          const x = (col + 0.2 + 0.6 * ((random & 1023) / 1023)) * step;
          if (x < crossings[c] || x > crossings[c + 1]) continue;
          if (real.near(x, y, clearance)) continue;
          // Conifers and leafy trees gather in loose stands of their own kind.
          const stand = (hash(Math.floor(x / 150), Math.floor(y / 150)) % 100) / 100 - 0.5;
          const conifer = (random >>> 12) % 100 < (conifers + stand * 0.6) * 100;
          inventTree(trees, x, y + (((random >>> 10) & 1023) / 1023 - 0.5) * 0.7 * step, random >>> 4, conifer);
        }
      }
    }
  }
}

// The city lists street and park trees, but not the ones in people's yards.
// This scatters a few behind the houses, a good share of them tall firs.
function addYardTrees(feature: VectorTileFeature, unit: number, trees: number[]) {
  const every = 26 / unit;
  for (const line of feature.loadGeometry()) {
    let carry = every / 2;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1];
      const dx = line[i].x - a.x;
      const dy = line[i].y - a.y;
      const length = Math.hypot(dx, dy);
      if (length === 0) continue;
      for (; carry < length; carry += every) {
        const x = a.x + (dx * carry) / length;
        const y = a.y + (dy * carry) / length;
        const random = hash(Math.round(x), Math.round(y));
        const side = random & 1 ? 1 : -1;
        const aside = (side * (26 + ((random >>> 4) % 14))) / unit;
        if ((random >>> 9) % 100 < 45) {
          inventTree(trees, x - (dy / length) * aside, y + (dx / length) * aside, random >>> 3, (random >>> 16) % 100 < 42);
        }
      }
      carry -= length;
    }
  }
}

// Takes out trees that ended up in a pond or river.
function keepDry(tile: VectorTile, trees: number[]): number[] {
  const layer = tile.layers.water;
  const shores: Point[][] = [];
  for (let i = 0; layer && i < layer.length; i++) {
    const feature = layer.feature(i);
    if (feature.type === 3) shores.push(...feature.loadGeometry());
  }
  // For each ring: how many times does a line going right from the tree cross it?
  const wet = new Uint8Array(trees.length / 4);
  for (const ring of shores) {
    const left = Math.min(...ring.map((p) => p.x));
    const top = Math.min(...ring.map((p) => p.y));
    const bottom = Math.max(...ring.map((p) => p.y));
    const right = Math.max(...ring.map((p) => p.x));
    for (let t = 0; t < trees.length; t += 4) {
      const x = trees[t];
      const y = trees[t + 1];
      if (x < left || x > right || y < top || y > bottom) continue;
      for (let i = 1; i < ring.length; i++) {
        const a = ring[i - 1];
        const b = ring[i];
        if (a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)) wet[t / 4] ^= 1;
      }
    }
  }
  return trees.filter((_, i) => !wet[i >> 2]);
}

// Takes out trees that would hide a landmark, or grow through it or a raised road.
function clear(trees: number[], address: TileAddress, unit: number): number[] {
  const spots = [...clearings.map((spot) => ({ below: 0, ...spot })), ...underRoads].flatMap(({ from, to = from, reach, below }) => {
    const a = inTile(fromMeters(from), address);
    const b = inTile(fromMeters(to), address);
    const near = reach / unit;
    const outside = (p: number, q: number) => Math.max(p, q) < -near || Math.min(p, q) > EXTENT + near;
    return outside(a.x, b.x) || outside(a.y, b.y) ? [] : [{ a, dx: b.x - a.x, dy: b.y - a.y, reach: near, below: below * 10 }];
  });
  const inWay = (x: number, y: number, high: number) =>
    spots.some(({ a, dx, dy, reach, below }) => {
      if (high < below) return false;
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(x - a.x - dx * t, y - a.y - dy * t) < reach;
    });
  return trees.filter((_, i) => {
    const tree = i - (i % 4);
    return !inWay(trees[tree], trees[tree + 1], trees[tree + 2]);
  });
}

function addTrees(tile: VectorTile, address: TileAddress, listed?: Uint32Array): number[] {
  const unit = metersPerUnit(address.z);
  const trees: number[] = [];
  const real = new RealTrees(listed, trees);
  const green = tile.layers.landcover;
  for (let i = 0; green && i < green.length; i++) {
    const feature = green.feature(i);
    const { class: kind, subclass } = feature.properties;
    if (feature.type !== 3) continue;
    if (kind === "wood") addGrove(feature, 170, unit, trees, real, 0, 0.55);
    // Lawns only get invented trees where the city hasn't listed any nearby.
    else if (kind === "grass" && subclass === "park") addGrove(feature, 700, unit, trees, real, 4, 0.4);
  }
  const land = tile.layers.landuse;
  for (let i = 0; land && i < land.length; i++) {
    const feature = land.feature(i);
    if (feature.properties.class === "cemetery") addGrove(feature, 270, unit, trees, real, 0, 0.5);
  }
  const streets = tile.layers.transportation;
  for (let i = 0; streets && i < streets.length; i++) {
    const feature = streets.feature(i);
    if (feature.type === 2 && feature.properties.class === "minor" && !feature.properties.brunnel) {
      addYardTrees(feature, unit, trees);
    }
  }
  const kept = clear(trees, address, unit);
  for (const { at, conifer } of planted) {
    const { x, y } = inTile(at, address);
    inventTree(kept, x, y, hash(Math.round(x), Math.round(y)), conifer);
  }
  return keepDry(tile, kept);
}

export function buildTile(data: ArrayBuffer, address: TileAddress, listedTrees?: Uint32Array, listedRoofs?: Uint32Array): TileShapes {
  const tile = new VectorTile(new PbfReader(new Uint8Array(data)));
  const out = new Vertices();
  const indices: number[] = [];
  addBuildings(tile, address, out, indices, listedRoofs && new RoofList(listedRoofs));
  // Seen from further out, trees would only be specks.
  const trees = address.z >= 14 ? addTrees(tile, address, listedTrees) : [];
  return { vertices: out.finish(), indices: new Uint32Array(indices), trees: new Int16Array(trees) };
}
