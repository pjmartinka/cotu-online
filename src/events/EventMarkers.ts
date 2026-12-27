import { type Map as MapLibreMap, Marker } from "maplibre-gl";
import { type Flat, fromMeters, toMeters } from "../map/ground";
import { metersPerPixel } from "../map/View";
import { heightAt } from "../people/PeopleLayer";
import { MY_ID } from "../people/me";
import { isOn } from "./events";
import type { EventSpot } from "./spots";
import "./EventMarkers.css";

const LABELS_FROM = 14.6;

/** A "?" until you're going, and then a quest giver's "!". The gray or gold is up to the styles. */
const drawMark = (isMine: boolean) => {
  const [d, dot] = isMine ? ["M22 8 22 25", 41] : ["M12 15C12 4 32 4 32 15 32 23 22 21 22 29", 42.5];
  const layer = (name: string, more: number) => `<path class="${name}" d="${d}" style="stroke-width:${(isMine ? 9 : 7) + more}"/><path class="${name}" d="M22 ${dot}h.01" style="stroke-width:${9 + more}"/>`;
  return `<svg viewBox="0 0 44 50" aria-hidden="true">${layer("edge", 8)}${layer("shine", 2.5)}${layer("fill", 0)}</svg>`;
};

// Pixels.
const HUDDLE = 42; // Signs this close together bunch up,
const LET_GO = 52; // and let go of each other at this distance.
const ROOM = 28; // Any closer, and they shove each other.
const MARK = { half: 12, tall: 34 };
const APART = 4;

const DRAWN_IN = 0.55; // How much of the way to the middle of their bunch they're drawn.
// The springs they hang on. They overshoot a little.
const PULL = 170;
const DRAG = 11;
const SHOVE = 190;
const TILT = 13; // Degrees, at most, in a bunch.

type Sign = {
  spot: EventSpot;
  marker: Marker;
  body: HTMLElement;
  at: Flat;
  name: { half: number; tall: number };
  isPicked: boolean;
  /** Something of its own, from -1 to 1, so that no two sit quite the same. */
  quirk: number;
  /** In a bunch, the middle of it on the ground. */
  bunch?: Flat;
  /** Where it's going, in pixels from its own spot, and how it's getting there. */
  aim: Flat;
  off: Flat;
  speed: Flat;
  tilt: number;
  size: number;
  growing: number;
};

/** The floating signs over places where something is on. */
export class EventMarkers {
  private signs = new Map<string, Sign>();
  private frame = 0;
  private last = 0;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(
    private readonly map: MapLibreMap,
    private readonly onPick: (spot: string) => void,
  ) {
    map.on("zoom", this.arrange);
  }

  update(spots: EventSpot[], picked?: string) {
    for (const [key, { marker }] of this.signs) {
      if (spots.some((spot) => spot.key === key)) continue;
      marker.remove();
      this.signs.delete(key);
    }
    for (const spot of spots) {
      const { key, at, events, lead } = spot;
      const sign = this.signs.get(key) ?? this.add(spot);
      const { body, marker } = sign;
      const button = marker.getElement();
      const more = events.length - 1;
      const isMine = events.some(({ there }) => there.includes(MY_ID));
      if (button.dataset.mine !== `${isMine}`) body.querySelector("i")!.innerHTML = drawMark(isMine);
      const name = body.querySelector("span")!;
      name.textContent = lead.title;
      body.querySelector("b")!.textContent = more ? `${events.length}` : "";
      button.setAttribute("aria-label", [lead.title, lead.place, more && `and ${more} more here`, isMine && "you’re going"].filter(Boolean).join(", "));
      const on = events.filter((event) => isOn(event));
      button.dataset.mine = `${isMine}`;
      button.dataset.going = `${lead.there.length > 0}`;
      button.dataset.now = `${on.length > 0}`;
      button.dataset.hopping = `${on.some(({ there }) => there.length > 0)}`;
      button.dataset.picked = `${key === picked}`;
      Object.assign(sign, { spot, at: toMeters(...at), name: { half: name.offsetWidth / 2, tall: name.offsetHeight }, isPicked: key === picked });
    }
    this.arrange();
  }

  remove() {
    this.map.off("zoom", this.arrange);
    cancelAnimationFrame(this.frame);
    for (const { marker } of this.signs.values()) marker.remove();
  }

  private add(spot: EventSpot): Sign {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "event-marker";
    button.innerHTML = "<div><i></i><b></b><span></span></div>";
    const quirk = Math.sin([...spot.key].reduce((sum, letter) => sum * 7 + letter.charCodeAt(0), 1) % 1000);
    const sign: Sign = {
      spot, quirk, marker: new Marker({ element: button, anchor: "bottom" }).setLngLat(spot.at).addTo(this.map), body: button.firstElementChild as HTMLElement,
      at: [0, 0], name: { half: 0, tall: 0 }, isPicked: false, aim: [0, 0], off: [0, 0], speed: [0, 0], tilt: 0, size: this.calm ? 1 : 0, growing: 0,
    };
    button.addEventListener("click", (click) => {
      // Or the map would think the ground was tapped.
      click.stopPropagation();
      if (sign.bunch) this.map.flyTo({ center: fromMeters(sign.bunch), zoom: this.roomFor(sign) });
      else this.onPick(sign.spot.key);
    });
    this.signs.set(spot.key, sign);
    return sign;
  }

  /** Where things on the ground are on the screen, in pixels, compared with each other. */
  private flatten(zoom: number) {
    const size = metersPerPixel(zoom);
    const [bearing, pitch] = [this.map.getBearing(), this.map.getPitch()].map((degrees) => (degrees * Math.PI) / 180);
    return ([x, y]: Flat): Flat => [(x * Math.cos(bearing) + y * Math.sin(bearing)) / size, ((y * Math.cos(bearing) - x * Math.sin(bearing)) * Math.cos(pitch)) / size];
  }

  /** While something is on, people may be standing there, so the sign floats above their heads. */
  private lift({ marker }: Sign, zoom: number) {
    return marker.getElement().dataset.now === "true" ? -heightAt(zoom) * 1.7 : 0;
  }

  /** Which signs are too close together at this zoom level. The picked one always stands by itself. */
  private bunches(zoom: number, reachOf: (a: Sign, b: Sign) => number): Sign[][] {
    const place = this.flatten(zoom);
    const loose = [...this.signs.values()].filter(({ isPicked }) => !isPicked).map((sign) => ({ sign, x: place(sign.at)[0], y: place(sign.at)[1] + this.lift(sign, zoom) }));
    const bunches: Sign[][] = [];
    while (loose.length) {
      const bunch = [loose.pop()!];
      for (const one of bunch) {
        for (let i = loose.length - 1; i >= 0; i--) if (Math.hypot(loose[i].x - one.x, loose[i].y - one.y) < reachOf(one.sign, loose[i].sign)) bunch.push(...loose.splice(i, 1));
      }
      if (bunch.length > 1) bunches.push(bunch.map(({ sign }) => sign));
    }
    return bunches;
  }

  /** How far to zoom in for this one to stand by itself. */
  private roomFor(sign: Sign) {
    const most = this.map.getMaxZoom();
    let zoom = this.map.getZoom();
    while (zoom < most && this.bunches(zoom, () => LET_GO).some((bunch) => bunch.some((one) => one.bunch === sign.bunch))) zoom += 0.1;
    // And a bit more, for the names.
    return Math.min(most, Math.max(LABELS_FROM, zoom) + 0.8);
  }

  private arrange = () => {
    const zoom = this.map.getZoom();
    const place = this.flatten(zoom);
    const bunches = this.bunches(zoom, (a, b) => (a.bunch && a.bunch === b.bunch ? LET_GO : HUDDLE));
    for (const sign of this.signs.values()) {
      sign.bunch = undefined;
      sign.aim = [0, this.lift(sign, zoom)];
    }
    for (const bunch of bunches) {
      const middle = [0, 1].map((k) => bunch.reduce((sum, { at }) => sum + at[k], 0) / bunch.length) as Flat;
      const [mx, my] = place(middle);
      for (const sign of bunch) {
        const [x, y] = place(sign.at);
        sign.bunch = middle;
        sign.aim = [(mx - x) * DRAWN_IN, sign.aim[1] + (my - y) * DRAWN_IN];
      }
    }
    this.showNames(zoom);
    if (!this.frame) this.last = performance.now();
    this.frame ||= requestAnimationFrame(this.move);
  };

  /** A name only shows where it covers nobody else's sign or name. Yours come first, then any with someone going. */
  private showNames(zoom: number) {
    const place = this.flatten(zoom);
    const rank = ({ isPicked, spot: { lead, events } }: Sign) => (isPicked ? 0 : events.some(({ there }) => there.includes(MY_ID)) ? 1 : lead.there.length ? 2 : 3);
    const boxes = [...this.signs.values()].map((sign) => {
      const [x, y] = place(sign.at);
      const [left, bottom] = [x + sign.aim[0], y + sign.aim[1]];
      return { sign, mark: { left: left - MARK.half, right: left + MARK.half, top: bottom - MARK.tall, bottom }, name: { left: left - sign.name.half - APART, right: left + sign.name.half + APART, top: bottom, bottom: bottom + sign.name.tall + APART } };
    });
    type Box = (typeof boxes)[number]["mark"];
    const cover = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const shown: Box[] = [];
    for (const { sign, name } of boxes.sort((a, b) => rank(a.sign) - rank(b.sign))) {
      const hasRoom = sign.isPicked || (zoom >= LABELS_FROM && !sign.bunch && !shown.some((other) => cover(name, other)) && !boxes.some((other) => other.sign !== sign && cover(name, other.mark)));
      if (hasRoom) shown.push(name);
      const { dataset } = sign.marker.getElement();
      dataset.named = `${hasRoom}`;
      dataset.bunched = `${sign.bunch !== undefined}`;
    }
  }

  /** Lets them swing, shove and settle, until everyone is still. */
  private move = (now: number) => {
    const signs = [...this.signs.values()];
    const place = this.flatten(this.map.getZoom());
    const homes = signs.map(({ at }) => place(at));
    // Without any motion, it's all worked out at once.
    let left = this.calm ? 3 : Math.min(0.1, Math.max(0.004, (now - this.last) / 1000));
    this.last = now;
    let isStill = true;
    for (; left > 0; left -= 0.008) {
      const step = Math.min(left, 0.008);
      isStill = true;
      const pushes = signs.map((sign): Flat => [0, 1].map((k) => (sign.aim[k] - sign.off[k]) * PULL - sign.speed[k] * DRAG) as Flat);
      signs.forEach((a, i) => {
        for (let j = i + 1; j < signs.length; j++) {
          const b = signs[j];
          let [dx, dy] = [0, 1].map((k) => homes[j][k] + b.off[k] - homes[i][k] - a.off[k]);
          let far = Math.hypot(dx, dy);
          if (far >= ROOM) continue;
          // Two at the very same spot still need a way out.
          if (far < 0.5) [dx, dy, far] = [Math.cos(i * 2.4 + a.quirk), Math.sin(i * 2.4 + a.quirk), 1];
          const hard = ((ROOM - far) * SHOVE) / far;
          pushes[i][0] -= dx * hard;
          pushes[i][1] -= dy * hard;
          pushes[j][0] += dx * hard;
          pushes[j][1] += dy * hard;
        }
      });
      signs.forEach((sign, i) => {
        for (const k of [0, 1] as const) {
          sign.speed[k] += pushes[i][k] * step;
          sign.off[k] += sign.speed[k] * step;
        }
        const size = sign.bunch ? 0.86 + sign.quirk * 0.1 : 1;
        sign.growing += ((size - sign.size) * 260 - sign.growing * 15) * step;
        sign.size += sign.growing * step;
        const tilt = (sign.bunch ? sign.quirk * TILT : 0) + Math.max(-20, Math.min(20, sign.speed[0] * 0.12));
        sign.tilt += (tilt - sign.tilt) * Math.min(1, step * 14);
        if (Math.hypot(...sign.speed) > 1.5 || Math.abs(sign.growing) > 0.02 || Math.abs(tilt - sign.tilt) > 0.2 || Math.abs(size - sign.size) > 0.01) isStill = false;
      });
    }
    signs.forEach(({ body, off, speed, tilt, size, marker, isPicked }, i) => {
      // Squashed or stretched by how fast it's going up or down.
      const stretch = Math.max(-0.16, Math.min(0.16, Math.abs(speed[1]) * 0.0012 - Math.abs(speed[0]) * 0.0007));
      body.style.transform = `translate(${off[0].toFixed(1)}px, ${off[1].toFixed(1)}px) scale(${(size * (1 - stretch)).toFixed(3)}, ${(size * (1 + stretch)).toFixed(3)})`;
      body.style.setProperty("--tilt", `${tilt.toFixed(1)}deg`);
      // Whoever is lower on the screen is in front, but yours is in front of them all.
      const { mine } = marker.getElement().dataset;
      marker.getElement().style.zIndex = `${isPicked ? 9000 : (mine === "true" ? 6000 : 3000) + Math.max(-2000, Math.min(2000, Math.round(homes[i][1] + off[1] - homes[0][1])))}`;
    });
    this.frame = isStill || this.calm ? 0 : requestAnimationFrame(this.move);
  };
}
