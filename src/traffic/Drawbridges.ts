// The drawbridges, the big boats they open for, and everything that has to
// wait: a ship until no train is near, and buses and trains until the bridge
// is down again.
import { type Flat, type LngLat, toMeters } from "../map/ground";
import { type Drawbridge, drawbridges } from "../map/sketch/models/bridges";
import { Path, mix, shuttle, turnBetween } from "./Path";
import type { Vehicle } from "./Traffic";
import { type BigBoat, type Upright, onWheels } from "./drawVehicle";

const MOVING_FOR = 9; // Seconds to open or close a bridge.

// Boats, in meters and seconds. Big ones all go equally fast, or they'd run into each other.
const SPEED = 6;
const SAILING = 2.6;
const SPEED_UP = 0.25;
const BRAKE = 0.3;
// Nobody keeps to a schedule out here. They speed up and slow down by this much, over this many
// seconds, which makes them up to about ten minutes early or late.
const MOODS = [[0.2, 1500], [0.3, 9100]];
const LOST = 4000; // This far behind its timetable, it starts over.

type Kind = {
  model: BigBoat | "sailboat";
  color: string;
  long: number;
  speed: number;
  /** How far it keeps to the right, so that everyone fits past everyone else, even at a bridge. */
  side: number;
  /** How far into its loop it starts, from 0 to 1. */
  start: number;
  /** It only turns up once in this many loops. */
  rare?: number;
  /** What stands on it: how far along, how long and how high up. */
  parts?: { model: Upright; color: string; along: number; long: number; up: number }[];
};

// Masts start just above the water, so they're drawn after the hull.
const mast = (along: number, tall: number) => ({ model: "mast", color: "#d63a3f", along, long: tall / 0.92, up: 0.01 }) as const;
const containers = (along: number, color: string) => ({ model: "containers", color, along, long: 50, up: 8 }) as const;

const sailboat = (start: number, side: number): Kind => ({ model: "sailboat", color: "#fbfaf5", long: 32, speed: SAILING, side, start });

const ON_THE_WILLAMETTE: Kind[] = [
  { model: "spirit", color: "#2f7d5b", long: 85, speed: SPEED, side: 18, start: 0 },
  { model: "paddleWheeler", color: "#cf3a3f", long: 74, speed: SPEED, side: 18, start: 1 / 3 },
  { model: "tallShip", color: "#2c5a7a", long: 90, speed: SPEED, side: 18, start: 2 / 3, rare: 6, parts: [mast(-27, 29), mast(-1, 33), mast(25, 30)] },
  sailboat(0.15, 4),
  sailboat(0.62, 4),
];
const ON_THE_COLUMBIA: Kind[] = [
  {
    model: "barge", color: "#2f5d8a", long: 130, speed: SPEED, side: 14, start: 0,
    parts: [{ model: "wheelhouse", color: "#d63a3f", along: -50, long: 32, up: 9 }, containers(-19, "#3c78c3"), containers(11, "#d9603f"), containers(41, "#5aa27a")],
  },
  sailboat(0.4, 32),
];

// Buses and trains.
const STOP_AT = 14; // Meters between them and the part that opens.
const BRAKE_FOR = 2.5; // Seconds.
const BRAKE_FROM = 18; // Meters.
const CATCH_UP = 0.6; // How much faster they go afterwards.
const CLEAR = { bus: 70, train: 260 }; // One coming this close, and the ship waits.

// Both rivers start in the clouds, so that's where boats come from.
const PAST_ST_JOHNS: LngLat[] = [[-122.7915, 45.6245], [-122.786, 45.61], [-122.7785, 45.6015], [-122.7752, 45.596]];
const COLUMBIA: LngLat[] = [
  [-122.558, 45.5982], [-122.58, 45.6012], [-122.6, 45.6047], [-122.62, 45.6075], [-122.64, 45.6088], [-122.655, 45.6135],
  [-122.665, 45.6166], [-122.6737, 45.6206], [-122.68, 45.6213], [-122.6866, 45.6224],
];
const TURNS_AT = 1080; // South of the Hawthorne Bridge, in meters. The bridges past that are too low, and don't open.

type Crossing = { bridge: Drawbridge; at: number };

/** The middle of the part that opens. */
const middleOf = ({ axis, opens }: Drawbridge) => axis.at((opens[0] + opens[1]) / 2, 0, 0).slice(0, 2) as Flat;

/** The same route, but straight through the middle of every bridge that opens. */
function through(river: Path, bridges: Drawbridge[]) {
  const straight = bridges.flatMap((bridge) => {
    const middle = middleOf(bridge);
    const { along } = river.nearest(middle);
    const [a, b] = [bridge.axis.at(0, 0, 0), bridge.axis.at(0, 1, 0)];
    const across: Flat = [b[0] - a[0], b[1] - a[1]];
    const { heading } = river.ride(along, 60);
    const way = Math.sign(Math.cos(heading) * across[0] + Math.sin(heading) * across[1]);
    return [-100, 0, 100].map((d) => ({ along: along + d, p: [middle[0] + across[0] * d * way, middle[1] + across[1] * d * way] as Flat }));
  });
  const rest = river.points.map((p, i) => ({ along: river.far[i], p })).filter(({ along }) => !straight.some((s) => Math.abs(s.along - along) < 110));
  return new Path([...straight, ...rest].sort((a, b) => a.along - b.along).map(({ p }) => p));
}

class Ship {
  private along = 0;
  private speed = 0;
  private readonly path: Path;
  private readonly crossings: Crossing[];
  private readonly loop: number;
  /** Where it stops, this far from the middle of the bridge, and where it's all the way through. */
  private readonly waitAt: number;
  private readonly past: number;

  /** How much sooner it asks for a bridge than it would have to stop. */
  private readonly notice: number;

  constructor(
    readonly id: string,
    private readonly kind: Kind,
    river: Path,
  ) {
    this.waitAt = kind.long / 2 + 40;
    this.past = kind.long / 2 + 25;
    this.notice = kind.speed * MOVING_FOR + kind.speed ** 2 / (2 * BRAKE) + 5;
    const bridges = drawbridges.filter((bridge) => river.nearest(middleOf(bridge)).away < 150);
    this.path = through(river, bridges);
    this.loop = this.path.length * 2;
    // Once on the way there, and once on the way back.
    this.crossings = bridges.flatMap((bridge) => {
      const { along } = this.path.nearest(middleOf(bridge));
      return [along, this.loop - along].map((at) => ({ bridge, at }));
    });
  }

  /** From here to there along its loop, either way around. */
  private ahead(at: number) {
    const { loop } = this;
    return ((((at - this.along + loop / 2) % loop) + loop) % loop) - loop / 2;
  }

  private get isAway() {
    return Math.floor(this.along / this.loop) % (this.kind.rare ?? 1) !== 0;
  }

  /** Which bridges it needs open right now. */
  needs() {
    if (this.isAway) return [];
    return this.crossings.filter(({ at }) => this.ahead(at) < this.waitAt + this.notice && this.ahead(at) > -this.past).map(({ bridge }) => bridge.name);
  }

  move(seconds: number, passed: number, isOpen: (bridge: string) => boolean) {
    const { speed, start } = this.kind;
    const moods = MOODS.map(([most, long]) => ({ most, long, at: ((seconds % long) / long) * Math.PI * 2 }));
    const due = speed * (seconds + moods.reduce((sum, { most, long, at }) => sum + ((most * long) / (Math.PI * 2)) * Math.sin(at), 0)) + start * this.loop;
    const pace = speed * (1 + moods.reduce((sum, { most, at }) => sum + most * Math.cos(at), 0));
    const late = due - this.along;
    if (Math.abs(late) > LOST || passed === Infinity) {
      this.along = due;
      // Never start out halfway under a bridge.
      const under = this.crossings.find(({ at }) => this.ahead(at) < this.waitAt && this.ahead(at) > -this.past);
      if (under) this.along += this.ahead(under.at) - this.waitAt;
      this.speed = under ? 0 : pace;
      return;
    }
    const limits = this.crossings
      .filter(({ bridge, at }) => this.ahead(at) > 0 && !this.isAway && !isOpen(bridge.name))
      .map(({ at }) => Math.sqrt(2 * BRAKE * Math.max(0, this.ahead(at) - this.waitAt)));
    this.speed = Math.min(pace * (late > 20 ? 1.25 : late < -20 ? 0.8 : 1), this.speed + SPEED_UP * passed, ...limits);
    this.along += this.speed * passed;
  }

  vehicles(): Vehicle[] {
    if (this.isAway) return [];
    const { id, kind: { model, color, long, side, parts = [] } } = this;
    const { x, y, heading } = shuttle(this.path, this.along % this.loop, side, Math.max(45, long * 0.9));
    const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
    return [
      { id, trip: id, model, color, long, heading, x, y, up: 0 },
      ...parts.map(({ along, ...part }, i): Vehicle => ({ id: `${id} ${i}`, trip: id, heading, x: x + cos * along, y: y + sin * along, ...part })),
    ];
  }
}

type Moment = { at: number; x: number; y: number; heading: number };

/** Someone waiting for a bridge, or making up for it. They're shown where they'd have been a while ago. */
type Wait = {
  behind: number;
  /** From standing still, at 1, to catching up, below 0. */
  braking: number;
  /** Where it would have been by now, for each car. */
  trail: Map<string, Moment[]>;
};

export class Drawbridges {
  private readonly open = new Map<string, number>();
  private readonly fleet: Ship[];
  private readonly waits = new Map<string, Wait>();
  private last = -Infinity;

  constructor(willamette: Path) {
    const from = willamette.points.findIndex(([, y]) => y < TURNS_AT);
    const river = new Path([...PAST_ST_JOHNS.map((at) => toMeters(...at)), ...willamette.points.slice(from - 1).reverse()]);
    const columbia = new Path(COLUMBIA.map((at) => toMeters(...at)));
    this.fleet = [
      ...ON_THE_WILLAMETTE.map((kind, i) => new Ship(`ship ${i}`, kind, river)),
      ...ON_THE_COLUMBIA.map((kind, i) => new Ship(`ship on the Columbia ${i}`, kind, columbia)),
    ];
  }

  /** From 0 to 1. */
  openness(bridge: string) {
    return this.open.get(bridge) ?? 0;
  }

  ships() {
    return this.fleet.flatMap((ship) => ship.vehicles());
  }

  /** Puts everything down at once, for when nobody can see it. */
  close() {
    this.open.clear();
    this.waits.clear();
    this.last = -Infinity;
  }

  /** Moves the ships and bridges along, and holds back whoever has to wait. */
  update(now: number, vehicles: Vehicle[], carLength: number) {
    if (now - this.last > 2 || now < this.last) this.close();
    const passed = now - this.last;
    this.last = now;
    const trips = new Map<string, Vehicle[]>();
    for (const vehicle of vehicles) {
      if (onWheels(vehicle.model)) trips.set(vehicle.trip, [...(trips.get(vehicle.trip) ?? []), vehicle]);
    }
    for (const trip of this.waits.keys()) if (!trips.has(trip)) this.waits.delete(trip);
    for (const [trip, cars] of trips) this.hold(trip, cars, now);

    const coming = [...trips].flatMap(([trip, cars]) => drawbridges.flatMap((bridge) => {
      const gaps = cars.flatMap((car) => gapTo(bridge, car) ?? []);
      return gaps.length ? [{ trip, bridge, isTrain: cars[0].model !== "bus", front: Math.min(...gaps) - carLength / 2, back: Math.max(...gaps) + carLength / 2 }] : [];
    }));
    const isClear = (name: string) =>
      !coming.some(({ bridge: { name: other, opens }, front, back, isTrain }) => other === name && front < (isTrain ? CLEAR.train : CLEAR.bus) && back > opens[0] - opens[1] - STOP_AT);
    const needed = new Set(this.fleet.flatMap((ship) => ship.needs()));
    if (passed === Infinity) needed.clear();
    for (const { name } of drawbridges) {
      const open = this.openness(name);
      const goesUp = needed.has(name) && (open > 0 || isClear(name));
      const step = passed === Infinity ? 0 : passed / MOVING_FOR;
      this.open.set(name, Math.min(1, Math.max(0, open + (goesUp ? step : -step))));
    }
    for (const ship of this.fleet) ship.move(now, passed, (name) => this.openness(name) === 1);
    if (passed === Infinity) return;

    // Whoever is first in line stops at the bridge, and the rest behind them.
    const lines = new Map<string, number>();
    const stopping = new Set<string>();
    for (const { trip, bridge, front, back } of coming.sort((a, b) => a.front - b.front)) {
      if (!this.openness(bridge.name) || front < 0) continue;
      const way = `${bridge.name} ${wayOver(bridge, trips.get(trip)![0])}`;
      const line = lines.get(way) ?? STOP_AT;
      if (front > line + BRAKE_FROM) continue;
      stopping.add(trip);
      lines.set(way, line + back - front + 6);
      if (!this.waits.has(trip)) this.waits.set(trip, { behind: 0, braking: 0, trail: new Map() });
    }
    for (const [trip, wait] of this.waits) {
      const change = passed / BRAKE_FOR;
      wait.braking = stopping.has(trip) ? Math.min(1, wait.braking + change) : Math.max(-CATCH_UP, wait.braking - change);
      wait.behind += wait.braking * passed;
      if (wait.behind <= 0) this.waits.delete(trip);
    }
  }

  private hold(trip: string, cars: Vehicle[], now: number) {
    const wait = this.waits.get(trip);
    if (!wait) return;
    const then = now - wait.behind;
    for (const car of cars) {
      const trail = wait.trail.get(car.id) ?? [];
      wait.trail.set(car.id, trail);
      trail.push({ at: now, x: car.x, y: car.y, heading: car.heading });
      while (trail.length > 2 && trail[1].at <= then) trail.shift();
      const [a, b = a] = trail;
      const t = b.at > a.at ? Math.min(1, Math.max(0, (then - a.at) / (b.at - a.at))) : 0;
      car.x = mix(a.x, b.x, t);
      car.y = mix(a.y, b.y, t);
      car.heading = a.heading + turnBetween(a.heading, b.heading) * t;
    }
  }
}

const wayOver = ({ axis }: Drawbridge, { heading }: Vehicle) => {
  const [a, b] = [axis.at(0, 0, 0), axis.at(1, 0, 0)];
  return Math.cos(heading) * (b[0] - a[0]) + Math.sin(heading) * (b[1] - a[1]) > 0 ? 1 : -1;
};

/** Meters until it gets to the part that opens, or less than 0 from there on. Nothing if it isn't on this bridge. */
function gapTo(bridge: Drawbridge, car: Vehicle): number | undefined {
  const [along, side] = bridge.axis.measure([car.x, car.y]);
  if (Math.abs(side) > bridge.half + 8) return undefined;
  const gap = wayOver(bridge, car) > 0 ? bridge.opens[0] - along : along - bridge.opens[1];
  return Math.abs(gap) < 500 ? gap : undefined;
}
