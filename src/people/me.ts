// The visitor's own character. For now it's kept only in this browser.
import { type LngLat, fromMeters, toMeters } from "../map/ground";
import type { Person } from "./crew";
import { repairLook } from "./look";

const KEY = "cotu-online.me";
export const MY_ID = "me";
export const NAME_LENGTH = 16;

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

const isSpot = (value: unknown): value is LngLat => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);

export function loadMe(): Person | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!saved || typeof saved.name !== "string" || !isSpot(saved.home) || !isSpot(saved.favorite)) return undefined;
    return { id: MY_ID, name: saved.name.slice(0, NAME_LENGTH), look: repairLook(saved.look ?? {}), home: saved.home, favorite: saved.favorite };
  } catch {
    return undefined;
  }
}

export function saveMe({ name, look, home, favorite }: Person) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ name, look, home, favorite }));
  } catch {
    // Private windows may refuse. The character still works until the tab closes.
  }
}
