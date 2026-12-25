// Draws a character with an ordinary 2D pen. The maker and the map both use
// this, so people look the same in both. The parts are in `draw/`.
import { type Frame, FACE_SCALE, drawArm, drawExtra, drawLegs, drawNeck, drawTorso, frameOf } from "./draw/body";
import { type Mood, drawBeard, drawBrows, drawEarrings, drawEyes, drawGlasses, drawMouth, drawNose, drawSkin, skullOf } from "./draw/face";
import { hairBehind, hairInFront } from "./draw/hair";
import { drawHat, flattensHair } from "./draw/hats";
import { INK, type Pen, type Spot, darker, dot, line, outline, shape, star, through } from "./draw/pen";
import { COLORS, type Look } from "./look";
import type { Puff } from "./play";

export type Pose = {
  /** Where in the walk: 0 to 1 is one full step cycle. Leave out to stand still. */
  step?: number;
  /** One arm up, holding the balloon string. */
  holding?: boolean;
  blink?: boolean;
  /** Kicking about in the air. 0 and 1 are two different kicks. */
  flail?: number;
  dazed?: boolean;
};

/**
 * Drawn standing on (0, 0) and about 150 units tall, with y pointing down the
 * page. The hand that holds the balloon is at HAND.
 */
export const HAND = { x: 40, y: -104 };

/** Where the middle of someone's face is, for close-ups. */
export const faceHeight = (look: Look) => frameOf(look).faceY;

export function drawPerson(pen: Pen, look: Look, { step, holding = false, blink = false, flail, dazed = false }: Pose = {}) {
  const frame = frameOf(look);
  const swing = step === undefined ? 0 : Math.sin(step * Math.PI * 2);
  const bounce = step === undefined ? 0 : Math.abs(Math.cos(step * Math.PI * 2)) * 2.4;
  const kick = flail === undefined ? 0 : flail ? 1 : -1;
  const mood: Mood = dazed ? "dizzy" : flail !== undefined ? "alarmed" : blink ? "blink" : "calm";

  pen.save();
  pen.lineCap = "round";
  pen.lineJoin = "round";
  pen.translate(0, -bounce);
  drawExtra(pen, look, frame, true);
  const face = (draw: () => void) => {
    pen.save();
    pen.translate(0, frame.faceY);
    pen.rotate(swing * 0.02 + kick * 0.07);
    pen.scale(FACE_SCALE, FACE_SCALE);
    draw();
    pen.restore();
  };
  const skull = skullOf(look);
  face(() => hairBehind(pen, look, skull, flattensHair(look)));

  const feet = [-1, 1].map((side) =>
    kick
      ? { x: side * 9 + kick * 5, lift: 7 + side * kick * 7 }
      : { x: side * 1.5 + swing * side * 3, lift: Math.max(0, swing * side) * 7 - bounce },
  );
  drawLegs(pen, look, frame, feet);
  drawNeck(pen, look, frame);
  const arms = armsOf(frame, swing, kick, holding, dazed);
  if (!holding) drawArm(pen, look, frame, 1, ...arms[1]);
  drawArm(pen, look, frame, -1, ...arms[0]);
  drawTorso(pen, look, frame);
  if (holding) drawArm(pen, look, frame, 1, ...arms[1]);
  drawExtra(pen, look, frame, false);

  face(() => {
    drawSkin(pen, look, skull);
    drawBeard(pen, look, skull);
    shape(pen, null, () => through(pen, skull.edge, "move", true), 5);
    drawEyes(pen, look, mood);
    drawNose(pen, look);
    drawMouth(pen, look, mood);
    drawBrows(pen, look, mood);
    hairInFront(pen, look, skull, flattensHair(look));
    drawGlasses(pen, look, skull);
    drawEarrings(pen, look, skull);
    drawHat(pen, look, skull);
  });
  pen.restore();
}

/** Elbow and hand for the left and right arms. */
function armsOf({ shoulder, shoulders, hip }: Frame, swing: number, kick: number, holding: boolean, dazed: boolean): [Spot, Spot][] {
  return [-1, 1].map((side): [Spot, Spot] => {
    if (kick) return [[side * (shoulders + 11), shoulder - 3 + side * kick * 5], [side * (shoulders + 15) + kick * 4, shoulder - 24 + side * kick * 7]];
    if (holding && side > 0) return [[shoulders + 8, shoulder + 11], [HAND.x, HAND.y]];
    const forward = swing * side;
    const out = shoulders + 4.5 + (dazed ? 6 : 0);
    return [[side * out, (shoulder * 0.52 + hip * 0.48)], [side * (out + 1) - side * Math.max(0, forward) * 4, hip + 5 - Math.abs(forward) * 5]];
  });
}

/** The balloon, with the knot at (0, 0). About 74 units tall. */
export function drawBalloon(pen: Pen, look: Look) {
  pen.save();
  pen.lineJoin = "round";
  const color = COLORS[look.balloonColor];
  shape(pen, color, () => {
    pen.moveTo(0, -5);
    pen.lineTo(6, 2);
    pen.lineTo(-6, 2);
    pen.closePath();
  });
  shape(pen, color, () => {
    pen.moveTo(0, -4);
    pen.bezierCurveTo(-16, -10, -30, -28, -30, -45);
    pen.bezierCurveTo(-30, -63, -16, -74, 0, -74);
    pen.bezierCurveTo(16, -74, 30, -63, 30, -45);
    pen.bezierCurveTo(30, -28, 16, -10, 0, -4);
  }, 4);
  pen.strokeStyle = "rgb(255 255 255 / 0.8)";
  pen.lineCap = "round";
  pen.lineWidth = 6;
  pen.beginPath();
  pen.arc(-2, -46, 18, Math.PI * 1.02, Math.PI * 1.38);
  pen.stroke();
  pen.restore();
}

/** Splashes, dust and stars, each around (0, 0) and up to about 50 units wide. */
export function drawPuff(pen: Pen, kind: Puff["kind"]) {
  pen.lineCap = "round";
  pen.lineJoin = "round";
  if (kind === "ring") {
    shape(pen, null, () => pen.ellipse(0, 0, 49, 18, 0, 0, Math.PI * 2), 7, "#fbfdff");
    shape(pen, null, () => pen.ellipse(0, 0, 49, 18, 0, 0, Math.PI * 2), 2.5, "#3c78a8");
  } else if (kind === "drop") shape(pen, "#cfeaf7", () => outline(pen, [[0, -19], [12, 6], [0, 18], [-12, 6], [0, -19]]), 4, "#3c78a8");
  else if (kind === "star") shape(pen, "#f3cf4a", () => star(pen, 0, 1, 20), 4);
  else if (kind === "dust") {
    for (const [x, y, r] of [[-11, 5, 11], [10, 6, 12], [0, -6, 14]]) shape(pen, "#ece2cc", () => pen.arc(x, y, r, 0, Math.PI * 2), 3.4, darker("#c7a97c", 0.3));
    dot(pen, "#ece2cc", 0, 3, 13, 9);
  } else {
    for (const angle of [0.4, 1.7, 2.9, 4.2, 5.5]) line(pen, INK, 5, [Math.cos(angle) * 7, Math.sin(angle) * 7], [Math.cos(angle) * 15, Math.sin(angle) * 15]);
  }
}
