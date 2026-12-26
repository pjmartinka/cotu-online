// The ball on the grass at Wallace Park. People kick it when they walk into it,
// and fingers can tap it, or pick it up and throw it.
// Like the people, it's far larger than life, so speeds are in screen pixels
// and scale with the zoom when it's kicked.
import type { Flat } from "../map/ground";
import { WATER } from "./buildGround";
import type { Crowd } from "./Crowd";
import { puff } from "./play";

const HOME: Flat = [-2537, -1421];
const FORGOTTEN = 120; // Seconds left alone somewhere before it's back home.
const AFLOAT = 7; // The same, in water.
const GRAVITY = 1100;
const GRIP = 1.5; // How quickly it stops rolling.

export class Ball {
  x = HOME[0];
  y = HOME[1];
  up = 0;
  /** Meters a second: east, south, up. */
  speed: [number, number, number] = [0, 0, 0];
  held = false;
  private size = 1;
  private touched = -Infinity;

  constructor(private readonly crowd: Crowd) {}

  get moving() {
    return this.speed.some((v) => v !== 0);
  }

  /** `way` is which way on the ground. The rest is in pixels a second. */
  kick([wayX, wayY]: Flat, hard: number, lift: number) {
    const { size } = this.crowd;
    const length = Math.hypot(wayX, wayY) || 1;
    this.letGo([(wayX / length) * hard * size, (wayY / length) * hard * size, lift * size]);
  }

  carry([x, y]: Flat, up: number) {
    this.held = true;
    this.speed = [0, 0, 0];
    [this.x, this.y, this.up] = [x, y, up];
  }

  /** It keeps the speed of the hand that held it. */
  letGo([east, south, up]: [number, number, number]) {
    this.held = false;
    this.size = this.crowd.size;
    this.touched = this.crowd.time;
    // Never quite still, or it would hang in the air.
    this.speed = [east, south, up || -1];
  }

  update(seconds: number) {
    if (!seconds || this.held) return;
    this.meetPeople();
    // In small steps, so it can't slip through a wall.
    const steps = Math.ceil(seconds / 0.02);
    for (let i = 0; i < steps && this.moving; i++) this.move(seconds / steps);
    const patience = this.crowd.groundAt(this.x, this.y) === WATER ? AFLOAT : FORGOTTEN;
    if (Math.hypot(this.x - HOME[0], this.y - HOME[1]) > 1 && !this.moving && this.crowd.time - this.touched > patience) this.goHome();
  }

  private goHome() {
    [this.x, this.y] = HOME;
    this.up = 40 * this.crowd.size;
    this.size = this.crowd.size;
    this.speed = [0, 0, -1];
  }

  private meetPeople() {
    const { crowd } = this;
    if (crowd.time - this.touched < 0.35) return;
    const reach = 17 * crowd.size;
    for (const { x, y, up, dx, dy, play, moving, flight } of crowd.walkers) {
      if (flight || Math.abs(up - this.up) > 45 * crowd.size || Math.hypot(this.x - x, this.y - y) > reach) continue;
      const thrown = play?.kind === "air" ? Math.hypot(play.speed[0], play.speed[1]) / crowd.size : 0;
      if (!play && !moving) continue;
      const way: Flat = thrown ? [play!.speed[0], play!.speed[1]] : [this.x - x + dx * reach * 0.6, this.y - y + dy * reach * 0.6];
      return this.kick(way, Math.min(700, 190 + thrown * 0.8), 170 + Math.random() * 120);
    }
  }

  private move(seconds: number) {
    const { speed, size, crowd } = this;
    speed[2] -= GRAVITY * size * seconds;
    const x = this.x + speed[0] * seconds;
    const y = this.y + speed[1] * seconds;
    const up = this.up + speed[2] * seconds;
    const under = crowd.groundAt(x, y) ?? 0;
    const floor = under === WATER ? 0 : under;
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
