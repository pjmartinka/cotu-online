import earcut from "earcut";
import type { Flat } from "../ground";
import type { Lit } from "../PlacesOfNote";
import { type Program, compile } from "./compile";

const FLOATS = 5;
const SKY = 300; // Meters, over the top of anything.
const AROUND = 32;
const LEAST = 34; // Pixels. Patches never reach less far than this, or they'd be gone from far away.

// Works out which parts of the screen belong to certain places. A column stands
// on each outline, up past the roof. Looking along any line of sight, whatever
// is drawn inside a column has one more of its fronts before it than backs. So
// this counts both, and the paper step compares them. That goes for hand-made
// models too, whatever their shape.
//
// The ground around them works like metaballs: every place pulls color in, less
// and less farther out, and it all adds up. Wherever that comes to enough, the
// ground keeps its color, so patches that are close reach out and melt together.
const vertex = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_spot;
layout(location = 1) in vec2 a_out; // which way is out
layout(location = 2) in float a_up; // for a circle, how far it reaches, with nothing in the middle
uniform mat4 u_matrix;
uniform bool u_circle;
uniform float u_wider; // meters
uniform float u_least;
out vec2 v_out;
void main() {
  vec2 spot = a_spot + a_out * (u_circle ? max(a_up, u_least) : u_wider);
  v_out = a_out;
  gl_Position = u_matrix * vec4(spot, u_circle ? 0.0 : a_up, 1.0);
}
`;

const fragment = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_out;
uniform bool u_circle;
out vec4 out_count;
void main() {
  float left = max(0.0, 1.0 - dot(v_out, v_out));
  out_count = u_circle ? vec4(0.0, 0.0, left * left, 0.0) : gl_FrontFacing ? vec4(${(1 / 15).toFixed(5)}, 0.0, 0.0, 0.0) : vec4(0.0, ${(1 / 15).toFixed(5)}, 0.0, 0.0);
}
`;

/** Marks where the places that keep their color are on the screen. */
export class Spotlight {
  /** Fronts, backs, and how much color the ground there pulls in. */
  readonly picture: WebGLTexture;
  private readonly program: Program;
  private readonly framebuffer: WebGLFramebuffer;
  private readonly parts: { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; count: number }[];
  private size = "";

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.program = compile(gl, vertex, fragment);
    this.framebuffer = gl.createFramebuffer()!;
    this.picture = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.picture);
    for (const [name, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
    this.parts = [0, 1].map(() => {
      const [vao, buffer] = [gl.createVertexArray()!, gl.createBuffer()!];
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      [2, 2, 1].reduce((offset, size, i) => {
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS * 4, offset * 4);
        gl.enableVertexAttribArray(i);
        return offset + size;
      }, 0);
      return { vao, buffer, count: 0 };
    });
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  set(places: Lit[]) {
    const { gl } = this;
    [places.flatMap(({ rings }) => rings.flatMap(column)), places.flatMap(circle)].forEach((data, i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.parts[i].buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      this.parts[i].count = data.length / FLOATS;
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  /** Needs the depth of everything already drawn, and leaves it alone. */
  draw(matrix: Float32Array, depth: WebGLTexture, width: number, height: number, pixelsPerMeter: number, ratio: number) {
    const { gl, program, parts: [columns, circles] } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    // Only takes up room once it's needed.
    if (this.size !== `${width} ${height}`) {
      this.size = `${width} ${height}`;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.picture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.picture, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    }
    gl.depthMask(false);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program.program);
    gl.uniformMatrix4fv(program.at("u_matrix"), false, matrix);
    // Far enough out that a wall is never right at the edge of its own column.
    gl.uniform1f(program.at("u_wider"), Math.max(0.6, 1 / pixelsPerMeter));
    gl.uniform1f(program.at("u_least"), (LEAST * ratio) / pixelsPerMeter);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1i(program.at("u_circle"), 0);
    gl.bindVertexArray(columns.vao);
    gl.drawArrays(gl.TRIANGLES, 0, columns.count);
    gl.disable(gl.DEPTH_TEST);
    gl.uniform1i(program.at("u_circle"), 1);
    gl.bindVertexArray(circles.vao);
    gl.drawArrays(gl.TRIANGLES, 0, circles.count);
    gl.disable(gl.BLEND);
  }

  remove() {
    const { gl } = this;
    gl.deleteProgram(this.program.program);
    gl.deleteFramebuffer(this.framebuffer);
    gl.deleteTexture(this.picture);
    for (const { vao, buffer } of this.parts) {
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(buffer);
    }
  }
}

const areaOf = (ring: Flat[]) => ring.reduce((sum, [x, y], i) => sum + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0);

/** Walls and a lid, all facing out. It doesn't need a floor, since nothing is drawn below ground. */
function column(outline: Flat[]): number[] {
  // Every corner once, always going around the same way.
  const ring = outline.filter(([x, y], i) => Math.hypot(x - outline[(i + 1) % outline.length][0], y - outline[(i + 1) % outline.length][1]) > 0.05);
  if (ring.length < 3) return [];
  if (areaOf(ring) < 0) ring.reverse();
  const away = ring.map(([x, y], i) => {
    const [[ax, ay], [bx, by]] = [ring[(i + ring.length - 1) % ring.length], ring[(i + 1) % ring.length]];
    const [before, after] = [Math.hypot(x - ax, y - ay), Math.hypot(bx - x, by - y)];
    const [nx, ny] = [(y - ay) / before + (by - y) / after, -(x - ax) / before - (bx - x) / after];
    const long = Math.hypot(nx, ny);
    if (long < 0.01) return [0, 0];
    // Farther out at a corner, but never far off at a sharp one.
    const stretch = Math.min(2, 2 / long) / long;
    return [nx * stretch, ny * stretch];
  });
  const at = (i: number, up: number) => [...ring[i % ring.length], ...away[i % ring.length], up];
  const walls = ring.flatMap((_, i) => [...at(i, -3), ...at(i, SKY), ...at(i + 1, SKY), ...at(i, -3), ...at(i + 1, SKY), ...at(i + 1, -3)]);
  const triangles = earcut(ring.flat());
  const lid: number[] = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = triangles.slice(i, i + 3);
    const order = areaOf([ring[a], ring[b], ring[c]]) > 0 ? [a, c, b] : [a, b, c];
    lid.push(...order.flatMap((corner) => at(corner, SKY)));
  }
  return [...walls, ...lid];
}

function circle({ at, reach }: Lit): number[] {
  const rim = (i: number) => [...at, Math.cos((i / AROUND) * Math.PI * 2), Math.sin((i / AROUND) * Math.PI * 2), reach];
  return Array.from({ length: AROUND }, (_, i) => [...at, 0, 0, reach, ...rim(i), ...rim(i + 1)]).flat();
}
