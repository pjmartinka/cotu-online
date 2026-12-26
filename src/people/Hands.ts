import type { Map as MapLibreMap } from "maplibre-gl";
import { type Flat, toMeters } from "../map/ground";
import { metersPerPixel } from "../map/View";
import type { Crowd, Walker } from "./Crowd";
import { type PeopleLayer, heightAt } from "./PeopleLayer";
import { standOn } from "./piles";
import { letGo, pickUp } from "./play";

const TAP_DISTANCE = 7; // Pixels. Moving further picks someone up.
const HANG = 0.8; // How far below the pointer their feet are, in heights of a person.
const GENTLE = 450; // Pixels a second. Anything faster is a throw.
const TAP_TIME = 350;
const LIFT = 24;
const FASTEST = 2300; // Pixels a second.
const MEMORY = 90; // Milliseconds of movement that decide the throw.

type Touch = { walker: Walker; startX: number; startY: number; began: number; holding: boolean; path: { x: number; y: number; at: number }[]; turns: number; way: number };

/** Lets the visitor poke people, pick them up and throw them. */
export class Hands {
  allowed = false;
  onTap: (walker: Walker) => void = () => undefined;
  private touches = new Map<number, Touch>();
  /** Fingers on the ball: where they started, and how far from its middle that was. */
  private kicks = new Map<number, Pick<Touch, "path" | "startX" | "startY" | "began"> & { off: [number, number] }>();
  private area: HTMLElement;
  private away = new AbortController();

  constructor(
    private readonly map: MapLibreMap,
    private readonly crowd: Crowd,
    private readonly people: PeopleLayer,
    /** Whether something else here can be tapped. */
    private readonly tappable: (x: number, y: number) => boolean,
    private readonly onTouch: () => void,
  ) {
    this.area = map.getContainer();
    const { signal } = this.away;
    // These run before the map's own, so it doesn't start sliding.
    this.area.addEventListener("pointerdown", this.down, { capture: true, signal });
    for (const type of ["mousedown", "touchstart", "click", "dblclick"]) this.area.addEventListener(type, this.keepFromMap, { capture: true, passive: false, signal });
    window.addEventListener("pointermove", this.move, { signal });
    window.addEventListener("pointerup", this.up, { signal });
    window.addEventListener("pointercancel", this.up, { signal });
  }

  remove() {
    this.away.abort();
  }

  /** How many meters one screen pixel covers. */
  private get size() {
    return metersPerPixel(this.map.getZoom());
  }

  private lastPicked = 0;

  private keepFromMap = (event: Event) => {
    if (!this.touches.size && !this.kicks.size && !(/click/.test(event.type) && performance.now() - this.lastPicked < 400)) return;
    event.stopPropagation();
    if (event.cancelable) event.preventDefault();
  };

  private at(event: PointerEvent) {
    const { left, top } = this.area.getBoundingClientRect();
    return { x: event.clientX - left, y: event.clientY - top, at: performance.now() };
  }

  private find(event: PointerEvent) {
    // Signs and buttons over the map come first.
    if (!this.allowed || !(event.target instanceof HTMLCanvasElement)) return undefined;
    const { x, y } = this.at(event);
    return this.people.personAt(x, y, event.pointerType === "mouse" ? 14 : 24);
  }

  private findBall(event: PointerEvent) {
    if (!this.allowed || !(event.target instanceof HTMLCanvasElement)) return undefined;
    const { x, y } = this.at(event);
    return this.people.ballAt(x, y, event.pointerType === "mouse" ? 8 : 20);
  }

  private overOther(event: PointerEvent) {
    const { x, y } = this.at(event);
    return this.allowed && event.target instanceof HTMLCanvasElement && this.tappable(x, y);
  }

  private down = (event: PointerEvent) => {
    if (event.button !== 0) return;
    // Tapping Raf makes him do a tiny happy hop.
    if (this.allowed && event.target instanceof HTMLCanvasElement) {
      const here = this.at(event);
      if (this.people.catAt(here.x, here.y, event.pointerType === "mouse" ? 10 : 20)) {
        this.onTouch();
        this.crowd.cat.poke();
        this.lastPicked = performance.now();
        return;
      }
    }
    // Someone right next to the ball shouldn't make it impossible to kick.
    const off = this.findBall(event);
    if (off) {
      this.onTouch();
      const here = this.at(event);
      this.kicks.set(event.pointerId, { path: [here], startX: here.x, startY: here.y, began: here.at, off });
      return;
    }
    const walker = this.find(event);
    if (!walker || [...this.touches.values()].some((touch) => touch.walker === walker)) return;
    this.onTouch();
    const here = this.at(event);
    this.touches.set(event.pointerId, { walker, startX: here.x, startY: here.y, began: here.at, holding: false, path: [here], turns: 0, way: 0 });
  };

  private move = (event: PointerEvent) => {
    const kick = this.kicks.get(event.pointerId);
    if (kick) {
      kick.path = this.recent(kick, event);
      return;
    }
    const touch = this.touches.get(event.pointerId);
    if (!touch) {
      if (event.pointerType !== "mouse" || event.buttons) return;
      this.map.getCanvas().style.cursor = this.findBall(event) ? "pointer" : this.find(event) ? "grab" : this.overOther(event) ? "pointer" : "";
      return;
    }
    const here = this.at(event);
    if (!touch.holding) {
      if (Math.hypot(here.x - touch.startX, here.y - touch.startY) < TAP_DISTANCE) return;
      touch.holding = true;
      pickUp(this.crowd, touch.walker, this.size);
      this.map.getCanvas().style.cursor = "grabbing";
    }
    const before = touch.path[touch.path.length - 1];
    touch.path = this.recent(touch, event);
    // Quick back and forth is shaking, which makes anyone dizzy.
    const way = Math.sign(here.x - before.x);
    if (way && way !== touch.way && Math.abs(this.speed(touch)[0]) > 500) touch.turns++;
    if (way) touch.way = way;
    this.carry(touch, here.x, here.y);
  };

  /** Hangs them from the pointer by the scruff of the neck. */
  private carry({ walker, path }: Touch, x: number, y: number) {
    const { play } = walker;
    if (play?.kind !== "held") return;
    const tall = heightAt(this.map.getZoom());
    const { lng, lat } = this.map.unproject([x, y + tall * HANG + LIFT]);
    [walker.x, walker.y] = toMeters(lng, lat);
    walker.up = (LIFT * play.size) / Math.sin((this.map.getPitch() * Math.PI) / 180);
    const swing = Math.max(-0.9, Math.min(0.9, this.speed({ path })[0] * 0.0009));
    play.angle += (swing - play.angle) * 0.3;
    this.map.triggerRepaint();
  }

  /** The last moment of a finger's path, up to now. */
  private recent({ path }: Pick<Touch, "path">, event: PointerEvent) {
    const here = this.at(event);
    return [...path.filter(({ at }) => here.at - at < MEMORY), here];
  }

  /** A swipe sends the ball that way. A tap sends it away from the finger. */
  private kick({ path, startX, startY, began, off }: NonNullable<ReturnType<typeof this.kicks.get>>) {
    const end = path[path.length - 1];
    const [right, down] = [end.x - startX, end.y - startY];
    const far = Math.hypot(right, down);
    const swiped = far >= TAP_DISTANCE;
    // The whole swipe counts too, since a busy phone can miss the last bit of it.
    const swipe = Math.max(Math.hypot(...this.speed({ path })), (far * 1000) / Math.max(40, end.at - began));
    const [across, below] = swiped ? [right, down] : Math.hypot(...off) < 2 ? [Math.random() - 0.5, -1] : [-off[0], -off[1]];
    const bearing = (this.map.getBearing() * Math.PI) / 180;
    // The ground is tilted away, so going up the screen covers more of it.
    const south = below / Math.sin((90 - this.map.getPitch()) * (Math.PI / 180));
    const way: Flat = [across * Math.cos(bearing) - south * Math.sin(bearing), across * Math.sin(bearing) + south * Math.cos(bearing)];
    this.crowd.size = this.size;
    this.crowd.ball.kick(way, swiped ? Math.min(800, Math.max(220, swipe * 0.7)) : 240, swiped ? Math.min(380, swipe * 0.3) : 230);
    this.map.triggerRepaint();
  }

  /** Pixels a second, right and down. */
  private speed({ path }: Pick<Touch, "path">): [number, number] {
    const first = path[0];
    const last = path[path.length - 1];
    const seconds = Math.max(0.016, (last.at - first.at) / 1000);
    const [x, y] = [(last.x - first.x) / seconds, (last.y - first.y) / seconds];
    const slow = Math.min(1, FASTEST / (Math.hypot(x, y) || 1));
    return [x * slow, y * slow];
  }

  private up = (event: PointerEvent) => {
    const kick = this.kicks.get(event.pointerId);
    if (kick) {
      this.kicks.delete(event.pointerId);
      this.lastPicked = performance.now();
      if (event.type === "pointerup") this.kick({ ...kick, path: this.recent(kick, event) });
      return;
    }
    const touch = this.touches.get(event.pointerId);
    if (!touch) return;
    this.touches.delete(event.pointerId);
    this.lastPicked = performance.now();
    this.map.getCanvas().style.cursor = "";
    const { walker, holding, began, turns } = touch;
    if (!holding) {
      this.crowd.size = this.size;
      if (performance.now() - began < TAP_TIME) {
        this.crowd.poke(walker);
        this.onTap(walker);
      }
    } else {
      // Holding still for a moment first means dropping, not throwing.
      const { size } = this;
      const here = this.at(event);
      touch.path = this.recent(touch, event);
      const [right, down] = this.speed(touch);
      const head = Math.hypot(right, down) < GENTLE && this.people.headUnder(here.x, here.y + heightAt(this.map.getZoom()) * HANG, walker);
      if (head) {
        standOn(this.crowd, head.walker, walker, head.off, head.drop);
        this.map.triggerRepaint();
        return;
      }
      const bearing = (this.map.getBearing() * Math.PI) / 180;
      // Part of an upward flick is height, and the rest is distance.
      const away = -down * 0.9;
      letGo(
        this.crowd,
        walker,
        [(right * Math.cos(bearing) + away * Math.sin(bearing)) * size, (right * Math.sin(bearing) - away * Math.cos(bearing)) * size, (Math.max(0, -down) * 0.45 + Math.abs(right) * 0.25) * size],
        turns > 5,
      );
    }
    this.map.triggerRepaint();
  };
}
