import type { Map as MapLibreMap } from "maplibre-gl";
import { type Flat, METER, fromMeters, toMeters } from "./ground";
import type { Walker } from "../people/Crowd";

const WAIT = 12; // Seconds without a touch before the camera wanders off.
const DRIFT = 16;
const TRAVEL = 8;
// The same, for going to something that was picked by hand.
const HOP = 1.5;
const LONGEST_HOP = 3;
const FOLLOW = 28;
const CLOSE_UP = 17.6;
const FLIGHT_ZOOM = 16.2;
// Moving the city all day would drain a battery, so it stops in the end.
const GIVE_UP = 10 * 60;

type View = { at: Flat; zoom: number };
/** Something to follow. */
export type Star = {
  who: unknown;
  /** Set if it's one of the townspeople, whose name gets shown. */
  walker?: Walker;
  /** Where it is right now, or nothing once it's gone. */
  now: () => { x: number; y: number } | undefined;
  zoom: () => number;
};
type Shot = { kind: "drift" | "approach" | "follow" | "return"; start: number; from: View; star?: Star };

const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const starring = (walker: Walker): Star => ({ who: walker, walker, now: () => walker, zoom: () => (walker.flying ? FLIGHT_ZOOM : CLOSE_UP) });

/**
 * Drifts slowly when nobody is touching the map, then zooms in to follow
 * someone around, zooms back out, and picks another.
 */
export class IdleCamera {
  private allowed = false;
  onFollow: (walker?: Walker) => void = () => undefined;

  private lastTouch = performance.now() / 1000;
  private shot?: Shot;
  private wide?: View;
  private began = 0;
  private lastFrame = 0;
  private request = 0;
  private direction = 1;
  /** Set after a long time untouched. Only a real touch clears it. */
  private resting = false;
  private calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(
    private readonly map: MapLibreMap,
    private readonly walkers: () => Walker[],
  ) {
    for (const type of ["pointerdown", "wheel", "keydown", "touchstart"]) window.addEventListener(type, this.touch, { capture: true, passive: true });
    window.addEventListener("pointermove", this.nudge, { passive: true });
    this.request = requestAnimationFrame(this.frame);
  }

  get running() {
    return this.shot !== undefined;
  }

  /** Who or what it's staying with. */
  get following() {
    return this.shot?.star?.who;
  }

  remove() {
    cancelAnimationFrame(this.request);
    for (const type of ["pointerdown", "wheel", "keydown", "touchstart"]) window.removeEventListener(type, this.touch, { capture: true });
    window.removeEventListener("pointermove", this.nudge);
  }

  /** Off while the visitor is busy making or placing their character. */
  allow(on: boolean) {
    this.allowed = on;
    // The wait starts now, not while the city was still loading.
    this.lastTouch = Math.max(this.lastTouch, performance.now() / 1000);
  }

  /** Starts right away, for the opening screen. */
  begin() {
    this.lastTouch = -Infinity;
  }

  stop() {
    this.touch();
  }

  /** Goes to one person and stays with them until the map is touched. */
  followWalker(walker: Walker) {
    this.follow(starring(walker));
  }

  /** The same, for anything that moves. */
  follow(star: Star) {
    const spot = star.now();
    if (!spot) return;
    if (this.calm) {
      this.map.jumpTo({ center: fromMeters([spot.x, spot.y]), zoom: star.zoom() });
      return;
    }
    this.began = performance.now() / 1000;
    this.wide = undefined;
    this.start("approach", star);
  }

  // Reading about whoever it's following isn't a reason to lose them.
  private touch = (event?: Event) => {
    if (event?.target instanceof Element && event.target.closest("[data-stays]")) {
      this.lastTouch = performance.now() / 1000;
      return;
    }
    this.resting = false;
    this.lastTouch = performance.now() / 1000;
    if (!this.shot) return;
    this.shot = undefined;
    this.wide = undefined;
    this.onFollow(undefined);
  };

  // Moving the mouse puts off the wandering but doesn't cut it short.
  private nudge = () => {
    this.resting = false;
    if (!this.shot) this.lastTouch = Math.max(this.lastTouch, performance.now() / 1000);
  };

  private view(): View {
    const { lng, lat } = this.map.getCenter();
    return { at: toMeters(lng, lat), zoom: this.map.getZoom() };
  }

  private start(kind: Shot["kind"], star?: Star) {
    this.shot = { kind, star, start: performance.now() / 1000, from: this.view() };
    this.onFollow(star?.walker);
  }

  private frame = () => {
    this.request = requestAnimationFrame(this.frame);
    const now = performance.now() / 1000;
    const seconds = Math.min(0.1, now - this.lastFrame);
    this.lastFrame = now;
    if (!this.shot) {
      if (!this.allowed || this.calm || this.resting || now - this.lastTouch < WAIT || this.map.isMoving()) return;
      this.began = now;
      this.start("drift");
      this.wide = this.shot!.from;
    }
    this.play(this.shot!, now, seconds);
  };

  private play(shot: Shot, now: number, seconds: number) {
    const time = now - shot.start;
    if (now - this.began > GIVE_UP) {
      this.stop();
      this.resting = true;
      return;
    }
    const { from, star } = shot;
    const spot = star?.now();
    if (star && !spot) {
      this.stop();
      return;
    }
    if (shot.kind === "drift") {
      // Eases into a slow sideways slide, creeping closer.
      const eased = time < 3 ? (time * time) / 6 : time - 1.5;
      const metersPerPixel = 1 / (METER * 512 * 2 ** from.zoom);
      const slide = eased * 9 * metersPerPixel * this.direction;
      const bearing = (this.map.getBearing() * Math.PI) / 180;
      this.look({ at: [from.at[0] + Math.cos(bearing) * slide, from.at[1] + Math.sin(bearing) * slide], zoom: from.zoom + eased * 0.012 });
      if (time < DRIFT) return;
      const next = this.pickSomeone(from.at);
      if (next) this.start("approach", starring(next));
      else this.stop();
    } else if (shot.kind === "approach" && star && spot) {
      // Whoever picked it is waiting to see it, even from across town.
      const long = this.wide ? TRAVEL : Math.min(LONGEST_HOP, HOP + Math.hypot(spot.x - from.at[0], spot.y - from.at[1]) / 2000);
      this.travel(from, { at: [spot.x, spot.y], zoom: star.zoom() }, time / long);
      if (time >= long) this.start("follow", star);
    } else if (shot.kind === "follow" && star && spot) {
      const view = this.view();
      const ease = 1 - Math.exp(-seconds * 1.6);
      const zoomEase = 1 - Math.exp(-seconds * 0.5);
      this.look({
        at: [mix(view.at[0], spot.x, ease), mix(view.at[1], spot.y, ease)],
        zoom: mix(view.zoom, star.zoom() + Math.min(0.25, time * 0.01), zoomEase),
      });
      // Someone picked by hand is followed until the map is touched.
      if (this.wide && time > FOLLOW && star.zoom() !== FLIGHT_ZOOM) this.start("return");
    } else if (this.wide) {
      this.travel(from, this.wide, time / TRAVEL);
      if (time < TRAVEL) return;
      this.direction *= -1;
      this.start("drift");
    }
  }

  // Slides across town while zooming, pulling back first on a long trip.
  private travel(from: View, to: View, progress: number) {
    const t = smooth(Math.min(1, progress));
    const far = Math.hypot(to.at[0] - from.at[0], to.at[1] - from.at[1]);
    const low = Math.min(from.zoom, to.zoom);
    const dip = Math.max(0, Math.min(low - 12.5, Math.log2(1 + far / 2500)));
    // Most of the sliding happens while zoomed out.
    const slide = to.zoom > from.zoom ? 1 - (1 - t) ** 2.2 : t ** 2.2;
    this.look({
      at: [mix(from.at[0], to.at[0], slide), mix(from.at[1], to.at[1], slide)],
      zoom: mix(from.zoom, to.zoom, t) - dip * Math.sin(Math.PI * t) ** 2,
    });
  }

  private look({ at, zoom }: View) {
    this.map.jumpTo({ center: fromMeters(at), zoom });
  }

  // Anyone, but one of the closer ones, so the trip isn't across the whole city.
  private pickSomeone(near: Flat): Walker | undefined {
    const close = this.walkers()
      .filter((w) => !w.flying)
      .sort((a, b) => Math.hypot(a.x - near[0], a.y - near[1]) - Math.hypot(b.x - near[0], b.y - near[1]))
      .slice(0, 6);
    return close[Math.floor(Math.random() * close.length)];
  }
}
