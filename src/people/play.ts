// What happens to people who get poked, picked up and thrown. Distances are in
// meters, but people are drawn far larger than life, so everything scales with
// `size`: how many meters one screen pixel covers when it starts.
import type { Flat } from "../map/ground";
import { WATER } from "./buildGround";
import type { Crowd, Walker } from "./Crowd";

export type Play = {
  kind: "hop" | "held" | "air" | "down" | "swim" | "piled" | "strike";
  size: number;
  start: number;
  /** How far they've tipped over, in turns of the page: 0 is upright. */
  angle: number;
  spin: number;
  /** Speed in meters a second: east, south, up. */
  speed: [number, number, number];
  bounces: number;
  until: number;
  dizzy: boolean;
  /** Turning on the spot, for a twirl. */
  twirl: boolean;
  /** A boat is about to turn up. */
  lucky?: boolean;
  /** For a ball: with the head instead of the foot. */
  high?: boolean;
  /** What they jumped from: the ground, or a roof. */
  floor?: number;
  /** Where a swimmer is headed. */
  to?: Flat;
};

/** A short-lived bit of drawing. */
export type Puff = { kind: "drop" | "ring" | "dust" | "star" | "burst"; x: number; y: number; up: number; start: number; length: number; size: number; drift: [number, number, number] };

const GRAVITY = 1500; // Pixels a second, each second.
const LYING = Math.PI / 2;

const between = (low: number, high: number) => low + Math.random() * (high - low);

export const begin = (crowd: Crowd, w: Walker, kind: Play["kind"], size: number): Play => {
  w.flight = undefined;
  w.flying = false;
  w.streets = undefined;
  w.act = undefined;
  w.together = undefined;
  w.errand = undefined;
  w.moving = false;
  return (w.play = { kind, size, start: crowd.time, angle: 0, spin: 0, speed: [0, 0, 0], bounces: 0, until: 0, dizzy: false, twirl: false });
};

export function puff(crowd: Crowd, w: Pick<Walker, "x" | "y" | "up" | "play">, kind: Puff["kind"], count: number, speed: number, up: number, length = 0.6) {
  const size = w.play?.size ?? crowd.size;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random();
    const push = between(0.4, 1) * speed * size;
    crowd.puffs.push({ kind, x: w.x, y: w.y, up: w.up, start: crowd.time, length: length * between(0.7, 1.1), size, drift: [Math.cos(angle) * push, Math.sin(angle) * push, between(0.5, 1) * up * size] });
  }
}

/** Only called for someone who's free, or already hopping. */
export function poke(crowd: Crowd, w: Walker, size = crowd.size) {
  const popped = w.flying;
  const { up } = w;
  // Tipped out of the boat.
  if (!popped && up === 0 && crowd.groundAt(w.x, w.y) === WATER) return splash(crowd, w, begin(crowd, w, "swim", size));
  w.pokes = [...w.pokes.filter((time) => crowd.time - time < 3), crowd.time];
  const play = begin(crowd, w, "hop", size);
  if (popped) {
    // Up there, a tap pops the balloon.
    play.kind = "air";
    w.up = up + 60 * size;
    puff(crowd, w, "burst", 7, 90, 40, 0.4);
    w.up = up;
    return;
  }
  if (w.pokes.length > 3) {
    w.pokes = [];
    knockOver(crowd, w, [between(-60, 60) * size, between(-60, 60) * size], size);
    w.play!.dizzy = true;
    return;
  }
  play.twirl = w.pokes.length === 2;
  play.until = crowd.time + (play.twirl ? 0.7 : 0.45);
}

export function knockOver(crowd: Crowd, w: Walker, [x, y]: Flat, size: number) {
  const play = begin(crowd, w, "air", size);
  play.speed = [x, y, 330 * size];
  play.spin = Math.sign(x || 1) * between(3, 7);
}

const FOLLOW_THROUGH = 0.4;

/** Goes for a ball that gets there `soon`. The rest is up to Ball.ts. */
export function strike(crowd: Crowd, w: Walker, high: boolean, [x, y]: Flat, soon: number) {
  const { up } = w;
  const play = begin(crowd, w, "strike", crowd.size);
  play.high = high;
  play.start = crowd.time + soon;
  play.until = play.start + FOLLOW_THROUGH;
  play.floor = up;
  const far = Math.hypot(x, y) || 1;
  [w.dx, w.dy] = [x / far, y / far];
}

export function pickUp(crowd: Crowd, w: Walker, size: number) {
  begin(crowd, w, "held", size);
}

/** Lets go of someone. They keep the speed of the hand that held them. */
export function letGo(crowd: Crowd, w: Walker, speed: [number, number, number], dizzy: boolean) {
  const { play } = w;
  if (play?.kind !== "held") return;
  play.kind = "air";
  play.start = crowd.time;
  play.speed = speed;
  play.dizzy = dizzy;
  play.spin = (speed[0] / play.size) * 0.008;
}

export function moveAlong(crowd: Crowd, w: Walker, play: Play, seconds: number) {
  if (play.kind === "hop") {
    const t = Math.min(1, (crowd.time - play.start) / (play.until - play.start));
    w.up = Math.sin(t * Math.PI) * 24 * play.size;
    if (t < 1) return;
    w.up = 0;
    crowd.recover(w, 0.3);
  } else if (play.kind === "strike") {
    // Highest just as the ball arrives. `start` is that moment.
    const t = (play.until - crowd.time) / FOLLOW_THROUGH;
    const floor = play.floor ?? 0;
    w.up = floor + (play.high ? Math.max(0, 1 - (1 - t) ** 2) * 20 * play.size : 0);
    if (t > 0) return;
    w.up = floor;
    crowd.recover(w, 0.15);
  } else if (play.kind === "air") {
    // In small steps, so nobody slips through a wall.
    const steps = Math.ceil(seconds / 0.02);
    for (let i = 0; i < steps && w.play?.kind === "air"; i++) fall(crowd, w, play, seconds / steps);
  } else if (play.kind === "down") {
    if (play.dizzy && Math.random() < seconds * 9) star(crowd, w);
    if (crowd.time < play.until) return;
    crowd.recover(w);
  } else if (play.kind === "swim") swim(crowd, w, play, seconds);
}

function star(crowd: Crowd, w: Walker) {
  const { size } = w.play!;
  const angle = crowd.time * 7;
  crowd.puffs.push({ kind: "star", x: w.x + Math.cos(angle) * 24 * size, y: w.y + Math.sin(angle) * 14 * size, up: w.up + 26 * size, start: crowd.time, length: 0.5, size, drift: [0, 0, 14 * size] });
}

function fall(crowd: Crowd, w: Walker, play: Play, seconds: number) {
  const { size, speed } = play;
  speed[2] -= GRAVITY * size * seconds;
  play.angle += play.spin * seconds;
  const x = w.x + speed[0] * seconds;
  const y = w.y + speed[1] * seconds;
  const up = w.up + speed[2] * seconds;
  const under = crowd.groundAt(x, y) ?? 0;
  const roof = under === WATER ? 0 : under;
  if (up < roof && w.up < roof - 1) {
    // Into the side of a building.
    speed[0] *= -0.4;
    speed[1] *= -0.4;
    play.spin *= -1;
    w.up = Math.max(0, up);
    if (w.up > 0) return;
  } else {
    w.x = x;
    w.y = y;
    w.dx = Math.sign(speed[0]) || w.dx;
    w.dy = 0;
    w.up = Math.max(roof, up);
    if (up > roof) return;
  }

  if (under === WATER) {
    splash(crowd, w, play);
    return;
  }
  const hit = -speed[2] / size;
  if (hit > 120) puff(crowd, w, "dust", Math.min(8, Math.round(hit / 90)), 70, 40);
  crowd.bump(w, [speed[0] * 0.6, speed[1] * 0.6], size);
  if (hit > 260 && play.bounces < 4) {
    play.bounces++;
    speed[0] *= 0.6;
    speed[1] *= 0.6;
    speed[2] *= -0.45;
    play.spin *= 0.7;
    return;
  }
  // A soft landing is on their feet. After a tumble, they need a moment.
  const tumbled = play.bounces > 0 || play.dizzy;
  play.kind = "down";
  play.angle = tumbled ? (Math.sin(play.angle) < 0 ? -LYING : LYING) : 0;
  play.dizzy ||= play.bounces > 1;
  play.until = crowd.time + (tumbled ? (play.dizzy ? 2.6 : 1.1) : 0.25);
}

function splash(crowd: Crowd, w: Walker, play: Play) {
  puff(crowd, w, "drop", 14, 130, 300, 0.75);
  puff(crowd, w, "ring", 2, 0, 0, 1);
  play.kind = "swim";
  play.start = crowd.time;
  play.angle = 0;
  play.to = shore(crowd, w);
  // Half the time, something to float on turns up.
  play.lucky = Math.random() < 0.5;
}

/** Vanishes here in a puff, and pops up over there. */
export function popUp(crowd: Crowd, w: Walker, to: Flat) {
  const { size } = crowd;
  puff(crowd, w, "dust", 4, 50, 40);
  w.pop = undefined;
  [w.x, w.y] = to;
  w.up = 0;
  w.fresh = false;
  const play = begin(crowd, w, "hop", size);
  play.until = crowd.time + 0.45;
  puff(crowd, w, "star", 6, 90, 60);
}

function swim(crowd: Crowd, w: Walker, play: Play, seconds: number) {
  if (Math.random() < seconds * 1.6) puff(crowd, w, "ring", 1, 0, 0, 1.1);
  // The first moment is spent coming up for air.
  if (crowd.time - play.start < 0.8) return;
  if (!play.to || (play.lucky && crowd.time - play.start > 1.6)) return crowd.recover(w);
  const [dx, dy] = [play.to[0] - w.x, play.to[1] - w.y];
  const left = Math.hypot(dx, dy);
  const step = Math.max(9, 34 * play.size) * seconds;
  w.dx = dx / (left || 1);
  w.dy = dy / (left || 1);
  if (left > step) {
    w.x += w.dx * step;
    w.y += w.dy * step;
    return;
  }
  [w.x, w.y] = play.to;
  // Shakes off the water, then heads home.
  puff(crowd, w, "drop", 8, 80, 120, 0.5);
  play.kind = "down";
  play.until = crowd.time + 0.5;
}

/** The closest dry spot, if there's one that isn't too far to swim. */
export function shore(crowd: Crowd, w: { x: number; y: number }): Flat | undefined {
  for (let far = 6; far < 700; far *= 1.12) {
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const spot: Flat = [w.x + Math.cos(angle) * far, w.y + Math.sin(angle) * far];
      const under = crowd.groundAt(...spot);
      if (under !== undefined && under !== WATER) return spot;
    }
  }
  return undefined;
}
