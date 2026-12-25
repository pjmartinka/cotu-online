// Weather drawn over the map, in the same pencil and wash as the rest.
import type { Sky, Weather } from "./weather";

type Pen = CanvasRenderingContext2D;
type Size = { width: number; height: number };

const RAIN = "rgb(52 86 132 / 0.62)";
const TINTS: Record<Sky, string> = {
  clear: "rgb(255 205 96 / 0.1)",
  breaks: "rgb(255 214 130 / 0.05)",
  cloudy: "rgb(96 108 134 / 0.13)",
  fog: "rgb(226 230 233 / 0.34)",
  drizzle: "rgb(88 104 134 / 0.13)",
  rain: "rgb(74 92 126 / 0.18)",
  snow: "rgb(104 128 168 / 0.2)",
  storm: "rgb(56 66 104 / 0.27)",
};

/** Always the same "random" number for the same drop, from 0 to 1. */
const chance = (i: number, salt: number) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Keeps something that drifts off one side coming back on the other. */
const wrap = (value: number, length: number) => ((value % length) + length) % length;

function drops(pen: Pen, { width, height }: Size, { heavy, wind }: Weather, time: number) {
  const count = Math.round(((width * height) / 9000) * (0.4 + heavy * 1.6));
  const lean = Math.max(-0.5, Math.min(0.5, wind / 40));
  const long = 9 + heavy * 17;
  pen.strokeStyle = RAIN;
  pen.lineWidth = 1.5;
  pen.lineCap = "round";
  pen.beginPath();
  for (let i = 0; i < count; i++) {
    const speed = 420 + heavy * 380 + chance(i, 1) * 160;
    const y = wrap(chance(i, 2) * height + time * speed, height + 60) - 30;
    const x = wrap(chance(i, 3) * width + y * lean + time * speed * lean * 0.2, width + 40) - 20;
    pen.moveTo(x, y);
    pen.lineTo(x + long * lean, y + long);
  }
  pen.stroke();
  // Little rings where they land.
  pen.lineWidth = 1.2;
  for (let i = 0; i < count / 3; i++) {
    const age = time * 1.8 + chance(i, 4);
    const [turn, t] = [Math.floor(age), age % 1];
    pen.globalAlpha = 1 - t;
    pen.beginPath();
    pen.ellipse(chance(i + turn * 91, 5) * width, chance(i + turn * 91, 6) * height, 1 + t * 6, (1 + t * 6) * 0.5, 0, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.globalAlpha = 1;
}

function flakes(pen: Pen, { width, height }: Size, { heavy, wind }: Weather, time: number) {
  const count = Math.round(((width * height) / 5200) * (0.4 + heavy));
  pen.fillStyle = "#ffffff";
  pen.strokeStyle = "rgb(70 96 140 / 0.6)";
  pen.lineWidth = 1;
  for (let i = 0; i < count; i++) {
    const size = 2 + chance(i, 1) * 3;
    const y = wrap(chance(i, 2) * height + time * (24 + size * 12), height + 20) - 10;
    const x = wrap(chance(i, 3) * width + Math.sin(time * 0.9 + i) * 14 + time * wind * 2, width + 20) - 10;
    pen.beginPath();
    pen.arc(x, y, size, 0, Math.PI * 2);
    pen.fill();
    pen.stroke();
  }
}

/** Soft-edged shapes sliding by: the shadows of clouds, or banks of fog. */
function banks(pen: Pen, { width, height }: Size, wind: number, time: number, color: string, count: number, solid: number) {
  const span = Math.max(width, height);
  for (let i = 0; i < count; i++) {
    const reach = span * (0.22 + chance(i, 1) * 0.2);
    const x = wrap(chance(i, 2) * (width + reach * 2) + time * (5 + chance(i, 3) * 6) * (wind < 0 ? -1 : 1), width + reach * 2) - reach;
    const y = chance(i, 4) * height;
    pen.save();
    pen.translate(x, y);
    pen.scale(reach, reach * 0.42);
    const soft = pen.createRadialGradient(0, 0, 0.1, 0, 0, 1);
    soft.addColorStop(0, `rgb(${color} / ${solid})`);
    soft.addColorStop(1, `rgb(${color} / 0)`);
    pen.fillStyle = soft;
    pen.fillRect(-1, -1, 2, 2);
    pen.restore();
  }
}

export function drawSky(pen: Pen, size: Size, weather: Weather, time: number) {
  const { sky, wind } = weather;
  pen.clearRect(0, 0, size.width, size.height);
  pen.fillStyle = TINTS[sky];
  pen.fillRect(0, 0, size.width, size.height);
  if (sky === "breaks") banks(pen, size, wind, time, "70 84 118", 6, 0.14);
  if (sky === "cloudy") banks(pen, size, wind, time, "70 84 118", 8, 0.16);
  if (sky === "fog") banks(pen, size, wind, time, "250 251 251", 12, 0.8);
  if (sky === "snow") flakes(pen, size, weather, time);
  if (sky === "drizzle" || sky === "rain" || sky === "storm") drops(pen, size, weather, time);
  if (sky === "storm") {
    // Far-off lightning: one slow, soft glow now and then.
    const glow = Math.max(0, 1 - Math.abs((time % 17) - 8) / 0.7);
    pen.fillStyle = `rgb(255 250 224 / ${glow * 0.3})`;
    pen.fillRect(0, 0, size.width, size.height);
  }
}
