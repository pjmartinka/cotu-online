import type { Flat } from "../ground";

// How one kind of thing springs up from the ground, spreading out from the
// middle of the screen, in seconds. The curve itself is in shaders.ts.
export const RISE = 0.5;
/** How much later the edge of the screen starts than the middle. */
export const SPREAD = 0.3;
/** How much later still the last trees start. */
export const SCATTER = 0.25;
const LENGTH = RISE + SPREAD + SCATTER;
const FOLD_SPEED = 2;
// Zooming back out this much folds things away, so a wobble doesn't.
const SLACK = 0.05;

/**
 * Springs things up when the map zooms in past a level, and folds them away
 * when it zooms back out. It's a clock that runs forward or backward, so
 * changing direction halfway carries on from wherever things are.
 */
export class Spring {
  /** 0 is all folded away, LENGTH is all standing. */
  clock = 0;
  /** Where on the ground it spreads from, and how far it is to the edge of the screen. */
  middle: Flat = [0, 0];
  reach = 1;
  /** Whether things are on their way up, or standing. */
  up = false;

  constructor(private readonly from: number) {}

  get visible() {
    return this.clock > 0;
  }

  get moving() {
    return this.clock > 0 && this.clock < LENGTH;
  }

  /** Whether things belong on the map at this zoom level. */
  wanted(zoom: number) {
    this.up = zoom >= (this.up ? this.from - SLACK : this.from);
    return this.up;
  }

  /** Moves on. `ready` is whether there's anything to show yet. */
  update(zoom: number, seconds: number, ready: boolean, middle: Flat, reach: number) {
    const up = this.wanted(zoom);
    if (up && !ready) return;
    if (!this.moving) {
      this.middle = middle;
      this.reach = reach;
    }
    this.clock = Math.min(LENGTH, Math.max(0, this.clock + (up ? seconds : -seconds * FOLD_SPEED)));
  }

  /** How tall things in the very middle are, for whatever rises all together. */
  get height() {
    return springy(this.clock / RISE);
  }
}

/** From 0 to 1, going a little past 1 before it settles. The same curve as in shaders.ts. */
function springy(progress: number) {
  const left = Math.min(1, Math.max(0, progress)) - 1;
  return 1 + 2.4 * left ** 3 + 1.4 * left ** 2;
}
