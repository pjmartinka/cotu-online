import { MercatorCoordinate } from "maplibre-gl";
import { insideBy } from "../cityEdge";
import { METER, ORIGIN } from "../ground";

const PIXELS = 288;
// Town melts into the clouds slowly, from a little inside the line to well past it. In meters.
export const CLOUDS_FROM = 500;
const TO = 5000;
// How far that strays, by how long each stray is.
const STRAYS = [[5200, 2000], [2600, 1700], [1050, 1000], [430, 500]];
const FARTHEST = TO + STRAYS.reduce((sum, [, far]) => sum + far / 2, 0);

/** The square of ground the picture covers. */
export const CLEAR_BOX = (() => {
  const northwest = MercatorCoordinate.fromLngLat([-122.92, 45.72]);
  const east = MercatorCoordinate.fromLngLat([-122.4, 45.72]);
  return { left: northwest.x, top: northwest.y, size: east.x - northwest.x };
})();

/** A small picture of the part of town that's clear, 255, or under the clouds, 0. */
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
      if (inside > CLOUDS_FROM * 3 || inside < -FARTHEST) {
        picture[row * PIXELS + column] = inside > 0 ? 255 : 0;
        continue;
      }
      const stray = STRAYS.reduce((sum, [long, far], i) => sum + (bumps(x / long + i * 31, y / long) - 0.5) * far, 0);
      // The line itself stays put. Farther out, the clouds do as they like.
      picture[row * PIXELS + column] = 255 * Math.min(1, Math.max(0, (inside + stray * smooth((CLOUDS_FROM - inside) / TO) + TO) / (CLOUDS_FROM + TO)));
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
