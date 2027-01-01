// In life the Vista Bridge points almost straight at the map's camera, which would hide
// its arch. So here it carries on south from Vista Avenue and swings back to the real
// street at the far end. Everything that drives over it has to be moved along with it.
import type { Flat } from "./ground";
import { jointed, listedRoads } from "./sketch/models/raisedRoads";

/** The street in the map data, from just before the bridge to where ours is back on it. */
const real: Flat[] = [[-2106, 0], [-2106, 29.4], [-2105.1, 36.5], [-2101.4, 46.9], [-2036.6, 202], [-2022.4, 234.1], [-2011.1, 252.1]];
const [[, TOP], [RIGHT, BOTTOM]] = [real[0], real[real.length - 1]];

const parts = listedRoads.filter(({ name }) => /^Vista (Avenue|Bridge)/.test(name));
const ours = parts
  .flatMap(({ line }) => line)
  .map(([x, y]): Flat => [x, y])
  .filter(([x, y]) => y > TOP - 0.5 && y < BOTTOM + 0.5 && x < RIGHT + 0.5)
  .filter(([x, y], i, all) => !i || Math.hypot(x - all[i - 1][0], y - all[i - 1][1]) > 0.5);

/** A line that can be measured and followed. */
function track(points: Flat[]) {
  const pieces = points.slice(1).map((b, i) => ({ a: points[i], b, long: Math.hypot(b[0] - points[i][0], b[1] - points[i][1]) })).filter(({ long }) => long > 0);
  const length = pieces.reduce((sum, { long }) => sum + long, 0);
  return {
    /** How far along a spot is, from 0 to 1, how far to the right of it, and which way the line runs there. */
    measure([x, y]: Flat) {
      let best = { t: 0, side: Infinity, away: Infinity, heading: 0 };
      let before = 0;
      for (const { a, b, long } of pieces) {
        const [dx, dy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
        const along = Math.min(long, Math.max(0, (x - a[0]) * dx + (y - a[1]) * dy));
        const away = Math.hypot(a[0] + dx * along - x, a[1] + dy * along - y);
        if (away < best.away) best = { t: (before + along) / length, side: dx * (y - a[1]) - dy * (x - a[0]), away, heading: Math.atan2(dy, dx) };
        before += long;
      }
      return best;
    },
    at(t: number, side: number) {
      let left = t * length;
      const piece = pieces.find(({ long }) => (left -= long) <= 0) ?? pieces[pieces.length - 1];
      const back = Math.min(0, left);
      const [dx, dy] = [(piece.b[0] - piece.a[0]) / piece.long, (piece.b[1] - piece.a[1]) / piece.long];
      return { spot: [piece.b[0] + dx * back - dy * side, piece.b[1] + dy * back + dx * side] as Flat, heading: Math.atan2(dy, dx) };
    },
  };
}
const [from, to] = [track(real), track(ours)];

/** Where something on the real bridge is on ours, and how much more it's turned. Nothing if it isn't on it. */
export function ontoVista(p: Flat, heading: number, reach = 12): { spot: Flat; turn: number } | undefined {
  if (p[0] < -2120 || p[0] > RIGHT + 10 || p[1] < TOP || p[1] > BOTTOM) return undefined;
  const { t, side, away, heading: was } = from.measure(p);
  if (away > reach || Math.abs(Math.cos(heading - was)) < 0.8) return undefined;
  const { spot, heading: now } = to.at(t, side);
  return { spot, turn: now - was };
}

/** The same for a stretch of road, cut up so it can follow the curve. */
export function bent(a: Flat, b: Flat): Flat[] {
  const heading = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const moved = jointed([[...a, 0], [...b, 0]]).map(([x, y]) => ({ at: [x, y] as Flat, on: ontoVista([x, y], heading, 2) }));
  return moved.some(({ on }) => on) ? moved.map(({ at, on }) => on?.spot ?? at) : [a, b];
}
