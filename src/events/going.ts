// Which events the visitor is going to. Like their character, it's kept only in
// this browser, and forgotten once the event is over.
import type { TownEvent } from "./events";

const KEY = "cotu-online.going";
type Saved = Record<string, number>; // Event id to when it ends.

export function loadGoing(): Saved {
  try {
    const saved = Object.entries(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Saved);
    return Object.fromEntries(saved.filter(([, end]) => Number.isFinite(end) && end > Date.now()));
  } catch {
    return {};
  }
}

export function withAnswer(going: Saved, event: TownEvent, yes: boolean): Saved {
  const { [event.id]: _, ...rest } = going;
  const next = yes ? { ...rest, [event.id]: event.end.getTime() } : rest;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private windows may refuse. The answer still holds until the tab closes.
  }
  return next;
}
