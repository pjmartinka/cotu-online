// The faces of the marquee at Powell's: painted by day, and lit from sunset to sunrise.
// The boards behind them, and where they are, are in models/powells.ts.
import type { Cell } from "../map/PictureSheet";
import type { View } from "../map/View";
import { FACES, SIGN, UNDER } from "../map/sketch/models/powells";
import { type Pen, poster } from "../people/draw/pen";
import { type Piece, bulbs, cell, drawGlow, long, neonText, panel, placeFace, placeGlows } from "./neon";

type Kind = "powells";
const STEPS = 3; // Which bulbs are bright.
const SIDES = ["south", "east"] as const;
const [W, H] = [long(FACES.south), (SIGN.top - SIGN.low) * 10];
export const POWELLS_CELLS: Record<Kind, Cell> = { powells: cell(W, SIGN, 2.2, SIDES.length * (STEPS + 1) + 2) };

/** What's on: the book club's books, for anyone who knows. */
const SHOWING = { south: ["BOOK CLUB 7:30", "LATHE OF HEAVEN"], east: ["THE LUMINARIES", "YES ALL OF IT"] };

export function drawPowellsPart(pen: Pen, _kind: Kind, name: string) {
  if (name === "pool") return drawGlow(pen, POWELLS_CELLS.powells, ["255 232 180", "255 205 130"]);
  if (name === "haze") return drawGlow(pen, POWELLS_CELLS.powells, ["255 226 170", "255 196 130"]);
  pen.lineCap = pen.lineJoin = "round";
  const [side, when] = name.split(" ") as [keyof typeof SHOWING, string];
  const lit = when !== "day";
  const MIDDLE = 27;
  panel(pen, lit ? "#a3211b" : "#c8382e", [[0, 0], [W, 0], [W, MIDDLE], [0, MIDDLE]], 2.5);
  neonText(pen, "POWELL’S", [W / 2, 16.5], [W - 22, 12.5], '900 20px Georgia, "Noto Serif", serif', lit, { paint: "#fffaf0", core: "#ffffff", glow: "#ffb39a" });
  neonText(pen, "CITY OF BOOKS", [W / 2, 24.6], [W - 42, 5.6], '900 20px "Arial Narrow", Arial, sans-serif', lit, { paint: "#fffaf0", core: "#ffffff", glow: "#ffb39a" });
  panel(pen, lit ? "#a3211b" : "#c8382e", [[0, MIDDLE], [W, MIDDLE], [W, H], [0, H]], 2.5);
  pen.shadowColor = "#fff0c8";
  pen.shadowBlur = lit ? 12 : 0;
  pen.fillStyle = lit ? "#fff6da" : "#fbf9f2";
  pen.fillRect(5, MIDDLE + 4, W - 10, H - MIDDLE - 9);
  pen.shadowBlur = 0;
  pen.save();
  pen.translate(W / 2, 0);
  poster(pen, SHOWING[side], MIDDLE + 5, W - 16, H - MIDDLE - 11, "#2b2a35");
  pen.restore();
  bulbs(pen, [[2.6, 2.6], [W - 2.6, 2.6], [W - 2.6, H - 2.6], [2.6, H - 2.6], [2.6, 2.6]], 6, 1.1, lit ? Number(when) : undefined);
}

export function placePowells(view: View, solid: number, now: number, lit: boolean): Piece<Kind>[] {
  const when = lit ? `${Math.floor(now / 0.4) % STEPS}` : "day";
  return [...(lit ? placeGlows<Kind>(view, solid, "powells", UNDER, 20) : []), ...SIDES.map((side) => placeFace<Kind>(view, solid, "powells", `${side} ${when}`, FACES[side], SIGN))];
}
