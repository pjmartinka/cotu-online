import { type Flat, toMeters } from "./ground";

/** The Blumenauer Bridge, from its south end to its north end. The one bridge people walk across. */
export const BIKE_BRIDGE = {
  name: "Blumenauer Bridge",
  from: [-122.65863, 45.52609] as Flat,
  to: [-122.65863, 45.52728] as Flat,
  width: 10,
};

const [from, to] = [toMeters(...BIKE_BRIDGE.from), toMeters(...BIKE_BRIDGE.to)];
const long = Math.hypot(to[0] - from[0], to[1] - from[1]);

/** How far along it a spot is, in meters, or nothing if it's not on it. */
export function alongBikeBridge([x, y]: Flat): number | undefined {
  const [dx, dy] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  const t = (x - from[0]) * dx + (y - from[1]) * dy;
  const side = (y - from[1]) * dx - (x - from[0]) * dy;
  return t > -1 && t < long + 1 && Math.abs(side) < BIKE_BRIDGE.width / 2 ? t : undefined;
}
