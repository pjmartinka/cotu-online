import { type Map as MapLibreMap, Marker } from "maplibre-gl";
import { heightAt } from "../people/PeopleLayer";
import type { TownEvent } from "./events";
import "./EventMarkers.css";

const LABELS_FROM = 14.6;

// A quest giver's gold "!", or a star once you've said you're going.
const BANG = "M15 5h14l-3 27h-8Z M22 37a5 5 0 1 1 0 10a5 5 0 1 1 0-10Z";
const STAR = "m22 5 5.6 12.6 13.7 1.5-10.2 9.2 2.9 13.5L22 34.9l-12 6.9 2.9-13.5L2.7 19.1l13.7-1.5Z";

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

  update(events: { event: TownEvent; going: boolean; now: boolean; picked: boolean }[]) {
    for (const { event, going, now, picked } of events) {
      let marker = this.markers.get(event.id);
      if (!marker) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "event-marker";
        button.innerHTML = '<svg viewBox="0 0 44 50" aria-hidden="true"><path class="edge"/><path class="fill"/></svg><span></span>';
        button.querySelector("span")!.textContent = event.title;
        button.addEventListener("click", (click) => {
          // Or the map would think the ground was tapped.
          click.stopPropagation();
          this.onPick(event.id);
        });
        marker = new Marker({ element: button, anchor: "bottom" }).setLngLat(event.at).addTo(this.map);
        button.setAttribute("aria-label", `${event.title}, ${event.place}`);
        this.markers.set(event.id, marker);
      }
      const { dataset } = marker.getElement();
      dataset.going = `${going}`;
      dataset.now = `${now}`;
      dataset.picked = `${picked}`;
      for (const path of marker.getElement().querySelectorAll("path")) path.setAttribute("d", going ? STAR : BANG);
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
    // Where people have gathered, the sign floats above their heads.
    for (const marker of this.markers.values()) {
      marker.setOffset([0, marker.getElement().dataset.now === "true" ? -heightAt(zoom) * 1.7 : 0]);
    }
  };
}
