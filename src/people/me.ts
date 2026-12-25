// The visitor's own character. This browser remembers it, so nobody signs in.
// With an invite, a copy also goes to the shared town.
import { type LngLat, fromMeters, toMeters } from "../map/ground";
import type { Person } from "./crew";
import { repairLook } from "./look";

const KEY = "cotu-online.me";
export const MY_ID = "me";

export type Me = Person & {
  /** Who they are in the shared town. */
  townId?: string;
  /** Has the town seen the latest changes? */
  sent?: boolean;
};
export const NAME_LENGTH = 16;
export const SAYS_LENGTH = 80;

/** The circle shown for home, in meters. It always holds the real spot. */
export const HOME_RADIUS = 500;
const HOME_SHIFT = 380;

/**
 * Trades the exact spot for a random one nearby, so where someone lives is
 * never kept or shown. Call it once for each tap and forget the original.
 */
export function blurHome([longitude, latitude]: LngLat): LngLat {
  const [x, y] = toMeters(longitude, latitude);
  const angle = Math.random() * Math.PI * 2;
  const distance = Math.sqrt(Math.random()) * HOME_SHIFT;
  const [a, b] = fromMeters([x + Math.cos(angle) * distance, y + Math.sin(angle) * distance]);
  return [Number(a.toFixed(3)), Number(b.toFixed(3))];
}

export const isSpot = (value: unknown): value is LngLat => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);

export function loadMe(): Me | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!saved || typeof saved.name !== "string" || !isSpot(saved.home) || !isSpot(saved.favorite)) return undefined;
    return {
      id: MY_ID,
      name: saved.name.slice(0, NAME_LENGTH),
      look: repairLook(saved.look ?? {}),
      home: saved.home,
      favorite: saved.favorite,
      says: typeof saved.says === "string" ? saved.says.slice(0, SAYS_LENGTH) : undefined,
      townId: typeof saved.townId === "string" ? saved.townId : undefined,
      sent: saved.sent === true,
    };
  } catch {
    return undefined;
  }
}

/** Remembers the character here, or forgets it. */
export function saveMe(me?: Me) {
  try {
    if (!me) return localStorage.removeItem(KEY);
    const { name, look, home, favorite, says, townId, sent } = me;
    localStorage.setItem(KEY, JSON.stringify({ name, look, home, favorite, says, townId, sent }));
  } catch {
    // Private windows may refuse. The character still works until the tab closes.
  }
}
