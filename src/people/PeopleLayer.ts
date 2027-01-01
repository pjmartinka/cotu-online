import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from "maplibre-gl";
import { type Box, type Cell, PictureSheet } from "../map/PictureSheet";
import { type City, type Corners, Quads } from "../map/Quads";
import { View, byZoom, metersPerPixel } from "../map/View";
import type { Ball } from "./Ball";
import { type Crowd, type Walker, sizeOf } from "./Crowd";
import type { Pet } from "./Pet";
import { type Group, facesLeft } from "./mingle";
import type { Puff } from "./play";
import { REACH, isOnTop, isShaky } from "./piles";
import { LINE, Web } from "./Web";
import { SpeechBubbles } from "./SpeechBubbles";
import { TapHint } from "./TapHint";
import { WATER } from "./buildGround";
import { hasWords } from "./draw/body";
import { ACTS, BEATS, drawAct } from "./draw/acts";
import { TOGETHER, drawTogether } from "./draw/together";
import { type Pen, type Spot, dot, inside, shape } from "./draw/pen";
import { HAND, drawBalloon, drawPerson, drawPuff, fitOf, headHeight } from "./drawPerson";

/** Hands back the picture with this name, drawing it if it's new. */
type Draw = (name: string, draw: (pen: Pen) => void) => Box;
type Picture = "person" | "act" | "together" | "name" | "puff" | "ball" | "count" | "pet" | "line";

// How much of the drawing each picture covers, in the units of drawPerson.ts.
// What people are up to can take twice the width.
const CELL = { left: -60, top: -214, width: 120, height: 222, detail: 1.25 };
const ACT = { ...CELL, left: -120, width: 240 };
const TOGETHER_CELL = { left: -160, top: -322, width: 320, height: 332, detail: 1.05 };
const NAME = { left: 0, top: -30, width: 340, height: 60, detail: 1 };
const BALL = { left: -34, top: -34, width: 68, height: 68, detail: 1.5 };
const COUNT = { left: -50, top: -34, width: 100, height: 68, detail: 1.25 };
const PET = { left: -62, top: -84, width: 124, height: 94, detail: 1.5 };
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
const BALL_FROM = 15;
const BALL_SIZE = 0.24; // In heights of a person.
const COUNT_FROM = 3; // Taps in a row before anyone starts counting.
const COUNT_FOR = 0.8; // Seconds.

/** What each person looks like when they're lost in thought. */
const MUSINGS = ["wonder", "glum", "focus"] as const;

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

  /** The lines between people who know each other. */
  readonly web = new Web();

  private map!: MapLibreMap;
  private gl!: WebGL2RenderingContext;
  private quads!: Quads;
  private bubbles!: SpeechBubbles;
  hint!: TapHint;
  private sheet?: PictureSheet<Picture>;
  private sheetFor = "";
  private lastTime = 0;
  private timer = 0;
  private calm = false;
  private placed: Placed[] = [];
  private ballSpots: { ball: Ball; x: number; y: number }[] = [];
  private petSpots: { pet: Pet; x: number; y: number }[] = [];

  constructor(
    private readonly crowd: Crowd,
    private readonly city: City,
  ) {}

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.gl = gl as WebGL2RenderingContext;
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.sheet = undefined;
    this.sheetFor = "";
    this.quads = new Quads(this.gl, this.city);
    this.bubbles?.remove();
    this.bubbles = new SpeechBubbles(map.getContainer(), () => map.triggerRepaint());
    this.hint?.remove();
    this.hint = new TapHint(map.getContainer(), () => map.triggerRepaint());
  }

  onRemove() {
    clearTimeout(this.timer);
    this.quads.remove();
    this.bubbles.remove();
    this.hint.remove();
    this.sheet?.remove();
  }

  /** Whoever is drawn at this spot on the screen, or within a few pixels of it. */
  personAt(x: number, y: number, margin: number): Walker | undefined {
    const usual = heightAt(this.map.getZoom());
    const outside = (value: number, low: number, high: number) => Math.max(low - value, value - high, 0);
    return this.placed
      .map(({ walker, x: left, y: feet }) => {
        const tall = usual * sizeOf(walker);
        return {
          walker,
          gap: Math.hypot(outside(x, left - tall * 0.2, left + tall * 0.2), outside(y, feet - tall, feet)),
          distance: Math.hypot(left - x, feet - tall / 2 - y),
        };
      })
      .filter(({ walker, gap }) => gap < margin && (walker.isMe || this.web.shown || !this.behindBuilding(walker, usual)))
      .sort((a, b) => a.gap - b.gap || a.distance - b.distance)[0]?.walker;
  }

  /**
   * Whose head these feet are over, if anyone's, how far right of its middle, and
   * how far above it. Both are in heights of a person. Someone who already has a
   * person on their head doesn't count.
   */
  headUnder(x: number, y: number, dropped: Walker) {
    const tall = heightAt(this.map.getZoom());
    const { crowd } = this;
    return this.placed
      .filter(({ walker }) => walker !== dropped && this.canCarry(walker))
      .map(({ walker, x: left, y: feet }) => {
        const angle = walker.play?.angle ?? 0;
        const head = headHeight(walker.person.look) * tall * sizeOf(walker);
        return { walker, off: (x - left - Math.sin(angle) * head) / tall, drop: (feet - Math.cos(angle) * head - y) / tall };
      })
      .filter(({ walker, off, drop }) => Math.abs(off) < REACH && drop < 1.1 && drop > -0.6 && (walker.isMe || !this.behindBuilding(walker, tall)) && !crowd.piles.some(({ members }) => members.slice(0, -1).some((member) => member.walker === walker)))
      .sort((a, b) => Math.hypot(a.off, a.drop) - Math.hypot(b.off, b.drop))[0];
  }

  /** The pet drawn at this spot on the screen, if any. */
  petAt(x: number, y: number, margin: number): Pet | undefined {
    const reach = heightAt(this.map.getZoom()) * 0.24 + margin;
    return this.petSpots.find((spot) => Math.hypot(x - spot.x, y - spot.y) < reach)?.pet;
  }

  /** The ball drawn here, if any, and how far right and down of its middle this is, in pixels. */
  ballAt(x: number, y: number, margin: number): { ball: Ball; off: [number, number] } | undefined {
    return this.ballSpots
      .map((spot) => ({ ball: spot.ball, off: [x - spot.x, y - spot.y] as [number, number] }))
      .find(({ off }) => Math.hypot(...off) < this.ballRadius + margin);
  }

  /** From the ball's middle to its edge, in pixels. */
  get ballRadius() {
    return (heightAt(this.map.getZoom()) * BALL_SIZE) / 2;
  }

  private canCarry(w: Walker) {
    return !w.flight && !w.pop && (!w.play || w.play.kind === "hop" || w.play.kind === "piled") && (w.up > 0 || this.crowd.groundAt(w.x, w.y) !== WATER);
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

    crowd.size = view.size;
    crowd.sight = { tall: heightAt(view.zoom) * view.size, right: [Math.cos(view.bearing), Math.sin(view.bearing)], steep: Math.sin(view.pitch) };
    const placed = crowd.walkers.map((walker, i) => ({ walker, i, ...view.place(walker.x, walker.y, walker.up), depth: view.depthAt(walker.x, walker.y, walker.up) }));
    if (this.calm) crowd.update(crowd.playing ? seconds : 0, () => false);
    else {
      const inView = new Set(placed.filter((s) => s.x > -200 && s.y > -200 && s.x < view.width + 200 && s.y < view.height + 300).map((s) => s.walker));
      crowd.update(seconds, (walker) => walker === this.followed || (view.zoom >= 13.5 && inView.has(walker)));
    }

    placed.sort((a, b) => b.depth - a.depth);
    if (this.web.grow(seconds, this.calm)) this.web.draw(this.quads, view, placed.map(({ walker }) => walker), heightAt(view.zoom), (name, draw) => sheet.get("line", name, draw));
    this.ballSpots = [];
    const balls = crowd.balls.map((ball) => ({ ball, depth: view.depthAt(ball.x, ball.y, ball.up) })).sort((a, b) => b.depth - a.depth);
    this.petSpots = [];
    const pets = crowd.pets.map((pet) => ({ pet, depth: view.depthAt(pet.x, pet.y, pet.up) })).sort((a, b) => b.depth - a.depth);
    // Far to near, with each ball and pet between whoever is behind and in front of them.
    for (const spot of placed) {
      while (balls[0]?.depth > spot.depth) this.addBall(sheet, view, balls.shift()!, seconds);
      while (pets[0]?.depth > spot.depth) this.addPet(sheet, view, pets.shift()!, now / 1000);
      const { together } = spot.walker;
      if (!together || together.meeting) this.addPerson(sheet, view, spot, now / 1000);
      else if (spot.walker === together.members[0]) this.addGroup(sheet, view, together);
    }
    for (const ball of balls) this.addBall(sheet, view, ball, seconds);
    for (const pet of pets) this.addPet(sheet, view, pet, now / 1000);
    for (const puff of crowd.puffs) this.addPuff(sheet, view, puff);
    // Nobody's out while places stand out, unless the web is on to show who knows whom.
    const solid = 1 - this.city.faded * (1 - this.web.strength);
    this.quads.draw(sheet, solid);
    this.placed = solid < 0.5 ? [] : placed;
    if (solid < 0.5) this.ballSpots = this.petSpots = [];
    const tall = heightAt(view.zoom);
    this.hint.update(this.placed);
    this.bubbles.update(this.placed, view, tall, (walker) => !walker.isMe && walker !== this.followed && this.behindBuilding(walker, tall));

    // Keeps things moving, at half the usual pace to go easy on the battery.
    clearTimeout(this.timer);
    if (crowd.playing) this.map.triggerRepaint();
    else if (!this.calm) this.timer = window.setTimeout(() => this.map.triggerRepaint(), FRAME_MILLISECONDS);
  }

  /** Starts over with the pictures when anyone comes, goes or changes clothes. */
  private freshSheet() {
    const { walkers } = this.crowd;
    const wanted = JSON.stringify([walkers.map(({ person, isMe }) => [person.name, person.look, isMe]), this.crowd.pets.map(({ kind }) => kind.name)]);
    if (this.sheet && wanted === this.sheetFor) return this.sheet;
    this.sheet?.remove();
    this.sheetFor = wanted;
    const cells: Record<Picture, Cell> = {
      // Room for a walk, a balloon, and a few things from just before.
      person: { ...CELL, count: walkers.length * 11 },
      act: { ...ACT, count: walkers.length * (BEATS + 1) },
      together: { ...TOGETHER_CELL, count: 3 * BEATS },
      name: { ...NAME, count: walkers.length + 3 + this.crowd.pets.length },
      puff: { ...PUFF, count: Object.keys(PUFF_WIDTH).length + 2 },
      ball: { ...BALL, count: 1 },
      count: { ...COUNT, count: 3 },
      line: LINE,
      pet: { ...PET, count: this.crowd.pets.length * 10 },
    };
    return (this.sheet = new PictureSheet(this.gl, cells));
  }

  private addBall(sheet: PictureSheet<Picture>, view: View, { ball, depth }: { ball: Ball; depth: number }, seconds: number) {
    if (view.zoom < BALL_FROM) return;
    const r = this.ballRadius;
    const { x, y } = view.place(ball.x, ball.y, ball.up);
    if (x < -r || y < -r || x > view.width + r || y > view.height + 200) return;
    const middle = y - r;
    this.ballSpots.push({ ball, x, y: middle });
    const solid = clamp((view.zoom - BALL_FROM) * 3);
    const ground = view.place(ball.x, ball.y, 0);
    this.quads.addBox(view, sheet.get("puff", "shadow", drawShadow), ground.x - r * 1.5, ground.y - r * 0.8, ground.x + r * 1.5, ground.y + r * 0.8, { depth, solid });
    // It rolls by as much as it moves across the screen.
    const right = ball.speed[0] * Math.cos(view.bearing) + ball.speed[1] * Math.sin(view.bearing);
    ball.turn += ((right / view.size) * seconds) / r;
    const [cos, sin] = [Math.cos(ball.turn), Math.sin(ball.turn)].map((v) => (v * r * -BALL.left) / 30);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * cos - b * sin, middle + a * sin + b * cos]) as Corners;
    this.quads.add(view, sheet.get("ball", "ball", drawBall), corners, { depth: view.standingAt(ball.x, ball.y, ball.up), solid });
    this.addCount(sheet, view, ball);
  }

  /** How many taps in a row, popping up from where the last one was. */
  private addCount(sheet: PictureSheet<Picture>, view: View, { juggles, tapped }: Ball) {
    const t = (this.crowd.time - tapped.at) / COUNT_FOR;
    if (juggles < COUNT_FROM || t > 1) return;
    const { x, y } = view.place(tapped.x, tapped.y, tapped.up);
    const size = (this.ballRadius / 15) * (t < 0.12 ? 0.5 + t * 6 : 1.22 - Math.min(0.22, (t - 0.12) * 1.5));
    // Beside the ball, where a finger isn't in the way.
    const [middleX, middleY] = [x + this.ballRadius * 3.4, y - this.ballRadius * (2.8 + t * 2)];
    const box = sheet.get("count", `${juggles}`, (pen) => drawCount(pen, juggles));
    this.quads.addBox(view, box, middleX + COUNT.left * size, middleY + COUNT.top * size, middleX - COUNT.left * size, middleY - COUNT.top * size, { depth: -1, solid: clamp((1 - t) * 3), hides: 0 });
  }

  private addPet(sheet: PictureSheet<Picture>, view: View, { pet, depth }: { pet: Pet; depth: number }, time: number) {
    const { x, y } = view.place(pet.x, pet.y, pet.up);
    if (x < -80 || y < -80 || x > view.width + 80 || y > view.height + 120) return;
    // A cat is about 34% of a person's height.
    const scale = ((heightAt(view.zoom) * 0.34) / 56) * (pet.kind.size ?? 1);
    const left = pet.dx * Math.cos(view.bearing) + pet.dy * Math.sin(view.bearing) < -0.1;
    const frame = pet.frame(time);
    const { name, draw } = pet.kind;
    this.petSpots.push({ pet, x, y: y - 20 * scale });

    // Soft ground shadow beneath them.
    const ground = pet.up ? view.place(pet.x, pet.y, 0) : { x, y };
    this.quads.addBox(view, sheet.get("puff", "shadow", drawShadow), ground.x - 20 * scale, ground.y - 7 * scale, ground.x + 20 * scale, ground.y + 8 * scale, { depth });

    const box = sheet.get("pet", `${name} ${pet.mode} ${frame}`, (pen) => draw(pen, pet.mode, frame));
    const l = x + PET.left * scale;
    const r = l + PET.width * scale;
    const t = y + PET.top * scale;
    const b = t + PET.height * scale;
    const corners: Corners = left ? [[r, t], [l, t], [l, b], [r, b]] : [[l, t], [r, t], [r, b], [l, b]];
    this.quads.add(view, box, corners, { depth: view.standingAt(pet.x, pet.y, pet.up) });

    if (view.zoom >= 14.8) {
      const solid = clamp((view.zoom - 14.8) * 2.5);
      const labelScale = Math.min(1, heightAt(view.zoom) / 46) * 0.28;
      const w = NAME.width * labelScale;
      const h = NAME.height * labelScale;
      this.quads.addBox(view, sheet.get("name", `pet ${name}`, (pen) => drawName(pen, name, false)), x - w / 2, y + 2, x + w / 2, y + 2 + h, { depth, solid, hides: 0 });
    }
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
    const bigness = sizeOf(walker);
    const scale = (heightAt(view.zoom) / 150) * bigness;
    const left = walker.dx * Math.cos(view.bearing) + walker.dy * Math.sin(view.bearing) < -0.1;
    const phase = i * 1.7;
    const standing = view.standingAt(walker.x, walker.y, walker.up);
    const swimming = play?.kind === "swim";
    // In a hand, they're in front of everything. You, and whoever the camera
    // follows, show faintly through buildings so they don't get lost.
    const hides = play?.kind === "held" || (walker.guest && walker.gathering) ? 0 : isMe || walker === this.followed ? 0.65 : 1 - this.web.strength * 0.5;
    const act = play ? undefined : walker.act;
    const onTop = play?.kind === "piled" && isOnTop(crowd, walker);
    // Only for flying across town. It blows up at the start, and shrinks at the end.
    const { flight } = walker;
    const flown = flight ? crowd.time - flight.start : 0;
    const balloon = flight && !play ? clamp(Math.min(flown, flight.length - flown) / 0.5) : 0;
    // Facing left is the same picture turned over, unless that would put words backward.
    const redrawn = left && (hasWords(look) || (act !== undefined && ACTS[act.name].words === true));
    const fit = fitOf(look);
    const facing = (draw: (pen: Pen) => void) => (pen: Pen) => {
      pen.scale(redrawn ? -fit : fit, fit);
      draw(pen);
    };
    const picture = (name: string, draw: (pen: Pen) => void) => sheet.get("person", `${i} ${name} ${redrawn}`, facing(draw));

    if (!swimming && !onTop && !(act && ACTS[act.name].place === "water")) {
      const under = play ? (crowd.groundAt(walker.x, walker.y) ?? 0) : 0;
      const ground = walker.up ? view.place(walker.x, walker.y, under === WATER ? 0 : Math.min(under, walker.up)) : { x, y };
      const wide = (38 * scale) / (1 + walker.up / 40);
      quads.addBox(view, sheet.get("puff", "shadow", drawShadow), ground.x - wide, ground.y - wide * 0.54, ground.x + wide, ground.y + wide * 0.54, { depth, solid: 0.9, hides });
    }

    if (balloon > 0) {
      const size = BALLOON_SCALE * bigness * balloon * (0.75 + 0.25 * clamp((view.zoom - 11) / 3));
      const handX = x + HAND.x * scale * (left ? -1 : 1);
      const handY = y + HAND.y * scale;
      const knotX = handX + Math.sin(time * 1.3 + phase) * 4;
      const knotY = handY - 20 * balloon - Math.abs(Math.sin(time * 1.9 + phase)) * 7;
      const thin = 0.7;
      quads.add(view, sheet.get("puff", "string", drawString), [[knotX - thin, knotY], [knotX + thin, knotY], [handX + thin, handY], [handX - thin, handY]], { depth: standing, solid: balloon });
      // The knot sits at (0, 0) in the balloon's picture.
      quads.addBox(
        view, sheet.get("person", `${i} balloon`, (pen) => drawBalloon(pen, look)),
        knotX + CELL.left * size, knotY + CELL.top * size, knotX + (CELL.left + CELL.width) * size, knotY + (CELL.top + CELL.height) * size,
        { depth: standing },
      );
    }

    const box = act
      ? this.actPicture((name, draw) => sheet.get("act", `${i} ${name} ${redrawn}`, facing(draw)), walker, act)
      : this.posePicture(picture, walker, time + phase, balloon > 0.4);
    const cell = act ? ACT : CELL;
    let bottom = CELL.top + CELL.height;
    let drop = 0;
    if (swimming) {
      // Only the part above the water shows, bobbing up from below.
      const rise = clamp((crowd.time - play.start - 0.25) / 0.4);
      const sunk = WAIST + (1 - rise) * 120 + Math.sin(time * 5 + phase) * 4;
      drop = sunk * scale;
      box.v1 = box.v0 + ((box.v1 - box.v0) * (-sunk * fit - CELL.top)) / CELL.height;
      bottom = -sunk * fit;
    }
    // Spinning turns them around their middle. Lying down puts it near the ground.
    const angle = play ? play.angle : 0;
    const pivot = play?.kind === "held" ? 145 : play?.kind === "piled" ? 0 : MIDDLE;
    const lowered = play?.kind === "down" ? Math.abs(Math.sin(angle)) * (MIDDLE - 16) * scale : 0;
    const narrow = play?.kind === "hop" && play.twirl ? Math.cos(((crowd.time - play.start) / (play.until - play.start)) * Math.PI * 4) : 1;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const corners = [[cell.left, cell.top], [cell.left + cell.width, cell.top], [cell.left + cell.width, bottom], [cell.left, bottom]].map(([cx, cy]) => {
      const [ax, ay] = [(cx / fit) * scale * narrow, (cy / fit + pivot) * scale];
      return [x + ax * cos - ay * sin, y + drop - pivot * scale + lowered + ax * sin + ay * cos];
    }) as Corners;
    quads.add(view, box, corners, { depth: standing, hides, flip: left && !redrawn });

    // Between two people, a name would cover the face below.
    const named = onTop ? 0 : isMe ? 1 : Math.max(clamp((view.zoom - NAMES_FROM) * 3), play ? 1 : 0);
    if (named > 0) {
      const size = isMe ? 0.5 : bigness < 1 ? 0.35 : 0.42;
      const wide = (NAME.width * size) / 2;
      const name = sheet.get("name", `${i}`, (pen) => drawName(pen, person.name, isMe));
      quads.addBox(view, name, x - wide, y + 6, x + wide, y + 6 + NAME.height * size, { depth, solid: named, hides: isMe ? 0 : hides });
    }
  }

  /** Everyone in it is one picture. */
  private addGroup(sheet: PictureSheet<Picture>, view: View, { name, members, at, start }: Group) {
    const { quads, crowd } = this;
    const { x, y } = view.place(...at, 0);
    if (x < -250 || y < -150 || x > view.width + 250 || y > view.height + 450) return;
    const { loop, spots, alias } = TOGETHER[name];
    const scale = (heightAt(view.zoom) / 150) * sizeOf(members[0]);
    const left = facesLeft(members[0], crowd);
    const looks = members.map(({ person }) => person.look);
    const redrawn = left && looks.some(hasWords);
    const mine = members.some(({ isMe }) => isMe);
    const hides = members.some(({ guest, gathering }) => guest && gathering) ? 0 : mine || members.some((w) => w === this.followed) ? 0.65 : 1 - this.web.strength * 0.5;
    const depth = view.depthAt(...at, 0);
    for (const [off, up] of spots) {
      if (up) continue;
      const [middle, wide] = [x + off * scale * (left ? -1 : 1), 38 * scale];
      quads.addBox(view, sheet.get("puff", "shadow", drawShadow), middle - wide, y - wide * 0.54, middle + wide, y + wide * 0.54, { depth, solid: 0.9, hides });
    }
    const who = members.map((w) => crowd.walkers.indexOf(w)).join(" ");
    const beat = Math.floor(((crowd.time - start) / loop) * BEATS) % BEATS;
    // The biggest get extra room here, because some of these fling them about.
    const smallest = Math.min(...looks.map(fitOf));
    const fit = smallest < 1 ? smallest * 0.85 : 1;
    const box = sheet.get("together", `${name} ${beat} ${who} ${redrawn}`, (pen) => {
      pen.scale(redrawn ? -fit : fit, fit);
      drawTogether(pen, name, looks, beat);
    });
    const cell = TOGETHER_CELL;
    const size = scale / fit;
    quads.addBox(view, box, x + cell.left * size, y + cell.top * size, x - cell.left * size, y + (cell.top + cell.height) * size, { depth: view.standingAt(...at, 0), hides, flip: left && !redrawn });

    const named = mine ? 1 : clamp((view.zoom - NAMES_FROM) * 3);
    if (!named) return;
    const names = members.map(({ person }) => person.name);
    const label = alias ?? `${names.slice(0, -1).join(", ")} & ${names.at(-1)}`;
    const lettering = mine ? 0.5 : 0.42;
    const wide = (NAME.width * lettering) / 2;
    quads.addBox(view, sheet.get("name", label, (pen) => drawName(pen, label, mine)), x - wide, y + 6, x + wide, y + 6 + NAME.height * lettering, { depth, solid: named, hides: mine ? 0 : hides });
  }

  private actPicture(picture: Draw, { person }: Walker, { name, start, which }: NonNullable<Walker["act"]>) {
    const beat = Math.floor(((this.crowd.time - start) / ACTS[name].loop) * BEATS) % BEATS;
    return picture(`${name} ${beat} ${ACTS[name].words ? which : ""}`, (pen) => drawAct(pen, name, person.look, beat, which));
  }

  /** Walking, standing, or being thrown about. */
  private posePicture(picture: Draw, walker: Walker, time: number, holding: boolean) {
    const { play, moving, steps, person: { look } } = walker;
    const nth = (perSecond: number) => Math.floor(time * perSecond) % FRAMES;
    if (play?.kind === "down" && play.dizzy) {
      const frame = nth(6);
      return picture(`dazed ${frame}`, (pen) => {
        pen.rotate(Math.sin((frame / FRAMES) * Math.PI * 2) * 0.07);
        drawPerson(pen, look, { mood: "dizzy" });
      });
    }
    if (play?.kind === "piled" && !isShaky(this.crowd, walker)) {
      // Arms out, for balance.
      const frame = nth(5);
      const tip = Math.sin((frame / FRAMES) * Math.PI * 2) * 7;
      return picture(`balance ${frame}`, (pen) => drawPerson(pen, look, { arms: [[[-34, -2 + tip * 0.5], [-54, -8 + tip]], [[34, -2 - tip * 0.5], [54, -8 - tip]]] }));
    }
    if (play?.kind === "strike") {
      const { high = false, start } = play;
      const past = this.crowd.time - start;
      // Winding up, hitting it, and following through.
      const frame = past < -0.05 ? 0 : past < 0.12 ? 1 : 2;
      return picture(`${high ? "header" : "kick"} ${frame}`, (pen) => {
        if (high) {
          pen.rotate([-0.16, 0.2, 0.1][frame]);
          const reach = [-30, 8, 0][frame];
          drawPerson(pen, look, { mood: frame === 1 ? "blink" : "focus", arms: [[[-34, 0], [-50, reach]], [[34, 0], [50, reach]]], feet: [[[-4, 0], [-10, -8], [-4, -2]][frame] as Spot, [[4, 0], [-4, -14], [2, 0]][frame] as Spot] });
        } else {
          pen.rotate([0.08, -0.12, -0.2][frame]);
          drawPerson(pen, look, { mood: "focus", arms: [[[-32, 4], [-50, [14, -14, -18][frame]]], [[32, 4], [48, [-12, 12, 16][frame]]]], feet: [[-2, 0], [[-20, -14], [18, -12], [30, -30]][frame] as Spot] });
        }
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
    // Now and then something crosses their mind.
    const mood = time % 3.4 < 0.13 ? "blink" : time % 19 < 5 ? MUSINGS[this.crowd.walkers.indexOf(walker) % MUSINGS.length] : "calm";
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

function drawBall(pen: Pen) {
  const round = () => pen.arc(0, 0, 28, 0, Math.PI * 2);
  shape(pen, "#fffdf6", round, 0);
  inside(pen, round, () => {
    dot(pen, "#d9dde3", 0, 34, 34, 16);
    for (let i = -1; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 + 0.3;
      const [x, y] = i < 0 ? [0, 0] : [Math.cos(angle) * 26, Math.sin(angle) * 26];
      if (i >= 0) {
        pen.beginPath();
        pen.moveTo(0, 0);
        pen.lineTo(x, y);
        pen.strokeStyle = "#2b2a35";
        pen.lineWidth = 2.5;
        pen.stroke();
      }
      shape(pen, "#2b2a35", () => {
        for (let k = 0; k < 5; k++) pen.lineTo(x + Math.cos(angle + (k / 5) * Math.PI * 2) * 9.5, y + Math.sin(angle + (k / 5) * Math.PI * 2) * 9.5);
        pen.closePath();
      }, 0);
    }
  });
  shape(pen, null, round, 4.5);
}

function drawCount(pen: Pen, count: number) {
  pen.font = '50px "Macondo Swash Caps", sans-serif';
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.lineJoin = "round";
  pen.lineWidth = 11;
  pen.strokeStyle = "#2b2a35";
  pen.fillStyle = "#ffd55e";
  pen.strokeText(`${count}`, 0, 2);
  pen.fillText(`${count}`, 0, 2);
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
