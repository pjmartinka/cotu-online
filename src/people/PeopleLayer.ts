import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from "maplibre-gl";
import { METER, ORIGIN } from "../map/ground";
import { type Program, compile } from "../map/sketch/compile";
import type { Crowd, Walker } from "./Crowd";
import type { Puff } from "./play";
import { WATER } from "./buildGround";
import { ACTS, type ActName, drawAct } from "./draw/acts";
import { HAND, drawBalloon, drawPerson, drawPuff } from "./drawPerson";
import { peopleFragment, peopleVertex } from "./peopleShaders";

// Every person's pictures are drawn once onto one big sheet, then copied from
// there. A cell covers this much of the drawing, in the units of drawPerson.ts.
const CELL = { left: -60, top: -214, width: 120, height: 222 };
// What people are up to can take twice that width. Each person has room for one
// activity's two pictures, redrawn whenever they start a new one.
const ACT = { ...CELL, left: -120, width: 240 };
const DETAIL = 1.25; // Sheet pixels per unit, unless it gets crowded.
const NAME = { width: 340, height: 60 };
// iPhones can't draw on anything bigger than this.
const LARGEST_SHEET = 4096;

type Box = { x: number; y: number; width: number; height: number };

const WALK_FRAMES = 6;
const HOLD_STEPS = [undefined, 0.25, 0.75]; // Standing, and two steps.
const HOLD = WALK_FRAMES;
const BALLOON = HOLD + HOLD_STEPS.length;
const FLAIL = BALLOON + 1; // Two pictures of kicking about in the air.
const DAZED = FLAIL + 2;
const FRAMES = DAZED + 1;

// Small pictures shared by everyone, in a strip along the top of the sheet.
const STRIP = 64;
const SHADOW: Box = { x: 4, y: 4, width: 100, height: 40 };
const STRING: Box = { x: 116, y: 12, width: 8, height: 16 };
const PUFFS: Record<Puff["kind"], Box> = {
  ring: { x: 140, y: 4, width: 110, height: 44 },
  drop: { x: 260, y: 4, width: 40, height: 48 },
  star: { x: 310, y: 4, width: 48, height: 48 },
  dust: { x: 370, y: 4, width: 56, height: 56 },
  burst: { x: 436, y: 4, width: 40, height: 40 },
};
// How wide each is on the screen, in pixels, when someone is 46 pixels tall.
const PUFF_WIDTH: Record<Puff["kind"], number> = { ring: 46, drop: 7, star: 13, dust: 20, burst: 9 };
const MIDDLE = 74; // Halfway up a person, which they spin around.
const WAIST = 62;

const FRAME_MILLISECONDS = 1000 / 30;
const FLOATS = 7;

// How tall people are drawn, in screen pixels, at each zoom level. Far larger
// than life, or they'd be specks.
const HEIGHTS: [number, number][] = [[11, 24], [14, 32], [16, 46], [17, 68], [18, 100], [19, 135]];
const BALLOON_SCALE = 0.5;
const NAMES_FROM = 15.6;

type Sheet = { detail: number; width: number; height: number; perRow: number; actsPerRow: number; actsFrom: number; namesPerRow: number; namesFrom: number };

/** Fits everyone's pictures on one sheet, drawing them smaller in a big crowd. */
export function planSheet(people: number): Sheet {
  for (let detail = DETAIL; ; detail *= 0.94) {
    for (const width of [LARGEST_SHEET / 2, LARGEST_SHEET]) {
      const perRow = Math.floor(width / Math.ceil(CELL.width * detail));
      const namesPerRow = Math.floor(width / NAME.width);
      const actsPerRow = Math.floor(width / Math.ceil(ACT.width * detail));
      const actsFrom = STRIP + Math.ceil((people * FRAMES) / perRow) * Math.ceil(CELL.height * detail);
      const namesFrom = actsFrom + Math.ceil((people * 2) / actsPerRow) * Math.ceil(ACT.height * detail);
      const height = namesFrom + Math.ceil(people / namesPerRow) * NAME.height;
      if (height <= LARGEST_SHEET) return { detail, width, height, perRow, actsPerRow, actsFrom, namesPerRow, namesFrom };
    }
  }
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** How tall people are drawn at this zoom level, in screen pixels. */
export function heightAt(zoom: number) {
  for (let i = 1; i < HEIGHTS.length; i++) {
    const [z0, h0] = HEIGHTS[i - 1];
    const [z1, h1] = HEIGHTS[i];
    if (zoom <= z1) return h0 + (h1 - h0) * clamp((zoom - z0) / (z1 - z0));
  }
  return HEIGHTS[HEIGHTS.length - 1][1];
}

/** Draws everyone, walking on the ground or drifting under a balloon. */
export class PeopleLayer implements CustomLayerInterface {
  readonly id = "people";
  readonly type = "custom" as const;
  readonly renderingMode = "3d" as const;

  /** Someone the camera is following, who keeps walking wherever they are. */
  followed?: Walker;

  private map!: MapLibreMap;
  private gl!: WebGL2RenderingContext;
  private program!: Program;
  private vao!: WebGLVertexArrayObject;
  private buffer!: WebGLBuffer;
  private sheet!: WebGLTexture;
  private plan = planSheet(0);
  private nameWidths: number[] = [];
  private sheetFor?: string;
  /** Whose activity pictures are on the sheet. */
  private acts: (ActName | undefined)[] = [];
  private data: number[] = [];
  private lastTime = 0;
  private timer = 0;
  private calm = false;
  private spots: { walker: Walker; x: number; y: number }[] = [];

  constructor(
    private readonly crowd: Crowd,
    private readonly depth: () => WebGLTexture,
  ) {}

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    const gl2 = gl as WebGL2RenderingContext;
    this.map = map;
    this.gl = gl2;
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.program = compile(gl2, peopleVertex, peopleFragment);
    this.sheet = gl2.createTexture()!;
    this.buffer = gl2.createBuffer()!;
    this.vao = gl2.createVertexArray()!;
    gl2.bindVertexArray(this.vao);
    gl2.bindBuffer(gl2.ARRAY_BUFFER, this.buffer);
    [3, 2, 2].reduce((offset, size, i) => {
      gl2.vertexAttribPointer(i, size, gl2.FLOAT, false, FLOATS * 4, offset * 4);
      gl2.enableVertexAttribArray(i);
      return offset + size;
    }, 0);
    gl2.bindVertexArray(null);
    gl2.bindBuffer(gl2.ARRAY_BUFFER, null);
  }

  onRemove() {
    const { gl } = this;
    clearTimeout(this.timer);
    gl.deleteProgram(this.program.program);
    gl.deleteTexture(this.sheet);
    gl.deleteBuffer(this.buffer);
    gl.deleteVertexArray(this.vao);
  }

  /** Whoever is drawn at this spot on the screen, or within a few pixels of it. */
  personAt(x: number, y: number, margin: number): Walker | undefined {
    const tall = heightAt(this.map.getZoom());
    const outside = (value: number, low: number, high: number) => Math.max(low - value, value - high, 0);
    return this.spots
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
    const pixel = 1 / (METER * 512 * 2 ** this.map.getZoom());
    const middle = up + (tall * pixel) / 2 / Math.sin(pitch);
    for (let far = Math.min(60, 6 * pixel) + 3; far < 240; far += 5) {
      const height = this.crowd.groundAt(x - Math.sin(bearing) * far, y + Math.cos(bearing) * far) ?? 0;
      if (height !== WATER && height > middle + far / Math.tan(pitch)) return true;
    }
    return false;
  }

  render(_: WebGLRenderingContext | WebGL2RenderingContext, args: CustomRenderMethodInput) {
    const { gl, crowd } = this;
    if (!crowd.walkers.length) return;
    const wanted = JSON.stringify(crowd.walkers.map(({ person, isMe }) => [person.name, person.look, isMe]));
    if (wanted !== this.sheetFor) {
      this.drawSheet();
      this.sheetFor = wanted;
    }

    const now = performance.now();
    const seconds = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const zoom = this.map.getZoom();
    const { clientWidth: width, clientHeight: height } = this.map.getContainer();
    const matrix = args.defaultProjectionData.mainMatrix as ArrayLike<number>;
    const spots = crowd.walkers.map((walker, i) => ({ walker, i, ...this.place(matrix, walker, width, height) }));
    if (this.calm) crowd.update(crowd.playing ? seconds : 0, () => false);
    else {
      const inView = new Set(spots.filter((s) => s.x > -200 && s.y > -200 && s.x < width + 200 && s.y < height + 300).map((s) => s.walker));
      crowd.update(seconds, (walker) => walker === this.followed || (zoom >= 13.5 && inView.has(walker)));
    }

    crowd.size = 1 / (METER * 512 * 2 ** zoom);
    this.drawActs();
    this.data = [];
    spots.sort((a, b) => b.depth - a.depth);
    for (const spot of spots) this.addPerson(spot, zoom, now / 1000, width, height);
    for (const puff of crowd.puffs) this.addPuff(puff, matrix, zoom, width, height);
    this.spots = spots;

    gl.useProgram(this.program.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sheet);
    gl.uniform1i(this.program.at("u_pictures"), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.depth());
    gl.uniform1i(this.program.at("u_depth"), 1);
    // The same range the city was drawn with, so the two can be compared.
    gl.depthRange(0, 1);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.data), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, this.data.length / FLOATS);
    gl.bindVertexArray(null);

    // Keeps things moving, at half the usual pace to go easy on the battery.
    clearTimeout(this.timer);
    if (crowd.playing) this.map.triggerRepaint();
    else if (!this.calm) this.timer = window.setTimeout(() => this.map.triggerRepaint(), FRAME_MILLISECONDS);
  }

  /** From meters to the screen: -1 to 1 across and up, and depth. */
  private project(m: ArrayLike<number>, x: number, y: number, up: number) {
    const wx = ORIGIN.x + x * METER;
    const wy = ORIGIN.y + y * METER;
    const wz = up * METER;
    const w = m[3] * wx + m[7] * wy + m[11] * wz + m[15];
    return [0, 1, 2].map((i) => (m[i] * wx + m[4 + i] * wy + m[8 + i] * wz + m[12 + i]) / w);
  }

  private place(m: ArrayLike<number>, walker: Walker, width: number, height: number) {
    const bearing = (this.map.getBearing() * Math.PI) / 180;
    const [x, y] = this.project(m, walker.x, walker.y, walker.up);
    const under = walker.play ? (this.crowd.groundAt(walker.x, walker.y) ?? 0) : 0;
    const ground = this.project(m, walker.x, walker.y, under === WATER ? 0 : Math.min(under, walker.up));
    // Judged from a few pixels closer, or they'd be hidden by what they're standing
    // next to. From far away, that's most of a block.
    const closer = Math.min(60, 6 / (METER * 512 * 2 ** this.map.getZoom()));
    const [, , depth] = this.project(m, walker.x - Math.sin(bearing) * closer, walker.y + Math.cos(bearing) * closer, walker.up);
    return {
      x: (x * 0.5 + 0.5) * width,
      y: (0.5 - y * 0.5) * height,
      groundX: (ground[0] * 0.5 + 0.5) * width,
      groundY: (0.5 - ground[1] * 0.5) * height,
      depth,
      left: walker.dx * Math.cos(bearing) + walker.dy * Math.sin(bearing) < -0.1,
    };
  }

  private addPuff({ kind, x, y, up, start, length, drift }: Puff, m: ArrayLike<number>, zoom: number, width: number, height: number) {
    const age = this.crowd.time - start;
    const t = age / length;
    if (t < 0 || t > 1) return;
    const [px, py, depth] = this.project(m, x + drift[0] * age, y + drift[1] * age, Math.max(0, up + drift[2] * age * (kind === "drop" ? 1 - t : 1)));
    const box = PUFFS[kind];
    const grow = kind === "ring" ? 0.3 + t : kind === "dust" ? 0.6 + t * 0.6 : 1;
    const wide = (PUFF_WIDTH[kind] * grow * heightAt(zoom)) / 46 / 2;
    const tall = (wide * box.height) / box.width;
    const [cx, cy] = [(px * 0.5 + 0.5) * width, (0.5 - py * 0.5) * height];
    this.addBox(box, [[cx - wide, cy - tall], [cx + wide, cy - tall], [cx + wide, cy + tall], [cx - wide, cy + tall]], depth, 1 - t ** 3, kind === "ring" ? 1 : 0, false, width, height);
  }

  private addPerson(
    spot: ReturnType<PeopleLayer["place"]> & { walker: Walker; i: number },
    zoom: number,
    time: number,
    width: number,
    height: number,
  ) {
    const { walker, i, x, y, depth } = spot;
    if (x < -150 || y < -150 || x > width + 150 || y > height + 250) return;
    const { play } = walker;
    const scale = heightAt(zoom) / 150;
    const mirror = spot.left ? -1 : 1;
    const phase = i * 1.7;
    const swimming = play?.kind === "swim";
    // In a hand, they're in front of everything. You, and whoever the camera
    // follows, show faintly through buildings so they don't get lost.
    const hides = play?.kind === "held" || (walker.guest && walker.gathering) ? 0 : walker.isMe || walker === this.followed ? 0.65 : 1;
    const act = play ? undefined : walker.act;
    // Balloons show from far away and in flight, and shrink away up close.
    const balloon = play && play.kind !== "hop" ? 0 : walker.flying ? 1 : clamp(((act ? 15.6 : 16.9) - zoom) / 0.6);
    const add = (box: Box, x0: number, y0: number, x1: number, y1: number, solid: number, cover: number, flip = false) => {
      this.addBox(box, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], depth, solid, cover, flip, width, height);
    };

    if (!swimming && !(act && ACTS[act.name].place === "water")) {
      const shadow = 34 * scale;
      const shrink = 1 / (1 + walker.up / 40);
      add(SHADOW, spot.groundX - shadow * shrink, spot.groundY - shadow * 0.4 * shrink, spot.groundX + shadow * shrink, spot.groundY + shadow * 0.4 * shrink, 0.9, hides);
    }

    if (balloon > 0) {
      const size = BALLOON_SCALE * balloon * (0.75 + 0.25 * clamp((zoom - 11) / 3));
      const handX = x + (act ? -30 : HAND.x) * scale * mirror;
      const handY = y + HAND.y * scale;
      const knotX = handX + Math.sin(time * 1.3 + phase) * 4;
      const knotY = handY - 20 * balloon - Math.abs(Math.sin(time * 1.9 + phase)) * 7;
      const thin = 0.7;
      this.addBox(STRING, [[knotX - thin, knotY], [knotX + thin, knotY], [handX + thin, handY], [handX - thin, handY]], depth, balloon, 1, false, width, height);
      // The knot sits at (0, 0) in the balloon's picture.
      add(
        this.frame(i, BALLOON),
        knotX + CELL.left * size, knotY + CELL.top * size,
        knotX + (CELL.left + CELL.width) * size, knotY + (CELL.top + CELL.height) * size,
        1, 1,
      );
    }

    const stride = walker.steps % 1;
    let frame = walker.moving ? Math.floor(stride * WALK_FRAMES) : 0;
    if (balloon > 0.4) frame = HOLD + (walker.moving ? 1 + Math.floor(stride * 2) : 0);
    const kick = Math.floor(this.crowd.time * (swimming ? 4 : 9) + phase) % 2;
    if (play && (play.kind !== "hop" || !play.twirl)) frame = FLAIL + kick;
    if (play?.kind === "down") frame = play.dizzy ? DAZED : 0;

    const cell = act ? ACT : CELL;
    let picture = act ? this.actFrame(i, Math.floor((this.crowd.time - act.start) / ACTS[act.name].beat) % 2) : this.frame(i, frame);
    let bottom = CELL.top + CELL.height;
    let drop = 0;
    if (swimming) {
      // Only the part above the water shows, bobbing up from below.
      const rise = clamp((this.crowd.time - play.start - 0.25) / 0.4);
      const sunk = WAIST + (1 - rise) * 120 + Math.sin(time * 5 + phase) * 4;
      drop = sunk * scale;
      bottom = -sunk;
      picture = { ...picture, height: (bottom - CELL.top) * this.plan.detail };
    }
    // Spinning turns them around their middle. Lying down puts it near the ground.
    const angle = play ? play.angle : 0;
    const pivot = play?.kind === "held" ? 145 : MIDDLE;
    const lowered = play?.kind === "down" ? Math.abs(Math.sin(angle)) * (MIDDLE - 16) * scale : 0;
    const narrow = play?.kind === "hop" && play.twirl ? Math.cos(((this.crowd.time - play.start) / (play.until - play.start)) * Math.PI * 4) : 1;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const corners = [[cell.left, cell.top], [cell.left + cell.width, cell.top], [cell.left + cell.width, bottom], [cell.left, bottom]].map(([cx, cy]) => {
      const [ax, ay] = [cx * scale * narrow, (cy + pivot) * scale];
      return [x + ax * cos - ay * sin, y + drop - pivot * scale + lowered + ax * sin + ay * cos];
    });
    this.addBox(picture, corners, depth, 1, hides, spot.left, width, height);

    const named = walker.isMe ? 1 : Math.max(clamp((zoom - NAMES_FROM) * 3), play ? 1 : 0);
    if (named > 0) {
      const wide = this.nameWidths[i];
      const size = walker.isMe ? 0.5 : 0.42;
      const top = y + 6;
      const box = { ...this.nameBox(i), width: wide };
      add(box, x - (wide * size) / 2, top, x + (wide * size) / 2, top + NAME.height * size, named, walker.isMe ? 0 : hides);
    }
  }

  private addBox(box: Box, corners: number[][], depth: number, solid: number, cover: number, flip: boolean, width: number, height: number) {
    const u0 = (flip ? box.x + box.width : box.x) / this.plan.width;
    const u1 = (flip ? box.x : box.x + box.width) / this.plan.width;
    const v0 = box.y / this.plan.height;
    const v1 = (box.y + box.height) / this.plan.height;
    const pictures = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const [x, y] = corners[k];
      this.data.push((x / width) * 2 - 1, 1 - (y / height) * 2, depth, ...pictures[k], solid, cover);
    }
  }

  private frame(person: number, frame: number): Box {
    const { detail, perRow } = this.plan;
    const cell = person * FRAMES + frame;
    const width = Math.ceil(CELL.width * detail);
    const height = Math.ceil(CELL.height * detail);
    return {
      x: (cell % perRow) * width,
      y: STRIP + Math.floor(cell / perRow) * height,
      width: CELL.width * detail,
      height: CELL.height * detail,
    };
  }

  private actFrame(person: number, beat: number): Box {
    const { detail, actsPerRow, actsFrom } = this.plan;
    const cell = person * 2 + beat;
    return {
      x: (cell % actsPerRow) * Math.ceil(ACT.width * detail),
      y: actsFrom + Math.floor(cell / actsPerRow) * Math.ceil(ACT.height * detail),
      width: ACT.width * detail,
      height: ACT.height * detail,
    };
  }

  /** Updates the sheet for anyone who just started something. */
  private drawActs() {
    const { gl } = this;
    const { detail } = this.plan;
    let changed = false;
    this.crowd.walkers.forEach(({ act, person }, i) => {
      if (!act || this.acts[i] === act.name) return;
      this.acts[i] = act.name;
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(ACT.width * detail);
      canvas.height = Math.ceil(ACT.height * detail);
      const pen = canvas.getContext("2d")!;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sheet);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      for (const beat of [0, 1] as const) {
        const { x, y } = this.actFrame(i, beat);
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.clearRect(0, 0, canvas.width, canvas.height);
        pen.setTransform(detail, 0, 0, detail, -ACT.left * detail, -ACT.top * detail);
        drawAct(pen, act.name, person.look, beat);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      }
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      changed = true;
    });
    if (changed) gl.generateMipmap(gl.TEXTURE_2D);
  }

  private nameBox(person: number): Box {
    const { namesPerRow, namesFrom } = this.plan;
    return {
      x: (person % namesPerRow) * NAME.width,
      y: namesFrom + Math.floor(person / namesPerRow) * NAME.height,
      ...NAME,
    };
  }

  private drawSheet() {
    const { gl } = this;
    const { walkers } = this.crowd;
    this.plan = planSheet(walkers.length);
    this.acts = [];
    const canvas = document.createElement("canvas");
    canvas.width = this.plan.width;
    canvas.height = this.plan.height;
    const pen = canvas.getContext("2d")!;

    const shadow = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadow.addColorStop(0, "rgb(43 42 53 / 0.45)");
    shadow.addColorStop(0.6, "rgb(43 42 53 / 0.25)");
    shadow.addColorStop(1, "rgb(43 42 53 / 0)");
    pen.save();
    pen.translate(54, 24);
    pen.scale(48, 18);
    pen.fillStyle = shadow;
    pen.fillRect(-1, -1, 2, 2);
    pen.restore();
    pen.fillStyle = "#2b2a35";
    pen.fillRect(110, 4, 20, 32);
    for (const [kind, { x, y, width, height }] of Object.entries(PUFFS)) {
      pen.save();
      pen.translate(x + width / 2, y + height / 2);
      drawPuff(pen, kind as Puff["kind"]);
      pen.restore();
    }

    walkers.forEach(({ person, isMe }, i) => {
      for (let frame = 0; frame < FRAMES; frame++) {
        const box = this.frame(i, frame);
        pen.save();
        pen.translate(box.x, box.y);
        pen.scale(this.plan.detail, this.plan.detail);
        pen.translate(-CELL.left, -CELL.top);
        if (frame === BALLOON) drawBalloon(pen, person.look);
        else if (frame === DAZED) drawPerson(pen, person.look, { mood: "dizzy" });
        else if (frame >= FLAIL) drawPerson(pen, person.look, { flail: frame - FLAIL });
        else if (frame >= HOLD) drawPerson(pen, person.look, { step: HOLD_STEPS[frame - HOLD], holding: true });
        else drawPerson(pen, person.look, { step: frame / WALK_FRAMES });
        pen.restore();
      }
      const box = this.nameBox(i);
      pen.save();
      pen.font = '38px "Macondo Swash Caps", sans-serif';
      pen.textBaseline = "middle";
      pen.lineJoin = "round";
      pen.lineWidth = 9;
      pen.strokeStyle = "#2b2a35";
      pen.fillStyle = isMe ? "#ffd55e" : "#fffdf6";
      const wide = Math.min(NAME.width - 4, pen.measureText(person.name).width + 16);
      pen.strokeText(person.name, box.x + 8, box.y + NAME.height / 2, wide - 14);
      pen.fillText(person.name, box.x + 8, box.y + NAME.height / 2, wide - 14);
      pen.restore();
      this.nameWidths[i] = wide;
    });

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sheet);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
}
