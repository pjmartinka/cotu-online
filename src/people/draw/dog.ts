// The dogs. Mollie is a big old one in a scruffy gray and black coat, with tan legs and cheeks.
import type { PetMode } from "../Pet";
import { INK, type Pen, type Spot, dot, inside, line, outline, shape } from "./pen";

type Coat = { coat: string; dark: string; pale: string; tan: string; cream: string; muzzle: string };
const MOLLIE: Coat = { coat: "#5d606b", dark: "#2f3039", pale: "#a3a6ae", tan: "#b87440", cream: "#e3d3bb", muzzle: "#d3c9bd" }; // Her muzzle has gone gray.
/** The dog being drawn right now. */
let dog = MOLLIE;
const TONGUE = "#e58a94";

/** Draws the dog (origin at the paws, facing right). */
export const drawDog = (coat = MOLLIE) => (pen: Pen, mode: PetMode, frame: number) => {
  dog = coat;
  pen.lineCap = "round";
  pen.lineJoin = "round";

  if (mode === "nap") {
    const breath = [0, 0.8, 1.6, 0.8][frame % 4];
    tail(pen, -36, -9, -44, -3);
    fur(pen, [[-39, -5], [-37, -21], [-20, -31 - breath], [2, -28 - breath], [20, -17], [22, -3], [0, -1], [-30, -1], [-39, -5]]);
    line(pen, INK, 11, [8, -5], [34, -3]);
    line(pen, dog.tan, 7, [8, -5], [34, -3]);
    head(pen, 29, -15 + breath * 0.4, "asleep");
    return;
  }

  if (mode === "sit" || mode === "pleased") {
    const pleased = mode === "pleased";
    const wag = (pleased ? [-6, 0, 6, 0] : [0, 1, 2, 1])[frame % 4];
    const breath = frame % 2 ? 0.8 : 0;
    tail(pen, -29, -8, -40, -11 + wag);
    // A broad back sloping up to the shoulders.
    fur(pen, [[-33, -5], [-34, -21], [-22, -37 - breath], [-2, -49], [13, -46], [17, -27], [13, -7], [-4, -2], [-26, -1], [-33, -5]]);
    chest(pen, 11, -31, 7, 12);
    leg(pen, 4, -21, 4, -3);
    leg(pen, 12, -21, 14, -2);
    shape(pen, dog.tan, () => pen.ellipse(-13, -4, 10, 4, 0, 0, Math.PI * 2), 3);
    head(pen, 12, -55 + (pleased ? wag * 0.2 : 0), pleased ? "pleased" : "awake");
    return;
  }

  // A stiff, unhurried plod. The head dips with each step.
  const swing = [4, 0, -4, 0][frame % 4];
  const dip = [0, 1.5, 0, 1.5][frame % 4];
  tail(pen, -31, -30, -41, -27 + swing * 0.6);
  leg(pen, -20, -16, -21 - swing, -3);
  leg(pen, 17, -16, 18 + swing, -3);
  fur(pen, [[-34, -21], [-31, -36], [-14, -42], [8, -41], [23, -37], [27, -23], [17, -13], [-6, -10], [-27, -12], [-34, -21]]);
  chest(pen, 22, -24, 6, 9);
  leg(pen, -24, -15, -25 + swing, -2);
  leg(pen, 12, -15, 13 - swing, -2);
  head(pen, 29, -43 + dip, "awake");
};

// Where the coat is dark, and where a lighter curl of it catches the light.
const PATCHES = [[0.16, 0.22, 10], [0.5, 0.06, 13], [0.84, 0.16, 9], [0.42, 0.55, 5], [0.04, 0.7, 6]];
const CURLS = [[0.22, 0.3], [0.4, 0.3], [0.58, 0.28], [0.74, 0.36], [0.14, 0.52], [0.32, 0.56], [0.52, 0.6], [0.7, 0.62], [0.24, 0.8], [0.44, 0.84], [0.62, 0.86]];

/** The shaggy body, darker along the back, with tufts sticking out behind and below. */
function fur(pen: Pen, edge: Spot[]) {
  const xs = edge.map(([x]) => x);
  const ys = edge.map(([, y]) => y);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const at = (across: number, down: number): Spot => [left + (right - left) * across, top + (bottom - top) * down];
  for (const [across, down] of [[0.03, 0.5], [0.04, 0.72]]) {
    const [x, y] = at(across, down);
    shape(pen, dog.dark, () => [[x + 6, y - 6], [x - 5, y + 2], [x + 6, y + 5]].forEach(([a, b]) => pen.lineTo(a, b)), 3);
  }
  shape(pen, dog.coat, () => outline(pen, edge), 3.6);
  inside(pen, () => outline(pen, edge), () => {
    for (const [across, down, size] of PATCHES) dot(pen, dog.dark, ...at(across, down), size, size * 0.6, -0.3);
    CURLS.forEach(([across, down], i) => {
      const [x, y] = at(across, down);
      line(pen, i % 3 === 1 ? dog.dark : dog.pale, 1.7, [x + 3, y - 3], [x - 1, y - 2], [x - 2, y + 1], [x + 1, y + 3]);
    });
  });
}

function chest(pen: Pen, x: number, y: number, width: number, height: number) {
  shape(pen, dog.cream, () => outline(pen, [[x - width * 0.6, y - height], [x + width * 0.8, y - height * 0.7]], [[x + width * 0.8, y - height * 0.7], [x + width * 0.7, y + height * 0.3], [x, y + height]], [[x, y + height], [x - width * 0.3, y + height * 0.3], [x - width * 0.6, y - height]]), 0);
}

/** Not much of one, but it does what it can. */
function tail(pen: Pen, x: number, y: number, tipX: number, tipY: number) {
  line(pen, INK, 13, [x, y], [tipX, tipY]);
  line(pen, dog.dark, 8.5, [x, y], [tipX, tipY]);
}

function leg(pen: Pen, x: number, y: number, footX: number, footY: number) {
  line(pen, INK, 11, [x, y], [footX, footY], [footX + 3, footY]);
  line(pen, dog.tan, 7, [x, y], [footX, footY], [footX + 3, footY]);
}

function ear(pen: Pen, ...[back, tip, front]: Spot[]) {
  const [midX, midY] = [(back[0] + front[0]) / 2, (back[1] + front[1]) / 2];
  shape(pen, dog.dark, () => [back, tip, front].forEach((spot) => pen.lineTo(...spot)), 3.4);
  line(pen, dog.tan, 3.4, [midX, midY - 1], [midX + (tip[0] - midX) * 0.5, midY + (tip[1] - midY) * 0.5]);
}

function head(pen: Pen, x: number, y: number, mood: "awake" | "asleep" | "pleased") {
  // Ears that stand up, more or less.
  ear(pen, [x - 13, y - 5], [x - 15, y - 23], [x - 2, y - 12]);
  ear(pen, [x + 1, y - 12], [x + 12, y - 23], [x + 12, y - 5]);
  if (mood === "pleased") shape(pen, TONGUE, () => pen.ellipse(x + 10, y + 14, 3.8, 7, -0.1, 0, Math.PI * 2), 2.4);

  const skull = () => pen.ellipse(x, y, 15, 13.5, 0, 0, Math.PI * 2);
  shape(pen, dog.coat, skull, 3.6);
  inside(pen, skull, () => {
    dot(pen, dog.dark, x - 8, y - 6, 8, 8);
    dot(pen, dog.dark, x + 11, y - 8, 6, 6);
    dot(pen, dog.tan, x - 5, y + 10, 9, 7);
    dot(pen, dog.tan, x + 13, y + 6, 6, 8);
  });
  shape(pen, null, skull, 3.6);

  // A gray muzzle with a big nose.
  shape(pen, dog.muzzle, () => pen.ellipse(x + 9, y + 5, 9, 6.6, 0.1, 0, Math.PI * 2), 2.8);
  dot(pen, INK, x + 14, y + 1.5, 4, 3.1);
  line(pen, INK, 1.8, [x + 13, y + 4], [x + 11, y + 8], [x + 6, y + 8]);

  // Tan eyebrows over tired eyes.
  dot(pen, dog.tan, x - 3, y - 8, 2.8, 2, -0.3);
  dot(pen, dog.tan, x + 7.5, y - 8, 2.6, 2, 0.3);
  for (const eye of [x - 2.5, x + 7]) {
    if (mood === "awake") {
      dot(pen, INK, eye, y - 2.5, 2.4, 2.6);
      dot(pen, "#fffdf7", eye + 0.8, y - 3.4, 0.8);
      line(pen, dog.pale, 1.6, [eye - 3, y - 4.6], [eye, y - 5.4], [eye + 3, y - 4.4]);
    } else {
      const curve = mood === "pleased" ? -2 : 1.8;
      line(pen, INK, 4, [eye - 3, y - 2.5], [eye, y - 2.5 + curve], [eye + 3, y - 2.5]);
      line(pen, dog.cream, 1.8, [eye - 3, y - 2.5], [eye, y - 2.5 + curve], [eye + 3, y - 2.5]);
    }
  }
}
