import { type Program, compile } from "./sketch/compile";
import type { Box, PictureSheet } from "./PictureSheet";
import type { View } from "./View";

/** The drawn city, which these go in front of or behind. */
export type City = {
  /** How far away everything in it is. */
  readonly depth: WebGLTexture;
  /** How faded it is, from 0 to 1, so that a few places stand out. */
  readonly faded: number;
};

const FLOATS = 7;

const vertex = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec3 a_position;
layout(location = 1) in vec2 a_picture;
layout(location = 2) in vec2 a_show; // how solid, and how much a building in front hides it
out vec2 v_picture;
out vec2 v_show;
void main() {
  gl_Position = vec4(a_position, 1.0);
  v_picture = a_picture;
  v_show = a_show;
}
`;

const fragment = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_picture;
in vec2 v_show;
uniform sampler2D u_pictures;
uniform highp sampler2D u_depth; // how far away the drawn city is
uniform float u_faded;
uniform float u_solid;
out vec4 out_color;
void main() {
  float city = texelFetch(u_depth, ivec2(gl_FragCoord.xy), 0).r;
  float seen = city <= gl_FragCoord.z ? 1.0 - v_show.y : 1.0;
  out_color = texture(u_pictures, v_picture) * v_show.x * seen;
  out_color.rgb = mix(out_color.rgb, vec3(dot(out_color.rgb, vec3(0.3, 0.5, 0.2))), u_faded * 0.75);
  out_color *= (1.0 - u_faded * 0.55) * u_solid;
}
`;

export type Corners = [x: number, y: number][];
export type Show = {
  /** The same all over, or by how far down the screen each part is. */
  depth: number | ((screenY: number) => number);
  /** 0 can't be seen, 1 is solid. */
  solid?: number;
  /** How much a building in front hides it. */
  hides?: number;
  flip?: boolean;
};

/** Puts pictures from a sheet onto the screen, behind any buildings in front of them. */
export class Quads {
  private readonly program: Program;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  private data: number[] = [];

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly city: City,
  ) {
    this.program = compile(gl, vertex, fragment);
    this.buffer = gl.createBuffer()!;
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    [3, 2, 2].reduce((offset, size, i) => {
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS * 4, offset * 4);
      gl.enableVertexAttribArray(i);
      return offset + size;
    }, 0);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  /** Corners go around from the top left, in screen pixels. */
  add(view: View, { u0, v0, u1, v1 }: Box, corners: Corners, { depth, solid = 1, hides = 1, flip = false }: Show) {
    const [left, right] = flip ? [u1, u0] : [u0, u1];
    const pictures = [[left, v0], [right, v0], [right, v1], [left, v1]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const [x, y] = corners[k];
      this.data.push((x / view.width) * 2 - 1, 1 - (y / view.height) * 2, typeof depth === "number" ? depth : depth(y), ...pictures[k], solid, hides);
    }
  }

  /** The same, for an upright rectangle. */
  addBox(view: View, box: Box, x0: number, y0: number, x1: number, y1: number, show: Show) {
    this.add(view, box, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], show);
  }

  /** Draws everything added since last time, in that order. It fades along with the city, unless told how solid to be. */
  draw(sheet: PictureSheet<string>, solid?: number) {
    const { gl, program } = this;
    sheet.finish();
    gl.useProgram(program.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sheet.texture);
    gl.uniform1i(program.at("u_pictures"), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.city.depth);
    gl.uniform1i(program.at("u_depth"), 1);
    gl.uniform1f(program.at("u_faded"), solid === undefined ? this.city.faded : 0);
    gl.uniform1f(program.at("u_solid"), solid ?? 1);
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
    this.data = [];
  }

  remove() {
    const { gl } = this;
    gl.deleteProgram(this.program.program);
    gl.deleteBuffer(this.buffer);
    gl.deleteVertexArray(this.vao);
  }
}
