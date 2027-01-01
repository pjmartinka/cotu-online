import type { Flat } from "../../ground";
import type { Shapes } from "./Shapes";

/**
 * The walls of a real building, without a model. See `facade` in shaders.ts for the
 * looks. "Over" is how many meters tall a part has to be to count, since next-door
 * buildings can be just as close.
 */
export type Facade = { at: Flat; reach: number; look: number; color?: string; tall?: number; over?: number };
export const BANDS = 6;
export const FINS = 7;
export const GLASS = 8;

/** An upright flat part of a sign: its left and right ends, seen from in front of it. */
export type Face = { from: Flat; to: Flat };

/** Everything one landmark needs, all in its own file. In meters, like the models. */
export type Landmark = {
  /** Draws the model. */
  add?: (shapes: Shapes) => void;
  /** Real buildings to leave out, because the model takes their place. */
  replaces?: { at: Flat; reach: number }[];
  /** Where no trees go, so they don't hide it: around a spot, or along a line. */
  clearings?: { from: Flat; to?: Flat; reach: number }[];
  /** Tall trees to add, where the map data has no woods. Only these may stand in a clearing. */
  planted?: { at: Flat; conifer: boolean }[];
  /** Real buildings that stay, with walls of their own. */
  facades?: Facade[];
};
