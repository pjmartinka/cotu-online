// Things two or three people do together. Each is one drawing with everyone in
// it, in four pictures like those in acts.ts: (0, 0) is the ground in the
// middle, and people heading somewhere face right.
import { type Look, SKINS } from "../look";
import { type Beat, type Placed, WOOD, ball, beatOf, own, person, shoulderOf } from "./acts";
import { frameOf } from "./body";
import { INK, type Pen, type Spot, cloud, darker, dot, inside, limb, line, outline, shape, star } from "./pen";

type Together = {
  /** Where each person is: how far right of the middle, and how far up. */
  spots: (Spot | [number])[];
  /** They keep moving along the street, at so many times walking speed. */
  speed?: number;
  /** Seconds to go through all four pictures. */
  loop: number;
  /** At least and at most this many seconds. */
  lasts: [number, number];
  /** How often it ends with everyone on the ground. */
  falls?: number;
  /** What it always ends with. That's never started on its own. */
  then?: "makeUp";
  /** What it says underneath, instead of their names. */
  alias?: string;
  draw: (pen: Pen, looks: Look[], beat: Beat) => void;
};

const COAT = "#c7a97c";
const SKY = "#7cc0e4";

type Tipped = Omit<Placed, "x" | "tilt" | "hip"> & { hip: Spot; turn: number };

/** Someone tipped over around their hips. Hands and feet are still places in the picture. */
function tipped(pen: Pen, look: Look, { hip: [x, y], turn, hands, feet, ...pose }: Tipped) {
  const { hip } = frameOf(look);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const back = ([px, py]: Spot): Spot => [(px - x) * cos + (py - y) * sin, (py - y) * cos - (px - x) * sin + hip];
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.translate(0, -hip);
  person(pen, look, { ...pose, hands: hands && [hands[0] && back(hands[0]), hands[1] && back(hands[1])], feet: feet && [back(feet[0]), back(feet[1])] });
  pen.restore();
}

/** Lines around a sudden noise. */
function bang(pen: Pen, x: number, y: number, r: number) {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    line(pen, INK, 3.4, [x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(a) * r * 1.8, y + Math.sin(a) * r * 1.8]);
  }
}

/** An open hand, held out flat to the right (1) or left (-1). */
function palm(pen: Pen, look: Look, x: number, y: number, way: 1 | -1) {
  const skin = SKINS[look.skin];
  limb(pen, skin, 5, [x, y], [x + way * 4, y - 11]);
  shape(pen, skin, () => pen.roundRect(way > 0 ? x - 4 : x - 14, y - 5, 18, 10, 5), 3);
}

/** On hands and knees, facing right. */
const crawl = (pen: Pen, look: Look, x: number, step: number, pose: Partial<Tipped> = {}) =>
  tipped(pen, look, { hip: [x - 26, -40], turn: 1.15, nod: -1, hands: [[x + 14 - step, -5], [x + 28 + step, -5]], feet: [[x - 44 + step, -5], [x - 32 - step, -5]], ...pose });

function scribble(pen: Pen, x: number, y: number, flip: number) {
  line(pen, INK, 3.4, ...[0, 1, 2, 3, 4, 5].map((i): Spot => [x + i * 7 * flip, y + (i % 2 ? -9 : 5) + (i % 3) * 3]));
}

function slice(pen: Pen, x: number, y: number) {
  shape(pen, "#f7cf5a", () => outline(pen, [[x - 11, y - 9], [x, y + 16]], [[x + 11, y - 9]]), 3);
  shape(pen, "#c98a43", () => pen.roundRect(x - 13, y - 14, 26, 7, 3.5), 3);
  for (const [dx, dy] of [[-4, -3], [4, -2], [0, 5]]) dot(pen, "#d63a3f", x + dx, y + dy, 2.6);
}

const LIST = {
  acroyoga: {
    spots: [[0], [0, 62]], loop: 1.6, lasts: [14, 30], falls: 0.4,
    draw: (pen, [a, b], beat) => {
      pen.translate(0, -12); // Room for big hair on the ground.
      const wobble = beat.at(-0.09, 0.09);
      const hip: Spot = [-34 + beat.at(-3, 3), -112];
      tipped(pen, a, { hip: [-34, -32], turn: Math.PI / 2, nod: -0.5, hands: [[20 + beat.at(-3, 3), -92], [6, -8]], feet: [[hip[0] - 7, -96], [hip[0] + 8, -96]] });
      tipped(pen, b, { hip, turn: 1.25 + wobble, nod: -1.05, mood: beat.up > 0.8 ? "alarmed" : "happy", hands: [[-14, -168 + beat.then(-10, 10)], [22 + beat.at(-3, 3), -94]], feet: [[-86, -126 + beat.at(-8, 4)], [-84, -106 + beat.at(6, -8)]] });
    },
  },
  dapUp: {
    // One round of it would have been plenty.
    spots: [[-56], [56]], loop: 2, lasts: [9, 15],
    draw: (pen, [a, b], beat) => {
      const n = beat.turn * 4;
      const at: Spot = [[0, -116], [0, -40], [0, -66], [0, -84]][n] as Spot;
      const apart = n === 3 ? 26 : 5;
      const free = n === 2 ? -88 : -46;
      const lean = [0.03, 0.12, 0.06, -0.1][n];
      person(pen, a, { x: -56, tilt: lean, mood: n === 3 ? "happy" : "calm", hands: [[-94, free], [at[0] - apart, at[1]]] });
      person(pen, b, { x: 56, tilt: -lean, mood: n === 3 ? "happy" : "calm", hands: [[at[0] + apart, at[1]], [94, free]] });
      if (n === 3) for (const s of [-1, 1]) for (const up of [-10, 0, 10]) line(pen, INK, 3, [s * 14, at[1] + up * 0.6], [s * 5, at[1] + up * 1.4]);
      else bang(pen, at[0], at[1] - 2, 13);
    },
  },
  scuffle: {
    spots: [[-34], [34]], loop: 0.6, lasts: [6, 10], then: "makeUp",
    draw: (pen, [a, b], beat) => {
      const n = beat.turn * 4;
      const spin = n * 1.57;
      // Whoever pops out of the cloud, for a moment.
      tipped(pen, a, { hip: [-20, -50], turn: [-0.6, -0.9, -0.3, -0.75][n], mood: n % 2 ? "alarmed" : "dizzy", hands: [[-98, -70 + beat.at(-30, 20)], [-10, -130]], feet: [[-70, -8], [-30, 0]] });
      tipped(pen, b, { hip: [20, -50], turn: [0.8, 0.4, 0.9, 0.5][n], mood: n % 2 ? "dizzy" : "alarmed", hands: [[10, -128], [100, -74 + beat.then(-30, 20)]], feet: [[34, 0], [78, -10 - beat.up * 26]] });
      const puffs = Array.from({ length: 9 }, (_, i): Spot => {
        const t = (i / 9) * Math.PI * 2 + spin / 6;
        return [Math.cos(t) * 48, -34 + Math.sin(t) * 19];
      });
      cloud(pen, "#ece2cc", puffs, 21 + beat.up * 3, 2.6);
      for (const [i, x] of [-30, 6, 36].entries()) line(pen, darker("#c7a97c", 0.15), 3, [x - 12, -30 - i * 5], [x, -40 + beat.at(0, 7)], [x + 10, -28 - i * 4]);
      const [fx, fy] = [Math.cos(spin) * 62, -52 + Math.sin(spin) * 24];
      line(pen, INK, 12, [fx * 0.7, fy * 0.8], [fx, fy]);
      line(pen, SKINS[a.skin], 7, [fx * 0.7, fy * 0.8], [fx, fy]);
      ball(pen, SKINS[a.skin], fx, fy, 8);
      for (const i of [0, 1, 2]) {
        const t = spin * 0.6 + i * 2.1;
        shape(pen, "#f3cf4a", () => star(pen, Math.cos(t) * 78, -88 + Math.sin(t) * 40, 11), 3);
      }
    },
  },
  makeUp: {
    spots: [[-52], [52]], loop: 0.8, lasts: [3, 4],
    draw: (pen, [a, b], beat) => {
      const y = beat.at(-60, -48);
      person(pen, a, { x: -52, tilt: 0.05, mood: "happy", hands: [undefined, [-4, y]] });
      person(pen, b, { x: 52, tilt: -0.05, mood: "happy", hands: [[4, y], undefined] });
      // One bandage each.
      for (const [x, look, turn] of [[-64, a, 0.5], [64, b, -0.5]] as const) {
        pen.save();
        pen.translate(x, frameOf(look).faceY + 9);
        pen.rotate(turn);
        shape(pen, "#f2c9a0", () => pen.roundRect(-10, -4, 20, 8, 4), 2.6);
        pen.restore();
      }
    },
  },
  leash: {
    spots: [[-84], [74]], speed: 0.9, loop: 0.8, lasts: [18, 40],
    draw: (pen, [a, b], beat) => {
      person(pen, a, { x: -88, step: beat.turn, hands: [undefined, [-52, -54]] });
      crawl(pen, b, 74, beat.at(-7, 7), { mood: "happy" });
      const neck: Spot = [84, -64];
      line(pen, "#d63a3f", 3.6, [-51, -54], [14, beat.at(-36, -44)], neck);
      line(pen, INK, 9, [76, -74], [82, -60], [93, -52]);
      line(pen, "#d63a3f", 4.6, [76, -74], [82, -60], [93, -52]);
      ball(pen, "#f3cf4a", 92, -46, 4.4);
    },
  },
  piggyback: {
    spots: [[0], [-12, 78]], speed: 1.5, loop: 0.7, lasts: [15, 35], falls: 0.25,
    draw: (pen, [a, b], beat) => {
      const up = beat.at(0, 7);
      person(pen, b, { x: -10, hip: -102 - up, mood: "happy", tilt: beat.then(-0.05, 0.05), hands: [[-50, -186 - up], [50, -204 - up]], feet: [[-36, -40 - up], [36, -40 - up]] });
      person(pen, a, { step: beat.turn, tilt: 0.06, mood: beat.up > 0.8 ? "alarmed" : "calm", hands: [[-31, -46 - up], [31, -46 - up]] });
    },
  },
  fistBump: {
    // Paper covers rock, then rock covers paper.
    spots: [[-54], [54]], loop: 3.2, lasts: [9, 16],
    draw: (pen, [a, b], beat) => {
      const n = beat.turn * 4;
      const y = -62;
      const mood = n === 3 ? "blink" : n === 1 ? "alarmed" : "calm";
      person(pen, a, { x: -54, tilt: n === 3 ? -0.06 : 0.04, mood, hands: [undefined, [n === 3 ? -22 : -12, y]] });
      person(pen, b, { x: 54, tilt: n === 3 ? 0.06 : -0.04, mood, hands: [[n === 3 ? 22 : 12, y], undefined] });
      if (n === 0 || n === 3) palm(pen, a, n === 3 ? -24 : -14, y, 1);
      else ball(pen, SKINS[a.skin], -9, y, 8);
      if (n > 1) palm(pen, b, n === 3 ? 24 : 14, y, -1);
      else ball(pen, SKINS[b.skin], 9, y, 8);
      if (n === 3) for (const s of [-1, 1]) shape(pen, SKY, () => outline(pen, [[s * 88, -146], [s * 88 + 5, -134], [s * 88, -129], [s * 88 - 5, -134], [s * 88, -146]]), 2.6);
    },
  },
  hackySack: {
    spots: [[-56], [56]], loop: 1.7, lasts: [12, 28],
    draw: (pen, [a, b], beat) => {
      const n = beat.turn * 4;
      person(pen, a, { x: -56, mood: n === 3 ? "blink" : "calm", tilt: n === 0 ? -0.1 : 0, hands: [[-92, -64], [-20, -60]], feet: [[-64, -6], n === 0 ? [-26, -34] : [-48, -6]] });
      // It never does come back.
      person(pen, b, { x: 56, mood: n === 2 ? "alarmed" : "calm", tilt: n === 2 ? 0.14 : 0, hands: [[24, n === 2 ? -92 : -54], [92, n === 2 ? -96 : -60]], feet: [n === 3 ? [18, -30] : [48, -6], [64, -6]] });
      const [x, y] = [[-16, -50], [2, -156], [52, -110], [10, -5]][n];
      ball(pen, "#7d55ab", x, y, 7.4);
      line(pen, "#f3cf4a", 3, [x - 5, y], [x + 5, y]);
      if (n === 2) bang(pen, x, y, 13);
    },
  },
  umbrella: {
    spots: [[-48], [52]], loop: 0.6, lasts: [14, 30],
    draw: (pen, [a, b], beat) => {
      shape(pen, SKY, () => pen.ellipse(52, 0, 44, 8, 0, 0, Math.PI * 2), 3, "#3c78a8");
      person(pen, a, { x: -48, mood: "happy", hands: [undefined, [-8, -82]] });
      person(pen, b, { x: 52, mood: "blink", hands: [[32, -40], [72, -40]], tilt: beat.at(-0.03, 0.03) });
      line(pen, INK, 4.4, [-8, -72], [-14, -176]);
      shape(pen, own(a), () => outline(pen, [[-58, -160], [-42, -186], [-16, -196], [12, -188], [30, -164]], [[30, -164], [16, -169], [1, -163], [-14, -170], [-28, -163], [-43, -168], [-58, -160]]), 4);
      cloud(pen, "#8b8a90", [[22, -232], [46, -242], [72, -238], [90, -226], [48, -226]], 15, 3.4);
      for (let i = 0; i < 12; i++) {
        const x = 14 + ((i * 37) % 88);
        const y = -206 + ((i * 53 + beat.turn * 200) % 200);
        line(pen, "#3c78a8", 3.4, [x + 3, y - 6], [x, y + 6]);
      }
    },
  },
  couch: {
    spots: [[-88], [88]], loop: 3.6, lasts: [14, 30],
    draw: (pen, [a, b], beat) => {
      const n = beat.turn * 4;
      const turn = [-0.12, -0.42, -0.2, 0.26][n];
      const grip = (s: number): Spot => [s * 56 * Math.cos(turn), -54 + s * 56 * Math.sin(turn)];
      const [left, right] = [grip(-1), grip(1)];
      const mood = n === 3 ? "alarmed" : "calm";
      person(pen, a, { x: -94, tilt: -0.08, mood, hands: [[left[0] - 6, left[1] - 8], [left[0] + 4, left[1] + 6]] });
      person(pen, b, { x: 94, tilt: 0.08, mood: n === 1 ? "alarmed" : "blink", hands: [[right[0] - 4, right[1] + 6], [right[0] + 6, right[1] - 8]] });
      pen.save();
      pen.translate(0, -54);
      pen.rotate(turn);
      const color = "#6f7440";
      for (const x of [-44, 44]) line(pen, INK, 6, [x, 14], [x, 24]);
      shape(pen, color, () => pen.roundRect(-52, -30, 104, 36, 9), 4);
      line(pen, darker(color, 0.4), 3, [0, -28], [0, 0]);
      shape(pen, darker(color, 0.12), () => pen.roundRect(-50, -4, 100, 20, 6), 4);
      for (const s of [-1, 1]) shape(pen, color, () => pen.roundRect(s * 53 - 11, -16, 22, 34, 9), 4);
      pen.restore();
    },
  },
  phone: {
    spots: [[-46], [48]], loop: 5, lasts: [16, 32],
    draw: (pen, [a, b], beat) => {
      const n = beat.turn * 4;
      person(pen, a, { x: -48, tilt: 0.05, mood: "happy", hands: [undefined, [2, -72]] });
      person(pen, b, { x: 50, tilt: -0.03, mood: n % 2 ? "blink" : "calm", nod: n === 3 ? 0.14 : -0.04, hands: [undefined, undefined] });
      shape(pen, INK, () => pen.roundRect(-7, -92, 15, 25, 3), 3);
      shape(pen, "#cfeaf7", () => pen.rect(-3.6, -88, 8, 17), 0);
      // What's on it, and how much of it is left.
      shape(pen, "#24232a", () => outline(pen, [[-52, -248], [52, -248]], [[52, -184], [10, -184]], [[2, -170], [-6, -184]], [[-52, -184]]), 4);
      shape(pen, "#fbfaf5", () => outline(pen, [[-9, -238], [13, -226]], [[-9, -214]]), 0);
      line(pen, "#8b8a90", 4, [-42, -204], [42, -204]);
      line(pen, "#d63a3f", 4, [-42, -204], [-38 + n, -204]);
      dot(pen, "#d63a3f", -38 + n, -204, 4);
      pen.fillStyle = "#fbfaf5";
      pen.font = '900 11px "Arial Narrow", "Roboto Condensed", Arial, sans-serif';
      pen.textAlign = "right";
      pen.fillText(`-14:${59 - n}`, 43, -190);
    },
  },
  afterYou: {
    spots: [[-70], [70]], loop: 3, lasts: [12, 26],
    draw: (pen, [a, b], beat) => {
      const n = beat.turn * 4;
      // A door that isn't attached to anything.
      shape(pen, WOOD, () => pen.rect(-34, -176, 68, 176), 4);
      shape(pen, "#cfeaf7", () => pen.rect(-25, -167, 50, 165), 3);
      shape(pen, "#2f5d46", () => outline(pen, [[-25, -167], [-7, -158]], [[-7, 6], [-25, -2]]), 3.4);
      ball(pen, "#f3cf4a", -12, -76, 3.4);
      const yours = n < 2;
      person(pen, a, { x: -74 + (n === 2 ? 12 : 0), tilt: yours ? -0.07 : 0.05, mood: yours ? "happy" : "calm", hands: [undefined, yours ? [-34, -84] : [-52, -46]] });
      person(pen, b, { x: 74 - (n === 0 ? 12 : 0), tilt: yours ? -0.05 : 0.07, mood: yours ? "calm" : "happy", hands: [yours ? [52, -46] : [34, -84], undefined] });
    },
  },
  slowDance: {
    spots: [[-28], [28]], loop: 3.2, lasts: [16, 34],
    draw: (pen, [a, b], beat) => {
      pen.rotate(beat.at(-0.05, 0.05));
      person(pen, a, { x: -33, tilt: 0.05, nod: 0.1, mood: "blink", feet: [[-42, beat.at(-5, -13)], [-24, -5]] });
      person(pen, b, { x: 33, tilt: -0.05, nod: -0.1, mood: beat.late > 0.8 ? "happy" : "blink", hands: [[-20, -66], [14, -52]], feet: [[24, -5], [42, beat.at(-13, -5)]] });
      // An arm around the waist, in front.
      const y = shoulderOf(a);
      limb(pen, SKINS[a.skin], 5.6, [-18, y + 12], [2, y + 34], [24, y + 34]);
    },
  },

  pyramid: {
    spots: [[-46], [0, 96], [46]], loop: 1.4, lasts: [9, 18], falls: 0.6,
    draw: (pen, [a, b, c], beat) => {
      const shake = beat.at(-3, 3);
      const top = -118;
      for (const [look, x, s] of [[a, -48, 1], [c, 48, -1]] as const) person(pen, look, { x: x + shake * 0.4 * s, hip: -13, mood: beat.up > 0.8 ? "alarmed" : "blink", hands: [[x - 27, -5], [x + 27, -5]], feet: [[x - 17, -5], [x + 17, -5]] });
      person(pen, b, { x: shake, hip: top - 30, tilt: beat.then(-0.08, 0.08), mood: "happy", hands: [[-50, top - 100 + shake * 3], [50, top - 100 - shake * 3]], feet: [[-40, top], [40, top]] });
    },
  },
  swing: {
    spots: [[-88], [0, 10], [88]], speed: 0.9, loop: 1.3, lasts: [14, 30],
    draw: (pen, [a, b, c], beat) => {
      const n = beat.turn * 4;
      const [up, turn] = [[6, 0], [22, -0.35], [48, -0.75], [22, 0.3]][n];
      const hold = (s: number): Spot => [s * 47, -74 - up * 0.5];
      tipped(pen, b, { hip: [n === 2 ? 14 : 0, -26 - up], turn, nod: -turn * 0.7, mood: "happy", hands: [hold(-1), hold(1)] });
      person(pen, a, { x: -90, step: beat.turn, hands: [undefined, hold(-1)] });
      person(pen, c, { x: 90, step: (beat.turn + 0.5) % 1, hands: [hold(1), undefined] });
    },
  },
  trenchCoat: {
    spots: [[0], [0, 40], [0, 90]], speed: 0.7, loop: 1.2, lasts: [18, 40], falls: 0.3, alias: "One adult",
    draw: (pen, [a, b, c], beat) => {
      const sway = beat.at(-0.03, 0.03);
      person(pen, a, { step: beat.turn });
      pen.rotate(sway);
      const neck = -190;
      // The one on top does the talking.
      person(pen, c, { x: beat.then(-3, 3), hip: neck - shoulderOf(c) + frameOf(c).hip, legless: true });
      const coat = () => outline(pen, [[-17, neck - 2], [-38, neck + 16], [-44, -96], [-56, -13]], [[-56, -13], [0, -9], [56, -13]], [[56, -13], [44, -96], [38, neck + 16], [17, neck - 2]], [[0, neck + 12]]);
      shape(pen, COAT, coat, 0);
      line(pen, darker(COAT, 0.35), 3, [0, neck + 12], [0, -10]);
      // The other two would like to see something as well.
      for (const [look, y, wide] of [[b, -134, 30], [a, -58, 31]] as const) {
        const gap = () => pen.ellipse(0, y, wide, 15, 0, 0, Math.PI * 2);
        shape(pen, INK, gap, 0);
        inside(pen, gap, () => person(pen, look, { hip: y + 5 - frameOf(look).faceY + frameOf(look).hip, mood: beat.up > 0.8 ? "blink" : "calm" }));
        shape(pen, null, gap, 4);
      }
      for (const y of [-166, -104, -90, -28]) for (const x of [-9, 9]) dot(pen, INK, x, y, 2.6);
      shape(pen, null, coat, 4);
      line(pen, INK, 11, [-45, -97], [0, -94], [45, -97]);
      line(pen, darker(COAT, 0.2), 6, [-45, -97], [0, -94], [45, -97]);
      for (const s of [-1, 1]) {
        const cuff: Spot = [s * 62, -84 + s * beat.at(-5, 5)];
        line(pen, INK, 23, [s * 33, neck + 18], [s * 56, -130], cuff);
        line(pen, COAT, 16, [s * 33, neck + 18], [s * 56, -130], cuff);
        shape(pen, darker(COAT, 0.12), () => outline(pen, [[s * 17, neck - 3], [s * 27, neck + 12]], [[s * 9, neck + 24], [0, neck + 11]]), 3.4);
      }
      const y = -80 + beat.at(-5, 5);
      shape(pen, "#6b4a34", () => pen.roundRect(45, y + 10, 40, 27, 4), 3.6);
      shape(pen, null, () => pen.arc(65, y + 10, 7, Math.PI, 0), 3.6);
    },
  },
  popcorn: {
    spots: [[-92], [-14], [84]], loop: 1.2, lasts: [14, 30],
    draw: (pen, [a, b, c], beat) => {
      const n = beat.turn * 4;
      const first = n < 2;
      person(pen, a, { x: -98, tilt: first ? 0.09 : -0.04, mood: first ? "alarmed" : "blink", hands: first ? [[-136, -98 - beat.up * 12], [-56, -70]] : [[-118, -44], [-78, -44]] });
      person(pen, b, { x: -16, tilt: first ? 0.04 : -0.09, mood: first ? "blink" : "alarmed", hands: first ? [[-36, -44], [4, -44]] : [[-54, -76], [26, -98 - beat.up * 12]] });
      scribble(pen, first ? -112 : -36, -178, 1);
      const y = beat.at(-44, frameOf(c).faceY + 24);
      person(pen, c, { x: 92, mood: n % 2 ? "happy" : "calm", hands: [[70, -38], [100, y]] });
      for (const [x, k] of [[60, -52], [68, -56], [77, -54], [84, -50]]) ball(pen, "#fbf3dc", x, k, 5);
      shape(pen, "#fbfaf5", () => outline(pen, [[53, -50], [59, -20]], [[84, -20], [90, -50]]), 3.6);
      for (const x of [62, 71, 80]) line(pen, "#d63a3f", 4, [x, -47], [x, -23]);
      ball(pen, "#fbf3dc", 99, y - 5, 4);
    },
  },
  photo: {
    spots: [[-76], [0], [76]], loop: 3.6, lasts: [11, 22],
    draw: (pen, looks, beat) => {
      const n = beat.turn * 4;
      // There's always one.
      looks.forEach((look, i) => {
        const x = (i - 1) * 74;
        person(pen, look, {
          x, tilt: (1 - i) * 0.07, mood: n === i + 1 ? "blink" : "happy",
          hands: i === 0 ? [[-124, -120], undefined] : i === 1 ? [[-20, -36], [26, -112 - (n % 2) * 5]] : [undefined, [112, -98 - (n % 2) * 6]],
        });
      });
      shape(pen, INK, () => pen.roundRect(-134, -148, 15, 27, 3), 3);
      if (!n) return;
      shape(pen, "#fffdf6", () => star(pen, -126, -148, 24), 3);
      dot(pen, "#f7d13d", -126, -146, 7);
    },
  },
  pizza: {
    spots: [[-82], [0], [82]], loop: 2.4, lasts: [14, 30],
    draw: (pen, looks, beat) => {
      const n = beat.turn * 4;
      const at: Spot = [[-54, -78], [0, -70], [54, -78], [0, -186]][n] as Spot;
      looks.forEach((look, i) => {
        const x = (i - 1) * 82;
        const mine = n === i;
        // They only have eyes for the slice.
        person(pen, look, {
          x, mood: mine ? "happy" : "calm", nod: mine ? 0 : Math.sign(at[0] - x) * 0.09,
          hands: mine ? [[at[0] - 9, at[1] + 2], [at[0] + 9, at[1] + 2]] : n === 3 && i !== 1 ? [[x - 24, -92], [x + 24, -92]] : undefined,
        });
      });
      slice(pen, at[0], at[1]);
    },
  },
} satisfies Record<string, Together>;

export type TogetherName = keyof typeof LIST;
export const TOGETHER: Record<TogetherName, Together> = LIST;
const NAMES = Object.keys(LIST) as TogetherName[];
/** What this many people can start. */
export const togetherFor = (people: number) => NAMES.filter((name) => TOGETHER[name].spots.length === people && name !== "makeUp");

/** Draws one of its pictures. */
export function drawTogether(pen: Pen, name: TogetherName, looks: Look[], picture: number) {
  pen.save();
  pen.lineCap = "round";
  pen.lineJoin = "round";
  TOGETHER[name].draw(pen, looks, beatOf(picture));
  pen.restore();
}
