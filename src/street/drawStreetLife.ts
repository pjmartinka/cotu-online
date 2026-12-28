// The little traffic: cars, bikes and people on foot. All of them are only a few
// pixels tall, so they're simple shapes with thick lines. Cars and bikes are
// solids, 100 units long, drawn from any side.
import { INK, type Pen, type Spot, darker, dot, line, mix, shape } from "../people/draw/pen";
import { GLASS, type Point, Solids } from "../traffic/drawVehicle";

type Body = "sedan" | "wagon" | "hatch" | "van" | "pickup" | "truck" | "rig";
/** Sizes are in meters. People, and bikes with them, are twice as big as life, or they'd be specks. */
type CarLook = { long: number; wide: number; body: Body; color: string; extra?: "box" | "boat" | "bikes" | "taxi" };
type BikeLook = { long: number; wide: number; color: string; pants: string; skin: string; helmet: string };
type WalkLook = { long: number; wide: number; top: string; pants: string; skin: string; hair: string; extra?: "hat" | "bag" | "umbrella" | "dress" };

const car = (body: Body, color: string, extra?: CarLook["extra"]): CarLook => ({ body, color, extra, wide: body === "rig" ? 2.6 : body === "truck" ? 2.2 : 1.9, long: { sedan: 4.7, wagon: 4.7, hatch: 3.9, van: 5, pickup: 5.4, truck: 7, rig: 15 }[body] });
const bike = (color: string, pants: string, skin: string, helmet: string): BikeLook => ({ color, pants, skin, helmet, long: 3.8, wide: 1.4 });
const walk = (top: string, pants: string, skin: string, hair: string, extra?: WalkLook["extra"]): WalkLook => ({ top, pants, skin, hair, extra, long: 1.2, wide: 1.4 });

const [PALE, TAN, BROWN, DEEP] = ["#f6cdb0", "#e3a97c", "#a86e48", "#6b4430"];
export const LOOKS = {
  car: [
    car("wagon", "#4f7d5c", "box"), car("wagon", "#5a86b8"), car("wagon", "#fbfaf5", "boat"), car("wagon", "#a8483f", "bikes"),
    car("sedan", "#b9bcc2"), car("sedan", "#3c4a66"), car("sedan", "#fbfaf5", "taxi"), car("sedan", "#d9a441"),
    car("hatch", "#6fb3b8"), car("hatch", "#d63a3f"), car("hatch", "#8d8d95"), car("hatch", "#f3cf4a"),
    car("van", "#e2752c"), car("van", "#8fb3a0"), car("pickup", "#7c5a46"), car("pickup", "#9aa7b5"), car("truck", "#fbfaf5"), car("truck", "#c9a27a"),
  ],
  bike: [bike("#d63a3f", "#3a4660", PALE, "#f6b92f"), bike("#3c78c3", "#55504c", BROWN, "#fbfaf5"), bike("#5aa27a", "#3a4660", TAN, "#d63a3f"), bike("#f3cf4a", "#2f3442", DEEP, "#5a86b8"), bike("#8a5a8c", "#6b6f78", PALE, "#3a4048")],
  walk: [
    walk("#d63a3f", "#3a4660", PALE, "#8a4b2a"), walk("#f3cf4a", "#55504c", BROWN, "#2b2a35"), walk("#5aa27a", "#2f3442", TAN, "#3a2417", "bag"), walk("#3c78c3", "#8b7355", DEEP, "#2b2a35", "hat"),
    walk("#8a5a8c", "#8a5a8c", PALE, "#d9a441", "dress"), walk("#e6dfd0", "#3a4660", TAN, "#c9c8c6"), walk("#3a4048", "#3a4048", PALE, "#d63a7a", "hat"), walk("#e2752c", "#6b6f78", DEEP, "#3a2417", "bag"),
    walk("#7fb2d9", "#3a4660", BROWN, "#2b2a35", "umbrella"), walk("#c9574f", "#c9574f", TAN, "#3a2417", "dress"),
  ],
} satisfies { car: CarLook[]; bike: BikeLook[]; walk: WalkLook[] };

/** Only on freeways. Their looks are numbered on from the cars'. */
export const RIGS = [car("rig", "#fbfaf5"), car("rig", "#e2752c"), car("rig", "#5aa27a")];
export const carLook = (look: number) => LOOKS.car[look] ?? RIGS[look - LOOKS.car.length];

export const SIDES = 32;
export const STEPS = 4;
const EDGE = 5;
const CAR_EDGE = 3.4;
const WINDOWS = mix(GLASS, "#fbfaf5", 0.25);

export function drawCar(pen: Pen, { body, color, extra, long, wide }: CarLook, turn: number) {
  pen.lineCap = pen.lineJoin = "round";
  const s = new Solids(pen, turn);
  const meter = 100 / long;
  const half = (wide / 2) * meter;
  // Long ones are drawn smaller to fit, so their lines have to be thinner.
  const edge = body === "rig" ? CAR_EDGE / 2 : CAR_EDGE;
  const up = (meters: number) => meters * meter;
  const [floor, waist, roof] = [up(0.3), up(body === "truck" || body === "rig" ? 1.1 : 0.95), up({ sedan: 1.55, wagon: 1.65, hatch: 1.65, van: 2.1, pickup: 1.8, truck: 2, rig: 2.6 }[body])];
  s.flat("rgb(43 42 53 / 0.25)", [[52, -half - 4, 0], [52, half + 4, 0], [-52, half + 4, 0], [-52, -half - 4, 0]], 0);
  for (const along of body === "rig" ? [-42, -34, 24, 43] : [-30, 31]) for (const side of [-half, half]) if (s.faces(0, side)) s.line(INK, up(0.62), [along - 0.5, side, up(0.3)], [along + 0.5, side, up(0.3)]);
  const block = (back: number, front: number, inset: number, low: number, high: number, paint: string, top = mix(paint, "#fbfaf5", 0.25)) => {
    const h = half - inset;
    const sides: [number, number][] = [[front, -h], [front, h], [back, h], [back, -h]];
    sides.forEach(([a, r], i) => {
      const [b, q] = sides[(i + 1) % 4];
      if (s.faces(q - r, a - b)) s.flat(i === 0 || i === 2 ? darker(paint, 0.14) : paint, [[a, r, high], [b, q, high], [b, q, low], [a, r, low]], edge);
    });
    s.flat(top, sides.map(([a, r]): Point => [a, r, high]), edge);
  };
  // The part with windows, from its back to its front.
  const [back, front] = ({ sedan: [-30, 18], wagon: [-46, 18], hatch: [-46, 20], van: [-49, 36], pickup: [-8, 24], truck: [24, 48], rig: [33, 47] } as const)[body];
  const cabin = () => {
    block(back, front, 2, waist, roof, WINDOWS, color);
    if (body === "van") s.side(back + 2, front - 24, half - 2, waist, roof - 3, color, 3);
  };
  const lights = () => {
    for (const side of [-half + edge * 2, half - edge * 2]) {
      if (s.faces(1, 0)) s.line("#fff3c0", edge * 2, [50, side, waist - edge * 2], [50, side, waist - edge * 2 - 0.5]);
      if (s.faces(-1, 0)) s.line("#e2483d", edge * 2, [-50, side, waist - edge * 2], [-50, side, waist - edge * 2 - 0.5]);
    }
  };
  if (body === "truck" || body === "rig") {
    const box = () => (body === "rig" ? block(-50, 28, 0, up(1), up(3.9), color) : block(-50, 20, 0, floor + 3, up(3), color));
    const cab = () => {
      block(body === "rig" ? 31 : 22, 50, body === "rig" ? 1 : 2, floor, waist, body === "rig" ? "#a8483f" : "#5a86b8");
      cabin();
    };
    for (const part of s.faces(1, 0) ? [box, cab] : [cab, box]) part();
    lights();
    return;
  }
  block(-50, 50, 0, floor, waist, color);
  lights();
  if (body === "pickup") s.flat(darker(color, 0.45), [[-46, -half + 4, waist], [-46, half - 4, waist], [-12, half - 4, waist], [-12, -half + 4, waist]], 2);
  cabin();
  if (extra === "box") block(-34, 6, 8, roof, roof + up(0.35), "#3a4048");
  if (extra === "taxi") block(-10, 2, 9, roof, roof + up(0.3), "#f3cf4a");
  if (extra === "boat") {
    s.line(INK, 17, [-52, 0, roof + 7], [44, 0, roof + 7]);
    s.line("#e2752c", 9, [-52, 0, roof + 7], [44, 0, roof + 7]);
  }
  if (extra === "bikes") for (const along of [-34, -12]) s.line(INK, 4, [along - 7, 0, roof + 6], [along, 0, roof + 20], [along + 7, 0, roof + 6], [along - 7, 0, roof + 6]);
}

export function drawBike(pen: Pen, { color, pants, skin, helmet }: BikeLook, turn: number, step: number) {
  pen.lineCap = pen.lineJoin = "round";
  const s = new Solids(pen, turn);
  s.flat("rgb(43 42 53 / 0.22)", [[48, -9, 0], [48, 9, 0], [-48, 9, 0], [-48, -9, 0]], 0);
  for (const along of [-31, 31]) s.line(INK, 6, ...Array.from({ length: 9 }, (_, i): Point => [along + Math.cos((i / 4) * Math.PI) * 17, 0, 18 + Math.sin((i / 4) * Math.PI) * 17]));
  s.line(INK, 6, [-31, 0, 18], [-12, 0, 44], [20, 0, 44], [31, 0, 18]);
  const near = s.faces(0, 1) ? 1 : -1;
  const leg = (side: number) => {
    const pedal = -(step / STEPS) * Math.PI * 2 + (side > 0 ? 0 : Math.PI);
    s.line(pants, 11, [-12, side * 5, 56], [10 + Math.cos(pedal) * 4, side * 7, 40 + Math.sin(pedal) * 7], [Math.cos(pedal) * 9, side * 6, 18 + Math.sin(pedal) * 9]);
  };
  leg(-near);
  leg(near);
  s.line(INK, 32, [-12, 0, 64], [-1, 0, 86]);
  s.line(color, 23, [-12, 0, 64], [-1, 0, 86]);
  s.line(color, 9, [0, near * 9, 86], [22, near * 10, 62]);
  s.line(INK, 35, [5, 0, 114], [5.1, 0, 114]);
  s.line(skin, 26, [5, 0, 114], [5.1, 0, 114]);
  // A helmet, since this is Portland.
  s.line(helmet, 21, [-2, 0, 124], [10, 0, 124]);
}

/** Someone 100 units tall, waddling: they lean over whichever foot is down. */
export function drawWalk(pen: Pen, { top, pants, skin, hair, extra }: WalkLook, step: number) {
  pen.lineCap = pen.lineJoin = "round";
  dot(pen, "rgb(43 42 53 / 0.22)", 0, 0, 24, 9);
  const swing = [1, 0, -1, 0][step] * 10;
  const lift = [0, 5, 0, 5][step];
  for (const [side, reach] of [[-1, -swing], [1, swing]] as const) {
    const foot: Spot = [side * 7 + reach, reach > 0 ? -lift - 2 : -2];
    line(pen, INK, 17, [side * 7, -32], foot);
    line(pen, pants, 10, [side * 7, -32], foot);
  }
  pen.rotate([-0.09, 0, 0.09, 0][step]);
  const skirt = extra === "dress" ? 8 : 0;
  shape(pen, top, () => {
    pen.moveTo(-12, -66);
    pen.quadraticCurveTo(0, -74, 12, -66);
    pen.lineTo(17 + skirt, -26 + skirt);
    pen.lineTo(-17 - skirt, -26 + skirt);
    pen.closePath();
  }, EDGE);
  if (extra === "bag") shape(pen, "#c98a5a", () => pen.roundRect(9, -46, 17, 18, 4), 4);
  shape(pen, skin, () => pen.arc(0, -82, 17, 0, Math.PI * 2), EDGE);
  shape(pen, hair, () => pen.arc(0, -84, 17, Math.PI * 0.95, Math.PI * 2.05), 0);
  if (extra === "hat") {
    line(pen, INK, 13, [-15, -92], [15, -92]);
    shape(pen, top, () => pen.arc(0, -92, 14, Math.PI, 0), 4);
  }
  if (extra === "umbrella") {
    line(pen, INK, 4, [14, -46], [14, -112]);
    shape(pen, "#d63a3f", () => {
      pen.arc(14, -108, 34, Math.PI, 0);
      pen.closePath();
    }, EDGE);
  }
}

export type SignLook = "stop" | "green" | "yellow" | "red";
const LAMPS = { red: "#e2483d", yellow: "#f6b92f", green: "#4fb36a" };
/** 100 units tall, with its foot at (0, 0). */
export function drawSign(pen: Pen, look: SignLook) {
  pen.lineCap = pen.lineJoin = "round";
  line(pen, INK, 8, [0, 0], [0, -60]);
  if (look === "stop") {
    const eightSides = (size: number) => () => {
      for (let i = 0; i < 8; i++) pen.lineTo(Math.cos(((i + 0.5) / 4) * Math.PI) * size, -74 + Math.sin(((i + 0.5) / 4) * Math.PI) * size);
      pen.closePath();
    };
    shape(pen, "#fbfaf5", eightSides(26), EDGE);
    return shape(pen, "#d63a3f", eightSides(20), 0);
  }
  shape(pen, "#3a4048", () => pen.roundRect(-14, -98, 28, 62, 7), EDGE);
  (["red", "yellow", "green"] as const).forEach((lamp, i) => dot(pen, lamp === look ? LAMPS[lamp] : "#23252c", 0, -86 + i * 19, 8));
}

