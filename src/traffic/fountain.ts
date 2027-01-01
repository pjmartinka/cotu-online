// The water at Salmon Street Springs and in the Peninsula Park rose garden. The first
// takes turns between three patterns, called misters, bollards and the wedding cake, as
// the real one does. The one among the roses always does the same thing.
import type { Cell } from "../map/PictureSheet";
import type { Pen, Spot } from "../people/draw/pen";
import { dot, line } from "../people/draw/pen";

/** Units in a meter. The middle of the basin is at (0, 0). */
export const FOUNTAIN_UNITS = 4;
export const FOUNTAIN_CELL: Cell = { left: -46, top: -66, width: 92, height: 92, detail: 3, count: 5 };

const SHOWS = ["misters", "bollards", "wedding cake"] as const;
const EACH = 14; // Seconds.
const POSES = 4;

type Show = (typeof SHOWS)[number] | "roses";

/** Which picture to show now. */
export function fountainNow(now: number, only?: Show) {
  const show = only ?? SHOWS[Math.floor(now / EACH) % SHOWS.length];
  const pose = Math.floor(now * 7) % POSES;
  return { name: `${show} ${pose}`, draw: (pen: Pen) => drawShow(pen, show, pose) };
}

type Jet = { from: Spot; to: Spot; high: number };
const FLAT = 0.574; // How much a circle on the ground is squashed on the screen.
const at = (radius: number, turn: number): Spot => [Math.cos(turn) * radius, Math.sin(turn) * radius * FLAT];
const ring = (count: number, out: number, into: number, high: number): Jet[] =>
  Array.from({ length: count }, (_, i) => {
    const turn = ((i + 0.5) / count) * Math.PI * 2;
    return { from: at(out, turn), to: at(into, turn), high };
  });

const JETS: Record<Show, Jet[]> = {
  misters: ring(18, 25, 29, 9),
  bollards: [...ring(12, 24, 24, 26), ...ring(1, 0, 0, 40)],
  "wedding cake": [...ring(14, 30, 20, 18), ...ring(9, 17, 9, 34), ...ring(4, 4, 1, 54)],
  roses: [...ring(8, 3, 14, 20), ...ring(1, 0, 0, 38)],
};

function drawShow(pen: Pen, show: Show, pose: number) {
  pen.lineCap = "round";
  // Farthest first.
  const jets = [...JETS[show]].sort((a, b) => a.from[1] - b.from[1]);
  jets.forEach(({ from, to, high }, i) => {
    const wave = Math.sin(((pose + i) / POSES) * Math.PI * 2);
    const top = high * (1 + wave * 0.07);
    const peak: Spot = [from[0] + (to[0] - from[0]) * 0.55, from[1] + (to[1] - from[1]) * 0.55 - top];
    const path: Spot[] = [from, [from[0] + (peak[0] - from[0]) * 0.45, from[1] + (peak[1] - from[1]) * 0.75], peak];
    // Water going anywhere but straight up comes down again. Mist just drifts off.
    if (show !== "misters" && (from[0] !== to[0] || from[1] !== to[1])) path.push([to[0] + (peak[0] - to[0]) * 0.3, to[1] + (peak[1] - to[1]) * 0.6], to);
    line(pen, "#5fa9cf", 4.2, ...path);
    line(pen, "#eefaff", 2.4, ...path);
    // Spray at the top, and a splash where it lands.
    const spray = show === "misters" ? 4.4 : 2.6;
    pen.globalAlpha = show === "misters" ? 0.75 : 1;
    dot(pen, "#fbfeff", peak[0] + wave, peak[1], spray, spray * 0.8);
    dot(pen, "#fbfeff", peak[0] - 2.4, peak[1] + 2 + wave, spray * 0.6);
    pen.globalAlpha = 1;
    dot(pen, "#fbfeff", to[0] + wave, to[1], 2.6, 1.3);
  });
}
