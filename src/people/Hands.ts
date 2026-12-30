import type { Map as MapLibreMap } from "maplibre-gl";
import { type Flat, toMeters } from "../map/ground";
import { metersPerPixel } from "../map/View";
import type { Ball } from "./Ball";
import { type Crowd, type Walker, sizeOf } from "./Crowd";
import { type PeopleLayer, heightAt } from "./PeopleLayer";
import { standOn } from "./piles";
import { letGo, pickUp } from "./play";

const TAP_DISTANCE = 7; // Pixels. Moving further picks someone up.
const HANG = 0.8; // How far below the pointer their feet are, in heights of a person.
const GENTLE = 450; // Pixels a second. Anything faster is a throw.
const TAP_TIME = 350;
const LIFT = 24;
const FASTEST = 2300; // Pixels a second.
const BALL_REACH = 40; // How near a finger has to be to the ball, in pixels.
const MEMORY = 90; // Milliseconds of movement that decide the throw.

type Touch = { walker: Walker; startX: number; startY: number; began: number; holding: boolean; path: { x: number; y: number; at: number }[]; turns: number; way: number };

/** Lets the visitor poke people, or pick them up and throw them. The ball too. */
export class Hands {
  allowed = false;
  onTap: (walker: Walker, at: { x: number; y: number }) => void = () => undefined;
  private touches = new Map<number, Touch>();
  /** The finger on the ball, and how far from its middle it came down. */
  private onBall?: Pick<Touch, "path" | "startX" | "startY" | "holding"> & { finger: number; ball: Ball; off: [number, number]; popped: boolean };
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
    if (!this.touches.size && !this.onBall && !(/click/.test(event.type) && performance.now() - this.lastPicked < 400)) return;
    event.stopPropagation();
    if (event.cancelable) event.preventDefault();
  };

  private at(event: PointerEvent) {
    const { left, top } = this.area.getBoundingClientRect();
    // When it happened, not when a busy phone got around to it.
    return { x: event.clientX - left, y: event.clientY - top, at: event.timeStamp };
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
    const mouse = event.pointerType === "mouse";
    const near = this.people.ballAt(x, y, mouse ? 24 : BALL_REACH);
    // Up in the air it's hard enough to hit. Otherwise, someone right under the finger comes first.
    return near && (near.ball.juggles || !this.people.personAt(x, y, 0)) ? near : this.people.ballAt(x, y, mouse ? 8 : 20);
  }

  private overOther(event: PointerEvent) {
    const { x, y } = this.at(event);
    return this.allowed && event.target instanceof HTMLCanvasElement && this.tappable(x, y);
  }

  private down = (event: PointerEvent) => {
    if (event.button !== 0) return;
    // Tapping a pet gets a tiny hop, a pounce or a wag.
    if (this.allowed && event.target instanceof HTMLCanvasElement) {
      const here = this.at(event);
      const pet = this.people.petAt(here.x, here.y, event.pointerType === "mouse" ? 10 : 20);
      if (pet) {
        this.onTouch();
        pet.poke();
        this.lastPicked = performance.now();
        return;
      }
    }
    // Someone right next to the ball shouldn't make it impossible to kick.
    const found = this.onBall ? undefined : this.findBall(event);
    if (found) {
      this.onTouch();
      const here = this.at(event);
      // While juggling, waiting for the finger to lift would be too late.
      const popped = found.ball.juggles > 0;
      if (popped) this.pop(found);
      this.onBall = { finger: event.pointerId, path: [here], startX: here.x, startY: here.y, holding: false, popped, ...found };
      return;
    }
    const walker = this.find(event);
    if (!walker || [...this.touches.values()].some((touch) => touch.walker === walker)) return;
    this.onTouch();
    const here = this.at(event);
    this.touches.set(event.pointerId, { walker, startX: here.x, startY: here.y, began: here.at, holding: false, path: [here], turns: 0, way: 0 });
  };

  private move = (event: PointerEvent) => {
    const { onBall } = this;
    if (onBall?.finger === event.pointerId) {
      const { x, y } = this.at(event);
      onBall.path = this.recent(onBall, event);
      onBall.holding ||= Math.hypot(x - onBall.startX, y - onBall.startY) >= TAP_DISTANCE;
      if (!onBall.holding) return;
      this.map.getCanvas().style.cursor = "grabbing";
      onBall.ball.carry(...this.hangingFrom(x, y + this.people.ballRadius));
      this.map.triggerRepaint();
      return;
    }
    const touch = this.touches.get(event.pointerId);
    if (!touch) {
      if (event.pointerType !== "mouse" || event.buttons) return;
      this.map.getCanvas().style.cursor = this.findBall(event) || this.find(event) ? "grab" : this.overOther(event) ? "pointer" : "";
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

  /** Where something is that's held up a little, with its bottom at this spot on the screen. */
  private hangingFrom(x: number, y: number): [Flat, number] {
    const { lng, lat } = this.map.unproject([x, y + LIFT]);
    return [toMeters(lng, lat), (LIFT * this.size) / Math.sin((this.map.getPitch() * Math.PI) / 180)];
  }

  /** Hangs them from the pointer by the scruff of the neck. */
  private carry({ walker, path }: Touch, x: number, y: number) {
    const { play } = walker;
    if (play?.kind !== "held") return;
    [[walker.x, walker.y], walker.up] = this.hangingFrom(x, y + heightAt(this.map.getZoom()) * sizeOf(walker) * HANG);
    const swing = Math.max(-0.9, Math.min(0.9, this.speed({ path })[0] * 0.0009));
    play.angle += (swing - play.angle) * 0.3;
    this.map.triggerRepaint();
  }

  /** The last moment of a finger's path, up to now. */
  private recent({ path }: Pick<Touch, "path">, event: PointerEvent) {
    const here = this.at(event);
    return [...path.filter(({ at }) => here.at - at < MEMORY), here];
  }

  /** A tap pops the ball up, and away from the side it's hit on. */
  private pop({ ball, off: [right] }: { ball: Ball; off: [number, number] }) {
    this.crowd.size = this.size;
    const bearing = (this.map.getBearing() * Math.PI) / 180;
    ball.pop(Math.max(-1, Math.min(1, right / BALL_REACH)), [Math.cos(bearing), Math.sin(bearing)]);
    this.map.triggerRepaint();
  }

  /** The speed of a finger, turned into meters a second: east, south, up. */
  private thrown(touch: Pick<Touch, "path">): [number, number, number] {
    const { size } = this;
    const [right, down] = this.speed(touch);
    const bearing = (this.map.getBearing() * Math.PI) / 180;
    // Part of an upward flick is height, and the rest is distance.
    const away = -down * 0.9;
    return [(right * Math.cos(bearing) + away * Math.sin(bearing)) * size, (right * Math.sin(bearing) - away * Math.cos(bearing)) * size, (Math.max(0, -down) * 0.45 + Math.abs(right) * 0.25) * size];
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
    const { onBall } = this;
    if (onBall?.finger === event.pointerId) {
      this.onBall = undefined;
      this.lastPicked = performance.now();
      this.map.getCanvas().style.cursor = "";
      this.crowd.size = this.size;
      if (onBall.holding) onBall.ball.letGo(this.thrown({ path: this.recent(onBall, event) }));
      else if (event.type === "pointerup" && !onBall.popped) this.pop(onBall);
      this.map.triggerRepaint();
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
      if (event.timeStamp - began < TAP_TIME) {
        this.crowd.poke(walker);
        this.onTap(walker, this.at(event));
      }
    } else {
      // Holding still for a moment first means dropping, not throwing.
      const here = this.at(event);
      touch.path = this.recent(touch, event);
      const [right, down] = this.speed(touch);
      const head = Math.hypot(right, down) < GENTLE && this.people.headUnder(here.x, here.y + heightAt(this.map.getZoom()) * sizeOf(walker) * HANG, walker);
      if (head) {
        standOn(this.crowd, head.walker, walker, head.off, head.drop);
        this.map.triggerRepaint();
        return;
      }
      letGo(this.crowd, walker, this.thrown(touch), turns > 5);
    }
    this.map.triggerRepaint();
  };
}
