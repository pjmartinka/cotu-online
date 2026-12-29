// Who's out on the map. A small town shows everybody. In a big one the visitor's
// friends are always out, and everyone else takes turns, a day at a time.
import type { Person } from "../people/crew";
import { MY_ID } from "../people/me";

const MOST = 40;

/** A number that looks random, but is the same all day for the same person. */
function draw(id: string, day: string) {
  let sum = 2166136261;
  for (const letter of day + id) sum = Math.imul(sum ^ letter.charCodeAt(0), 16777619);
  sum = Math.imul(sum ^ (sum >>> 15), 2246822507);
  return (sum ^ (sum >>> 13)) >>> 0;
}

/**
 * Picks who's out. Anyone in `wanted` always is, such as the people at an event.
 * People the visitor hasn't met are smaller, unless they're in `alike`.
 */
export function castFor(everyone: Person[], wanted: Set<string>, alike: Set<string>, now: Date): Person[] {
  const known = everyone.some(({ id }) => id === MY_ID);
  const day = now.toDateString();
  const isOut = ({ id, near }: Person) => id === MY_ID || !near || near === 1 || wanted.has(id);
  const out = everyone.filter(isOut);
  const turns = (near: 2 | 3) => everyone.filter((person) => person.near === near && !isOut(person)).sort((a, b) => draw(a.id, day) - draw(b.id, day));
  const [closer, further] = [turns(2), turns(3)];
  const chosen = new Set(out);
  // Two friends of friends for every stranger, for as long as both last.
  for (let i = 0; chosen.size < MOST && closer.length + further.length; i++) chosen.add(((i % 3 < 2 && closer.shift()) || further.shift() || closer.shift())!);
  return everyone.filter((person) => chosen.has(person)).map((person) => (known && person.near === 3 && !alike.has(person.id) ? { ...person, small: true } : person));
}
