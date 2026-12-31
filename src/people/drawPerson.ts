// Draws a character with an ordinary 2D pen. The maker and the map both use
// this, so people look the same in both. The parts are in `draw/`.
import { type Frame, FACE_SCALE, drawArm, drawExtra, drawLegs, drawTorso, frameOf } from "./draw/body";
import { type Mood, drawBeard, drawBrows, drawEarrings, drawEyes, drawGlasses, drawMouth, drawNose, drawSkin, skullOf } from "./draw/face";
import { hairBehind, hairInFront } from "./draw/hair";
import { drawHat, flattensHair } from "./draw/hats";
import { INK, type Pen, type Spot, darker, dot, line, outline, shape, star, through } from "./draw/pen";
import { COLORS, type Look } from "./look";
import type { Puff } from "./play";

/** Elbow and hand, measured from the middle of the shoulders. The right arm is the one toward +x. */
export type Arm = [Spot, Spot];

export type Pose = {
  /** Where in the walk: 0 to 1 is one full step cycle. Leave out to stand still. */
  step?: number;
  /** One arm up, holding the balloon string. */
  holding?: boolean;
  mood?: Mood;
  /** How far the head is turned on the neck. */
  nod?: number;
  /** Kicking about in the air. 0 to 1 is once around. */
  flail?: number;
  /** Arms somewhere in particular, left and right. */
  arms?: [Arm | undefined, Arm | undefined];
  /** How far each foot is from where it belongs. */
  feet?: [Spot, Spot];
  /** No legs, for sitting in something. */
  legless?: boolean;
};

/**
 * Drawn standing on (0, 0) and about 145 units tall, with y pointing down the
 * page. The hand that holds the balloon is at HAND.
 */
export const HAND = { x: 41, y: -88 };

/** Where the middle of someone's face is, for close-ups. */
export const faceHeight = (look: Look) => frameOf(look).faceY;

/** How high someone's head is, compared to the height people are drawn at. Hats don't count: they squash. */
export const headHeight = (look: Look) => (34 - frameOf(look).faceY) / 150;

/**
 * How much smaller the very tall and very wide have to be drawn to fit in the
 * same picture as everyone else. 1 for most people.
 */
export function fitOf(look: Look) {
  const { faceY, shoulders, waist, hips } = frameOf(look);
  return Math.min(1, 214 / (93 - faceY), 60 / Math.max(shoulders + 32, waist + 24, hips + 24));
}

export function drawPerson(pen: Pen, look: Look, { step, holding = false, flail, mood = flail === undefined ? "calm" : "alarmed", arms: placed, feet: put, legless = false, nod = 0 }: Pose = {}) {
  const frame = frameOf(look);
  const swing = step === undefined ? 0 : Math.sin(step * Math.PI * 2);
  const bounce = step === undefined ? 0 : Math.abs(Math.cos(step * Math.PI * 2)) * 4;
  const kick = flail === undefined ? undefined : Math.sin(flail * Math.PI * 2);
  const wave = flail === undefined ? 0 : Math.cos(flail * Math.PI * 2);

  pen.save();
  pen.lineCap = "round";
  pen.lineJoin = "round";
  pen.translate(0, -bounce);
  // They waddle.
  pen.rotate(swing * 0.05);
  drawExtra(pen, look, frame, true);
  const face = (draw: () => void) => {
    pen.save();
    pen.translate(0, frame.faceY);
    pen.rotate(swing * 0.03 + (kick ?? 0) * 0.09 + nod);
    pen.scale(FACE_SCALE, FACE_SCALE);
    draw();
    pen.restore();
  };
  const skull = skullOf(look);
  const flat = flattensHair(look);
  face(() => hairBehind(pen, look, skull, flat));

  const feet = [-1, 1].map((side, i) => {
    if (put) return { x: put[i][0], lift: -put[i][1] };
    if (kick !== undefined) return { x: side * 8 + wave * 4, lift: 5 + side * kick * 6 };
    return { x: side * 1.2 + swing * side * 2, lift: Math.max(0, swing * side) * 8 - bounce };
  });
  if (!legless) drawLegs(pen, look, frame, feet);
  const arms = armsOf(frame, swing, kick, wave, holding, mood === "dizzy").map((arm, i): Arm => {
    const [elbow, hand] = placed?.[i] ?? [];
    return elbow && hand ? [[elbow[0], elbow[1] + frame.shoulder], [hand[0], hand[1] + frame.shoulder]] : arm;
  });
  // Arms that reach across go in front. The rest hang behind the body.
  const front = [placed?.[0], placed?.[1] ?? (holding || undefined)];
  arms.forEach((arm, i) => front[i] || drawArm(pen, look, frame, i ? 1 : -1, ...arm));
  drawTorso(pen, look, frame);
  drawExtra(pen, look, frame, false);

  face(() => {
    drawSkin(pen, look, skull);
    drawBeard(pen, look, skull);
    shape(pen, null, () => through(pen, skull.edge, "move", true), 4.8);
    drawEyes(pen, look, mood);
    drawMouth(pen, look, mood);
    drawNose(pen, look);
    drawBrows(pen, look, mood);
    hairInFront(pen, look, skull, flat);
    drawGlasses(pen, look, skull);
    drawEarrings(pen, look, skull);
    drawHat(pen, look, skull);
  });
  arms.forEach((arm, i) => front[i] && drawArm(pen, look, frame, i ? 1 : -1, ...arm));
  pen.restore();
}

/** Elbow and hand for the left and right arms. */
function armsOf({ shoulder, shoulders, waist, hip }: Frame, swing: number, kick: number | undefined, wave: number, holding: boolean, dizzy: boolean): Arm[] {
  return [-1, 1].map((side): Arm => {
    if (kick !== undefined) return [[side * (shoulders + 14), shoulder + 4 + side * kick * 5], [side * (shoulders + 24) + wave * 4, shoulder - 14 + side * kick * 9]];
    if (holding && side > 0) return [[shoulders + 12, shoulder + 6], [HAND.x, HAND.y]];
    const out = Math.max(shoulders, waist) + 5 + (dizzy ? 5 : 0);
    // Wide people's elbows are lower, so their arms hang instead of sticking out.
    const bent = 0.4 + 0.22 * Math.min(1, Math.max(0, (out - 27) / 12));
    return [[side * out, shoulder + (hip - shoulder) * bent], [side * (out + 1.5) + swing * 3, hip - 8 - Math.abs(swing) * 3]];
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
