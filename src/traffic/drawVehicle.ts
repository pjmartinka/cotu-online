// Draws buses, trains, planes and boats from any side, with the same pen as the
// people. They're simple solids: everything is measured along the vehicle, to
// its right, and up, and is 100 units long.
import { START } from "../map/camera";
import { INK, type Pen, type Spot, darker, line, mix, outline, shape } from "../people/draw/pen";

export type Model = "bus" | "max" | "streetcar" | "plane" | "bike" | Boat;
export type Boat = "tug" | "dragonBoat" | "sailboat" | BigBoat | Upright;
export type BigBoat = "paddleWheeler" | "spirit" | "barge" | "tallShip";
/** Tall things that stand on a big boat. They're drawn by themselves, so a raised bridge can be in front of one and behind the next. */
export type Upright = "mast" | "containers" | "wheelhouse";
export const BIG_BOATS: Model[] = ["paddleWheeler", "spirit", "barge", "tallShip"];
export const UPRIGHTS: Model[] = ["mast", "containers", "wheelhouse"];

/** How long each is, compared with a bus. Trains are measured by the car. Boats have a length of their own. */
export const LENGTHS = { bus: 1, max: 1.55, streetcar: 1.4, plane: 1.9, bike: 0.62 };
export const lengthOf = (model: Model) => (LENGTHS as Partial<Record<Model, number>>)[model] ?? 1;
export const onWheels = (model: Model) => model === "bus" || model === "max" || model === "streetcar";
/** Pictures in the loop, for the ones with moving parts. */
export const MOVING: Partial<Record<Model, number>> = { paddleWheeler: 4, dragonBoat: 4, bike: 4 };

type Point = [along: number, right: number, up: number];
const WHITE = "#fbfaf5";
const GLASS = "#4d6f8c";
const AMBER = "#f6b92f";
const [FLATTEN, RISE] = [Math.cos((START.pitch * Math.PI) / 180), Math.sin((START.pitch * Math.PI) / 180)];

/** Puts solids on the page, seen from the map's fixed camera. */
class Solids {
  private readonly cos: number;
  private readonly sin: number;

  /** `turn` is which way it points on the screen: 0 is right, a quarter turn is toward us. */
  constructor(
    readonly pen: Pen,
    turn: number,
  ) {
    this.cos = Math.cos(turn);
    this.sin = Math.sin(turn);
  }

  at([along, right, up]: Point): Spot {
    return [along * this.cos - right * this.sin, (along * this.sin + right * this.cos) * FLATTEN - up * RISE];
  }

  /** Whether a side facing this way can be seen. */
  faces(along: number, right: number) {
    return along * this.sin + right * this.cos > 0.02;
  }

  flat(color: string, points: Point[], width = 3) {
    shape(this.pen, color, () => outline(this.pen, ...points.map((p): Spot[] => [this.at(p)]), [this.at(points[0])]), width);
  }

  line(color: string, width: number, ...points: Point[]) {
    line(this.pen, color, width, ...points.map((p) => this.at(p)));
  }

  /** An outline, clockwise from above, pulled up from one height to another. */
  block(edge: [number, number][], low: number, high: number, color: string, roof = color) {
    edge.forEach(([a, r], i) => {
      const [b, q] = edge[(i + 1) % edge.length];
      const [facingAlong, facingRight] = [q - r, a - b];
      if (this.faces(facingAlong, facingRight)) this.flat(facingRight * this.cos > Math.abs(facingAlong * this.sin) ? color : darker(color, 0.12), [[a, r, high], [b, q, high], [b, q, low], [a, r, low]]);
    });
    this.flat(roof, edge.map(([a, r]): Point => [a, r, high]));
  }

  box(back: number, front: number, half: number, low: number, high: number, color: string, roof?: string) {
    this.block([[front, -half], [front, half], [back, half], [back, -half]], low, high, color, roof);
  }

  /** A panel on whichever long side can be seen. */
  side(back: number, front: number, half: number, low: number, high: number, color: string, width = 0) {
    for (const s of [-half, half]) if (this.faces(0, s)) this.flat(color, [[back, s, high], [front, s, high], [front, s, low], [back, s, low]], width);
  }

  /** A panel on the front or the back. */
  end(along: number, half: number, low: number, high: number, color: string, width = 0) {
    if (this.faces(along, 0)) this.flat(color, [[along, -half, high], [along, half, high], [along, half, low], [along, -half, low]], width);
  }
}

/** The outline of a hull, with the bow at the front. */
const hull = (half: number, stern = -50, bow = 50): [number, number][] => [[bow, 0], [bow - 16, half * 0.72], [bow - 34, half], [stern, half * 0.8], [stern, -half * 0.8], [bow - 34, -half], [bow - 16, -half * 0.72]];

function wake(s: Solids, half: number) {
  for (const side of [-1, 1]) {
    s.line("#fbfdff", 4, [30, side * (half + 3), 0], [-46, side * (half + 8), 0], [-64, side * (half + 14), 0]);
    s.line("#fbfdff", 2.6, [-58, side * half * 0.5, 0], [-72, side * half * 0.7, 0]);
  }
}

function wheels(s: Solids, half: number, ...alongs: number[]) {
  for (const along of alongs) for (const side of [-half, half]) if (s.faces(0, side)) s.line(INK, 9, [along - 1, side, 3.4], [along + 1, side, 3.4]);
}

const MODELS: Record<Model, (s: Solids, color: string, frame: number) => void> = {
  bus(s, color) {
    s.flat("rgb(43 42 53 / 0.25)", [[54, -17, 0], [54, 17, 0], [-54, 17, 0], [-54, -17, 0]], 0);
    s.box(-50, 50, 13, 4, 32, color, mix(color, WHITE, 0.7));
    s.side(-46, 46, 13, 18, 28, GLASS, 2);
    for (const along of [-28, -10, 8, 26]) s.side(along - 1, along + 1, 13, 18, 28, INK);
    s.side(-49, 49, 13, 10, 14, WHITE);
    s.end(50, 11, 14, 26, GLASS, 2);
    s.end(50, 9, 27.5, 31, AMBER);
    s.end(-50, 10, 19, 28, GLASS, 2);
    wheels(s, 13, -30, 32);
    s.box(-34, -8, 7, 32, 35.5, WHITE);
  },
  max(s, color) {
    s.flat("rgb(43 42 53 / 0.25)", [[52, -13, 0], [52, 13, 0], [-52, 13, 0], [-52, -13, 0]], 0);
    s.block([[50, -6], [50, 6], [44, 9], [-44, 9], [-50, 6], [-50, -6], [-44, -9], [44, -9]], 3, 22, WHITE, "#dfe3e6");
    s.side(-43, 43, 9, 12, 18.5, GLASS, 2);
    for (const along of [-22, 0, 22]) s.side(along - 3, along + 3, 9, 5, 18.5, darker(WHITE, 0.16), 2);
    s.side(-44, 44, 9, 5, 9, color);
    for (const along of [50, -50]) {
      s.end(along, 5, 11, 18, GLASS, 2);
      s.end(along, 5.5, 4, 8.5, color);
    }
    s.box(-20, 16, 4, 22, 24.5, "#c9c8c6");
  },
  streetcar(s, color) {
    s.flat("rgb(43 42 53 / 0.25)", [[52, -14, 0], [52, 14, 0], [-52, 14, 0], [-52, -14, 0]], 0);
    s.block([[50, -5], [50, 5], [42, 10], [-42, 10], [-50, 5], [-50, -5], [-42, -10], [42, -10]], 3, 25, color, mix(color, WHITE, 0.6));
    s.side(-41, 41, 10, 12, 21, GLASS, 2);
    for (const along of [-18, 18]) s.side(along - 1.5, along + 1.5, 10, 3, 25, INK);
    s.side(-42, 42, 10, 5, 8, WHITE);
    for (const along of [50, -50]) s.end(along, 4.4, 10, 21, GLASS, 2);
  },
  plane(s, color) {
    s.flat(WHITE, [[14, 0, 0], [-10, 52, 3], [-19, 52, 3], [-9, 0, 0]]);
    s.flat(WHITE, [[14, 0, 0], [-10, -52, 3], [-19, -52, 3], [-9, 0, 0]]);
    for (const side of [-19, 19]) {
      s.line(INK, 10, [-2, side, -3], [9, side, -3]);
      s.line("#c9c8c6", 5, [-2, side, -3], [9, side, -3]);
    }
    s.line(INK, 17, [-40, 0, 3], [43, 0, 0]);
    s.line(WHITE, 11.4, [-40, 0, 3], [43, 0, 0]);
    s.line(GLASS, 2.6, [-28, 0, 5], [34, 0, 3]);
    s.flat(WHITE, [[-37, 0, 4], [-50, 18, 5], [-55, 18, 5], [-49, 0, 4]]);
    s.flat(WHITE, [[-37, 0, 4], [-50, -18, 5], [-55, -18, 5], [-49, 0, 4]]);
    s.flat(color, [[-33, 0, 7], [-48, 0, 27], [-55, 0, 27], [-49, 0, 6]]);
  },
  // Drawn a good deal bigger than the traffic, or you'd never see who's riding.
  bike(s, color, frame) {
    const wheel = (along: number) => {
      const ring = Array.from({ length: 13 }, (_, i): Point => [along + Math.cos((i / 6) * Math.PI) * 12, 0, 12 + Math.sin((i / 6) * Math.PI) * 12]);
      s.line(INK, 4, ...ring);
      const turn = (frame / 4) * (Math.PI / 2);
      for (const spoke of [turn, turn + Math.PI / 2]) s.line("#8d8d95", 1.2, [along - Math.cos(spoke) * 10, 0, 12 + Math.sin(spoke) * 10], [along + Math.cos(spoke) * 10, 0, 12 - Math.sin(spoke) * 10]);
    };
    const leg = (side: number) => {
      const turn = -(frame / 4) * Math.PI * 2 + (side > 0 ? 0 : Math.PI);
      const foot: Point = [Math.cos(turn) * 6, side * 4, 13 + Math.sin(turn) * 6];
      const knee: Point = [foot[0] * 0.4 + 8, side * 4.6, 27 + Math.sin(turn) * 5];
      s.line(INK, 9, [-8, side * 3, 38], knee, foot);
      s.line("#4a5a78", 5, [-8, side * 3, 38], knee, foot);
    };
    const near = s.faces(0, 1) ? 1 : -1;
    s.flat("rgb(43 42 53 / 0.22)", [[32, -5, 0], [32, 5, 0], [-32, 5, 0], [-32, -5, 0]], 0);
    leg(-near);
    wheel(-19);
    wheel(19);
    s.line(INK, 6, [-19, 0, 12], [-9, 0, 32], [13, 0, 31], [0, 0, 13], [-9, 0, 32]);
    s.line("#fbfaf5", 3, [-19, 0, 12], [-9, 0, 32], [13, 0, 31], [0, 0, 13], [-9, 0, 32]);
    s.line(INK, 5, [19, 0, 12], [13, 0, 38]);
    s.line(INK, 4, [13, -8, 39], [13, 8, 39]);
    leg(near);
    s.line(INK, 20, [-8, 0, 42], [-1, 0, 58]);
    s.line(color, 14, [-8, 0, 42], [-1, 0, 58]);
    for (const side of [-near, near]) {
      s.line(INK, 8, [0, side * 6, 58], [13, side * 7, 41]);
      s.line(color, 4.4, [0, side * 6, 58], [12, side * 7, 42]);
    }
    s.line(INK, 25, [2, 0, 74], [2.1, 0, 74]);
    s.line("#e3a97c", 19, [2, 0, 74], [2.1, 0, 74]);
    // A helmet, since this is Portland.
    s.line(INK, 19, [-3, 0, 82], [5, 0, 82]);
    s.line(AMBER, 13, [-3, 0, 82], [5, 0, 82]);
  },
  paddleWheeler(s, color, frame) {
    wake(s, 13);
    const wheel = () => {
      s.box(-56, -44, 10, 1, 17, color);
      for (let i = 0; i < 4; i++) s.end(-56, 10, 2 + ((i + frame / 4) % 4) * 4, 3.4 + ((i + frame / 4) % 4) * 4, WHITE);
      s.side(-54, -46, 10, 7 + (frame % 2) * 3, 9 + (frame % 2) * 3, WHITE);
    };
    const towardUs = s.faces(1, 0);
    if (towardUs) wheel();
    s.block(hull(13, -43), 0, 7, WHITE, "#d9b98a");
    s.box(-40, 28, 9.5, 7, 15, WHITE);
    s.side(-37, 25, 9.5, 9, 13, GLASS);
    s.box(-34, 20, 7.5, 15, 22, WHITE, darker(WHITE, 0.08));
    s.side(-31, 17, 7.5, 16.5, 20.5, GLASS);
    s.side(-40, 28, 9.5, 14, 15.6, color);
    s.box(4, 14, 4.4, 22, 28, WHITE, color);
    for (const side of [-4, 4]) {
      s.line(INK, 6.4, [-8, side, 22], [-8, side, 41]);
      s.line(color, 3, [-8, side, 36], [-8, side, 38]);
    }
    if (!towardUs) wheel();
  },
  tug(s, color) {
    wake(s, 17);
    s.block(hull(17), 0, 11, color, "#c98a5a");
    s.side(-46, 18, 15.4, 2, 4, INK);
    s.box(-20, 20, 9, 11, 21, WHITE);
    s.side(-16, 16, 9, 14, 18, GLASS);
    s.box(-2, 17, 7, 21, 33, WHITE, "#d63a3f");
    s.side(1, 14, 7, 25, 30, GLASS);
    s.end(17, 6, 25, 30, GLASS);
    s.line(INK, 13, [-11, 0, 21], [-11, 0, 35]);
    s.line("#d63a3f", 8, [-11, 0, 22], [-11, 0, 34]);
  },
  dragonBoat(s, color, frame) {
    wake(s, 6);
    const reach = Math.sin((frame / 4) * Math.PI * 2) * 4;
    const crew = (side: number) => {
      for (let i = 0; i < 8; i++) {
        const along = -32 + i * 8.4;
        s.line(INK, 3, [along + 2, side * 3, 13], [along + reach, side * 11, Math.cos((frame / 4) * Math.PI * 2) * 2 + 2]);
        s.line(INK, 7.6, [along, side * 3, 8], [along, side * 3, 12]);
        s.line(["#3a2417", "#e3a97c", "#f6cdb0", "#8f5734"][(i * 3 + (side > 0 ? 1 : 0)) % 4], 4.4, [along, side * 3, 12], [along, side * 3, 13]);
      }
    };
    s.block([[46, 0], [34, 4.6], [-40, 4.6], [-50, 0], [-40, -4.6], [34, -4.6]], 0, 6, color);
    const near = s.faces(0, 1) ? 1 : -1;
    crew(-near);
    crew(near);
    // The head, and a tail to match.
    s.line(INK, 9, [44, 0, 5], [50, 0, 15], [58, 0, 15]);
    s.line("#5aa24a", 5, [44, 0, 5], [50, 0, 15], [58, 0, 15]);
    s.line(AMBER, 2.6, [50, 0, 18], [45, 0, 23]);
    s.line(INK, 6.4, [-47, 0, 5], [-54, 0, 14]);
    s.line("#5aa24a", 3, [-47, 0, 5], [-54, 0, 14]);
  },
  sailboat(s, color) {
    wake(s, 11);
    s.block(hull(12), 0, 9, color, "#d9b98a");
    s.side(-44, 18, 11, 5, 7, "#3c78c3");
    s.line(INK, 4, [4, 0, 9], [4, 0, 82]);
    s.flat(WHITE, [[1, 0, 79], [1, 0, 17], [-42, 0, 17]]);
    s.flat(mix("#d63a3f", WHITE, 0.15), [[7, 0, 70], [7, 0, 15], [45, 0, 12]]);
  },
  // Three decks, white and green, with a party on top.
  spirit(s, color) {
    wake(s, 12);
    s.block(hull(12), 0, 8, WHITE, "#d9b98a");
    s.side(-48, 17, 11, 4.6, 6.6, color);
    s.box(-46, 30, 10.4, 8, 14.5, WHITE);
    s.side(-43, 28, 10.4, 9.4, 13, GLASS);
    s.box(-46, 21, 9.6, 14.5, 21, WHITE, "#d9b98a");
    s.side(-43, 19, 9.6, 16, 19.6, GLASS);
    for (let along = -36; along < 28; along += 8) s.side(along, along + 1.4, 10.4, 9, 13.4, WHITE);
    for (let along = -36; along < 19; along += 8) s.side(along, along + 1.4, 9.6, 15.6, 20, WHITE);
    s.side(-46, 21, 9.6, 20.4, 21.6, color);
    for (const along of [-42, -14]) for (const side of [-8, 8]) s.line(INK, 1.6, [along, side, 21], [along, side, 27]);
    s.box(-44, -12, 9, 27, 28.4, color);
    s.box(4, 15, 6, 21, 27.5, WHITE, color);
    s.side(5.5, 13.5, 6, 23.4, 26.4, GLASS);
    s.end(15, 5, 23.4, 26.4, GLASS);
    for (const side of [-8.6, 8.6]) s.line(AMBER, 1.4, [-12, side, 27], [-4, side, 25], [6, side, 27]);
  },
  // Two barges lashed together, pushed from behind.
  barge(s, color) {
    wake(s, 12);
    const back = () => s.box(-50, -27, 8, 0, 7, color, "#c98a5a");
    const front = () => {
      s.block([[50, -8], [50, 8], [45, 11], [-26, 11], [-26, -11], [45, -11]], 0, 6, "#8c4a3c", "#b0a89c");
      s.line(INK, 1.6, [12, -11, 6], [12, 11, 6]);
      s.side(-25, 44, 11, 1.2, 2.6, WHITE);
    };
    for (const part of s.faces(1, 0) ? [back, front] : [front, back]) part();
  },
  containers(s, color) {
    const paints = ["#d9603f", "#3c78c3", "#e9b93a", "#5aa27a", "#e6dfd0", "#8a5a8c"];
    const ends = s.faces(1, 0) ? [-26, 0] : [0, -26];
    for (let i = 0; i < 6; i++) {
      const [low, back] = [Math.floor(i / 2) * 10, ends[i % 2]];
      const paint = paints[(paints.indexOf(color) + i * 5) % paints.length];
      s.box(back, back + 26, 22, low, low + 10, paint, mix(paint, WHITE, 0.25));
      for (let rib = 5; rib < 26; rib += 5) s.side(back + rib, back + rib + 1, 22, low + 1.5, low + 8.5, darker(paint, 0.2));
    }
  },
  wheelhouse(s, color) {
    s.box(-34, 34, 24, 0, 20, WHITE);
    s.side(-28, 28, 24, 6, 14, GLASS, 2);
    for (const side of [-15, 15]) {
      s.line(INK, 11, [-26, side, 20], [-26, side, 56]);
      s.line(color, 7, [-26, side, 21], [-26, side, 55]);
    }
    s.box(-14, 24, 17, 20, 50, WHITE);
    s.side(-9, 19, 17, 28, 38, GLASS, 2);
    s.box(-10, 24, 19, 50, 72, WHITE, color);
    s.side(-6, 20, 19, 55, 67, GLASS, 2);
    s.end(24, 16, 55, 67, GLASS, 2);
    s.line(INK, 3, [0, 0, 72], [0, 0, 88]);
  },
  tallShip(s, color) {
    wake(s, 11);
    s.line(INK, 4.4, [44, 0, 9], [62, 0, 16]);
    s.line("#c98a5a", 2, [44, 0, 9], [61, 0, 16]);
    s.block(hull(11), 0, 9, color, "#d9b98a");
    s.side(-48, 16, 10, 4, 6.4, WHITE);
    for (let i = -44; i < 14; i += 8) s.side(i, i + 2.6, 10, 4.3, 6, INK);
    s.box(-50, -32, 8.6, 9, 14, color, "#d9b98a");
    s.box(-14, -4, 4, 9, 12.5, WHITE);
  },
  mast(s, color) {
    s.line(INK, 5, [0, 0, 0], [0, 0, 92]);
    // Three sails, each a little smaller and full of wind.
    for (const [low, high, wide] of [[14, 40, 27], [42, 64, 22], [66, 82, 16]]) {
      s.flat("#fdf6e3", [[0, -wide * 0.86, high], [0, wide * 0.86, high], [7, wide, low], [7, -wide, low]]);
      s.line("#8a5a3c", 3, [0, -wide * 0.95, high], [0, wide * 0.95, high]);
    }
    s.flat(color, [[0, 0, 94], [-15, 0, 91], [0, 0, 87]], 2);
  },
};

export function drawVehicle(pen: Pen, model: Model, color: string, turn: number, frame: number) {
  pen.lineCap = "round";
  pen.lineJoin = "round";
  MODELS[model](new Solids(pen, turn), color, frame);
}
