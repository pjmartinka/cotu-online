export const peopleVertex = /* glsl */ `#version 300 es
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

export const peopleFragment = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_picture;
in vec2 v_show;
uniform sampler2D u_pictures;
uniform highp sampler2D u_depth; // how far away the drawn city is
out vec4 out_color;
void main() {
  float city = texelFetch(u_depth, ivec2(gl_FragCoord.xy), 0).r;
  float seen = city <= gl_FragCoord.z ? 1.0 - v_show.y : 1.0;
  out_color = texture(u_pictures, v_picture) * v_show.x * seen;
}
`;
