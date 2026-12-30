// Finds places, people, addresses and events. Everything happens on the visitor's device,
// so nobody else learns what they were looking for.
import type { TownEvent } from "../events/events";
import { FOG_ZOOM, onTheMap } from "../events/faraway";
import { isClear } from "../map/cityEdge";
import type { LngLat } from "../map/ground";
import { onDemand } from "../map/onDemand";
import { areas, places } from "../map/places";
import type { Person } from "../people/crew";
import { type Street, findNumber, readAddress } from "./addresses";

export type Found = { key: string; name: string } & ({ person: Person } | { event: TownEvent } | { kind?: string; at: LngLat; zoom: number });

/** A name, all its spots, and the words someone might type for it. */
type Entry = { name: string; kind?: string; spots: LngLat[]; zoom: number; words: string[]; plain: string; behind: number };

const MOST = 6;
const AREA_ZOOM = 14;
const ZOOMS: Record<string, number> = { neighborhood: 14.6, street: 16.4, trail: 16.4, park: 16.2, cemetery: 16.2, "golf course": 15.6, hospital: 16.8, stadium: 16.8 };
const CLOSE = 17.8;
const BLOCK = 17.2; // An address is only roughly right, so the houses around it show too.
const MOST_ADDRESSES = 4;

// Either way of writing these will do.
const SHORT: Record<string, string> = {
  northeast: "ne", northwest: "nw", southeast: "se", southwest: "sw", north: "n", south: "s", east: "e", west: "w",
  street: "st", avenue: "ave", boulevard: "blvd", drive: "dr", road: "rd", court: "ct", place: "pl", lane: "ln", parkway: "pkwy", highway: "hwy",
  mount: "mt", saint: "st",
};

const plainly = (text: string) =>
  text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f'’.]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9\u0080-\uffff]+/g, " ").trim();

const shorten = (plain: string) => plain.replace(/martin luther king( j(unio)?r)?/, "mlk").split(" ").map((word) => SHORT[word] ?? word).join(" ");

function entry(name: string, kind: string | undefined, spots: LngLat[], zoom: number, behind: number): Entry {
  const long = plainly(name);
  const plain = shorten(long);
  const short = plain.split(" ");
  const spelledOut = Object.keys(SHORT).filter((word) => short.includes(SHORT[word]));
  return { name, kind, spots, zoom, plain, words: [...long.split(" "), ...short, ...spelledOut], behind };
}

const ours: Entry[] = [
  ...areas.map(({ name, longitude, latitude }) => entry(name, "neighborhood", [[longitude, latitude]], AREA_ZOOM, 0.1)),
  ...places.map(({ name, longitude, latitude }) => entry(name, undefined, [[longitude, latitude]], 17, 0)),
];

/** The names collected by scripts/update-search.mjs. */
export const loadPlaces = onDemand("search.json", (kinds: Record<string, [string, ...number[]][]>) =>
  Object.entries(kinds).flatMap(([kind, names]) =>
    names.map(([name, ...numbers]) => {
      const spots = Array.from({ length: numbers.length / 2 }, (_, i): LngLat => [numbers[i * 2], numbers[i * 2 + 1]]);
      return entry(name, kind, spots, ZOOMS[kind] ?? CLOSE, / stop$/.test(kind) ? 0.6 : kind === "street" ? 0.2 : 0.3);
    }),
  ),
);

type Numbered = Pick<Entry, "name" | "plain" | "words"> & { street: Street };

/** The house numbers collected by scripts/update-addresses.mjs. */
export const loadStreets = onDemand("addresses.json", (streets: Street[]) => streets.map((street): Numbered => ({ ...entry(street[0], undefined, [], BLOCK, 0), street })));

function searchAddresses(text: string, streets: Numbered[], around: LngLat): Found[] {
  const address = readAddress(text);
  const asked = plainly(address?.street ?? "");
  if (!address || !asked) return [];
  return streets
    .flatMap(({ name, plain, words, street }) => {
      const score = fit(asked, plain, words);
      const spot = score === undefined ? undefined : findNumber(street, address.number);
      if (score === undefined || !spot) return [];
      const full = `${address.number} ${name}`;
      return [{ score: score + (spot.off ? 1.5 : 0) + Math.min(0.5, meters(spot.at, around) / 20000), found: { key: full, name: full, kind: "address", at: spot.at, zoom: BLOCK } }];
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, MOST_ADDRESSES)
    .map(({ found }) => found);
}

const meters = ([ax, ay]: LngLat, [bx, by]: LngLat) => Math.hypot((ax - bx) * 78000, (ay - by) * 111000);

const WAY = /^(ne|nw|se|sw|n|s|e|w) /;

/** Lower is better. Undefined if some word doesn't fit. */
function fit(asked: string, plain: string, words: string[]): number | undefined {
  if (!asked.split(" ").every((part) => words.some((word) => word.startsWith(part)))) return undefined;
  const short = shorten(asked);
  if (plain === short) return 0;
  // "Alberta" is a fine way to ask for NE Alberta.
  return plain.startsWith(short) || plain.replace(WAY, "").startsWith(short) ? 1 : 2;
}

/** An event answers to its name, or a little less eagerly to where it is. */
function fitEvent(asked: string, { title, place = "" }: TownEvent): number | undefined {
  const fits = [title, place, `${title} ${place}`].flatMap((text, i) => {
    const plain = plainly(text);
    const short = shorten(plain);
    const score = fit(asked, short, [...plain.split(" "), ...short.split(" ")]);
    return score === undefined ? [] : [i ? score + 0.6 : score];
  });
  return fits.length ? Math.min(...fits) : undefined;
}

/** Something under the clouds is only pointed at, like an event out there. */
function orInTheFog(found: Found): Found {
  if (!("at" in found) || isClear(found.at)) return found;
  return { ...found, kind: "out in the fog", at: onTheMap(found.at).at, zoom: FOG_ZOOM };
}

/** The best few matches. The closer one wins when two are as good. */
export function search(text: string, people: Person[], events: TownEvent[], placesListed: Entry[], streets: Numbered[], around: LngLat): Found[] {
  const asked = plainly(text);
  if (!asked) return [];
  const found: { score: number; found: Found; at?: LngLat }[] = [];
  for (const person of people) {
    const plain = plainly(person.name);
    const score = fit(asked, plain, plain.split(" "));
    if (score !== undefined) found.push({ score: score - 0.1, found: { key: person.id, name: person.name, person } });
  }
  // Soonest first already, and the sort keeps it that way.
  for (const event of events) {
    const score = fitEvent(asked, event);
    if (score !== undefined) found.push({ score, found: { key: `event ${event.id}`, name: event.title, event } });
  }
  for (const { name, kind, spots, zoom, plain, words, behind } of [...ours, ...placesListed]) {
    const score = fit(asked, plain, words);
    if (score === undefined) continue;
    const at = spots.reduce((best, spot) => (meters(spot, around) < meters(best, around) ? spot : best));
    found.push({ score: score + behind + Math.min(0.5, meters(at, around) / 20000), at, found: { key: `${name} ${kind} ${at}`, name, kind, at, zoom } });
  }
  found.sort((a, b) => a.score - b.score);
  // Some of our own places are in the map data too.
  const named = found
    .filter(({ at, found: { name } }, i) => !at || !found.slice(0, i).some((other) => other.at && other.found.name === name && meters(other.at, at) < 700))
    .map((match) => match.found);
  return [...searchAddresses(text, streets, around), ...named].slice(0, MOST).map(orInTheFog);
}
