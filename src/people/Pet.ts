// The neighborhood pets: Raf the tuxedo cat, Spoon, who is all black and pounces,
// and Mollie, an old dog who takes her time. And a few dogs at the park.
import { type Flat, type LngLat, toMeters } from "../map/ground";
import type { Crowd } from "./Crowd";
import { GRASS } from "./buildGround";
import type { Person } from "./crew";
import { drawCat } from "./draw/cat";
import { drawDog } from "./draw/dog";
import type { Pen } from "./draw/pen";
import type { Me } from "./me";

export type PetKind = {
  name: string;
  /** A spot, or the town ID of whoever they live with. */
  home: LngLat | string;
  roam: number; // Meters around home.
  draw: (pen: Pen, mode: PetMode, frame: number) => void;
  /** How big they are next to the cats, if not the same. */
  size?: number;
  speed: number; // Meters a second.
  /** How many seconds of walking they're good for. */
  stamina?: number;
  /** How often a rest ends in a pounce, from 0 to 1. */
  pouncy: number;
  /** How often a stop is a nap instead of a sit, from 0 to 1. */
  sleepy: number;
  /** Too old to hop. A tap gets a pleased look instead. */
  old?: boolean;
};

const FIELD: LngLat = [-122.65317, 45.51862];
const PETS: PetKind[] = [
  // Roams the Buckman / Hawthorne / Ladd's neighborhood near COTU.
  { name: "Raf", home: [-122.654, 45.514], roam: 340, draw: drawCat({ white: "#fffdf7", whiskers: "#fffdf7", eyes: "#f2b632" }), speed: 3.2, pouncy: 0, sleepy: 0.45 },
  // Hangs around the block Hopscotch is on.
  { name: "Spoon", home: [-122.65549, 45.51559], roam: 90, draw: drawCat({ whiskers: "#77747f", eyes: "#ffe03d" }), speed: 3.2, pouncy: 0.75, sleepy: 0.2 },
  // Lives with someone in the shared town, so only whoever may see their home sees her.
  { name: "Mollie", home: "8d04a1d8-f18a-463e-9454-43f4206c05df", roam: 200, draw: drawDog(), speed: 1.3, stamina: 14, pouncy: 0, sleepy: 0.6, old: true },
  // The regulars on the field by Revolution Hall. Made up.
  { name: "Galadriel", size: 0.6, home: FIELD, roam: 34, draw: drawDog({ coat: "#e0a458", dark: "#c07f35", pale: "#f3cf92", tan: "#e9b873", cream: "#f8e6c4", muzzle: "#f8e6c4" }), speed: 6.5, pouncy: 0.55, sleepy: 0.08 },
  { name: "Gil-galad", size: 0.6, home: FIELD, roam: 34, draw: drawDog({ coat: "#f4f0e8", dark: "#3a3a44", pale: "#ffffff", tan: "#f4f0e8", cream: "#ffffff", muzzle: "#fffaf2" }), speed: 7.5, pouncy: 0.7, sleepy: 0.05 },
  { name: "Círdan", size: 0.6, home: FIELD, roam: 30, draw: drawDog({ coat: "#8a5a3c", dark: "#5d3a28", pale: "#b98560", tan: "#8a5a3c", cream: "#d9b08a", muzzle: "#c79a75" }), speed: 4, pouncy: 0.15, sleepy: 0.35 },
];

/** Every pet with a home in this town. Whoever is still where they were stays as they are. */
export function petsFor(crowd: Crowd, people: Person[], known: Pet[]): Pet[] {
  return PETS.flatMap((kind) => {
    const spot = typeof kind.home === "string" ? people.find((person: Me) => (person.id === kind.home || person.townId === kind.home) && !person.homeHidden)?.home : kind.home;
    if (!spot) return [];
    const home = toMeters(...spot);
    return known.find((pet) => pet.kind === kind && `${pet.home}` === `${home}`) ?? new Pet(crowd, kind, home);
  });
}

const HOP_TIME = 0.42;
const HOP_HEIGHT = 5.5;
const LEAP_TIME = 0.5;
const LEAP_HEIGHT = 6;
const PLEASED_FOR = 3.5;

export type PetMode = "walk" | "sit" | "nap" | "crouch" | "pounce" | "pleased";

const between = (low: number, high: number) => low + Math.random() * (high - low);

export class Pet {
  x: number;
  y: number;
  up = 0;
  dx = 1;
  dy = 0;
  mode: PetMode = "walk";
  steps = 0;
  private target: Flat;
  private until = 10;
  private hopAt = -10;
  private placed = false;
  private leapFrom: Flat = [0, 0];
  private leapAt = 0;
  private poked = false;

  constructor(private readonly crowd: Crowd, readonly kind: PetKind, readonly home: Flat) {
    const [x, y] = home;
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
    if (this.mode === "pleased") return Math.floor(time * 6) % 4;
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

  /** A tap gets a playful little hop, a pounce from a pouncy cat, or a wag from an old dog. */
  poke() {
    if (this.mode === "crouch" || this.mode === "pounce") return;
    if (this.kind.old) {
      this.mode = "pleased";
      this.until = this.crowd.time + PLEASED_FOR;
      return;
    }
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
    const { home } = this;
    const { roam } = this.kind;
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
    // Once the ground grid loads, make sure they start on open ground (not inside a building).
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
        if (this.mode === "pleased") {
          this.mode = "sit";
          this.until = now + between(4, 8);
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
    const nx = this.x + ux * this.kind.speed * seconds;
    const ny = this.y + uy * this.kind.speed * seconds;
    // Never walk into a building or water.
    if (this.isBlocked(nx, ny)) {
      this.pickTarget();
      return;
    }
    this.x = nx;
    this.y = ny;
    this.dx = ux;
    this.dy = uy;
    this.steps += seconds * this.kind.speed * 0.7;
  }

  private pickTarget() {
    const { home } = this;
    const { roam } = this.kind;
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
        this.until = this.crowd.time + Math.min(reach / this.kind.speed + 4, this.kind.stamina ?? Infinity);
        return;
      }
    }
    // If hemmed in, pause and look around for a moment before trying again.
    this.mode = "sit";
    this.until = this.crowd.time + between(3, 6);
  }
}
