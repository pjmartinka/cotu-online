// Talks to the script in the Google Sheet (`sheet/town.gs`), which holds
// everyone's characters and reads the shared calendar.
import { type RawEvent, isRawEvent } from "../events/calendar";
import type { LngLat } from "../map/ground";
import type { Person } from "../people/crew";
import { type Look, repairLook } from "../people/look";
import { NAME_LENGTH, SAYS_LENGTH, isSpot } from "../people/me";
import { type MyVouch, type Vouch, readSpot } from "../vouches/vouches";
import type { Invite } from "./invite";

export type Town = {
  people: Person[];
  /** Missing when the calendar couldn't be read. */
  events?: RawEvent[];
  /** Pairs of an event's ID and the ID of someone going to it. */
  going: [string, string][];
  /** Missing when the Sheet's script is from before people could vouch for places. */
  vouches?: Vouch[];
};

/** "link" means the invite was replaced. "full" means there's no room for more people. */
export type Refusal = "link" | "full";

const COPY = "cotu-online.town";
const PATIENCE = 30_000;

function readPerson(value: unknown): Person | undefined {
  const { id, name, home, favorite, look, says } = (value ?? {}) as Record<string, unknown>;
  if (typeof id !== "string" || typeof name !== "string" || !isSpot(home) || !isSpot(favorite)) return undefined;
  return {
    id,
    name: name.slice(0, NAME_LENGTH),
    home,
    favorite,
    look: repairLook((look ?? {}) as Partial<Look>),
    // Missing when the Sheet's script is from before people could talk.
    says: typeof says === "string" ? says.slice(0, SAYS_LENGTH) : undefined,
  };
}

function readVouch(value: unknown): Vouch | undefined {
  if (!Array.isArray(value)) return undefined;
  const [name, kind, at, who] = value;
  const spot = readSpot(name, kind, at);
  return spot && typeof who === "string" ? { ...spot, who } : undefined;
}

function readTown(value: unknown): Town | undefined {
  const { people, events, going, vouches } = (value ?? {}) as Record<string, unknown>;
  if (!Array.isArray(people)) return undefined;
  return {
    people: people.map(readPerson).filter((person) => person !== undefined),
    events: Array.isArray(events) ? events.filter(isRawEvent) : undefined,
    going: Array.isArray(going) ? going.filter((pair) => Array.isArray(pair) && pair.length === 2 && pair.every((id) => typeof id === "string")) : [],
    vouches: Array.isArray(vouches) ? vouches.map(readVouch).filter((vouch) => vouch !== undefined) : undefined,
  };
}

export type Saving = { id: string; name: string; look: Look; home: LngLat; favorite: LngLat; says?: string };

/** Sends a question to the script and hands back its answer, whatever that is. */
export async function askScript({ script, word }: Invite, question: object): Promise<object> {
  const response = await fetch(`https://script.google.com/macros/s/${script}/exec`, {
    method: "POST",
    // Sent as plain text, because Google's scripts can't answer the extra
    // question browsers ask before sending anything else to another site.
    body: JSON.stringify({ word, ...question }),
    credentials: "omit",
    signal: AbortSignal.timeout(PATIENCE),
  });
  return response.json();
}

export type Going = { event: string; person: string; yes: boolean };

export type Vouching = { person: string; places: MyVouch[] };

/** Fetches the town, first saving someone, their plans or their vouches if asked. Throws if it can't be reached. */
export async function askTown(invite: Invite, { save, going, vouch }: { save?: Saving; going?: Going; vouch?: Vouching }): Promise<Town | Refusal> {
  const answer = await askScript(invite, { save, going, vouch });
  const { error } = answer as { error?: string };
  if (error === "link" || error === "full") return error;
  const town = readTown(answer);
  if (!town) throw new Error(`The town's answer made no sense: ${error ?? "nothing readable"}`);
  return town;
}

/** What became of a feature request. "old" means the Sheet's script is from before there were any. */
export type RequestAnswer = "noted" | "old" | Refusal;

export async function sendRequest(invite: Invite, request: { text: string; from?: string }): Promise<RequestAnswer> {
  const answer = (await askScript(invite, { request })) as { noted?: boolean; error?: string; people?: unknown };
  if (answer.noted) return "noted";
  if (answer.error === "link" || answer.error === "full") return answer.error;
  if (answer.people) return "old";
  throw new Error(`The request wasn't saved: ${answer.error ?? "nothing readable"}`);
}

// The script takes a few seconds to answer, so the last answer is shown until then.
export function loadCopy(): Town | undefined {
  try {
    return readTown(JSON.parse(localStorage.getItem(COPY) ?? "null"));
  } catch {
    return undefined;
  }
}

export function keepCopy(town?: Town) {
  try {
    // The same shape as the script's answers.
    if (town) localStorage.setItem(COPY, JSON.stringify({ ...town, vouches: town.vouches?.map(({ name, kind, at, who }) => [name, kind, at, who]) }));
    else localStorage.removeItem(COPY);
  } catch {
    // Private windows may refuse. The next visit just starts slower.
  }
}
