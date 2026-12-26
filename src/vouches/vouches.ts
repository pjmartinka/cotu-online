// Places people vouch for. In the real town they're kept on the Sheet's Vouches
// tab. This browser holds on to the visitor's own until the Sheet has them.
import { type LngLat, toMeters } from "../map/ground";
import { MY_ID, isSpot } from "../people/me";

/** What sort of place it is, which decides what floats off it. New ones can go anywhere in the list. */
export const KINDS = ["food", "drinks", "sweets", "music", "green", "landmark", "shop"] as const;
export type Kind = (typeof KINDS)[number];

export type Spot = { name: string; kind: Kind; at: LngLat };
export type Vouch = Spot & { who: string };
/** Something the visitor said, or took back. */
export type MyVouch = Spot & { yes: boolean };
/** A place, and everyone who vouches for it. */
export type Vouched = Spot & { by: string[] };

const KEY = "cotu-online.vouches";
const MOST_WAITING = 50; // The Sheet takes this many at a time.
// Two branches of the same shop are farther apart than this, and a place that
// got nudged in the map data isn't.
const SAME = 80; // Meters.

export function samePlace(a: Spot, b: Spot) {
  if (a.name !== b.name) return false;
  const [[ax, ay], [bx, by]] = [toMeters(...a.at), toMeters(...b.at)];
  return Math.hypot(ax - bx, ay - by) < SAME;
}

export function readSpot(name: unknown, kind: unknown, at: unknown): Spot | undefined {
  if (typeof name !== "string" || !name || !isSpot(at)) return undefined;
  return { name, kind: KINDS.find((known) => known === kind) ?? "shop", at };
}

export function loadVouches(): MyVouch[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(saved)) return [];
    return saved.flatMap((value) => {
      const { name, kind, at, yes } = (value ?? {}) as Record<string, unknown>;
      const spot = readSpot(name, kind, at);
      return spot ? [{ ...spot, yes: yes === true }] : [];
    });
  } catch {
    return [];
  }
}

export function saveVouches(vouches: MyVouch[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(vouches));
  } catch {
    // Private windows may refuse. They still hold until the tab closes.
  }
}

/** The latest word on a place replaces anything said before. */
export const withVouch = (vouches: MyVouch[], { name, kind, at }: Spot, yes: boolean): MyVouch[] =>
  [...vouches.filter((other) => !samePlace(other, { name, kind, at })), { name, kind, at, yes }].slice(-MOST_WAITING);

/** Sorts what everyone says by place, with the visitor's latest on top. */
export function gatherVouches(vouches: Vouch[], mine: MyVouch[]): Vouched[] {
  const found: Vouched[] = [];
  const placeOf = (spot: Spot) => {
    const known = found.find((other) => samePlace(other, spot));
    if (known) return known;
    const { name, kind, at } = spot;
    found.push({ name, kind, at, by: [] });
    return found[found.length - 1];
  };
  for (const vouch of vouches) {
    const { by } = placeOf(vouch);
    if (!by.includes(vouch.who)) by.push(vouch.who);
  }
  for (const vouch of mine) {
    const place = placeOf(vouch);
    place.by = [...(vouch.yes ? [MY_ID] : []), ...place.by.filter((id) => id !== MY_ID)];
  }
  return found.filter(({ by }) => by.length > 0);
}

/** What the made-up townspeople like. Only seen without an invite, so nobody mistakes it for a friend's word. */
export const crewVouches: Vouch[] = [
  { who: "heather", name: "Powell's City of Books", kind: "shop", at: [-122.68164, 45.52333] },
  { who: "emery", name: "Powell's City of Books", kind: "shop", at: [-122.68164, 45.52333] },
  { who: "hillalum", name: "Powell's City of Books", kind: "shop", at: [-122.68164, 45.52333] },
  { who: "lydia", name: "Central Library", kind: "landmark", at: [-122.68322, 45.51916] },
  { who: "crosbie", name: "Crystal Ballroom", kind: "music", at: [-122.6848, 45.52274] },
  { who: "anna", name: "Living Room Theaters", kind: "music", at: [-122.6814, 45.52235] },
  { who: "mannie", name: "Everyday Music", kind: "music", at: [-122.68495, 45.52306] },
  { who: "tamera", name: "Ken's Artisan Bakery", kind: "food", at: [-122.69423, 45.52548] },
  { who: "leon", name: "Horse Brass Pub", kind: "drinks", at: [-122.61553, 45.51641] },
  { who: "tiuak", name: "Horse Brass Pub", kind: "drinks", at: [-122.61553, 45.51641] },
  { who: "renee", name: "Rimsky-Korsakoffee House", kind: "sweets", at: [-122.654, 45.51778] },
  { who: "louise", name: "Movie Madness Video & More", kind: "shop", at: [-122.61728, 45.51636] },
  { who: "tamera", name: "Ladd’s Circle", kind: "green", at: [-122.64942, 45.50854] },
  { who: "anna", name: "Tin Shed", kind: "food", at: [-122.6509, 45.55897] },
];
