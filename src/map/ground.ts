// Plain ground math, kept free of the map library so background workers stay small.

/** Longitude and latitude. */
export type LngLat = [number, number];
export type Flat = [number, number];

/** The map's own flat units: the whole world is a square from 0 to 1. */
export function toWorld(longitude: number, latitude: number): Flat {
  return [(longitude + 180) / 360, (1 - Math.asinh(Math.tan((latitude * Math.PI) / 180)) / Math.PI) / 2];
}

export function fromWorld([x, y]: Flat): LngLat {
  return [x * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI];
}

// Models and characters are measured in meters from one fixed spot by the
// river: x goes east, y goes south, z goes up.
const START_LATITUDE = 45.5202;
const [originX, originY] = toWorld(-122.6712, START_LATITUDE);
export const ORIGIN = { x: originX, y: originY };
export const METER = 1 / (2 * Math.PI * 6371008.8 * Math.cos((START_LATITUDE * Math.PI) / 180));

export function toMeters(longitude: number, latitude: number): Flat {
  const [x, y] = toWorld(longitude, latitude);
  return [(x - ORIGIN.x) / METER, (y - ORIGIN.y) / METER];
}

export function fromMeters([x, y]: Flat): LngLat {
  return fromWorld([ORIGIN.x + x * METER, ORIGIN.y + y * METER]);
}

export function metersApart(a: LngLat, b: LngLat) {
  const [[ax, ay], [bx, by]] = [toMeters(...a), toMeters(...b)];
  return Math.hypot(ax - bx, ay - by);
}
