// Draws a character with an ordinary 2D pen. The maker and the map both use
// this, so people look the same in both.
import { CLOTHES_COLORS, HAIR_COLORS, type Look, SKINS } from "./look";

const INK = "#2b2a35";
type Pen = CanvasRenderingContext2D;

export type Pose = {
  /** Where in the walk: 0 to 1 is one full step cycle. Leave out to stand still. */
  step?: number;
  /** One arm up, holding the balloon string. */
  holding?: boolean;
  blink?: boolean;
};

/**
 * Drawn standing on (0, 0) and about 150 units tall, with y pointing down the
 * page. The hand that holds the balloon is at HAND.
 */
export const HAND = { x: 45, y: -80 };

export function drawPerson(pen: Pen, look: Look, { step, holding = false, blink = false }: Pose = {}) {
  const skin = SKINS[look.skin];
  const swing = step === undefined ? 0 : Math.sin(step * Math.PI * 2);
  const bounce = step === undefined ? 0 : Math.abs(Math.cos(step * Math.PI * 2)) * 3;
  const tall = 0.82 + look.height * 0.09;
  const wide = 0.84 + look.width * 0.1;
  const legs = 24 * tall;
  const body = 34 * tall;

  pen.save();
  pen.lineCap = "round";
  pen.lineJoin = "round";
  pen.strokeStyle = INK;
  pen.lineWidth = 3.4;

  // Legs and shoes.
  for (const side of [-1, 1]) {
    const forward = swing * side;
    const lift = Math.max(0, forward) * 6;
    const foot = side * 8 * wide + forward * 5;
    limb(pen, side * 8 * wide, -legs - 2, foot, -5 - lift, 11 * wide, CLOTHES_COLORS[look.pantsColor]);
    pen.fillStyle = INK;
    pen.beginPath();
    pen.ellipse(foot + 2, -3 - lift, 8, 4.6, 0, 0, Math.PI * 2);
    pen.fill();
  }

  pen.translate(0, -bounce);
  const hip = -legs + 3;
  const shoulder = hip - body;
  const color = CLOTHES_COLORS[look.topColor];

  // The arm behind the body.
  arm(pen, -15 * wide, shoulder + 8, -23 * wide - swing * 4, shoulder + 27 + Math.abs(swing) * -3, color, skin);
  drawTop(pen, look, hip, shoulder, wide, color);
  if (holding) arm(pen, 15 * wide, shoulder + 8, HAND.x - 9, HAND.y + 21, color, skin, HAND);
  else arm(pen, 15 * wide, shoulder + 8, 23 * wide + swing * 4, shoulder + 27 + Math.abs(swing) * -3, color, skin);

  pen.translate(0, shoulder - 27);
  pen.rotate(swing * 0.025);
  drawHead(pen, look, blink);
  pen.restore();
}

function limb(pen: Pen, x0: number, y0: number, x1: number, y1: number, width: number, color: string) {
  for (const [w, c] of [[width + 5, INK], [width, color]] as const) {
    pen.strokeStyle = c;
    pen.lineWidth = w;
    pen.beginPath();
    pen.moveTo(x0, y0);
    pen.lineTo(x1, y1);
    pen.stroke();
  }
  pen.strokeStyle = INK;
  pen.lineWidth = 3.4;
}

function arm(pen: Pen, x0: number, y0: number, x1: number, y1: number, color: string, skin: string, hand?: { x: number; y: number }) {
  limb(pen, x0, y0, x1, y1, 8, color);
  if (hand) limb(pen, x1, y1, hand.x, hand.y, 7, skin);
  shape(pen, skin, () => pen.arc(hand?.x ?? x1, hand?.y ?? y1 + 2, 5.4, 0, Math.PI * 2), 3);
}

function shape(pen: Pen, fill: string | null, path: () => void, outline = 3.4) {
  pen.beginPath();
  path();
  if (fill) {
    pen.fillStyle = fill;
    pen.fill();
  }
  if (outline) {
    pen.lineWidth = outline;
    pen.stroke();
  }
}

function drawTop(pen: Pen, look: Look, hip: number, shoulder: number, wide: number, color: string) {
  const half = 17 * wide;
  // 5 is a dress, which flares out over the legs.
  const flare = look.top === 5 ? 9 : 1;
  const hem = look.top === 5 ? hip + 10 : hip;
  const outline = () => {
    pen.moveTo(-half * 0.8, shoulder + 2);
    pen.quadraticCurveTo(-half - 1, shoulder + 4, -half, shoulder + 14);
    pen.lineTo(-half - flare, hem);
    pen.quadraticCurveTo(0, hem + 5, half + flare, hem);
    pen.lineTo(half, shoulder + 14);
    pen.quadraticCurveTo(half + 1, shoulder + 4, half * 0.8, shoulder + 2);
    pen.closePath();
  };
  shape(pen, color, outline);
  pen.save();
  pen.beginPath();
  outline();
  pen.clip();
  pen.lineWidth = 2.6;
  const light = "rgb(255 255 255 / 0.75)";
  if (look.top === 1) {
    pen.fillStyle = light;
    for (let y = shoulder + 9; y < hem; y += 11) pen.fillRect(-40, y, 80, 5);
  } else if (look.top === 2) {
    // Open jacket over a white shirt.
    shape(pen, "#fffdf6", () => pen.rect(-5, shoulder - 4, 10, 60), 2.6);
  } else if (look.top === 3) {
    // Overalls.
    pen.fillStyle = "#fffdf6";
    pen.fillRect(-40, shoulder - 4, 80, 17);
    pen.strokeStyle = color;
    pen.lineWidth = 6;
    for (const side of [-1, 1]) line(pen, side * 9, shoulder - 2, side * 9, shoulder + 16);
    pen.strokeStyle = INK;
    pen.lineWidth = 2.4;
    line(pen, -30, shoulder + 13, 30, shoulder + 13);
  } else if (look.top === 4) {
    pen.fillStyle = light;
    pen.font = "bold 20px sans-serif";
    pen.textAlign = "center";
    star(pen, 0, shoulder + 19, 8);
    pen.fill();
  }
  pen.restore();
  shape(pen, null, outline);
}

function line(pen: Pen, x0: number, y0: number, x1: number, y1: number) {
  pen.beginPath();
  pen.moveTo(x0, y0);
  pen.lineTo(x1, y1);
  pen.stroke();
}

function star(pen: Pen, x: number, y: number, size: number) {
  pen.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? size * 0.45 : size;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    pen.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  pen.closePath();
}

// Half-width and height of the head, and how square the jaw is.
const FACES = [[33, 33, 0.56], [30, 36, 0.52], [36, 31, 0.62], [32, 34, 0.8], [34, 34, 0.36]];

function headPath(pen: Pen, [w, h, jaw]: number[]) {
  pen.moveTo(0, -h);
  pen.bezierCurveTo(w * 0.62, -h, w, -h * 0.55, w, -h * 0.02);
  pen.bezierCurveTo(w, h * 0.55, w * jaw, h, 0, h);
  pen.bezierCurveTo(-w * jaw, h, -w, h * 0.55, -w, -h * 0.02);
  pen.bezierCurveTo(-w, -h * 0.55, -w * 0.62, -h, 0, -h);
  pen.closePath();
}

function drawHead(pen: Pen, look: Look, blink: boolean) {
  const skin = SKINS[look.skin];
  const hair = HAIR_COLORS[look.hairColor];
  const face = FACES[look.face];
  const [w, h] = face;

  hairBehind(pen, look.hair, hair, w, h);
  for (const side of [-1, 1]) shape(pen, skin, () => pen.ellipse(side * w, 3, 5.5, 7.5, 0, 0, Math.PI * 2));
  shape(pen, skin, () => headPath(pen, face));

  // Beard and hair stay inside the edge of the head, under its outline.
  pen.save();
  pen.beginPath();
  headPath(pen, face);
  pen.clip();
  drawBeard(pen, look.beard, hair, skin, w, h);
  if (look.hair === 2) {
    pen.globalAlpha = 0.8;
    pen.fillStyle = hair;
    pen.beginPath();
    pen.ellipse(0, -h, w * 1.02, h * 0.52, 0, 0, Math.PI * 2);
    pen.fill();
    pen.globalAlpha = 1;
  }
  pen.fillStyle = "rgb(240 90 90 / 0.18)";
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.ellipse(side * w * 0.62, 11, 7, 4.5, 0, 0, Math.PI * 2);
    pen.fill();
  }
  pen.restore();
  shape(pen, null, () => headPath(pen, face));

  drawMouth(pen, look.mouth);
  drawEyes(pen, look.eyes, blink);
  drawBrows(pen, look.brows, hair);
  drawNose(pen, look.nose);
  drawGlasses(pen, look.glasses, w);
  // A hat with a crown leaves room only for the hair behind and at the sides.
  hairInFront(pen, look.hair, hair, w, h, look.hat > 0);
  drawHat(pen, look.hat, CLOTHES_COLORS[look.balloonColor], w, h);
}

function hairBehind(pen: Pen, style: number, color: string, w: number, h: number) {
  if (style === 4) {
    // Long and straight.
    shape(pen, color, () => {
      pen.moveTo(-w - 4, -8);
      pen.quadraticCurveTo(-w - 9, 30, -w + 1, h + 14);
      pen.lineTo(w - 1, h + 14);
      pen.quadraticCurveTo(w + 9, 30, w + 4, -8);
      pen.quadraticCurveTo(0, -h - 20, -w - 4, -8);
    });
  } else if (style === 5) {
    // Bob.
    shape(pen, color, () => {
      pen.moveTo(-w - 5, -6);
      pen.quadraticCurveTo(-w - 13, 16, -w - 2, 25);
      pen.lineTo(w + 2, 25);
      pen.quadraticCurveTo(w + 13, 16, w + 5, -6);
      pen.quadraticCurveTo(0, -h - 22, -w - 5, -6);
    });
  } else if (style === 6) {
    // Two buns.
    for (const side of [-1, 1]) shape(pen, color, () => pen.arc(side * w * 0.72, -h + 1, 13, 0, Math.PI * 2));
  } else if (style === 7) {
    // Ponytail.
    shape(pen, color, () => {
      pen.moveTo(w * 0.5, -h + 4);
      pen.bezierCurveTo(w + 28, -h - 10, w + 26, 14, w + 12, 28);
      pen.bezierCurveTo(w + 14, 8, w + 8, -8, w * 0.7, -10);
    });
  } else if (style === 8) {
    // A big round cloud of curls.
    shape(pen, color, () => {
      for (let i = 0; i <= 13; i++) {
        const a = Math.PI * 0.86 + (i / 13) * Math.PI * 1.28;
        pen.arc(Math.cos(a) * (w + 8), Math.sin(a) * (h + 7) - 2, 11, a - 1.5, a + 1.5);
      }
      pen.closePath();
    });
    pen.beginPath();
    pen.ellipse(0, -2, w + 9, h + 8, 0, 0, Math.PI * 2);
    pen.fill();
  } else if (style === 9) {
    // Braids.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        shape(pen, color, () => pen.ellipse(side * (w + 5 - i * 0.5), 10 + i * 11, 7.5 - i * 0.8, 7, 0, 0, Math.PI * 2), 3);
      }
    }
  }
}

function hairInFront(pen: Pen, style: number, color: string, w: number, h: number, hat: boolean) {
  // The buzz cut is painted on the head itself.
  if (style === 0 || style === 2) return;
  const cap = (left: number, right: number, dip: () => void) =>
    shape(pen, color, () => {
      pen.moveTo(-w - 1, left);
      pen.bezierCurveTo(-w - 5, -h * 0.8, -w * 0.6, -h - 6, 0, -h - 6);
      pen.bezierCurveTo(w * 0.6, -h - 6, w + 5, -h * 0.8, w + 1, right);
      dip();
      pen.closePath();
    });
  if (style === 1) {
    // Short, with a side part.
    cap(-2, -2, () => {
      pen.quadraticCurveTo(w - 4, -14, w * 0.45, -20);
      pen.quadraticCurveTo(-4, -14, -w * 0.4, -26);
      pen.quadraticCurveTo(-w + 3, -18, -w - 1, -2);
    });
  } else if (style === 3 && !hat) {
    // Spikes.
    shape(pen, color, () => {
      pen.moveTo(-w - 1, -4);
      const tips = 7;
      for (let i = 0; i < tips; i++) {
        const a0 = Math.PI * (1.02 + (i / tips) * 0.96);
        const a1 = Math.PI * (1.02 + ((i + 0.55) / tips) * 0.96);
        const a2 = Math.PI * (1.02 + ((i + 1) / tips) * 0.96);
        pen.lineTo(Math.cos(a0) * w, Math.sin(a0) * h - 1);
        pen.lineTo(Math.cos(a1) * (w + 15), Math.sin(a1) * (h + 15));
        pen.lineTo(Math.cos(a2) * w, Math.sin(a2) * h - 1);
      }
      pen.lineTo(w + 1, -4);
      for (let i = 1; i <= 5; i++) pen.lineTo(w - (i * 2 * w) / 6, i % 2 ? -24 : -13);
      pen.closePath();
    });
  } else if (style === 10 && !hat) {
    // Mohawk.
    shape(pen, color, () => {
      pen.moveTo(-9, -h + 8);
      pen.bezierCurveTo(-14, -h - 10, -10, -h - 24, 2, -h - 27);
      pen.bezierCurveTo(13, -h - 22, 13, -h - 8, 9, -h + 8);
      pen.quadraticCurveTo(0, -h + 13, -9, -h + 8);
    });
  } else if (style === 11 && !hat) {
    // A swoop to one side.
    shape(pen, color, () => {
      pen.moveTo(-w - 2, 0);
      pen.bezierCurveTo(-w - 10, -h - 4, -w * 0.3, -h - 20, w * 0.5, -h - 9);
      pen.bezierCurveTo(w + 8, -h - 2, w + 5, -14, w + 2, -4);
      pen.bezierCurveTo(w - 4, -20, w * 0.3, -20, -2, -13);
      pen.bezierCurveTo(-w * 0.6, -6, -w + 4, -14, -w - 2, 0);
    });
  } else if (style === 8) {
    cap(-8, -8, () => {
      for (let i = 0; i < 5; i++) {
        const x = w - (i * 2 * w) / 5;
        pen.quadraticCurveTo(x - w / 5, -10, x - (2 * w) / 5, -17);
      }
    });
  } else if (style === 6 || style === 7) {
    cap(-4, -4, () => {
      pen.quadraticCurveTo(w - 6, -20, 0, -h + 8);
      pen.quadraticCurveTo(-w + 6, -20, -w - 1, -4);
    });
  } else {
    // Straight bangs.
    cap(2, 2, () => {
      pen.quadraticCurveTo(w - 3, -10, w - 7, -13);
      pen.quadraticCurveTo(0, -18, -w + 7, -13);
      pen.quadraticCurveTo(-w + 3, -10, -w - 1, 2);
    });
  }
}

const EYE = { x: 12.5, y: -1 };

function drawEyes(pen: Pen, style: number, blink: boolean) {
  pen.lineWidth = 3;
  for (const side of [-1, 1]) {
    const x = side * EYE.x;
    const y = EYE.y;
    if (blink && style !== 3) {
      line(pen, x - 4, y + 1, x + 4, y + 1);
      continue;
    }
    pen.fillStyle = INK;
    if (style === 0) dot(pen, x, y, 3.3, 4.6);
    else if (style === 1) {
      shape(pen, "#fff", () => pen.ellipse(x, y, 6.4, 7.4, 0, 0, Math.PI * 2), 2.4);
      pen.fillStyle = INK;
      dot(pen, x + 0.8, y + 0.6, 3.2, 4);
    } else if (style === 2) {
      // Big and shiny.
      dot(pen, x, y, 5.2, 6.8);
      pen.fillStyle = "#fff";
      dot(pen, x + 1.7, y - 2.6, 1.9, 2.2);
    } else if (style === 3) {
      pen.beginPath();
      pen.arc(x, y + 3, 5.5, Math.PI * 1.1, Math.PI * 1.9);
      pen.stroke();
    } else if (style === 4) {
      // Half closed.
      shape(pen, "#fff", () => pen.arc(x, y - 1, 6.6, 0, Math.PI), 2.4);
      line(pen, x - 7, y - 1, x + 7, y - 1);
      pen.fillStyle = INK;
      dot(pen, x, y + 1.4, 2.8, 2.8);
    } else if (style === 5) {
      // Lashes.
      dot(pen, x, y, 3.6, 4.8);
      for (const lash of [0, 1]) line(pen, x + side * (2.5 + lash * 1.3), y - 3 + lash * 2, x + side * (6.5 + lash), y - 6 + lash * 3);
    } else if (style === 6) {
      dot(pen, x, y, 2.4, 2.4);
    } else {
      // Slanted.
      pen.beginPath();
      pen.ellipse(x, y, 5.6, 3.1, side * -0.25, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

function dot(pen: Pen, x: number, y: number, rx: number, ry: number) {
  pen.beginPath();
  pen.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  pen.fill();
}

function drawBrows(pen: Pen, style: number, hair: string) {
  if (style === 4) return;
  pen.save();
  pen.strokeStyle = hair === HAIR_COLORS[7] || hair === HAIR_COLORS[4] ? "#a88a4c" : hair;
  pen.lineWidth = style === 1 ? 5.5 : 3.4;
  for (const side of [-1, 1]) {
    const x = side * EYE.x;
    pen.beginPath();
    if (style === 2) {
      // Cross.
      pen.moveTo(x + side * 6, -16);
      pen.lineTo(x - side * 5, -11.5);
    } else if (style === 3) {
      // Worried.
      pen.moveTo(x + side * 6, -11.5);
      pen.lineTo(x - side * 5, -15.5);
    } else {
      pen.moveTo(x - 6, -12);
      pen.quadraticCurveTo(x, -16.5, x + 6, -12);
    }
    pen.stroke();
  }
  pen.restore();
}

function drawNose(pen: Pen, style: number) {
  pen.lineWidth = 2.6;
  pen.beginPath();
  if (style === 0) pen.arc(0, 6, 3.4, Math.PI * 0.1, Math.PI * 0.9);
  else if (style === 1) {
    pen.moveTo(-1, 1);
    pen.quadraticCurveTo(6, 9, -2, 10);
  } else if (style === 2) pen.ellipse(0, 7, 5.4, 4.2, 0, 0, Math.PI * 2);
  else if (style === 3) {
    pen.moveTo(-3, 8.5);
    pen.lineTo(-2.8, 8.5);
    pen.moveTo(2.8, 8.5);
    pen.lineTo(3, 8.5);
  } else {
    pen.moveTo(1, 0);
    pen.lineTo(5, 9);
    pen.lineTo(-1, 9);
  }
  pen.stroke();
}

function drawMouth(pen: Pen, style: number) {
  pen.lineWidth = 3;
  const y = 18;
  if (style === 0) curve(pen, -8, y - 1, 0, y + 6, 8, y - 1);
  else if (style === 1) {
    // Open grin.
    shape(pen, "#8e2f3f", () => {
      pen.moveTo(-10, y - 3);
      pen.quadraticCurveTo(0, y + 15, 10, y - 3);
      pen.closePath();
    }, 2.8);
    pen.fillStyle = "#fff";
    pen.fillRect(-6.5, y - 1.8, 13, 3);
  } else if (style === 2) line(pen, -6, y + 1, 6, y + 1);
  else if (style === 3) curve(pen, -7, y + 4, 0, y - 3, 7, y + 4);
  else if (style === 4) shape(pen, "#8e2f3f", () => pen.ellipse(0, y + 1, 4, 5, 0, 0, Math.PI * 2), 2.8);
  else if (style === 5) curve(pen, -5, y + 3, 5, y + 4, 9, y - 2);
  else if (style === 6) {
    // Tongue out.
    shape(pen, "#f0798c", () => pen.ellipse(3, y + 4, 4, 5, 0, 0, Math.PI), 2.4);
    curve(pen, -8, y, 0, y + 5, 8, y);
  } else {
    // Lipstick.
    pen.fillStyle = "#d8436b";
    pen.beginPath();
    pen.moveTo(-9, y);
    pen.quadraticCurveTo(-4, y - 5, 0, y - 2);
    pen.quadraticCurveTo(4, y - 5, 9, y);
    pen.quadraticCurveTo(0, y + 9, -9, y);
    pen.fill();
    curve(pen, -7, y, 0, y + 2, 7, y);
  }
}

function curve(pen: Pen, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number) {
  pen.beginPath();
  pen.moveTo(x0, y0);
  pen.quadraticCurveTo(cx, cy, x1, y1);
  pen.stroke();
}

function drawBeard(pen: Pen, style: number, color: string, skin: string, w: number, h: number) {
  pen.fillStyle = color;
  if (style === 1) {
    // Mustache.
    pen.beginPath();
    pen.moveTo(0, 11);
    pen.bezierCurveTo(6, 8, 13, 11, 15, 18);
    pen.bezierCurveTo(9, 17, 4, 17, 0, 15);
    pen.bezierCurveTo(-4, 17, -9, 17, -15, 18);
    pen.bezierCurveTo(-13, 11, -6, 8, 0, 11);
    pen.fill();
  } else if (style === 2) {
    pen.beginPath();
    pen.moveTo(-w - 4, 0);
    pen.quadraticCurveTo(-w * 0.6, 12, -11, 11);
    pen.quadraticCurveTo(0, 7, 11, 11);
    pen.quadraticCurveTo(w * 0.6, 12, w + 4, 0);
    pen.lineTo(w + 4, h + 9);
    pen.lineTo(-w - 4, h + 9);
    pen.fill();
    // Leaves the mouth clear.
    pen.fillStyle = skin;
    dot(pen, 0, 19, 11.5, 6.5);
  } else if (style === 3) {
    dot(pen, 0, h - 2, 9, 8);
  } else if (style === 4) {
    // A bit of stubble.
    pen.globalAlpha = 0.28;
    pen.fillRect(-w - 4, 12, w * 2 + 8, h);
    pen.globalAlpha = 1;
  }
}

function drawGlasses(pen: Pen, style: number, w: number) {
  if (style === 0) return;
  pen.lineWidth = 3;
  const dark = style === 3;
  for (const side of [-1, 1]) {
    const x = side * EYE.x;
    line(pen, x + side * 9, EYE.y - 1, side * w, EYE.y - 3);
    shape(pen, dark ? "#34323f" : "rgb(255 255 255 / 0.3)", () => {
      if (style === 2) pen.roundRect(x - 10, EYE.y - 8, 20, 15, 3);
      else if (style === 4) star(pen, x, EYE.y, 12);
      else if (dark) pen.roundRect(x - 10.5, EYE.y - 7, 21, 14, [3, 3, 8, 8]);
      else pen.arc(x, EYE.y, 9.5, 0, Math.PI * 2);
    }, 3);
  }
  line(pen, -3, EYE.y - 2, 3, EYE.y - 2);
}

function drawHat(pen: Pen, style: number, color: string, w: number, h: number) {
  if (style === 0) return;
  const crown = (top: number) => {
    pen.moveTo(-w - 2, -14);
    pen.bezierCurveTo(-w - 4, -h - top, w + 4, -h - top, w + 2, -14);
    pen.closePath();
  };
  if (style === 1) {
    // Beanie.
    shape(pen, color, () => crown(17));
    shape(pen, "#fffdf6", () => pen.roundRect(-w - 4, -22, w * 2 + 8, 11, 5));
    shape(pen, "#fffdf6", () => pen.arc(0, -h - 10, 7, 0, Math.PI * 2));
  } else if (style === 2) {
    // Cap.
    shape(pen, color, () => crown(13));
    shape(pen, color, () => {
      pen.moveTo(2, -16);
      pen.quadraticCurveTo(w + 24, -22, w + 23, -11);
      pen.quadraticCurveTo(w, -9, 2, -14);
      pen.closePath();
    });
  } else if (style === 3) {
    // Wizard hat.
    shape(pen, color, () => {
      pen.moveTo(-w + 2, -20);
      pen.quadraticCurveTo(-10, -h - 24, 16, -h - 44);
      pen.quadraticCurveTo(12, -h - 20, w - 2, -20);
      pen.closePath();
    });
    shape(pen, color, () => pen.ellipse(0, -18, w + 15, 7, 0, 0, Math.PI * 2));
    pen.fillStyle = "#ffe07a";
    star(pen, 2, -h - 6, 7);
    pen.fill();
  } else if (style === 4) {
    // Crown.
    shape(pen, "#f7c948", () => {
      pen.moveTo(-w * 0.72, -h + 12);
      pen.lineTo(-w * 0.86, -h - 12);
      pen.lineTo(-w * 0.36, -h - 1);
      pen.lineTo(0, -h - 18);
      pen.lineTo(w * 0.36, -h - 1);
      pen.lineTo(w * 0.86, -h - 12);
      pen.lineTo(w * 0.72, -h + 12);
      pen.quadraticCurveTo(0, -h + 18, -w * 0.72, -h + 12);
    });
  } else if (style === 5) {
    // Bucket hat.
    shape(pen, color, () => {
      pen.moveTo(-w * 0.8, -22);
      pen.lineTo(-w * 0.62, -h - 11);
      pen.quadraticCurveTo(0, -h - 16, w * 0.62, -h - 11);
      pen.lineTo(w * 0.8, -22);
      pen.closePath();
    });
    shape(pen, color, () => {
      pen.moveTo(-w * 0.84, -24);
      pen.lineTo(w * 0.84, -24);
      pen.lineTo(w + 9, -10);
      pen.quadraticCurveTo(0, -17, -w - 9, -10);
      pen.closePath();
    });
  } else {
    // A flower.
    const [x, y] = [-w * 0.7, -h + 8];
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      shape(pen, color, () => pen.arc(x + Math.cos(a) * 7.5, y + Math.sin(a) * 7.5, 5.6, 0, Math.PI * 2), 2.6);
    }
    shape(pen, "#ffe07a", () => pen.arc(x, y, 4.6, 0, Math.PI * 2), 2.6);
  }
}

/** The balloon, with the knot at (0, 0). About 74 units tall. */
export function drawBalloon(pen: Pen, look: Look) {
  pen.save();
  pen.lineJoin = "round";
  pen.strokeStyle = INK;
  const color = CLOTHES_COLORS[look.balloonColor];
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
