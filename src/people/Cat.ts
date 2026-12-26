// Raf, a tiny tuxedo cat roaming the neighborhood around COTU.
import { type Flat, toMeters } from "../map/ground";
import type { Crowd } from "./Crowd";
import { GRASS } from "./buildGround";
import { INK, type Pen, dot, line, shape } from "./draw/pen";

function poly(pen: Pen, ...pts: [number, number][]) {
  pen.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) pen.lineTo(pts[i][0], pts[i][1]);
  pen.closePath();
}

// Roams the Buckman / Hawthorne / Ladd's neighborhood near COTU.
const HOME: Flat = toMeters(-122.654, 45.514);
const ROAM = 340; // Meters around home.
const SPEED = 3.2; // Meters a second.
const HOP_TIME = 0.42;

const BLACK = "#22222a";
const WHITE = "#fffdf7";
const EAR_IN = "#4b4348";
const EYE = "#f2b632";

export type CatMode = "walk" | "sit" | "nap";

const between = (low: number, high: number) => low + Math.random() * (high - low);

export class Cat {
  readonly name = "Raf";
  x = HOME[0] + between(-90, 90);
  y = HOME[1] + between(-90, 90);
  up = 0;
  dx = 1;
  dy = 0;
  mode: CatMode = "walk";
  steps = 0;
  private target: Flat = [HOME[0] + 60, HOME[1] - 40];
  private until = 10;
  private hopAt = -10;
  private placed = false;

  constructor(private readonly crowd: Crowd) {}

  get hopping() {
    return this.crowd.time - this.hopAt < HOP_TIME;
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

  /** A playful little hop when someone taps Raf. */
  poke() {
    this.hopAt = this.crowd.time;
    if (this.mode === "nap") {
      this.mode = "sit";
      this.until = this.crowd.time + between(3, 6);
    }
  }

  update(seconds: number) {
    if (seconds <= 0) return;
    // Once the ground grid loads, make sure Raf starts on open ground (not inside a building).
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
    const hopAge = now - this.hopAt;
    this.up = hopAge >= 0 && hopAge < HOP_TIME ? Math.sin((hopAge / HOP_TIME) * Math.PI) * 5.5 : 0;

    if (this.mode !== "walk") {
      if (now >= this.until) {
        this.mode = "walk";
        this.pickTarget();
      }
      return;
    }

    const vx = this.target[0] - this.x;
    const vy = this.target[1] - this.y;
    const dist = Math.hypot(vx, vy);
    if (dist < 4 || now >= this.until) {
      this.mode = Math.random() < 0.45 ? "nap" : "sit";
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
    // Prefer unobstructed walks along streets, sidewalks, and yards near home.
    for (let attempt = 0; attempt < 24; attempt++) {
      // Gently pull back toward HOME if Raf wanders near the edge of his territory.
      const toHome = Math.hypot(HOME[0] - this.x, HOME[1] - this.y);
      const baseAngle = toHome > ROAM * 0.75 ? Math.atan2(HOME[1] - this.y, HOME[0] - this.x) + between(-1.1, 1.1) : Math.random() * Math.PI * 2;
      const reach = between(18, 85);
      const tx = this.x + Math.cos(baseAngle) * reach;
      const ty = this.y + Math.sin(baseAngle) * reach;
      if (Math.hypot(tx - HOME[0], ty - HOME[1]) <= ROAM && this.pathClear(this.x, this.y, tx, ty)) {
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

/** Draws Raf the tiny tuxedo cat (origin at his paws, facing right). */
export function drawCat(pen: Pen, mode: CatMode, frame: number) {
  pen.lineCap = "round";
  pen.lineJoin = "round";

  if (mode === "nap") {
    const breath = frame % 2 === 0 ? 0 : 1.2;
    // Curled-up sleek black body with just a small white chest bib peeking under his chin.
    shape(pen, BLACK, () => pen.ellipse(-2, -13 + breath * 0.5, 22, 13 - breath * 0.4, 0, 0, Math.PI * 2), 3.6);
    shape(pen, WHITE, () => pen.ellipse(11, -11 + breath * 0.5, 4.5, 3, 0.2, 0, Math.PI * 2), 0);
    // Solid black tail wrapped snugly around the front (no white tip).
    line(pen, INK, 8.5, [-20, -10], [-14, -2], [4, -1]);
    line(pen, BLACK, 5, [-20, -10], [-14, -2], [4, -1]);
    // All-black head resting on paws.
    shape(pen, BLACK, () => pen.arc(14, -18 + breath, 11, 0, Math.PI * 2), 3.4);
    // Pointy ears.
    shape(pen, BLACK, () => poly(pen, [6, -26 + breath], [5, -37 + breath], [14, -28 + breath]), 3);
    shape(pen, BLACK, () => poly(pen, [15, -28 + breath], [22, -37 + breath], [23, -25 + breath]), 3);
    // Sleepy closed eye + bright white whiskers.
    line(pen, "#5e5b68", 2, [14, -19 + breath], [19, -18 + breath]);
    line(pen, WHITE, 1.4, [21, -15 + breath], [29, -16 + breath]);
    line(pen, WHITE, 1.4, [21, -13 + breath], [28, -11 + breath]);
    return;
  }

  if (mode === "sit") {
    const wag = [0, 5, 2, -4][frame % 4];
    // Solid black curled upright tail (no white tip).
    line(pen, INK, 8.5, [-11, -8], [-23, -18], [-24 + wag, -34]);
    line(pen, BLACK, 5, [-11, -8], [-23, -18], [-24 + wag, -34]);
    // Seated black body + neat white ascot bib on upper chest (black belly).
    shape(pen, BLACK, () => pen.ellipse(-2, -18, 13, 17, -0.1, 0, Math.PI * 2), 3.6);
    shape(pen, WHITE, () => poly(pen, [2, -29], [10, -29], [7, -18]), 0);
    // Two little white front socks tucked together.
    shape(pen, WHITE, () => pen.ellipse(5, -3, 5.5, 3.6, 0, 0, Math.PI * 2), 2.8);
    shape(pen, WHITE, () => pen.ellipse(11, -3, 5, 3.4, 0, 0, Math.PI * 2), 2.8);
    drawHead(pen, 7, -38);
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
  leg(pen, -11 - swing, -14 + bob, -13 - swing * 1.1, -2);
  leg(pen, 10 + swing, -14 + bob, 12 + swing * 1.1, -2);

  // Sleek black body + small white chest bib right under his neck (black belly).
  shape(pen, BLACK, () => pen.ellipse(-1, -20 + bob, 18, 11, 0, 0, Math.PI * 2), 3.6);
  shape(pen, WHITE, () => pen.ellipse(13, -19 + bob, 4.5, 4.2, 0.25, 0, Math.PI * 2), 0);

  // Near-side legs.
  leg(pen, -10 + swing, -14 + bob, -11 + swing * 1.1, -1);
  leg(pen, 9 - swing, -14 + bob, 11 - swing * 1.1, -1);

  drawHead(pen, 16, -32 + bob);
}

function leg(pen: Pen, x0: number, y0: number, x1: number, y1: number) {
  line(pen, INK, 7.5, [x0, y0], [x1, y1]);
  line(pen, BLACK, 4.2, [x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2]);
  line(pen, WHITE, 4.2, [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1]);
}

function drawHead(pen: Pen, x: number, y: number) {
  // Pointy black ears with subtle dark insides.
  shape(pen, BLACK, () => poly(pen, [x - 10, y - 4], [x - 12, y - 19], [x - 1, y - 10]), 3.2);
  shape(pen, EAR_IN, () => poly(pen, [x - 9, y - 7], [x - 10, y - 15], [x - 4, y - 10]), 0);
  shape(pen, BLACK, () => poly(pen, [x + 1, y - 10], [x + 9, y - 19], [x + 11, y - 4]), 3.2);
  shape(pen, EAR_IN, () => poly(pen, [x + 3, y - 10], [x + 8, y - 15], [x + 9, y - 7]), 0);

  // All-black head & nose, wide golden-amber eyes, and bright white whiskers.
  shape(pen, BLACK, () => pen.arc(x, y, 12, 0, Math.PI * 2), 3.4);
  dot(pen, EYE, x - 2.2, y - 1.5, 3.2, 3.2);
  dot(pen, INK, x - 1.7, y - 1.5, 1.5, 2.2);
  dot(pen, EYE, x + 6.5, y - 1.5, 3.2, 3.2);
  dot(pen, INK, x + 7, y - 1.5, 1.5, 2.2);
  // Long bright white whiskers sweeping out from his cheeks.
  line(pen, WHITE, 1.5, [x + 8, y + 3], [x + 19, y + 1.5]);
  line(pen, WHITE, 1.5, [x + 8, y + 5], [x + 18, y + 6.5]);
  line(pen, WHITE, 1.5, [x - 6, y + 3.5], [x - 16, y + 2.5]);
  line(pen, WHITE, 1.5, [x - 6, y + 5.5], [x - 15, y + 7]);
}
