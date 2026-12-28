// What moves at Oaks Park: the swing, the Ferris wheel and the coaster's cars.
// They're flat pictures laid into the models in src/map/sketch/models/oaksPark.ts,
// since redrawing the models themselves all the time would be too much for phones.
import type { Cell } from "../map/PictureSheet";
import type { Corners } from "../map/Quads";
import type { View } from "../map/View";
import type { Vec } from "../map/sketch/models/Shapes";
import { swing, track, wheel } from "../map/sketch/models/oaksPark";
import { type Pen, darker, dot, line, shape } from "../people/draw/pen";

export type RidePicture = "arm" | "band" | "seats" | "rim" | "cabin" | "carTop" | "carSide";
/** Pictures reach from -46 to 46 both ways, and a little is left empty around them. */
const square = (detail: number, count = 2): Cell => ({ left: -50, top: -50, width: 100, height: 100, detail, count });
export const RIDE_CELLS: Record<RidePicture, Cell> = {
  arm: square(1),
  band: square(0.8, 2),
  seats: square(1.8, 2),
  rim: square(3),
  cabin: square(0.8, 5),
  carTop: square(0.8, 2),
  carSide: square(0.8, 2),
};
const EDGE = 50 / 46;

export type RidePiece = { kind: RidePicture; name: string; draw: (pen: Pen) => void; corners: Corners; depth: number | ((screenY: number) => number) };

const add = (a: Vec, b: Vec, times = 1): Vec => [a[0] + b[0] * times, a[1] + b[1] * times, a[2] + b[2] * times];

/** A picture lying flat in the world: its middle, and how far it reaches to its right and up. */
function lay(view: View, middle: Vec, right: Vec, up: Vec): Corners {
  return ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([r, u]) => {
    const { x, y } = view.place(...add(add(middle, right, r * EDGE), up, u * EDGE));
    return [x, y];
  }) as Corners;
}

const times = (a: Vec, by: number): Vec => [a[0] * by, a[1] * by, a[2] * by];

// The swing works itself up, goes high over the top of its legs, and settles down again. In seconds.
const [REST, BUILD, HIGH, SETTLE] = [7, 22, 16, 14];
const FULL = 2.25; // How far it swings, about 130 degrees, as the real one does these days.
const SWING = 6.4;
const GONDOLA = 6.2;
const THICK = 1.6;
const COLORS = ["#ffd23f", "#e8524f", "#fbfaf5", "#45bdb6"];
const ease = (t: number) => {
  const part = Math.min(1, Math.max(0, t));
  return part * part * (3 - 2 * part);
};

function addSwing(view: View, now: number, pieces: RidePiece[]) {
  const time = now % (REST + BUILD + HIGH + SETTLE);
  const strong = ease((time - REST) / BUILD) * (1 - ease((time - REST - BUILD - HIGH) / SETTLE));
  const angle = Math.sin((time / SWING) * Math.PI * 2) * FULL * strong;
  const { at, along, axle, arm } = swing;
  const down = add(times(along, Math.sin(angle)), [0, 0, 1], -Math.cos(angle));
  const across = add(times(along, Math.cos(angle)), [0, 0, 1], Math.sin(angle));
  const end = add(at, down, arm);
  const [hub, tip] = [view.place(...at), view.place(...end)];
  const slope = Math.abs(tip.y - hub.y) > 2 ? (tip.depth - hub.depth) / (tip.y - hub.y) : 0;
  const depth = (y: number) => hub.depth + slope * (y - hub.y);
  // The arm, with a weight at its short end.
  pieces.push({ kind: "arm", name: "arm", draw: drawArm, corners: lay(view, add(at, down, arm / 2 - 3), times(across, 2.6), times(down, -(arm / 2 + 3))), depth });
  const spin = now * 1.5 * (strong > 0 ? 1 : 0);
  const [right, up] = [
    add(times(across, Math.cos(spin) * GONDOLA), axle, Math.sin(spin) * GONDOLA),
    add(times(across, -Math.sin(spin) * GONDOLA), axle, Math.cos(spin) * GONDOLA),
  ];
  const disc = (out: number, name: string, draw: (pen: Pen) => void) => {
    const middle = add(end, down, out);
    return { kind: "seats" as const, name, draw, corners: lay(view, middle, right, up), depth: view.depthAt(...middle, 5), near: view.place(...middle).depth };
  };
  // Two layers with a band between them, so it isn't as thin as paper from the side.
  // The band goes where the disc looks widest. Whichever layer is farther away goes first.
  const onScreen = (way: Vec) => {
    const [a, b] = [tip, view.place(...add(end, way))];
    return [b.x - a.x, b.y - a.y];
  };
  const [a, b] = [onScreen(across), onScreen(axle)];
  const widest = Math.atan2(2 * (a[0] * b[0] + a[1] * b[1]), a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2) / 2;
  const wide = add(times(across, Math.cos(widest) * GONDOLA * 0.87), axle, Math.sin(widest) * GONDOLA * 0.87);
  const middle = add(end, down, THICK / 2);
  const band = { kind: "band" as const, name: "band", draw: drawBand, corners: lay(view, middle, wide, times(down, THICK / 2)), depth: view.depthAt(...middle, 5) };
  const [back, front] = [disc(THICK, "under", drawUnder), disc(0, "seats", drawSeats)].sort((p, q) => q.near - p.near);
  pieces.push(back, band, front);
}

const TURN = 38; // Seconds for the wheel to go around once.
const CABINS = 10;
const CABIN_COLORS = ["#e8524f", "#ffd23f", "#45bdb6", "#d8479c", "#4b7fd6"];

function addWheel(view: View, now: number, pieces: RidePiece[]) {
  const { at, along, radius } = wheel;
  const angle = (now / TURN) * Math.PI * 2;
  const out = (turn: number, far: number): Vec => add(times(along, Math.cos(turn) * far), [0, 0, 1], Math.sin(turn) * far);
  const { depth } = view.place(...at);
  pieces.push({ kind: "rim", name: "rim", draw: drawRim, corners: lay(view, at, out(angle, radius), out(angle + Math.PI / 2, radius)), depth });
  for (let i = 0; i < CABINS; i++) {
    const hook = add(at, out(angle + (i / CABINS) * Math.PI * 2, radius));
    const color = CABIN_COLORS[i % CABIN_COLORS.length];
    // They hang straight down, whatever the wheel does.
    const middle: Vec = [hook[0], hook[1], hook[2] - 1.5];
    pieces.push({ kind: "cabin", name: color, draw: (pen) => drawCabin(pen, color), corners: lay(view, middle, times(along, 1.9), [0, 0, 1.9]), depth: view.depthAt(...middle, 4) });
  }
}

// The coaster's cars. How fast they go at each joint follows from how high it is.
const TOP = Math.max(...track.map(({ at }) => at[2]));
const CARS = ["#ffd23f", "#45bdb6"];
const reached = [0];
track.forEach(({ at, ahead }, i) => {
  const next = track[(i + 1) % track.length].at;
  const long = Math.hypot(next[0] - at[0], next[1] - at[1], next[2] - at[2]);
  const climbing = ahead[2] > 0.5 && i < track.length / 3;
  // Slow out of the station, slower up the tower, and slow again coming home.
  const start = i < track.length * 0.13;
  const home = i > track.length * 0.93;
  const pace = climbing || start ? 4.5 : home ? 6 : Math.max(5, Math.sqrt(2 * 7 * Math.max(0, TOP - at[2])));
  reached.push(reached[i] + long / pace);
});
const LAP = reached[track.length];

function addCars(view: View, now: number, pieces: RidePiece[]) {
  CARS.forEach((color, car) => {
    const time = (now + (car * LAP) / CARS.length) % LAP;
    let [low, high] = [0, track.length];
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (reached[middle] <= time) low = middle;
      else high = middle;
    }
    const [a, b] = [track[low], track[(low + 1) % track.length]];
    const share = (time - reached[low]) / (reached[low + 1] - reached[low]);
    const [at, ahead, right, up] = (["at", "ahead", "right", "up"] as const).map((key) => a[key].map((v, i) => v + (b[key][i] - v) * share) as Vec);
    const face = (kind: "carTop" | "carSide", middle: Vec, high: Vec) => ({
      kind, name: `${kind} ${color}`, draw: (pen: Pen) => drawCar(pen, color, kind === "carTop"),
      corners: lay(view, middle, times(ahead, 2.7), high), depth: view.depthAt(...middle, 2), near: view.place(...middle).depth,
    });
    const faces = [
      face("carTop", add(at, up, 2.4), times(right, 1.6)),
      face("carSide", add(add(at, up, 1.3), right, 1.6), times(up, 1.3)),
      face("carSide", add(add(at, up, 1.3), right, -1.6), times(up, 1.3)),
    ];
    pieces.push(...faces.sort((p, q) => q.near - p.near));
  });
}

/** Everything that moves, in the order it should be drawn. */
export function placeRides(view: View, now: number): RidePiece[] {
  const { x, y } = view.place(...wheel.at);
  const reach = 190 / view.size;
  if (x < -reach || y < -reach || x > view.width + reach || y > view.height + reach) return [];
  const pieces: RidePiece[] = [];
  addSwing(view, now, pieces);
  addWheel(view, now, pieces);
  addCars(view, now, pieces);
  return pieces;
}

function drawArm(pen: Pen) {
  shape(pen, "#34489a", () => pen.rect(-20, -40, 40, 84), 5);
  shape(pen, "#ffd23f", () => pen.rect(-44, -44, 88, 15), 4);
}

/** Seats all the way around, with everyone's legs hanging out. */
function drawSeats(pen: Pen) {
  shape(pen, "#34489a", () => pen.arc(0, 0, 34, 0, Math.PI * 2), 3);
  for (let i = 0; i < 16; i++) {
    const turn = (i / 16) * Math.PI * 2;
    pen.save();
    pen.rotate(turn);
    shape(pen, COLORS[i % COLORS.length], () => pen.rect(27, -6, 17, 12), 2);
    dot(pen, i % 3 ? "#7a482b" : "#33303d", 32, 0, 3.6);
    pen.restore();
  }
  shape(pen, "#ffd23f", () => pen.arc(0, 0, 13, 0, Math.PI * 2), 3);
}

function drawBand(pen: Pen) {
  shape(pen, "#263573", () => pen.rect(-45, -45, 90, 90), 6);
  COLORS.forEach((color, i) => shape(pen, color, () => pen.rect(-38 + i * 20, -45, 15, 60), 2));
}

function drawUnder(pen: Pen) {
  shape(pen, "#263573", () => pen.arc(0, 0, 40, 0, Math.PI * 2), 3);
  for (let i = 0; i < 8; i++) {
    const turn = (i / 8) * Math.PI * 2;
    line(pen, COLORS[i % 2 ? 0 : 3], 5, [Math.cos(turn) * 14, Math.sin(turn) * 14], [Math.cos(turn) * 35, Math.sin(turn) * 35]);
  }
}

function drawRim(pen: Pen) {
  for (let i = 0; i < CABINS; i++) {
    const turn = (i / CABINS) * Math.PI * 2;
    const next = turn + (Math.PI * 2) / CABINS;
    line(pen, "#2b2a35", 2.6, [0, 0], [Math.cos(turn) * 45, Math.sin(turn) * 45]);
    line(pen, "#fbfaf5", 1.4, [0, 0], [Math.cos(turn) * 45, Math.sin(turn) * 45]);
    line(pen, "#4b7fd6", 1, [Math.cos(turn) * 45, Math.sin(turn) * 45], [Math.cos((turn + next) / 2) * 27, Math.sin((turn + next) / 2) * 27], [Math.cos(next) * 45, Math.sin(next) * 45]);
  }
  for (const [radius, color] of [[44, "#fbfaf5"], [27, "#ffd23f"]] as const) {
    shape(pen, null, () => pen.arc(0, 0, radius, 0, Math.PI * 2), 3.8);
    shape(pen, null, () => pen.arc(0, 0, radius, 0, Math.PI * 2), 2.2, color);
  }
  shape(pen, "#e8524f", () => pen.arc(0, 0, 5, 0, Math.PI * 2), 1.4);
}

function drawCabin(pen: Pen, color: string) {
  line(pen, "#2b2a35", 7, [-30, 8], [0, -40], [30, 8]);
  shape(pen, color, () => {
    pen.moveTo(-40, 4);
    pen.lineTo(40, 4);
    pen.quadraticCurveTo(38, 42, 20, 42);
    pen.lineTo(-20, 42);
    pen.quadraticCurveTo(-38, 42, -40, 4);
    pen.closePath();
  }, 7);
  for (const [x, hair] of [[-15, "#33303d"], [15, "#c2602b"]] as const) {
    dot(pen, "#e8b08a", x, -5, 10);
    dot(pen, hair, x, -10, 10, 6);
  }
}

function drawCar(pen: Pen, color: string, top: boolean) {
  shape(pen, top ? color : darker(color, 0.14), () => pen.roundRect(-43, -43, 86, 86, top ? 14 : 10), 9);
  if (!top) return line(pen, "#fbfaf5", 9, [-32, 12], [32, 12]);
  // Two rows of four.
  for (const x of [-18, 16]) for (const y of [-27, -9, 9, 27]) dot(pen, (x + y) % 4 ? "#7a482b" : "#33303d", x, y, 9, 7);
}
