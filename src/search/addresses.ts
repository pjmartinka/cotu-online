// Finds roughly where a house number is, from the ranges of numbers along each
// street. Like the rest of the search, this never leaves the visitor's device.
import type { LngLat } from "../map/ground";

/** A street's name and its stretches, packed by scripts/update-addresses.mjs. */
export type Street = [name: string, ...stretches: number[][]];

const NEARLY = 150; // How far past the last house number still counts.

/** "1234 SE Division St, Portland, OR 97202" is number 1234 on "SE Division St". */
export function readAddress(text: string): { number: number; street: string } | undefined {
  const [, number, street] = text.match(/^\s*(\d{1,5})\s+([^,#]+)/) ?? [];
  if (!street) return undefined;
  const short = street.replace(/\s+(portland(\s+(or|oregon))?(\s+97\d{3}\S*)?|(apt|unit|suite|ste)\b.*)\s*$/i, "");
  // There's an "N Portland Rd" too.
  return { number: Number(number), street: /^[ns]?[ew]?$/i.test(short) ? street : short };
}

/** Where a number is, and how far off the closest one is if the street doesn't have it. */
export function findNumber([, ...stretches]: Street, number: number): { at: LngLat; off: number } | undefined {
  let best: { at: LngLat; off: number } | undefined;
  const consider = (x: number, y: number, off: number) => {
    if (off <= NEARLY && !(best && best.off <= off)) best = { at: [x / 1e5 - 123, y / 1e5 + 45], off };
  };
  for (const stretch of stretches) {
    let [n, x, y] = stretch;
    consider(x, y, Math.abs(number - n));
    for (let i = 3; i < stretch.length; i += 3) {
      const [more, dx, dy] = stretch.slice(i, i + 3);
      const t = (number - n) / more;
      if (t >= 0 && t <= 1) consider(x + dx * t, y + dy * t, 0);
      [n, x, y] = [n + more, x + dx, y + dy];
      consider(x, y, Math.abs(number - n));
    }
  }
  return best;
}
