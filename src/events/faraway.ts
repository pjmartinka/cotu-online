import { PORTLAND_BOUNDS, START } from "../map/camera";
import { isClear } from "../map/cityEdge";
import { type Flat, type LngLat, fromMeters, toMeters } from "../map/ground";

/** For looking at something out in the fog, so the edge of town shows too. */
export const FOG_ZOOM = 13.6;

const STEP = 100; // Meters.
const COMPASS = ["east", "southeast", "south", "southwest", "west", "northwest", "north", "northeast"];

/**
 * Where an event's sign goes. One under the clouds gets a spot in the fog, just
 * past the edge of town in its direction, and words for where it really is.
 */
export function onTheMap(spot: LngLat): { at: LngLat; away?: string } {
  if (isClear(spot)) return { at: spot };
  const middle = toMeters(...START.center);
  const [x, y] = toMeters(...spot);
  const far = Math.hypot(x - middle[0], y - middle[1]);
  const along = (meters: number) => fromMeters([middle[0] + ((x - middle[0]) * meters) / far, middle[1] + ((y - middle[1]) * meters) / far] as Flat);
  const [[west, south], [east, north]] = PORTLAND_BOUNDS;
  let edge = 0;
  for (let meters = 0; meters < far; meters += STEP) {
    const [longitude, latitude] = along(meters);
    if (longitude < west || longitude > east || latitude < south || latitude > north) break;
    if (isClear([longitude, latitude])) edge = meters;
  }
  // Farther places sit a little deeper, so the coast and the suburbs don't overlap.
  const at = along(Math.min(far, edge + 1100 + Math.min(1200, (far - edge) / 100)));
  const miles = Math.max(1, Math.round(far / 1609));
  const direction = COMPASS[Math.round((Math.atan2(y - middle[1], x - middle[0]) / (Math.PI * 2)) * 8 + 8) % 8];
  return { at, away: `Out past the fog, about ${miles.toLocaleString("en-US")} ${miles === 1 ? "mile" : "miles"} ${direction} of downtown.` };
}
