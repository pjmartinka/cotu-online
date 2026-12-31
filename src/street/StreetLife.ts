// Cars, bikes and people on foot, all made up, and only around where someone is
// looking up close. Everyone follows whoever is ahead of them, and has to be let
// into a junction: two of them only get in together if they can't bump into each other.
import type { Flat } from "../map/ground";
import { roadHeight, roadUnder } from "../map/sketch/models/bridges";
import { LOOKS } from "./drawStreetLife";
import type { Road } from "./buildRoads";
import { type Junction, type Kind, type Lane, type Link, type Move, type Signs, buildNet, endOf, hasSidewalk, lightFor, loadSigns, movesFrom, onLane, reachOf } from "./StreetNet";

const KINDS: Kind[] = ["car", "bike", "walk"];
/** The most there can ever be. */
const MOST: Record<Kind, number> = { car: 90, bike: 24, walk: 70 };
const SPEED_UP: Record<Kind, number> = { car: 2, bike: 1.2, walk: 3 };
const BRAKE: Record<Kind, number> = { car: 3, bike: 2.5, walk: 4 };
const GAP: Record<Kind, number> = { car: 1.8, bike: 1.2, walk: 0.8 };
const TURNING = 3.6; // Meters a second, for cars.
const FADE = 0.7; // Seconds to show up or go away.
const REFRESH = 0.6; // Seconds between looking at which roads are around.
const HALT = 0.8; // Seconds at a stop sign.
const RETHINK = 14; // Seconds before trying another way.
const GIVE_UP = 50;
const IN_TWOS = 0.35;
const PATIENCE = 6; // Seconds of letting others go first. After that, it's their turn.
const COMING = 30; // Meters. Closer than this, whoever has to yield waits for them.

/** How many there are for every kilometer. */
function crowdOf(kind: Kind, { road: { rank, busy, isRaised }, isBikeway }: Link) {
  if (kind === "car") return [0, 2.4, 11, 18, 20][rank];
  if (kind === "bike") return isBikeway ? 3 : [0, 0.15, 0.4, 0.4, 0.2][rank];
  // Bridges for cars have no room for them.
  if (isRaised && rank) return 0;
  return [2.5, 2.2, 3.5, 4.5, 4.5][rank] + Math.min(busy, 5) * 4;
}

export type Mover = {
  kind: Kind;
  /** Which one of the drawings. */
  look: number;
  /** Someone walking along beside them. */
  mate?: number;
  size: number;
  long: number;
  wide: number;
  fast: number;
  /** It's on this lane, unless it's in the middle of its move to the next. */
  lane: Lane;
  isMoving: boolean;
  /** Meters along the lane or the move, to its middle. */
  along: number;
  speed: number;
  move?: Move;
  /** It may go into the junction. It counts as in there until it's all the way out. */
  isLetIn: boolean;
  out?: Junction;
  waited: number;
  halted: number;
  solid: number;
  isLeaving: boolean;
  /** Something big is right on top of it. */
  isCovered: boolean;
  /** Meters covered, for legs and pedals. */
  far: number;
  x: number;
  y: number;
  up: number;
  /** Meters up for every meter ahead. */
  rise: number;
  heading: number;
  /** There's a raised road above. */
  isUnder: boolean;
  /** On the lower of two decks. */
  isStacked?: boolean;
};

/** What it takes to draw one, or follow it with the camera. */
export type Seen = Pick<Mover, "kind" | "look" | "mate" | "size" | "long" | "wide" | "speed" | "solid" | "far" | "x" | "y" | "up" | "rise" | "heading" | "isUnder" | "isStacked">;

/** Buses and trains, which everyone makes way for. */
export type Big = { x: number; y: number; heading: number; long: number; wide: number };
export type Area = { middle: Flat; reach: number; sees: (spot: Flat, margin: number, up?: number) => boolean };

const between = (low: number, high: number) => low + Math.random() * (high - low);
const laneName = (kind: Kind, { forward, side }: Lane) => `${kind}${forward}${side}`;

export class StreetLife {
  movers: Mover[] = [];
  links = new Map<Road, Link>();
  /** What's around right now. */
  near: Link[] = [];
  private signs?: Signs;
  private squares = "";
  private checked = -Infinity;
  private isNew = true;

  constructor(
    private readonly roadsAround: (middle: Flat, reach: number) => { key: string; roads: Road[] },
    private readonly openness: (bridge: string) => number,
  ) {}

  clear() {
    this.movers = [];
    this.isNew = true;
    this.checked = -Infinity;
  }

  update(seconds: number, now: number, area: Area, bigOnes: Big[]) {
    if (!this.signs) {
      if (this.squares !== "asked") loadSigns().then((signs) => { this.signs = signs; this.squares = ""; }).catch((error) => { console.error(error); this.squares = ""; });
      this.squares = "asked";
      return;
    }
    if (now - this.checked > REFRESH || now < this.checked) {
      this.checked = now;
      this.look(area, this.signs);
    }
    for (let left = seconds; left > 0; left -= 0.05) this.step(Math.min(0.05, left), now, bigOnes);
  }

  /** Finds the roads around here, and sends people in or home. */
  private look(area: Area, signs: Signs) {
    const { key, roads } = this.roadsAround(area.middle, area.reach);
    if (key !== this.squares) {
      this.squares = key;
      this.links = buildNet(roads, signs, this.links);
      const isKnown = ({ link }: Lane) => this.links.has(link.road);
      this.movers = this.movers.filter(({ lane, move }) => isKnown(lane) && (!move || (isKnown(move.from) && isKnown(move.to))));
      for (const mover of this.movers) {
        if (mover.move) mover.move = { ...mover.move, junction: mover.move.from.link.junctions[endOf(mover.move.from)] };
        mover.out = undefined;
      }
    }
    const [mx, my] = area.middle;
    this.near = [...this.links.values()].filter(({ spots }) => spots.some((spot) => Math.hypot(spot[0] - mx, spot[1] - my) < area.reach && area.sees(spot, 50)));
    this.movers = this.movers.filter(({ x, y, solid, isLeaving }) => area.sees([x, y], 90) && !(isLeaving && solid <= 0));
    for (const kind of KINDS) {
      const wanted = this.near.map((link) => ({ link, count: (crowdOf(kind, link) * link.path.length) / 1000 }));
      const total = wanted.reduce((sum, { count }) => sum + count, 0);
      const most = Math.min(MOST[kind], Math.floor(total + 0.5));
      let missing = most - this.movers.filter((mover) => mover.kind === kind).length;
      // All at once when someone has just arrived. After that, mostly from out of sight.
      const isEmpty = this.isNew || missing > most * 0.5;
      for (let tries = isEmpty ? missing * 3 : 8; tries > 0 && missing > 0; tries--) {
        let pick = Math.random() * total;
        const link = wanted.find(({ count }) => (pick -= count) < 0)?.link;
        const mover = link && this.make(kind, link);
        if (!mover || (!isEmpty && tries > 2 && area.sees([mover.x, mover.y], 0))) continue;
        this.movers.push(mover);
        missing--;
      }
    }
    if (this.near.length) this.isNew = false;
  }

  private make(kind: Kind, link: Link): Mover | undefined {
    const forward = kind !== "walk" && link.road.oneWay ? true : Math.random() < 0.5;
    const lane: Lane = { link, forward, side: kind === "walk" && Math.random() < 0.5 ? -1 : 1 };
    if (kind === "walk" && !hasSidewalk(lane)) return undefined;
    const looks = LOOKS[kind];
    const look = Math.floor(Math.random() * looks.length);
    const { long, wide } = looks[look];
    const [from, to] = reachOf(kind, lane);
    const along = between(from + long / 2, to - long / 2 - 1);
    if (to - from < long * 2 + 2) return undefined;
    if (this.movers.some((other) => other.kind === kind && other.lane.link === link && other.lane.forward === forward && !other.isMoving && Math.abs(other.along - along) < (other.long + long) / 2 + 3)) return undefined;
    const { rank } = link.road;
    const fast = kind === "car" ? [6, 7, 9, 10.5, 12][rank] * between(0.9, 1.1) : kind === "bike" ? between(4, 5.8) : between(0.9, 1.4);
    const mover: Mover = {
      kind, look, mate: kind === "walk" && Math.random() < IN_TWOS ? Math.floor(Math.random() * looks.length) : undefined, long, wide, fast, lane, along, size: kind === "walk" ? between(0.82, 1.12) : 1, isMoving: false, speed: fast * 0.8, isLetIn: false,
      waited: 0, halted: 0, solid: 0, isLeaving: false, isCovered: false, far: Math.random() * 10, x: 0, y: 0, up: 0, rise: 0, heading: 0, isUnder: false,
    };
    this.choose(mover);
    this.settle(mover);
    return this.openPart(mover, 0) ? undefined : mover;
  }

  /** Picks where to go after this lane. */
  private choose(mover: Mover) {
    const { kind, lane } = mover;
    const weigh = ({ turn, to: { link } }: Move) => {
      const straight = Math.exp(-((turn / 0.45) ** 2));
      if (kind === "walk") return 0.35 + straight * 3 + (Math.sign(turn) === lane.side ? 0.5 : 0);
      if (kind === "bike") return (0.03 + straight) * (link.isBikeway ? 5 : 0.4);
      return (0.12 + straight) * (1 + link.road.rank);
    };
    const moves = movesFrom(kind, lane).map((move) => ({ move, weight: weigh(move) }));
    let pick = Math.random() * moves.reduce((sum, { weight }) => sum + weight, 0);
    mover.move = moves.find(({ weight }) => (pick -= weight) < 0)?.move;
  }

  /** Where it is now, from how far along it is. */
  private settle(mover: Mover) {
    const { kind, lane, move, along, isMoving } = mover;
    if (isMoving) {
      const { x, y } = move!.path.at(along);
      Object.assign(mover, { x, y, heading: move!.path.ride(along, 0.8).heading });
    } else Object.assign(mover, onLane(kind, lane, along));
    const isRaised = isMoving ? move!.to.link.road.isRaised || move!.from.link.road.isRaised : lane.link.road.isRaised;
    Object.assign(mover, isRaised ? roadUnder([mover.x, mover.y], mover.heading, mover.long) : { up: 0, rise: 0 });
    mover.isUnder = !isRaised && lane.link.road.isUnder && roadHeight([mover.x, mover.y], mover.heading + Math.PI / 2, true) > 0;
  }

  /** Whether it's on a part of a bridge that's opening, or this many meters before one. */
  private openPart({ lane: { link, forward }, along, isMoving }: Mover, before: number) {
    const { opens, path } = link;
    if (!opens || isMoving || !this.openness(opens.bridge)) return false;
    const s = forward ? along : path.length - along;
    return forward ? s > opens.from - before && s < opens.to : s < opens.to + before && s > opens.from;
  }

  private step(seconds: number, now: number, bigOnes: Big[]) {
    const lanes = new Map<Link, Map<string, Mover[]>>();
    const crossing = new Map<Junction, Mover[]>();
    const coming = new Map<Junction, Mover[]>();
    const put = <Key>(map: Map<Key, Mover[]>, key: Key, mover: Mover) => {
      const list = map.get(key);
      if (list) list.push(mover);
      else map.set(key, [mover]);
    };
    for (const mover of this.movers) {
      const { lane, move, kind, isMoving, isLetIn, out } = mover;
      if (!isMoving) {
        if (!lanes.has(lane.link)) lanes.set(lane.link, new Map());
        put(lanes.get(lane.link)!, laneName(kind, lane), mover);
      }
      if (move && isLetIn) put(crossing, move.junction, mover);
      if (out) put(crossing, out, mover);
    }
    const on = (kind: Kind, lane: Lane) => lanes.get(lane.link)?.get(laneName(kind, lane));
    for (const kinds of lanes.values()) for (const list of kinds.values()) list.sort((a, b) => b.along - a.along);

    // Everyone who's first in line at a junction asks to be let in.
    const asking: { mover: Mover; mustYield: boolean }[] = [];
    for (const kinds of lanes.values()) {
      for (const [front] of kinds.values()) {
        const { kind, move, lane, along, long, speed, isLetIn } = front;
        if (!move) continue;
        const { junction } = move;
        if (junction.isPlain) {
          front.isLetIn = true;
          continue;
        }
        const left = reachOf(kind, lane)[1] - along - long / 2;
        const control = lane.link.controls[endOf(lane)];
        // Just around the corner, there's nothing to cross.
        const isLit = control === "light" && !(kind === "walk" && move.path.length < 3);
        if (isLit && lightFor(junction, front.heading, now) !== "green") continue;
        // Bikes may roll through a stop sign in Oregon, once it's clear. People on foot go first at any corner.
        const mustYield = kind !== "walk" && (control === "stop" || control === "yield" || (isLit && move.turn < -0.6));
        if (left < COMING && !mustYield) put(coming, junction, front);
        if (isLetIn || left > (speed * speed) / (2 * BRAKE[kind]) + (kind === "walk" ? 0.3 : 5)) continue;
        if (control === "stop" && kind === "car" && front.halted < HALT) continue;
        asking.push({ mover: front, mustYield });
      }
    }
    for (const one of asking) one.mustYield &&= one.mover.waited < PATIENCE;
    asking.sort((a, b) => Number(a.mustYield) - Number(b.mustYield) || b.mover.waited - a.mover.waited);
    const overdue: Mover[] = [];
    for (const { mover, mustYield } of asking) {
      const { move, kind, long } = mover;
      const { junction, to, from } = move!;
      const inside = crossing.get(junction) ?? [];
      if (overdue.some((other) => other.move!.junction === junction && bump(mover, other))) continue;
      if (inside.some((other) => other !== mover && bump(mover, other))) {
        if (mover.waited > PATIENCE) overdue.push(mover);
        continue;
      }
      if (mustYield && (coming.get(junction) ?? []).some((other) => other !== mover && other.lane.link !== from.link && bump(mover, other))) continue;
      if (kind !== "walk") {
        // Never stop in the middle of a junction: there has to be room on the other side.
        const last = on(kind, to)?.at(-1);
        const [start, end] = reachOf(kind, to);
        const taken = inside.filter((other) => other !== mover && other.kind === kind && other.isLetIn && other.move?.to.link === to.link).reduce((sum, other) => sum + other.long + GAP[kind], 0);
        if ((last ? last.along - last.long / 2 : Math.max(end, start + long + 3)) - start - taken < long + GAP[kind]) continue;
      }
      mover.isLetIn = true;
      put(crossing, junction, mover);
    }

    for (const mover of this.movers) {
      const { kind, lane, move, long, isMoving } = mover;
      const [start, end] = isMoving ? [0, move!.path.length] : reachOf(kind, lane);
      const left = end - mover.along;
      const gapTo = (other: Mover, ahead: number) => ahead - (long + other.long) / 2 - GAP[kind];
      let room = Infinity;
      // Whoever is ahead on the same lane, or already partway across, or first on the other side.
      const line = isMoving ? undefined : on(kind, lane)!;
      const ahead = line?.[line.indexOf(mover) - 1];
      if (ahead) room = gapTo(ahead, ahead.along - mover.along);
      else if (move) {
        if (!isMoving && !mover.isLetIn) room = left - long / 2;
        for (const other of crossing.get(move.junction) ?? []) {
          if (other === mover || other.kind !== kind || !other.isMoving || other.move!.from.link !== move.from.link || other.move!.from.side !== move.from.side) continue;
          const between = other.along + (isMoving ? -mover.along : left);
          if (between > 0) room = Math.min(room, gapTo(other, between));
        }
        const last = on(kind, move.to)?.at(-1);
        if (last && last !== mover) room = Math.min(room, gapTo(last, left + (isMoving ? 0 : move.path.length) + last.along - reachOf(kind, move.to)[0]));
      } else if (left < long / 2 + 4) mover.isLeaving = true;
      const { opens, path } = lane.link;
      if (opens && !isMoving && this.openness(opens.bridge)) {
        const toBridge = lane.forward ? opens.from - mover.along : path.length - opens.to - mover.along;
        if (toBridge > 0) room = Math.min(room, toBridge - long / 2 - 3);
        else if (this.openPart(mover, 0)) mover.isLeaving = true;
      }
      mover.isCovered = false;
      if (kind !== "walk") {
        const [cos, sin] = [Math.cos(mover.heading), Math.sin(mover.heading)];
        for (const big of bigOnes) {
          const [dx, dy] = [big.x - mover.x, big.y - mover.y];
          if (Math.abs(dx) + Math.abs(dy) > 90) continue;
          const [c, s] = [Math.abs(Math.cos(big.heading - mover.heading)), Math.abs(Math.sin(big.heading - mover.heading))];
          const [reach, side] = [(c * big.long + s * big.wide + long) / 2, (s * big.long + c * big.wide + mover.wide) / 2];
          const [far, off] = [dx * cos + dy * sin, Math.abs(dy * cos - dx * sin)];
          if (off > side) continue;
          if (Math.abs(far) < reach) mover.isCovered = true;
          else if (far > 0) room = Math.min(room, far - reach - 1.5);
        }
      }

      // As fast as they like, as long as they can still stop in time and make the corner.
      const brake = BRAKE[kind];
      let most = Math.min(mover.fast, Math.sqrt(2 * brake * Math.max(0, room)));
      if (move && kind !== "walk" && Math.abs(move.turn) > 0.5) most = Math.min(most, isMoving ? TURNING : Math.sqrt(TURNING ** 2 + 2 * brake * Math.max(0, left)));
      mover.speed = Math.min(most, mover.speed + SPEED_UP[kind] * seconds);
      const step = Math.min(mover.speed * seconds, Math.max(0, room));
      mover.along += step;
      mover.far += step;
      const isStuck = mover.speed < 0.25;
      const atSign = !isMoving && !ahead && left - long / 2 < 1.5;
      mover.halted = isStuck && atSign ? mover.halted + seconds : isMoving ? 0 : mover.halted;
      const isRed = !isMoving && lane.link.controls[endOf(lane)] === "light";
      mover.waited = isStuck && !isRed ? mover.waited + seconds : isStuck ? mover.waited : 0;
      if (mover.waited > GIVE_UP) mover.isLeaving = true;
      else if (atSign && !mover.isLetIn && mover.waited > RETHINK && Math.random() < seconds / 4) this.choose(mover);

      if (mover.out && mover.along > start + long / 2 + 0.4 && !isMoving) mover.out = undefined;
      if (move && mover.along >= end) {
        mover.along -= end;
        if (isMoving) {
          mover.lane = move.to;
          mover.along += reachOf(kind, move.to)[0];
          mover.out = move.junction.isPlain ? undefined : move.junction;
          mover.isMoving = mover.isLetIn = false;
          if (kind === "car") mover.fast *= Math.min(1.35, Math.max(0.75, (6 + move.to.link.road.rank * 1.5) / mover.fast));
          this.choose(mover);
        } else mover.isMoving = true;
      }
      this.settle(mover);
      const shown = mover.isLeaving || mover.isCovered ? -1 : 1;
      mover.solid = Math.min(1, Math.max(0, mover.solid + (shown * seconds) / FADE));
    }
    this.movers = this.movers.filter(({ isLeaving, solid }) => !isLeaving || solid > 0);
  }
}

/** Whether two that are crossing the same junction could run into each other. */
function bump(a: Mover, b: Mover) {
  const [p, q] = [a.move!, b.move];
  if (b.out === p.junction) return !(a.kind === b.kind && b.lane.link === p.to.link) && tooClose(fine(p), [[b.x, b.y]], (a.wide + b.long) / 2 + 0.3);
  // One behind the other is fine.
  if (!q || (a.kind === b.kind && p.from.link === q.from.link && p.from.side === q.from.side)) return false;
  if (a.kind === "walk" && b.kind === "walk") return false;
  return tooClose(fine(p), fine(q), (a.wide + b.wide) / 2 + 0.3);
}

const fineLines = new WeakMap<Move, Flat[]>();
/** A spot every meter or so along a move. */
function fine(move: Move) {
  const known = fineLines.get(move);
  if (known) return known;
  const { path } = move;
  const count = Math.max(2, Math.ceil(path.length / 1.2));
  const made = Array.from({ length: count + 1 }, (_, i): Flat => {
    const { x, y } = path.at((i / count) * path.length);
    return [x, y];
  });
  fineLines.set(move, made);
  return made;
}

const tooClose = (a: Flat[], b: Flat[], reach: number) => a.some(([ax, ay]) => b.some(([bx, by]) => Math.hypot(ax - bx, ay - by) < reach));
