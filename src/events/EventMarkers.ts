import { type Map as MapLibreMap, Marker } from "maplibre-gl";
import { heightAt } from "../people/PeopleLayer";
import type { LngLat } from "../map/ground";
import type { TownEvent } from "./events";
import "./EventMarkers.css";

const LABELS_FROM = 14.6;

// A quest giver's "!". Gray until someone says they're going, then gold.
const BANG = "M15 5h14l-3 27h-8Z M22 37a5 5 0 1 1 0 10a5 5 0 1 1 0-10Z";

/** An event with a known spot. */
export type Placed = TownEvent & { at: LngLat };

/** The floating signs over places where something is on. */
export class EventMarkers {
  private markers = new Map<string, Marker>();

  constructor(
    private readonly map: MapLibreMap,
    private readonly onPick: (id: string) => void,
  ) {
    map.on("zoom", this.arrange);
    this.arrange();
  }

  update(events: { event: Placed; now: boolean; picked: boolean }[]) {
    for (const [id, marker] of this.markers) {
      if (events.some(({ event }) => event.id === id)) continue;
      marker.remove();
      this.markers.delete(id);
    }
    for (const { event, now, picked } of events) {
      let marker = this.markers.get(event.id);
      if (!marker) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "event-marker";
        button.innerHTML = `<svg viewBox="0 0 44 50" aria-hidden="true"><path class="edge" d="${BANG}"/><path class="fill" d="${BANG}"/></svg><span></span>`;
        button.querySelector("span")!.textContent = event.title;
        button.addEventListener("click", (click) => {
          // Or the map would think the ground was tapped.
          click.stopPropagation();
          this.onPick(event.id);
        });
        marker = new Marker({ element: button, anchor: "bottom" }).setLngLat(event.at).addTo(this.map);
        button.setAttribute("aria-label", [event.title, event.place].filter(Boolean).join(", "));
        this.markers.set(event.id, marker);
      }
      const { dataset } = marker.getElement();
      dataset.going = `${event.there.length > 0}`;
      dataset.now = `${now}`;
      dataset.picked = `${picked}`;
    }
    this.arrange();
  }

  remove() {
    this.map.off("zoom", this.arrange);
    for (const marker of this.markers.values()) marker.remove();
  }

  private arrange = () => {
    const zoom = this.map.getZoom();
    this.map.getContainer().dataset.eventNames = `${zoom >= LABELS_FROM}`;
    // While something is on, people may be standing there, so the sign floats above their heads.
    for (const marker of this.markers.values()) {
      marker.setOffset([0, marker.getElement().dataset.now === "true" ? -heightAt(zoom) * 1.7 : 0]);
    }
  };
}
