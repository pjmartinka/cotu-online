// Two or three people doing something together: walking up to each other,
// getting on with it, and going their own ways again. The drawings, and how long
// each lasts, are in draw/together.ts.
import type { Flat } from "../map/ground";
import { type TogetherName, TOGETHER, togetherFor } from "./draw/together";
import type { Crowd, Walker } from "./Crowd";
import { knockOver } from "./play";

export type Group = {
  name: TogetherName;
  /** In the order they're drawn. The first decides where they walk. */
  members: Walker[];
  /** The middle of it, on the ground. */
  at: Flat;
  /** When they gave up waiting for each other, or when they started. */
  start: number;
  until: number;
  /** Still walking up to each other. */
  meeting: boolean;
};

const MOST = 3; // Groups at once, or it stops being special. PeopleLayer has room for this many.
const PATIENCE = 14; // Seconds to get there.
const STEP_UP = 9; // Meters a second.
const PERSON = 150; // How tall everyone is in the drawings.

const between = (low: number, high: number) => low + Math.random() * (high - low);
const any = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

const lately: TogetherName[] = [];

/** Finds someone with a like mind, or two, within this many meters. Says whether it worked. */
export function meet(crowd: Crowd, w: Walker, reach: number): boolean {
  if (crowd.groups.length >= MOST || !crowd.isFree(w)) return false;
  const away = (o: Walker) => Math.hypot(o.x - w.x, o.y - w.y);
  const near = crowd.walkers.filter((o) => o !== w && crowd.isFree(o) && away(o) < reach).sort((a, b) => away(a) - away(b));
  if (!near.length) return false;
  const members = [w, ...near.slice(0, Math.random() < 0.6 ? 2 : 1)];
  const middle = (axis: "x" | "y") => members.reduce((sum, o) => sum + o[axis], 0) / members.length;
  const at: Flat = [middle("x"), middle("y")];
  if (!members.every((o) => crowd.clearWay(o, ...at))) return false;
  // Whoever is furthest left on the screen goes there.
  const { right } = crowd.sight;
  members.sort((a, b) => (a.x - b.x) * right[0] + (a.y - b.y) * right[1]);
  const name = any(togetherFor(members.length).filter((option) => !lately.includes(option)));
  lately.push(name);
  if (lately.length > 5) lately.shift();
  const group: Group = { name, members, at, start: crowd.time + PATIENCE, until: 0, meeting: true };
  for (const member of members) {
    member.together = group;
    member.streets = undefined;
  }
  crowd.groups.push(group);
  return true;
}

/** Whether everyone faces left, on the screen. */
export const facesLeft = ({ dx, dy }: Walker, { sight: { right } }: Crowd) => dx * right[0] + dy * right[1] < -0.1;

/** Moves a group on. Says whether they're still at it. */
export function carryOnTogether(crowd: Crowd, group: Group, seconds: number, awake: (walker: Walker) => boolean): boolean {
  const { members, name } = group;
  const { speed, lasts, falls = 0, then } = TOGETHER[name];
  // Someone was poked, picked up or called away.
  if (members.some((w) => w.together !== group || !crowd.walkers.includes(w))) return part(crowd, group, falls > 0 && !group.meeting);
  if (group.meeting) {
    const there = members.map((w, i) => approach(w, spotOf(crowd, group, i), seconds));
    if (there.includes(false) && crowd.time < group.start) return true;
    // Someone couldn't make it.
    if (there.includes(false)) return part(crowd, group, false);
    group.meeting = false;
    begin(crowd, group, lasts);
  }
  if (crowd.time > group.until) {
    if (!then) return part(crowd, group, Math.random() < falls);
    group.name = then;
    begin(crowd, group, TOGETHER[then].lasts);
  }
  const [first] = members;
  if (speed && awake(first)) {
    [first.x, first.y] = group.at;
    crowd.walk(first, seconds, speed);
    group.at = [first.x, first.y];
  }
  const { tall, steep } = crowd.sight;
  members.forEach((w, i) => {
    [w.x, w.y] = spotOf(crowd, group, i);
    w.up = ((TOGETHER[group.name].spots[i][1] ?? 0) * tall) / PERSON / steep;
  });
  return true;
}

function begin(crowd: Crowd, group: Group, lasts: [number, number]) {
  group.start = crowd.time;
  group.until = crowd.time + between(...lasts);
  for (const w of group.members) {
    w.moving = false;
    // The pictures face right.
    [w.dx, w.dy] = crowd.sight.right;
  }
}

/** Where on the ground each of them belongs. */
function spotOf(crowd: Crowd, { name, members, at, meeting }: Group, i: number): Flat {
  const { tall, right } = crowd.sight;
  const way = !meeting && facesLeft(members[0], crowd) ? -1 : 1;
  const off = (TOGETHER[name].spots[i][0] * way * tall) / PERSON;
  return [at[0] + right[0] * off, at[1] + right[1] * off];
}

/** Walks them there. Says whether they've made it. */
function approach(w: Walker, [x, y]: Flat, seconds: number): boolean {
  const gap = Math.hypot(x - w.x, y - w.y);
  const step = STEP_UP * seconds;
  w.moving = gap > step;
  if (!w.moving) {
    [w.x, w.y] = [x, y];
    return true;
  }
  w.dx = (x - w.x) / gap;
  w.dy = (y - w.y) / gap;
  w.x += w.dx * step;
  w.y += w.dy * step;
  w.steps += seconds * 1.8;
  return false;
}

/** Everyone goes their own way, whether or not they fall over first. */
function part(crowd: Crowd, group: Group, tumble: boolean): false {
  for (const w of group.members) {
    w.mingleAt = crowd.time + between(30, 80);
    if (w.together !== group) continue;
    w.together = undefined;
    w.actAt = crowd.time + between(8, 30);
    w.moving = false;
    if (tumble) {
      const { size } = crowd;
      knockOver(crowd, w, [between(-90, 90) * size, between(-90, 90) * size], size);
      continue;
    }
    w.up = 0;
    // The drawing may have reached into a building, but nobody should end up in one.
    if (crowd.groundAt(w.x, w.y) !== 0) [w.x, w.y] = group.at;
  }
  return false;
}
