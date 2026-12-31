import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from "maplibre-gl";
import { type Cell, PictureSheet } from "../map/PictureSheet";
import { type City, type Corners, Quads, type Show } from "../map/Quads";
import { View, metersPerPixel } from "../map/View";
import { insideBy } from "../map/cityEdge";
import { type Flat, toMeters } from "../map/ground";
import { LOOKS, SIDES, STEPS, type SignLook, carLook, drawBike, drawCar, drawSign, drawWalk } from "./drawStreetLife";
import type { FreewayLife } from "./FreewayLife";
import { type Big, type Seen, StreetLife } from "./StreetLife";
import { lightFor, onLane, reachOf } from "./StreetNet";

type Picture = "car" | "bike" | "walk" | "sign";
const CELLS: Record<Picture, Cell> = {
  car: { left: -68, top: -66, width: 136, height: 108, detail: 0.85, count: 130 },
  bike: { left: -64, top: -124, width: 128, height: 152, detail: 0.75, count: 90 },
  walk: { left: -56, top: -146, width: 112, height: 156, detail: 0.8, count: 44 },
  sign: { left: -30, top: -104, width: 60, height: 110, detail: 0.7, count: 4 },
};

const FROM = 16.6; // The zoom level where they start to show.
const ON_FOOT_FROM = 16.9;
const FREEWAYS_FROM = 15.2; // Freeways are what you see from farther away.
const LARGER = 1.2;
const BETWEEN_DECKS = 8; // Meters.
const TALL = { walk: 3.5, sign: 3.1 }; // Meters.
const STRIDE = 0.8; // Meters for each picture of a walk.
const PEDAL = 1.6;
const PART = (Math.PI * 2) / SIDES;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Draws the little traffic, once the map is close enough to see it. */
export class StreetLifeLayer implements CustomLayerInterface {
  readonly id = "street-life";
  readonly type = "custom" as const;
  readonly renderingMode = "3d" as const;

  private map!: MapLibreMap;
  private quads!: Quads;
  private sheet!: PictureSheet<Picture>;
  private calm = false;
  private last = 0;
  private placed: { mover: Seen; x: number; y: number }[] = [];

  constructor(
    readonly life: StreetLife,
    readonly freeways: FreewayLife,
    private readonly city: City,
    private readonly bigOnes: () => Big[],
    /** Whoever the camera is with. They show faintly through buildings, so they don't get lost. */
    private readonly followed: () => unknown,
  ) {}

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.quads = new Quads(gl as WebGL2RenderingContext, this.city);
    this.sheet = new PictureSheet(gl as WebGL2RenderingContext, CELLS);
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  onRemove() {
    this.quads.remove();
    this.sheet.remove();
  }

  render(_: WebGLRenderingContext | WebGL2RenderingContext, args: CustomRenderMethodInput) {
    const view = new View(this.map, args);
    if (view.zoom < FROM && this.life.movers.length) this.life.clear();
    if (view.zoom < FREEWAYS_FROM) {
      if (this.freeways.cars.length) this.freeways.clear();
      this.placed = [];
      return;
    }
    const now = Date.now() / 1000;
    // Nobody jumps ahead after a pause.
    const seconds = this.calm ? 0 : Math.min(0.25, now - this.last);
    this.last = now;
    const { lng, lat } = this.map.getCenter();
    const middle = toMeters(lng, lat);
    const reach = (Math.hypot(view.width, view.height / Math.cos(view.pitch)) / 2) * view.size + 60;
    const sees = ([x, y]: Flat, margin: number, up = 0) => {
      const spot = view.place(x, y, up);
      const pixels = margin / view.size;
      return spot.x > -pixels && spot.y > -pixels && spot.x < view.width + pixels && spot.y < view.height + pixels;
    };
    if (view.zoom >= FROM) this.life.update(seconds, now, { middle, reach, sees }, this.bigOnes());
    this.freeways.update(seconds, now, { middle, reach, sees });

    this.placed = [];
    const drawings: { y: number; draw: () => void }[] = [];
    const everyone: [Seen, from: number][] = [...this.life.movers.map((mover): [Seen, number] => [mover, mover.kind === "walk" ? ON_FOOT_FROM : FROM]), ...this.freeways.cars.map((car): [Seen, number] => [car, FREEWAYS_FROM])];
    for (const [mover, from] of everyone) {
      const spot = view.place(mover.x, mover.y, mover.up);
      const solid = mover.solid * clamp((view.zoom - from) * 3) * clamp(insideBy([mover.x, mover.y]) / 3000 + 1);
      // Cars fade with the city, but people go away altogether.
      const out = mover.kind === "car" ? 1 : 1 - this.city.faded;
      if (out <= 0 || (!this.calm && solid <= 0)) continue;
      this.placed.push({ mover, x: spot.x, y: spot.y });
      drawings.push({ y: spot.y, draw: () => this.addMover(view, mover, spot, (this.calm ? 1 : solid) * out) });
    }
    this.eachSign(view, now, (x, y, look) => {
      const spot = view.place(x, y, 0);
      drawings.push({ y: spot.y, draw: () => this.addUpright(view, "sign", look, (pen) => drawSign(pen, look), { x, y, up: 0 }, spot, TALL.sign, { solid: clamp((view.zoom - ON_FOOT_FROM) * 3) }) });
    });
    for (const { draw } of drawings.sort((a, b) => a.y - b.y)) draw();
    this.quads.draw(this.sheet);
  }

  /** Whether it's still around. */
  has(mover: Seen) {
    return [...this.life.movers, ...this.freeways.cars].includes(mover as never);
  }

  /** Whoever is drawn at this spot on the screen, or this many pixels from it. */
  moverAt(x: number, y: number, near: number): Seen | undefined {
    const size = metersPerPixel(this.map.getZoom());
    return this.placed
      .map(({ mover, ...at }) => {
        const half = (mover.kind === "car" ? mover.long * 0.8 : TALL.walk * mover.size) * LARGER * 0.4 / size;
        // Everyone but a car stands up from their spot.
        return { mover, gap: Math.hypot(at.x - x, at.y - (mover.kind === "car" ? 0 : half) - y) - half };
      })
      .filter(({ gap }) => gap < near)
      .sort((a, b) => a.gap - b.gap)[0]?.mover;
  }

  private addMover(view: View, mover: Seen, spot: { x: number; y: number }, solid: number) {
    const { kind, look, long, wide, heading, far, x, y, up, rise, size, mate, isUnder, isStacked } = mover;
    const hides = mover === this.followed() ? 0.6 : 1;
    // Below a low bridge, everyone counts as no closer than their feet, or their heads would poke through it.
    if (kind === "walk") {
      const right: Flat = [Math.cos(view.bearing), Math.sin(view.bearing)];
      const flip = Math.cos(heading - view.bearing) < 0;
      for (const [i, who] of [look, ...(mate === undefined ? [] : [mate])].entries()) {
        const step = mover.speed > 0.1 ? Math.floor(far / STRIDE + i * 1.6) % STEPS : 1;
        const beside = i * 1.8;
        const at = { x: x + right[0] * beside, y: y + right[1] * beside, up };
        this.addUpright(view, "walk", `${who} ${step}`, (pen) => drawWalk(pen, LOOKS.walk[who], step), at, i ? view.place(at.x, at.y, up) : spot, TALL.walk * size * (i ? 0.93 : 1), { solid, hides, flip, ...(isUnder && { depth: view.depthAt(at.x, at.y, up) }) });
      }
      return;
    }
    const turn = heading - view.bearing;
    const nth = ((Math.round(turn / PART) % SIDES) + SIDES) % SIDES;
    const step = kind === "bike" ? Math.floor(far / PEDAL) % STEPS : 0;
    const picture = this.sheet.get(kind, `${look} ${nth} ${step}`, (pen) => (kind === "car" ? drawCar(pen, carLook(look), nth * PART) : drawBike(pen, LOOKS.bike[look], nth * PART, step)));
    const scale = (long * LARGER) / view.size / 100;
    // In between two drawings, the closest one is tipped to match. On a slope, too.
    const tip = view.slant(turn, rise) - view.slant(nth * PART);
    const [cos, sin] = [Math.cos(tip) * scale, Math.sin(tip) * scale];
    const { left, top, width, height } = CELLS[kind];
    const corners = [[left, top], [left + width, top], [left + width, top + height], [left, top + height]].map(([a, b]) => [spot.x + a * cos - b * sin, spot.y + a * sin + b * cos]) as Corners;
    // How far its near end sticks out toward us, or the road on a bridge would hide its wheels.
    // On the lower of two decks that can't be far, or trucks would poke through the upper one.
    const reach = isUnder ? 0 : Math.min(isStacked ? BETWEEN_DECKS : Infinity, 0.65 * LARGER * (long * Math.abs(Math.sin(turn)) + wide * Math.abs(Math.cos(turn))) + 0.6);
    this.quads.add(view, picture, corners, { depth: kind === "car" || isUnder ? view.depthAt(x, y, up, reach) : view.standingAt(x, y, up, reach), solid, hides });
  }

  /** Something flat that faces us. */
  private addUpright(view: View, kind: "walk" | "sign", name: string, draw: Parameters<PictureSheet<Picture>["get"]>[2], at: { x: number; y: number; up: number }, { x, y }: { x: number; y: number }, tall: number, show: Partial<Show>) {
    const scale = (tall * LARGER * Math.sin(view.pitch)) / view.size / 100;
    const { left, top, width, height } = CELLS[kind];
    this.quads.addBox(view, this.sheet.get(kind, name, draw), x + left * scale, y + top * scale, x + (left + width) * scale, y + (top + height) * scale, { depth: view.standingAt(at.x, at.y, at.up), ...show });
  }

  /** The stop signs and lights around here, each where the cars stop for it. */
  private eachSign(view: View, now: number, add: (x: number, y: number, look: SignLook) => void) {
    if (view.zoom < ON_FOOT_FROM) return;
    for (const link of this.life.near) {
      for (const at of [0, 1] as const) {
        const control = link.controls[at];
        const forward = at === 1;
        if ((control !== "stop" && control !== "light") || !link.road.rank || (link.road.oneWay && !forward)) continue;
        const lane = { link, forward, side: 1 } as const;
        const { x, y, heading } = onLane("car", lane, reachOf("car", lane)[1]);
        const aside = link.half + 0.6 - (link.road.oneWay ? 0 : 2);
        add(x - Math.sin(heading) * aside, y + Math.cos(heading) * aside, control === "stop" ? "stop" : lightFor(link.junctions[at], heading, now));
      }
    }
  }
}
