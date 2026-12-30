// Who knows whom, in words, and what the visitor has said about it that the
// Sheet doesn't know yet.
import type { Pair, Person } from "../people/crew";
import { MY_ID } from "../people/me";
import type { MyTie } from "./town";

const KEY = "cotu-online.ties";

export function loadTies(): MyTie[] {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(kept) ? kept.filter((tie) => typeof tie?.who === "string") : [];
  } catch {
    return [];
  }
}

export function saveTies(ties: MyTie[]) {
  try {
    if (ties.length) localStorage.setItem(KEY, JSON.stringify(ties));
    else localStorage.removeItem(KEY);
  } catch {
    // They're still sent, unless the tab closes first.
  }
}

/** The town as it will look once the Sheet has these. */
export function withTies(friends: Person[], ties: MyTie[]): Person[] {
  if (!ties.length) return friends;
  return friends.flatMap((friend) => {
    const tie = ties.findLast(({ who }) => who === friend.id);
    if (!tie) return friend;
    if ("apart" in tie) return [];
    const { how, asks, via, far, ...person } = friend;
    return "how" in tie ? { ...person, near: 1, how: tie.how } : { ...person, near: 3 };
  });
}

/** Every pair the visitor can see: their own, then those between other people. */
export function pairsAmong(friends: Person[], between: Pair[] = []): Pair[] {
  const pairs = new Map<string, Pair>();
  const add = (pair: Pair) => pairs.set([pair[0], pair[1]].sort().join(" "), pair);
  between.forEach(add);
  for (const { id, near, how, via } of friends) {
    if (near === 1) add([MY_ID, id, how ?? ""]);
    else if (via) add([via[0], id, via[1]]);
  }
  return [...pairs.values()];
}

const list = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}` : words[0]);

/** What two people do together, to go before "with": for one person, then for "they". Nothing for words that say where they met. */
function together(word: string): [string, string] | undefined {
  const plain = word.toLowerCase();
  if (["buddies", "friends", "neighbors", "roommates", "housemates", "family", "coworkers", "teammates"].includes(plain)) return [`is ${plain}`, `are ${plain}`];
  if (plain === "work") return ["works", "work"];
  if (/^(soccer|basketball|softball|kickball|volleyball|tennis|pickleball|hockey)$/.test(plain)) return [`plays ${plain}`, `play ${plain}`];
  if (/(^|\s)(school|undergrad|college|kindergarten)$/.test(plain)) return [`went to ${word}`, `went to ${word}`];
  if (/\s(club|band|choir)$/.test(plain)) return [`is in ${word}`, `are in ${word}`];
  return undefined;
}

/** "Renee went to grad school with Anton", or "Renee knows Anton from dinner". It can be several words, with commas between them. */
export function knows(who: string, how: string, whom: string) {
  const words = how.split(",").map((word) => word.trim()).filter(Boolean);
  const form = who === "they" ? 1 : 0;
  const doing = words
    .flatMap((word) => together(word)?.[form] ?? [])
    // "Is buddies and in craft club".
    .map((what, i, all) => (/^(is|are) /.test(all[i - 1] ?? "") ? what.replace(/^(is|are) /, "") : what));
  const met = words.filter((word) => !together(word));
  const from = met.filter((word) => !["happenstance", "apps"].includes(word.toLowerCase()));
  const where = [
    ...(from.length ? [`from ${list(from)}`] : []),
    ...(met.some((word) => word.toLowerCase() === "apps") ? ["from the apps"] : []),
    ...(met.some((word) => word.toLowerCase() === "happenstance") ? ["by happenstance"] : []),
  ];
  const knowing = `${form ? "know" : "knows"} ${doing.length ? "them" : whom}${where.length ? ` ${list(where)}` : ""}`;
  if (!doing.length) return `${who} ${knowing}`;
  return `${who} ${list(doing)} with ${whom}${where.length ? `, and ${whom === "you" ? knowing.replace("them", "you") : knowing}` : ""}`;
}

/** Who connects the visitor to someone they don't know, in one line. Nothing for their own friends, or for made-up people. */
export function sayTie({ id, name, near, how, asks, via, far }: Person, everyone: Person[]): string | undefined {
  if (!near || id === MY_ID) return undefined;
  if (asks) return `${name} says ${knows("they", how ?? "", "you")}`;
  if (near === 1) return undefined;
  const friend = everyone.find((person) => person.id === (via ?? far)?.[0]);
  if (!friend) return `You haven’t met ${name} yet`;
  if (via) return knows(name, via[1], friend.name);
  return far && far[1] > 3 ? `${name} is a few friends away, through ${friend.name}` : `${name} is a friend of a friend of ${friend.name}`;
}
