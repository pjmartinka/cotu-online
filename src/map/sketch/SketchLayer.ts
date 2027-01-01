import {
  type CustomLayerInterface,
  type CustomRenderMethodInput,
  type Map as MapLibreMap,
  MercatorCoordinate,
  type VectorTileSource,
} from "maplibre-gl";
import { ink } from "../palette";
import { CITY } from "../sources";
import { METER, ORIGIN, fromMeters, toMeters } from "../ground";
import { BEAM_FLOATS, MESH_FLOATS, type Move, Shapes } from "./models/Shapes";
import { addBridges } from "./models/bridges";
import { addLandmarks } from "./models/landmarks";
import type { Lit } from "../PlacesOfNote";
import { Spotlight } from "./Spotlight";
import { Spring } from "./Spring";
import { EXTENT, type TileAddress, VERTEX_BYTES } from "./buildTile";
import {
  beamVertex,
  buildingFragment,
  buildingVertex,
  cloudFragment,
  meshVertex,
  modelFragment,
  paperFragment,
  paperVertex,
  treeFragment,
  treeVertex,
} from "./shaders";
import roofSquareList from "./roofSquares.json";
import treeSquareList from "./treeSquares.json";
import { insideBy } from "../cityEdge";
import { CLEAR_BOX, CLOUDS_FROM, drawClear } from "./clearPicture";
import { type Program, compile } from "./compile";
import type { TileReply, TileRequest } from "./worker";

// The map data goes no deeper than zoom 14, and has no buildings before 13.
const FIRST_ZOOM = 13;
const LAST_ZOOM = 14;
const FIRST_TREE_ZOOM = 14.2;
// Close to where the map switches between the two sets of squares, the other set
// is fetched early, so it's ready in time.
const FETCH_CLOSER_FROM = 13.55;
const FETCH_WIDER_UNTIL = 14.45;
const RISE_MILLISECONDS = 500;
const FADE_SECONDS = 0.6;
// Clouds cross the screen this fast at any zoom, in pixels a second, and blow this way.
const CLOUD_SPEED = 1.5;
const WIND = [0.97, -0.24];
// That's too slow to need a new picture every frame.
const CLOUD_MILLISECONDS = 100;

/** Which quarters of a square to draw, one bit each: 1 and 2 are the top, 4 and 8 the bottom. */
type Piece = { tile: Tile; quarters: number };
const WHOLE = 15;

type Tile = {
  address: TileAddress;
  state: "loading" | "ready" | "failed";
  lastUsed: number;
  /** When it was first drawn. */
  shownAt?: number;
  indexCount: number;
  treeCount: number;
  buildings: WebGLVertexArrayObject | null;
  trees: WebGLVertexArrayObject | null;
  buffers: WebGLBuffer[];
};

const treeSquares = new Set(treeSquareList);
const roofSquares = new Set(roofSquareList);

const keyOf = ({ z, x, y }: TileAddress) => `${z}/${x}/${y}`;

/** Draws buildings and trees, and turns the whole map into a pencil sketch. */
export class SketchLayer implements CustomLayerInterface {
  readonly id = "sketch";
  readonly type = "custom" as const;
  readonly renderingMode = "3d" as const;

  constructor(
    private readonly basePath: string,
    /** How far open a drawbridge is right now, from 0 to 1. */
    private readonly openness: (bridge: string) => number,
  ) {}

  private map!: MapLibreMap;
  private gl!: WebGL2RenderingContext;
  private worker!: Worker;
  private tiles = new Map<string, Tile>();
  private building!: Program;
  private tree!: Program;
  private paper!: Program;
  private clouds!: Program;
  private mesh!: Program;
  private beam!: Program;
  private meshVao!: WebGLVertexArrayObject;
  private beamVao!: WebGLVertexArrayObject;
  private meshCount = 0;
  private beamCount = 0;
  private modelBuffers: WebGLBuffer[] = [];
  private moves: Move[] = [];
  /** How far open each moving part was drawn last. */
  private opened: number[] = [];
  private noise!: WebGLTexture;
  private clear!: WebGLTexture;
  private corners!: WebGLBuffer;
  private emptyVao!: WebGLVertexArrayObject;
  private framebuffer!: WebGLFramebuffer;
  /** How far away everything drawn is, so characters can walk behind buildings. */
  depth!: WebGLTexture;
  /** How faded everything is, except the places in the spotlight. */
  faded = 0;
  private fading = false;
  private spotlight!: Spotlight;
  private lit: Lit[] = [];
  private mapPicture!: WebGLTexture;
  private colorPicture!: WebGLTexture;
  private facePicture!: WebGLTexture;
  private width = 0;
  private height = 0;
  private calm = false;
  // While nothing moves, the finished drawing is kept and shown again.
  private finished!: WebGLTexture;
  private finishedFramebuffer!: WebGLFramebuffer;
  private hasFinished = false;
  /** How many meters the clouds have blown. */
  private drift = 0;
  /** When the clouds were last drawn, and when the kept picture of them was. */
  private blownAt = 0;
  private cloudedAt = 0;
  private cloudedFramebuffer!: WebGLFramebuffer;
  private lastMatrix = new Float64Array(16);
  private lastChange = 0;
  private rising = false;
  private lastFrame = 0;
  private readonly buildingSpring = new Spring(FIRST_ZOOM);
  // Only the closer set of squares knows how tall buildings are.
  private readonly tallSpring = new Spring(LAST_ZOOM);
  private readonly treeSpring = new Spring(FIRST_TREE_ZOOM);
  /** What was drawn last, which is also what folds away. */
  private pieces: Piece[] = [];
  private treePieces: Piece[] = [];
  /** Finished squares waiting to go to the graphics card, one for each frame. */
  private arrived: TileReply[] = [];

  /** Fades everything but a few places, or brings it all back. */
  fade(on: boolean) {
    this.fading = on;
    this.map?.triggerRepaint();
  }

  /** Chooses the places that keep their color. */
  light(places: Lit[]) {
    this.lit = places;
    this.spotlight?.set(places);
    this.noteChange();
    this.map?.triggerRepaint();
  }

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.gl = gl as WebGL2RenderingContext;
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.tiles.clear();
    this.pieces = [];
    this.treePieces = [];
    this.arrived = [];
    this.initGl();

    // Fires when more of the city arrives or fades in.
    map.off("data", this.noteChange);
    map.on("data", this.noteChange);
    // Returning to a backgrounded tab can discard cached offscreen textures or
    // lose the WebGL context; recover automatically without needing a refresh.
    map.getCanvas().removeEventListener("webglcontextrestored", this.onContextRestored);
    map.getCanvas().addEventListener("webglcontextrestored", this.onContextRestored);
    document.removeEventListener("visibilitychange", this.onReturn);
    document.addEventListener("visibilitychange", this.onReturn);
    window.removeEventListener("focus", this.onReturn);
    window.addEventListener("focus", this.onReturn);

    this.worker?.terminate();
    this.worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    this.worker.onmessage = ({ data }: MessageEvent<TileReply>) => {
      this.arrived.push(data);
      map.triggerRepaint();
    };
  }

  private initGl() {
    const gl2 = this.gl;
    this.width = 0;
    this.height = 0;
    this.hasFinished = false;
    this.modelBuffers = [];
    this.building = compile(gl2, buildingVertex, buildingFragment);
    this.tree = compile(gl2, treeVertex, treeFragment);
    this.paper = compile(gl2, paperVertex, paperFragment);
    this.clouds = compile(gl2, paperVertex, cloudFragment);
    this.mesh = compile(gl2, meshVertex, modelFragment);
    this.beam = compile(gl2, beamVertex, modelFragment);
    this.spotlight = new Spotlight(gl2);
    this.spotlight.set(this.lit);
    this.noise = this.makeNoise();
    this.clear = this.makeClearShape();
    this.setUpPictures();

    this.corners = gl2.createBuffer()!;
    gl2.bindBuffer(gl2.ARRAY_BUFFER, this.corners);
    gl2.bufferData(gl2.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl2.STATIC_DRAW);
    this.emptyVao = gl2.createVertexArray()!;
    this.setUpModels();
  }

  onRemove() {
    const { gl } = this;
    this.map.off("data", this.noteChange);
    this.map.getCanvas().removeEventListener("webglcontextrestored", this.onContextRestored);
    document.removeEventListener("visibilitychange", this.onReturn);
    window.removeEventListener("focus", this.onReturn);
    this.worker.terminate();
    for (const tile of this.tiles.values()) this.forget(tile);
    this.tiles.clear();
    for (const { program } of [this.building, this.tree, this.paper, this.clouds, this.mesh, this.beam]) gl.deleteProgram(program);
    for (const texture of [this.noise, this.clear, this.mapPicture, this.colorPicture, this.facePicture, this.depth, this.finished]) {
      gl.deleteTexture(texture);
    }
    this.spotlight.remove();
    gl.deleteFramebuffer(this.framebuffer);
    gl.deleteFramebuffer(this.finishedFramebuffer);
    gl.deleteFramebuffer(this.cloudedFramebuffer);
    gl.deleteBuffer(this.corners);
    gl.deleteVertexArray(this.emptyVao);
    gl.deleteVertexArray(this.meshVao);
    gl.deleteVertexArray(this.beamVao);
    for (const buffer of this.modelBuffers) gl.deleteBuffer(buffer);
  }

  private noteChange = () => {
    this.hasFinished = false;
    this.lastChange = performance.now();
  };

  private onContextRestored = () => {
    // Old GPU objects belong to the lost context; rebuild everything fresh.
    this.tiles.clear();
    this.pieces = [];
    this.treePieces = [];
    this.arrived = [];
    this.initGl();
    this.lastChange = performance.now();
    this.map.triggerRepaint();
  };

  private onReturn = () => {
    if (document.hidden || this.gl.isContextLost()) return;
    // Clear any tile fetches that stalled while the tab was suspended.
    const now = performance.now();
    for (const [key, tile] of this.tiles) {
      if (tile.state === "loading" && now - tile.lastUsed > 15_000) this.tiles.delete(key);
    }
    this.hasFinished = false;
    this.lastChange = now;
    this.map.triggerRepaint();
  };

  render(glArg: WebGLRenderingContext | WebGL2RenderingContext, args: CustomRenderMethodInput) {
    const gl = glArg as WebGL2RenderingContext;
    if (gl.isContextLost()) return;
    if (gl !== this.gl || !gl.isProgram(this.building.program)) {
      this.gl = gl;
      this.tiles.clear();
      this.pieces = [];
      this.treePieces = [];
      this.arrived = [];
      this.initGl();
    }
    const matrix = args.defaultProjectionData.mainMatrix as ArrayLike<number>;
    const zoom = this.map.getZoom();
    this.fitPictures(gl.drawingBufferWidth, gl.drawingBufferHeight);
    const next = this.arrived.shift();
    if (next) this.receive(next);

    // Characters keep the map redrawing. As long as the view and the city stay
    // the same, only they need drawing again.
    const moved = this.lastMatrix.some((value, i) => value !== matrix[i]);
    if (moved) this.lastMatrix.set(matrix);
    const bridgesMoved = this.moveBridges(moved);
    const seconds = this.calm ? Infinity : Math.min(0.05, (performance.now() - this.lastFrame) / 1000);
    const fadeMoved = this.moveFade(seconds);
    const settled = !moved && !bridgesMoved && !fadeMoved && !this.rising && performance.now() - this.lastChange > 600 && this.map.areTilesLoaded();
    if (settled && this.hasFinished) {
      const now = performance.now();
      const cloudy = this.cloudsInView(zoom);
      const fresh = cloudy && this.cloudedAt > 0 && (this.calm || now - this.cloudedAt < CLOUD_MILLISECONDS);
      this.show(fresh ? this.cloudedFramebuffer : this.finishedFramebuffer);
      if (cloudy && !fresh) {
        this.drawClouds(matrix, zoom);
        this.keep(this.mapPicture);
        this.cloudedAt = now;
      }
      return;
    }

    // Keep what the map has drawn so far: ground, water, streets, bridges.
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.mapPicture);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, this.width, this.height);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.noise);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.viewport(0, 0, this.width, this.height);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    gl.depthRange(0, 1);
    gl.colorMask(true, true, true, true);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.moveSprings(zoom);
    if (this.buildingSpring.visible) {
      this.drawTiles(matrix, zoom);
      this.drawModels(matrix, zoom);
    }

    if (this.faded > 0) {
      const ratio = this.width / this.map.getContainer().clientWidth;
      this.spotlight.draw(moveAndScale(matrix, ORIGIN.x, ORIGIN.y, METER, METER), this.depth, this.width, this.height, METER * 512 * 2 ** zoom * ratio, ratio);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    this.drawPaper(matrix, zoom);
    gl.bindVertexArray(null);
    this.hasFinished = settled;
    if (settled) this.keep(this.finished);
    this.cloudedAt = 0;
    if (this.cloudsInView(zoom)) this.drawClouds(matrix, zoom);
  }

  /** Copies what's on the screen into a picture. */
  private keep(picture: WebGLTexture) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, picture);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, this.width, this.height);
  }

  /** Puts a kept picture back on the screen. */
  private show(kept: WebGLFramebuffer) {
    const { gl } = this;
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, kept);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, this.width, this.height, 0, 0, this.width, this.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Over most of town there are none, and nothing to draw. */
  private cloudsInView(zoom: number) {
    const { lng, lat } = this.map.getCenter();
    return insideBy(toMeters(lng, lat)) < (this.reach(zoom) / METER) * 1.2 + CLOUDS_FROM + 200;
  }

  /** From the middle of the screen to its farthest corner, on the ground. */
  private reach(zoom: number) {
    const { clientWidth, clientHeight } = this.map.getContainer();
    return Math.hypot(clientWidth, clientHeight / Math.cos((this.map.getPitch() * Math.PI) / 180)) / 2 / (512 * 2 ** zoom);
  }

  private drawClouds(matrix: ArrayLike<number>, zoom: number) {
    const { gl, clouds } = this;
    const now = performance.now();
    if (!this.calm) this.drift += (Math.min(0.25, (now - this.blownAt) / 1000) * CLOUD_SPEED) / (METER * 512 * 2 ** zoom);
    this.blownAt = now;
    gl.viewport(0, 0, this.width, this.height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    gl.colorMask(true, true, true, true);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.useProgram(clouds.program);
    this.setEdge(clouds);
    gl.bindTexture(gl.TEXTURE_2D, this.noise);
    this.setGround(clouds, matrix, zoom);
    gl.uniform3fv(clouds.at("u_cloud"), ink.cloud);
    gl.uniform3fv(clouds.at("u_cloud_shade"), ink.cloudShade);
    gl.uniform1f(clouds.at("u_meter"), METER);
    gl.uniform2f(clouds.at("u_drift"), WIND[0] * this.drift, WIND[1] * this.drift);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }

  /** Where on the ground the screen is, and how big to draw the paper's grain. */
  private setGround(program: Program, matrix: ArrayLike<number>, zoom: number) {
    const { gl } = this;
    const whole = Math.floor(zoom);
    gl.uniformMatrix3fv(program.at("u_screen_to_ground"), false, screenToGround(matrix));
    gl.uniform1f(program.at("u_ground_scale"), 512 * 2 ** whole);
    gl.uniform1f(program.at("u_zoom_step"), zoom - whole);
  }

  /** Whether the fading went any further. */
  private moveFade(seconds: number) {
    const goal = this.fading ? 1 : 0;
    if (this.faded === goal) return false;
    const step = seconds / FADE_SECONDS;
    this.faded = this.fading ? Math.min(1, this.faded + step) : Math.max(0, this.faded - step);
    this.map.triggerRepaint();
    return true;
  }

  /** Whether a drawbridge that can be seen has moved since it was drawn. */
  private moveBridges(viewMoved: boolean) {
    const bounds = this.map.getBounds();
    let changed = false;
    this.moves.forEach(({ bridge, spot }, i) => {
      const open = this.openness(bridge);
      if (open === this.opened[i] || !(viewMoved || bounds.contains(fromMeters(spot)))) return;
      this.opened[i] = open;
      changed = true;
    });
    return changed;
  }

  /** Raises and folds away whatever this zoom level calls for. */
  private moveSprings(zoom: number) {
    const now = performance.now();
    const seconds = this.calm ? Infinity : Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    const { buildingSpring, tallSpring, treeSpring } = this;
    tallSpring.wanted(zoom);
    if (buildingSpring.wanted(zoom)) {
      const pieces = this.choosePieces(now, zoom);
      if (pieces.length) this.pieces = pieces;
    }
    if (treeSpring.wanted(zoom)) this.treePieces = this.pieces.filter(({ tile }) => tile.treeCount > 0);
    // Whatever is folding away has to stay until it's gone.
    for (const { tile } of [...this.pieces, ...this.treePieces]) tile.lastUsed = now;
    this.tidy(now);

    const { lng, lat } = this.map.getCenter();
    const center = MercatorCoordinate.fromLngLat([lng, lat]);
    const middle: [number, number] = [center.x - ORIGIN.x, center.y - ORIGIN.y];
    const reach = this.reach(zoom);
    buildingSpring.update(zoom, seconds, this.pieces.length > 0, middle, reach);
    tallSpring.update(zoom, seconds, this.pieces.some(({ tile }) => tile.address.z === LAST_ZOOM), middle, reach);
    treeSpring.update(zoom, seconds, this.treePieces.length > 0, middle, reach);
    if (!buildingSpring.visible) this.pieces = [];
    if (!treeSpring.visible) this.treePieces = [];

    const age = ({ tile }: Piece) => now - (tile.shownAt ?? now);
    this.rising = !this.calm && [...this.pieces, ...this.treePieces].some((piece) => age(piece) < RISE_MILLISECONDS);
    if (this.rising || buildingSpring.moving || tallSpring.moving || treeSpring.moving || this.arrived.length) {
      this.rising = true;
      this.map.triggerRepaint();
    }
  }

  private drawTiles(matrix: ArrayLike<number>, zoom: number) {
    const { gl } = this;
    const now = performance.now();
    const ratio = this.width / this.map.getContainer().clientWidth;
    const pixelsPerMeter = METER * 512 * 2 ** zoom * ratio;
    const bearing = (this.map.getBearing() * Math.PI) / 180;

    const place = (program: Program, tile: Tile, springs: Record<string, Spring>) => {
      const { z, x, y } = tile.address;
      const size = 1 / 2 ** z / EXTENT;
      const left = x / 2 ** z;
      const top = y / 2 ** z;
      const age = this.calm ? 1 : Math.min(1, (now - (tile.shownAt ?? now)) / RISE_MILLISECONDS);
      gl.uniformMatrix4fv(program.at("u_matrix"), false, moveAndScale(matrix, left, top, size, METER / 10));
      gl.uniform3f(program.at("u_tile"), left - ORIGIN.x, top - ORIGIN.y, size);
      gl.uniform1f(program.at("u_rise"), age);
      for (const [name, { middle, reach, clock }] of Object.entries(springs)) gl.uniform4f(program.at(name), ...middle, reach, clock);
    };

    gl.useProgram(this.building.program);
    this.setEdge(this.building);
    gl.uniform2f(this.building.at("u_screen_right"), Math.cos(bearing), Math.sin(bearing));
    gl.uniform3fv(this.building.at("u_white"), ink.white);
    gl.uniform3fv(this.building.at("u_shade"), ink.shade);
    gl.uniform3fv(this.building.at("u_glass"), ink.glass);
    gl.uniform3fv(this.building.at("u_ochre"), ink.ochre);
    gl.uniform3fv(this.building.at("u_blush"), ink.blush);
    for (const { tile, quarters } of this.pieces) {
      place(this.building, tile, { u_spring: this.buildingSpring, u_tall: this.tallSpring });
      gl.uniform1i(this.building.at("u_quarters"), quarters);
      gl.bindVertexArray(tile.buildings);
      gl.drawElements(gl.TRIANGLES, tile.indexCount, gl.UNSIGNED_INT, 0);
    }

    if (this.treeSpring.visible) {
      gl.useProgram(this.tree.program);
      this.setEdge(this.tree);
      gl.uniform1f(this.tree.at("u_pixels_per_decimeter"), pixelsPerMeter / 10);
      gl.uniform2f(this.tree.at("u_viewport"), this.width, this.height);
      gl.uniform3fv(this.tree.at("u_trunk"), ink.trunk);
      for (const { tile } of this.treePieces) {
        place(this.tree, tile, { u_spring: this.treeSpring });
        gl.bindVertexArray(tile.trees);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, tile.treeCount);
      }
    }
  }

  private drawModels(matrix: ArrayLike<number>, zoom: number) {
    const { gl } = this;
    const placed = moveAndScale(matrix, ORIGIN.x, ORIGIN.y, METER, METER * this.buildingSpring.height);
    const ratio = this.width / this.map.getContainer().clientWidth;
    const bearing = (this.map.getBearing() * Math.PI) / 180;

    const still = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const moves = new Float32Array([still, ...this.moves.map(({ at }, i) => at(this.opened[i] ?? 0))].flat());

    gl.useProgram(this.mesh.program);
    gl.uniformMatrix4fv(this.mesh.at("u_moves"), false, moves);
    gl.uniformMatrix4fv(this.mesh.at("u_matrix"), false, placed);
    gl.uniform2f(this.mesh.at("u_screen_right"), Math.cos(bearing), Math.sin(bearing));
    gl.bindVertexArray(this.meshVao);
    gl.drawElements(gl.TRIANGLES, this.meshCount, gl.UNSIGNED_INT, 0);

    gl.useProgram(this.beam.program);
    gl.uniformMatrix4fv(this.beam.at("u_moves"), false, moves);
    gl.uniformMatrix4fv(this.beam.at("u_matrix"), false, placed);
    gl.uniform2f(this.beam.at("u_viewport"), this.width, this.height);
    gl.uniform1f(this.beam.at("u_pixels_per_meter"), METER * 512 * 2 ** zoom * ratio);
    gl.uniform1f(this.beam.at("u_ratio"), ratio);
    gl.bindVertexArray(this.beamVao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.beamCount);
  }

  private setUpModels() {
    const { gl } = this;
    const shapes = new Shapes();
    addBridges(shapes);
    addLandmarks(shapes);
    this.moves = shapes.moves;
    const fill = (target: number, data: AllowSharedBufferSource) => {
      const buffer = gl.createBuffer()!;
      this.modelBuffers.push(buffer);
      gl.bindBuffer(target, buffer);
      gl.bufferData(target, data, gl.STATIC_DRAW);
    };
    // Tells the graphics card how each row of numbers splits into parts.
    const describe = (first: number, sizes: number[], total: number, perShape: number) => {
      let offset = 0;
      sizes.forEach((size, i) => {
        gl.vertexAttribPointer(first + i, size, gl.FLOAT, false, total * 4, offset * 4);
        gl.enableVertexAttribArray(first + i);
        gl.vertexAttribDivisor(first + i, perShape);
        offset += size;
      });
    };

    this.meshVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.meshVao);
    fill(gl.ARRAY_BUFFER, new Float32Array(shapes.vertices));
    describe(0, [3, 3, 3, 4], MESH_FLOATS, 0);
    fill(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(shapes.indices));
    this.meshCount = shapes.indices.length;

    this.beamVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.beamVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    fill(gl.ARRAY_BUFFER, new Float32Array(shapes.beams));
    describe(1, [3, 3, 4, 3], BEAM_FLOATS, 1);
    this.beamCount = shapes.beams.length / BEAM_FLOATS;

    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  private drawPaper(matrix: ArrayLike<number>, zoom: number) {
    const { gl, paper } = this;
    const ratio = this.width / this.map.getContainer().clientWidth;
    gl.useProgram(paper.program);
    this.setEdge(paper);
    for (const [unit, name, texture] of [
      [1, "u_map", this.mapPicture],
      [2, "u_color", this.colorPicture],
      [3, "u_face", this.facePicture],
      [5, "u_lit", this.spotlight.picture],
      [6, "u_depth", this.depth],
    ] as const) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(paper.at(name), unit);
    }
    this.setGround(paper, matrix, zoom);
    gl.uniform2f(paper.at("u_pixel"), 1 / this.width, 1 / this.height);
    gl.uniform1f(paper.at("u_ratio"), ratio);
    gl.uniform1f(paper.at("u_near"), Math.min(1, Math.max(0, (zoom - 13) / 2.5)));
    gl.uniform3fv(paper.at("u_paper"), ink.paper);
    gl.uniform3fv(paper.at("u_ink"), ink.ink);
    gl.uniform3fv(paper.at("u_pencil"), ink.pencil);
    gl.uniform3fv(paper.at("u_wash"), ink.wash);
    gl.uniform1f(paper.at("u_faded"), this.faded);
    if (this.faded > 0) gl.uniformMatrix4fv(paper.at("u_foot"), false, footOf(matrix));
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** What finishedAt() in shaders.ts needs. */
  private setEdge(program: Program) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.clear);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(program.at("u_clear"), 4);
    gl.uniform4f(program.at("u_clear_bounds"), CLEAR_BOX.left - ORIGIN.x, CLEAR_BOX.top - ORIGIN.y, CLEAR_BOX.size, CLEAR_BOX.size);
    gl.uniform1i(program.at("u_noise"), 0);
  }

  // Which tiles to draw. While one is still loading, a coarser or finer one
  // that's already here stands in for it.
  private choosePieces(now: number, zoom: number): Piece[] {
    const closer = this.tallSpring.up;
    const wanted = this.map.coveringTiles({
      // Half the size asks for squares one level closer.
      tileSize: closer && zoom < LAST_ZOOM ? 256 : 512,
      minzoom: FIRST_ZOOM,
      maxzoom: closer ? LAST_ZOOM : FIRST_ZOOM,
      roundZoom: false,
    });
    // One entry for each square, however many quarters are needed: drawing it costs the same.
    const pieces = new Map<Tile, Piece>();
    // On the way out, tall buildings stay until they have folded away.
    const folding = !closer && this.tallSpring.visible ? new Set(this.pieces.filter(({ tile }) => tile.address.z === LAST_ZOOM).map(({ tile }) => tile)) : undefined;
    const use = (tile: Tile, quarters = WHOLE) => {
      tile.shownAt ??= now;
      pieces.set(tile, { tile, quarters: quarters | (pieces.get(tile)?.quarters ?? 0) });
    };
    for (const { canonical } of wanted) {
      const address = { z: canonical.z, x: canonical.x, y: canonical.y };
      const tile = this.request(address, now);
      if (folding?.size && address.z === FIRST_ZOOM) {
        for (let i = 0; i < 4; i++) {
          const child = this.tiles.get(keyOf({ z: LAST_ZOOM, x: address.x * 2 + (i & 1), y: address.y * 2 + (i >> 1) }));
          if (child && folding.has(child)) use(child);
          else if (tile?.state === "ready") use(tile, 1 << i);
        }
        continue;
      }
      if (tile?.state === "ready") {
        use(tile);
        continue;
      }
      const parent = this.tiles.get(keyOf({ z: address.z - 1, x: address.x >> 1, y: address.y >> 1 }));
      if (parent?.state === "ready") {
        use(parent, 1 << ((address.x & 1) + (address.y & 1) * 2));
        continue;
      }
      for (let i = 0; i < 4; i++) {
        const child = this.tiles.get(keyOf({ z: address.z + 1, x: address.x * 2 + (i & 1), y: address.y * 2 + (i >> 1) }));
        if (child?.state === "ready") use(child);
      }
    }
    this.fetchEarly(now, zoom);
    return [...pieces.values()];
  }

  private fetchEarly(now: number, zoom: number) {
    if (zoom >= FETCH_CLOSER_FROM && zoom < LAST_ZOOM) {
      const closer = this.map.coveringTiles({ tileSize: 256, minzoom: LAST_ZOOM, maxzoom: LAST_ZOOM, roundZoom: false });
      // Nearest first, and only about as many as will be on the screen by then.
      for (const { canonical: { z, x, y } } of closer.slice(0, Math.ceil(closer.length * 4 ** (zoom - LAST_ZOOM)) + 2)) this.request({ z, x, y }, now);
    } else if (zoom >= LAST_ZOOM && zoom < FETCH_WIDER_UNTIL) {
      const wider = this.map.coveringTiles({ tileSize: 1024, minzoom: FIRST_ZOOM, maxzoom: FIRST_ZOOM, roundZoom: false });
      for (const { canonical: { z, x, y } } of wider) this.request({ z, x, y }, now);
    }
  }

  private request(address: TileAddress, now: number): Tile | undefined {
    const key = keyOf(address);
    const known = this.tiles.get(key);
    if (known) {
      known.lastUsed = now;
      return known;
    }
    const template = this.map.getSource<VectorTileSource>(CITY)?.tiles?.[0];
    if (!template) return undefined;
    const url = template.replace("{z}", `${address.z}`).replace("{x}", `${address.x}`).replace("{y}", `${address.y}`);
    const tile: Tile = {
      address,
      state: "loading",
      lastUsed: now,
      indexCount: 0,
      treeCount: 0,
      buildings: null,
      trees: null,
      buffers: [],
    };
    this.tiles.set(key, tile);
    const square = `${address.x}-${address.y}`;
    const listUrl = (kind: string, squares: Set<string>) =>
      address.z === LAST_ZOOM && squares.has(square) ? `${this.basePath}/${kind}/${square}.bin` : undefined;
    const treesUrl = listUrl("trees", treeSquares);
    const roofsUrl = listUrl("roofs", roofSquares);
    this.worker.postMessage({ key, url, treesUrl, roofsUrl, address } satisfies TileRequest);
    return tile;
  }

  private receive({ key, shapes }: TileReply) {
    const tile = this.tiles.get(key);
    if (!tile) return;
    if (!shapes) {
      // Leave a gap for now, and retry automatically if it's still in view.
      tile.state = "failed";
      setTimeout(() => {
        if (this.tiles.get(key) === tile) {
          this.tiles.delete(key);
          this.noteChange();
          this.map.triggerRepaint();
        }
      }, 5000);
      return;
    }
    if (this.gl.isContextLost()) return;
    const { gl } = this;
    const fill = (target: number, data: AllowSharedBufferSource) => {
      const buffer = gl.createBuffer()!;
      tile.buffers.push(buffer);
      gl.bindBuffer(target, buffer);
      gl.bufferData(target, data, gl.STATIC_DRAW);
    };

    tile.buildings = gl.createVertexArray();
    gl.bindVertexArray(tile.buildings);
    fill(gl.ARRAY_BUFFER, shapes.vertices);
    gl.vertexAttribPointer(0, 2, gl.SHORT, false, VERTEX_BYTES, 0);
    gl.vertexAttribPointer(1, 4, gl.UNSIGNED_SHORT, false, VERTEX_BYTES, 4);
    gl.vertexAttribPointer(2, 2, gl.BYTE, false, VERTEX_BYTES, 12);
    gl.vertexAttribPointer(3, 2, gl.UNSIGNED_BYTE, false, VERTEX_BYTES, 14);
    gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, VERTEX_BYTES, 16);
    for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i);
    fill(gl.ELEMENT_ARRAY_BUFFER, shapes.indices);
    tile.indexCount = shapes.indices.length;

    tile.trees = gl.createVertexArray();
    gl.bindVertexArray(tile.trees);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    fill(gl.ARRAY_BUFFER, shapes.trees);
    gl.vertexAttribPointer(1, 4, gl.SHORT, false, 8, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribDivisor(1, 1);
    tile.treeCount = shapes.trees.length / 4;

    // Handing the map back exactly as it expects it.
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    tile.state = "ready";
    this.noteChange();
    this.map.triggerRepaint();
  }

  private tidy(now: number) {
    // Room for both sets of squares, so zooming out and back in doesn't build
    // them all again. Phones show fewer, and get to keep fewer.
    const { clientWidth, clientHeight } = this.map.getContainer();
    const room = Math.min(80, 28 + Math.round((clientWidth * clientHeight) / 70000));
    if (this.tiles.size <= room) return;
    const oldest = [...this.tiles].filter(([, tile]) => tile.lastUsed < now).sort((a, b) => a[1].lastUsed - b[1].lastUsed);
    for (const [key, tile] of oldest.slice(0, this.tiles.size - room)) {
      this.forget(tile);
      this.tiles.delete(key);
    }
  }

  private forget(tile: Tile) {
    this.gl.deleteVertexArray(tile.buildings);
    this.gl.deleteVertexArray(tile.trees);
    for (const buffer of tile.buffers) this.gl.deleteBuffer(buffer);
  }

  private setUpPictures() {
    const { gl } = this;
    const picture = () => {
      const texture = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return texture;
    };
    const smooth = (filter: number) => {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    };
    gl.activeTexture(gl.TEXTURE0);
    this.mapPicture = picture();
    smooth(gl.LINEAR);
    this.colorPicture = picture();
    smooth(gl.LINEAR);
    // Face numbers must never be blended with their neighbors.
    this.facePicture = picture();
    smooth(gl.NEAREST);
    this.depth = picture();
    smooth(gl.NEAREST);
    this.finished = picture();
    smooth(gl.NEAREST);
    this.framebuffer = gl.createFramebuffer()!;
    this.finishedFramebuffer = gl.createFramebuffer()!;
    this.cloudedFramebuffer = gl.createFramebuffer()!;
  }

  private fitPictures(width: number, height: number) {
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    this.hasFinished = false;
    for (const texture of [this.mapPicture, this.colorPicture, this.facePicture, this.finished]) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    gl.bindTexture(gl.TEXTURE_2D, this.depth);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, width, height, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    const before = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.colorPicture, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, this.facePicture, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.finishedFramebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.finished, 0);
    // While nothing moves, the map's own picture isn't needed, so the clouds borrow it.
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cloudedFramebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.mapPicture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, before);
  }

  // A square of random dots, always the same ones, that repeats without a seam.
  private makeNoise() {
    const { gl } = this;
    const size = 256;
    const data = new Uint8Array(size * size * 4);
    let state = 20261225;
    for (let i = 0; i < data.length; i++) {
      state = Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x9e3779b9;
      data[i] = (state >>> 11) & 255;
    }
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return texture;
  }

  private makeClearShape() {
    const { gl } = this;
    const { size, picture } = drawClear();
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, size, size, 0, gl.RED, gl.UNSIGNED_BYTE, picture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }
}

// The map's matrix, moved to (x, y) and scaled. Worked out here in full
// precision before the graphics card rounds it.
function moveAndScale(m: ArrayLike<number>, x: number, y: number, size: number, up: number) {
  const out = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    out[i] = m[i] * size;
    out[4 + i] = m[4 + i] * size;
    out[8 + i] = m[8 + i] * up;
    out[12 + i] = m[i] * x + m[4 + i] * y + m[12 + i];
  }
  return out;
}

// From anything drawn on the screen to the ground right below it, also on the
// screen. A spot on a wall and the foot of that wall come out the same.
function footOf(m: ArrayLike<number>) {
  // In meters from our own fixed spot, where the numbers are a good size.
  const near = Array.from({ length: 16 }, (_, i) => (i < 12 ? m[i] * METER : m[i - 12] * ORIGIN.x + m[i - 8] * ORIGIN.y + m[i]));
  // Gauss-Jordan, on rows of the matrix with the one that undoes it beside it.
  const rows = [0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((c) => (c < 4 ? near[c * 4 + r] : Number(c - 4 === r))));
  for (let k = 0; k < 4; k++) {
    const best = rows.slice(k).reduce((a, b) => (Math.abs(b[k]) > Math.abs(a[k]) ? b : a));
    rows.splice(rows.indexOf(best), 1);
    rows.splice(k, 0, best.map((value) => value / best[k]));
    rows.forEach((row, r) => r !== k && (rows[r] = row.map((value, c) => value - row[k] * rows[k][c])));
  }
  const foot = new Float32Array(16);
  // Back to meters, height left out, and onto the screen again.
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) foot[c * 4 + r] = [0, 1, 3].reduce((sum, k) => sum + near[k * 4 + r] * rows[k][4 + c], 0);
  return foot;
}

// From a spot on the screen back to a spot on flat ground.
function screenToGround(m: ArrayLike<number>) {
  const [a, b, c] = [m[0], m[1], m[3]];
  const [d, e, f] = [m[4], m[5], m[7]];
  const g = m[0] * ORIGIN.x + m[4] * ORIGIN.y + m[12];
  const h = m[1] * ORIGIN.x + m[5] * ORIGIN.y + m[13];
  const i = m[3] * ORIGIN.x + m[7] * ORIGIN.y + m[15];
  const inverse = [
    e * i - f * h, c * h - b * i, b * f - c * e,
    f * g - d * i, a * i - c * g, c * d - a * f,
    d * h - e * g, b * g - a * h, a * e - b * d,
  ];
  const largest = Math.max(...inverse.slice(6).map(Math.abs), Math.abs(inverse[8]));
  return new Float32Array(inverse.map((value) => value / largest));
}
