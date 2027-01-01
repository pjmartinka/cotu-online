import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from "maplibre-gl";
import { type Cell, PictureSheet } from "../map/PictureSheet";
import { type City, Quads } from "../map/Quads";
import { View } from "../map/View";
import type { Flat } from "../map/ground";
import { cableAt } from "../map/sketch/models/tram";
import { turbines } from "../map/sketch/models/twelveWest";
import { roosts } from "../map/sketch/models/roosts";
import { roseFountain } from "../map/sketch/models/peninsulaPark";
import { fountain } from "../map/sketch/models/salmonSprings";
import { type Pen, dot, inside, line, shape } from "../people/draw/pen";
import { FOUNTAIN_CELL, FOUNTAIN_UNITS, fountainNow } from "./fountain";
import { RIDE_CELLS, type RidePicture, placeRides } from "./rides";

type Picture = "car" | "bird" | "name" | "blades" | "fountain" | RidePicture;

const CELLS: Record<Picture, Cell> = {
  car: { left: -70, top: -70, width: 140, height: 130, detail: 1.25, count: 2 },
  bird: { left: -24, top: -16, width: 48, height: 32, detail: 1.5, count: 8 },
  blades: { left: -50, top: -50, width: 100, height: 100, detail: 1.5, count: 2 },
  name: { left: -60, top: -20, width: 120, height: 40, detail: 1.5, count: 2 },
  fountain: FOUNTAIN_CELL,
  ...RIDE_CELLS,
};

const CARS_FROM = 14;
const BIRDS_FROM = 14.2;
const NAMES_FROM = 17;

// The two cars trade places, like the real ones, only quicker. In seconds.
const RIDE = 55;
const WAIT = 12;
const CAR_LONG = 15; // Meters. Real ones are about half that.

const BLADES = 7.5; // Meters from the middle to the tips. A good deal bigger than the real ones were.
const SPIN = 2.6; // Seconds to go around once.

// The flock has two chimneys. Whoever goes down one comes up out of the other
// just then, half an evening later. In seconds, over and over.
const EVENING = 92;
const DIVE = 6;
const BIRDS = 260;
const birds = Array.from({ length: BIRDS }, (_, i) => {
  const random = (n: number) => Math.abs(Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1;
  return { angle: random(1) * Math.PI * 2, wide: random(2), high: random(3), pace: random(4), turn: random(5), flap: random(6) };
});

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => value * value * (3 - 2 * value);

/** The aerial tram's two cars, the swifts, the wind turbines on Twelve West, the two fountains, and the rides at Oaks Park. */
export class SkyLayer implements CustomLayerInterface {
  readonly id = "sky";
  readonly type = "custom" as const;
  readonly renderingMode = "3d" as const;

  private map!: MapLibreMap;
  private quads!: Quads;
  private sheet!: PictureSheet<Picture>;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private readonly city: City) {}

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.quads = new Quads(gl as WebGL2RenderingContext, this.city);
    this.sheet = new PictureSheet(gl as WebGL2RenderingContext, CELLS);
  }

  onRemove() {
    this.quads.remove();
    this.sheet.remove();
  }

  render(_: WebGLRenderingContext | WebGL2RenderingContext, args: CustomRenderMethodInput) {
    const view = new View(this.map, args);
    if (view.zoom < CARS_FROM) return;
    const now = Date.now() / 1000;
    this.addCars(view, now);
    this.addTurbines(view, now);
    const wet = this.calm ? 30 : now;
    this.addFountain(view, fountain, fountainNow(wet));
    this.addFountain(view, roseFountain, fountainNow(wet, "roses"));
    const solid = clamp((view.zoom - CARS_FROM) * 3);
    // For visitors who asked for less movement, the rides are caught in the middle of one.
    for (const { kind, name, draw, corners, depth } of placeRides(view, this.calm ? 21.6 : now)) this.quads.add(view, this.sheet.get(kind, name, draw), corners, { depth, solid });
    if (view.zoom >= BIRDS_FROM) roosts.forEach((roost, i) => this.addBirds(view, now, roost, (now + (i * EVENING) / 2) % EVENING));
    this.quads.draw(this.sheet);
  }

  private addCars(view: View, now: number) {
    const time = now % (2 * (RIDE + WAIT));
    const up = smooth(clamp(time / RIDE)) - smooth(clamp((time - RIDE - WAIT) / RIDE));
    for (const [track, name] of ["Jean", "Walt"].entries()) {
      const at = cableAt(track, track === 0 ? up : 1 - up);
      const { x, y } = view.place(...at);
      if (x < -100 || y < -100 || x > view.width + 100 || y > view.height + 100) continue;
      const scale = Math.max(CAR_LONG / view.size, 13) / 100;
      const sway = Math.sin(now * 1.3 + track * 2) * 0.05;
      const { car, name: tag } = CELLS;
      const [cos, sin] = [Math.cos(sway) * scale, Math.sin(sway) * scale];
      const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]): [number, number] => {
        const [across, down] = [car.left + u * car.width, car.top + 52 + v * car.height];
        return [x + across * cos - down * sin, y + across * sin + down * cos];
      });
      const show = { depth: view.depthAt(...at, 14), solid: clamp((view.zoom - CARS_FROM) * 3) };
      this.quads.add(view, this.sheet.get("car", "car", drawCar), corners, show);
      if (view.zoom < NAMES_FROM) continue;
      const top = y + 118 * scale;
      this.quads.addBox(view, this.sheet.get("name", name, (pen) => drawName(pen, name)), x + tag.left, top, x - tag.left, top + tag.height, { ...show, solid: clamp((view.zoom - NAMES_FROM) * 3) });
    }
  }

  private addFountain(view: View, { at: [x, y], up = 0, radius }: { at: Flat; up?: number; radius: number }, { name, draw }: ReturnType<typeof fountainNow>) {
    const at = view.place(x, y, up);
    const scale = 1 / FOUNTAIN_UNITS / view.size;
    const { left, top, width, height } = FOUNTAIN_CELL;
    if (scale < 0.12 || at.x < -300 || at.y < -300 || at.x > view.width + 300 || at.y > view.height + 300) return;
    const show = { depth: view.depthAt(x, y, up, radius), solid: clamp((scale - 0.12) * 12) };
    this.quads.addBox(view, this.sheet.get("fountain", name, draw), at.x + left * scale, at.y + top * scale, at.x + (left + width) * scale, at.y + (top + height) * scale, show);
  }

  private addTurbines(view: View, now: number) {
    // They all face us.
    const right = [Math.cos(view.bearing), Math.sin(view.bearing)];
    turbines.forEach(([x, y, up], i) => {
      // No two keep quite the same time.
      const angle = (now / SPIN) * (1 + i * 0.07) * Math.PI * 2 + i * 0.7;
      const corners = [0, 1, 2, 3].map((corner): [number, number] => {
        const way = angle + (corner * Math.PI) / 2;
        const [across, high] = [Math.cos(way) * BLADES * Math.SQRT2, Math.sin(way) * BLADES * Math.SQRT2];
        const at = view.place(x + right[0] * across, y + right[1] * across, up + high);
        return [at.x, at.y];
      });
      this.quads.add(view, this.sheet.get("blades", "blades", drawBlades), corners, { depth: view.depthAt(x, y, up), solid: clamp((view.zoom - CARS_FROM) * 3) });
    });
  }

  private addBirds(view: View, now: number, { at: [homeX, homeY], top }: (typeof roosts)[number], time: number) {
    const middle = view.place(homeX, homeY, 60);
    const near = 160 / view.size;
    if (middle.x < -near || middle.y < -near || middle.x > view.width + near || middle.y > view.height + near) return;
    const solid = clamp((view.zoom - BIRDS_FROM) * 2);
    // The whole flock leans one way and then the other.
    const [leanX, leanY] = [Math.sin(now * 0.31) * 26, Math.cos(now * 0.23) * 20];
    const add = (picture: string, x: number, y: number, up: number, heading: number, long: number, draw: (pen: Pen) => void) => {
      const at = view.place(x, y, up);
      const half = Math.max(long / view.size, long * 0.9) / 2;
      const { bird } = CELLS;
      const turn = heading - view.bearing;
      const tip = Math.atan2(Math.sin(turn) * Math.cos(view.pitch), Math.cos(turn));
      const [cos, sin] = [(Math.cos(tip) * half) / 24, (Math.sin(tip) * half) / 24];
      const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]): [number, number] => {
        const [across, down] = [bird.left + u * bird.width, bird.top + v * bird.height];
        return [at.x + across * cos - down * sin, at.y + across * sin + down * cos];
      });
      this.quads.add(view, this.sheet.get("bird", picture, draw), corners, { depth: at.depth, solid });
    };
    for (const { angle, wide, high, pace, turn, flap } of birds) {
      // Out they come, around they go, and one by one down the chimney.
      const wait = turn * 18;
      const out = smooth(clamp((time - wait) / 5));
      const back = clamp((time - wait - EVENING / 2 + DIVE) / DIVE);
      if (out === 0 || back === 1) continue;
      const away = out * (1 - back) ** 1.4;
      const around = angle + now * (0.75 + pace * 0.35) + back * 3;
      const ripple = Math.sin(around * 3 + now * 1.1) * 7;
      const far = (16 + wide * 42 + ripple) * away;
      const x = homeX + leanX * away + Math.cos(around) * far;
      const y = homeY + leanY * away + Math.sin(around) * far;
      const up = top + (18 + high * 34 + Math.sin(around * 2 + now * 0.7) * 9) * (out * (1 - back ** 2));
      const pose = Math.floor((now * 7 + flap * 3) % 3);
      add(`swift ${pose}`, x, y, up, around + Math.PI / 2, 4.6, (pen) => drawBird(pen, pose, "#33303d"));
    }
    // There's always a hawk. Nobody claps for the hawk.
    if (time > 20 && time < 50) {
      const around = -now * 0.42;
      const pose = now % 4 < 0.9 ? Math.floor((now * 5) % 3) : 1;
      add(`hawk ${pose}`, homeX + Math.cos(around) * 66, homeY + Math.sin(around) * 66, top + 34, around - Math.PI / 2, 11, (pen) => drawBird(pen, pose, "#8a5a3c"));
    }
  }
}

/** Heading right. The wings go from raised to lowered. */
function drawBird(pen: Pen, pose: number, color: string) {
  const reach = [9, 13, 10][pose];
  const sweep = [-9, -6, -2][pose];
  for (const way of [-1, 1]) {
    pen.beginPath();
    pen.moveTo(6, 0);
    pen.quadraticCurveTo(5, way * reach * 0.6, sweep, way * reach);
    pen.quadraticCurveTo(-1, way * reach * 0.4, -4, 0);
    pen.fillStyle = color;
    pen.fill();
  }
  dot(pen, color, 1, 0, 11, 2.6);
}

/** A silver bubble hanging from the cable, which runs through (0, -52). */
function drawCar(pen: Pen) {
  line(pen, "#2b2a35", 7, [-16, -52], [16, -52]);
  line(pen, "#2b2a35", 6, [0, -52], [0, -26]);
  const body = () => {
    pen.moveTo(-34, -28);
    pen.bezierCurveTo(-58, -26, -60, 34, -36, 38);
    pen.lineTo(36, 38);
    pen.bezierCurveTo(60, 34, 58, -26, 34, -28);
    pen.closePath();
  };
  shape(pen, "#dfe8ee", body, 0);
  inside(pen, body, () => {
    pen.fillStyle = "#5f8ba3";
    pen.fillRect(-60, -16, 120, 27);
    pen.fillStyle = "#b9e0ec";
    pen.fillRect(-60, -16, 120, 10);
    pen.fillStyle = "#a9b8c4";
    pen.fillRect(-60, 26, 120, 14);
    // Commuters, and one person who has never done this before.
    for (const [x, color] of [[-30, "#33303d"], [-12, "#7a482b"], [22, "#c2602b"]] as const) dot(pen, color, x, 5, 6, 7);
    dot(pen, "#fff", -46, -14, 5, 9, 0.5);
  });
  for (const x of [-20, 6, 30]) line(pen, "#dfe8ee", 4, [x, -17], [x, 12]);
  shape(pen, null, body, 5);
}

function drawName(pen: Pen, name: string) {
  pen.font = '26px "Macondo Swash Caps", sans-serif';
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.lineWidth = 6;
  pen.lineJoin = "round";
  pen.strokeStyle = "#fcfaf5";
  pen.strokeText(name, 0, 0);
  pen.fillStyle = "#2b2a35";
  pen.fillText(name, 0, 0);
}

/** Three of them, going around the middle. */
function drawBlades(pen: Pen) {
  for (const turn of [0, 1, 2]) {
    pen.save();
    pen.rotate((turn / 3) * Math.PI * 2);
    shape(pen, "#fbfaf5", () => {
      pen.moveTo(-3, 0);
      pen.quadraticCurveTo(-10, -14, -1, -46);
      pen.quadraticCurveTo(4, -20, 3, 0);
      pen.closePath();
    }, 3);
    pen.restore();
  }
  dot(pen, "#d5dade", 0, 0, 5);
}
