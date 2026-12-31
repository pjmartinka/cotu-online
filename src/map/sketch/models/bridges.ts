// Simple models of the bridges over the Willamette, of I-5 over the Columbia, and of the one for bikes over I-84. Spans and tower heights
// follow the real ones, but roadways sit lower than in life, because the map's
// ground is flat and the ramps need to come down to it.
import { BIKE_BRIDGE, alongBikeBridge } from "../../bikeBridge";
import { HAWTHORNE_TRIM, bridgeColors } from "../../bridgeColors";
import { ink, rgb } from "../../palette";
import riverBridges from "../../riverBridges.json";
import { type Flat, toMeters } from "../../ground";
import { ease } from "../../../traffic/Path";
import { meetDeck, wholeRoads } from "./bridgeEnds";
import type { Landmark } from "./landmark";
import { PAVEMENT, type RaisedRoad, STRIPE, addRaisedRoads, heightOn, jointed, listedRoads, sameWay } from "./raisedRoads";
import { Axis, type Color, type Shapes, type Vec } from "./Shapes";

type Bridge = {
  name: string;
  /** The two river banks. */
  from: Flat;
  to: Flat;
  width: number;
  deck: number;
  /** Where the modeled part starts and ends, in meters from the first bank. */
  span: Flat;
  rampWidth: number;
  /** Which banks its roads in raisedRoads.json are for, if not just the first. */
  listedBanks?: "both" | "far";
  /** Really two bridges, side by side. */
  twin?: boolean;
  /** The part that opens for tall ships, in meters from the first bank. */
  opens?: Flat;
  build: (b: Builder) => void;
};

const range = (from: number, to: number, steps: number) =>
  Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps);

class Builder {
  constructor(
    readonly name: string,
    readonly shapes: Shapes,
    readonly axis: Axis,
    readonly half: number,
    readonly deck: number,
    readonly roadColor: Color,
  ) {}

  /** Runs `draw` with another color, then goes back to the bridge's own. */
  painted(color: Color, draw: () => void) {
    const before = this.shapes.color;
    this.shapes.color = color;
    draw();
    this.shapes.color = before;
  }

  private flat(t: number, side = 0) {
    return this.axis.at(t, side, 0).slice(0, 2) as Flat;
  }

  /** Whatever `draw` adds goes straight up this far when the bridge opens. Weights go down. */
  lift(up: number, t: number, draw: () => void) {
    const at = (open: number) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, up * ease(open), 1];
    this.shapes.moving({ bridge: this.name, spot: this.flat(t), at }, draw);
  }

  /** Two halves that tip up and away from each other. `draw` gets the start and end of each. */
  leaves(t0: number, t1: number, draw: (from: number, to: number) => void) {
    const middle = (t0 + t1) / 2;
    for (const [hinge, from, to] of [[t0, t0, middle], [t1, middle, t1]]) {
      const [x, y] = this.flat(hinge);
      const [dx, dy] = [(this.flat(middle)[0] - x) / Math.abs(middle - hinge), (this.flat(middle)[1] - y) / Math.abs(middle - hinge)];
      const at = (open: number) => {
        const angle = STEEPEST * ease(open);
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        // Turns around the hinge, in the upright plane that runs along the road.
        const turn = (vx: number, vy: number, vz: number) => {
          const along = vx * dx + vy * dy;
          const [far, high] = [along * c - vz * s, along * s + vz * c];
          return [vx + (far - along) * dx, vy + (far - along) * dy, high];
        };
        const [hx, hy, hz] = turn(x, y, this.deck);
        return [...turn(1, 0, 0), 0, ...turn(0, 1, 0), 0, ...turn(0, 0, 1), 0, x - hx, y - hy, this.deck - hz, 1];
      };
      this.shapes.moving({ bridge: this.name, spot: [x, y], at }, () => draw(from, to));
    }
  }

  /** Another bridge of this kind, right next to it. */
  beside(side: number, half: number) {
    return new Builder(this.name, this.shapes, new Axis(this.flat(0, side), this.flat(this.axis.length, side)), half, this.deck, this.roadColor);
  }

  line(a: Vec, b: Vec, width = 1.4) {
    this.shapes.beam(this.axis.at(...a), this.axis.at(...b), width);
  }

  box(t0: number, t1: number, s0: number, s1: number, z0: number, z1: number, topScale = 1) {
    const corner = (t: number, s: number): Flat => {
      const [x, y] = this.axis.at(t, s, 0);
      return [x, y];
    };
    this.shapes.prism([corner(t0, s0), corner(t1, s0), corner(t1, s1), corner(t0, s1)], z0, z1, topScale);
  }

  road(t0: number, t1: number, z = this.deck, thickness = 2) {
    this.painted(this.roadColor, () => this.box(t0, t1, -this.half, this.half, z - thickness, z));
  }

  pier(t: number, top = this.deck - 2, thickness = 7) {
    this.box(t - thickness / 2, t + thickness / 2, -this.half * 0.95, this.half * 0.95, 0, top);
  }

  /** A curve on both sides of the road. */
  curve(points: Flat[], width = 1.8, side = this.half) {
    for (const s of [-side, side]) {
      for (let i = 1; i < points.length; i++) {
        this.line([points[i - 1][0], s, points[i - 1][1]], [points[i][0], s, points[i][1]], width);
      }
    }
  }

  /** Two walls of crossed beams between a lower and an upper curve. */
  truss(t0: number, t1: number, panels: number, low: (t: number) => number, high: (t: number) => number, roof = true) {
    const ts = range(t0, t1, panels);
    this.curve(ts.map((t) => [t, low(t)]));
    this.curve(ts.map((t) => [t, high(t)]));
    ts.forEach((t, i) => {
      for (const s of [-this.half, this.half]) {
        this.line([t, s, low(t)], [t, s, high(t)], 1.1);
        if (i === 0) continue;
        const before = ts[i - 1];
        // Diagonals lean towards the middle of the span.
        if (i <= panels / 2) this.line([before, s, high(before)], [t, s, low(t)], 1);
        else this.line([before, s, low(before)], [t, s, high(t)], 1);
      }
      if (roof && high(t) > this.deck + 5) this.line([t, -this.half, high(t)], [t, this.half, high(t)], 0.9);
    });
  }

  /** An open tower of four legs with cross bracing, as on the lift bridges. */
  liftTower(t: number, depth: number, bottom: number, top: number) {
    for (const s of [-this.half, this.half]) {
      for (const side of [t - depth / 2, t + depth / 2]) this.line([side, s, bottom], [side, s, top], 1.9);
      const levels = range(bottom, top, 5);
      levels.forEach((z, i) => {
        this.line([t - depth / 2, s, z], [t + depth / 2, s, z], 1);
        if (i > 0) this.line([t - depth / 2, s, levels[i - 1]], [t + depth / 2, s, z], 0.9);
      });
    }
    for (const z of [top, top - 7]) {
      for (const side of [t - depth / 2, t + depth / 2]) this.line([side, -this.half, z], [side, this.half, z], 1.4);
    }
    this.line([t, -this.half, top], [t, this.half, top - 7], 1);
    this.line([t, this.half, top], [t, -this.half, top - 7], 1);
  }

  /** A little eight-sided Italian tower with a red cap, a good bit bigger than life. */
  tower(t: number, side: number, walls: Color) {
    const at = this.axis.at(t, side, 0).slice(0, 2) as Flat;
    const { deck, shapes } = this;
    this.painted(walls, () => {
      shapes.turned(at, [[4.2, deck - 3], [4.2, deck + 2], [3.4, deck + 2.6], [3.2, deck + 12]], 8);
      shapes.turned(at, [[4.4, deck + 12], [4.4, deck + 13], [2.7, deck + 13.1], [2.7, deck + 16.4], [3.6, deck + 16.5], [3.6, deck + 17.2]], 8);
    });
    this.painted(rgb("#5c6670"), () => {
      const windows = (radius: number, wide: number, low: number, high: number) => {
        for (let i = 0; i < 8; i++) {
          const middle = ((i + 0.5) / 8) * Math.PI * 2;
          const flat = radius * Math.cos(Math.PI / 8) + 0.08;
          const spot = (across: number, z: number): Vec => [
            at[0] + Math.cos(middle) * flat - Math.sin(middle) * across,
            at[1] + Math.sin(middle) * flat + Math.cos(middle) * across,
            deck + z,
          ];
          shapes.polygon([spot(-wide, high), spot(wide, high), spot(wide, low), spot(-wide, low)], true);
        }
      };
      windows(2.7, 0.7, 13.7, 15.9);
      windows(3.28, 0.5, 7, 10);
    });
    this.painted(rgb("#d4553f"), () => {
      shapes.turned(at, [[4.1, deck + 17.2], [3.3, deck + 19.2], [1.6, deck + 20.8], [0.01, deck + 21.4]], 8);
      this.line([t, side, deck + 21], [t, side, deck + 24], 0.4);
    });
  }

  /** The small house for the bridge operator, beside the road. */
  house(t: number, side: number, height: number, roof = 5) {
    const middle = side * (this.half + 3);
    this.box(t - 3.5, t + 3.5, middle - 3.5, middle + 3.5, 0, this.deck + height);
    if (roof > 0) this.box(t - 4.4, t + 4.4, middle - 4.4, middle + 4.4, this.deck + height, this.deck + height + roof, 0.05);
  }
}

const STEEPEST = 1.15; // How far the halves of a drawbridge tip up, where 1.57 is straight up.

const hump = (t: number, t0: number, t1: number) => 1 - ((2 * (t - t0)) / (t1 - t0) - 1) ** 2;

const bridges: Bridge[] = [
  {
    // Suspension bridge with a pair of pointed towers.
    name: "Saint Johns Bridge",
    from: [-122.76662, 45.58421],
    to: [-122.76223, 45.58629],
    width: 18,
    deck: 42,
    span: [-105, 512],
    rampWidth: 16,
    build(b) {
      const towers = [22, 390];
      const top = 104;
      b.road(-105, 512);
      const cable = (t: number) => b.deck + 4 + (top - b.deck - 4) * ((t - 206) / 184) ** 2;
      const points = range(towers[0], towers[1], 24).map((t): Flat => [t, cable(t)]);
      b.curve(points, 1.8);
      b.curve([[-105, b.deck], [towers[0], top]], 1.8);
      b.curve([[towers[1], top], [512, b.deck]], 1.8);
      for (const s of [-b.half, b.half]) {
        for (const [t, z] of points) b.line([t, s, b.deck], [t, s, z], 0.45);
        for (let t = -85; t < 15; t += 17) {
          const z = b.deck + ((top - b.deck) * (t + 105)) / 127;
          b.line([t, s, b.deck], [t, s, z], 0.45);
          b.line([412 - t, s, b.deck], [412 - t, s, z], 0.45);
        }
      }
      for (const t of towers) {
        b.box(t - 6, t + 6, -b.half - 4, b.half + 4, 0, 9);
        for (const s of [-b.half, b.half]) {
          b.box(t - 3, t + 3, s - 2.4, s + 2.4, 9, top);
          // Spires.
          b.box(t - 2, t + 2, s - 1.6, s + 1.6, top, top + 17, 0.04);
        }
        // Pointed arches, over the road and at the top.
        for (const [base, peak] of [[b.deck + 14, b.deck + 28], [top - 18, top - 3]]) {
          b.line([t, -b.half, base], [t, 0, peak], 2);
          b.line([t, b.half, base], [t, 0, peak], 2);
          b.line([t, -b.half, peak], [t, b.half, peak], 2);
        }
        b.line([t, -b.half, 12], [t, b.half, b.deck - 4], 1.3);
        b.line([t, b.half, 12], [t, -b.half, b.deck - 4], 1.3);
      }
      for (const t of [-60, -105, 467, 512]) b.pier(t, b.deck - 2, 4);
    },
  },
  {
    // Railroad bridge below St. Johns: a lift span between two tall towers.
    name: "Railroad Bridge 5.1",
    from: [-122.74956, 45.57501],
    to: [-122.74507, 45.57871],
    width: 10,
    deck: 13,
    span: [0, 540],
    rampWidth: 8,
    opens: [196, 344],
    build(b) {
      b.road(0, 196);
      b.road(344, 540);
      for (const [t0, t1] of [[20, 105], [105, 190], [350, 435], [435, 520]]) {
        b.truss(t0, t1, 6, () => b.deck, (t) => b.deck + 9 + 7 * hump(t, t0, t1));
        b.pier(t1);
      }
      b.lift(26, 270, () => {
        b.road(196, 344);
        b.truss(196, 344, 10, () => b.deck, (t) => b.deck + 13 + 10 * hump(t, 196, 344));
      });
      for (const t of [190, 350]) {
        b.pier(t, b.deck - 2, 12);
        b.liftTower(t, 12, b.deck, 70);
        b.lift(-26, t, () => b.box(t - 4, t + 4, -b.half * 0.8, b.half * 0.8, 54, 64));
      }
    },
  },
  {
    // Tied arch: the arch dives through the double roadway to its feet.
    name: "Fremont Bridge",
    from: [-122.68432, 45.53684],
    to: [-122.68154, 45.53911],
    width: 24,
    deck: 42,
    span: [-150, 483],
    rampWidth: 12,
    listedBanks: "both",
    build(b) {
      const middle = 166;
      b.road(-150, 483);
      b.road(-150, 483, b.deck - 8, 1.6);
      const arch = (d: number) =>
        d <= 191 ? 102 - 60 * (d / 137) ** 2 + Math.max(0, d - 137) * 0.35 : 9.5 + 25 * Math.min(1, (d - 191) / 118) ** 0.7;
      const points = range(-309, 309, 44).map((d): Flat => [middle + d, Math.max(8, arch(Math.abs(d)))]);
      b.curve(points, 3.4);
      b.curve(points.filter(([, z]) => z > b.deck).map(([t, z]) => [t, z - 5]), 1.4);
      for (const s of [-b.half, b.half]) {
        for (const [t, z] of points) b.line([t, s, Math.min(z, b.deck - 8)], [t, s, Math.max(z, b.deck)], z > b.deck ? 0.6 : 1.2);
      }
      for (const [t, z] of points) if (z > b.deck + 16) b.line([t, -b.half, z], [t, b.half, z], 1);
      for (const d of [-191, 191]) b.pier(middle + d, 9, 16);
      for (const d of [-309, 309]) b.pier(middle + d, b.deck - 9, 6);
    },
  },
  {
    // A row of humped trusses, with a drawbridge in the middle.
    name: "Broadway Bridge",
    from: [-122.67535, 45.53118],
    to: [-122.67281, 45.5326],
    width: 16,
    deck: 24,
    span: [-90, 318],
    listedBanks: "both",
    rampWidth: 15,
    opens: [81, 164],
    build(b) {
      b.road(-90, 81);
      b.road(164, 318);
      const joints = [-90, -4, 80, 165, 250, 318];
      for (let i = 1; i < joints.length; i++) {
        const [t0, t1] = [joints[i - 1] + 1, joints[i] - 1];
        if (i === 3) {
          // The two leaves are tallest at their hinges and thin in the middle.
          const height = (t: number) => b.deck + 6 + 13 * Math.abs((2 * (t - t0)) / (t1 - t0) - 1) ** 1.4;
          b.leaves(t0, t1, (from, to) => {
            b.road(from, to);
            b.truss(from, to, 4, () => b.deck, height);
          });
        } else {
          b.truss(t0, t1, 7, () => b.deck, (t) => b.deck + 7 + 11 * hump(t, t0, t1));
        }
      }
      for (const t of joints) b.pier(t, b.deck - 2, t === 80 || t === 165 ? 14 : 6);
      b.house(80, 1, 7, 4);
      b.house(165, -1, 7, 4);
    },
  },
  {
    // Two decks and a lift span between two towers. The lower deck slides up into the upper one.
    name: "Steel Bridge",
    from: [-122.67055, 45.52698],
    to: [-122.66787, 45.52808],
    width: 22,
    deck: 21,
    span: [-6, 248],
    rampWidth: 11,
    opens: [92, 150],
    build(b) {
      const low = 9;
      const top = b.deck + 11;
      for (const [t0, t1] of [[-6, 92], [150, 248]]) {
        b.road(t0, t1);
        b.road(t0, t1, low, 1.6);
      }
      for (const [t0, t1] of [[0, 86], [156, 242]]) b.truss(t0, t1, 6, () => low, (t) => top + 4 * hump(t, t0, t1));
      b.lift(20, 121, () => {
        b.road(92, 150);
        b.truss(92, 150, 6, () => b.deck, () => top);
      });
      b.lift(26, 121, () => {
        b.road(92, 150, low, 1.6);
        for (const t of range(92, 150, 6)) for (const s of [-b.half, b.half]) b.line([t, s, low], [t, s, b.deck], 1.1);
      });
      for (const t of [89, 153]) {
        b.pier(t, low - 1, 10);
        b.liftTower(t, 11, low, 68);
        // Counterweights hang high while the span is down.
        b.lift(-20, t, () => b.box(t - 4, t + 4, -b.half * 0.7, b.half * 0.7, 50, 60));
      }
      for (const t of [0, 242]) b.pier(t, low - 1);
    },
  },
  {
    // Drawbridge with two small Italian-looking towers and arched trusses.
    name: "Burnside Bridge",
    from: [-122.66915, 45.52309],
    to: [-122.6659, 45.52302],
    width: 26,
    deck: 19,
    span: [-20, 274],
    rampWidth: 24,
    opens: [96, 158],
    build(b) {
      const concrete = rgb("#ece2cb");
      b.road(-20, 96);
      b.road(158, 274);
      // Even trusses under the ends, and an arch under the part that opens.
      const low = b.deck - 11;
      for (const [t0, t1] of [[4, 80], [174, 250]]) b.truss(t0, t1, 8, () => low, () => b.deck - 2, false);
      b.leaves(96, 158, (from, to) => {
        b.road(from, to);
        b.truss(from, to, 4, (t) => low + 7 * hump(t, 96, 158), () => b.deck - 2, false);
      });
      b.painted(concrete, () => {
        for (const t of [2, 252]) b.pier(t);
      });
      for (const t of [88, 166]) {
        // Piers shaped like boats, with the river's blue stain around the bottom.
        const boat = (r: number, end: number) =>
          ([[0, -end], [r, -b.half], [r, b.half], [0, end], [-r, b.half], [-r, -b.half]] as Flat[]).map(
            ([along, side]) => b.axis.at(t + along, side, 0).slice(0, 2) as Flat,
          );
        b.painted(rgb("#9db9c4"), () => b.shapes.prism(boat(9, b.half + 15), 0, 3));
        b.painted(concrete, () => {
          b.shapes.prism(boat(8.4, b.half + 14), 3, 8);
          b.box(t - 7, t + 7, -b.half - 2, b.half + 7, 8, b.deck - 2);
          b.box(t - 6, t + 6, b.half + 0.5, b.half + 8, b.deck - 2, b.deck + 1.6);
        });
        b.tower(t, b.half + 4.5, concrete);
      }
      // Frames over the road, for the lights that stop you when a boat comes.
      b.painted(rgb("#aab2b6"), () => {
        for (const t of [48, 206]) {
          for (const s of [-b.half, b.half]) b.line([t, s, b.deck], [t, s, b.deck + 8], 0.8);
          for (const z of [6.2, 8]) b.line([t, -b.half, b.deck + z], [t, b.half, b.deck + z], 0.7);
          for (const s of [-5, 5]) b.box(t - 0.6, t + 0.6, s - 0.8, s + 0.8, b.deck + 4.2, b.deck + 7);
        }
      });
    },
  },
  {
    // A plain, low drawbridge with a control room at each pier.
    name: "Morrison Bridge",
    from: [-122.67112, 45.51823],
    to: [-122.66756, 45.51734],
    width: 26,
    deck: 19,
    span: [6, 262],
    rampWidth: 12,
    opens: [108, 187],
    build(b) {
      b.road(6, 108, b.deck, 2.6);
      b.road(187, 262, b.deck, 2.6);
      const arch = (from: number, to: number, panels: number, t0 = from, t1 = to) =>
        b.truss(from, to, panels, (t) => 8 + (b.deck - 12) * hump(t, t0, t1), () => b.deck - 2.6, false);
      arch(22, 100, 8);
      arch(195, 262, 8);
      b.leaves(108, 187, (from, to) => {
        b.road(from, to, b.deck, 2.6);
        arch(from, to, 4, 108, 187);
      });
      for (const t of [104, 191]) {
        b.pier(t, b.deck - 2, 14);
        b.house(t, 1, 9, 0);
      }
      for (const t of [20, 260]) b.pier(t);
    },
  },
  {
    // The old lift bridge: six truss spans, two towers, two big red weights.
    name: "Hawthorne Bridge",
    from: [-122.67322, 45.51382],
    to: [-122.66827, 45.51248],
    width: 20,
    deck: 14,
    span: [2, 412],
    rampWidth: 9,
    opens: [142, 206],
    build(b) {
      b.road(2, 142);
      b.road(206, 412);
      const truss = (t0: number, t1: number) => b.truss(t0, t1, 7, () => b.deck, (t) => b.deck + 6.5 + 5 * hump(t, t0, t1));
      const joints = [2, 69, 137, 211, 279, 346, 412];
      for (let i = 1; i < joints.length; i++) {
        if (i !== 3) truss(joints[i - 1] + 1.5, joints[i] - 1.5);
      }
      b.lift(22, 174, () => {
        b.road(142, 206);
        truss(142, 206);
        // The operator's house rides along on top.
        b.box(170, 178, -4, 4, b.deck + 11.5, b.deck + 17);
        b.box(169, 179, -5, 5, b.deck + 17, b.deck + 20, 0.05);
      });
      for (const t of joints) b.pier(t);
      for (const t of [137, 211]) {
        b.liftTower(t, 9, b.deck, 54);
        b.lift(-19, t, () => b.painted(rgb(HAWTHORNE_TRIM), () => b.box(t - 3.5, t + 3.5, -b.half * 0.85, b.half * 0.85, 37, 49)));
      }
    },
  },
  {
    // Freeway bridge: two decks stacked in a plain truss.
    name: "Marquam Bridge",
    from: [-122.67104, 45.50681],
    to: [-122.66707, 45.50928],
    width: 22,
    deck: 38,
    span: [20, 393],
    listedBanks: "both",
    rampWidth: 13,
    build(b) {
      b.road(20, 393);
      b.road(20, 393, b.deck - 9, 1.6);
      const piers = [48, 139, 273, 364];
      const nearest = (t: number) => Math.min(Math.abs(t - 139), Math.abs(t - 273));
      const low = (t: number) => b.deck - 11 - 9 * Math.max(0, 1 - nearest(t) / 50) ** 1.5;
      b.truss(20, 393, 28, low, () => b.deck - 2, false);
      for (const t of piers) b.pier(t, low(t), 6);
    },
  },
  {
    // Cable-stayed bridge for trains, buses, bikes and feet.
    name: "Tilikum Crossing",
    from: [-122.66898, 45.50367],
    to: [-122.66498, 45.50624],
    width: 18,
    deck: 21,
    span: [-26, 450],
    listedBanks: "both",
    rampWidth: 14,
    build(b) {
      b.road(-26, 450, b.deck, 1.6);
      const top = 60;
      for (const t of [93, 331]) {
        b.box(t - 9, t + 9, -b.half - 5, b.half + 5, 0, 4);
        for (const s of [-1, 1]) {
          b.line([t, s * (b.half + 3), 4], [t, s * (b.half + 1), b.deck], 3);
          b.line([t, s * (b.half + 1), b.deck], [t, s * 3.4, top], 2.8);
          for (let i = 1; i <= 7; i++) {
            for (const way of [-1, 1]) {
              b.line([t + way * i * 16.3, s * b.half, b.deck], [t, s * 4, top - 13 + i * 1.7], 0.5);
            }
          }
        }
        b.line([t, -b.half - 1, b.deck - 2], [t, b.half + 1, b.deck - 2], 2.4);
      }
      for (const t of [-26, 450]) b.pier(t, b.deck - 2, 4);
    },
  },
  {
    // Long, thin road on a truss that swoops down to its piers.
    name: "Ross Island Bridge",
    from: [-122.66754, 45.50099],
    to: [-122.66164, 45.50146],
    width: 14,
    deck: 34,
    span: [-60, 520],
    listedBanks: "far",
    rampWidth: 13,
    build(b) {
      b.road(-60, 520);
      const piers = [52, 150, 313, 411];
      const low = (t: number) => {
        const d = Math.min(Math.abs(t - 150), Math.abs(t - 313));
        return b.deck - 6 - 17 * Math.max(0, 1 - d / 78) ** 1.8;
      };
      b.truss(52, 411, 32, low, () => b.deck - 2, false);
      for (const t of piers) b.pier(t, low(t), 6);
      for (const t of [-60, -4, 465, 520]) b.pier(t, b.deck - 2, 3);
    },
  },
  {
    // Three slim arches under the road.
    name: "Sellwood Bridge",
    from: [-122.66757, 45.46428],
    to: [-122.66359, 45.46427],
    width: 18,
    deck: 22,
    span: [-50, 362],
    rampWidth: 16,
    build(b) {
      b.road(-50, 362);
      for (const [t0, t1] of [[-46, 83], [85, 227], [229, 358]]) {
        const points = range(t0, t1, 14).map((t): Flat => [t, 3 + (b.deck - 6) * hump(t, t0, t1)]);
        b.curve(points, 2.2);
        for (const s of [-b.half, b.half]) for (const [t, z] of points) b.line([t, s, z], [t, s, b.deck], 0.9);
      }
      for (const t of [-46, 84, 228, 358]) b.pier(t, 5, 9);
    },
  },
  {
    // For bikes and feet, over the Banfield. Two white arches lean away from each other, and dive under the deck at one end.
    ...BIKE_BRIDGE,
    deck: 8.5,
    span: [37, 95.5],
    rampWidth: BIKE_BRIDGE.width,
    build(b) {
      const { length } = b.axis;
      const deck = (t: number) => b.deck * ease(Math.min(t, length - t) / 37);
      b.painted(PAVEMENT, () => b.road(37, 95.5));
      b.painted(STRIPE, () => {
        for (let t = 40; t < 93; t += 6) b.line([t, 0, b.deck + 0.2], [t + 3, 0, b.deck + 0.2], 0.5);
      });
      const edge = b.half - 0.3;
      b.painted(rgb("#a9afb5"), () => {
        for (const s of [-edge, edge]) {
          for (let t = 6; t < length - 6; t += 4) {
            b.line([t, s, deck(t) + 1.5], [t + 4, s, deck(t + 4) + 1.5], 0.3);
            b.line([t, s, deck(t)], [t, s, deck(t) + 1.5], 0.3);
          }
        }
      });
      const arch = range(12, 104, 18).map((t): Vec => [t, b.half + 0.4 + 3 * hump(t, 12, 104), 1 + 15.5 * hump(t, 12, 104)]);
      // White on white needs real ink.
      b.shapes.ownInk = false;
      b.shapes.newPart();
      for (const side of [-1, 1]) {
        const at = ([t, s, z]: Vec): Vec => [t, s * side, z];
        arch.forEach((p, i) => {
          if (i) b.line(at(arch[i - 1]), at(p), 1.6);
          if (p[2] > deck(p[0]) + 1) b.line(at(p), [p[0], b.half * side, deck(p[0])], 0.4);
        });
        // At the north end, they and two struts stand on one foot.
        for (const t of [92, 116]) b.line([104, side * (b.half + 0.4), 1], [t, side * (b.half - 0.6), deck(t) - 1], 0.9);
      }
      b.shapes.ownInk = true;
      b.painted(rgb("#c9c7c0"), () => b.box(101, 107, -b.half - 1.6, b.half + 1.6, 0, 1.6));
    },
  },
  {
    // I-5 to Vancouver: two green bridges side by side, a row of humps, and a lift by the far shore.
    name: "Interstate Bridge",
    from: [-122.677919, 45.6136],
    to: [-122.675221, 45.61811],
    width: 37,
    deck: 16,
    span: [-87, 975],
    rampWidth: 12,
    opens: [811, 887],
    twin: true,
    build(b) {
      const joints = [-87, -6, 75, 156, 237, 318, 399, 480, 561, 723, 807, 891, 975];
      const halves = [-12.5, 12.5].map((side) => b.beside(side, 6));
      const [t0, t1] = [811, 887];
      const lifted = (one: Builder) => {
        one.road(t0, t1);
        one.truss(t0, t1, 7, () => b.deck, (t) => b.deck + 7 + 5 * hump(t, t0, t1));
      };
      for (const one of halves) {
        one.road(-87, t0);
        one.road(t1, 975);
        for (let i = 1; i < joints.length; i++) {
          const [from, to] = [joints[i - 1] + 1.5, joints[i] - 1.5];
          const long = to - from > 100;
          if (from < t0 - 5 || from > t1) one.truss(from, to, long ? 12 : 7, () => b.deck, (t) => b.deck + 7 + (long ? 17 : 6) * hump(t, from, to));
        }
        b.painted(rgb("#d9d3c3"), () => joints.forEach((t) => one.pier(t, b.deck - 2, 6)));
        for (const t of [807, 891]) one.liftTower(t, 9, b.deck, 70);
      }
      b.lift(22, 849, () => halves.forEach(lifted));
      b.lift(-22, 849, () => {
        for (const one of halves) for (const t of [807, 891]) one.box(t - 3.5, t + 3.5, -5, 5, 54, 66);
      });
    },
  },
];

const distance = (a: Flat, b: Flat) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * Where a bridge's roads run, and how high. The ones leading up to it follow
 * the real ones, and climb from the street to the height of the bridge. Where
 * raisedRoads.json has them, those take the place of the ones on that bank.
 */
function roadsOf(bridge: Bridge) {
  const axis = new Axis(toMeters(...bridge.from), toMeters(...bridge.to));
  const [t0, t1] = bridge.span;
  const onBridge = (p: Flat) => {
    const [t, side] = axis.measure(p);
    return t > t0 && t < t1 && Math.abs(side) < bridge.width / 2 + 14;
  };
  const listed = listedRoads.filter((road) => road.bridge === bridge.name).map((road) => ({ ...road, line: jointed(road.line) }));
  const isListed = (t: number) => listed.length > 0 && ((t <= t0 && bridge.listedBanks !== "far") || (t >= t1 && bridge.listedBanks !== undefined));
  // The railroad bridge has no roads.
  const real = riverBridges.features.find((f) => f.properties.name === bridge.name)?.geometry.coordinates ?? [];
  const lines = real
    .map((line) => jointed(line.map(([longitude, latitude]): Vec => [...toMeters(longitude, latitude), 0])).map(([x, y]): Flat => [x, y]))
    .map((line) => line.filter((p) => !isListed(axis.measure(p)[0])));
  // Where a road really ends, not just where one square of map data stops.
  const streetEnds = lines.flatMap((line, i) =>
    (line.length ? [line[0], line[line.length - 1]] : []).filter(
      (end) => !onBridge(end) && !lines.some((other, j) => j !== i && other.some((p) => distance(p, end) < 9)),
    ),
  );
  const gateway = (p: Flat): Flat => {
    const [t] = axis.measure(p);
    const [x, y] = axis.at(t < (t0 + t1) / 2 ? t0 : t1, 0, 0);
    return [x, y];
  };
  const heightAt = (p: Flat) =>
    bridge.deck * Math.min(1, ...streetEnds.map((end) => ease(distance(p, end) / Math.max(20, distance(end, gateway(end)) - 12))));
  const madeUp: RaisedRoad[] = [];
  for (const line of lines) {
    // Only the parts before and after the bridge itself.
    let part: Vec[] = [];
    line.forEach((p, i) => {
      const next = line[i + 1];
      part.push([...p, heightAt(p)]);
      if (next && !onBridge([(p[0] + next[0]) / 2, (p[1] + next[1]) / 2])) return;
      if (part.length > 1) madeUp.push({ width: bridge.rampWidth, line: part });
      part = [];
    });
  }
  const ramps = [...listed, ...wholeRoads(madeUp)];
  // The railroad bridge has none, and the bike bridge's fit as they are.
  if (bridge.name !== BIKE_BRIDGE.name) meetDeck(ramps, { axis, span: bridge.span, half: bridge.width / 2, twin: bridge.twin });
  return { bridge, axis, onBridge, ramps };
}

const roads = bridges.map(roadsOf);
/** Overpasses and interchanges that don't lead to any of the bridges. */
const loose: RaisedRoad[] = listedRoads.filter(({ bridge }) => !bridge).map((road) => ({ ...road, line: jointed(road.line) }));
const [looseX, looseY] = [0, 1].map((axis) => {
  const all = loose.flatMap(({ line }) => line.map((p) => p[axis]));
  return [Math.min(...all) - 20, Math.max(...all) + 20];
});
const STEEPEST_RAMP = 0.3;

/** How high the road under some wheels is: 0 on the ground, more on a bridge or its ramps. Freeways only count if asked for. */
export function roadHeight(p: Flat, heading: number, freeways = false): number {
  for (const { bridge, axis, onBridge, ramps } of roads) {
    const [t] = axis.measure(p);
    if (t < -1100 || t > axis.length + 700) continue;
    if (onBridge(p) && sameWay(axis.heading, heading)) return bridge.deck;
    const up = heightOn(ramps, p, heading, freeways);
    if (up !== undefined) return up;
  }
  if (p[0] < looseX[0] || p[0] > looseX[1] || p[1] < looseY[0] || p[1] > looseY[1]) return 0;
  return heightOn(loose, p, heading, freeways) ?? 0;
}

/** The same, and how steep it is there: meters up for every meter ahead. */
export function roadUnder([x, y]: Flat, heading: number, long: number): { up: number; rise: number } {
  const up = roadHeight([x, y], heading);
  if (!up) return { up, rise: 0 };
  const [dx, dy] = [(Math.cos(heading) * long) / 2, (Math.sin(heading) * long) / 2];
  const rise = (roadHeight([x + dx, y + dy], heading) - roadHeight([x - dx, y - dy], heading)) / long;
  // Any steeper, and one end is past the end of the road.
  return { up, rise: Math.abs(rise) < STEEPEST_RAMP ? rise : 0 };
}

const LANE_SIDE = 3.5; // How far right of the middle of their road buses and trains keep.
const HALF_BUS = 3; // Half as wide as one, and a bit of room.
const EASE_OVER = 25; // Meters at each end of a bridge.

/** The same spot, moved over if that's needed to be between the railings. The map's roads run a little off our straight bridges. */
export function ontoDeck(p: Flat, heading: number): Flat {
  for (const { bridge, axis, onBridge } of roads) {
    if (!onBridge(p) || !sameWay(axis.heading, heading)) continue;
    const [t, side] = axis.measure(p);
    const [t0, t1] = bridge.span;
    // The road is moved, not just the bus, so the two directions stay apart.
    const lane = LANE_SIDE * Math.sign(Math.cos(heading - axis.heading));
    const most = Math.max(0, bridge.width / 2 - LANE_SIDE - HALF_BUS);
    const inside = Math.min(most, Math.max(-most, side - lane)) + lane;
    const [x, y] = axis.at(t, side + (inside - side) * ease(Math.min(1, (t - t0) / EASE_OVER, (t1 - t) / EASE_OVER)), 0);
    return [x, y];
  }
  return p;
}

/** How high a freeway from the map data is here, where raisedRoads.json doesn't say: on a bridge, or on its made-up ramps. */
export function freewayHeight(p: Flat, heading: number): number {
  for (const { bridge, axis, onBridge, ramps } of roads) {
    const [t] = axis.measure(p);
    if (t < -1100 || t > axis.length + 1100) continue;
    if (onBridge(p) && sameWay(axis.heading, heading)) return bridge.deck;
    const up = heightOn(ramps.filter(({ way }) => !way), p, heading, true);
    if (up !== undefined) return up;
  }
  return heightOn(unsaid, p, heading, true) ?? 0;
}
const unsaid = loose.filter(({ freeway, way }) => freeway && !way);

/** The bridges with one freeway on top of another, each deck in the direction it's driven. */
export const freewayDecks = ([["Fremont Bridge", 42, "against"], ["Fremont Bridge", 34, "with"], ["Marquam Bridge", 38, "with"], ["Marquam Bridge", 29, "against"]] as const).map(([name, up, way]): Vec[] => {
  const { bridge: { span }, axis } = roads.find(({ bridge }) => bridge.name === name)!;
  const line = span.map((t) => axis.at(t, 0, up));
  return way === "with" ? line : line.reverse();
});

const bikeBridge = roads.find(({ bridge }) => bridge.name === BIKE_BRIDGE.name)!;
/** How high the deck of the bike bridge is, for people. 0 anywhere else. */
export const deckUnder = (p: Flat) => (alongBikeBridge(p) === undefined ? 0 : roadHeight(p, bikeBridge.axis.heading));

/** Real control houses that the map data has down in the water. The models have their own. */
export const controlHouses: Landmark = {
  replaces: ([[-122.67465, 45.53171], [-122.67362, 45.53202], [-122.66809, 45.52293], [-122.66704, 45.5229], [-122.66935, 45.51758], [-122.67017, 45.5178]] as const).map(([longitude, latitude]) => ({ at: toMeters(longitude, latitude), reach: 6 })),
};

/** The bridges that open, and which part of them does. */
export const drawbridges = roads.flatMap(({ bridge: { name, opens, width }, axis }) => (opens ? [{ name, axis, opens, half: width / 2 }] : []));
export type Drawbridge = (typeof drawbridges)[number];

export function addBridges(shapes: Shapes) {
  shapes.ownInk = true;
  for (const { bridge, axis, ramps } of roads) {
    shapes.color = rgb(bridgeColors[bridge.name]);
    // Roadways are a much paler version, so the steelwork stands out.
    const roadColor = shapes.color.map((value, i) => value * 0.32 + ink.paper[i] * 0.62);
    shapes.newPart();
    bridge.build(new Builder(bridge.name, shapes, axis, bridge.width / 2, bridge.deck, roadColor));
    addRaisedRoads(shapes, ramps, roadColor);
  }
  addRaisedRoads(shapes, loose, PAVEMENT);
  shapes.ownInk = false;
}
