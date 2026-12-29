// Two or three people doing something together: walking up to each other,
// getting on with it, and going their own ways again. The drawings, and how long
// each lasts, are in draw/together.ts.
import type { Flat } from "../map/ground";
import { type TogetherName, TOGETHER, togetherFor } from "./draw/together";
import { type Crowd, type Walker, sizeOf } from "./Crowd";
import { knockOver } from "./play";

export type Group = {
  name: TogetherName;
  /** In the order they're drawn. The first decides where they walk. */
  members: Walker[];
  /** The middle of it, on the ground. */
  at: Flat;
  /** When they give up waiting for each other. Later, when they started. */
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

const isReady = (crowd: Crowd, w: Walker) => crowd.groups.length < MOST && crowd.isFree(w);

/** Everyone else who's free, closest first. Only those drawn the same size, or the two wouldn't line up. */
function others(crowd: Crowd, w: Walker) {
  const away = (o: Walker) => Math.hypot(o.x - w.x, o.y - w.y);
  return crowd.walkers.filter((o) => o !== w && crowd.isFree(o) && sizeOf(o) === sizeOf(w)).sort((a, b) => away(a) - away(b)).map((o) => ({ o, far: away(o) }));
}

/** Finds someone with a like mind, or two, within this many meters. Says whether it worked. */
export function meet(crowd: Crowd, w: Walker, reach: number): boolean {
  if (!isReady(crowd, w)) return false;
  const near = others(crowd, w).filter(({ far }) => far < reach);
  if (!near.length) return false;
  const members = [w, ...near.slice(0, howMany()).map(({ o }) => o)];
  const middle = (axis: "x" | "y") => members.reduce((sum, o) => sum + o[axis], 0) / members.length;
  const at: Flat = [middle("x"), middle("y")];
  if (!members.every((o) => crowd.clearWay(o, ...at))) return false;
  // Whoever is furthest left on the screen goes there.
  const { right } = crowd.sight;
  members.sort((a, b) => (a.x - b.x) * right[0] + (a.y - b.y) * right[1]);
  gather(crowd, members, at);
  return true;
}

/** Has a friend or two come over by balloon. Says whether anyone could. */
export function invite(crowd: Crowd, w: Walker): boolean {
  if (!isReady(crowd, w) || !crowd.clearWay(w, w.x, w.y)) return false;
  const guests = others(crowd, w).map(({ o }) => o).filter((o) => !o.gathering).slice(0, 5).sort(() => Math.random() - 0.5).slice(0, howMany());
  if (!guests.length) return false;
  const group = gather(crowd, [w, ...guests], [w.x, w.y]);
  guests.forEach((guest, i) => {
    const spot = spotOf(crowd, group, i + 1);
    crowd.launch(guest, crowd.groundAt(...spot) === 0 ? spot : group.at, undefined, 12);
    // Taking off means dropping everything, this included.
    guest.together = group;
    group.start = Math.max(group.start, crowd.time + guest.flight!.length + PATIENCE);
  });
  return true;
}

const howMany = () => (Math.random() < 0.45 ? 2 : 1);

function gather(crowd: Crowd, members: Walker[], at: Flat): Group {
  const name = any(togetherFor(members.length).filter((option) => !lately.includes(option)));
  lately.push(name);
  if (lately.length > 5) lately.shift();
  const group: Group = { name, members, at, start: crowd.time + PATIENCE, until: 0, meeting: true };
  for (const member of members) {
    member.together = group;
    member.streets = undefined;
  }
  crowd.groups.push(group);
  return group;
}

/** Whether everyone faces left, on the screen. */
export const facesLeft = ({ dx, dy }: Walker, { sight: { right } }: Crowd) => dx * right[0] + dy * right[1] < -0.1;

/** Moves a group on. Says whether they're still at it. */
export function carryOnTogether(crowd: Crowd, group: Group, seconds: number, awake: (walker: Walker) => boolean): boolean {
  const { members, name } = group;
  const { speed, lasts, falls = 0 } = TOGETHER[name];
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
  if (crowd.time > group.until) return part(crowd, group, Math.random() < falls);
  const [first] = members;
  if (speed && awake(first)) {
    [first.x, first.y] = group.at;
    crowd.walk(first, seconds, speed);
    group.at = [first.x, first.y];
  }
  const { tall, steep } = crowd.sight;
  members.forEach((w, i) => {
    [w.x, w.y] = spotOf(crowd, group, i);
    w.up = ((TOGETHER[name].spots[i][1] ?? 0) * tall * sizeOf(w)) / PERSON / steep;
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
  const off = (TOGETHER[name].spots[i][0] * way * tall * sizeOf(members[0])) / PERSON;
  return [at[0] + right[0] * off, at[1] + right[1] * off];
}

/** Walks them there. Says whether they've made it. */
function approach(w: Walker, [x, y]: Flat, seconds: number): boolean {
  if (w.flight) return false;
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
    // Still on the way here? They'll land and carry on from there.
    if (w.flight) continue;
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
