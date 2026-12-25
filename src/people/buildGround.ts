// Turns one square of map data into a coarse picture of what's underfoot: how
// tall the building is there, or that it's water or grass. For people who get
// thrown, and for finding somewhere to picnic.
import { VectorTile, type VectorTileFeature } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";

const EXTENT = 4096;
/** Cells along each side of a square. Each is about 3 meters wide. */
export const GROUND_CELLS = 512;
export const WATER = 255;
export const GRASS = 254;
const DEFAULT_HEIGHT = 5;

/** One number for each cell: building height in meters, WATER or GRASS. */
export function buildGround(data: ArrayBuffer): Uint8Array {
  const cells = new Uint8Array(GROUND_CELLS * GROUND_CELLS);
  const { water, building, landcover, park } = new VectorTile(new PbfReader(new Uint8Array(data))).layers;
  for (const layer of [landcover, park]) {
    for (let i = 0; layer && i < layer.length; i++) {
      const feature = layer.feature(i);
      const kind = String(feature.properties.class);
      // The park layer also holds historic districts, which are neighborhoods.
      if (layer === park ? !/historic|protected_site/.test(kind) : kind === "grass") fill(cells, feature, () => GRASS);
    }
  }
  for (let i = 0; water && i < water.length; i++) fill(cells, water.feature(i), () => WATER);
  for (let i = 0; building && i < building.length; i++) {
    const feature = building.feature(i);
    const height = Math.min(GRASS - 1, Math.round(Number(feature.properties.render_height) || DEFAULT_HEIGHT));
    fill(cells, feature, (before) => (before >= GRASS ? height : Math.max(before, height)));
  }
  return cells;
}

/** Changes every cell whose middle is inside the shape. */
function fill(cells: Uint8Array, feature: VectorTileFeature, change: (before: number) => number) {
  if (feature.type !== 3) return;
  const scale = GROUND_CELLS / EXTENT;
  const crossings: number[][] = [];
  for (const ring of feature.loadGeometry()) {
    for (let i = 1; i < ring.length; i++) {
      let [a, b] = [ring[i - 1], ring[i]];
      if (a.y === b.y) continue;
      if (a.y > b.y) [a, b] = [b, a];
      const first = Math.max(0, Math.ceil(a.y * scale - 0.5));
      const last = Math.min(GROUND_CELLS - 1, Math.ceil(b.y * scale - 0.5) - 1);
      for (let row = first; row <= last; row++) {
        const y = (row + 0.5) / scale;
        (crossings[row] ??= []).push((a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)) * scale);
      }
    }
  }
  crossings.forEach((list, row) => {
    list.sort((p, q) => p - q);
    for (let i = 1; i < list.length; i += 2) {
      const from = Math.max(0, Math.ceil(list[i - 1] - 0.5));
      const to = Math.min(GROUND_CELLS - 1, Math.ceil(list[i] - 0.5) - 1);
      for (let at = row * GROUND_CELLS + from; at <= row * GROUND_CELLS + to; at++) cells[at] = change(cells[at]);
    }
  });
}
