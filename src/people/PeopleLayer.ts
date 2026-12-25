import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from "maplibre-gl";
import { METER, ORIGIN } from "../map/ground";
import { type Program, compile } from "../map/sketch/compile";
import type { Crowd, Walker } from "./Crowd";
import { HAND, drawBalloon, drawPerson } from "./drawPerson";
import { peopleFragment, peopleVertex } from "./peopleShaders";

// Every person's pictures are drawn once onto one big sheet, then copied from
// there. A cell covers this much of the drawing, in the units of drawPerson.ts.
const CELL = { left: -60, top: -184, width: 120, height: 192 };
const DETAIL = 1.25; // Sheet pixels per unit, unless it gets crowded.
const NAME = { width: 340, height: 60 };
// iPhones can't draw on anything bigger than this.
const LARGEST_SHEET = 4096;

const WALK_FRAMES = 6;
const HOLD_STEPS = [undefined, 0.25, 0.75]; // Standing, and two steps.
const HOLD = WALK_FRAMES;
const BALLOON = HOLD + HOLD_STEPS.length;
const FRAMES = BALLOON + 1;

const FRAME_MILLISECONDS = 1000 / 30;
const FLOATS = 7;

// How tall people are drawn, in screen pixels, at each zoom level. Far larger
// than life, or they'd be specks.
const HEIGHTS: [number, number][] = [[11, 24], [14, 32], [16, 46], [17, 68], [18, 100], [19, 135]];
const BALLOON_SCALE = 0.5;
const NAMES_FROM = 15.6;

type Sheet = { detail: number; width: number; height: number; perRow: number; namesPerRow: number; namesFrom: number };

/** Fits everyone's pictures on one sheet, drawing them smaller in a big crowd. */
export function planSheet(people: number): Sheet {
  for (let detail = DETAIL; ; detail *= 0.94) {
    for (const width of [LARGEST_SHEET / 2, LARGEST_SHEET]) {
      const perRow = Math.floor(width / Math.ceil(CELL.width * detail));
      const namesPerRow = Math.floor(width / NAME.width);
      const namesFrom = Math.ceil((1 + people * FRAMES) / perRow) * Math.ceil(CELL.height * detail);
      const height = namesFrom + Math.ceil(people / namesPerRow) * NAME.height;
      if (height <= LARGEST_SHEET) return { detail, width, height, perRow, namesPerRow, namesFrom };
    }
  }
}

type Box = { x: number; y: number; width: number; height: number };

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

  /** Whoever is drawn closest to this spot on the screen, if anyone is. */
  personAt(x: number, y: number): Walker | undefined {
    const tall = heightAt(this.map.getZoom());
    const near = this.spots
      .map((spot) => ({ ...spot, distance: Math.hypot(spot.x - x, spot.y - tall / 2 - y) }))
      .sort((a, b) => a.distance - b.distance)[0];
    return near && near.distance < Math.max(26, tall * 0.6) ? near.walker : undefined;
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
    if (!this.calm) {
      const inView = new Set(spots.filter((s) => s.x > -200 && s.y > -200 && s.x < width + 200 && s.y < height + 300).map((s) => s.walker));
      crowd.update(seconds, (walker) => walker === this.followed || (zoom >= 13.5 && inView.has(walker)));
    }

    this.data = [];
    spots.sort((a, b) => b.depth - a.depth);
    for (const spot of spots) this.addPerson(spot, zoom, now / 1000, width, height);
    this.spots = spots;

    gl.useProgram(this.program.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sheet);
    gl.uniform1i(this.program.at("u_pictures"), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.depth());
    gl.uniform1i(this.program.at("u_depth"), 1);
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
    if (!this.calm) this.timer = window.setTimeout(() => this.map.triggerRepaint(), FRAME_MILLISECONDS);
  }

  private place(m: ArrayLike<number>, walker: Walker, width: number, height: number) {
    const bearing = (this.map.getBearing() * Math.PI) / 180;
    const project = (x: number, y: number, up: number) => {
      const wx = ORIGIN.x + x * METER;
      const wy = ORIGIN.y + y * METER;
      const wz = up * METER;
      const w = m[3] * wx + m[7] * wy + m[11] * wz + m[15];
      return [0, 1, 2].map((i) => (m[i] * wx + m[4 + i] * wy + m[8 + i] * wz + m[12 + i]) / w);
    };
    const [x, y] = project(walker.x, walker.y, walker.up);
    const ground = project(walker.x, walker.y, 0);
    // Judged from a little closer, so they aren't hidden by what they stand next to.
    const closer = project(walker.x - Math.sin(bearing) * 9, walker.y + Math.cos(bearing) * 9, walker.up);
    return {
      x: (x * 0.5 + 0.5) * width,
      y: (0.5 - y * 0.5) * height,
      groundX: (ground[0] * 0.5 + 0.5) * width,
      groundY: (0.5 - ground[1] * 0.5) * height,
      depth: closer[2],
      left: walker.dx * Math.cos(bearing) + walker.dy * Math.sin(bearing) < -0.1,
    };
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
    const scale = heightAt(zoom) / 150;
    const mirror = spot.left ? -1 : 1;
    const phase = i * 1.7;
    // Balloons show from far away and in flight, and shrink away up close.
    const balloon = walker.flying ? 1 : clamp((16.9 - zoom) / 0.6);
    const add = (box: Box, x0: number, y0: number, x1: number, y1: number, solid: number, cover: number, flip = false) => {
      this.addBox(box, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], depth, solid, cover, flip, width, height);
    };

    const shadow = 34 * scale;
    const shrink = 1 / (1 + walker.up / 40);
    add({ x: 4, y: 4, width: 100, height: 40 }, spot.groundX - shadow * shrink, spot.groundY - shadow * 0.4 * shrink, spot.groundX + shadow * shrink, spot.groundY + shadow * 0.4 * shrink, 0.9, 1);

    if (balloon > 0) {
      const size = BALLOON_SCALE * balloon * (0.75 + 0.25 * clamp((zoom - 11) / 3));
      const handX = x + HAND.x * scale * mirror;
      const handY = y + HAND.y * scale;
      const knotX = handX + Math.sin(time * 1.3 + phase) * 4;
      const knotY = handY - 20 * balloon - Math.abs(Math.sin(time * 1.9 + phase)) * 7;
      const thin = 0.7;
      const string: Box = { x: 116, y: 12, width: 8, height: 16 };
      this.addBox(string, [[knotX - thin, knotY], [knotX + thin, knotY], [handX + thin, handY], [handX - thin, handY]], depth, balloon, 0, false, width, height);
      // The knot sits at (0, 0) in the balloon's picture.
      add(
        this.frame(i, BALLOON),
        knotX + CELL.left * size, knotY + CELL.top * size,
        knotX + (CELL.left + CELL.width) * size, knotY + (CELL.top + CELL.height) * size,
        1, 0,
      );
    }

    const stride = walker.steps % 1;
    let frame = walker.moving ? Math.floor(stride * WALK_FRAMES) : 0;
    if (balloon > 0.4) frame = HOLD + (walker.moving ? 1 + Math.floor(stride * 2) : 0);
    add(
      this.frame(i, frame),
      x + CELL.left * scale, y + CELL.top * scale,
      x + (CELL.left + CELL.width) * scale, y + (CELL.top + CELL.height) * scale,
      1, 1, spot.left,
    );

    const named = walker.isMe ? 1 : clamp((zoom - NAMES_FROM) * 3);
    if (named > 0) {
      const wide = this.nameWidths[i];
      const size = walker.isMe ? 0.5 : 0.42;
      const top = y + 6;
      const box = { ...this.nameBox(i), width: wide };
      add(box, x - (wide * size) / 2, top, x + (wide * size) / 2, top + NAME.height * size, named, 0);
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

  // The first cell holds the shadow and the balloon string.
  private frame(person: number, frame: number): Box {
    const { detail, perRow } = this.plan;
    const cell = 1 + person * FRAMES + frame;
    const width = Math.ceil(CELL.width * detail);
    const height = Math.ceil(CELL.height * detail);
    return {
      x: (cell % perRow) * width,
      y: Math.floor(cell / perRow) * height,
      width: CELL.width * detail,
      height: CELL.height * detail,
    };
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

    walkers.forEach(({ person, isMe }, i) => {
      for (let frame = 0; frame < FRAMES; frame++) {
        const box = this.frame(i, frame);
        pen.save();
        pen.translate(box.x, box.y);
        pen.scale(this.plan.detail, this.plan.detail);
        pen.translate(-CELL.left, -CELL.top);
        if (frame === BALLOON) drawBalloon(pen, person.look);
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
