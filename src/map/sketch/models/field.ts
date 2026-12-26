// A soccer field: mown stripes, white lines and two goals.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Axis, Shapes } from "./Shapes";

type Field = {
  /** Goal to goal, from 0 to its length. The middle of the field is at side 0. */
  line: Axis;
  wide: number;
  greens: [string, string];
};

export function addField(shapes: Shapes, { line, wide, greens }: Field) {
  const { length } = line;
  const r = wide / 2;
  const UP = 0.3;
  const wasOwn = shapes.ownInk;
  shapes.ownInk = true;
  const stripes = Math.round(length / 10 / 2) * 2;
  for (let i = 0; i < stripes; i++) {
    const [from, to] = [(i / stripes) * length, ((i + 1) / stripes) * length];
    shapes.color = rgb(greens[i % 2]);
    if (i === 0) shapes.newPart();
    shapes.polygon([line.at(from, -r, UP), line.at(to, -r, UP), line.at(to, r, UP), line.at(from, r, UP)]);
  }
  shapes.color = [1, 1, 1];
  shapes.newPart();
  const edge = Math.min(length, wide) * 0.05;
  const draw = (...spots: Flat[]) => {
    for (let i = 1; i < spots.length; i++) shapes.beam(line.at(...spots[i - 1], UP + 0.1), line.at(...spots[i], UP + 0.1), Math.max(0.45, length / 150));
  };
  const [start, end, side] = [edge, length - edge, r - edge];
  draw([start, -side], [end, -side], [end, side], [start, side], [start, -side]);
  draw([length / 2, -side], [length / 2, side]);
  const circle = Array.from({ length: 21 }, (_, i): Flat => {
    const angle = (i / 20) * Math.PI * 2;
    return [length / 2 + Math.cos(angle) * length * 0.09, Math.sin(angle) * length * 0.09];
  });
  draw(...circle);
  for (const [goal, way] of [[start, 1], [end, -1]]) {
    const deep = goal + way * length * 0.15;
    draw([goal, -side * 0.58], [deep, -side * 0.58], [deep, side * 0.58], [goal, side * 0.58]);
    // Goals, a bit big.
    const post = side * 0.2;
    const high = 1.6 + length * 0.022;
    shapes.newPart();
    shapes.beam(line.at(goal, -post, 0), line.at(goal, -post, high), 0.5);
    shapes.beam(line.at(goal, post, 0), line.at(goal, post, high), 0.5);
    shapes.beam(line.at(goal, -post, high), line.at(goal, post, high), 0.5);
  }
  shapes.ownInk = wasOwn;
}
