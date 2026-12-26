import clearArea from "./clearArea.json";
import { type Flat, type LngLat, toMeters } from "./ground";
import { places } from "./places";

const edge = clearArea.coordinates[0].map(([longitude, latitude]) => toMeters(longitude, latitude));

/** How many meters inside the clouds' edge this is. Below zero is under the clouds. */
export function insideBy([x, y]: Flat): number {
  let inside = false;
  let gap = Infinity; // Squared.
  for (let i = 1; i < edge.length; i++) {
    const [ax, ay] = edge[i - 1];
    const [bx, by] = edge[i];
    const [dx, dy] = [bx - ax, by - ay];
    if (ay > y !== by > y && x < ax + ((y - ay) / dy) * dx) inside = !inside;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    gap = Math.min(gap, (ax + dx * t - x) ** 2 + (ay + dy * t - y) ** 2);
  }
  return Math.sqrt(gap) * (inside ? 1 : -1);
}

/** Is this spot in the part of town that's drawn, and not under the clouds? */
export const isClear = (spot: LngLat) => insideBy(toMeters(...spot)) > 0;

/** The named spot closest to here, if there's one within about 200 meters. */
export function namedPlace([longitude, latitude]: LngLat) {
  return places
    .map((place) => ({ place, distance: Math.hypot((place.longitude - longitude) * 78000, (place.latitude - latitude) * 111000) }))
    .filter(({ distance }) => distance < 200)
    .sort((a, b) => a.distance - b.distance)[0]?.place;
}
