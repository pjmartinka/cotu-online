// Talks to the script in the Google Sheet (`sheet/town.gs`), which holds
// everyone's characters and reads the shared calendar.
import { type RawEvent, isRawEvent } from "../events/calendar";
import type { LngLat } from "../map/ground";
import type { Pair, Person, Tie } from "../people/crew";
import { type Look, repairLook } from "../people/look";
import { NAME_LENGTH, SAYS_LENGTH, isSpot, loadMe } from "../people/me";
import { type MyVouch, type Vouch, readSpot } from "../vouches/vouches";
import { type Invite, type Pass, loadPass } from "./invite";

export type Town = {
  people: Person[];
  /** Missing when the calendar couldn't be read. */
  events?: RawEvent[];
  /** Pairs of an event's ID and the ID of someone going to it. */
  going: [string, string][];
  /** Missing when the Sheet's script is from before people could vouch for places. */
  vouches?: Vouch[];
  /** The visitor, as the town knows them. */
  you?: Person & { key: string };
  /** Ways to know someone, the usual ones first. Missing when the Sheet's script is from before people had connections. */
  words?: string[];
  /** Who among the others knows whom. Missing when the Sheet's script is from before the network view. */
  between?: Pair[];
  /** Whoever sent the invite, as long as the visitor has no character. */
  inviter?: string;
  /** Came with the link that can take over anyone's character, for getting back in. */
  master?: boolean;
};

/** "link" means the invite was replaced. "worn" means enough people used it. "full" means there's no room for more people. */
export type Refusal = "link" | "worn" | "full";
const isRefusal = (error: unknown): error is Refusal => error === "link" || error === "worn" || error === "full";

const COPY = "cotu-online.town";
const PATIENCE = 30_000;

function readPerson(value: unknown): Person | undefined {
  const { id, name, home, favorite, look, says, near, how, asks, via, far, homeHidden } = (value ?? {}) as Record<string, unknown>;
  if (typeof id !== "string" || typeof name !== "string" || !isSpot(favorite)) return undefined;
  return {
    id,
    name: name.slice(0, NAME_LENGTH),
    // Only friends' homes are passed on.
    ...(isSpot(home) && !homeHidden ? { home } : { home: favorite, homeHidden: true }),
    favorite,
    look: repairLook((look ?? {}) as Partial<Look>),
    // Missing when the Sheet's script is from before people could talk.
    says: typeof says === "string" ? says.slice(0, SAYS_LENGTH) : undefined,
    ...((near === 1 || near === 2 || near === 3) && { near }),
    ...(typeof how === "string" && { how }),
    ...(asks === true && { asks }),
    ...(Array.isArray(via) && typeof via[0] === "string" && typeof via[1] === "string" && { via: [via[0], via[1], Number(via[2]) || 0] as Tie["via"] }),
    ...(Array.isArray(far) && typeof far[0] === "string" && { far: [far[0], Number(far[1]) || 3] as Tie["far"] }),
  };
}

function readVouch(value: unknown): Vouch | undefined {
  if (!Array.isArray(value)) return undefined;
  const [name, kind, at, who] = value;
  const spot = readSpot(name, kind, at);
  return spot && typeof who === "string" ? { ...spot, who } : undefined;
}

function readTown(value: unknown): Town | undefined {
  const { people, events, going, vouches, you, words, between, inviter, master } = (value ?? {}) as Record<string, unknown>;
  if (!Array.isArray(people)) return undefined;
  const mine = readPerson(you);
  const key = (you as { key?: unknown } | undefined)?.key;
  return {
    people: people.map(readPerson).filter((person) => person !== undefined),
    events: Array.isArray(events) ? events.filter(isRawEvent) : undefined,
    going: Array.isArray(going) ? going.filter((pair) => Array.isArray(pair) && pair.length === 2 && pair.every((id) => typeof id === "string")) : [],
    vouches: Array.isArray(vouches) ? vouches.map(readVouch).filter((vouch) => vouch !== undefined) : undefined,
    you: mine && typeof key === "string" ? { ...mine, key } : undefined,
    words: Array.isArray(words) ? words.filter((word) => typeof word === "string") : undefined,
    between: Array.isArray(between) ? between.filter((pair): pair is Pair => Array.isArray(pair) && pair.length === 3 && pair.every((part) => typeof part === "string")) : undefined,
    inviter: typeof inviter === "string" ? inviter : undefined,
    master: master === true,
  };
}

export type Saving = { id: string; key?: string; name: string; look: Look; home: LngLat; favorite: LngLat; says?: string };

/** Sends a question to the script and hands back its answer, whatever that is. */
export async function askScript({ script, word, old }: Invite, question: object): Promise<object> {
  const townId = loadMe()?.townId;
  const me: Partial<Pass> | undefined = loadPass() ?? (townId ? { id: townId } : undefined);
  const response = await fetch(`https://script.google.com/macros/s/${script}/exec`, {
    method: "POST",
    // Sent as plain text, because Google's scripts can't answer the extra
    // question browsers ask before sending anything else to another site.
    body: JSON.stringify({ v: 2, word, old, me, ...question }),
    credentials: "omit",
    signal: AbortSignal.timeout(PATIENCE),
  });
  return response.json();
}

export type Going = { event: string; person: string; yes: boolean };

export type Vouching = { person: string; places: MyVouch[] };

/** Something the visitor says about how they know someone. */
export type MyTie = { who: string } & (
  | { how: string }
  /** They don't, actually. */
  | { no: true }
  /** Neither should see the other. */
  | { apart: true }
);

/** Fetches the town, first saving someone, their plans, vouches or ties if asked. Throws if it can't be reached. */
export async function askTown(invite: Invite, asked: { save?: Saving; going?: Going; vouch?: Vouching; ties?: MyTie[]; /** Someone to become. */ me?: { id: string } }): Promise<Town | Refusal> {
  const answer = await askScript(invite, asked);
  const { error } = answer as { error?: string };
  if (isRefusal(error)) return error;
  const town = readTown(answer);
  if (!town) throw new Error(`The town's answer made no sense: ${error ?? "nothing readable"}`);
  return town;
}

/** What became of a feature request. "old" means the Sheet's script is from before there were any. */
export type RequestAnswer = "noted" | "old" | Refusal;

export async function sendRequest(invite: Invite, request: { text: string; from?: string }): Promise<RequestAnswer> {
  const answer = (await askScript(invite, { request })) as { noted?: boolean; error?: string; people?: unknown };
  if (answer.noted) return "noted";
  if (isRefusal(answer.error)) return answer.error;
  if (answer.people) return "old";
  throw new Error(`The request wasn't saved: ${answer.error ?? "nothing readable"}`);
}

/** The code for my own invite link. "stopped" means whoever keeps the Sheet turned it off. */
export async function getInviteCode(invite: Invite): Promise<{ code: string } | "stopped"> {
  const { code, error } = (await askScript(invite, { invite: true })) as { code?: unknown; error?: string };
  if (typeof code === "string") return { code };
  if (error === "stopped") return error;
  throw new Error(`There's no invite: ${error ?? "nothing readable"}`);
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
