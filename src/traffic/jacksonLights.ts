// Jackson Tower after dark: a light bulb every meter along its ledges and corners, from sunset to
// sunrise, and the clock, which keeps Portland time day and night. The building itself
// is in models/jacksonTower.ts.
import type { Box, Cell } from "../map/PictureSheet";
import type { Corners, Show } from "../map/Quads";
import type { View } from "../map/View";
import { CLOCK, EDGES, LEDGES, walls } from "../map/sketch/models/jacksonTower";
import { INK, type Pen, type Spot, dot, line } from "../people/draw/pen";

// Ten units to a meter.
const STRING = 28; // Meters in the picture of a string of bulbs, longer than any of them.
const GLOW = 1.3; // Meters, above and below.
const FACE = CLOCK.radius * 10;
const ROOM = 10;
export const JACKSON_CELLS: Record<"bulbs" | "clock", Cell> = {
  bulbs: { left: 0, top: -GLOW * 10, width: STRING * 10, height: GLOW * 20, detail: 2, count: 1 },
  clock: { left: -FACE - ROOM, top: -FACE - ROOM, width: (FACE + ROOM) * 2, height: (FACE + ROOM) * 2, detail: 3, count: 2 },
};
type Kind = keyof typeof JACKSON_CELLS;

const portland = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "numeric", hourCycle: "h23" });
let read = { minute: -1, time: "" };
function timeAt(now: number) {
  const minute = Math.floor(now / 60);
  if (minute !== read.minute) read = { minute, time: portland.format(now * 1000) };
  return read.time;
}

type Piece = { kind: Kind; name: string; corners: Corners; show: Show; /** How much of the picture to use, from its left. */ part: number };

export function placeJackson(view: View, solid: number, now: number, lit: boolean): Piece[] {
  const at = (x: number, y: number, up: number): Spot => {
    const spot = view.place(x, y, up);
    return [spot.x, spot.y];
  };
  const pieces: Piece[] = [];
  const reach = CLOCK.radius + ROOM / 10;
  for (const { from, to } of walls(CLOCK.half + 0.25)) {
    const [x, y] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const [dx, dy] = [((to[0] - from[0]) / long) * reach, ((to[1] - from[1]) / long) * reach];
    const [low, high] = [CLOCK.middle - reach, CLOCK.middle + reach];
    pieces.push({
      kind: "clock",
      name: `${timeAt(now)}${lit ? " lit" : ""}`,
      corners: [at(x - dx, y - dy, high), at(x + dx, y + dy, high), at(x + dx, y + dy, low), at(x - dx, y - dy, low)],
      show: { depth: view.standingAt(x, y, 0, 5), solid },
      part: 1,
    });
  }
  if (!lit) return pieces;
  for (const { half, up } of LEDGES) {
    for (const { from, to } of walls(half)) {
      // One end of a ledge is farther away than the other, and higher on the screen.
      const [a, b] = [from, to].map(([x, y]) => ({ y: view.place(x, y, up).y, depth: view.depthAt(x, y, up, 2) }));
      const slope = Math.abs(b.y - a.y) < 0.01 ? 0 : (b.depth - a.depth) / (b.y - a.y);
      pieces.push({
        kind: "bulbs",
        name: "bulbs",
        corners: [at(...from, up + GLOW), at(...to, up + GLOW), at(...to, up - GLOW), at(...from, up - GLOW)],
        show: { depth: (screenY) => a.depth + (screenY - a.y) * slope, solid },
        part: Math.hypot(to[0] - from[0], to[1] - from[1]) / STRING,
      });
    }
  }
  for (const { half, low, high } of EDGES) {
    const [south, east] = walls(half);
    const long = Math.hypot(south.to[0] - south.from[0], south.to[1] - south.from[1]);
    const [dx, dy] = [((south.to[0] - south.from[0]) / long) * GLOW, ((south.to[1] - south.from[1]) / long) * GLOW];
    for (const [x, y] of [south.from, south.to, east.to]) {
      pieces.push({
        kind: "bulbs",
        name: "bulbs",
        corners: [at(x - dx, y - dy, low), at(x - dx, y - dy, high), at(x + dx, y + dy, high), at(x + dx, y + dy, low)],
        show: { depth: view.standingAt(x, y, 0, 3), solid },
        part: (high - low) / STRING,
      });
    }
  }
  return pieces;
}

/** Only the left part of a picture. */
export const leftPart = ({ u0, v0, u1, v1 }: Box, part: number): Box => ({ u0, v0, u1: u0 + (u1 - u0) * part, v1 });

export function drawJacksonPart(pen: Pen, kind: Kind, name: string) {
  if (kind === "bulbs") drawBulbs(pen);
  else drawClock(pen, name);
}

function drawBulbs(pen: Pen) {
  const haze = pen.createLinearGradient(0, -GLOW * 10, 0, GLOW * 10);
  haze.addColorStop(0, "rgb(255 168 60 / 0)");
  haze.addColorStop(0.5, "rgb(255 168 60 / 0.75)");
  haze.addColorStop(1, "rgb(255 168 60 / 0)");
  pen.fillStyle = haze;
  pen.fillRect(0, -GLOW * 10, STRING * 10, GLOW * 20);
  for (let x = 5; x < STRING * 10; x += 10) {
    dot(pen, "#f08a1c", x, 0, 4.4);
    dot(pen, "#fff6c9", x, 0, 2.9);
  }
}

function drawClock(pen: Pen, name: string) {
  const lit = name.endsWith("lit");
  const [hour, minute] = name.split(" ")[0].split(":").map(Number);
  if (lit) {
    pen.shadowColor = "#ffc860";
    pen.shadowBlur = 24;
  }
  dot(pen, lit ? "#ffc860" : INK, 0, 0, FACE);
  pen.shadowBlur = 0;
  dot(pen, lit ? "#fff3cd" : "#fffdf8", 0, 0, FACE - 2.5);
  pen.lineCap = "butt";
  for (let i = 0; i < 12; i++) {
    const turn = (i / 6) * Math.PI;
    const mark = (r: number): Spot => [Math.sin(turn) * r, -Math.cos(turn) * r];
    line(pen, INK, i % 3 ? 2.4 : 4, mark(FACE - 5), mark(FACE - 11));
  }
  pen.lineCap = "round";
  const hand = (turn: number, long: number, wide: number) => line(pen, INK, wide, [-Math.sin(turn) * 5, Math.cos(turn) * 5], [Math.sin(turn) * long, -Math.cos(turn) * long]);
  hand(((hour % 12) + minute / 60) * (Math.PI / 6), FACE * 0.48, 4.6);
  hand((minute / 30) * Math.PI, FACE * 0.72, 3);
  dot(pen, INK, 0, 0, 3.4);
}
