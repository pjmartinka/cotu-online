import { MercatorCoordinate } from "maplibre-gl";
import { insideBy } from "../cityEdge";
import { METER, ORIGIN } from "../ground";

const PIXELS = 384;
const SOFT = 420; // Meters from fully clear to fully under the clouds, each way.
// How far the edge strays from the line, by how long each stray is. All in meters.
const STRAYS = [[2600, 800], [1050, 1000], [420, 700], [190, 480]];
const FARTHEST = SOFT + STRAYS.reduce((sum, [, far]) => sum + far / 2, 0);

/** The square of ground the picture covers. */
export const CLEAR_BOX = (() => {
  const northwest = MercatorCoordinate.fromLngLat([-122.83, 45.67]);
  const east = MercatorCoordinate.fromLngLat([-122.49, 45.67]);
  return { left: northwest.x, top: northwest.y, size: east.x - northwest.x };
})();

/** A small picture of the part of town that's clear, 255, or under the clouds, 0. The edge is torn into wisps. */
export function drawClear() {
  const step = CLEAR_BOX.size / PIXELS / METER;
  const left = (CLEAR_BOX.left - ORIGIN.x) / METER;
  const top = (CLEAR_BOX.top - ORIGIN.y) / METER;
  const picture = new Uint8Array(PIXELS * PIXELS);
  for (let row = 0; row < PIXELS; row++) {
    for (let column = 0; column < PIXELS; column++) {
      const x = left + (column + 0.5) * step;
      const y = top + (row + 0.5) * step;
      const inside = insideBy([x, y]);
      if (Math.abs(inside) > FARTHEST) {
        picture[row * PIXELS + column] = inside > 0 ? 255 : 0;
        continue;
      }
      const stray = STRAYS.reduce((sum, [long, far], i) => sum + (bumps(x / long + i * 31, y / long) - 0.5) * far, 0);
      picture[row * PIXELS + column] = 255 * smooth((inside + stray + SOFT) / (2 * SOFT));
    }
  }
  return { size: PIXELS, picture };
}

const smooth = (value: number) => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};

/** Always the same number from 0 to 1 for the same corner. */
function chance(x: number, y: number) {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Smooth random hills, from 0 to 1. */
function bumps(x: number, y: number) {
  const [cx, cy] = [Math.floor(x), Math.floor(y)];
  const [tx, ty] = [smooth(x - cx), smooth(y - cy)];
  const along = (row: number) => chance(cx, row) * (1 - tx) + chance(cx + 1, row) * tx;
  return along(cy) * (1 - ty) + along(cy + 1) * ty;
}
