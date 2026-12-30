import type { CustomRenderMethodInput, Map as MapLibreMap } from "maplibre-gl";
import { METER, ORIGIN } from "./ground";

type Raised = { x: number; y: number; up: number };

/** What the map is showing right now, for working out where things land on the screen. */
export class View {
  readonly width: number;
  readonly height: number;
  readonly zoom: number;
  readonly bearing: number;
  readonly pitch: number;
  /** How many meters one screen pixel covers. */
  readonly size: number;
  private readonly matrix: ArrayLike<number>;

  constructor(map: MapLibreMap, args: CustomRenderMethodInput) {
    const { clientWidth, clientHeight } = map.getContainer();
    this.width = clientWidth;
    this.height = clientHeight;
    this.zoom = map.getZoom();
    this.bearing = (map.getBearing() * Math.PI) / 180;
    this.pitch = (map.getPitch() * Math.PI) / 180;
    this.size = metersPerPixel(this.zoom);
    this.matrix = args.defaultProjectionData.mainMatrix as ArrayLike<number>;
  }

  /** Where a spot in meters is, in pixels from the top left, and how deep into the picture. */
  place(x: number, y: number, up: number) {
    const m = this.matrix;
    const wx = ORIGIN.x + x * METER;
    const wy = ORIGIN.y + y * METER;
    const wz = up * METER;
    const w = m[3] * wx + m[7] * wy + m[11] * wz + m[15];
    const [across, high, depth] = [0, 1, 2].map((i) => (m[i] * wx + m[4 + i] * wy + m[8 + i] * wz + m[12 + i]) / w);
    return { x: (across * 0.5 + 0.5) * this.width, y: (0.5 - high * 0.5) * this.height, depth };
  }

  /** Both ends of a straight line between two spots, in pixels. One that's behind the camera is moved up to where it isn't. */
  line(a: Raised, b: Raised) {
    const m = this.matrix;
    // How far ahead of the camera something is.
    const [near, far] = [a, b].map(({ x, y }) => m[3] * (ORIGIN.x + x * METER) + m[7] * (ORIGIN.y + y * METER) + m[15]);
    if (near <= 0 && far <= 0) return undefined;
    const between = (from: Raised, to: Raised, t: number) => this.place(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, from.up + (to.up - from.up) * t);
    const least = Math.max(near, far) / 10;
    return [near < least ? between(a, b, (least - near) / (far - near)) : between(a, b, 0), far < least ? between(b, a, (least - far) / (near - far)) : between(b, a, 0)];
  }

  /** Which way something points on the screen when it's turned this far from our right, and climbs this many meters for every meter ahead. */
  slant(turn: number, rise = 0) {
    return Math.atan2(Math.sin(turn) * Math.cos(this.pitch) - rise * Math.sin(this.pitch), Math.cos(turn));
  }

  /**
   * How deep something standing here counts as. It's judged from a few pixels
   * closer, or it would be hidden by whatever it stands next to. From far away,
   * that's most of a block. Something `long` reaches that many meters closer still.
   */
  depthAt(x: number, y: number, up: number, long = 0) {
    return this.placeCloser(x, y, up, long).depth;
  }

  /**
   * How deep each part of someone standing here is, by how far down the screen
   * it is. The camera looks down at them, so their head is closer than their
   * feet. Without that, the wall behind them would cut their head off.
   */
  standingAt(x: number, y: number, up: number, long = 0): (screenY: number) => number {
    const low = this.placeCloser(x, y, up, long);
    const high = this.placeCloser(x, y, up + 100, long);
    const slope = (high.depth - low.depth) / (high.y - low.y);
    return (screenY) => low.depth + (screenY - low.y) * slope;
  }

  private placeCloser(x: number, y: number, up: number, long = 0) {
    const closer = Math.max(long, Math.min(60, 6 * this.size));
    return this.place(x - Math.sin(this.bearing) * closer, y + Math.cos(this.bearing) * closer, up);
  }
}

export const metersPerPixel = (zoom: number) => 1 / (METER * 512 * 2 ** zoom);

/** A value that changes with the zoom level, from a list of pairs. */
export function byZoom(steps: [number, number][], zoom: number) {
  for (let i = 1; i < steps.length; i++) {
    const [z0, v0] = steps[i - 1];
    const [z1, v1] = steps[i];
    if (zoom <= z1) return v0 + (v1 - v0) * Math.min(1, Math.max(0, (zoom - z0) / (z1 - z0)));
  }
  return steps[steps.length - 1][1];
}
