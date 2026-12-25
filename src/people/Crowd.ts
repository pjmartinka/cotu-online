import type { Flat } from "../map/ground";
import { toMeters, toWorld } from "../map/ground";
import { STREET_ZOOM, type Streets } from "./buildStreets";
import type { Person } from "./crew";
import type { StreetsReply, StreetsRequest } from "./streets.worker";

const WALK_SPEED = 5; // Meters a second. Brisk, because they're drawn far larger than life.
const HURRY_SPEED = 25;
const ROAM = 260; // How far from home or their favorite place they stray, in meters.
const KEEP_RIGHT = 2.5;
const FLY_HEIGHT = 70;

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
  anchor: "home" | "favorite";
  streets?: Streets;
  from: number;
  to: number;
  along: number;
  restUntil: number;
  leaveAt: number;
  /** A spot at an event that's on now. They stay until it's over. */
  gathering?: Flat;
  flight?: { from: Flat; to: Flat; start: number; length: number };
};

const between = (low: number, high: number) => low + Math.random() * (high - low);
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Everyone in town, and where they're going. */
export class Crowd {
  walkers: Walker[] = [];
  private time = 0;
  private worker: Worker;
  private streets = new Map<string, Streets | "loading" | "missing">();

  constructor(private readonly tileAddress: () => string | undefined) {
    this.worker = new Worker(new URL("./streets.worker.ts", import.meta.url), { type: "module" });
    this.worker.onmessage = ({ data }: MessageEvent<StreetsReply>) => this.streets.set(data.key, data.streets?.corners.length ? data.streets : "missing");
  }

  stop() {
    this.worker.terminate();
  }

  setPeople(people: Person[], myId?: string) {
    this.walkers = people.map((person) => {
      const known = this.walkers.find((w) => w.person.id === person.id);
      const stayed = known && `${known.person.home}${known.person.favorite}` === `${person.home}${person.favorite}`;
      if (known && stayed) return Object.assign(known, { person });
      // Someone new starts at home. The rest are already out and about.
      const anchor = person.id === myId || Math.random() < 0.25 ? "home" : "favorite";
      const [x, y] = toMeters(...person[anchor]);
      const spread = person.id === myId ? 0 : 60;
      return {
        person,
        isMe: person.id === myId,
        x: x + between(-spread, spread),
        y: y + between(-spread, spread),
        up: 0,
        dx: 1,
        dy: 0,
        moving: false,
        flying: false,
        steps: Math.random(),
        anchor,
        from: -1,
        to: -1,
        along: 0,
        restUntil: 0,
        leaveAt: this.time + between(60, 200),
      };
    });
  }

  /**
   * Sends people to events that are on now, one spot for each person's id.
   * Everyone else goes back to wandering. With `atOnce`, they're already there.
   */
  gather(spots: Map<string, Flat>, atOnce = false) {
    for (const walker of this.walkers) {
      const spot = spots.get(walker.person.id);
      if (walker.gathering && !spot) walker.leaveAt = this.time;
      walker.gathering = spot;
      if (spot && atOnce) {
        [walker.x, walker.y] = spot;
        walker.up = 0;
        walker.flying = false;
        walker.flight = undefined;
      }
    }
  }

  /** Moves everyone on. Only those `awake` walk, since that takes street data. */
  update(seconds: number, awake: (walker: Walker) => boolean) {
    this.time += seconds;
    for (const walker of this.walkers) {
      if (walker.flight) this.fly(walker, walker.flight);
      else if (walker.gathering) this.attend(walker, walker.gathering);
      else if (awake(walker)) this.walk(walker, seconds);
      else walker.moving = false;
    }
  }

  private attend(w: Walker, [x, y]: Flat) {
    w.moving = false;
    w.streets = undefined;
    if (Math.hypot(x - w.x, y - w.y) > 1) this.launch(w, [x, y], 9);
  }

  private walk(w: Walker, seconds: number) {
    if (!w.streets) {
      w.moving = false;
      this.findStreets(w);
      return;
    }
    if (this.time > w.leaveAt) return this.takeOff(w);
    if (this.time < w.restUntil) {
      w.moving = false;
      return;
    }
    const { corners } = w.streets;
    let a = corners[w.from];
    let b = corners[w.to];
    let length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    w.along += WALK_SPEED * seconds;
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
    // From further off, they hurry to the street but never leap there.
    const gap = Math.hypot(x - w.x, y - w.y) || 1;
    const ease = Math.min(1 - Math.exp(-seconds * 2.2), (HURRY_SPEED * seconds) / gap);
    w.x += (x - w.x) * ease;
    w.y += (y - w.y) * ease;
    w.dx += (dx - w.dx) * ease;
    w.dy += (dy - w.dy) * ease;
    w.steps += seconds * 1.5;
    w.moving = true;
  }

  private turnCorner(w: Walker, { corners, next }: Streets) {
    const here = corners[w.to];
    const before = corners[w.from];
    const [homeX, homeY] = toMeters(...w.person[w.anchor]);
    const toHome = [homeX - here[0], homeY - here[1]];
    const away = Math.hypot(toHome[0], toHome[1]);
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
      const homeward = (goX * toHome[0] + goY * toHome[1]) / (go * (away || 1));
      return Math.exp(straight * 1.6 + homeward * Math.max(0, away / ROAM - 0.6) * 5);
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
    if (ways.length > 1 && Math.random() < 0.1) w.restUntil = this.time + between(1.5, 4);
    w.from = w.to;
    w.to = chosen;
  }

  // Trips between home and their favorite place go by balloon.
  private takeOff(w: Walker) {
    w.anchor = w.anchor === "home" ? "favorite" : "home";
    w.leaveAt = this.time + between(90, 220);
    const to = toMeters(...w.person[w.anchor]);
    if (Math.hypot(to[0] - w.x, to[1] - w.y) >= 150) this.launch(w, to);
  }

  private launch(w: Walker, to: Flat, longest = 45) {
    const distance = Math.hypot(to[0] - w.x, to[1] - w.y);
    w.flight = { from: [w.x, w.y], to, start: this.time, length: Math.min(longest, Math.max(5, distance / 60)) };
    w.streets = undefined;
    w.flying = true;
    w.moving = false;
  }

  private fly(w: Walker, { from, to: [x, y], start, length }: NonNullable<Walker["flight"]>) {
    const t = Math.min(1, (this.time - start) / length);
    const along = smooth(t);
    w.x = from[0] + (x - from[0]) * along;
    w.y = from[1] + (y - from[1]) * along;
    w.up = FLY_HEIGHT * smooth(Math.min(1, t * 6, (1 - t) * 6));
    w.dx = Math.sign(x - from[0]);
    w.dy = Math.sign(y - from[1]);
    if (t < 1) return;
    w.up = 0;
    w.flying = false;
    w.flight = undefined;
    w.leaveAt = this.time + between(90, 220);
  }

  private findStreets(w: Walker) {
    const [longitude, latitude] = w.person[w.anchor];
    const [worldX, worldY] = toWorld(longitude, latitude);
    const x = Math.floor(worldX * 2 ** STREET_ZOOM);
    const y = Math.floor(worldY * 2 ** STREET_ZOOM);
    const key = `${x}/${y}`;
    const known = this.streets.get(key);
    if (known === "loading" || known === "missing") return;
    if (!known) {
      const template = this.tileAddress();
      if (!template) return;
      this.streets.set(key, "loading");
      const url = template.replace("{z}", `${STREET_ZOOM}`).replace("{x}", `${x}`).replace("{y}", `${y}`);
      this.worker.postMessage({ key, url, x, y } satisfies StreetsRequest);
      return;
    }
    let nearest = 0;
    let best = Infinity;
    known.corners.forEach(([cx, cy], i) => {
      const distance = Math.hypot(cx - w.x, cy - w.y);
      if (distance < best) [nearest, best] = [i, distance];
    });
    w.streets = known;
    w.from = w.to = nearest;
    w.along = 0;
    this.turnCorner(w, known);
  }
}
