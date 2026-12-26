// Made-up events, for visitors without an invite. This file is public: never put
// a real event or person in it.
import type { LngLat } from "../map/ground";
import { onTheMap } from "./faraway";

export type TownEvent = {
  id: string;
  title: string;
  place?: string;
  /** Missing when nobody knows where it is. */
  at?: LngLat;
  /** Where it really is, if that's outside Portland. Then its sign is in the fog. */
  away?: string;
  start: Date;
  end: Date;
  allDay?: boolean;
  /** When it comes around again after this time, if it repeats. */
  later?: Date[];
  note: string;
  /** Ids of whoever is going. The sign is gray without any. They stand around at the spot while it's on. */
  there: string[];
  /** Nobody can say they're going, because the Sheet's script is an old one. */
  closed?: boolean;
};

type Sample = Omit<TownEvent, "at" | "away" | "start" | "end"> & {
  at: LngLat;
  /** 0 is Sunday. Without a day and hour, the event is always on right now. */
  day?: number;
  hour?: number;
  hours: number;
};

const samples: Sample[] = [
  { id: "balloon-practice", title: "Balloon practice", place: "Waterfront", at: [-122.6727, 45.516], hours: 3, note: "Hold on tight, bend your knees, and try not to land in the river.", there: ["heather", "mannie"] },
  { id: "sketch-club", title: "Sketch club", place: "Park Blocks", at: [-122.6832, 45.5152], day: 2, hour: 18, hours: 2, note: "Draw a building you like. Wobbly lines encouraged.", there: [] },
  { id: "pigeon-census", title: "Pigeon census", place: "Park Blocks", at: [-122.6832, 45.5152], day: 3, hour: 12, hours: 1, note: "Count them. Compare notes. Agree on nothing.", there: ["mannie", "renee"] },
  { id: "jug-karaoke", title: "Jug band karaoke", place: "Sandy Jug", at: [-122.58651, 45.54948], day: 4, hour: 20, hours: 3, note: "Bring something to blow into.", there: ["louise", "anna"] },
  { id: "kite-night", title: "Night kites", place: "Mount Tabor", at: [-122.5945, 45.5122], day: 5, hour: 19, hours: 2, note: "Glow sticks on the tails. Meet at the top.", there: ["tiuak", "tamera"] },
  { id: "moss-walk", title: "Moss appreciation walk", place: "Washington Park", at: [-122.7075, 45.5185], day: 6, hour: 10, hours: 2, note: "Slow, damp and very green.", there: ["crosbie", "hillalum"] },
  { id: "duck-regatta", title: "Paper boat regatta", place: "Laurelhurst Park", at: [-122.6259, 45.521], day: 6, hour: 14, hours: 3, note: "Fold a boat, launch it on the pond, cheer loudly. Ducks have right of way.", there: ["anna", "renee"] },
  { id: "bridge-hum", title: "Bridge humming", place: "Cathedral Park", at: [-122.7605, 45.5875], day: 1, hour: 17, hours: 1, note: "Stand under the arches and hum one long note together.", there: [] },
  { id: "hot-springs", title: "Hot springs, allegedly", place: "Bagby", at: [-122.1737, 44.9359], day: 0, hour: 9, hours: 9, note: "No cell service. Someone has to drive a Subaru.", there: ["emery", "louise"] },
];

/** Every event's next time around, soonest first. */
export function comingUp(now = new Date()): TownEvent[] {
  return samples
    .map(({ day, hour, hours, at, ...event }) => {
      const start = new Date(now);
      if (day === undefined || hour === undefined) start.setHours(now.getHours() - 1, 0, 0, 0);
      else {
        start.setDate(now.getDate() + ((day - now.getDay() + 7) % 7));
        start.setHours(hour, 0, 0, 0);
        if (start.getTime() + hours * 3600_000 <= now.getTime()) start.setDate(start.getDate() + 7);
      }
      const later = day === undefined ? [] : [7, 14].map((days) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + days, hour));
      return { ...event, ...onTheMap(at), start, end: new Date(start.getTime() + hours * 3600_000), later };
    })
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

export const isOn = (event: TownEvent, now = new Date()) => event.start <= now && now < event.end;

// Always Portland's time, even for a friend who's traveling.
const inZone = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", ...options });
  return (date: Date) => format.format(date);
};
const fullClock = inZone({ hour: "numeric", minute: "2-digit" });
const weekdayOf = inZone({ weekday: "long" });
const dateOf = inZone({ weekday: "short", month: "short", day: "numeric" });
const numbersOf = inZone({ year: "numeric", month: "numeric", day: "numeric" });
const clock = (date: Date) => fullClock(date).replace(":00", "");
const dayNumber = (date: Date) => Math.round(Date.parse(`${numbersOf(date)} UTC`) / 86_400_000);

const MOST_LATER = 3;

/** Such as "And again Sun, Jan 3 and Sun, Jan 10". Nothing if it only happens once. */
export function againText({ later = [] }: TownEvent): string {
  if (!later.length) return "";
  const dates = later.slice(0, MOST_LATER).map(dateOf);
  if (later.length > MOST_LATER) return `And again ${dates.join("; ")} and so on`;
  return `And again ${[dates.slice(0, -1).join("; "), dates.at(-1)].filter(Boolean).join(" and ")}`;
}

/** Such as "Now, until 4 PM", "Today, 6 PM", "Tuesday, 6 PM" or "Thu, Jan 21, all day". */
export function whenText(event: TownEvent, now = new Date()): string {
  const { start, end, allDay } = event;
  const nameDay = (date: Date) => {
    const days = dayNumber(date) - dayNumber(now);
    return days === 0 ? "Today" : days === 1 ? "Tomorrow" : days > 1 && days < 7 ? weekdayOf(date) : dateOf(date);
  };
  if (allDay) {
    // The end is midnight after the last day.
    const last = new Date(end.getTime() - 3600_000);
    const first = start < now ? now : start;
    return dayNumber(last) > dayNumber(first) ? `${nameDay(first)} to ${nameDay(last).replace("Tomorrow", "tomorrow")}` : `${nameDay(first)}, all day`;
  }
  if (isOn(event, now)) return dayNumber(end) - dayNumber(now) > 1 ? `Now, until ${nameDay(end)}` : `Now, until ${clock(end)}`;
  return `${nameDay(start)}, ${clock(start)}`;
}
