// Small helpers for drawing with an ordinary 2D pen.
export type Pen = CanvasRenderingContext2D;
export type Spot = [number, number];

export const INK = "#2b2a35";

const parts = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

/** Part of the way from one #rrggbb color to another. */
export function mix(from: string, to: string, amount: number): string {
  const b = parts(to);
  return `#${parts(from).map((v, i) => Math.round(v + (b[i] - v) * amount).toString(16).padStart(2, "0")).join("")}`;
}

export const darker = (color: string, amount = 0.25) => mix(color, INK, amount);
/** 0 for black to 1 for white. */
export const brightness = (color: string) => {
  const [r, g, b] = parts(color);
  return (r * 0.3 + g * 0.59 + b * 0.11) / 255;
};

/** Fills and then outlines whatever the path draws. Leave either out with null or 0. */
export function shape(pen: Pen, fill: string | null, path: () => void, outline = 3, ink = INK) {
  pen.beginPath();
  path();
  if (fill) {
    pen.fillStyle = fill;
    pen.fill();
  }
  if (outline) {
    pen.strokeStyle = ink;
    pen.lineWidth = outline;
    pen.stroke();
  }
}

/** Continues the path smoothly through every spot. */
export function through(pen: Pen, spots: Spot[], start: "move" | "line" = "line", loop = false) {
  const n = spots.length;
  const at = (i: number) => (loop ? spots[(i + n) % n] : spots[Math.max(0, Math.min(n - 1, i))]);
  if (start === "move") pen.moveTo(...spots[0]);
  else pen.lineTo(...spots[0]);
  for (let i = 0; i < (loop ? n : n - 1); i++) {
    const [p, a, b, q] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    pen.bezierCurveTo(a[0] + (b[0] - p[0]) / 6, a[1] + (b[1] - p[1]) / 6, b[0] - (q[0] - a[0]) / 6, b[1] - (q[1] - a[1]) / 6, b[0], b[1]);
  }
}

/** A closed outline made of smooth pieces that meet at corners. */
export function outline(pen: Pen, ...pieces: Spot[][]) {
  pieces.forEach((piece, i) => through(pen, piece, i ? "line" : "move"));
  pen.closePath();
}

export const flip = (spots: Spot[]): Spot[] => spots.map(([x, y]): Spot => [-x, y]).reverse();
/** The right half, from top to bottom, turned into a whole loop. */
export const both = (half: Spot[]): Spot[] => [...half, ...flip(half.filter(([x]) => x !== 0))];

export function line(pen: Pen, color: string, width: number, ...spots: Spot[]) {
  pen.beginPath();
  through(pen, spots, "move");
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.stroke();
}

export function dot(pen: Pen, color: string, x: number, y: number, rx: number, ry = rx, turn = 0) {
  pen.beginPath();
  pen.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  pen.fillStyle = color;
  pen.fill();
}

/** Everything drawn inside stays within the path. */
export function inside(pen: Pen, path: () => void, draw: () => void) {
  pen.save();
  pen.beginPath();
  path();
  pen.clip();
  draw();
  pen.restore();
}

/** A bumpy mass, such as curls: circles joined into one outlined shape. */
export function cloud(pen: Pen, color: string, spots: Spot[], size: number, edge = 5) {
  pen.strokeStyle = INK;
  pen.lineWidth = edge * 2;
  for (const [x, y] of spots) {
    pen.beginPath();
    pen.arc(x, y, size, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.fillStyle = color;
  for (const [x, y] of spots) {
    pen.beginPath();
    pen.arc(x, y, size + 0.4, 0, Math.PI * 2);
    pen.fill();
  }
  pen.beginPath();
  spots.forEach(([x, y]) => pen.lineTo(x, y));
  pen.closePath();
  pen.fill();
}

export function star(pen: Pen, x: number, y: number, size: number) {
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? size * 0.45 : size;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    pen.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  pen.closePath();
}

export function heart(pen: Pen, x: number, y: number, size: number) {
  pen.moveTo(x, y + size);
  pen.bezierCurveTo(x - size * 1.9, y - size * 0.2, x - size * 0.8, y - size * 1.4, x, y - size * 0.4);
  pen.bezierCurveTo(x + size * 0.8, y - size * 1.4, x + size * 1.9, y - size * 0.2, x, y + size);
  pen.closePath();
}

/** A rounded stick with an outline, for arms and legs. */
export function limb(pen: Pen, color: string, width: number, ...spots: Spot[]) {
  line(pen, INK, width + 5, ...spots);
  line(pen, color, width, ...spots);
}

/** A few lines of hand-drawn capitals, as large as fits in this space around (x, y). */
export function lettering(pen: Pen, lines: string[], x: number, y: number, width: number, height: number, color = INK) {
  const font = (size: number) => `900 ${size}px "Arial Narrow", "Roboto Condensed", sans-serif`;
  pen.save();
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = color;
  const row = height / lines.length;
  pen.font = font(100);
  const widest = Math.max(...lines.map((words) => pen.measureText(words).width)) / 100;
  const size = Math.min(row * 1.12, width / widest);
  pen.font = font(size);
  lines.forEach((words, i) => pen.fillText(words, x, y + (i - (lines.length - 1) / 2) * Math.min(row, size * 1.02)));
  pen.restore();
}

/** Turns words around the middle the right way again, on someone drawn facing left. */
export const unmirror = (pen: Pen) => pen.getTransform().a < 0 && pen.scale(-1, 1);

/** Words that fill a box around the middle, each line stretched to the full width like an old gig poster. */
export function poster(pen: Pen, lines: string[], top: number, width: number, height: number, color: string) {
  pen.save();
  unmirror(pen);
  pen.fillStyle = color;
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  pen.font = '900 100px "Arial Narrow", "Roboto Condensed", Arial, sans-serif';
  const row = height / lines.length;
  const tall = (row * 0.86) / 72; // Capital letters are about 72 tall in this size.
  lines.forEach((words, i) => {
    pen.save();
    pen.translate(0, top + row * (i + 0.93));
    pen.scale(Math.min(width / pen.measureText(words).width, tall * 1.5), tall);
    pen.fillText(words, 0, 0);
    pen.restore();
  });
  pen.restore();
}
