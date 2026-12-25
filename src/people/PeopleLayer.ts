import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from "maplibre-gl";
import { type Cell, PictureSheet } from "../map/PictureSheet";
import { type Corners, Quads } from "../map/Quads";
import { View, byZoom, metersPerPixel } from "../map/View";
import type { Crowd, Walker } from "./Crowd";
import type { Puff } from "./play";
import { WATER } from "./buildGround";
import { drawShirt, hasSlogan } from "./draw/body";
import { ACTS, BEATS, drawAct } from "./draw/acts";
import type { Pen } from "./draw/pen";
import { HAND, drawBalloon, drawPerson, drawPuff } from "./drawPerson";

type Picture = "person" | "act" | "name" | "puff" | "shirt";

// How much of the drawing each picture covers, in the units of drawPerson.ts.
// What people are up to can take twice the width.
const CELL = { left: -60, top: -214, width: 120, height: 222, detail: 1.25 };
const ACT = { ...CELL, left: -120, width: 240 };
const NAME = { left: 0, top: -30, width: 340, height: 60, detail: 1 };
const SHIRT = { left: -102, top: -92, width: 204, height: 184, detail: 1.6, count: 4 };
const SHIRT_FOR = 5; // Seconds, after a tap.
const PUFF = { left: -56, top: -30, width: 112, height: 60, detail: 1 };

const WALK_FRAMES = 6;
const FRAMES = 4; // For everything else that moves.
const MIDDLE = 74; // Halfway up a person, which they spin around.
const WAIST = 62;

// How wide each is on the screen, in pixels, when someone is 46 pixels tall.
const PUFF_WIDTH: Record<Puff["kind"], number> = { ring: 46, drop: 20, star: 30, dust: 40, burst: 25 };

const FRAME_MILLISECONDS = 1000 / 30;

// How tall people are drawn, in screen pixels, at each zoom level. Far larger
// than life, or they'd be specks.
const HEIGHTS: [number, number][] = [[11, 24], [14, 32], [16, 46], [17, 68], [18, 100], [19, 135]];
export const heightAt = (zoom: number) => byZoom(HEIGHTS, zoom);
const BALLOON_SCALE = 0.5;
const NAMES_FROM = 15.6;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Where someone is on the screen. */
type Placed = { walker: Walker; i: number; x: number; y: number; depth: number };

/** Draws everyone, walking on the ground or drifting under a balloon. */
export class PeopleLayer implements CustomLayerInterface {
  readonly id = "people";
  readonly type = "custom" as const;
  readonly renderingMode = "3d" as const;

  /** Someone the camera is following, who keeps walking wherever they are. */
  followed?: Walker;
  /** Whoever the mouse is over. */
  hovered?: Walker;

  private map!: MapLibreMap;
  private gl!: WebGL2RenderingContext;
  private quads!: Quads;
  private sheet?: PictureSheet<Picture>;
  private sheetFor = "";
  private lastTime = 0;
  private timer = 0;
  private calm = false;
  private placed: Placed[] = [];

  constructor(
    private readonly crowd: Crowd,
    private readonly depth: () => WebGLTexture,
  ) {}

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.gl = gl as WebGL2RenderingContext;
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.quads = new Quads(this.gl, this.depth);
  }

  onRemove() {
    clearTimeout(this.timer);
    this.quads.remove();
    this.sheet?.remove();
  }

  /** Whoever is drawn at this spot on the screen, or within a few pixels of it. */
  personAt(x: number, y: number, margin: number): Walker | undefined {
    const tall = heightAt(this.map.getZoom());
    const outside = (value: number, low: number, high: number) => Math.max(low - value, value - high, 0);
    return this.placed
      .map(({ walker, x: left, y: feet }) => ({
        walker,
        gap: Math.hypot(outside(x, left - tall * 0.2, left + tall * 0.2), outside(y, feet - tall, feet)),
        distance: Math.hypot(left - x, feet - tall / 2 - y),
      }))
      .filter(({ walker, gap }) => gap < margin && (walker.isMe || !this.behindBuilding(walker, tall)))
      .sort((a, b) => a.gap - b.gap || a.distance - b.distance)[0]?.walker;
  }

  /** Whether a building is between the camera and someone's middle. */
  private behindBuilding({ x, y, up }: Walker, tall: number) {
    const bearing = (this.map.getBearing() * Math.PI) / 180;
    const pitch = (this.map.getPitch() * Math.PI) / 180;
    const pixel = metersPerPixel(this.map.getZoom());
    const middle = up + (tall * pixel) / 2 / Math.sin(pitch);
    for (let far = Math.min(60, 6 * pixel) + 3; far < 240; far += 5) {
      const height = this.crowd.groundAt(x - Math.sin(bearing) * far, y + Math.cos(bearing) * far) ?? 0;
      if (height !== WATER && height > middle + far / Math.tan(pitch)) return true;
    }
    return false;
  }

  render(_: WebGLRenderingContext | WebGL2RenderingContext, args: CustomRenderMethodInput) {
    const { crowd } = this;
    if (!crowd.walkers.length) return;
    const sheet = this.freshSheet();
    const view = new View(this.map, args);
    const now = performance.now();
    const seconds = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;

    const placed = crowd.walkers.map((walker, i) => ({ walker, i, ...view.place(walker.x, walker.y, walker.up), depth: view.depthAt(walker.x, walker.y, walker.up) }));
    if (this.calm) crowd.update(crowd.playing ? seconds : 0, () => false);
    else {
      const inView = new Set(placed.filter((s) => s.x > -200 && s.y > -200 && s.x < view.width + 200 && s.y < view.height + 300).map((s) => s.walker));
      crowd.update(seconds, (walker) => walker === this.followed || (view.zoom >= 13.5 && inView.has(walker)));
    }
    crowd.size = view.size;

    placed.sort((a, b) => b.depth - a.depth);
    for (const spot of placed) this.addPerson(sheet, view, spot, now / 1000);
    for (const puff of crowd.puffs) this.addPuff(sheet, view, puff);
    for (const spot of placed) this.addShirt(sheet, view, spot);
    this.placed = placed;
    this.quads.draw(sheet);

    // Keeps things moving, at half the usual pace to go easy on the battery.
    clearTimeout(this.timer);
    if (crowd.playing) this.map.triggerRepaint();
    else if (!this.calm) this.timer = window.setTimeout(() => this.map.triggerRepaint(), FRAME_MILLISECONDS);
  }

  /** Starts over with the pictures when anyone comes, goes or changes clothes. */
  private freshSheet() {
    const { walkers } = this.crowd;
    const wanted = JSON.stringify(walkers.map(({ person, isMe }) => [person.name, person.look, isMe]));
    if (this.sheet && wanted === this.sheetFor) return this.sheet;
    this.sheet?.remove();
    this.sheetFor = wanted;
    const cells: Record<Picture, Cell> = {
      // Room for a walk, a balloon, and a few things from just before.
      person: { ...CELL, count: walkers.length * 11 },
      act: { ...ACT, count: walkers.length * (BEATS + 1) },
      name: { ...NAME, count: walkers.length },
      shirt: SHIRT,
      puff: { ...PUFF, count: Object.keys(PUFF_WIDTH).length + 2 },
    };
    return (this.sheet = new PictureSheet(this.gl, cells));
  }

  private addPuff(sheet: PictureSheet<Picture>, view: View, { kind, x, y, up, start, length, drift }: Puff) {
    const age = this.crowd.time - start;
    const t = age / length;
    if (t < 0 || t > 1) return;
    const spot = view.place(x + drift[0] * age, y + drift[1] * age, Math.max(0, up + drift[2] * age * (kind === "drop" ? 1 - t : 1)));
    const grow = kind === "ring" ? 0.3 + t : kind === "dust" ? 0.6 + t * 0.6 : 1;
    const wide = (PUFF_WIDTH[kind] * grow * heightAt(view.zoom)) / 46 / 2;
    const tall = (wide * PUFF.height) / PUFF.width;
    const box = sheet.get("puff", kind, (pen) => drawPuff(pen, kind));
    this.quads.addBox(view, box, spot.x - wide, spot.y - tall, spot.x + wide, spot.y + tall, { depth: spot.depth, solid: 1 - t ** 3, hides: kind === "ring" ? 1 : 0 });
  }

  private addPerson(sheet: PictureSheet<Picture>, view: View, { walker, i, x, y, depth }: Placed, time: number) {
    if (x < -150 || y < -150 || x > view.width + 150 || y > view.height + 250) return;
    const { quads, crowd } = this;
    const { play, person, isMe } = walker;
    const { look } = person;
    const scale = heightAt(view.zoom) / 150;
    const left = walker.dx * Math.cos(view.bearing) + walker.dy * Math.sin(view.bearing) < -0.1;
    const phase = i * 1.7;
    const swimming = play?.kind === "swim";
    // In a hand, they're in front of everything. You, and whoever the camera
    // follows, show faintly through buildings so they don't get lost.
    const hides = play?.kind === "held" || (walker.guest && walker.gathering) ? 0 : isMe || walker === this.followed ? 0.65 : 1;
    const act = play ? undefined : walker.act;
    // Only for flying across town. It blows up at the start, and shrinks at the end.
    const { flight } = walker;
    const flown = flight ? crowd.time - flight.start : 0;
    const balloon = flight && !play ? clamp(Math.min(flown, flight.length - flown) / 0.5) : 0;
    const picture = (name: string, draw: (pen: Pen) => void) => sheet.get("person", `${i} ${name}`, draw);

    if (!swimming && !(act && ACTS[act.name].place === "water")) {
      const under = play ? (crowd.groundAt(walker.x, walker.y) ?? 0) : 0;
      const ground = walker.up ? view.place(walker.x, walker.y, under === WATER ? 0 : Math.min(under, walker.up)) : { x, y };
      const wide = (38 * scale) / (1 + walker.up / 40);
      quads.addBox(view, sheet.get("puff", "shadow", drawShadow), ground.x - wide, ground.y - wide * 0.54, ground.x + wide, ground.y + wide * 0.54, { depth, solid: 0.9, hides });
    }

    if (balloon > 0) {
      const size = BALLOON_SCALE * balloon * (0.75 + 0.25 * clamp((view.zoom - 11) / 3));
      const handX = x + HAND.x * scale * (left ? -1 : 1);
      const handY = y + HAND.y * scale;
      const knotX = handX + Math.sin(time * 1.3 + phase) * 4;
      const knotY = handY - 20 * balloon - Math.abs(Math.sin(time * 1.9 + phase)) * 7;
      const thin = 0.7;
      quads.add(view, sheet.get("puff", "string", drawString), [[knotX - thin, knotY], [knotX + thin, knotY], [handX + thin, handY], [handX - thin, handY]], { depth, solid: balloon });
      // The knot sits at (0, 0) in the balloon's picture.
      quads.addBox(
        view, picture("balloon", (pen) => drawBalloon(pen, look)),
        knotX + CELL.left * size, knotY + CELL.top * size, knotX + (CELL.left + CELL.width) * size, knotY + (CELL.top + CELL.height) * size,
        { depth },
      );
    }

    const box = act
      ? this.actPicture(sheet, i, walker, act)
      : this.posePicture(picture, walker, time + phase, balloon > 0.4);
    const cell = act ? ACT : CELL;
    let bottom = CELL.top + CELL.height;
    let drop = 0;
    if (swimming) {
      // Only the part above the water shows, bobbing up from below.
      const rise = clamp((crowd.time - play.start - 0.25) / 0.4);
      const sunk = WAIST + (1 - rise) * 120 + Math.sin(time * 5 + phase) * 4;
      drop = sunk * scale;
      box.v1 = box.v0 + ((box.v1 - box.v0) * (-sunk - CELL.top)) / CELL.height;
      bottom = -sunk;
    }
    // Spinning turns them around their middle. Lying down puts it near the ground.
    const angle = play ? play.angle : 0;
    const pivot = play?.kind === "held" ? 145 : MIDDLE;
    const lowered = play?.kind === "down" ? Math.abs(Math.sin(angle)) * (MIDDLE - 16) * scale : 0;
    const narrow = play?.kind === "hop" && play.twirl ? Math.cos(((crowd.time - play.start) / (play.until - play.start)) * Math.PI * 4) : 1;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const corners = [[cell.left, cell.top], [cell.left + cell.width, cell.top], [cell.left + cell.width, bottom], [cell.left, bottom]].map(([cx, cy]) => {
      const [ax, ay] = [cx * scale * narrow, (cy + pivot) * scale];
      return [x + ax * cos - ay * sin, y + drop - pivot * scale + lowered + ax * sin + ay * cos];
    }) as Corners;
    quads.add(view, box, corners, { depth, hides, flip: left });

    const named = isMe ? 1 : Math.max(clamp((view.zoom - NAMES_FROM) * 3), play ? 1 : 0);
    if (named > 0) {
      const size = isMe ? 0.5 : 0.42;
      const wide = (NAME.width * size) / 2;
      const name = sheet.get("name", `${i}`, (pen) => drawName(pen, person.name, isMe));
      quads.addBox(view, name, x - wide, y + 6, x + wide, y + 6 + NAME.height * size, { depth, solid: named, hides: isMe ? 0 : hides });
    }
  }

  /** Holds up a shirt that says something, big enough to read, for anyone getting attention. */
  private addShirt(sheet: PictureSheet<Picture>, view: View, { walker, i, x, y }: Placed) {
    const { person: { look }, pokes, flight, play } = walker;
    if (!hasSlogan(look) || flight || (play && play.kind !== "hop")) return;
    const tapped = this.crowd.time - (pokes[pokes.length - 1] ?? -Infinity) < SHIRT_FOR;
    if (!tapped && walker !== this.followed && walker !== this.hovered) return;
    const wide = 62;
    const tall = (wide * SHIRT.height) / SHIRT.width;
    const middle = y - heightAt(view.zoom) * 1.2 - tall;
    this.quads.addBox(view, sheet.get("shirt", `${i}`, (pen) => drawShirt(pen, look)), x - wide, middle - tall, x + wide, middle + tall, { depth: -1, hides: 0 });
  }

  private actPicture(sheet: PictureSheet<Picture>, i: number, { person }: Walker, { name, start }: NonNullable<Walker["act"]>) {
    const beat = Math.floor(((this.crowd.time - start) / ACTS[name].loop) * BEATS) % BEATS;
    return sheet.get("act", `${i} ${name} ${beat}`, (pen) => drawAct(pen, name, person.look, beat));
  }

  /** Walking, standing, or being thrown about. */
  private posePicture(picture: (name: string, draw: (pen: Pen) => void) => ReturnType<PictureSheet<Picture>["get"]>, { play, moving, steps, person: { look } }: Walker, time: number, holding: boolean) {
    const nth = (perSecond: number) => Math.floor(time * perSecond) % FRAMES;
    if (play?.kind === "down" && play.dizzy) {
      const frame = nth(6);
      return picture(`dazed ${frame}`, (pen) => {
        pen.rotate(Math.sin((frame / FRAMES) * Math.PI * 2) * 0.07);
        drawPerson(pen, look, { mood: "dizzy" });
      });
    }
    if (play && play.kind !== "down" && !(play.kind === "hop" && play.twirl)) {
      const frame = nth(play.kind === "swim" ? 8 : 16);
      return picture(`flail ${frame}`, (pen) => drawPerson(pen, look, { flail: (frame + 0.5) / FRAMES }));
    }
    const held = holding && !play;
    if (moving && !play) {
      const frame = Math.floor((steps % 1) * WALK_FRAMES);
      return picture(`walk ${frame} ${held}`, (pen) => drawPerson(pen, look, { step: frame / WALK_FRAMES, holding: held }));
    }
    const mood = time % 3.4 < 0.13 ? "blink" : "calm";
    return picture(`still ${mood} ${held}`, (pen) => drawPerson(pen, look, { mood, holding: held }));
  }
}

function drawShadow(pen: Pen) {
  const shadow = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  shadow.addColorStop(0, "rgb(43 42 53 / 0.45)");
  shadow.addColorStop(0.6, "rgb(43 42 53 / 0.25)");
  shadow.addColorStop(1, "rgb(43 42 53 / 0)");
  pen.scale(50, 21);
  pen.fillStyle = shadow;
  pen.fillRect(-1, -1, 2, 2);
}

function drawString(pen: Pen) {
  pen.fillStyle = "#2b2a35";
  pen.fillRect(PUFF.left, PUFF.top, PUFF.width, PUFF.height);
}

function drawName(pen: Pen, name: string, isMe: boolean) {
  pen.font = '38px "Macondo Swash Caps", sans-serif';
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.lineJoin = "round";
  pen.lineWidth = 9;
  pen.strokeStyle = "#2b2a35";
  pen.fillStyle = isMe ? "#ffd55e" : "#fffdf6";
  pen.strokeText(name, NAME.width / 2, 0, NAME.width - 18);
  pen.fillText(name, NAME.width / 2, 0, NAME.width - 18);
}
