import cityLimits from "./cityLimits.json";
import type { LngLat } from "./ground";
import { places } from "./places";

/** Is this spot inside Portland, and not under the clouds? */
export function inPortland([x, y]: LngLat): boolean {
  let inside = false;
  const ring = cityLimits.coordinates[0];
  for (let i = 1; i < ring.length; i++) {
    const [ax, ay] = ring[i - 1];
    const [bx, by] = ring[i];
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
  }
  return inside;
}

/** The named spot closest to here, if there's one within about 200 meters. */
export function namedPlace([longitude, latitude]: LngLat) {
  return places
    .map((place) => ({ place, distance: Math.hypot((place.longitude - longitude) * 78000, (place.latitude - latitude) * 111000) }))
    .filter(({ distance }) => distance < 200)
    .sort((a, b) => a.distance - b.distance)[0]?.place;
}
