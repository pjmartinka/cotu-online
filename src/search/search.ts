// Finds places and people by name. Everything happens on the visitor's device,
// so nobody else learns what they were looking for.
import type { LngLat } from "../map/ground";
import { areas, places } from "../map/places";
import type { Person } from "../people/crew";

export type Found = { key: string; name: string } & ({ person: Person } | { kind?: string; at: LngLat; zoom: number });

/** A name, all its spots, and the words someone might type for it. */
type Entry = { name: string; kind?: string; spots: LngLat[]; zoom: number; words: string[]; plain: string; behind: number };

const MOST = 6;
const AREA_ZOOM = 14;
const ZOOMS: Record<string, number> = { neighborhood: 14.6, street: 16.4, trail: 16.4, park: 16.2, cemetery: 16.2, "golf course": 15.6, hospital: 16.8, stadium: 16.8 };
const CLOSE = 17.8;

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

let listed: Promise<Entry[]> | undefined;

/** The names collected by scripts/update-search.mjs. Only fetched once someone searches. */
export function loadPlaces(): Promise<Entry[]> {
  listed ??= fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/search.json`)
    .then((response) => {
      if (!response.ok) throw new Error(`The place names answered ${response.status}`);
      return response.json() as Promise<Record<string, [string, ...number[]][]>>;
    })
    .then((kinds) =>
      Object.entries(kinds).flatMap(([kind, names]) =>
        names.map(([name, ...numbers]) => {
          const spots = Array.from({ length: numbers.length / 2 }, (_, i): LngLat => [numbers[i * 2], numbers[i * 2 + 1]]);
          return entry(name, kind, spots, ZOOMS[kind] ?? CLOSE, / stop$/.test(kind) ? 0.6 : kind === "street" ? 0.2 : 0.3);
        }),
      ),
    )
    .catch((error) => {
      // Tries again next time.
      listed = undefined;
      throw error;
    });
  return listed;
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

/** The best few matches. The closer one wins when two are as good. */
export function search(text: string, people: Person[], placesListed: Entry[], around: LngLat): Found[] {
  const asked = plainly(text);
  if (!asked) return [];
  const found: { score: number; found: Found; at?: LngLat }[] = [];
  for (const person of people) {
    const plain = plainly(person.name);
    const score = fit(asked, plain, plain.split(" "));
    if (score !== undefined) found.push({ score: score - 0.1, found: { key: person.id, name: person.name, person } });
  }
  for (const { name, kind, spots, zoom, plain, words, behind } of [...ours, ...placesListed]) {
    const score = fit(asked, plain, words);
    if (score === undefined) continue;
    const at = spots.reduce((best, spot) => (meters(spot, around) < meters(best, around) ? spot : best));
    found.push({ score: score + behind + Math.min(0.5, meters(at, around) / 20000), at, found: { key: `${name} ${kind} ${at}`, name, kind, at, zoom } });
  }
  found.sort((a, b) => a.score - b.score);
  // Some of our own places are in the map data too.
  return found
    .filter(({ at, found: { name } }, i) => !at || !found.slice(0, i).some((other) => other.at && other.found.name === name && meters(other.at, at) < 700))
    .slice(0, MOST)
    .map((match) => match.found);
}
