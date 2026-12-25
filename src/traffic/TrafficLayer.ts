import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from "maplibre-gl";
import { type Cell, PictureSheet } from "../map/PictureSheet";
import { Quads } from "../map/Quads";
import { View, byZoom } from "../map/View";
import type { Pen } from "../people/draw/pen";
import { LENGTHS, MOVING, drawVehicle, onWheels } from "./drawVehicle";
import { SIGN_CELL, type SignPart, drawSignPart, placeSign, signParts } from "./stagSign";
import type { Traffic, Vehicle } from "./Traffic";

type Picture = "vehicle" | "tag" | "sign";

const CELLS: Record<Picture, Cell> = {
  vehicle: { left: -88, top: -78, width: 176, height: 134, detail: 1.25, count: 110 },
  tag: { left: -170, top: -30, width: 340, height: 60, detail: 0.9, count: 40 },
  sign: SIGN_CELL,
};

const HEADINGS = 36;
const LOOP = 0.9; // Seconds, for paddles and such.
// How long a bus is drawn, in screen pixels, at each zoom level.
const LONG: [number, number][] = [[11, 9], [13, 17], [15, 30], [16, 44], [17, 68], [18, 108], [19, 180]];
const FROM = 12.2; // The zoom level where they start to show.
const TAGS_FROM = 16;
const NEAR_GROUND = 60; // Meters. Anything lower can pass behind buildings.

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Draws everything that moves around town by itself, and the lights on the big sign. */
export class TrafficLayer implements CustomLayerInterface {
  readonly id = "traffic";
  readonly type = "custom" as const;
  readonly renderingMode = "3d" as const;

  private map!: MapLibreMap;
  private quads!: Quads;
  private sheet!: PictureSheet<Picture>;

  constructor(
    private readonly traffic: Traffic,
    private readonly depth: () => WebGLTexture,
  ) {}

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.quads = new Quads(gl as WebGL2RenderingContext, this.depth);
    this.sheet = new PictureSheet(gl as WebGL2RenderingContext, CELLS);
  }

  onRemove() {
    this.quads.remove();
    this.sheet.remove();
  }

  render(_: WebGLRenderingContext | WebGL2RenderingContext, args: CustomRenderMethodInput) {
    const view = new View(this.map, args);
    if (view.zoom < FROM) return;
    const long = byZoom(LONG, view.zoom);
    const now = Date.now() / 1000;
    this.traffic.update(long * LENGTHS.max * view.size, now);
    this.addSign(view, now);
    this.traffic.vehicles
      .map((vehicle) => ({ vehicle, ...view.place(vehicle.x, vehicle.y, vehicle.up) }))
      .filter(({ x, y }) => x > -200 && y > -200 && x < view.width + 200 && y < view.height + 200)
      .sort((a, b) => a.vehicle.up - b.vehicle.up || a.y - b.y)
      .forEach(({ vehicle, x, y }) => this.addVehicle(view, vehicle, x, y, long, now));
    this.quads.draw(this.sheet);
  }

  private addVehicle(view: View, { id, model, color, heading, sign, ...at }: Vehicle, x: number, y: number, long: number, now: number) {
    const { quads, sheet } = this;
    const turn = heading - view.bearing;
    const nth = ((Math.round((turn / (Math.PI * 2)) * HEADINGS) % HEADINGS) + HEADINGS) % HEADINGS;
    const frames = MOVING[model] ?? 1;
    const frame = Math.floor((now / LOOP) * frames) % frames;
    const scale = (long * LENGTHS[model]) / 100;
    // How far its near end sticks out toward us, or a bridge would hide its own buses. Boats go under bridges.
    const reach = onWheels(model) ? long * LENGTHS[model] * view.size * (0.5 * Math.abs(Math.sin(turn)) + 0.1) : 0;
    const show = { depth: view.depthAt(at.x, at.y, at.up, reach), solid: clamp((view.zoom - FROM) * 3), hides: at.up > NEAR_GROUND ? 0 : 1 };
    const { vehicle, tag } = CELLS;
    if (model === "plane") {
      // Its shadow, down on the ground.
      const ground = view.place(at.x, at.y, 0);
      const wide = 60 * scale;
      quads.addBox(view, sheet.get("tag", "shadow", drawShadow), ground.x - wide, ground.y - wide * 0.4, ground.x + wide, ground.y + wide * 0.4, { ...show, hides: 0 });
    }
    // Boats bob, and everything else rattles a little.
    const bob = Math.sin(now * (MOVING[model] ? 2 : 9) + at.x) * (MOVING[model] ? 1.6 : 0.6) * scale;
    const picture = sheet.get("vehicle", `${model} ${color} ${nth} ${frame}`, (pen) => drawVehicle(pen, model, color, (nth / HEADINGS) * Math.PI * 2, frame));
    const [left, top] = [x + vehicle.left * scale, y + vehicle.top * scale + bob];
    quads.addBox(view, picture, left, top, left + vehicle.width * scale, top + vehicle.height * scale, show);
    if (!sign || view.zoom < TAGS_FROM) return;
    const size = 0.36;
    const under = y + 26 * scale;
    quads.addBox(view, sheet.get("tag", sign, (pen) => drawTag(pen, sign)), x + tag.left * size, under, x - tag.left * size, under + tag.height * size, { ...show, solid: clamp((view.zoom - TAGS_FROM) * 3) });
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
