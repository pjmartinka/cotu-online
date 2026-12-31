// Cars and trucks on the freeways, all made up, and only around what's on the
// screen. It's simpler than on the streets: everyone goes one way and nobody
// stops. They keep their distance, let each other in, and pass whoever is slow.
import type { Flat } from "../map/ground";
import type { Vec } from "../map/sketch/models/Shapes";
import { LOOKS, carLook, RIGS } from "./drawStreetLife";
import { Freeway, type Turnoff, connect, flat, turnBetween } from "./FreewayNet";
import { type FreewayPiece, listedFreeways } from "./listedFreeways";
import type { Area, Seen } from "./StreetLife";

const MOST = 110;
const EVERY = 62; // Meters between cars on a freeway, for both lanes together.
const EVERY_ON_RAMP = 95;
const FAST: Flat = [16, 21]; // Meters a second. In life it's 25 when nothing's wrong, and something's always wrong.
const TRUCKS = 0.14;
const LEAVES = 0.35; // How likely they are to take an exit.
const SPEED_UP = 2.4;
const BRAKE = 3;
const GAP = 4;
const MERGE = 110; // From this far before two roads join, they make room for each other.
const SORT_OUT = 130; // Meters before a turnoff where they get into the right lane.
const DRIFT = 1.3; // Sideways, in meters a second.
const FADE = 0.7;
const REFRESH = 0.6;
const SPOTS = 12; // Meters.

type Car = Seen & {
  road: Freeway;
  along: number;
  fast: number;
  lane: -1 | 1;
  /** How far it is from the middle of the road, on its way to its lane. */
  side: number;
  next?: Turnoff;
  /** Two roads never meet exactly, so what's left between them is made up on the way. */
  off: Vec;
  turned: number;
  isLeaving: boolean;
};
/** Where a car is on some road, or would be if it had joined already. */
type Place = { car: Car; along: number };

const between = (low: number, high: number) => low + Math.random() * (high - low);

export class FreewayLife {
  cars: Car[] = [];
  private roads = new Map<FreewayPiece, Freeway>();
  private squares?: string;
  private checked = -Infinity;
  private isNew = true;

  constructor(
    private readonly roadsAround: (middle: Flat, reach: number) => { key: string; freeways: FreewayPiece[] },
    private readonly openness: (bridge: string) => number,
  ) {}

  clear() {
    this.cars = [];
    this.isNew = true;
    this.checked = -Infinity;
  }

  update(seconds: number, now: number, area: Area) {
    if (now - this.checked > REFRESH || now < this.checked) {
      this.checked = now;
      this.look(area);
    }
    for (let left = seconds; left > 0; left -= 0.05) this.step(Math.min(0.05, left));
  }

  /** Finds the freeways around here, and fills them up. */
  private look(area: Area) {
    const { key, freeways } = this.roadsAround(area.middle, area.reach);
    if (key !== this.squares) {
      this.squares = key;
      this.roads = new Map([...listedFreeways, ...freeways].map((piece) => [piece, this.roads.get(piece) ?? new Freeway(piece)]));
      const all = [...this.roads.values()];
      connect(all);
      this.cars = this.cars.filter(({ road }) => all.includes(road));
      for (const car of this.cars) this.choose(car);
    }
    const [mx, my] = area.middle;
    const spots: { road: Freeway; along: number; isSeen: boolean }[] = [];
    let wanted = 0;
    for (const road of this.roads.values()) {
      if (!road.piece.line.some(([x, y]) => Math.hypot(x - mx, y - my) < area.reach + 60)) continue;
      for (let along = SPOTS / 2; along < road.length; along += SPOTS) {
        const p = road.at(along);
        if (Math.hypot(p[0] - mx, p[1] - my) > area.reach + 60 || !area.sees(flat(p), 70, p[2])) continue;
        // Out of nowhere is fine at the start of a road that comes out of nowhere itself.
        spots.push({ road, along, isSeen: area.sees(flat(p), 8, p[2]) && (road.isFed || along > SPOTS) });
        wanted += SPOTS / (road.piece.isRamp ? EVERY_ON_RAMP : EVERY);
      }
    }
    this.cars = this.cars.filter(({ x, y, up }) => area.sees([x, y], 110, up));
    const most = Math.min(MOST, Math.round(wanted));
    let missing = most - this.cars.length;
    // All at once when someone has just arrived. After that, from out of sight.
    const isEmpty = this.isNew || missing > most * 0.5;
    const from = isEmpty ? spots : spots.filter(({ isSeen }) => !isSeen);
    for (let tries = from.length ? Math.min(400, missing * (isEmpty ? 5 : 2)) : 0; tries > 0 && missing > 0; tries--) {
      const { road, along } = from[Math.floor(Math.random() * from.length)];
      if (Math.random() > (road.piece.isRamp ? EVERY / EVERY_ON_RAMP : 1)) continue;
      const car = this.make(road, along + between(-SPOTS / 2, SPOTS / 2));
      if (!car) continue;
      this.cars.push(car);
      missing--;
    }
    if (wanted) this.isNew = false;
  }

  private make(road: Freeway, along: number): Car | undefined {
    const isRig = Math.random() < TRUCKS;
    const look = isRig ? LOOKS.car.length + Math.floor(Math.random() * RIGS.length) : Math.floor(Math.random() * LOOKS.car.length);
    const { long, wide } = carLook(look);
    const lane = Math.random() < (isRig ? 0.85 : 0.5) ? 1 : -1;
    if (along < 0 || along > road.length - 30) return undefined;
    // Not on top of anyone, on this road or on one that runs into it.
    const [x, y, up] = road.at(along);
    if (this.cars.some((car) => Math.abs(car.up - up) < 4 && Math.hypot(car.x - x, car.y - y) < (car.long + long) / 2 + (car.road === road && car.lane !== lane ? -2 : 7))) return undefined;
    const { opens } = road;
    if (opens && this.openness(opens.bridge) && along > opens.from - 20 && along < opens.to + 5) return undefined;
    const fast = between(...FAST) * (isRig ? 0.85 : lane > 0 ? 0.95 : 1.05);
    const car: Car = {
      kind: "car", look, long, wide, size: 1, road, along, lane, fast, speed: Math.min(fast, road.most[road.index(along)[0]]) * 0.95, side: lane * road.piece.lane,
      off: [0, 0, 0], turned: 0, isLeaving: false, solid: 0, far: 0, x, y, up, rise: 0, heading: 0, isUnder: false,
    };
    this.choose(car);
    this.settle(car);
    return car;
  }

  /** Decides where to go from here on. */
  private choose(car: Car) {
    const { road, along } = car;
    const { ends } = road;
    car.next = road.exits.find(({ at }) => at > along + 40 && Math.random() < LEAVES) ?? ends[Math.floor(Math.random() * ends.length)];
  }

  private settle(car: Car) {
    const { road, along, side, off } = car;
    const [x, y, up] = road.at(along);
    const straight = road.headingAt(along);
    const [i, t] = road.index(along);
    const [a, b] = [road.piece.line[i], road.piece.line[i + 1]];
    car.heading = straight + car.turned;
    car.x = x - Math.sin(straight) * side + off[0];
    car.y = y + Math.cos(straight) * side + off[1];
    car.up = up + off[2];
    car.rise = (b[2] - a[2]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    car.isUnder = Boolean(road.piece.under?.[t < 0.5 ? i : i + 1]);
    car.isStacked = road.piece.stacked?.[t < 0.5 ? i : i + 1];
  }

  private step(seconds: number) {
    const places = new Map<Freeway, Place[]>();
    const put = (road: Freeway, place: Place) => {
      const list = places.get(road);
      if (list) list.push(place);
      else places.set(road, [place]);
    };
    for (const car of this.cars) {
      put(car.road, { car, along: car.along });
      // Whoever is about to join already counts on the other road, so there's a gap for them.
      if (car.next && car.next.at - car.along < MERGE) put(car.next.to, { car, along: car.next.toAt + car.along - car.next.at });
    }

    /** The closest one ahead in a lane, by how far it is, bumper to bumper. */
    const ahead = (car: Car, lane: number) => {
      let room = Infinity;
      let other = undefined as Car | undefined;
      const search = (road: Freeway, along: number) => {
        for (const place of places.get(road) ?? []) {
          if (place.car === car || place.car.lane !== lane || Math.abs(place.car.up - car.up) > 6) continue;
          const away = place.along - along;
          // Side by side, only one of them can go first.
          if (away < 0 || (away === 0 && place.car.fast < car.fast)) continue;
          const gap = away - (place.car.long + car.long) / 2 - GAP;
          if (gap < room) [room, other] = [gap, place.car];
        }
      };
      search(car.road, car.along);
      if (car.next) search(car.next.to, car.next.toAt + car.along - car.next.at);
      return { room, other };
    };

    for (const car of this.cars) {
      const { road, next } = car;
      const sorting = next && next.at - car.along < SORT_OUT ? next.lane : 0;
      if (sorting) car.lane = sorting;
      let { room, other } = ahead(car, car.lane);
      if (!sorting && other && room < 18 && other.fast < car.fast * 0.94 && Math.random() < seconds) {
        const lane = -car.lane as Car["lane"];
        const isFree = (places.get(road) ?? []).every((place) => place.car === car || place.car.lane !== lane || Math.abs(place.along - car.along) > (place.car.long + car.long) / 2 + 9);
        if (isFree && ahead(car, lane).room > room + 12) {
          car.lane = lane;
          ({ room, other } = ahead(car, lane));
        }
      }

      const [i, t] = road.index(car.along);
      let most = Math.min(car.fast, road.most[i] + (Number.isFinite(road.most[i + 1]) ? (road.most[i + 1] - road.most[i]) * t : 0));
      if (Number.isNaN(most)) most = car.fast;
      if (other) most = Math.min(most, room > 0 ? Math.sqrt(other.speed ** 2 + 2 * BRAKE * room) : other.speed * 0.65);
      const { opens } = road;
      if (opens && this.openness(opens.bridge)) {
        const left = opens.from - 6 - car.long / 2 - car.along;
        if (left > 0) most = Math.min(most, Math.sqrt(2 * BRAKE * left));
        else if (car.along < opens.to + 5) car.isLeaving = true;
      }
      car.speed = Math.max(Math.min(most, car.speed + SPEED_UP * seconds), car.speed - 2 * BRAKE * seconds, 0);
      const step = car.speed * seconds;
      car.along += step;
      car.far += step;

      if (next && car.along >= next.at) {
        const [before, heading] = [road.at(next.at), road.headingAt(next.at)];
        car.road = next.to;
        car.along = next.toAt + car.along - next.at;
        const after = car.road.at(next.toAt);
        const straight = car.road.headingAt(next.toAt);
        car.off = [0, 1, 2].map((axis) => car.off[axis] + before[axis] - after[axis]) as Vec;
        car.turned += turnBetween(straight, heading);
        this.choose(car);
      } else if (!next && road.length - car.along < car.speed * FADE + 4) car.isLeaving = true;

      car.off = car.off.map((v) => v * Math.exp(-step / 45)) as Vec;
      car.turned *= Math.exp(-step / 16);
      const aim = car.lane * car.road.piece.lane;
      car.side += Math.sign(aim - car.side) * Math.min(Math.abs(aim - car.side), DRIFT * seconds * Math.min(1, car.speed / 8));
      this.settle(car);
      car.solid = Math.min(1, Math.max(0, car.solid + ((car.isLeaving ? -1 : 1) * seconds) / FADE));
    }
    this.cars = this.cars.filter(({ isLeaving, solid }) => !isLeaving || solid > 0);
  }
}
