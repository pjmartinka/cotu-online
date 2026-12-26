import { type Map as MapLibreMap, Marker } from "maplibre-gl";
import { heightAt } from "../people/PeopleLayer";
import { isOn } from "./events";
import type { EventSpot } from "./spots";
import "./EventMarkers.css";

const LABELS_FROM = 14.6;

// A quest giver's "!". Gray until someone says they're going, then gold.
const BANG = "M15 5h14l-3 27h-8Z M22 37a5 5 0 1 1 0 10a5 5 0 1 1 0-10Z";

/** The floating signs over places where something is on. */
export class EventMarkers {
  private markers = new Map<string, Marker>();

  constructor(
    private readonly map: MapLibreMap,
    private readonly onPick: (spot: string) => void,
  ) {
    map.on("zoom", this.arrange);
    this.arrange();
  }

  update(spots: EventSpot[], picked?: string) {
    for (const [key, marker] of this.markers) {
      if (spots.some((spot) => spot.key === key)) continue;
      marker.remove();
      this.markers.delete(key);
    }
    for (const { key, at, events, lead } of spots) {
      let marker = this.markers.get(key);
      if (!marker) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "event-marker";
        button.innerHTML = `<svg viewBox="0 0 44 50" aria-hidden="true"><path class="edge" d="${BANG}"/><path class="fill" d="${BANG}"/></svg><b></b><span></span>`;
        button.addEventListener("click", (click) => {
          // Or the map would think the ground was tapped.
          click.stopPropagation();
          this.onPick(key);
        });
        marker = new Marker({ element: button, anchor: "bottom" }).setLngLat(at).addTo(this.map);
        this.markers.set(key, marker);
      }
      const button = marker.getElement();
      const more = events.length - 1;
      button.querySelector("span")!.textContent = lead.title;
      button.querySelector("b")!.textContent = more ? `${events.length}` : "";
      button.setAttribute("aria-label", [lead.title, lead.place, more && `and ${more} more here`].filter(Boolean).join(", "));
      const on = events.filter((event) => isOn(event));
      button.dataset.going = `${lead.there.length > 0}`;
      button.dataset.now = `${on.length > 0}`;
      button.dataset.hopping = `${on.some(({ there }) => there.length > 0)}`;
      button.dataset.picked = `${key === picked}`;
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
