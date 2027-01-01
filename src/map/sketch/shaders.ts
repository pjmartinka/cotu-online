// The drawing happens in two steps.
//
// 1. Buildings and trees are painted to two hidden pictures: one holds their
//    color and inner pencil marks, the other gives every flat face its own
//    number.
// 2. The "paper" step looks at the whole screen at once. Wherever the face
//    number or the ground color changes, it puts a wobbly pencil line, and it
//    adds paper grain, crayon strokes and loose watercolor.
//
// Everything is tied to positions on the ground, not on the screen, so the
// marks stay put when you move the map.

import { rgb } from "../palette";
import foliage from "./foliage.json";
import { windowKinds } from "./models/Shapes";
import { DEFAULT_HEIGHT_METERS, EXTENT } from "./buildTile";
import { RISE, SCATTER, SPREAD } from "./Spring";

const vec3 = (color: string) => `vec3(${rgb(color).map((part) => part.toFixed(3))})`;
const colorList = (which: "light" | "dark") => `vec3[16](${foliage.map((kind) => vec3(kind[which]))})`;

// How clear of clouds a spot on the ground is, from 0 to 1, and how finished the
// drawing is there. Its color ends just before the clouds, in ragged brush strokes.
const finished = /* glsl */ `
uniform sampler2D u_noise;
uniform sampler2D u_clear;      // white where it's clear, black under the clouds, soft edge
uniform vec4 u_clear_bounds;    // left, top, width, height on the ground

float clearAt(vec2 ground) {
  return textureLod(u_clear, (ground - u_clear_bounds.xy) / u_clear_bounds.zw, 0.0).r;
}

float finishedAt(vec2 ground) {
  vec2 q = ground * 180.0;
  float ragged = textureLod(u_noise, q, 0.0).r * 0.6 + textureLod(u_noise, q * 4.7, 0.0).g * 0.4;
  return smoothstep(0.0, 0.45, clearAt(ground) + (ragged - 0.5) * 0.3);
}
`;

// How much of its height something has while it springs up. See Spring.ts.
const springing = /* glsl */ `
// Each spring is where it spreads from, how far to the edge of the screen, and its clock.
uniform float u_rise; // 0 to 1, for a square of the map that has only just arrived

float springy(float progress) {
  float left = clamp(progress, 0.0, 1.0) - 1.0;
  return 1.0 + 2.4 * left * left * left + 1.4 * left * left;
}

float springAt(vec4 spring, vec2 ground, float later) {
  float wait = min(1.0, distance(ground, spring.xy) / spring.z) * ${SPREAD.toFixed(2)} + later * ${SCATTER.toFixed(2)};
  return springy((spring.w - wait) / ${RISE.toFixed(2)});
}
`;

const windowGrid = /* glsl */ `
// A grid of windows. "size" is one window with its wall, "open" how much of it is glass.
float windows(vec2 wall, vec2 size, vec2 open) {
  vec2 cell = wall / size;
  vec2 inCell = abs(fract(cell) - 0.5) * 2.0;
  vec2 soft = fwidth(cell) * 1.6;
  vec2 glass = 1.0 - smoothstep(open - soft, open + soft, inCell);
  float clear = smoothstep(2.0, 4.0, 1.0 / max(fwidth(cell.x), fwidth(cell.y)));
  // Too small to draw one by one, the windows blend into an even tint.
  return mix(open.x * open.y, glass.x * glass.y, clear);
}
`;

export const buildingVertex = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_position;
layout(location = 1) in vec4 a_measures; // height, along, top, face
layout(location = 2) in vec4 a_facing;   // normal x, y
layout(location = 3) in vec2 a_seed;     // random seed, look
layout(location = 4) in vec4 a_real;     // real color, if known
uniform mat4 u_matrix;
uniform vec3 u_tile; // ground position of the tile corner, and size of one unit
uniform vec4 u_spring;
uniform vec4 u_tall; // the same, for whatever is taller than LOW
out vec2 v_position;
out vec2 v_wall; // along, up, in meters
out float v_finished;
flat out float v_face;
flat out float v_top;
flat out float v_seed;
flat out float v_look;
flat out vec4 v_real;
out float v_grown;
flat out vec2 v_normal;
${finished}
${springing}
void main() {
  vec2 ground = u_tile.xy + a_position * u_tile.z;
  v_grown = springAt(u_spring, ground, 0.0);
  const float LOW = ${(DEFAULT_HEIGHT_METERS * 10).toFixed(1)};
  float height = min(a_measures.x, LOW) * v_grown + max(a_measures.x - LOW, 0.0) * springAt(u_tall, ground, 0.0) * springy(u_rise);
  gl_Position = u_matrix * vec4(a_position, height, 1.0);
  // Where the walls or roofs of two buildings lie in the same place, one is
  // always a hair closer. Otherwise they'd flicker through each other.
  gl_Position.z += mod(a_seed.x * 7.0 + a_measures.z, 16.0) * 1e-6 * gl_Position.w;
  v_position = a_position;
  v_wall = vec2(a_measures.y, a_measures.x) * 0.1;
  v_top = a_measures.z * 0.1;
  v_face = a_measures.w;
  v_seed = a_seed.x / 255.0;
  v_look = a_seed.y;
  v_real = a_real;
  v_normal = a_facing.xy;
  v_finished = finishedAt(ground);
}
`;

export const buildingFragment = /* glsl */ `#version 300 es
precision highp float;
precision highp int; // Phones may otherwise cut whole numbers short, and random() needs all of them.
in vec2 v_position;
in vec2 v_wall;
in float v_finished;
flat in float v_face;
flat in float v_top;
flat in float v_seed;
flat in float v_look;
flat in vec4 v_real;
in float v_grown;
flat in vec2 v_normal;
uniform int u_quarters; // which quarters of the square to draw, one bit each
uniform vec2 u_screen_right; // which way on the ground is right on the screen
uniform sampler2D u_noise;
uniform vec3 u_white;
uniform vec3 u_shade;
uniform vec3 u_glass;
uniform vec3 u_ochre;
uniform vec3 u_blush;
layout(location = 0) out vec4 out_color; // color, and how dark the pencil is
layout(location = 1) out vec4 out_face;  // face number, finished, 1

// In whole numbers, so every graphics card gives a building the same colors.
float random(float n) {
  uint h = uint(v_seed * 255.0 + 0.5) * 0x9e3779b1u ^ uint(n) * 0x85ebca6bu;
  h = (h ^ (h >> 15)) * 0x2c1b3c6du;
  h = (h ^ (h >> 12)) * 0x297a2d39u;
  return float((h ^ (h >> 15)) & 0xffffu) / 65535.0;
}

// A pencil line wherever "value" crosses a multiple of "every". It fades out
// before lines get so close together that they would turn into gray mush.
float ruled(float value, float every, float weight) {
  float perPixel = fwidth(value);
  float d = abs(fract(value / every + 0.5) - 0.5) * every;
  float line = 1.0 - smoothstep(weight * 0.4, weight * 0.4 + 1.0, d / perPixel);
  return line * smoothstep(2.6, 5.5, every / perPixel);
}

// Breaks lines up so they look drawn by hand.
float pressure(vec2 at) {
  return smoothstep(0.28, 0.62, texture(u_noise, at).b);
}

// A soft-edged band: 1 between "from" and "to".
float band(float value, float from, float to) {
  float soft = fwidth(value) * 0.7;
  return smoothstep(from - soft, from + soft, value) * (1.0 - smoothstep(to - soft, to + soft, value));
}

${windowGrid}
// The same with the softness given, for values that jump.
float strip(float value, float from, float to, float soft) {
  return smoothstep(from - soft, from + soft, value) * (1.0 - smoothstep(to - soft, to + soft, value));
}

// Walls of particular landmarks. Changes the color and returns the pencil marks.
float facade(float along, float up, inout vec3 color) {
  if (v_look < 1.5) {
    // Big Pink: rosy stone and rosy glass, in long even rows, fewer than there really are.
    color = mix(vec3(0.97, 0.75, 0.73), vec3(0.67, 0.41, 0.46), windows(vec2(along, up), vec2(4.8, 5.2), vec2(0.88, 0.48)));
    // On the narrow side the top is all bronze glass, coming down in three big steps.
    float depth = along < 12.0 ? 62.0 : along < 25.0 ? 44.0 : 18.0;
    float below = up - (v_top - depth);
    float edge = min(abs(below), along < 18.5 ? abs(along - 12.0) + max(0.0, v_top - 62.0 - up) + max(0.0, up - v_top + 44.0)
                                              : abs(along - 25.0) + max(0.0, v_top - 44.0 - up) + max(0.0, up - v_top + 18.0));
    float narrow = step(0.7, normalize(v_normal).x);
    float glass = narrow * step(0.0, below);
    color = mix(color, mix(vec3(0.72, 0.47, 0.44), vec3(0.52, 0.33, 0.34), windows(vec2(along, up), vec2(1.7, 3.8), vec2(0.8, 0.8))), glass);
    color = mix(color, vec3(1.0, 0.90, 0.87), narrow * (1.0 - smoothstep(0.7, 1.3, edge)));
    return 0.0;
  }
  if (v_look < 2.5) {
    // The Portland Building: teal base, cream walls with tiny square windows,
    // and in the middle a dark glass panel, two brick-red pilasters and a keystone.
    const vec3 cream = vec3(0.98, 0.93, 0.80);
    const vec3 teal = vec3(0.36, 0.62, 0.62);
    const vec3 brick = vec3(0.76, 0.40, 0.31);
    const vec3 glass = vec3(0.33, 0.38, 0.47);
    float across = abs(along - 30.0);
    color = mix(cream, glass, windows(vec2(along, up), vec2(3.9, 3.9), vec2(0.36, 0.36)));
    color = mix(color, glass, band(across, -1.0, 15.0) * band(up, 14.0, 52.0));
    color = mix(color, brick, band(across, 5.0, 12.0) * band(up, 14.0, 46.0));
    float flutes = ruled(along, 1.75, 0.7) * band(across, 5.0, 12.0) * band(up, 14.0, 45.0);
    color = mix(color, brick, band(across, -1.0, 11.0 + (up - 46.0) * 0.55) * band(up, 46.0, 60.0));
    color = mix(color, cream, band(across, 4.0, 13.0) * band(up, 45.0, 47.5));
    // The base steps back as it goes up.
    float base = max(band(up, -1.0, 7.0), max(band(up, 7.0, 10.5) * band(across, -1.0, 27.0), band(up, 10.5, 14.0) * band(across, -1.0, 24.0)));
    color = mix(color, teal, base);
    return max(flutes * 0.5, base * ruled(up, 3.5, 0.6) * 0.5);
  }
  if (v_look < 3.5) {
    // Wells Fargo Center: white marble stripes running straight up.
    color = mix(vec3(0.99), vec3(0.45, 0.47, 0.53), windows(vec2(along, up), vec2(3.0, 200.0), vec2(0.45, 0.93)));
    return ruled(up, v_top, 0.8) * 0.5;
  }
  if (v_look < 4.5) {
    // KOIN Center: warm brick with pale trim.
    color = mix(vec3(0.84, 0.53, 0.40), vec3(0.45, 0.33, 0.36), windows(vec2(along, up), vec2(3.6, 3.8), vec2(0.42, 0.5)));
    color = mix(color, vec3(0.97, 0.90, 0.80), band(fract(up / 19.0) * 19.0, 0.0, 1.3));
    return 0.0;
  }
  if (v_look < 6.5) {
    // Bands: rows of dark windows between floors of the building's own color.
    color = mix(color, color * vec3(0.44, 0.47, 0.55), windows(vec2(along, up), vec2(5.0, 4.8), vec2(0.88, 0.46)));
    return 0.0;
  }
  if (v_look < 7.5) {
    // Fins: tall white ribs that jump sideways every few floors.
    float story = floor(up / 11.5);
    float shift = fract(sin(story * 12.9) * 43.7) * 5.0;
    vec3 glass = color * vec3(0.50, 0.60, 0.68);
    color = mix(color, glass, windows(vec2(along + shift, up), vec2(5.2, 11.5), vec2(0.62, 0.93)));
    return ruled(up, 11.5, 0.6) * 0.3;
  }
  if (v_look < 8.5) {
    // Glass: panes in the building's color, pale floors, and a few lights on.
    vec2 pane = floor(vec2(along / 4.4, up / 4.6));
    float lit = step(0.86, fract(sin(dot(pane, vec2(12.9, 78.2)) + v_seed * 9.0) * 4375.8));
    vec3 glass = mix(color * 0.86, vec3(1.0, 0.90, 0.62), lit * 0.55);
    color = mix(mix(color, vec3(1.0), 0.72), glass, windows(vec2(along, up), vec2(4.4, 4.6), vec2(0.9, 0.72)));
    return 0.0;
  }
  if (v_look > 10.5) {
    // The dark red one: long dark windows, a plain band and a green sign on top, and columns below.
    vec3 pane = vec3(0.17, 0.17, 0.25);
    float glass = windows(vec2(along - 0.6, up - 8.0), vec2(6.6, 4.9), vec2(0.86, 0.46)) * band(up, 8.0, v_top - 6.5);
    glass = max(glass, windows(vec2(along - 0.6, up), vec2(5.0, 15.0), vec2(0.62, 0.9)) * band(up, -1.0, 6.5));
    color = mix(color, pane, glass);
    color = mix(color, vec3(0.16, 0.55, 0.46), band(along, 2.2, 5.6) * band(up, v_top - 5.2, v_top - 1.8));
    return 0.0;
  }
  if (v_look > 9.5) {
    // The courthouse: white stone and dark glass in strips of every width, shuffled every few floors.
    float soft = fwidth(along) * 0.7;
    bool river = normalize(v_normal).x > 0.7;
    float x = river ? along : along * 1.45;
    float softer = river ? soft : soft * 1.45;
    float tier = floor((up - 10.0) / 12.0);
    float rise = up - 10.0 - tier * 12.0;
    x += fract(sin(tier * 12.9 + 1.0) * 43.7) * 6.6;
    float bay = floor(x / 6.6);
    x -= bay * 6.6;
    float pick = fract(sin(bay * 78.2 + tier * 37.7) * 437.6);
    float glass = pick < 0.36 ? strip(x, 0.8, 5.7, softer)
                : pick < 0.62 ? max(strip(x, 0.8, 3.7, softer), strip(x, 4.7, 5.6, softer))
                : pick < 0.84 ? max(strip(x, 0.9, 1.9, softer), strip(x, 3.0, 5.7, softer))
                              : max(strip(x, 0.9, 2.5, softer), strip(x, 3.8, 5.4, softer));
    float upright = fwidth(up) * 0.7;
    glass *= strip(rise, 0.7, 11.3, upright) * step(up, v_top - 1.5);
    // Plain stone at the far end of the short side.
    glass *= river ? 1.0 : 1.0 - smoothstep(27.0 - soft, 27.0 + soft, along);
    float slab = strip(fract(up / 4.0) * 4.0, 0.0, 1.0, upright);
    vec3 pane = mix(vec3(0.24, 0.31, 0.38), vec3(0.40, 0.49, 0.56), slab * 0.7);
    if (river) {
      // One huge window over the street, and balconies stacked up the corner.
      float around = strip(along, 0.5, 26.0, soft) * strip(up, 10.0, 23.5, upright);
      glass = mix(glass, strip(along, 2.5, 24.0, soft) * strip(up, 12.5, 21.5, upright), around);
      float corner = strip(along, 55.5, 60.2, soft) * strip(up, 12.0, v_top - 1.5, upright);
      glass = mix(glass, 1.0, corner);
      pane = mix(pane, mix(pane * 0.8, vec3(1.0, 0.96, 0.84), strip(fract(up / 4.0) * 4.0, 0.0, 1.5, upright)), corner);
    }
    color = mix(color, pane, glass);
    return strip(rise, -0.25, 0.25, upright) * 0.35;
  }
  // School: brick, tall windows and a pale trim along the top.
  color = mix(color, vec3(0.42, 0.45, 0.52), windows(vec2(along, up - 0.6), vec2(4.6, v_top / 3.0), vec2(0.62, 0.55)));
  color = mix(color, vec3(0.98, 0.93, 0.84), band(up, v_top - 1.6, v_top + 1.0));
  return 0.0;
}

// Walls of a house: siding, and small windows with pale frames. Changes the
// color and returns the pencil marks.
float house(float along, float up, float style, inout vec3 color) {
  // A church has one row of tall ones.
  bool church = v_look > 90.5;
  vec2 room = church ? vec2(4.2, max(v_top, 3.0)) : vec2(2.7, 2.6);
  vec2 cell = floor(vec2(along, up) / room);
  vec2 off = abs(vec2(along, up) - (cell + vec2(0.5, 0.56)) * room);
  // Whole windows only, with a few left out.
  float shown = step((cell.y + 1.0) * room.y, v_top + 0.35) * step(church ? 0.0 : 0.3, texture(u_noise, (cell + 0.5) / 256.0 + v_seed).r);
  float soft = fwidth(up) * 0.8;
  float narrow = style < 0.5 ? 0.42 : 0.62;
  float pane = max(off.x - narrow, off.y - (church ? room.y * 0.3 : 0.62));
  float frame = shown * (1.0 - smoothstep(0.2 - soft, 0.2 + soft, pane));
  float glass = shown * (1.0 - smoothstep(-soft, soft, pane));
  // One bar across the middle, like a sash.
  glass *= smoothstep(0.03, 0.03 + soft, off.y);
  float siding = style < 0.7 ? ruled(up, 0.36, 0.4) * 0.22
                             : ruled(up, 0.6, 0.4) * pressure(vec2(along / 9.0, up / 7.0)) * 0.3;
  color = mix(color, vec3(1.0), frame);
  color = mix(color, vec3(0.50, 0.55, 0.64), glass * 0.85);
  return siding * (1.0 - frame);
}

void main() {
  const float HALF = ${(EXTENT / 2).toFixed(1)};
  int quarter = int(v_position.x >= HALF) + 2 * int(v_position.y >= HALF);
  if (min(v_position.x, v_position.y) < 0.0 || max(v_position.x, v_position.y) >= HALF * 2.0 ||
      (u_quarters >> quarter & 1) == 0 || v_grown < 0.02) discard;

  bool roof = dot(v_normal, v_normal) < 0.01;
  bool tall = v_top > 45.0;
  float style = random(1.0);
  vec3 color = u_white;
  float ink = 0.0;

  // A few buildings get a color wash; the rest stay paper white.
  vec3 wash = u_white;
  float pick = random(2.0);
  if (tall && pick < 0.4) wash = u_glass;
  else if (pick < 0.07) wash = u_ochre;
  else if (pick < 0.13) wash = u_blush;
  else if (pick < 0.16) wash = u_glass;
  // Houses come in all the colors of a paint store. Churches stay as they are.
  if (v_look > 89.5 && v_look < 90.5) {
    const vec3 paints[10] = vec3[](vec3(0.99, 0.98, 0.95), vec3(0.66, 0.77, 0.86), vec3(0.71, 0.80, 0.66), vec3(0.93, 0.63, 0.54), vec3(0.98, 0.84, 0.51),
                                   vec3(0.80, 0.72, 0.86), vec3(0.55, 0.75, 0.74), vec3(0.95, 0.75, 0.77), vec3(0.80, 0.81, 0.83), vec3(0.87, 0.76, 0.62));
    wash = paints[int(random(6.0) * 9.99)];
  }
  // Where the real color is on record, use it, a little faded like old ink.
  if (v_real.a > 0.5) wash = mix(vec3(1.0), v_real.rgb, 0.8) * 0.97 + 0.03;

  if (v_look > 99.5) {
    // Shingles: mostly grays and browns, some mossy, some red.
    float kind = random(5.0);
    vec3 shingle = kind < 0.34 ? vec3(0.74, 0.75, 0.79) : kind < 0.58 ? vec3(0.83, 0.73, 0.63)
                 : kind < 0.74 ? vec3(0.76, 0.80, 0.65) : kind < 0.88 ? vec3(0.87, 0.63, 0.54) : vec3(0.86, 0.85, 0.83);
    float shade = smoothstep(-0.6, 0.9, dot(normalize(v_normal), u_screen_right));
    color = mix(shingle * 1.08, shingle * 0.84, shade);
    ink = ruled(v_wall.y, 0.55, 0.4) * pressure(v_position / 40.0) * 0.26;
  } else if (roof) {
    color = mix(u_white, wash, tall ? 0.0 : 0.75);
    if (random(3.0) < 0.22) {
      ink = ruled(v_position.x + v_position.y * 0.6, 5.0, 0.6) * 0.35 * pressure(v_position / 90.0);
    }
  } else {
    float shade = smoothstep(-0.25, 0.35, dot(normalize(v_normal), u_screen_right));
    color = mix(u_white, wash, 0.9);
    color = mix(color, color * u_shade, shade);

    float along = v_wall.x;
    float up = v_wall.y;
    // Lines wander a little instead of being ruler straight.
    float drift = (texture(u_noise, vec2(along / 160.0, v_seed)).g - 0.5) * 0.9;
    float floorHeight = tall ? 3.9 : 3.3;
    float level = floor((up + drift) / floorHeight);
    float floors = ruled(up + drift, floorHeight, 0.7) * pressure(vec2(along / 70.0, level * 0.137 + v_seed));

    if (style < 0.42) {
      ink = floors * 0.8;
    } else if (style < 0.66) {
      // Rows of windows, some left out.
      vec2 cell = vec2(along / 3.2, (up + drift) / floorHeight);
      vec2 inCell = fract(cell);
      float shown = step(0.25, texture(u_noise, (floor(cell) + 0.5) / 256.0 + v_seed).r);
      vec2 soft = fwidth(cell) * 0.8;
      vec2 box = smoothstep(vec2(0.24, 0.26) - soft, vec2(0.24, 0.26) + soft, inCell) *
                 (1.0 - smoothstep(vec2(0.72, 0.74) - soft, vec2(0.72, 0.74) + soft, inCell));
      ink = box.x * box.y * shown * 0.62 * smoothstep(3.0, 6.0, 1.0 / max(fwidth(cell.x), fwidth(cell.y)));
      ink *= step(1.0, up);
    } else if (style < 0.84) {
      ink = max(ruled(along + drift, 2.4, 0.6) * pressure(vec2(floor(along / 2.4) * 0.173, up / 90.0)) * 0.65,
                ruled(up + drift, floorHeight * 4.0, 0.8) * 0.6);
    } else {
      // Only a hint: a few short strokes near the top.
      ink = floors * smoothstep(0.45, 0.95, up / v_top) * 0.7;
    }
    if (v_look > 89.5) {
      ink = house(along, up + drift * 0.15, style, color);
    } else if (v_look > 0.5) {
      color = wash;
      ink = facade(along, up, color);
      color = mix(color, color * u_shade, shade);
    }
    // Darker faces get extra diagonal hatching.
    float stroke = v_look > 89.5 ? 0.95 : 1.9;
    ink = max(ink, shade * (v_look > 89.5 ? 0.24 : 0.4) * ruled(along + up * 0.9, stroke, 0.6) * pressure(vec2(along + up, along - up) / 60.0));
  }

  out_color = vec4(color, ink);
  float face = floor(v_face + 0.5);
  out_face = vec4(mod(face, 256.0) / 255.0, floor(face / 256.0) / 255.0, v_finished, 1.0);
}
`;

export const treeVertex = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_corner;
layout(location = 1) in vec4 a_tree; // x, y, height, seed plus 256 times color
uniform mat4 u_matrix;
uniform vec3 u_tile;
uniform vec4 u_spring;
uniform float u_pixels_per_decimeter;
uniform vec2 u_viewport;
out vec2 v_corner;
flat out float v_seed;
flat out float v_conifer;
flat out vec3 v_light;
flat out vec3 v_dark;
flat out float v_finished;
flat out float v_face;
const vec3 lights[16] = ${colorList("light")};
const vec3 darks[16] = ${colorList("dark")};
${finished}
${springing}
void main() {
  v_corner = a_corner;
  int color = int(a_tree.w) / 256;
  v_conifer = step(12.0, float(color));
  v_seed = mod(a_tree.w, 256.0) / 255.0;
  v_light = lights[color];
  v_dark = darks[color];
  // Trees of one kind don't all turn on the same day.
  float late = fract(v_seed * 29.0) * 0.6 * (1.0 - v_conifer) * step(4.0, float(color)) * (color == 8 ? 0.2 : 1.0);
  v_light = mix(v_light, lights[1], late * late * 2.0);
  v_dark = mix(v_dark, darks[1], late * late * 2.0);
  vec2 ground = u_tile.xy + a_tree.xy * u_tile.z;
  v_finished = finishedAt(ground);
  v_face = 1.0 + mod(a_tree.x * 37.0 + a_tree.y * 101.0 + a_tree.w, 65534.0);
  // Trees thin out towards the unfinished parts.
  float there = step(v_seed * 0.85 + 0.1, v_finished) * springAt(u_spring, ground, fract(v_seed * 13.0)) * springy(u_rise);
  float size = a_tree.z * there;
  // Leafy trees are round and conifers tall and narrow.
  gl_Position = u_matrix * vec4(a_tree.xy, size * mix(0.5, 0.48, v_conifer), 1.0);
  gl_Position.xy += a_corner * mix(vec2(0.42, 0.46), vec2(0.2, 0.44), v_conifer) * size * u_pixels_per_decimeter * 2.0 / u_viewport * gl_Position.w;
  if (there < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

export const treeFragment = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_corner;
flat in float v_seed;
flat in float v_conifer;
flat in vec3 v_light;
flat in vec3 v_dark;
flat in float v_finished;
flat in float v_face;
uniform sampler2D u_noise;
uniform vec3 u_trunk;
layout(location = 0) out vec4 out_color;
layout(location = 1) out vec4 out_face;
// A fir: four drooping skirts of branches on a short trunk.
vec4 fir(float bumps) {
  float down = 0.5 - v_corner.y * 0.5;
  float side = abs(v_corner.x);
  float branches = down * 4.4 - side * side * 0.5 + (bumps - 0.5) * 0.25;
  float skirt = clamp(floor(branches), 0.0, 3.0);
  float within = branches - skirt;
  float reach = (skirt * 0.62 + 0.18 + within * 1.15) / 3.2;
  if (branches > 4.0) {
    if (side > 0.13) discard;
    return vec4(u_trunk, 0.0);
  }
  if (side > reach * (0.9 + bumps * 0.2)) discard;
  float shade = smoothstep(-0.5, 0.7, v_corner.x / max(reach, 0.1));
  float underside = smoothstep(0.7, 1.0, within) * step(skirt, 2.5);
  return vec4(mix(v_light, v_dark, shade * 0.7 + underside * 0.3), underside * 0.45);
}

vec4 leafy(float bumps) {
  float r = length(v_corner) * (0.86 + bumps * 0.36);
  if (r > 0.92) discard;
  float shade = smoothstep(-0.1, 0.75, v_corner.x * 0.75 - v_corner.y * 0.55);
  // A curl of shadow on the far side.
  float curl = smoothstep(0.1, 0.0, abs(length(v_corner + vec2(0.22, -0.2)) - 0.62)) * step(0.0, v_corner.x - v_corner.y * 0.4);
  return vec4(mix(v_light, v_dark, shade * 0.75), curl * 0.45);
}

void main() {
  float bumps = texture(u_noise, v_corner * 0.012 + v_seed * 7.3).r;
  out_color = v_conifer > 0.5 ? fir(bumps) : leafy(bumps);
  out_color.rgb *= 0.93 + 0.14 * fract(v_seed * 17.0);
  float face = floor(v_face + 0.5);
  out_face = vec4(mod(face, 256.0) / 255.0, floor(face / 256.0) / 255.0, v_finished, 1.0);
}
`;

// Hand-made models: bridges and a few landmarks.
const modelOutputs = /* glsl */ `
layout(location = 0) out vec4 out_color;
layout(location = 1) out vec4 out_face;
void mark(vec3 color, float look, float face, float fade) {
  out_color = vec4(color, 0.0);
  // The last number tells the paper step to outline in the model's own color,
  // or, from 0.69 down to 0.52, how far it has faded into the street.
  out_face = vec4(mod(face, 256.0) / 255.0, (128.0 + mod(floor(face / 256.0), 128.0)) / 255.0, 1.0, fade > 0.0 ? 0.69 - 0.17 * min(1.0, fade) : abs(look - 1.0) < 0.5 ? 0.8 : 1.0);
}
`;

// Drawbridges have parts that move. The first in the list is for everything that doesn't.
export const MOST_MOVES = 24;

export const meshVertex = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec3 a_position;
layout(location = 1) in vec3 a_normal;
layout(location = 2) in vec3 a_color;
layout(location = 3) in vec4 a_mark; // look, face, move, how far along the wall
uniform mat4 u_matrix;
uniform mat4 u_moves[${MOST_MOVES}];
uniform vec2 u_screen_right;
out vec3 v_color;
flat out vec2 v_mark;
out vec3 v_wall; // along, up, and how much light it gets
void main() {
  gl_Position = u_matrix * u_moves[int(a_mark.z)] * vec4(a_position, 1.0);
  float shade = smoothstep(-0.25, 0.6, dot(a_normal.xy, u_screen_right)) * (1.0 - abs(a_normal.z));
  v_wall = vec3(a_mark.w, a_position.z, mix(1.0, 0.8, shade));
  v_color = a_color * v_wall.z;
  v_mark = a_mark.xy;
}
`;

export const beamVertex = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_corner;
layout(location = 1) in vec3 a_from;
layout(location = 2) in vec3 a_to;
layout(location = 3) in vec4 a_paint; // width, color
layout(location = 4) in vec3 a_mark;
uniform mat4 u_matrix;
uniform mat4 u_moves[${MOST_MOVES}];
uniform vec2 u_viewport;
uniform float u_pixels_per_meter;
uniform float u_ratio;
out vec3 v_color;
flat out vec2 v_mark;
out vec3 v_wall;
void main() {
  v_wall = vec3(0.0);
  mat4 matrix = u_matrix * u_moves[int(a_mark.z)];
  vec4 from = matrix * vec4(a_from, 1.0);
  vec4 to = matrix * vec4(a_to, 1.0);
  vec2 along = (to.xy / to.w - from.xy / from.w) * u_viewport;
  along = length(along) > 0.001 ? normalize(along) : vec2(1.0, 0.0);
  // Never thinner than a pen stroke, however far away.
  float wide = max(a_paint.x * u_pixels_per_meter, 1.15 * u_ratio);
  vec4 here = a_corner.x < 0.0 ? from : to;
  here.xy += (vec2(-along.y, along.x) * a_corner.y + along * a_corner.x * 0.5) * wide / u_viewport * here.w;
  gl_Position = here;
  v_color = a_paint.yzw * 0.93;
  v_mark = a_mark.xy;
}
`;

const kinds = Object.values(windowKinds);
export const modelFragment = /* glsl */ `#version 300 es
precision highp float;
in vec3 v_color;
flat in vec2 v_mark;
in vec3 v_wall;
const vec4 grids[${kinds.length}] = vec4[](${kinds.map(({ every, open }) => `vec4(${[...every, ...open].map((n) => n.toFixed(2))})`)});
const vec3 glasses[${kinds.length * 2}] = vec3[](${kinds.flatMap(({ glass }) => glass.map(vec3))});
${modelOutputs}
${windowGrid}
void main() {
  vec3 color = v_color;
  int kind = max(0, int(v_mark.x) - 2);
  float glass = windows(v_wall.xy, grids[kind].xy, grids[kind].zw);
  if (v_mark.x > 1.5) {
    vec2 cell = floor(v_wall.xy / grids[kind].xy);
    float pick = step(0.66, fract(sin(dot(cell, vec2(12.9, 78.2))) * 437.6));
    color = mix(color, mix(glasses[kind * 2], glasses[kind * 2 + 1], pick) * v_wall.z, glass);
  }
  // Less than nothing along the wall means the end of a road.
  mark(color, v_mark.x, v_mark.y, -v_wall.x);
}
`;

export const paperVertex = /* glsl */ `#version 300 es
precision highp float;
uniform mat3 u_screen_to_ground;
out vec3 v_ground;
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  v_ground = u_screen_to_ground * vec3(corner, 1.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}
`;

const grain = /* glsl */ `
// Noise pinned to the ground. It blends between two sizes while zooming, so
// marks keep roughly the same size on screen.
vec4 grain(vec2 q, float size) {
  return mix(texture(u_noise, q / (256.0 * size)), texture(u_noise, q * 2.0 / (256.0 * size)), u_zoom_step);
}
`;

export const paperFragment = /* glsl */ `#version 300 es
precision highp float;
in vec3 v_ground;
uniform sampler2D u_map;
uniform sampler2D u_color;
uniform sampler2D u_face;
uniform vec2 u_pixel;        // size of one screen pixel, 0 to 1 scale
uniform float u_ratio;       // physical pixels per CSS pixel
uniform float u_ground_scale; // ground position to pixels, at a whole zoom level
uniform float u_zoom_step;   // how far between two whole zoom levels
uniform float u_near;        // 0 at city scale, 1 at street scale
uniform vec3 u_paper;
uniform vec3 u_ink;
uniform vec3 u_pencil;
uniform vec3 u_wash;
uniform sampler2D u_lit;     // where the places that keep their color are, see Spotlight.ts
uniform float u_faded;       // how much everything else has faded
uniform highp sampler2D u_depth;
uniform mat4 u_foot;         // from anything on the screen to the ground right below it
out vec4 out_final;
${finished}

${grain}
float faceOf(vec4 f) {
  return f.a < 0.5 ? 0.0 : floor(f.r * 255.0 + 0.5) + floor(f.g * 255.0 + 0.5) * 256.0;
}

// The end of a raised road fades into the street it joins: 0 is all road, 1 all street.
float fadeOf(vec4 f) {
  return f.a > 0.5 && f.a < 0.7 ? clamp((0.69 - f.a) / 0.17, 0.0, 1.0) : 0.0;
}

const vec2 AROUND[8] = vec2[8](
  vec2(1.0, 0.0), vec2(0.707, 0.707), vec2(0.0, 1.0), vec2(-0.707, 0.707),
  vec2(-1.0, 0.0), vec2(-0.707, -0.707), vec2(0.0, -1.0), vec2(0.707, -0.707));

// How much of a small circle around this pixel belongs to a different face. If
// a model with its own ink is involved, "tint" gets its color, and w says so.
float outline(vec2 uv, float radius, out vec4 tint) {
  vec4 middle = texture(u_face, uv);
  float here = faceOf(middle);
  float fade = fadeOf(middle);
  float different = 0.0;
  tint = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    vec2 at = uv + AROUND[i] * radius * u_pixel;
    vec4 there = texture(u_face, at);
    different += step(0.5, abs(faceOf(there) - here)) * (1.0 - max(fade, fadeOf(there)));
    if (there.a > 0.5 && there.a < 0.9) tint += vec4(texture(u_color, at).rgb, 1.0);
  }
  if (tint.a > 0.0) tint /= tint.a;
  return smoothstep(0.1, 0.55, different / 8.0);
}

float groundLine(vec2 uv, float radius) {
  vec2 r = radius * u_pixel;
  vec3 dx = texture(u_map, uv + vec2(r.x, 0.0)).rgb - texture(u_map, uv - vec2(r.x, 0.0)).rgb;
  vec3 dy = texture(u_map, uv + vec2(0.0, r.y)).rgb - texture(u_map, uv - vec2(0.0, r.y)).rgb;
  return smoothstep(0.035, 0.16, length(dx) + length(dy));
}

void main() {
  vec2 uv = gl_FragCoord.xy * u_pixel;
  vec2 ground = v_ground.xy / v_ground.z;
  vec2 q = ground * u_ground_scale;

  vec4 broad = grain(q, 20.0);
  vec4 fine = grain(q + 71.0, 8.0);
  vec4 tooth = grain(q, 0.9);

  // The hand is never quite steady.
  vec2 wobble = ((broad.rg - 0.5) * 3.4 + (fine.rg - 0.5) * 1.5) * u_ratio;
  vec2 wobbleAgain = ((broad.ba - 0.5) * 4.4 + (fine.ba - 0.5) * 1.5) * u_ratio;
  vec2 lineUv = uv + wobble * u_pixel;
  vec2 againUv = uv + wobbleAgain * u_pixel;
  // Color is laid down loosely, slightly off the lines.
  vec2 paintUv = uv + (wobble * 0.5 + vec2(1.1, -0.9) * u_ratio * u_near) * u_pixel;

  vec4 face = texture(u_face, paintUv);
  bool built = face.a > 0.5;
  float fade = fadeOf(face);
  float done = built ? face.b : finishedAt(ground);
  float weight = 0.45 + 0.75 * fine.b;

  // Crayon strokes, all slanting the same way.
  vec2 slant = vec2(q.x * 0.82 + q.y * 0.57, q.y * 0.82 - q.x * 0.57);
  float strokes = grain(vec2(slant.x * 0.09, slant.y * 0.9), 1.6).g;

  vec3 color = u_paper;
  float ink = 0.0;
  if (built) {
    vec4 paint = texture(u_color, paintUv);
    color = mix(u_paper, paint.rgb, 0.25 + 0.75 * done);
    ink = texture(u_color, lineUv).a * mix(0.12, 1.0, done);
  }
  if (!built || fade > 0.0) {
    vec3 road = color;
    vec3 map = texture(u_map, paintUv).rgb;
    // The river and the bridges hold the city together, so they stay colored.
    float river = smoothstep(0.06, 0.16, map.b - map.r);
    float bridge = smoothstep(0.2, 0.4, map.r - map.g);
    float keep = max(max(river * 0.62, bridge), 0.16 + 0.84 * done);
    float tint = clamp(distance(map, u_paper) * 3.0, 0.0, 1.0);
    map += (strokes - 0.5) * 0.24 * tint * (1.0 - bridge);
    map += (broad.g - 0.5) * 0.1 * tint;
    color = mix(u_paper, map, keep);
    // From far away the finished places read as patches of warm color.
    float patchy = done * (1.0 - u_near) * (1.0 - river) * (1.0 - bridge);
    color = mix(color, color * u_wash, patchy * (0.3 + 0.7 * strokes));

    // A short hatched shadow beside each building.
    float shadow = 0.0;
    for (int i = 1; i <= 3; i++) {
      shadow = max(shadow, step(0.5, texture(u_face, lineUv + vec2(-1.5, 0.35) * float(i) * u_ratio * u_near * u_pixel).a - 0.2));
    }
    color *= 1.0 - shadow * done * u_near * (0.1 + 0.16 * strokes);

    ink = groundLine(lineUv, 0.8 * u_ratio) * mix(0.34, 0.6, done) * weight;
    if (built) {
      color = mix(road, color, fade);
      ink *= fade;
    }
  }

  vec3 result = mix(color, built && fade == 0.0 ? u_ink : u_pencil, clamp(ink, 0.0, 1.0));

  // Outlines, gone over twice.
  float reach = mix(0.55, 0.95, u_near) * u_ratio;
  vec4 tint;
  vec4 unused;
  float line = outline(lineUv, reach, tint) * weight;
  float again = (1.0 - tint.a) * outline(againUv, reach * 0.7, unused) * (1.3 - weight) * 0.55 * u_near;
  float strength = mix(0.3, 0.85, done) * mix(0.5, 1.0, u_near);
  vec3 lineColor = mix(mix(u_pencil, u_ink, 0.35 + 0.65 * done), tint.rgb * 0.42, tint.a);
  result = mix(result, lineColor, clamp(max(line, again) * strength, 0.0, 1.0));

  if (u_faded > 0.0) {
    // Measured where the color came from, or a loose edge would take on what's behind it.
    vec2 below = built ? paintUv : uv;
    vec4 lit = texture(u_lit, below);
    float inside = built ? step(0.03, lit.r - lit.g) : 0.0;
    if (built) {
      vec4 foot = u_foot * vec4(vec3(below, texture(u_depth, below).r) * 2.0 - 1.0, 1.0);
      below = foot.xy / foot.w * 0.5 + 0.5;
    }
    // The edge of a patch is a loose one, like something cut out by hand.
    float pull = texture(u_lit, below).b + (broad.r - 0.5) * 0.09 + (fine.r - 0.5) * 0.04;
    float keep = max(inside, smoothstep(0.39, 0.45, pull));
    // Most buildings are paper white, which wouldn't stand out, so those get a wash of gold.
    float plain = 1.0 - smoothstep(0.08, 0.35, max(result.r, max(result.g, result.b)) - min(result.r, min(result.g, result.b)));
    result *= mix(vec3(1.0), vec3(1.0, 0.86, 0.45), u_faded * inside * plain);
    // A little warmth on the rest of the patch, so its shape holds together across white roofs.
    result *= mix(vec3(1.0), vec3(1.0, 0.96, 0.80), u_faded * plain * (keep - inside));
    vec3 pale = mix(vec3(dot(result, vec3(0.3, 0.5, 0.2))), vec3(1.0), 0.62) * u_paper;
    result = mix(result, pale, u_faded * (1.0 - keep));
  }

  // Paper tooth: pencil and paint skip over the dips.
  float lightness = 1.0 - dot(result, vec3(0.3, 0.5, 0.2));
  result += (tooth.r - 0.5) * (0.035 + 0.16 * lightness);
  out_final = vec4(clamp(result, 0.0, 1.0), 1.0);
}
`;

// The clouds go on last, over the finished drawing, so they can drift without
// the town under them being drawn again.
export const cloudFragment = /* glsl */ `#version 300 es
precision highp float;
in vec3 v_ground;
uniform float u_ground_scale; // ground position to pixels, at a whole zoom level
uniform float u_zoom_step;    // how far between two whole zoom levels
uniform vec3 u_cloud;
uniform vec3 u_cloud_shade;
uniform float u_meter;
uniform vec2 u_drift;         // how far the wind has blown them, in meters
out vec4 out_final;
${finished}
${grain}
// Smooth noise, without the creases that plain blending would leave.
float mist(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = p - cell;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return textureLod(u_noise, (cell + f + 0.5) / 256.0, 0.0).r;
}

float billow(vec2 p) {
  return mist(p) * 0.55 + mist(p * 2.1 + 17.3) * 0.28 + mist(p * 4.3 + 5.1) * 0.12 + mist(p * 8.9 + 31.7) * 0.05;
}

// The same, but rougher: small scraps count nearly as much as big banks. Each
// size is turned a little, so the pieces don't line up in a grid.
float tatters(vec2 p) {
  // Small scraps blow along a bit faster, so the pieces slowly change shape.
  float slip = u_drift.x / 7000.0;
  const mat2 TURN = mat2(0.8, 0.6, -0.6, 0.8);
  float sum = mist(p) * 0.25;
  p = TURN * p * 2.3 + 11.9 - slip;
  sum += mist(p) * 0.29;
  p = TURN * p * 2.2 + 23.7 - slip;
  sum += mist(p) * 0.22;
  p = TURN * p * 2.2 + 3.1 - slip;
  sum += mist(p) * 0.14;
  return sum + mist(TURN * p * 2.2 + 47.3) * 0.1;
}

// Clouds cover everything past the edge of town. They come in torn pieces: a few
// stray scraps first, then banks with town showing through the gaps, then solid.
// The edge itself stays put while the pieces blow through it.
void main() {
  vec2 ground = v_ground.xy / v_ground.z;
  float outside = 1.0 - clearAt(ground);
  if (outside < 0.004) discard;
  // Turned to face the viewer and stretched against the tilt, so the billows
  // look round on screen.
  vec2 p = mat2(0.883, 0.469, -0.469, 0.883) * (ground / u_meter - u_drift) / vec2(3300.0, 5400.0);
  p += (vec2(mist(p * 1.3 + 3.0), mist(p * 1.3 + 40.0)) - 0.5) * 0.35;
  float thick = billow(p);
  // Light comes from the upper left, so the far side of each billow is shaded.
  float lit = thick - billow(p + vec2(0.22, 0.24));
  // Pulled out sideways a little, the way wind would.
  float torn = tatters(vec2(p.x * 1.5 + p.y * 0.5, p.y * 2.6 - p.x * 0.5) + 60.0);
  float pile = (torn - 0.5) * 7.5 + (thick - 0.5) * 0.8 + outside * 2.5 + pow(outside, 5.0) * 1.6 - 1.1;
  // Each piece has a feathered edge, and a thin haze hangs around it.
  float veil = max(smoothstep(-0.15, 1.05, pile), 0.4 * smoothstep(-1.1, 0.5, pile)) * smoothstep(0.0, 0.14, outside);
  vec3 cloud = mix(u_cloud_shade, u_cloud, smoothstep(-0.15, 1.0, 0.68 + lit * 1.5 + (thick - 0.5) * 0.9 + (torn - 0.5) * 0.9));
  cloud += (grain(ground * u_ground_scale, 0.9).r - 0.5) * 0.035; // Paper tooth.
  out_final = vec4(clamp(cloud, 0.0, 1.0), veil);
}
`;
