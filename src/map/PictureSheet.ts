import type { Pen } from "../people/draw/pen";

/** A size of picture, in the units it's drawn in, with (0, 0) somewhere inside. */
export type Cell = {
  left: number;
  top: number;
  width: number;
  height: number;
  /** Sheet pixels for each unit. */
  detail: number;
  /** How many there's room for. More than are ever on the screen together. */
  count: number;
};
/** Where a picture is on the sheet, from 0 to 1. */
export type Box = { u0: number; v0: number; u1: number; v1: number };

type Shelf = { cell: Cell; width: number; height: number; perRow: number; from: number; places: Map<string, number> };

// iPhones can't draw on anything bigger than this.
const LARGEST = 4096;
const EDGE = 2;

/**
 * Drawings kept on one big picture, where the graphics card can get at them.
 * Each is drawn the first time it's needed. When a shelf is full, whatever
 * hasn't been used for longest makes room.
 */
export class PictureSheet<Kind extends string> {
  readonly texture: WebGLTexture;
  private readonly shelves = {} as Record<Kind, Shelf>;
  private readonly size: [number, number];
  private readonly canvas = document.createElement("canvas");
  private readonly pen: Pen;
  private changed = false;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    cells: Record<Kind, Cell>,
  ) {
    const kinds = Object.entries(cells) as [Kind, Cell][];
    const plan = (across: number, shrink: number) => {
      let from = 0;
      for (const [kind, given] of kinds) {
        const cell = { ...given, detail: given.detail * shrink };
        const [width, height] = [Math.ceil(cell.width * cell.detail), Math.ceil(cell.height * cell.detail)];
        const perRow = Math.floor(across / width);
        this.shelves[kind] = { cell, width, height, perRow, from, places: new Map() };
        from += Math.ceil(cell.count / perRow) * height;
      }
      return from;
    };
    // A big crowd gets smaller drawings, so that everyone fits.
    let [across, shrink] = [LARGEST / 2, 1];
    let tall = plan(across, shrink);
    while (tall > across) {
      if (across < LARGEST) across = LARGEST;
      else shrink *= 0.94;
      tall = plan(across, shrink);
    }
    this.size = [across, tall];
    this.pen = this.canvas.getContext("2d")!;
    this.texture = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, across, tall, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /** The picture with this name, drawn now if it isn't there yet. */
  get(kind: Kind, name: string, draw: (pen: Pen) => void): Box {
    const { cell, width, height, perRow, from, places } = this.shelves[kind];
    let place = places.get(name);
    const known = place !== undefined;
    if (place === undefined) {
      place = places.size;
      if (places.size >= cell.count) {
        const [oldest, freed] = places.entries().next().value!;
        places.delete(oldest);
        place = freed;
      }
    }
    // Back to the end of the line.
    places.delete(name);
    places.set(name, place);
    const x = (place % perRow) * width;
    const y = from + Math.floor(place / perRow) * height;
    if (!known) this.paint(cell, width, height, x, y, draw);
    const [across, tall] = this.size;
    return { u0: x / across, v0: y / tall, u1: (x + cell.width * cell.detail) / across, v1: (y + cell.height * cell.detail) / tall };
  }

  private paint({ left, top, detail }: Cell, width: number, height: number, x: number, y: number, draw: (pen: Pen) => void) {
    const { gl, canvas, pen } = this;
    // Changing the size also clears it.
    canvas.width = width;
    canvas.height = height;
    pen.setTransform(detail, 0, 0, detail, -left * detail, -top * detail);
    draw(pen);
    // An empty edge all around, or a sliver of one picture would show beside the next.
    pen.setTransform(1, 0, 0, 1, 0, 0);
    for (const [x0, y0, w, h] of [[0, 0, width, EDGE], [0, height - EDGE, width, EDGE], [0, 0, EDGE, height], [width - EDGE, 0, EDGE, height]]) pen.clearRect(x0, y0, w, h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.changed = true;
  }

  /** Gets the smaller copies ready, for drawing things small without a shimmer. */
  finish() {
    if (!this.changed) return;
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.changed = false;
  }

  remove() {
    this.gl.deleteTexture(this.texture);
  }
}
