import { type Flat, type LngLat, toMeters } from "../map/ground";
import type { TownEvent } from "./events";

const SAME_SPOT = 30; // Meters.

/** Everything coming up at one spot, which shares a sign. */
export type EventSpot = {
  key: string;
  at: LngLat;
  /** Soonest first. */
  events: TownEvent[];
  /** Whose name is on the sign: the soonest one that someone is going to, or else the soonest. */
  lead: TownEvent;
};

export function bySpot(events: TownEvent[]): EventSpot[] {
  const spots: { at: LngLat; middle: Flat; events: TownEvent[] }[] = [];
  for (const event of events) {
    if (!event.at) continue;
    const [x, y] = toMeters(...event.at);
    const known = spots.find(({ middle }) => Math.hypot(middle[0] - x, middle[1] - y) < SAME_SPOT);
    if (known) known.events.push(event);
    else spots.push({ at: event.at, middle: [x, y], events: [event] });
  }
  return spots.map(({ at, events }) => ({ key: at.join(), at, events, lead: events.find(({ there }) => there.length > 0) ?? events[0] }));
}
