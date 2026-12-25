// The live feeds for buses, trains and planes. None of them can be read by a web
// page directly, so the script in the Google Sheet fetches them (see
// `sheet/town.gs`). Visitors without an invite see the made-up timetable.
import type { Invite } from "../town/invite";
import { askScript } from "../town/town";
import type { Report } from "./Traffic";

const EVERY = 20_000;

/** A row from the script: kind, id, name, sign, longitude, latitude, bearing, meters up, meters a second. */
function readReport(row: unknown): Report | undefined {
  if (!Array.isArray(row)) return undefined;
  const [kind, id, name, sign, longitude, latitude, bearing, high, speed] = row;
  if ((kind !== "bus" && kind !== "rail" && kind !== "plane") || typeof id !== "string" || !Number.isFinite(longitude) || !Number.isFinite(latitude)) return undefined;
  const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined);
  return { kind, id: `${kind} ${id}`, name: String(name), sign: String(sign), at: [longitude, latitude], bearing: number(bearing), high: number(high), speed: number(speed) };
}

/** Asks again and again while the page is in view. Returns a way to stop. */
export function watchTraffic(invite: Invite, onReports: (reports: Report[]) => void): () => void {
  let stopped = false;
  let timer = 0;
  const ask = async () => {
    if (!document.hidden) {
      try {
        const { moving } = (await askScript(invite, { live: true })) as { moving?: unknown };
        if (!stopped && Array.isArray(moving)) onReports(moving.map(readReport).filter((report) => report !== undefined));
      } catch (error) {
        // The timetable takes over, so there's nothing to tell the visitor.
        console.warn("The live traffic didn't answer.", error);
      }
    }
    if (!stopped) timer = window.setTimeout(ask, EVERY);
  };
  ask();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
  };
}
