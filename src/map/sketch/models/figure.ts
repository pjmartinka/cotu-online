// What the statues of people are made of: smooth stacks of ovals.
import type { Flat } from "../../ground";
import { Axis, type Color, type Shapes, type Vec } from "./Shapes";

/** An oval: how far across, how far front to back, its height, and where its middle is. */
export type Oval = [wide: number, deep: number, up: number, left?: number, front?: number];
export const SIDES = 20;

/** Somebody standing here, facing this way, this many times life size, and this high off the ground. All in meters on the real one. */
export function figure(here: Flat, facing: Flat, big: number, floor = 0) {
  const line = new Axis(here, [here[0] + facing[0], here[1] + facing[1]]);
  /** To their left, toward their front, and up. */
  const at = (left: number, front: number, up: number): Vec => line.at(front * big, -left * big, floor + up * big);
  const ring = ([wide, deep, up, left = 0, front = 0]: Oval) =>
    Array.from({ length: SIDES }, (_, i) => {
      const angle = (i / SIDES) * Math.PI * 2;
      return at(left - Math.cos(angle) * wide, front + Math.sin(angle) * deep, up);
    });
  const body = (shapes: Shapes, color: Color, ovals: Oval[]) => {
    shapes.color = color;
    shapes.loft(ovals.map(ring));
    shapes.polygon(ring(ovals[ovals.length - 1]));
  };
  return { at, ring, body };
}
