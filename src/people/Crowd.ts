import { Ball } from "./Ball";
import { type Pet, petsFor } from "./Pet";
import { insideBy, isClear } from "../map/cityEdge";
import { deckUnder } from "../map/sketch/models/bridges";
import { seats, terraceAt } from "../map/sketch/models/courthouseSquare";
import { ledgeAt as cliffAt, lookouts } from "../map/sketch/models/kellerFountain";
import { byTheBench } from "../map/sketch/models/bench";
import { byTheGates } from "../map/sketch/models/toriiGates";
import type { Flat, LngLat } from "../map/ground";
import { fromMeters, toMeters, toWorld } from "../map/ground";
import { ACTS, type ActName, actsAt } from "./draw/acts";
import { SIGN_COUNT } from "./draw/placard";
import { GRASS, GROUND_CELLS, WATER } from "./buildGround";
import { STREET_ZOOM, type Streets } from "./buildStreets";
import type { Person } from "./crew";
import { type Pile, type Sight, balance, nudge } from "./piles";
import { type Group, carryOnTogether, invite, meet } from "./mingle";
import { type Play, type Puff, knockOver, moveAlong, poke, popUp, shore } from "./play";
import type { FreewayPiece } from "../street/listedFreeways";
import type { Road } from "../street/buildRoads";
import type { StreetsReply, StreetsRequest } from "./streets.worker";

/** How high something people can climb on is. */
const ledgeAt = (p: Flat) => cliffAt(p) ?? terraceAt(p);

/** Spots people only walk past, without stopping to do things. */
const hushed = (x: number, y: number) => byTheBench(x, y) || byTheGates(x, y);

const WALK_SPEED = 5; // Meters a second. Brisk, because they're drawn far larger than life.
const HURRY_SPEED = 9;
const DRIFT_SPEED = 5;
const KEEP_RIGHT = 2.5;
const FLY_HEIGHT = 70;
// Everyone roams where they like, but the further from the middle of town they
// get, the more they lean back toward it.
const MIDDLE = toMeters(-122.6655, 45.5205);
const ROAM = 2300;

/** People the visitor hasn't met are a bit smaller. */
export const sizeOf = ({ person }: { person: Person }) => (person.small ? 0.72 : 1);

/** Something they're busy with, such as a picnic. */
export type Busy = { name: ActName; start: number; until: number; /** Picks the words on a sign. */ which: number; /** Which way they float, for anything on the water. */ heading: number };

export type Walker = {
  person: Person;
  isMe: boolean;
  /** Where they're drawn: meters east, south and up. */
  x: number;
  y: number;
  up: number;
  /** Direction of travel, for facing left or right. */
  dx: number;
  dy: number;
  moving: boolean;
  flying: boolean;
  /** Counts up as they walk, one per two steps. */
  steps: number;
  streets?: Streets;
  from: number;
  to: number;
  along: number;
  restUntil: number;
  /** When they next fancy a trip across town. */
  leaveAt: number;
  /** When they next find something to do. */
  actAt: number;
  act?: Busy;
  /** Something they're doing with one or two others, or on their way to. */
  together?: Group;
  /** Not in the mood for company before then. */
  mingleAt: number;
  /** A patch of grass they're strolling to, and what for. */
  errand?: { to: Flat; act: ActName };
  /** A spot at an event. They stay until it's over, or until it's closed again. */
  gathering?: Flat;
  /** Popped in because someone opened the event, so nothing should hide them. */
  guest?: boolean;
  /** About to pop up somewhere else. */
  pop?: { to: Flat; at: number };
  flight?: { from: Flat; up: number; to: Flat; start: number; length: number; then?: ActName };
  /** Not on a street yet. They're put on one as soon as it's known. */
  fresh: boolean;
  /** What's happening to them, while someone is playing with them. */
  play?: Play;
  /** When they were last tapped, to notice when it's getting too much. */
  pokes: number[];
};

type Square = { streets: Streets; ground: Uint8Array; roads: Road[]; freeways: FreewayPiece[] };

const between = (low: number, high: number) => low + Math.random() * (high - low);
const any = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Everyone in town, and where they're going. */
export class Crowd {
  walkers: Walker[] = [];
  /** Splashes, dust and stars, for a moment each. */
  puffs: Puff[] = [];
  /** People standing on each other's heads. */
  piles: Pile[] = [];
  /** Two or three people doing something together. */
  groups: Group[] = [];
  /** On the grass at Wallace Park, and on the field at Providence Park. */
  readonly balls = [new Ball(this, [-2537, -1421]), new Ball(this, [-1605.25, -148])];
  pets: Pet[] = [];
  time = 0;
  /** How many meters one screen pixel covers. */
  size = 1;
  sight: Sight = { tall: 1, right: [1, 0], steep: 1 };
  private signs = Math.floor(Math.random() * SIGN_COUNT);
  private worker: Worker;
  private squares = new Map<string, Square | "loading" | "missing">();

  constructor(private readonly tileAddress: () => string | undefined) {
    this.worker = new Worker(new URL("./streets.worker.ts", import.meta.url), { type: "module" });
    this.worker.onmessage = ({ data: { key, streets, ground, roads, freeways } }: MessageEvent<StreetsReply>) => {
      this.squares.set(key, streets && ground && roads && freeways ? { streets, ground, roads, freeways } : "missing");
    };
  }

  stop() {
    this.worker.terminate();
  }

  setPeople(people: Person[], myId?: string) {
    this.pets = petsFor(this, people, this.pets);
    this.walkers = people.map((person) => {
      const known = this.walkers.find((w) => w.person.id === person.id);
      // Only the visitor's own character has a reason to start over at home.
      const stayed = known && (!known.isMe || `${known.person.home}${known.person.favorite}` === `${person.home}${person.favorite}`);
      if (known && stayed) return Object.assign(known, { person });
      // Someone new starts at home. The rest are already out and about.
      const isMe = person.id === myId;
      const [x, y] = isMe ? inTown(person.home) : Math.random() < 0.3 ? inTown(person.favorite) : aroundTown();
      return {
        person,
        isMe,
        x,
        y,
        up: 0,
        dx: 1,
        dy: 0,
        moving: false,
        flying: false,
        steps: Math.random(),
        from: -1,
        to: -1,
        along: 0,
        restUntil: 0,
        leaveAt: this.time + between(120, 400),
        mingleAt: 0,
        actAt: this.time + (isMe ? between(8, 20) : between(0, 25)),
        fresh: true,
        pokes: [],
      };
    });
  }

  /** Someone new turns up next to whoever invited them. */
  putBeside(id: string, hostId: string) {
    const [w, host] = [id, hostId].map((each) => this.walkers.find(({ person }) => person.id === each));
    if (!w || !host || host.flight || host.up) return;
    // To the right if there's room, or else wherever there is.
    const [right, down] = this.sight.right;
    const spots = [0, Math.PI, -0.8, 0.8, 2.3, -2.3].map((turn): Flat => [host.x + (right * Math.cos(turn) - down * Math.sin(turn)) * 16, host.y + (down * Math.cos(turn) + right * Math.sin(turn)) * 16]);
    const spot = spots.find((each) => this.clearWay(host, ...each));
    if (!spot) return;
    [w.x, w.y] = spot;
    w.streets = undefined;
    w.fresh = false;
  }

  /**
   * Sends people to events, one spot for each person's id. "now" is for the start,
   * when they're already there. Everyone else is free to wander off.
   */
  gather(spots: Map<string, Flat>, now = false) {
    for (const walker of this.walkers) {
      const spot = spots.get(walker.person.id);
      if (!spot) walker.pop = undefined;
      // There's nothing to do out in the fog, so they head back to town.
      if (walker.gathering && !spot && !walker.play && insideBy([walker.x, walker.y]) < 0) this.takeOff(walker);
      walker.gathering = spot;
      walker.guest = false;
      if (spot && now) {
        [walker.x, walker.y] = spot;
        walker.up = 0;
        walker.flying = false;
        walker.flight = undefined;
      }
    }
  }

  /** Pops people straight into place, one after another. */
  summon(spots: Map<string, Flat>) {
    let wait = 0.9;
    for (const walker of this.walkers) {
      const to = spots.get(walker.person.id);
      if (to) walker.guest = true;
      if (!to || Math.hypot(to[0] - walker.x, to[1] - walker.y) < 40) continue;
      walker.pop = { to, at: this.time + wait };
      wait += 0.16;
    }
  }

  /** Moves everyone on. Only those `awake` walk, since that takes street data. */
  update(seconds: number, awake: (walker: Walker) => boolean) {
    this.time += seconds;
    this.puffs = this.puffs.filter((puff) => this.time < puff.start + puff.length);
    for (const walker of this.walkers) {
      if (walker.pop && this.time >= walker.pop.at) popUp(this, walker, walker.pop.to);
      else if (walker.play) moveAlong(this, walker, walker.play, seconds);
      else if (walker.flight) this.fly(walker, walker.flight);
      else if (walker.together) continue;
      else if (walker.act) this.carryOn(walker, walker.act, seconds, awake(walker));
      else if (walker.gathering) this.attend(walker, walker.gathering);
      else if (awake(walker)) this.walk(walker, seconds);
      else walker.moving = false;
    }
    this.piles = this.piles.filter((pile) => balance(this, pile, seconds));
    this.groups = this.groups.filter((group) => carryOnTogether(this, group, seconds, awake));
    for (const ball of this.balls) ball.update(seconds);
    for (const pet of this.pets) pet.update(seconds);
    if (seconds) this.greet();
  }

  /** Is anyone being played with right now? */
  get playing() {
    return this.puffs.length > 0 || this.balls.some((ball) => ball.moving) || this.pets.some((pet) => pet.hopping) || this.walkers.some((w) => w.play || w.pop);
  }

  /** A tap. It pops the balloon of anyone who's up in the air. */
  poke(w: Walker) {
    if (w.play?.kind === "piled") return nudge(this, w);
    if (w.play && w.play.kind !== "hop") return;
    poke(this, w);
  }

  /** Whoever someone lands on goes flying too. */
  bump(from: Walker, push: Flat, size: number) {
    for (const other of this.walkers) {
      if (other === from || other.play || other.flight || Math.hypot(other.x - from.x, other.y - from.y) > 22 * size) continue;
      knockOver(this, other, push, size);
    }
  }

  private cellAt(x: number, y: number): number | undefined {
    const [longitude, latitude] = fromMeters([x, y]);
    const [worldX, worldY] = toWorld(longitude, latitude).map((v) => v * 2 ** STREET_ZOOM);
    const square = this.square(Math.floor(worldX), Math.floor(worldY));
    if (typeof square !== "object") return undefined;
    const cell = (v: number) => Math.floor((v - Math.floor(v)) * GROUND_CELLS);
    return square.ground[cell(worldY) * GROUND_CELLS + cell(worldX)];
  }

  /** Building or deck height in meters, or WATER (see buildGround.ts), if that part of town has loaded. */
  groundAt(x: number, y: number): number | undefined {
    const ledge = ledgeAt([x, y]);
    if (ledge !== undefined) return ledge;
    const cell = this.cellAt(x, y);
    return cell === GRASS || cell === 0 ? deckUnder([x, y]) : cell;
  }

  /** After being played with, they carry on wherever they ended up. */
  recover(w: Walker, eager = 0.5) {
    w.play = undefined;
    w.leaveAt = this.time + between(240, 600);
    w.actAt = this.time + between(8, 30);
    // Thrown out of a party? Then they've left it.
    if (w.gathering && Math.hypot(w.gathering[0] - w.x, w.gathering[1] - w.y) > 50) w.gathering = undefined;
    const under = this.groundAt(w.x, w.y);
    if (under === WATER) return this.begin(w, any(actsAt("water")));
    if (w.up > 0 && !deckUnder([w.x, w.y])) {
      // Up on a roof, they enjoy it for a while.
      if (Math.random() < 0.7) return this.begin(w, any([...actsAt("roof"), "dance", "read", "guitar", "headstand"]));
      return this.climbDown(w);
    }
    if (!w.gathering && !hushed(w.x, w.y) && Math.random() < eager) this.begin(w, any(actsAt("anywhere", "street", ...(this.cellAt(w.x, w.y) === GRASS ? (["grass", "grass"] as const) : []))));
  }

  /** Starts something, wherever they are. */
  begin(w: Walker, name: ActName) {
    // Around the list from a random start, in big steps, so none comes up twice in a row.
    if (name === "picket") this.signs = (this.signs + 7) % SIGN_COUNT;
    w.act = { name, which: this.signs, start: this.time, until: this.time + between(...ACTS[name].lasts), heading: Math.random() * Math.PI * 2 };
    w.errand = undefined;
    w.moving = false;
    if (ACTS[name].place !== "street") w.streets = undefined;
  }

  private finish(w: Walker) {
    w.act = undefined;
    w.actAt = this.time + between(12, 45);
    if (hushed(w.x, w.y)) return;
    if (w.up > 0 && !deckUnder([w.x, w.y])) this.climbDown(w);
  }

  private climbDown(w: Walker) {
    const spot = this.streetNear([w.x, w.y]);
    if (spot) this.launch(w, spot, undefined, 6);
  }

  private carryOn(w: Walker, act: Busy, seconds: number, awake: boolean) {
    const { place, speed = 1 } = ACTS[act.name];
    const over = this.time > act.until;
    if (place === "water") return this.float(w, act, seconds, over);
    if (over) return this.finish(w);
    if (place === "street" && awake) this.walk(w, seconds, speed);
  }

  /** Drifts about on the water, then heads for the shore. */
  private float(w: Walker, act: Busy, seconds: number, over: boolean) {
    const speed = DRIFT_SPEED * seconds;
    if (over) {
      const to = shore(this, w);
      const far = to && Math.hypot(to[0] - w.x, to[1] - w.y);
      // The closest it looks for dry land is 6 meters off.
      if (!to || !far || far < 8 || this.cellAt(w.x, w.y) !== WATER) {
        if (to) [w.x, w.y] = to;
        return this.finish(w);
      }
      act.heading = Math.atan2(to[1] - w.y, to[0] - w.x);
    } else {
      // Steers away from land, on whichever side has more room.
      const clear = (turn: number) => {
        for (const far of [12, 28, 48]) if (this.cellAt(w.x + Math.cos(act.heading + turn) * far, w.y + Math.sin(act.heading + turn) * far) !== WATER) return far;
        return 100;
      };
      const [ahead, left, right] = [clear(0), clear(-0.7), clear(0.7)];
      if (ahead < 100) act.heading += (left > right ? -1 : 1) * seconds * (ahead < 30 ? 2.4 : 0.9);
      else act.heading += Math.sin(this.time * 0.2 + act.start) * seconds * 0.12;
      if (ahead <= 12) return;
    }
    w.dx = Math.cos(act.heading);
    w.dy = Math.sin(act.heading);
    w.x += w.dx * speed;
    w.y += w.dy * speed;
  }

  // Now and then, someone notices something fun nearby and goes to do it.
  private findSomething(w: Walker) {
    w.actAt = this.time + between(12, 45);
    if (Math.random() < 0.5 && meet(this, w, 180)) return;
    if (Math.random() < 0.25 && invite(this, w)) return;
    // Half the time, they just stop for a bit.
    if (Math.random() < 0.5) {
      w.restUntil = this.time + between(2, 6);
      return;
    }
    if (Math.random() < 0.5 && this.climbFountain(w)) return;
    const chance = Math.random();
    // Nobody can walk past a loose ball.
    const ball = this.balls.find(({ x, y }) => Math.hypot(x - w.x, y - w.y) < 180 && this.clearWay(w, x, y));
    if (chance < 0.7 && ball) {
      w.errand = { to: [ball.x, ball.y], act: "kickups" };
      return;
    }
    if (chance < 0.2) {
      const water = this.lookAround(w, 40, 750, (x, y) => [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]].every(([a, b]) => this.cellAt(x + a, y + b) === WATER));
      if (water) return this.launch(w, water, any(actsAt("water")), 12);
    }
    if (chance < 0.6) {
      const grass = this.lookAround(w, 12, 130, (x, y) => this.cellAt(x, y) === GRASS && this.clearWay(w, x, y));
      if (grass) {
        w.errand = { to: grass, act: any(actsAt("grass")) };
        return;
      }
    }
    this.begin(w, any(actsAt("anywhere", "street")));
  }

  /** Up to the top of Keller Fountain or onto the steps of the square, one person at a time. Only from sides that aren't a cliff. */
  private climbFountain(w: Walker) {
    const to = any(Math.hypot(seats[0][0] - w.x, seats[0][1] - w.y) < 90 ? seats : lookouts);
    const away = Math.hypot(to[0] - w.x, to[1] - w.y);
    if (away > 70 || this.walkers.some((other) => other !== w && (other.up > 0 || other.errand) && Math.hypot(to[0] - other.x, to[1] - other.y) < 40)) return false;
    let before = 0;
    for (let t = 0; t <= 1; t += 0.5 / away) {
      const up = this.groundAt(w.x + (to[0] - w.x) * t, w.y + (to[1] - w.y) * t);
      if (up === undefined || Math.abs(up - before) > 2.2) return false;
      before = up;
    }
    w.errand = { to, act: any(["sunbathe", "dance", "read", "headstand", "bubbles"]) };
    return true;
  }

  private lookAround(w: Walker, near: number, far: number, good: (x: number, y: number) => boolean): Flat | undefined {
    for (let i = 0; i < 40; i++) {
      const angle = Math.random() * Math.PI * 2;
      const away = between(near, near + (far - near) * ((i + 8) / 48));
      const spot: Flat = [w.x + Math.cos(angle) * away, w.y + Math.sin(angle) * away];
      if (good(...spot)) return spot;
    }
    return undefined;
  }

  /** No buildings or water in between, and nowhere that should be left in peace. */
  clearWay(w: Walker, x: number, y: number) {
    if (hushed(x, y)) return false;
    for (let t = 0; t < 1.01; t += 0.05) if (this.groundAt(w.x + (x - w.x) * t, w.y + (y - w.y) * t) !== 0) return false;
    return true;
  }

  /** People who cross paths do something together, or just wave. One person looks around at a time, to keep this quick. */
  private greet() {
    const w = this.walkers[Math.floor(Math.random() * this.walkers.length)];
    if (!w || !this.isFree(w)) return;
    const friend = this.walkers.find((o) => o !== w && this.isFree(o) && Math.hypot(o.x - w.x, o.y - w.y) < 16);
    if (Math.random() < 0.6 && meet(this, w, Math.min(70, Math.max(22, this.sight.tall * 0.8)))) return;
    if (!friend?.moving || !w.moving) return;
    for (const [one, other] of [[w, friend], [friend, w]]) {
      this.begin(one, "love");
      one.mingleAt = this.time + between(15, 40);
      one.dx = other.x - one.x;
      one.dy = other.y - one.y;
    }
  }

  /** On their feet with nothing going on, and up for company. */
  isFree(w: Walker) {
    return !w.play && !w.act && !w.errand && !w.flight && !w.pop && !w.together && !w.fresh && this.time > w.mingleAt;
  }

  private attend(w: Walker, [x, y]: Flat) {
    w.moving = false;
    w.streets = undefined;
    w.errand = undefined;
    if (this.groundAt(x, y) === WATER) {
      const dry = shore(this, { x, y });
      if (dry) w.gathering = dry;
      return;
    }
    if (Math.hypot(x - w.x, y - w.y) > 1) return this.launch(w, [x, y], undefined, 9);
    if (this.time < w.actAt) return;
    if (Math.random() < 0.5) {
      w.actAt = this.time + between(12, 45);
      return;
    }
    this.begin(w, any(["dance", "dance", "guitar", "juggle", "hula", "headstand", "donuts", "bubbles", "kickups"]));
  }

  walk(w: Walker, seconds: number, speed = 1) {
    if (w.errand) return this.stroll(w, w.errand, seconds);
    if (!w.streets) {
      w.moving = false;
      this.findStreets(w);
      return;
    }
    const busy = w.act || w.together;
    if (!busy) {
      if (this.time > w.leaveAt) return this.takeOff(w);
      if (this.time > w.actAt) return this.findSomething(w);
      if (this.time < w.restUntil) {
        w.moving = false;
        return;
      }
    }
    const { corners } = w.streets;
    let a = corners[w.from];
    let b = corners[w.to];
    let length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    w.along += WALK_SPEED * speed * seconds;
    for (let i = 0; i < 10 && w.along >= length; i++) {
      w.along -= length;
      this.turnCorner(w, w.streets);
      a = corners[w.from];
      b = corners[w.to];
      length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    const dx = (b[0] - a[0]) / length;
    const dy = (b[1] - a[1]) / length;
    const x = a[0] + dx * w.along - dy * KEEP_RIGHT;
    const y = a[1] + dy * w.along + dx * KEEP_RIGHT;
    // Drifting toward the exact spot rounds off the corners.
    // From further off, they head for the street but never leap there.
    const gap = Math.hypot(x - w.x, y - w.y) || 1;
    const ease = Math.min(1 - Math.exp(-seconds * 2.2 * speed), (HURRY_SPEED * speed * seconds) / gap);
    const turn = 1 - Math.exp(-seconds * 2.2);
    w.x += (x - w.x) * ease;
    w.y += (y - w.y) * ease;
    w.dx += (dx - w.dx) * turn;
    w.dy += (dy - w.dy) * turn;
    w.steps += seconds * 1.5;
    w.moving = true;
    const before = w.up;
    w.up = deckUnder([w.x, w.y]);
    // It's a bike bridge, after all.
    if (w.up && !before && !busy && Math.random() < 0.7) this.begin(w, any(["bike", "bike", "tallBike"]));
  }

  private stroll(w: Walker, { to: [x, y], act }: NonNullable<Walker["errand"]>, seconds: number) {
    const gap = Math.hypot(x - w.x, y - w.y);
    const step = WALK_SPEED * 1.3 * seconds;
    if (gap <= step) return this.begin(w, act);
    w.dx = (x - w.x) / gap;
    w.dy = (y - w.y) / gap;
    w.x += w.dx * step;
    w.y += w.dy * step;
    w.up = ledgeAt([w.x, w.y]) ?? 0;
    w.steps += seconds * 1.5;
    w.moving = true;
  }

  private turnCorner(w: Walker, { corners, next }: Streets) {
    const here = corners[w.to];
    const before = corners[w.from];
    const inward = [MIDDLE[0] - here[0], MIDDLE[1] - here[1]];
    const away = Math.hypot(inward[0], inward[1]);
    const ways = next[w.to].filter((to) => to !== w.from);
    // At a dead end, turn around.
    const options = ways.length ? ways : [w.from];
    const cameX = here[0] - before[0];
    const cameY = here[1] - before[1];
    const weights = options.map((to) => {
      const goX = corners[to][0] - here[0];
      const goY = corners[to][1] - here[1];
      const go = Math.hypot(goX, goY) || 1;
      const straight = (goX * cameX + goY * cameY) / (go * (Math.hypot(cameX, cameY) || 1));
      const homeward = (goX * inward[0] + goY * inward[1]) / (go * (away || 1));
      return Math.exp(straight * 1.6 + homeward * Math.min(1.4, (away / ROAM) ** 2));
    });
    let pick = Math.random() * weights.reduce((sum, value) => sum + value, 0);
    let chosen = options[options.length - 1];
    for (let i = 0; i < options.length; i++) {
      pick -= weights[i];
      if (pick <= 0) {
        chosen = options[i];
        break;
      }
    }
    // Now and then, stop at a corner and look around.
    if (!w.act && !w.together && ways.length > 1 && Math.random() < 0.1) w.restUntil = this.time + between(1.5, 4);
    w.from = w.to;
    w.to = chosen;
  }

  // Longer trips go by balloon: mostly somewhere around town, sometimes home or
  // to their favorite place.
  private takeOff(w: Walker) {
    w.leaveAt = this.time + between(180, 480);
    const whim = Math.random();
    const to = whim < 0.12 ? inTown(w.person.home) : whim < 0.35 ? inTown(w.person.favorite) : aroundTown();
    if (Math.hypot(to[0] - w.x, to[1] - w.y) >= 150) this.launch(w, this.streetNear(to) ?? to);
  }

  launch(w: Walker, to: Flat, then?: ActName, longest = 45) {
    const distance = Math.hypot(to[0] - w.x, to[1] - w.y);
    w.flight = { from: [w.x, w.y], up: w.up, to, start: this.time, length: Math.min(longest, Math.max(5, distance / 60)), then };
    w.streets = undefined;
    w.act = undefined;
    w.together = undefined;
    w.errand = undefined;
    w.flying = true;
    w.moving = false;
  }

  private fly(w: Walker, { from, up, to: [x, y], start, length, then }: NonNullable<Walker["flight"]>) {
    const t = Math.min(1, (this.time - start) / length);
    const along = smooth(t);
    w.x = from[0] + (x - from[0]) * along;
    w.y = from[1] + (y - from[1]) * along;
    // They may have started on a roof.
    w.up = Math.max(up * (1 - Math.min(1, t * 6)), FLY_HEIGHT * smooth(Math.min(1, t * 6, (1 - t) * 6)));
    w.dx = Math.sign(x - from[0]);
    w.dy = Math.sign(y - from[1]);
    if (t < 1) return;
    w.up = 0;
    w.flying = false;
    w.flight = undefined;
    // Landed in the river? Then they must have brought a boat.
    if (then || this.groundAt(w.x, w.y) === WATER) this.begin(w, then ?? any(actsAt("water")));
  }

  /** What's known about one square of the map. Asks for it if that's nothing yet. */
  private square(x: number, y: number) {
    const key = `${x}/${y}`;
    const known = this.squares.get(key);
    if (known) return known;
    const template = this.tileAddress();
    if (!template) return "loading";
    this.squares.set(key, "loading");
    const url = template.replace("{z}", `${STREET_ZOOM}`).replace("{x}", `${x}`).replace("{y}", `${y}`);
    this.worker.postMessage({ key, url, x, y } satisfies StreetsRequest);
    return "loading";
  }

  /** The roads in every square that touches this area, and which squares those are. Leaves out any still on their way. */
  roadsAround([x, y]: Flat, reach: number): { key: string; roads: Road[]; freeways: FreewayPiece[] } {
    const [[west, north], [east, south]] = [-reach, reach].map((by) => toWorld(...fromMeters([x + by, y + by])).map((value) => Math.floor(value * 2 ** STREET_ZOOM)));
    const keys: string[] = [];
    const roads: Road[] = [];
    const freeways: FreewayPiece[] = [];
    for (let column = west; column <= east; column++) {
      for (let row = north; row <= south; row++) {
        const square = this.square(column, row);
        if (typeof square !== "object") continue;
        keys.push(`${column}/${row}`);
        roads.push(...square.roads);
        freeways.push(...square.freeways);
      }
    }
    return { key: keys.join(" "), roads, freeways };
  }

  private streetsAt([x, y]: Flat): Streets | undefined {
    const [worldX, worldY] = toWorld(...fromMeters([x, y]));
    const square = this.square(Math.floor(worldX * 2 ** STREET_ZOOM), Math.floor(worldY * 2 ** STREET_ZOOM));
    return typeof square === "object" && square.streets.corners.length ? square.streets : undefined;
  }

  /** Somewhere to land that's on a street, not on someone's roof. */
  streetNear(spot: Flat): Flat | undefined {
    const streets = this.streetsAt(spot);
    return streets?.corners[nearest(streets, spot)];
  }

  private findStreets(w: Walker) {
    const streets = this.streetsAt([w.x, w.y]);
    if (!streets) return;
    w.streets = streets;
    w.from = w.to = nearest(streets, [w.x, w.y]);
    w.along = 0;
    if (w.fresh) [w.x, w.y] = streets.corners[w.from];
    w.fresh = false;
    this.turnCorner(w, streets);
  }
}

/** Someone who lives out under the clouds hangs around the middle of town instead. */
const inTown = (spot: LngLat) => (isClear(spot) ? toMeters(...spot) : aroundTown());

/** A random spot, likelier near the middle of town. */
function aroundTown(): Flat {
  const angle = Math.random() * Math.PI * 2;
  const away = between(150, 1700) * Math.sqrt(between(0.3, 1));
  return [MIDDLE[0] + Math.cos(angle) * away, MIDDLE[1] + Math.sin(angle) * away];
}

function nearest({ corners }: Streets, [x, y]: Flat): number {
  let found = 0;
  let best = Infinity;
  corners.forEach(([cx, cy], i) => {
    const distance = Math.hypot(cx - x, cy - y);
    if (distance < best) [found, best] = [i, distance];
  });
  return found;
}
