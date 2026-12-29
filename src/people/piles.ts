// People standing on each other's heads. A pile sways from the feet up. Every
// person added makes it sway more, and landing off center tips it to that side.
// Lengths here are in people: 1 is as tall as everyone is drawn.
import type { Flat } from "../map/ground";
import { type Crowd, type Walker, sizeOf } from "./Crowd";
import { headHeight } from "./drawPerson";
import { begin } from "./play";

type Member = {
  walker: Walker;
  /** How far right of the middle of the head below they stand. */
  off: number;
  /** How far above that head they still are, right after being let go. */
  drop: number;
};

export type Pile = {
  /** From the ground up. */
  members: Member[];
  /** When the last person was added. */
  since: number;
  /** How much of a jolt the pile is still getting over. */
  shake: number;
  /** Where in the sway it is. */
  phase: number;
  /** How far it tips right now, in turns of the page. */
  lean: number;
};

/** How people are being looked at, which decides what "up" and "right" look like. */
export type Sight = {
  /** How many meters the height of a person covers on the screen. */
  tall: number;
  /** Which way on the ground is right on the screen. */
  right: Flat;
  /** How much shorter upright things look, seen from above. */
  steep: number;
};

export const REACH = 0.34; // Any further off the middle, and their feet miss the head.
const TOO_FAR = 0.3; // How far a pile can tip.
const TIRED = 30; // Seconds before the ones below start to give out.

/** Puts someone on top of another person, who may already be on a pile. */
export function standOn(crowd: Crowd, below: Walker, w: Walker, off: number, drop: number) {
  let pile = crowd.piles.find(({ members }) => members.at(-1)?.walker === below);
  if (!pile) {
    pile = { members: [{ walker: below, off: 0, drop: 0 }], since: 0, shake: 0, phase: Math.random() * 6, lean: 0 };
    crowd.piles.push(pile);
    begin(crowd, below, "piled", crowd.size);
  }
  pile.members.push({ walker: w, off, drop: Math.max(0, drop) });
  begin(crowd, w, "piled", crowd.size);
  pile.since = crowd.time;
  jolt(pile, 0.02 + pile.members.length * 0.012 + Math.abs(off) * 0.35);
}

const jolt = (pile: Pile, much: number) => void (pile.shake = Math.min(0.4, pile.shake + much));

/** A tap on anyone in a pile. */
export function nudge(crowd: Crowd, w: Walker) {
  const pile = crowd.piles.find(({ members }) => members.some(({ walker }) => walker === w));
  if (pile) jolt(pile, 0.07);
}

/** Moves a pile on. Says whether it's still standing. */
export function balance(crowd: Crowd, pile: Pile, seconds: number): boolean {
  const { members } = pile;
  // Someone may have been pulled out, or gone off to an event.
  const gone = members.findIndex(({ walker }) => walker.play?.kind !== "piled" || !crowd.walkers.includes(walker));
  if (gone >= 0) {
    topple(crowd, members.splice(gone), pile.lean);
    jolt(pile, 0.06);
  }
  if (members.length < 2) {
    if (members[0]) crowd.recover(members[0].walker, 0.3);
    return false;
  }

  const above = members.length - 1;
  const tired = Math.max(0, crowd.time - pile.since - TIRED) / 90;
  pile.shake *= Math.exp(-seconds * 0.9);
  pile.phase += (seconds * 5) / Math.sqrt(above + 1);
  const sway = 0.014 * above ** 1.25 + tired + pile.shake;
  pile.lean = tilt(members) + Math.sin(pile.phase) * sway;
  if (Math.abs(pile.lean) > TOO_FAR) {
    topple(crowd, members.slice(1), pile.lean);
    crowd.recover(members[0].walker, 0.3);
    return false;
  }

  const { tall, right, steep } = crowd.sight;
  const base = members[0].walker;
  let [across, up] = [0, 0];
  members.forEach(({ walker, off, drop }, i) => {
    // It bends like a reed: the higher up, the more they tip.
    const angle = pile.lean * (0.25 + i / above);
    if (i) {
      members[i].drop = Math.max(0, drop - seconds * 7);
      across += off;
      walker.x = base.x + right[0] * across * tall;
      walker.y = base.y + right[1] * across * tall;
      walker.up = base.up + ((up + members[i].drop) * tall) / steep;
    }
    walker.play!.angle = angle;
    const head = headHeight(walker.person.look) * sizeOf(walker);
    across += Math.sin(angle) * head;
    up += Math.cos(angle) * head;
  });
  return true;
}

/** How far the weight pulls it over: at each head, everyone above counts. */
function tilt(members: Member[]) {
  let worst = 0;
  for (let i = 1; i < members.length; i++) {
    let [spot, sum] = [0, 0];
    for (const { off } of members.slice(i)) {
      spot += off;
      sum += spot;
    }
    const pull = (sum / (members.length - i)) * (0.35 + 0.12 * (members.length - i));
    if (Math.abs(pull) > Math.abs(worst)) worst = pull;
  }
  return worst;
}

function topple(crowd: Crowd, members: Member[], lean: number) {
  const { right } = crowd.sight;
  const way = Math.sign(lean) || 1;
  members.forEach(({ walker }, i) => {
    // Whoever was pulled out is already busy with something else.
    if (walker.play?.kind !== "piled") return;
    const { up } = walker;
    const play = begin(crowd, walker, "air", crowd.size);
    walker.up = up;
    const push = way * (50 + i * 45) * (0.7 + Math.random() * 0.6) * crowd.size;
    play.speed = [right[0] * push, right[1] * push, (60 + Math.random() * 120) * crowd.size];
    play.angle = lean;
    play.spin = way * (2 + Math.random() * 4);
  });
}

/** Unsteady enough that everyone notices. */
export const isShaky = (crowd: Crowd, w: Walker) => crowd.piles.some(({ members, lean }) => Math.abs(lean) > TOO_FAR * 0.55 && members.some(({ walker }) => walker === w));

/** Standing on someone, rather than being the one at the bottom. */
export const isOnTop = (crowd: Crowd, w: Walker) => crowd.piles.some(({ members }) => members.some(({ walker }, i) => i > 0 && walker === w));
