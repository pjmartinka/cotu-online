// A soccer ball. People kick it when they walk into it, and do their best to
// head or kick one that comes flying at them. Fingers can tap it, or pick it up
// and throw it. Like the people, it's far larger than life, so speeds are in
// screen pixels and scale with the zoom when it's kicked.
import type { Flat } from "../map/ground";
import { WATER } from "./buildGround";
import type { Crowd, Walker } from "./Crowd";
import { ACTS } from "./draw/acts";
import { knockOver, puff, strike } from "./play";

const FORGOTTEN = 120; // Seconds left alone somewhere before it's back home.
const AFLOAT = 7; // The same, in water.
const GRAVITY = 1100;
const GRIP = 1.5; // How quickly it stops rolling.
const FAST = 130; // Slower than this, nobody makes a fuss.
const NOTICE = 0.24; // Seconds they have to get ready.
const MISS = 0.2; // How often it goes wrong.
const PASS = 300; // How far away someone can be to get a pass, in pixels.
const POP = 430; // How hard a tap sends it up.
const HIGHEST = 230; // Pixels. Tapping early can't send it off the screen.
const SLANT = 0.65; // The most it leans to the side, when it's tapped far off its middle. In radians.

export class Ball {
  x: number;
  y: number;
  up = 0;
  /** How far it has rolled, for drawing. */
  turn = 0;
  /** Meters a second: east, south, up. */
  speed: [number, number, number] = [0, 0, 0];
  held = false;
  /** Taps in a row without it touching the ground, and where and when the last one was. */
  juggles = 0;
  tapped = { x: 0, y: 0, up: 0, at: -Infinity };
  private size = 1;
  private touched = -Infinity;
  /** Who's about to play it, and when. */
  private next?: { walker: Walker; at: number; high: boolean };
  private last?: Walker;

  constructor(
    private readonly crowd: Crowd,
    private readonly home: Flat,
  ) {
    [this.x, this.y] = home;
  }

  get moving() {
    return this.speed.some((v) => v !== 0);
  }

  /** `way` is which way on the ground. The rest is in pixels a second. */
  kick([wayX, wayY]: Flat, hard: number, lift: number) {
    const { size } = this.crowd;
    const length = Math.hypot(wayX, wayY) || 1;
    this.letGo([(wayX / length) * hard * size, (wayY / length) * hard * size, lift * size]);
  }

  /** A tap from below. `off` is how far from its middle, from -1 to 1, and `right` is which way that is along the ground. */
  pop(off: number, right: Flat) {
    const { size, time } = this.crowd;
    const count = this.juggles + 1;
    const floor = this.floorAt(this.x, this.y);
    const room = HIGHEST - (this.up - floor) / size;
    const hard = Math.min(POP, Math.sqrt(2 * GRAVITY * Math.max(20, room)));
    // Straight up from a tap right in the middle, and away from one that isn't.
    const lean = -off * SLANT;
    const aside = Math.sin(lean) * POP * size;
    this.letGo([right[0] * aside, right[1] * aside, Math.cos(lean) * hard * size]);
    this.juggles = count;
    this.tapped = { x: this.x, y: this.y, up: this.up, at: time };
  }

  carry([x, y]: Flat, up: number) {
    this.held = true;
    this.juggles = 0;
    this.next = this.last = undefined;
    this.speed = [0, 0, 0];
    [this.x, this.y, this.up] = [x, y, up];
  }

  /** It keeps the speed of the hand that held it. */
  letGo([east, south, up]: [number, number, number]) {
    this.held = false;
    this.juggles = 0;
    this.next = undefined;
    this.size = this.crowd.size;
    this.touched = this.crowd.time;
    // Never quite still, or it would hang in the air.
    this.speed = [east, south, up || -1];
  }

  update(seconds: number) {
    if (!seconds || this.held) return;
    // People leave it alone while someone is juggling.
    if (this.juggles) this.next = undefined;
    else if (this.next) this.hit(this.next);
    else if (!this.findPlayer()) this.meetPeople();
    // In small steps, so it can't slip through a wall.
    const steps = Math.ceil(seconds / 0.02);
    for (let i = 0; i < steps && this.moving; i++) this.move(seconds / steps);
    const patience = this.crowd.groundAt(this.x, this.y) === WATER ? AFLOAT : FORGOTTEN;
    if (Math.hypot(this.x - this.home[0], this.y - this.home[1]) > 1 && !this.moving && this.crowd.time - this.touched > patience) this.goHome();
  }

  private goHome() {
    [this.x, this.y] = this.home;
    this.up = 40 * this.crowd.size;
    this.size = this.crowd.size;
    this.speed = [0, 0, -1];
  }

  /** Whoever the ball is about to hit, as seen on the screen, gets ready for it. */
  private findPlayer(): boolean {
    const { crowd, speed, size } = this;
    const { tall, right, steep } = crowd.sight;
    if (Math.hypot(...speed) < FAST * size) return false;
    const flat = Math.sqrt(1 - steep * steep);
    for (const soon of [0, NOTICE / 2, NOTICE]) {
      const x = this.x + speed[0] * soon;
      const y = this.y + speed[1] * soon;
      const up = Math.max(0, this.up + speed[2] * soon - (GRAVITY * size * soon * soon) / 2);
      for (const walker of crowd.walkers) {
        if (walker.play || walker.flight || walker.pop || (walker === this.last && crowd.time - this.touched < 1.2)) continue;
        if (walker.act && ACTS[walker.act.name].place === "water") continue;
        const [dx, dy] = [x - walker.x, y - walker.y];
        // Thrown at someone on the screen, it can be a little in front of them or behind.
        if (Math.hypot(dx, dy) > tall * 1.3) continue;
        const aside = dx * right[0] + dy * right[1];
        const above = (up - walker.up) * steep - (dy * right[0] - dx * right[1]) * flat;
        if (Math.abs(aside) > tall * 0.26 || above < -tall * 0.1 || above > tall * 1.05) continue;
        const high = above > tall * 0.42;
        this.next = { walker, high, at: crowd.time + soon };
        strike(crowd, walker, high, [this.x - walker.x, this.y - walker.y], soon);
        return true;
      }
    }
    return false;
  }

  /** The moment it arrives. */
  private hit({ walker, at, high }: NonNullable<typeof this.next>) {
    const { crowd, speed } = this;
    // They could have been picked up in the meantime.
    if (walker.play?.kind !== "strike") this.next = undefined;
    if (!this.next || crowd.time < at) return;
    this.next = undefined;
    this.last = walker;
    const { size } = crowd;
    if (Math.random() < MISS) {
      this.touched = crowd.time;
      knockOver(crowd, walker, [speed[0] * 0.2, speed[1] * 0.2], size);
      // Right in the face, or straight past the foot.
      if (high) {
        walker.play!.dizzy = true;
        this.letGo([speed[0] * -0.25, speed[1] * -0.25, 260 * size]);
      }
      return;
    }
    puff(crowd, { x: this.x, y: this.y, up: this.up }, "star", 3, 60, 30, 0.35);
    const mates = crowd.walkers.filter((w) => w !== walker && !w.play && !w.flight && w.up === walker.up && Math.hypot(w.x - walker.x, w.y - walker.y) < PASS * size);
    const mate = mates[Math.floor(Math.random() * mates.length)];
    if (mate) {
      // Lobbed so it comes down around their head.
      const [dx, dy] = [mate.x - this.x, mate.y - this.y];
      const time = 0.75 + Math.hypot(dx, dy) / size / 900;
      const rise = mate.up + crowd.sight.tall * 0.7 - this.up;
      return this.letGo([dx / time, dy / time, rise / time + (GRAVITY * size * time) / 2]);
    }
    // Nobody to pass to, so back where it came from, more or less.
    const angle = Math.atan2(-speed[1], -speed[0]) + (Math.random() - 0.5) * 0.7;
    this.kick([Math.cos(angle), Math.sin(angle)], Math.min(620, Math.max(200, (Math.hypot(speed[0], speed[1]) / size) * 0.7)), high ? 330 : 430);
  }

  private meetPeople() {
    const { crowd } = this;
    if (crowd.time - this.touched < 0.35) return;
    const reach = 17 * crowd.size;
    for (const walker of crowd.walkers) {
      const { x, y, up, dx, dy, play, moving, flight } = walker;
      if (flight || Math.abs(up - this.up) > 45 * crowd.size || Math.hypot(this.x - x, this.y - y) > reach) continue;
      const thrown = play?.kind === "air" ? Math.hypot(play.speed[0], play.speed[1]) / crowd.size : 0;
      if (!play && !moving) continue;
      this.last = walker;
      const way: Flat = thrown ? [play!.speed[0], play!.speed[1]] : [this.x - x + dx * reach * 0.6, this.y - y + dy * reach * 0.6];
      return this.kick(way, Math.min(700, 190 + thrown * 0.8), 170 + Math.random() * 120);
    }
  }

  private floorAt(x: number, y: number) {
    const under = this.crowd.groundAt(x, y) ?? 0;
    return under === WATER ? 0 : under;
  }

  private move(seconds: number) {
    const { speed, size, crowd } = this;
    speed[2] -= GRAVITY * size * seconds;
    const x = this.x + speed[0] * seconds;
    const y = this.y + speed[1] * seconds;
    const up = this.up + speed[2] * seconds;
    const under = crowd.groundAt(x, y) ?? 0;
    const floor = this.floorAt(x, y);
    if (up < floor && this.up < floor - 1) {
      // Off the side of a building.
      speed[0] *= -0.6;
      speed[1] *= -0.6;
      this.up = Math.max(0, up);
      return;
    }
    [this.x, this.y] = [x, y];
    this.up = Math.max(floor, up);
    if (up > floor) return;
    this.juggles = 0;
    if (under === WATER && speed[2] < -90 * size) {
      puff(crowd, this, "ring", 1, 0, 0, 0.9);
      puff(crowd, this, "drop", 6, 70, 260);
      speed[2] *= 0.5;
    }
    speed[2] = speed[2] < -90 * size ? speed[2] * -0.55 : 0;
    const slow = Math.exp(-GRIP * seconds);
    speed[0] *= slow;
    speed[1] *= slow;
    if (speed[2] === 0 && Math.hypot(speed[0], speed[1]) < 6 * size) this.speed = [0, 0, 0];
  }
}
