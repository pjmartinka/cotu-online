// Things people get up to around town, drawn together with whatever they need
// for it. Each has two pictures that take turns. (0, 0) is the ground, or the
// waterline, and people face right.
import { COLORS, type Look } from "../look";
import { type Arm, type Pose, drawPerson } from "../drawPerson";
import { FACE_SCALE, drawGuitar, frameOf } from "./body";
import { INK, type Pen, type Spot, darker, dot, heart, line, outline, shape, star } from "./pen";

type Beat = 0 | 1;
type Act = {
  /** Where it makes sense. "street" ones keep moving, at so many times walking speed. */
  place: "street" | "grass" | "water" | "roof" | "anywhere";
  speed?: number;
  /** Seconds each picture shows. */
  beat: number;
  /** At least and at most this many seconds. */
  lasts: [number, number];
  draw: (pen: Pen, look: Look, beat: Beat) => void;
};

const WOOD = "#b9834d";
const METAL = "#c9c8c6";

type Placed = Omit<Pose, "arms" | "feet"> & {
  x?: number;
  /** How high the seat is. Leave out to stand. */
  hip?: number;
  /** Where hands and feet go, as places in the picture. Left first. */
  hands?: [Spot | undefined, Spot | undefined];
  feet?: [Spot, Spot];
  tilt?: number;
};

/** Draws someone with their hands, feet and seat in particular places. */
function person(pen: Pen, look: Look, { x = 0, hip, hands, feet, tilt = 0, ...pose }: Placed) {
  const frame = frameOf(look);
  const y = hip === undefined ? 0 : hip - frame.hip;
  const apart = Math.max(6.6, frame.hips * 0.46);
  const arm = (hand: Spot | undefined, side: number): Arm | undefined => {
    if (!hand) return undefined;
    const to: Spot = [hand[0] - x, hand[1] - y - frame.shoulder];
    const from = side * (frame.shoulders - 3);
    // Elbows stick out and hang down a little.
    return [[(from + to[0]) / 2 + side * 7, (9 + to[1]) / 2 + 5], to];
  };
  pen.save();
  pen.translate(x, y);
  pen.rotate(tilt);
  drawPerson(pen, look, {
    ...pose,
    arms: hands && [arm(hands[0], -1), arm(hands[1], 1)],
    feet: feet && (feet.map(([fx, fy], i): Spot => [fx - x - (i ? apart : -apart), fy - y + 6]) as [Spot, Spot]),
  });
  pen.restore();
}

/** Sitting on the ground with their legs out. */
const sit = (pen: Pen, look: Look, pose: Placed = {}, up = 0) => {
  const x = pose.x ?? 0;
  person(pen, look, { hip: -9 - up, feet: [[x - 20, -5 - up], [x + 20, -5 - up]], ...pose });
};

const shoulderOf = (look: Look) => frameOf(look).shoulder;
const own = (look: Look) => COLORS[look.balloonColor];

/** White water along the side of something floating. */
function ripples(pen: Pen, wide: number, beat: Beat) {
  for (const [x, y, w] of [[-wide * 0.75, 9, 20], [wide * 0.55, 11, 26], [-wide * 0.1, 15, 18]]) {
    const shift = beat ? 6 : 0;
    line(pen, "#fbfdff", 3.6, [x - w + shift, y], [x + shift, y + 2.4], [x + w + shift, y]);
  }
}

function wheel(pen: Pen, x: number, y: number, r: number, beat: Beat, spokes = 3) {
  shape(pen, null, () => pen.arc(x, y, r, 0, Math.PI * 2), 5);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI + beat * 0.5;
    line(pen, INK, 1.8, [x - Math.cos(a) * r, y - Math.sin(a) * r], [x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
}

const pipe = (pen: Pen, color: string, ...spots: Spot[]) => {
  for (let i = 1; i < spots.length; i++) line(pen, INK, 7, spots[i - 1], spots[i]);
  for (let i = 1; i < spots.length; i++) line(pen, color, 3.4, spots[i - 1], spots[i]);
};

function bike(pen: Pen, look: Look, beat: Beat, seat: number, bar: number) {
  const pedal = beat ? 1 : -1;
  const crank: Spot = [0, -20];
  wheel(pen, -34, -18, 17, beat);
  wheel(pen, 36, -18, 17, beat);
  pipe(pen, own(look), [-34, -18], crank, [-11, seat + 4], [-34, -18]);
  pipe(pen, own(look), crank, [27, bar + 14], [-11, seat + 10]);
  pipe(pen, own(look), [36, -18], [26, bar], [36, bar - 5]);
  person(pen, look, { x: -10, hip: seat - 3, hands: [[24, bar - 3], [35, bar - 5]], feet: [[-6 - pedal * 5, -14 - pedal * 7], [6 + pedal * 5, -14 + pedal * 7]] });
}

function pigeon(pen: Pen, x: number, y: number, pecking: boolean, way: 1 | -1) {
  pen.save();
  pen.translate(x, y);
  pen.scale(way, 1);
  for (const leg of [-2, 3]) line(pen, "#ee7a2c", 2, [leg, -5], [leg, 0]);
  shape(pen, "#8f97a8", () => outline(pen, [[-15, -9], [-4, -15], [8, -14], [9, -6], [-2, -3], [-15, -9]]), 2.8);
  const [hx, hy] = pecking ? [14, -5] : [9, -19];
  shape(pen, "#5e7f86", () => pen.arc(hx, hy, 5, 0, Math.PI * 2), 2.6);
  line(pen, "#f0a93a", 2.8, [hx + 5, hy + 1], [hx + 8, hy + 2]);
  pen.restore();
}

function note(pen: Pen, x: number, y: number, color = INK) {
  dot(pen, color, x, y, 4.4, 3.4, -0.3);
  line(pen, color, 2.8, [x + 4, y], [x + 4, y - 14], [x + 10, y - 11]);
}

const ball = (pen: Pen, color: string, x: number, y: number, r = 6) => shape(pen, color, () => pen.arc(x, y, r, 0, Math.PI * 2), 3);

const LIST = {
  kayak: {
    place: "water", beat: 0.55, lasts: [40, 90],
    draw: (pen, look, beat) => {
      const dip = beat ? 1 : -1;
      person(pen, look, { hip: -4, legless: true, hands: [[-24, -36 - dip * 8], [24, -36 + dip * 8]] });
      shape(pen, own(look), () => outline(pen, [[-88, -13], [-50, -8], [0, -4], [50, -8], [88, -13]], [[88, -13], [54, 7], [0, 11], [-54, 7], [-88, -13]]), 4);
      line(pen, "#fbfaf5", 3, [-68, -3], [0, 3], [68, -3]);
      line(pen, INK, 6.4, [-58, -36 - dip * 21], [58, -36 + dip * 21]);
      line(pen, WOOD, 2.8, [-58, -36 - dip * 21], [58, -36 + dip * 21]);
      for (const s of [-1, 1]) shape(pen, "#f3cf4a", () => pen.ellipse(s * 66, -36 + s * dip * 24, 13, 6.4, dip * 0.36, 0, Math.PI * 2), 3.4);
      ripples(pen, 80, beat);
    },
  },
  tube: {
    place: "water", beat: 1.1, lasts: [30, 70],
    draw: (pen, look, beat) => {
      pen.rotate(beat ? 0.04 : -0.04);
      shape(pen, own(look), () => pen.ellipse(0, -8, 50, 15, 0, 0, Math.PI * 2), 4);
      person(pen, look, { hip: -6, mood: "happy", legless: true, hands: [[-42, -18], [40, -34]] });
      shape(pen, own(look), () => outline(pen, [[-50, -8], [-34, 7], [0, 12], [34, 7], [50, -8]], [[50, -8], [30, -4], [0, -1], [-30, -4], [-50, -8]]), 4);
      for (const x of [-32, 0, 32]) line(pen, "#fbfaf5", 5, [x * 1.05, -2], [x, 8 - Math.abs(x) * 0.07]);
      shape(pen, "#ee8434", () => outline(pen, [[35, -42], [37, -29]], [[45, -29], [47, -42]]), 3);
      line(pen, "#e9668f", 2.8, [42, -42], [46, -53], [52, -53]);
      ripples(pen, 46, beat);
    },
  },
  swan: {
    place: "water", beat: 0.7, lasts: [40, 80],
    draw: (pen, look, beat) => {
      shape(pen, "#fbfaf5", () => outline(pen, [[-62, -40], [-50, -14], [-30, -12]], [[30, -12], [48, -18], [40, -60], [52, -94], [72, -88], [70, -76]], [[70, -76], [60, -74], [60, -44], [66, -14], [44, 8], [0, 12], [-44, 8], [-62, -40]]), 4);
      shape(pen, "#ee8434", () => outline(pen, [[70, -88], [88, -78]], [[69, -76]]), 3.4);
      dot(pen, INK, 61, -84, 3);
      person(pen, look, { x: -6, hip: -14, legless: true, hands: [[-22, -30], [22, -32]] });
      shape(pen, "#fbfaf5", () => outline(pen, [[-62, -30], [-30, -12], [0, -9], [40, -12]], [[40, -12], [36, 6], [0, 12], [-44, 8], [-62, -30]]), 4);
      line(pen, METAL, 3.4, [-44, -8], [-26, -2], [-8, -2]);
      ripples(pen, 60, beat);
    },
  },
  paddleboard: {
    place: "water", beat: 0.8, lasts: [35, 80],
    draw: (pen, look, beat) => {
      shape(pen, own(look), () => outline(pen, [[-66, -4], [0, -10], [70, -9]], [[70, -9], [40, 4], [-40, 4], [-66, -4]]), 4);
      const reach = beat ? 8 : -4;
      person(pen, look, { hip: frameOf(look).hip - 4, hands: [[14 + reach, -72], [26 + reach, -48]], tilt: beat ? 0.05 : -0.03 });
      line(pen, INK, 6.4, [10 + reach, -84], [38 + reach, 0]);
      line(pen, WOOD, 2.8, [10 + reach, -84], [38 + reach, 0]);
      shape(pen, "#f3cf4a", () => pen.ellipse(40 + reach, 5, 6, 11, -0.3, 0, Math.PI * 2), 3);
      ripples(pen, 60, beat);
    },
  },
  fishing: {
    place: "water", beat: 1.6, lasts: [40, 90],
    draw: (pen, look, beat) => {
      person(pen, look, { x: -14, hip: -10, legless: true, hands: [[14, -34], [22, -38]] });
      shape(pen, WOOD, () => outline(pen, [[-64, -22], [0, -12], [62, -24]], [[62, -24], [44, 9], [-46, 9]], [[-64, -22]]), 4);
      line(pen, darker(WOOD, 0.35), 2.8, [-54, -7], [0, 0], [52, -8]);
      line(pen, INK, 4, [16, -34], [54, -72], [86, beat ? -76 : -82]);
      line(pen, INK, 1.4, [86, beat ? -76 : -82], [92, 4]);
      ball(pen, "#d63a3f", 92, beat ? 8 : 4, 4.4);
      ripples(pen, 56, beat);
    },
  },
  rubberDuck: {
    place: "water", beat: 0.9, lasts: [30, 70],
    draw: (pen, look, beat) => {
      pen.rotate(beat ? 0.05 : -0.05);
      shape(pen, "#f7d13d", () => outline(pen, [[-80, -42], [-56, -28], [-10, -30], [36, -34]], [[36, -34], [72, -24], [58, 8], [0, 15], [-54, 8], [-80, -42]]), 4);
      shape(pen, "#f7d13d", () => pen.arc(54, -56, 27, 0, Math.PI * 2), 4);
      shape(pen, "#ee8434", () => outline(pen, [[74, -62], [104, -52]], [[104, -52], [76, -42]]), 4);
      shape(pen, "#fffdf6", () => pen.arc(62, -65, 7, 0, Math.PI * 2), 3);
      dot(pen, INK, 64, -64, 3.4);
      person(pen, look, { x: -14, hip: -30, mood: "happy", feet: [[-34, -14], [6, -14]], hands: [[-48, -104 - beat * 8], [30, -62]] });
      line(pen, "#c79a3c", 4, [-48, -14], [-30, -2], [-8, -6]);
      ripples(pen, 64, beat);
    },
  },

  bike: { place: "street", speed: 2.4, beat: 0.28, lasts: [20, 50], draw: (pen, look, beat) => bike(pen, look, beat, -44, -56) },
  tallBike: { place: "street", speed: 1.9, beat: 0.34, lasts: [20, 45], draw: (pen, look, beat) => bike(pen, look, beat, -72, -86) },
  unicycle: {
    place: "street", speed: 1.5, beat: 0.3, lasts: [15, 40],
    draw: (pen, look, beat) => {
      wheel(pen, 0, -19, 18, beat, 4);
      pipe(pen, own(look), [0, -19], [0, -48]);
      const y = shoulderOf(look) - frameOf(look).hip - 42;
      person(pen, look, { hip: -47, tilt: beat ? 0.07 : -0.07, feet: [[-7, beat ? -10 : -24], [7, beat ? -24 : -10]], hands: [[-46, y + (beat ? 0 : 14)], [46, y + (beat ? 14 : 0)]] });
    },
  },
  skateboard: {
    place: "street", speed: 2, beat: 0.6, lasts: [15, 40],
    draw: (pen, look, beat) => {
      for (const x of [-22, 22]) ball(pen, "#f3cf4a", x, -5, 5);
      shape(pen, own(look), () => outline(pen, [[-40, -17], [-28, -12], [28, -12], [40, -17]], [[40, -17], [28, -7], [-28, -7], [-40, -17]]), 3.6);
      const y = shoulderOf(look);
      person(pen, look, { hip: frameOf(look).hip - 9, tilt: beat ? 0.08 : -0.02, feet: [[-18, -18], [18, -18]], hands: [[-44, y + (beat ? 8 : 0)], [44, y + (beat ? -6 : 4)]] });
    },
  },
  pogo: {
    place: "street", speed: 1.2, beat: 0.32, lasts: [10, 25],
    draw: (pen, look, beat) => {
      const up = beat ? 30 : 0;
      line(pen, INK, 5, [16, 0 - up], [16, -14 - up]);
      pipe(pen, own(look), [16, -12 - up], [16, -66 - up]);
      pipe(pen, METAL, [4, -66 - up], [28, -66 - up]);
      person(pen, look, { hip: frameOf(look).hip - 12 - up, mood: beat ? "happy" : "calm", feet: [[8, -18 - up], [22, -18 - up]], hands: [[6, -64 - up], [27, -64 - up]] });
    },
  },
  dog: {
    place: "street", speed: 1.1, beat: 0.35, lasts: [25, 60],
    draw: (pen, look, beat) => {
      person(pen, look, { step: beat ? 0.25 : 0.75, x: -24, hands: [undefined, [8, -42]] });
      line(pen, "#d63a3f", 3, [10, -42], [34, -26], [56, -34]);
      const fur = "#c98a4a";
      line(pen, INK, 8, [36, -24], [24, beat ? -40 : -34]);
      line(pen, fur, 4, [36, -24], [24, beat ? -40 : -34]);
      for (const [i, x] of [42, 50, 64, 71].entries()) {
        const swing = (i % 2 ? 1 : -1) * (beat ? 5 : -5);
        line(pen, INK, 8.4, [x, -18], [x + swing, -3]);
        line(pen, fur, 4.4, [x, -18], [x + swing, -4]);
      }
      shape(pen, fur, () => pen.roundRect(34, -34, 42, 20, 10), 3.6);
      shape(pen, fur, () => pen.ellipse(82, -44, 15, 13, 0, 0, Math.PI * 2), 3.6);
      shape(pen, darker(fur, 0.35), () => pen.ellipse(73, -44, 5, 11, 0.2, 0, Math.PI * 2), 3);
      dot(pen, INK, 96, -46, 3.8, 3);
      dot(pen, INK, 85, -48, 2.4);
      shape(pen, "#e8707c", () => pen.ellipse(90, -34, 3.4, beat ? 6 : 4, 0, 0, Math.PI * 2), 2.2);
    },
  },

  picnic: {
    place: "grass", beat: 1.3, lasts: [40, 90],
    draw: (pen, look, beat) => {
      const cloth = () => outline(pen, [[-76, 4], [-54, -14]], [[70, -14], [92, 4]], [[78, 11], [-64, 11]]);
      shape(pen, "#fbfaf5", cloth, 3.6);
      pen.save();
      pen.beginPath();
      cloth();
      pen.clip();
      for (let x = -80; x < 100; x += 22) line(pen, "#d63a3f", 8, [x, 14], [x * 0.84, -16]);
      for (const y of [-8, 4]) line(pen, "#d63a3f", 4, [-90, y], [100, y]);
      pen.restore();
      sit(pen, look, { x: -22, mood: beat ? "happy" : "calm", hands: [undefined, beat ? [2, -52] : [10, -30]] });
      const [sx, sy] = beat ? [4, -56] : [14, -33];
      shape(pen, "#e6b872", () => outline(pen, [[sx - 8, sy + 5], [sx, sy - 9]], [[sx + 10, sy + 5]]), 3);
      line(pen, "#5aa24a", 2.6, [sx - 7, sy + 3], [sx + 8, sy + 3]);
      shape(pen, WOOD, () => pen.roundRect(40, -24, 38, 24, 4), 3.6);
      shape(pen, null, () => pen.arc(59, -24, 15, Math.PI, 0), 4);
      line(pen, darker(WOOD, 0.35), 2.4, [42, -14], [76, -14]);
      shape(pen, "#ef5665", () => outline(pen, [[22, -9], [32, 0], [42, -9]], [[22, -9]]), 3, "#3f9a4d");
    },
  },
  nap: {
    place: "grass", beat: 1.4, lasts: [40, 90],
    draw: (pen, look, beat) => {
      shape(pen, own(look), () => pen.ellipse(0, 1, 86, 10, 0, 0, Math.PI * 2), 3.6);
      pen.save();
      pen.translate(-62, -20);
      pen.rotate(Math.PI / 2);
      pen.scale(beat ? 1.03 : 1, 1);
      drawPerson(pen, look, { mood: "blink" });
      pen.restore();
      pen.fillStyle = INK;
      for (const [i, size] of [17, 23, 30].entries()) {
        pen.font = `bold ${size}px "Macondo Swash Caps", sans-serif`;
        pen.fillText("z", 62 + i * 15 + (beat ? 4 : 0), -54 - i * 22 - (beat ? 5 : 0));
      }
    },
  },
  kite: {
    place: "grass", beat: 0.8, lasts: [35, 80],
    draw: (pen, look, beat) => {
      const [kx, ky] = beat ? [86, -178] : [78, -166];
      person(pen, look, { x: -50, mood: "happy", hands: [undefined, [-14, -84]] });
      line(pen, INK, 1.6, [-14, -84], [26, -112], [kx - 4, ky + 20]);
      shape(pen, own(look), () => outline(pen, [[kx, ky - 26], [kx + 20, ky]], [[kx - 6, ky + 30], [kx - 20, ky - 2]], [[kx, ky - 26]]), 3.6);
      line(pen, INK, 2.2, [kx, ky - 26], [kx - 6, ky + 30]);
      line(pen, INK, 2.2, [kx - 20, ky - 2], [kx + 20, ky]);
      line(pen, "#d63a3f", 3.6, [kx - 6, ky + 30], [kx + 6, ky + 44], [kx - 8, ky + 58], [kx + 4, ky + 74]);
    },
  },
  campfire: {
    place: "grass", beat: 0.25, lasts: [35, 70],
    draw: (pen, look, beat) => {
      sit(pen, look, { x: -40, hands: [undefined, [-4, -34]] });
      for (const [a, b] of [[32, 74], [74, 32]]) {
        line(pen, INK, 12, [a, 0], [b, -8]);
        line(pen, WOOD, 7, [a, 0], [b, -8]);
      }
      const tall = beat ? 44 : 36;
      shape(pen, "#ee7a2c", () => outline(pen, [[34, -8], [38, -26], [46, -18], [52, -tall - 8], [62, -20], [68, -28], [72, -8]], [[72, -8], [53, -2], [34, -8]]), 3.4);
      shape(pen, "#f7d13d", () => outline(pen, [[44, -8], [52, -tall * 0.6], [62, -8]], [[62, -8], [53, -4], [44, -8]]), 0);
      line(pen, INK, 3.4, [-6, -33], [44, -48]);
      shape(pen, beat ? "#fbf3dc" : "#e6c08a", () => pen.roundRect(40, -55, 13, 11, 4), 2.8);
    },
  },
  garden: {
    place: "grass", beat: 0.9, lasts: [25, 50],
    draw: (pen, look, beat) => {
      person(pen, look, { x: -34, hands: [undefined, [4, -48]] });
      shape(pen, "#5aa29a", () => pen.roundRect(2, -58, 24, 20, 4), 3.4);
      line(pen, INK, 7, [26, -50], [42, -60]);
      for (const x of [0, 5, 10]) line(pen, "#7cc0e4", 2.8, [44 + x * 0.7, -56 + x], [48 + x, (beat ? -40 : -34) + x]);
      const tall = beat ? 34 : 30;
      line(pen, "#3f8a3e", 4.4, [62, 0], [60, -tall]);
      for (const s of [-1, 1]) dot(pen, "#5aa24a", 62 + s * 8, -12, 8, 3.4, s * -0.5);
      for (let i = 0; i < 6; i++) shape(pen, "#e9668f", () => pen.arc(60 + Math.cos(i * 1.047) * 9, -tall - 5 + Math.sin(i * 1.047) * 9, 6, 0, Math.PI * 2), 2.6);
      ball(pen, "#f3cf4a", 60, -tall - 5, 6);
    },
  },

  sunbathe: {
    place: "roof", beat: 1.6, lasts: [30, 70],
    draw: (pen, look, beat) => {
      line(pen, INK, 6, [52, 0], [44, -132]);
      shape(pen, own(look), () => outline(pen, [[-22, -104], [2, -138], [44, -146], [84, -128], [98, -92]], [[98, -92], [68, -98], [40, -104], [8, -106], [-22, -104]]), 4);
      line(pen, "#fbfaf5", 5, [18, -112], [28, -134], [40, -142]);
      line(pen, "#fbfaf5", 5, [66, -104], [62, -128], [48, -142]);
      pipe(pen, WOOD, [-48, 0], [-34, -16], [30, -16], [44, 0]);
      person(pen, look, { x: -10, hip: -20, mood: beat ? "happy" : "blink", tilt: -0.1, feet: [[16, -20], [34, -20]] });
    },
  },
  telescope: {
    place: "roof", beat: 1.5, lasts: [25, 60],
    draw: (pen, look, beat) => {
      person(pen, look, { x: -34, mood: beat ? "happy" : "calm", hands: [undefined, [2, -62]] });
      for (const x of [14, 28, 44]) line(pen, INK, 4.4, [28, -58], [x, 0]);
      line(pen, INK, 19, [4, -58], [58, -98]);
      line(pen, own(look), 13, [4, -58], [58, -98]);
      line(pen, INK, 22, [56, -96], [62, -101]);
      for (const [x, y, r] of [[92, -148, 7], [70, -172, 5], [104, -114, 4]]) shape(pen, "#f7d13d", () => star(pen, x, y, beat ? r + 2 : r), 2.2);
    },
  },

  guitar: {
    place: "anywhere", beat: 0.35, lasts: [25, 60],
    draw: (pen, look, beat) => {
      const y = frameOf(look).hip - 16;
      person(pen, look, { mood: beat ? "happy" : "calm", tilt: beat ? 0.04 : -0.04 });
      drawGuitar(pen, "#dba04f", 0, y);
      dot(pen, INK, beat ? 6 : 2, y + (beat ? 3 : -4), 4.4);
      note(pen, 58, -84 - beat * 8, "#3c78c3");
      note(pen, -66, -104 + beat * 8, "#d63a3f");
      shape(pen, "#4b4a53", () => outline(pen, [[40, 4], [48, -8]], [[92, -8], [98, 4]]), 3.4);
      for (const [x, py] of [[58, -4], [68, -1], [78, -4]]) dot(pen, "#f3cf4a", x, py, 3.4, 2.2);
    },
  },
  juggle: {
    place: "anywhere", beat: 0.28, lasts: [15, 40],
    draw: (pen, look, beat) => {
      const s = shoulderOf(look);
      person(pen, look, { hands: [[-40, s + (beat ? 18 : 28)], [40, s + (beat ? 28 : 18)]] });
      const spots: Spot[] = beat ? [[-42, s + 6], [-36, -128], [30, -158], [50, -110]] : [[42, s + 6], [36, -128], [-30, -158], [-50, -110]];
      spots.forEach(([x, y], i) => ball(pen, ["#d63a3f", "#f3cf4a", "#3c78c3", "#5aa24a"][i], x, y, 7.4));
    },
  },
  hula: {
    place: "anywhere", beat: 0.3, lasts: [12, 30],
    draw: (pen, look, beat) => {
      const y = frameOf(look).hip - 10;
      const lean = beat ? 0.14 : -0.14;
      const hoop = (from: number, to: number) => {
        shape(pen, null, () => pen.ellipse(beat ? 8 : -8, y, 54, 13, lean, from, to), 8);
        shape(pen, null, () => pen.ellipse(beat ? 8 : -8, y, 54, 13, lean, from, to), 4, own(look));
      };
      hoop(Math.PI, Math.PI * 2);
      person(pen, look, { mood: "happy", tilt: -lean * 0.5, hands: [[-34, -98], [34, -98]] });
      hoop(0, Math.PI);
    },
  },
  dance: {
    place: "anywhere", beat: 0.36, lasts: [15, 40],
    draw: (pen, look, beat) => {
      const s = beat ? 1 : -1;
      shape(pen, "#4b4a53", () => pen.roundRect(52, -30, 52, 30, 5), 3.6);
      for (const x of [65, 91]) ball(pen, METAL, x, -14, beat ? 8 : 6.6);
      line(pen, INK, 3.4, [62, -30], [66, -38], [90, -38], [94, -30]);
      note(pen, 82, -58 - beat * 10, "#7d55ab");
      person(pen, look, { x: -16, mood: "happy", tilt: s * 0.11, hands: [[-54, beat ? -118 : -50], [22, beat ? -50 : -118]], feet: [[-26 - (beat ? 0 : 8), beat ? -6 : -14], [-4 + (beat ? 8 : 0), beat ? -14 : -6]] });
    },
  },
  read: {
    place: "anywhere", beat: 2.4, lasts: [30, 70],
    draw: (pen, look, beat) => {
      sit(pen, look, { mood: beat ? "happy" : "calm", hands: [[-17, -30], [17, -30]] });
      for (const s of [-1, 1]) shape(pen, own(look), () => outline(pen, [[0, -20], [s * 22, -25]], [[s * 22, -45], [0, -40]]), 3.6);
      for (const s of [-1, 1]) line(pen, "#fbfaf5", 2.6, [s * 5, -33], [s * 17, -36]);
    },
  },
  donuts: {
    place: "anywhere", beat: 0.9, lasts: [20, 45],
    draw: (pen, look, beat) => {
      const y = beat ? frameOf(look).faceY - frameOf(look).hip - 9 + 24 : -40;
      sit(pen, look, { x: -16, mood: beat ? "happy" : "calm", hands: [undefined, [12, y]] });
      shape(pen, "#e9a0bd", () => ring(pen, 17, y - 4, 9), 3);
      shape(pen, "#f2a7c3", () => outline(pen, [[32, 0], [32, -14]], [[78, -14], [78, 0]]), 3.6);
      shape(pen, "#f2a7c3", () => outline(pen, [[32, -14], [38, -44]], [[84, -44], [78, -14]]), 3.6);
      for (const [x, color] of [[43, "#8a5a34"], [56, "#f3cf4a"], [68, "#fbfaf5"]] as const) shape(pen, color, () => ring(pen, x, -15, 7), 2.6);
    },
  },
  bubbles: {
    place: "anywhere", beat: 0.8, lasts: [15, 40],
    draw: (pen, look, beat) => {
      const y = frameOf(look).faceY + 24;
      person(pen, look, { x: -36, hands: [undefined, [2, y + 10]] });
      line(pen, INK, 3, [2, y + 10], [6, y - 4]);
      shape(pen, null, () => pen.arc(7, y - 9, 6, 0, Math.PI * 2), 3);
      const up = beat ? -9 : 0;
      for (const [x, by, r] of [[28, -84, 9], [50, -112, 14], [78, -92, 7], [72, -146, 11], [98, -126, 8], [40, -156, 6]]) {
        shape(pen, "rgb(196 232 246 / 0.55)", () => pen.arc(x, by + up, r, 0, Math.PI * 2), 2.4, "#3c78a8");
        dot(pen, "#ffffff", x - r * 0.3, by + up - r * 0.35, r * 0.22);
      }
    },
  },
  pigeons: {
    place: "anywhere", beat: 0.6, lasts: [25, 60],
    draw: (pen, look, beat) => {
      person(pen, look, { x: -24, hands: [undefined, [14, beat ? -56 : -46]] });
      for (const [x, y] of [[26, -34], [34, -24], [40, -40]]) dot(pen, "#dba75c", x + (beat ? 4 : 0), y + (beat ? 12 : 0), 2.4);
      pigeon(pen, 34, 4, beat === 1, 1);
      pigeon(pen, 72, -2, beat === 0, -1);
      pigeon(pen, 98, 6, beat === 1, -1);
      pigeon(pen, -72, 4, beat === 0, 1);
    },
  },
  paint: {
    place: "anywhere", beat: 0.8, lasts: [30, 70],
    draw: (pen, look, beat) => {
      line(pen, INK, 5, [34, 0], [54, -100]);
      line(pen, INK, 5, [84, 0], [62, -100]);
      shape(pen, "#fbfaf5", () => pen.rect(28, -92, 60, 52), 4);
      // A picture of the mountain.
      shape(pen, "#8fb0cf", () => outline(pen, [[34, -48], [58, -80]], [[82, -48]]), 2.8);
      shape(pen, "#fbfaf5", () => outline(pen, [[50, -69], [58, -80]], [[66, -69], [58, -66]]), 2.2);
      ball(pen, "#f3cf4a", 77, -80, 4.4);
      person(pen, look, { x: -32, hands: [undefined, beat ? [20, -76] : [18, -58]] });
      const y = beat ? -78 : -58;
      line(pen, INK, 4, [16, y], [34, y - 6]);
      dot(pen, "#d63a3f", 35, y - 6, 4);
    },
  },
  headstand: {
    place: "anywhere", beat: 0.5, lasts: [8, 20],
    draw: (pen, look, beat) => {
      const { faceY } = frameOf(look);
      pen.save();
      pen.translate(0, faceY - 52 * FACE_SCALE + 2);
      pen.rotate(Math.PI + (beat ? 0.05 : -0.05));
      const s = shoulderOf(look);
      person(pen, look, { mood: "happy", hands: [[-44, s - 50], [44, s - 50]], feet: [[-12, beat ? -10 : -3], [12, beat ? -3 : -10]] });
      pen.restore();
    },
  },
  kickups: {
    place: "anywhere", beat: 0.4, lasts: [12, 30],
    draw: (pen, look, beat) => {
      person(pen, look, { x: -14, tilt: beat ? -0.07 : 0, feet: beat ? [[-22, -6], [16, -24]] : [[-22, -6], [-6, -6]] });
      const y = beat ? -40 : -98;
      ball(pen, "#fbfaf5", 34, y, 11);
      shape(pen, INK, () => star(pen, 34, y, 5), 0);
    },
  },
  love: {
    place: "anywhere", beat: 0.5, lasts: [3, 4],
    draw: (pen, look, beat) => {
      person(pen, look, { mood: "happy", tilt: beat ? 0.05 : -0.05, hands: [undefined, [40, beat ? -112 : -100]] });
      shape(pen, "#e84a5f", () => heart(pen, 0, -184 - beat * 7, 11), 3);
    },
  },
} satisfies Record<string, Act>;

/** A donut, seen from the front. */
function ring(pen: Pen, x: number, y: number, r: number) {
  pen.arc(x, y, r, 0, Math.PI * 2);
  pen.closePath();
  pen.moveTo(x + r * 0.32, y);
  pen.arc(x, y, r * 0.32, 0, Math.PI * 2, true);
}

export type ActName = keyof typeof LIST;
export const ACTS: Record<ActName, Act> = LIST;
export const ACT_NAMES = Object.keys(LIST) as ActName[];
export const actsAt = (...places: Act["place"][]) => ACT_NAMES.filter((name) => name !== "love" && places.includes(ACTS[name].place));

/** Draws one of an act's two pictures. */
export function drawAct(pen: Pen, name: ActName, look: Look, beat: Beat) {
  pen.save();
  pen.lineCap = "round";
  pen.lineJoin = "round";
  ACTS[name].draw(pen, look, beat);
  pen.restore();
}
