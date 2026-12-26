// Turns entries from the shared Google Calendar into events for the map.
import type { LngLat } from "../map/ground";
import { places } from "../map/places";
import { isSpot } from "../people/me";
import type { TownEvent } from "./events";
import { onTheMap } from "./faraway";

/** An event as `sheet/town.gs` sends it. */
export type RawEvent = { /** Missing from an older script. */ id?: string; title: string; place: string; note: string; at: LngLat | null; allDay: boolean; start: number; end: number };

export const isRawEvent = (value: unknown): value is RawEvent => {
  const { id, title, place, note, at, start, end } = (value ?? {}) as Record<string, unknown>;
  return (id === undefined || typeof id === "string") && [title, place, note].every((text) => typeof text === "string") && (at === null || isSpot(at)) && Number.isFinite(start) && Number.isFinite(end);
};

// Places people name instead of giving an address.
const known: { names: string[]; at: LngLat }[] = [
  ...places.map(({ name, longitude, latitude }) => ({ names: [name], at: [longitude, latitude] as LngLat })),
  { names: ["Mt Tabor", "Mt. Tabor"], at: [-122.5945, 45.5122] },
  { names: ["Portland Art Museum", "PAM"], at: [-122.6834, 45.5162] },
  { names: ["Pioneer Courthouse Square", "Pioneer Square"], at: [-122.6793, 45.5189] },
  { names: ["Powell's City of Books", "Powell's"], at: [-122.6815, 45.5231] },
  { names: ["Providence Park"], at: [-122.6917, 45.5216] },
  { names: ["Moda Center"], at: [-122.6668, 45.5316] },
  { names: ["OMSI"], at: [-122.6658, 45.5084] },
  { names: ["Mount Hood", "Mt Hood", "Mt. Hood"], at: [-121.6959, 45.3735] },
  { names: ["Hood River"], at: [-121.5215, 45.7054] },
  { names: ["Cannon Beach"], at: [-123.9615, 45.8918] },
  { names: ["Astoria"], at: [-123.8313, 46.1879] },
  { names: ["Sauvie Island"], at: [-122.8159, 45.7098] },
  { names: ["Seattle"], at: [-122.3321, 47.6062] },
];

const straight = (text: string) => text.replaceAll("’", "'");

function knownPlace(text: string) {
  const words = straight(text);
  for (const { names, at } of known) {
    const name = names.find((n) => {
      const start = words.indexOf(straight(n));
      return start >= 0 && !/\w/.test(words[start - 1] ?? "") && !/\w/.test(words[start + n.length] ?? "");
    });
    if (name) return { name, at };
  }
  return undefined;
}

const SYMBOLS: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };

/** Calendar notes can hold bits of web page. This keeps the words, line breaks and links. */
export function plainNote(note: string): string {
  return note
    .replace(/<a\s[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gis, (_, link: string, text: string) => (text.includes("://") ? link : `${text} ${link}`))
    .replace(/<br\s*\/?>|<\/(p|div|li|ul|ol)>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name: string) => SYMBOLS[name])
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Everything that isn't over yet, soonest first. Of a repeating event, only the next one. */
export function fromCalendar(raw: RawEvent[], going: [string, string][] = [], now = new Date()): TownEvent[] {
  const repeats = new Map<string, RawEvent[]>();
  for (const event of raw.filter(({ end }) => end > now.getTime()).sort((a, b) => a.start - b.start)) {
    const key = `${event.title}\n${event.place}`;
    repeats.set(key, [...(repeats.get(key) ?? []), event]);
  }
  return [...repeats.values()]
    .map(([{ id, title, place, note, at, allDay, start, end }, ...later]) => {
      const words = plainNote(note);
      const named = at ? undefined : (knownPlace(place) ?? knownPlace(title) ?? knownPlace(words));
      const spot = at ?? named?.at;
      return {
        id: id ?? `calendar ${title} ${place}`,
        closed: id === undefined,
        title: title || "Something",
        place: place.replace(/, USA$/, "") || named?.name,
        ...(spot && onTheMap(spot)),
        start: new Date(start),
        end: new Date(end),
        allDay,
        later: later.map((again) => new Date(again.start)),
        note: words,
        there: going.filter(([event]) => event === id).map(([, person]) => person),
      };
    });
}
