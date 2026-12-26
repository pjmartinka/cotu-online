// The ball on the grass at Wallace Park. Fingers and people can both kick it.
// Like the people, it's far larger than life, so speeds are in screen pixels
// and scale with the zoom when it's kicked.
import type { Flat } from "../map/ground";
import { WATER } from "./buildGround";
import type { Crowd } from "./Crowd";

const HOME: Flat = [-2537, -1421];
const FAR = 260; // Meters from home. Past that, somebody throws it back.
const FORGOTTEN = 45; // Seconds somewhere else before it's back too.
const GRAVITY = 1100;
const GRIP = 1.5; // How quickly it stops rolling.

export class Ball {
  x = HOME[0];
  y = HOME[1];
  up = 0;
  /** Meters a second: east, south, up. */
  speed: [number, number, number] = [0, 0, 0];
  private size = 1;
  private kicked = -Infinity;

  constructor(private readonly crowd: Crowd) {}

  get moving() {
    return this.speed.some((v) => v !== 0);
  }

  /** `way` is which way on the ground. The rest is in pixels a second. */
  kick([wayX, wayY]: Flat, hard: number, lift: number) {
    const { crowd } = this;
    const length = Math.hypot(wayX, wayY) || 1;
    this.size = crowd.size;
    this.kicked = crowd.time;
    this.speed = [(wayX / length) * hard * this.size, (wayY / length) * hard * this.size, lift * this.size];
  }

  update(seconds: number) {
    if (!seconds) return;
    this.meetPeople();
    // In small steps, so it can't slip through a wall.
    const steps = Math.ceil(seconds / 0.02);
    for (let i = 0; i < steps && this.moving; i++) this.move(seconds / steps);
    const away = Math.hypot(this.x - HOME[0], this.y - HOME[1]);
    const lost = this.crowd.groundAt(this.x, this.y) === WATER || away > FAR;
    if (away > 1 && !(this.moving && !lost) && (lost || this.crowd.time - this.kicked > FORGOTTEN)) this.goHome();
  }

  private goHome() {
    [this.x, this.y] = HOME;
    this.up = 40 * this.crowd.size;
    this.size = this.crowd.size;
    this.speed = [0, 0, -1];
  }

  private meetPeople() {
    const { crowd } = this;
    if (crowd.time - this.kicked < 0.35) return;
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
    speed[2] = speed[2] < -90 * size ? speed[2] * -0.55 : 0;
    const slow = Math.exp(-GRIP * seconds);
    speed[0] *= slow;
    speed[1] *= slow;
    if (speed[2] === 0 && Math.hypot(speed[0], speed[1]) < 6 * size) this.speed = [0, 0, 0];
  }
}
