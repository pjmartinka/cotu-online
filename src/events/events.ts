// Made-up events, so there's something going on before the real calendar is
// connected. This file is public: never put a real event or person in it.
import type { LngLat } from "../map/ground";

export type TownEvent = {
  id: string;
  title: string;
  place: string;
  at: LngLat;
  start: Date;
  end: Date;
  note: string;
  /** Ids of the townspeople who are going. */
  going: string[];
};

type Sample = Omit<TownEvent, "start" | "end"> & {
  /** 0 is Sunday. Without a day and hour, the event is always on right now. */
  day?: number;
  hour?: number;
  hours: number;
};

const samples: Sample[] = [
  { id: "balloon-practice", title: "Balloon practice", place: "Waterfront", at: [-122.6727, 45.516], hours: 3, note: "Hold on tight, bend your knees, and try not to land in the river.", going: ["biscuit", "tater", "waffles", "marzipan"] },
  { id: "sketch-club", title: "Sketch club", place: "Park Blocks", at: [-122.6832, 45.5152], day: 2, hour: 18, hours: 2, note: "Draw a building you like. Wobbly lines encouraged.", going: ["marzipan", "waffles", "dot"] },
  { id: "jug-karaoke", title: "Jug band karaoke", place: "Sandy Jug", at: [-122.58651, 45.54948], day: 4, hour: 20, hours: 3, note: "Bring something to blow into.", going: ["nutmeg", "clementine", "pogo", "sprocket"] },
  { id: "kite-night", title: "Night kites", place: "Mount Tabor", at: [-122.5945, 45.5122], day: 5, hour: 19, hours: 2, note: "Glow sticks on the tails. Meet at the top.", going: ["sprocket", "juniper", "biscuit"] },
  { id: "moss-walk", title: "Moss appreciation walk", place: "Washington Park", at: [-122.7075, 45.5185], day: 6, hour: 10, hours: 2, note: "Slow, damp and very green.", going: ["moss", "old-fig"] },
  { id: "duck-regatta", title: "Paper boat regatta", place: "Laurelhurst Park", at: [-122.6259, 45.521], day: 6, hour: 14, hours: 3, note: "Fold a boat, launch it on the pond, cheer loudly. Ducks have right of way.", going: ["clementine", "dot", "juniper", "tater"] },
  { id: "bridge-hum", title: "Bridge humming", place: "Cathedral Park", at: [-122.7605, 45.5875], day: 1, hour: 17, hours: 1, note: "Stand under the arches and hum one long note together.", going: ["pogo", "old-fig", "biscuit"] },
];

/** Every event's next time around, soonest first. */
export function comingUp(now = new Date()): TownEvent[] {
  return samples
    .map(({ day, hour, hours, ...event }) => {
      const start = new Date(now);
      if (day === undefined || hour === undefined) start.setHours(now.getHours() - 1, 0, 0, 0);
      else {
        start.setDate(now.getDate() + ((day - now.getDay() + 7) % 7));
        start.setHours(hour, 0, 0, 0);
        if (start.getTime() + hours * 3600_000 <= now.getTime()) start.setDate(start.getDate() + 7);
      }
      return { ...event, start, end: new Date(start.getTime() + hours * 3600_000) };
    })
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

export const isOn = (event: TownEvent, now = new Date()) => event.start <= now && now < event.end;

/** Such as "Now, until 4 PM", "Today, 6 PM" or "Tuesday, 6 PM". */
export function whenText(event: TownEvent, now = new Date()): string {
  const clock = (date: Date) =>
    date.toLocaleTimeString("en-US", { hour: "numeric", minute: date.getMinutes() ? "2-digit" : undefined });
  if (isOn(event, now)) return `Now, until ${clock(event.end)}`;
  const midnight = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((midnight(event.start) - midnight(now)) / 86_400_000);
  const weekday = event.start.toLocaleDateString("en-US", { weekday: "long" });
  const day = days === 0 ? "Today" : days === 1 ? "Tomorrow" : days < 7 ? weekday : `Next ${weekday}`;
  return `${day}, ${clock(event.start)}`;
}
