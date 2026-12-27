import { type Map as MapLibreMap, Marker } from "maplibre-gl";
import { type Flat, fromMeters, toMeters } from "../map/ground";
import { metersPerPixel } from "../map/View";
import { heightAt } from "../people/PeopleLayer";
import { isOn } from "./events";
import type { EventSpot } from "./spots";
import "./EventMarkers.css";

const LABELS_FROM = 14.6;

// A quest giver's "!". Gray until someone says they're going, then gold.
const BANG = "M15 5h14l-3 27h-8Z M22 37a5 5 0 1 1 0 10a5 5 0 1 1 0-10Z";
/** One of them, or a few side by side. */
const bangs = (...turns: string[]) =>
  `<svg viewBox="0 0 44 50" aria-hidden="true">${["edge", "fill"].map((part) => turns.map((turn) => `<path class="${part}" d="${BANG}" transform="${turn}"/>`).join("")).join("")}</svg>`;
const ONE = bangs("");
const THREE = bangs("translate(-20 3) rotate(-9 22 50)", "translate(20 3) rotate(9 22 50)", "");

// Roughly how much room a sign takes, in pixels, not counting its name.
const SIGN = { half: 17, tall: 44 };
const APART = 4;

type Sign = { spot: EventSpot; marker: Marker; at: Flat; name: { half: number; tall: number }; isPicked: boolean };
/** Signs too close together to show, which share a "!!!" until there's room for each. */
type Bunch = { signs: Sign[]; at: Flat };

/** The floating signs over places where something is on. */
export class EventMarkers {
  private signs = new Map<string, Sign>();
  private bunches = new Map<string, Marker>();

  constructor(
    private readonly map: MapLibreMap,
    private readonly onPick: (spot: string) => void,
  ) {
    map.on("zoom", this.arrange);
    this.arrange();
  }

  update(spots: EventSpot[], picked?: string) {
    for (const [key, { marker }] of this.signs) {
      if (spots.some((spot) => spot.key === key)) continue;
      marker.remove();
      this.signs.delete(key);
    }
    // They may all have changed.
    for (const marker of this.bunches.values()) marker.remove();
    this.bunches.clear();
    for (const spot of spots) {
      const { key, at, events, lead } = spot;
      const marker = this.signs.get(key)?.marker ?? this.addMarker(`${ONE}<b></b><span></span>`, () => this.onPick(key)).setLngLat(at).addTo(this.map);
      const button = marker.getElement();
      const more = events.length - 1;
      const name = button.querySelector("span")!;
      name.textContent = lead.title;
      button.querySelector("b")!.textContent = more ? `${events.length}` : "";
      button.setAttribute("aria-label", [lead.title, lead.place, more && `and ${more} more here`].filter(Boolean).join(", "));
      showState(button, [spot]);
      button.dataset.picked = `${key === picked}`;
      this.signs.set(key, { spot, marker, at: toMeters(...at), name: { half: name.offsetWidth / 2, tall: name.offsetHeight }, isPicked: key === picked });
    }
    this.arrange();
  }

  remove() {
    this.map.off("zoom", this.arrange);
    for (const { marker } of this.signs.values()) marker.remove();
    for (const marker of this.bunches.values()) marker.remove();
  }

  private addMarker(inside: string, onTap: () => void) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "event-marker";
    button.innerHTML = inside;
    button.addEventListener("click", (click) => {
      // Or the map would think the ground was tapped.
      click.stopPropagation();
      onTap();
    });
    return new Marker({ element: button, anchor: "bottom" });
  }

  private arrange = () => {
    const zoom = this.map.getZoom();
    this.map.getContainer().dataset.eventNames = `${zoom >= LABELS_FROM}`;
    // While something is on, people may be standing there, so the sign floats above their heads.
    const float = (marker: Marker) => marker.setOffset([0, marker.getElement().dataset.now === "true" ? -heightAt(zoom) * 1.7 : 0]);
    const crowded = new Map(this.bunchUp(zoom).filter(({ signs }) => signs.length > 1).map((bunch) => [bunch.signs.map(({ spot }) => spot.key).join(" "), bunch]));
    for (const [key, marker] of this.bunches) {
      if (crowded.has(key)) continue;
      marker.remove();
      this.bunches.delete(key);
    }
    for (const [key, { signs, at }] of crowded) {
      if (this.bunches.has(key)) continue;
      const marker = this.addMarker(THREE, () => this.map.flyTo({ center: fromMeters(at), zoom: this.roomFor(signs) })).setLngLat(fromMeters(at)).addTo(this.map);
      const button = marker.getElement();
      button.dataset.bunch = "true";
      button.setAttribute("aria-label", `Zoom in on ${signs.map(({ spot }) => spot.lead.title).join(", ")}`);
      showState(button, signs.map(({ spot }) => spot));
      this.bunches.set(key, marker);
    }
    const hidden = new Set([...crowded.values()].flatMap(({ signs }) => signs));
    for (const sign of this.signs.values()) {
      sign.marker.getElement().dataset.hidden = `${hidden.has(sign)}`;
      float(sign.marker);
    }
    for (const marker of this.bunches.values()) float(marker);
  };

  /** Which signs would cover each other at this zoom level. The picked one always stands by itself. */
  private bunchUp(zoom: number): Bunch[] {
    const bunches: Bunch[] = [...this.signs.values()].filter(({ isPicked }) => !isPicked).map((sign) => ({ signs: [sign], at: sign.at }));
    const size = metersPerPixel(zoom);
    const [bearing, pitch] = [this.map.getBearing(), this.map.getPitch()].map((degrees) => (degrees * Math.PI) / 180);
    const roomOf = ({ signs, at: [x, y] }: Bunch) => {
      const right = (x * Math.cos(bearing) + y * Math.sin(bearing)) / size;
      const isNow = signs.some(({ marker }) => marker.getElement().dataset.now === "true");
      const bottom = ((y * Math.cos(bearing) - x * Math.sin(bearing)) * Math.cos(pitch)) / size - (isNow ? heightAt(zoom) * 1.7 : 0);
      const name = signs.length === 1 && zoom >= LABELS_FROM ? signs[0].name : { half: 0, tall: 0 };
      const half = Math.max(name.half, SIGN.half * (signs.length === 1 ? 1 : 2)) + APART / 2;
      return { left: right - half, right: right + half, top: bottom - name.tall - SIGN.tall - APART, bottom };
    };
    for (let i = 0; i < bunches.length; i++) {
      const a = roomOf(bunches[i]);
      const other = bunches.findIndex((bunch, k) => {
        const b = roomOf(bunch);
        return k !== i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      });
      if (other < 0) continue;
      const signs = [...bunches[i].signs, ...bunches[other].signs];
      const middle = [0, 1].map((k) => signs.reduce((sum, { at }) => sum + at[k], 0) / signs.length) as Flat;
      bunches[i] = { signs, at: middle };
      bunches.splice(other, 1);
      // The new one could be in the way of any of them.
      i = -1;
    }
    return bunches;
  }

  /** How far to zoom in for each of these to get a sign of its own. */
  private roomFor(signs: Sign[]) {
    const most = this.map.getMaxZoom();
    let zoom = this.map.getZoom();
    while (zoom < most && this.bunchUp(zoom).some((bunch) => bunch.signs.length > 1 && bunch.signs.some((sign) => signs.includes(sign)))) zoom += 0.1;
    return Math.min(most, zoom + 0.1);
  }
}

/** Whether anyone is going, and whether it's on right now. */
function showState({ dataset }: HTMLElement, spots: EventSpot[]) {
  const on = spots.flatMap(({ events }) => events).filter((event) => isOn(event));
  dataset.going = `${spots.some(({ lead }) => lead.there.length > 0)}`;
  dataset.now = `${on.length > 0}`;
  dataset.hopping = `${on.some(({ there }) => there.length > 0)}`;
}
