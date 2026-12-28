// The neighborhood cats: Raf the tuxedo cat, and Spoon, who is all black and pounces.
import { type Flat, toMeters } from "../map/ground";
import type { Crowd } from "./Crowd";
import { GRASS } from "./buildGround";
import { INK, type Pen, dot, line, outline, shape } from "./draw/pen";

function poly(pen: Pen, ...pts: [number, number][]) {
  pen.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) pen.lineTo(pts[i][0], pts[i][1]);
  pen.closePath();
}

export type Coat = {
  /** Bib, socks and whiskers. An all-black cat has only faint whiskers. */
  white?: string;
  whiskers: string;
  eyes: string;
};

export type CatKind = {
  name: string;
  home: Flat;
  roam: number; // Meters around home.
  coat: Coat;
  /** How often a rest ends in a pounce, from 0 to 1. */
  pouncy: number;
  /** How often a stop is a nap instead of a sit, from 0 to 1. */
  sleepy: number;
};

export const CATS: CatKind[] = [
  // Roams the Buckman / Hawthorne / Ladd's neighborhood near COTU.
  { name: "Raf", home: toMeters(-122.654, 45.514), roam: 340, coat: { white: "#fffdf7", whiskers: "#fffdf7", eyes: "#f2b632" }, pouncy: 0, sleepy: 0.45 },
  // Hangs around the block Hopscotch is on.
  { name: "Spoon", home: toMeters(-122.65549, 45.51559), roam: 90, coat: { whiskers: "#77747f", eyes: "#ffe03d" }, pouncy: 0.75, sleepy: 0.2 },
];

const SPEED = 3.2; // Meters a second.
const HOP_TIME = 0.42;
const HOP_HEIGHT = 5.5;
const LEAP_TIME = 0.5;
const LEAP_HEIGHT = 6;

const BLACK = "#22222a";
const EAR_IN = "#4b4348";
const SHEEN = "#5e5b68"; // Faint lines on black fur.

export type CatMode = "walk" | "sit" | "nap" | "crouch" | "pounce";

const between = (low: number, high: number) => low + Math.random() * (high - low);

export class Cat {
  x: number;
  y: number;
  up = 0;
  dx = 1;
  dy = 0;
  mode: CatMode = "walk";
  steps = 0;
  private target: Flat;
  private until = 10;
  private hopAt = -10;
  private placed = false;
  private leapFrom: Flat = [0, 0];
  private leapAt = 0;
  private poked = false;

  constructor(private readonly crowd: Crowd, readonly kind: CatKind) {
    const [x, y] = kind.home;
    const near = Math.min(90, kind.roam * 0.5);
    this.x = x + between(-near, near);
    this.y = y + between(-near, near);
    this.target = [this.x, this.y];
  }

  /** Still busy with a tap. */
  get hopping() {
    return this.poked || this.crowd.time - this.hopAt < HOP_TIME;
  }

  /** Which of the four drawings to show. */
  frame(time: number) {
    if (this.mode === "walk") return Math.floor(this.steps * 4) % 4;
    if (this.mode === "crouch") return Math.floor(time * 9) % 4;
    if (this.mode === "pounce") return Math.max(0, Math.min(3, Math.floor(((this.crowd.time - this.leapAt) / LEAP_TIME) * 4)));
    return Math.floor(time * 1.4) % 4;
  }

  /** True if this spot (or a small margin around it) is inside a building or water. */
  private isBlocked(x: number, y: number): boolean {
    const blockedAt = (px: number, py: number) => {
      const g = this.crowd.groundAt(px, py);
      return g !== undefined && g !== 0 && g !== GRASS;
    };
    const r = 2.5;
    return blockedAt(x, y) || blockedAt(x + r, y) || blockedAt(x - r, y) || blockedAt(x, y + r) || blockedAt(x, y - r);
  }

  /** True if the straight-line path from (x0, y0) to (x1, y1) stays clear of buildings and water. */
  private pathClear(x0: number, y0: number, x1: number, y1: number): boolean {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(2, Math.ceil(dist / 4));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (this.isBlocked(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
    }
    return true;
  }

  /** A tap gets a playful little hop, or a pounce from a pouncy cat. */
  poke() {
    if (this.mode === "crouch" || this.mode === "pounce") return;
    if (this.kind.pouncy && this.crouch(0.45)) {
      this.poked = true;
      return;
    }
    this.hopAt = this.crowd.time;
    if (this.mode === "nap") {
      this.mode = "sit";
      this.until = this.crowd.time + between(3, 6);
    }
  }

  /** Gets low and wiggles, ready to pounce. False if there's no room to. */
  private crouch(length: number): boolean {
    const { home, roam } = this.kind;
    for (let attempt = 0; attempt < 16; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const reach = between(9, 16);
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      const [x, y] = [this.x + dx * reach, this.y + dy * reach];
      if (Math.hypot(x - home[0], y - home[1]) > roam || !this.pathClear(this.x, this.y, x, y)) continue;
      this.target = [x, y];
      this.dx = dx;
      this.dy = dy;
      this.mode = "crouch";
      this.until = this.crowd.time + length;
      return true;
    }
    return false;
  }

  /** Through the air to the target. */
  private leap() {
    const t = Math.min(1, (this.crowd.time - this.leapAt) / LEAP_TIME);
    this.x = this.leapFrom[0] + (this.target[0] - this.leapFrom[0]) * t;
    this.y = this.leapFrom[1] + (this.target[1] - this.leapFrom[1]) * t;
    this.up = Math.sin(t * Math.PI) * LEAP_HEIGHT;
    if (t < 1) return;
    this.up = 0;
    this.poked = false;
    // Whatever it was got away. Sometimes that calls for another go.
    if (Math.random() < this.kind.pouncy * 0.4 && this.crouch(between(0.6, 1.1))) return;
    this.mode = "sit";
    this.until = this.crowd.time + between(2, 5);
  }

  update(seconds: number) {
    if (seconds <= 0) return;
    // Once the ground grid loads, make sure the cat starts on open ground (not inside a building).
    if (!this.placed && this.crowd.groundAt(this.x, this.y) !== undefined) {
      this.placed = true;
      if (this.isBlocked(this.x, this.y)) {
        for (let r = 4; r <= 60; r += 4) {
          let found = false;
          for (let a = 0; a < 12; a++) {
            const ang = (a / 12) * Math.PI * 2;
            const cx = this.x + Math.cos(ang) * r;
            const cy = this.y + Math.sin(ang) * r;
            if (!this.isBlocked(cx, cy)) {
              this.x = cx;
              this.y = cy;
              found = true;
              break;
            }
          }
          if (found) break;
        }
      }
      this.pickTarget();
    }

    const now = this.crowd.time;
    if (this.mode === "pounce") return this.leap();
    const hopAge = now - this.hopAt;
    this.up = hopAge >= 0 && hopAge < HOP_TIME ? Math.sin((hopAge / HOP_TIME) * Math.PI) * HOP_HEIGHT : 0;

    if (this.mode !== "walk") {
      if (now >= this.until) {
        if (this.mode === "crouch") {
          this.mode = "pounce";
          this.leapFrom = [this.x, this.y];
          this.leapAt = now;
          return;
        }
        if (this.mode === "sit" && Math.random() < this.kind.pouncy && this.crouch(between(0.8, 1.6))) return;
        this.mode = "walk";
        this.pickTarget();
      }
      return;
    }

    const vx = this.target[0] - this.x;
    const vy = this.target[1] - this.y;
    const dist = Math.hypot(vx, vy);
    if (dist < 4 || now >= this.until) {
      this.mode = Math.random() < this.kind.sleepy ? "nap" : "sit";
      this.until = now + (this.mode === "nap" ? between(9, 16) : between(5, 10));
      return;
    }

    const ux = vx / dist;
    const uy = vy / dist;
    const nx = this.x + ux * SPEED * seconds;
    const ny = this.y + uy * SPEED * seconds;
    // Never walk into a building or water.
    if (this.isBlocked(nx, ny)) {
      this.pickTarget();
      return;
    }
    this.x = nx;
    this.y = ny;
    this.dx = ux;
    this.dy = uy;
    this.steps += seconds * 2.2;
  }

  private pickTarget() {
    const { home, roam } = this.kind;
    // Prefer unobstructed walks along streets, sidewalks, and yards near home.
    for (let attempt = 0; attempt < 24; attempt++) {
      // Gently pull back toward home near the edge of the territory.
      const toHome = Math.hypot(home[0] - this.x, home[1] - this.y);
      const baseAngle = toHome > roam * 0.75 ? Math.atan2(home[1] - this.y, home[0] - this.x) + between(-1.1, 1.1) : Math.random() * Math.PI * 2;
      const reach = between(18, 85);
      const tx = this.x + Math.cos(baseAngle) * reach;
      const ty = this.y + Math.sin(baseAngle) * reach;
      if (Math.hypot(tx - home[0], ty - home[1]) <= roam && this.pathClear(this.x, this.y, tx, ty)) {
        this.target = [tx, ty];
        this.until = this.crowd.time + reach / SPEED + 4;
        return;
      }
    }
    // If hemmed in, pause and look around for a moment before trying again.
    this.mode = "sit";
    this.until = this.crowd.time + between(3, 6);
  }
}

/** Draws a tiny cat (origin at the paws, facing right). */
export function drawCat(pen: Pen, mode: CatMode, frame: number, coat: Coat) {
  const { white, whiskers } = coat;
  pen.lineCap = "round";
  pen.lineJoin = "round";

  if (mode === "nap") {
    const breath = frame % 2 === 0 ? 0 : 1.2;
    // Curled-up sleek black body with just a small white chest bib peeking under the chin.
    shape(pen, BLACK, () => pen.ellipse(-2, -13 + breath * 0.5, 22, 13 - breath * 0.4, 0, 0, Math.PI * 2), 3.6);
    if (white) shape(pen, white, () => pen.ellipse(11, -11 + breath * 0.5, 4.5, 3, 0.2, 0, Math.PI * 2), 0);
    // Solid black tail wrapped snugly around the front (no white tip).
    line(pen, INK, 8.5, [-20, -10], [-14, -2], [4, -1]);
    line(pen, BLACK, 5, [-20, -10], [-14, -2], [4, -1]);
    // All-black head resting on paws.
    shape(pen, BLACK, () => pen.arc(14, -18 + breath, 11, 0, Math.PI * 2), 3.4);
    // Pointy ears.
    shape(pen, BLACK, () => poly(pen, [6, -26 + breath], [5, -37 + breath], [14, -28 + breath]), 3);
    shape(pen, BLACK, () => poly(pen, [15, -28 + breath], [22, -37 + breath], [23, -25 + breath]), 3);
    // Sleepy closed eye + whiskers.
    line(pen, SHEEN, 2, [14, -19 + breath], [19, -18 + breath]);
    line(pen, whiskers, 1.4, [21, -15 + breath], [29, -16 + breath]);
    line(pen, whiskers, 1.4, [21, -13 + breath], [28, -11 + breath]);
    return;
  }

  if (mode === "sit") {
    const wag = [0, 5, 2, -4][frame % 4];
    // Solid black curled upright tail (no white tip).
    line(pen, INK, 8.5, [-11, -8], [-23, -18], [-24 + wag, -34]);
    line(pen, BLACK, 5, [-11, -8], [-23, -18], [-24 + wag, -34]);
    // Seated black body + neat white ascot bib on upper chest (black belly).
    shape(pen, BLACK, () => pen.ellipse(-2, -18, 13, 17, -0.1, 0, Math.PI * 2), 3.6);
    if (white) shape(pen, white, () => poly(pen, [2, -29], [10, -29], [7, -18]), 0);
    // Two little front paws tucked together.
    shape(pen, white ?? BLACK, () => pen.ellipse(5, -3, 5.5, 3.6, 0, 0, Math.PI * 2), 2.8);
    shape(pen, white ?? BLACK, () => pen.ellipse(11, -3, 5, 3.4, 0, 0, Math.PI * 2), 2.8);
    drawHead(pen, 7, -38, coat);
    return;
  }

  if (mode === "crouch") {
    // Chest down, rump up and wiggling.
    const wiggle = [-2.5, 0, 2.5, 0][frame % 4];
    line(pen, INK, 8.5, [-17 + wiggle, -21], [-28 + wiggle, -28], [-30 - wiggle * 2, -42]);
    line(pen, BLACK, 5, [-17 + wiggle, -21], [-28 + wiggle, -28], [-30 - wiggle * 2, -42]);
    leg(pen, white, -10 + wiggle, -12, -13, -2);
    shape(pen, BLACK, () => outline(pen, [[-22 + wiggle, -16], [-13 + wiggle, -29], [2, -19], [15, -14], [16, -4], [0, -4], [-15 + wiggle, -6], [-22 + wiggle, -16]]), 3.6);
    line(pen, SHEEN, 1.6, [-13 + wiggle, -20], [-6 + wiggle, -15], [-8 + wiggle, -7]);
    leg(pen, white, 9, -5, 21, -2);
    drawHead(pen, 17, -18, coat);
    return;
  }

  if (mode === "pounce") {
    // Up, stretched out, reaching, and down front paws first.
    const tilt = [-0.45, -0.15, 0.2, 0.45][frame % 4];
    const reach = [4, 9, 8, 3][frame % 4];
    pen.save();
    pen.translate(0, -22);
    pen.rotate(tilt);
    line(pen, INK, 8.5, [-18, -1], [-28, -5], [-36, -2]);
    line(pen, BLACK, 5, [-18, -1], [-28, -5], [-36, -2]);
    leg(pen, white, -12, 3, -18 - reach, 11);
    leg(pen, white, 11, 3, 17 + reach, 9);
    shape(pen, BLACK, () => pen.ellipse(-1, 0, 20, 9.5, 0, 0, Math.PI * 2), 3.6);
    if (white) shape(pen, white, () => pen.ellipse(13, 2, 4.5, 4.2, 0.25, 0, Math.PI * 2), 0);
    leg(pen, white, -13, 4, -14 - reach, 15);
    leg(pen, white, 9, 4, 14 + reach, 13);
    drawHead(pen, 17, -8, coat);
    pen.restore();
    return;
  }

  // Trotting walk cycle (4 frames).
  const swing = [5, 0, -5, 0][frame % 4];
  const wag = [4, 0, -4, 0][frame % 4];
  const bob = frame % 2 === 0 ? 0 : -1.5;

  // Solid black swishing tail (no white tip).
  line(pen, INK, 8.5, [-17, -21 + bob], [-28, -32 + bob], [-25 + wag, -46 + bob]);
  line(pen, BLACK, 5, [-17, -21 + bob], [-28, -32 + bob], [-25 + wag, -46 + bob]);

  // Far-side legs (black leg + little white sock).
  leg(pen, white, -11 - swing, -14 + bob, -13 - swing * 1.1, -2);
  leg(pen, white, 10 + swing, -14 + bob, 12 + swing * 1.1, -2);

  // Sleek black body + small white chest bib right under the neck (black belly).
  shape(pen, BLACK, () => pen.ellipse(-1, -20 + bob, 18, 11, 0, 0, Math.PI * 2), 3.6);
  if (white) shape(pen, white, () => pen.ellipse(13, -19 + bob, 4.5, 4.2, 0.25, 0, Math.PI * 2), 0);

  // Near-side legs.
  leg(pen, white, -10 + swing, -14 + bob, -11 + swing * 1.1, -1);
  leg(pen, white, 9 - swing, -14 + bob, 11 - swing * 1.1, -1);

  drawHead(pen, 16, -32 + bob, coat);
}

function leg(pen: Pen, white: string | undefined, x0: number, y0: number, x1: number, y1: number) {
  line(pen, INK, 7.5, [x0, y0], [x1, y1]);
  line(pen, BLACK, 4.2, [x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2]);
  line(pen, white ?? BLACK, 4.2, [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1]);
}

function drawHead(pen: Pen, x: number, y: number, { whiskers, eyes }: Coat) {
  // Pointy black ears with subtle dark insides.
  shape(pen, BLACK, () => poly(pen, [x - 10, y - 4], [x - 12, y - 19], [x - 1, y - 10]), 3.2);
  shape(pen, EAR_IN, () => poly(pen, [x - 9, y - 7], [x - 10, y - 15], [x - 4, y - 10]), 0);
  shape(pen, BLACK, () => poly(pen, [x + 1, y - 10], [x + 9, y - 19], [x + 11, y - 4]), 3.2);
  shape(pen, EAR_IN, () => poly(pen, [x + 3, y - 10], [x + 8, y - 15], [x + 9, y - 7]), 0);

  // All-black head, wide eyes and whiskers.
  shape(pen, BLACK, () => pen.arc(x, y, 12, 0, Math.PI * 2), 3.4);
  dot(pen, eyes, x - 2.2, y - 1.5, 3.2, 3.2);
  dot(pen, INK, x - 1.7, y - 1.5, 1.5, 2.2);
  dot(pen, eyes, x + 6.5, y - 1.5, 3.2, 3.2);
  dot(pen, INK, x + 7, y - 1.5, 1.5, 2.2);
  // Long whiskers sweeping out from the cheeks.
  line(pen, whiskers, 1.5, [x + 8, y + 3], [x + 19, y + 1.5]);
  line(pen, whiskers, 1.5, [x + 8, y + 5], [x + 18, y + 6.5]);
  line(pen, whiskers, 1.5, [x - 6, y + 3.5], [x - 16, y + 2.5]);
  line(pen, whiskers, 1.5, [x - 6, y + 5.5], [x - 15, y + 7]);
}
