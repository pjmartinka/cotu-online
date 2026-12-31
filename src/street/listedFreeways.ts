// The freeways we have lines for ourselves: the raised ones, and the bridges with
// one deck on top of another. The rest come from the map data, in buildFreeways.ts.
import type { Vec } from "../map/sketch/models/Shapes";
import { freewayDecks } from "../map/sketch/models/bridges";
import { far, jointed, listedRoads } from "../map/sketch/models/raisedRoads";

export type FreewayPiece = {
  line: Vec[];
  isRamp: boolean;
  /** How far the middle of each lane is from the middle of the road. */
  lane: number;
  /** At each point of the line, whether something raised crosses above. */
  under?: boolean[];
  /** At each point, whether another deck runs along right on top. */
  stacked?: boolean[];
};

/** The raised ones and the bridges with two decks, which don't come from the map data. */
const listed: FreewayPiece[] = [
  ...listedRoads.flatMap(({ way, width, line }): FreewayPiece[] =>
    way ? [{ line: jointed(way === "with" ? line : [...line].reverse()), isRamp: width < 11, lane: Math.min(3, width / 5) }] : [],
  ),
  ...freewayDecks.map((line): FreewayPiece => ({ line: jointed(line), isRamp: false, lane: 3 })),
];

// Where one deck runs along right on top of another, or trucks would poke through it.
const STACKED = 8; // Meters to the side.
const upHigh = listed.flatMap(({ line }) => line.filter(([, , up]) => up > 25));
export const listedFreeways: FreewayPiece[] = listed.map((piece) => ({
  ...piece,
  stacked: piece.line.map((p) => p[2] > 20 && upHigh.some((q) => q[2] > p[2] + 5 && far(p, q) < STACKED)),
}));
