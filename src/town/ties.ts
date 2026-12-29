// Who knows whom, in words, and what the visitor has said about it that the
// Sheet doesn't know yet.
import type { Person } from "../people/crew";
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
    const { how, asks, via, ...person } = friend;
    return "how" in tie ? { ...person, near: 1, how: tie.how } : { ...person, near: 3 };
  });
}

// Words for what people are, rather than where they met.
const ARE = ["buddies", "neighbors", "roommates", "family"];

const list = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}` : words[0]);

/** "You know Renee from soccer", or "Renee is buddies with Anna". It can be several words, with commas between them. */
export function knows(who: string, how: string, whom: string) {
  const words = how.split(",").map((word) => word.trim()).filter(Boolean);
  const are = words.filter((word) => ARE.includes(word.toLowerCase()));
  const from = words.filter((word) => !are.includes(word) && word.toLowerCase() !== "happenstance");
  const chance = words.length > are.length + from.length ? `${from.length ? "," : ""} by happenstance` : "";
  const you = who === "You";
  const start = are.length ? `${you ? "are" : "is"} ${list(are)} with` : you ? "know" : "knows";
  return `${who} ${start} ${whom}${from.length ? ` from ${list(from)}` : ""}${chance}`;
}

/** How the visitor is connected to someone, in one line. Nothing for made-up people. */
export function sayTie({ id, name, near, how, asks, via }: Person, everyone: Person[]): string | undefined {
  if (!near || id === MY_ID) return undefined;
  if (asks) return `${name} says ${knows("You", how ?? "", "you").replace(/^You/, "they")}`;
  if (near === 1) return how ? knows("You", how, name) : name;
  const friend = via && everyone.find((person) => person.id === via[0]);
  return friend ? knows(name, via[1], friend.name) : `You haven’t met ${name} yet`;
}
