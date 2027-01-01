import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from "maplibre-gl";
import { type Cell, PictureSheet } from "../map/PictureSheet";
import { type City, Quads } from "../map/Quads";
import { insideBy } from "../map/cityEdge";
import { View, byZoom, metersPerPixel } from "../map/View";
import { INK, type Pen, inside, shape } from "../people/draw/pen";
import { BIG_BOATS, MOVING, type Model, UPRIGHTS, drawVehicle, lengthOf, onWheels } from "./drawVehicle";
import { COIN_CELL, THIN_COIN_CELL, drawCoinPart, placeCoin } from "./darigoldSign";
import { JACKSON_CELLS, drawJacksonPart, leftPart, placeJackson } from "./jacksonLights";
import { DRIPS_CELL, FALLS_CELL, placeDrips, placeFalls } from "./falls";
import { LOAF_CELL, drawLoafPart, placeLoaf, trimmed } from "./loafSign";
import { MARQUEE_CELL, drawMarqueePart, marqueeParts, placeMarquee } from "./schnitzSign";
import { LETTER_CELL, drawLetter, isSunDown, placeLetters } from "./montgomerySign";
import { BAGDAD_CELLS, drawBagdadPart, placeBagdad } from "./bagdadSign";
import { HOLLYWOOD_CELLS, drawHollywoodPart, placeHollywood } from "./hollywoodSign";
import { POWELLS_CELLS, drawPowellsPart, placePowells } from "./powellsSign";
import { THEATER_CELLS, drawTheaterPart, placeTheater } from "./laurelhurstSign";
import type { Piece } from "./neon";
import { SIGN_CELL, type SignPart, drawSignPart, placeSign, signParts } from "./stagSign";
import { type Traffic, type Vehicle, lineName } from "./Traffic";

type Picture = "vehicle" | "bigBoat" | "tag" | "card" | "sign" | "marquee" | "loaf" | "letter" | "coin" | "thinCoin" | keyof typeof JACKSON_CELLS;

const VEHICLE = { left: -88, top: -78, width: 176, height: 134 };
const CELLS: Record<Picture, Cell> = {
  vehicle: { ...VEHICLE, detail: 1.25, count: 126 },
  bigBoat: { ...VEHICLE, detail: 3, count: 14 },
  tag: { left: -170, top: -30, width: 340, height: 60, detail: 0.9, count: 40 },
  card: { left: -230, top: -10, width: 460, height: 130, detail: 1, count: 2 },
  sign: SIGN_CELL,
  marquee: MARQUEE_CELL,
  loaf: LOAF_CELL,
  letter: LETTER_CELL,
  coin: COIN_CELL,
  thinCoin: THIN_COIN_CELL,
  ...JACKSON_CELLS,
};
// The movie theaters have a sheet of their own, or they would crowd the buses into smaller drawings.
const THEATERS = { ...THEATER_CELLS, ...HOLLYWOOD_CELLS, ...BAGDAD_CELLS, ...POWELLS_CELLS };

// So does the water at the fountains.
const WATERS = { falls: FALLS_CELL, drips: DRIPS_CELL };

const HEADINGS = 48;
const PART = (Math.PI * 2) / HEADINGS;
const LOOP = 0.9; // Seconds, for paddles and such.
// Up close, a bus is this many meters long, which is right beside the little cars.
const BUS_LONG = 13;
// Farther out that would be a speck, so it's at least this many screen pixels at each zoom level.
const BUS_LEAST: [number, number][] = [[14, 12], [15, 15], [16, 22]];
// How long a flying plane is drawn, in screen pixels.
const PLANE_LONG: [number, number][] = [[14, 45], [15, 57], [16, 84], [17, 129], [18, 205], [19, 342]];
const FROM = 14; // The zoom level where they start to show, along with the houses and trees.
const SIGNS_FROM = 12.2;
const TAGS_FROM = 18;
const NEAR_GROUND = 60; // Meters. Anything lower can pass behind buildings.

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** How long one is drawn, in screen pixels. Boats, and planes at the airport, have a length of their own in meters. */
function longOf(model: Model, zoom: number) {
  if (!onWheels(model)) return byZoom(PLANE_LONG, zoom);
  return Math.max(byZoom(BUS_LEAST, zoom), BUS_LONG / metersPerPixel(zoom)) * lengthOf(model);
}

type Placed = { vehicle: Vehicle; x: number; y: number };

/** Draws everything that moves around town by itself, the signs that do or light up, and the water at two fountains. */
export class TrafficLayer implements CustomLayerInterface {
  readonly id = "traffic";
  readonly type = "custom" as const;
  readonly renderingMode = "3d" as const;

  private map!: MapLibreMap;
  private gl!: WebGL2RenderingContext;
  private quads!: Quads;
  private sheet!: PictureSheet<Picture>;
  /** Made the first time a theater is on the screen. */
  private theaters?: PictureSheet<keyof typeof THEATERS>;
  /** The same, for the fountains. */
  private waters?: PictureSheet<keyof typeof WATERS>;
  private placed: Placed[] = [];
  /** When the Montgomery Park sign came on, in seconds, if it has. */
  private litSince?: number;

  constructor(
    private readonly traffic: Traffic,
    private readonly city: City,
  ) {}

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.gl = gl as WebGL2RenderingContext;
    this.quads = new Quads(gl as WebGL2RenderingContext, this.city);
    this.sheet = new PictureSheet(gl as WebGL2RenderingContext, CELLS);
  }

  onRemove() {
    this.quads.remove();
    this.sheet.remove();
    this.theaters?.remove();
    this.theaters = undefined;
    this.waters?.remove();
    this.waters = undefined;
  }

  render(_: WebGLRenderingContext | WebGL2RenderingContext, args: CustomRenderMethodInput) {
    const view = new View(this.map, args);
    if (view.zoom < SIGNS_FROM) return;
    const now = Date.now() / 1000;
    this.addWater(view, now);
    this.addSign(view, now);
    this.addLoaf(view, now);
    this.addCoin(view, now);
    this.addLetters(view, now);
    if (view.zoom < FROM) {
      this.traffic.bridges.close();
      return this.quads.draw(this.sheet);
    }
    this.traffic.update(longOf("max", view.zoom) * view.size, longOf("plane", view.zoom) * view.size, now);
    this.placed = this.traffic.vehicles
      .map((vehicle) => ({ vehicle, ...view.place(vehicle.x, vehicle.y, vehicle.up) }))
      .filter(({ x, y }) => x > -200 && y > -200 && x < view.width + 200 && y < view.height + 200)
      .sort((a, b) => a.vehicle.up - b.vehicle.up || a.y - b.y);
    const picked = this.placed.filter(({ vehicle }) => vehicle.trip === this.traffic.picked);
    for (const placed of picked) this.addGlow(view, placed);
    // Buses go under the Schnitz's sign, and planes go over it.
    const above = this.placed.findIndex(({ vehicle }) => vehicle.up > NEAR_GROUND);
    const low = above < 0 ? this.placed : this.placed.slice(0, above);
    for (const placed of low) this.addVehicle(view, placed, now);
    this.addMarquee(view, now);
    this.addTheaters(view, now);
    this.addJackson(view, now);
    for (const placed of this.placed.slice(low.length)) this.addVehicle(view, placed, now);
    if (picked[0]) this.addCard(view, picked[0]);
    this.quads.draw(this.sheet);
  }

  /** The buses and trains on the screen, and how big they're drawn, in meters. */
  onRoads() {
    const zoom = this.map.getZoom();
    const size = metersPerPixel(zoom);
    return this.placed.flatMap(({ vehicle: { model, x, y, heading } }) => (onWheels(model) ? [{ x, y, heading, long: longOf(model, zoom) * size, wide: longOf("bus", zoom) * size * 0.26 }] : []));
  }

  /** The bus, train or flight drawn at this spot on the screen, or a finger's width from it. */
  vehicleAt(x: number, y: number): Vehicle | undefined {
    const zoom = this.map.getZoom();
    if (zoom < FROM) return undefined;
    return this.placed
      .map(({ vehicle, ...at }) => ({ vehicle, gap: Math.hypot(at.x - x, at.y - y) - longOf(vehicle.model, zoom) * 0.45 }))
      .filter(({ vehicle, gap }) => gap < 12 && lineName(vehicle))
      .sort((a, b) => a.gap - b.gap)[0]?.vehicle;
  }

  private addVehicle(view: View, { vehicle: { id, trip, model, color, heading, rise, sign, long: meters, ...at }, x, y }: Placed, now: number) {
    const { quads, sheet } = this;
    const turn = heading - view.bearing;
    const nth = ((Math.round(turn / PART) % HEADINGS) + HEADINGS) % HEADINGS;
    const frames = MOVING[model] ?? 1;
    const frame = Math.floor((now / LOOP) * frames) % frames;
    const scale = (meters ? meters / view.size : longOf(model, view.zoom)) / 100;
    // The one someone tapped shows faintly through buildings, so it doesn't get lost.
    const picked = trip === this.traffic.picked;
    // How far its near end sticks out toward us, or a bridge would hide its own buses. Boats go under bridges.
    const reach = onWheels(model) ? longOf(model, view.zoom) * view.size * (0.6 * Math.abs(Math.sin(turn)) + 0.15) : 0;
    const show = { depth: UPRIGHTS.includes(model) ? view.standingAt(at.x, at.y, at.up) : view.depthAt(at.x, at.y, at.up, reach), solid: clamp((view.zoom - FROM) * 3) * (at.up > NEAR_GROUND ? 1 : clamp(insideBy([at.x, at.y]) / 3000 + 1)), hides: at.up > NEAR_GROUND ? 0 : picked ? 0.6 : 1 };
    const { tag } = CELLS;
    const vehicle = VEHICLE;
    if (model === "plane") {
      // Its shadow, down on the ground.
      const ground = view.place(at.x, at.y, 0);
      const wide = 60 * scale;
      quads.addBox(view, sheet.get("tag", "shadow", drawShadow), ground.x - wide, ground.y - wide * 0.4, ground.x + wide, ground.y + wide * 0.4, { ...show, hides: 0 });
    }
    // Boats bob, and everything else rattles a little. Big boats are too big for either.
    const isBig = BIG_BOATS.includes(model);
    const bob = isBig || UPRIGHTS.includes(model) ? 0 : Math.sin(now * (MOVING[model] ? 2 : 9) + at.x) * (MOVING[model] ? 1.6 : 0.6) * scale;
    const picture = sheet.get(isBig ? "bigBoat" : "vehicle", `${model} ${color} ${nth} ${frame}`, (pen) => drawVehicle(pen, model, color, nth * PART, frame));
    // There's a drawing for every few degrees. In between, and on a slope, the closest one is tipped to match.
    const tip = view.slant(turn, rise) - view.slant(nth * PART);
    const [cos, sin] = [Math.cos(tip) * scale, Math.sin(tip) * scale];
    const right = vehicle.left + vehicle.width;
    const bottom = vehicle.top + vehicle.height;
    const corners = [[vehicle.left, vehicle.top], [right, vehicle.top], [right, bottom], [vehicle.left, bottom]].map(([across, down]): [number, number] => [
      x + across * cos - down * sin,
      y + bob + across * sin + down * cos,
    ]);
    quads.add(view, picture, corners, show);
    // Only the front car of a train has a sign.
    if (!sign || id !== trip || picked || view.zoom < TAGS_FROM) return;
    const size = 0.36;
    const under = y + 26 * scale;
    quads.addBox(view, sheet.get("tag", sign, (pen) => drawTag(pen, sign)), x + tag.left * size, under, x - tag.left * size, under + tag.height * size, { ...show, solid: clamp((view.zoom - TAGS_FROM) * 3) });
  }

  private addGlow(view: View, { vehicle: { model }, x, y }: Placed) {
    const wide = longOf(model, view.zoom) * 0.85;
    this.quads.addBox(view, this.sheet.get("tag", "glow", drawGlow), x - wide, y - wide * 0.5, x + wide, y + wide * 0.5, { depth: -1, solid: 0.8, hides: 0 });
  }

  /** The line someone tapped, and where a real one says it's going. */
  private addCard(view: View, { vehicle, x, y }: Placed) {
    const { card } = CELLS;
    const [title, under] = [lineName(vehicle) ?? "", vehicle.sign ?? "Just pretend"];
    const box = this.sheet.get("card", `${title} ${under}`, (pen) => drawCard(pen, title, under, vehicle.color));
    const size = 0.5;
    const top = y + (longOf(vehicle.model, view.zoom) * 0.3 + 6);
    this.quads.addBox(view, box, x + card.left * size, top, x - card.left * size, top + card.height * size, { depth: -1, hides: 0 });
  }

  private addLoaf(view: View, now: number) {
    const { pieces, middle, reach } = placeLoaf(view, now);
    const show = { depth: view.depthAt(...middle, reach), solid: clamp((view.zoom - 14) * 2) };
    if (!show.solid) return;
    for (const { part, corners, solid } of pieces) this.quads.add(view, trimmed(this.sheet.get("loaf", part, (pen) => drawLoafPart(pen, part))), corners, { ...show, solid: show.solid * solid });
  }

  private addCoin(view: View, now: number) {
    const { pieces, middle, radius } = placeCoin(view, now);
    const show = { depth: view.depthAt(...middle, radius * 2), solid: clamp((view.zoom - 14) * 2) };
    if (!show.solid) return;
    for (const { part, corners, thin, solid } of pieces) this.quads.add(view, this.sheet.get(thin ? "thinCoin" : "coin", part, (pen) => drawCoinPart(pen, part, thin)), corners, { ...show, solid: show.solid * solid });
  }

  private addLetters(view: View, now: number) {
    const solid = clamp((view.zoom - 13.2) * 2);
    if (!solid) return;
    this.litSince = isSunDown(now) ? (this.litSince ?? now) : undefined;
    const lit = this.litSince === undefined ? undefined : now - this.litSince;
    for (const { name, corners, show } of placeLetters(view, solid, lit)) this.quads.add(view, this.sheet.get("letter", name, (pen) => drawLetter(pen, name)), corners, show);
  }

  private addMarquee(view: View, now: number) {
    const { corners, depth } = placeMarquee(view);
    const show = { depth, solid: clamp((view.zoom - FROM) * 3) };
    for (const part of marqueeParts(now)) this.quads.add(view, this.sheet.get("marquee", part, (pen) => drawMarqueePart(pen, part)), corners, show);
  }

  private addWater(view: View, now: number) {
    const pieces = [...placeFalls(view, now), ...placeDrips(view, now)];
    if (!pieces.length) return;
    const sheet = (this.waters ??= new PictureSheet(this.gl, WATERS));
    for (const { kind, name, draw, corners, show } of pieces) this.quads.add(view, sheet.get(kind, name, draw), corners, show);
    this.quads.draw(sheet);
  }

  private addTheaters(view: View, now: number) {
    const [solid, lit] = [clamp((view.zoom - FROM) * 3), isSunDown(now)];
    const add = <Kind extends keyof typeof THEATERS>(pieces: Piece<Kind>[], draw: (pen: Pen, kind: Kind, name: string) => void) => {
      const shown = pieces.filter(({ corners }) => corners.some(([x, y]) => x > 0 && x < view.width && y > 0 && y < view.height));
      if (!shown.length) return;
      // Whatever was added before goes underneath.
      this.quads.draw(this.sheet);
      const sheet = (this.theaters ??= new PictureSheet(this.gl, THEATERS));
      for (const { kind, name, corners, show } of shown) this.quads.add(view, sheet.get(kind, name, (pen) => draw(pen, kind, name)), corners, show);
      this.quads.draw(sheet);
    };
    add(placeTheater(view, solid, now, lit), drawTheaterPart);
    add(placeHollywood(view, solid, now, lit), drawHollywoodPart);
    add(placeBagdad(view, solid, now, lit), drawBagdadPart);
    add(placePowells(view, solid, now, lit), drawPowellsPart);
  }

  private addJackson(view: View, now: number) {
    for (const { kind, name, corners, show, part } of placeJackson(view, clamp((view.zoom - FROM) * 3), now, isSunDown(now))) {
      this.quads.add(view, leftPart(this.sheet.get(kind, name, (pen) => drawJacksonPart(pen, kind, name)), part), corners, show);
    }
  }

  /** The sign is a flat board, so its corners are found in town and then on the screen. */
  private addSign(view: View, now: number) {
    const { corners, middle, wide } = placeSign(view);
    const show = { depth: view.depthAt(...middle, wide), solid: clamp((view.zoom - 13) * 2) };
    const add = (part: SignPart, solid: number) => {
      if (solid > 0) this.quads.add(view, this.sheet.get("sign", part, (pen) => drawSignPart(pen, part)), corners, { ...show, solid: show.solid * solid });
    };
    for (const [part, solid] of signParts(now)) add(part, solid);
  }
}

function drawShadow(pen: Pen) {
  pen.scale(150, 28);
  const soft = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  soft.addColorStop(0, "rgb(43 42 53 / 0.3)");
  soft.addColorStop(1, "rgb(43 42 53 / 0)");
  pen.fillStyle = soft;
  pen.fillRect(-1, -1, 2, 2);
}

function drawGlow(pen: Pen) {
  pen.scale(165, 28);
  const soft = pen.createRadialGradient(0, 0, 0.3, 0, 0, 1);
  soft.addColorStop(0, "rgb(255 213 94 / 0.95)");
  soft.addColorStop(1, "rgb(255 213 94 / 0)");
  pen.fillStyle = soft;
  pen.fillRect(-1, -1, 2, 2);
}

function drawCard(pen: Pen, title: string, under: string, color: string) {
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  const titleFont = '40px "Macondo Swash Caps", sans-serif';
  const underFont = '30px "Macondo Swash Caps", sans-serif';
  pen.font = titleFont;
  const first = pen.measureText(title).width;
  pen.font = underFont;
  const wide = Math.min(440, Math.max(first, pen.measureText(under).width) + 48);
  shape(pen, "#fcfaf5", () => pen.roundRect(-wide / 2, 0, wide, 106, 22), 5);
  inside(pen, () => pen.roundRect(-wide / 2, 0, wide, 106, 22), () => {
    pen.fillStyle = color;
    pen.fillRect(-wide / 2, 0, wide, 12);
  });
  shape(pen, null, () => pen.roundRect(-wide / 2, 0, wide, 106, 22), 5);
  pen.fillStyle = INK;
  pen.font = titleFont;
  pen.fillText(title, 0, 42, wide - 32);
  pen.font = underFont;
  pen.fillText(under, 0, 80, wide - 32);
}

/** What the front of a bus says. */
function drawTag(pen: Pen, words: string) {
  pen.font = "bold 28px ui-monospace, monospace";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  const wide = Math.min(330, pen.measureText(words).width + 26);
  pen.fillStyle = "#2b2a35";
  pen.beginPath();
  pen.roundRect(-wide / 2, -22, wide, 44, 8);
  pen.fill();
  pen.fillStyle = "#ffc247";
  pen.fillText(words, 0, 2, 304);
}
