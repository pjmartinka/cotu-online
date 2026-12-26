import { type Map as MapLibreMap, Marker } from "maplibre-gl";
import { METER } from "../map/ground";
import type { WhatsHere } from "../map/WhatsHere";
import type { Kind, Vouched } from "./vouches";
import "./Emanata.css";

// The little marks that come off things in comics. Mort Walker named most of
// them in The Lexicon of Comicana.
const SHOWN_FROM = 16.8;

const steam = (sway: number) => [18, 30, 42].map((x, i) => `<path d="M${x} 46q${-7 - sway} -7 0 -14t0 -14" transform="translate(0 ${i === 1 ? -8 + sway : -sway})"/>`).join("");
const bubble = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff3c0"/>`;
const burst = (x: number, y: number) => `<path d="M${x} ${y - 7}v14M${x - 7} ${y}h14M${x - 4} ${y - 4}l8 8M${x + 4} ${y - 4}l-8 8"/>`;
const heart = (x: number, y: number, size: number) => `<path transform="translate(${x} ${y}) scale(${size})" d="M0 9C-14-1-9-11-4-11q3 0 4 4 1-4 4-4c5 0 10 10-4 20Z" fill="#f08a93"/>`;
const note = (x: number, y: number, tilt: number) => `<g transform="translate(${x} ${y}) rotate(${tilt})"><path d="M4 0v-19q8 2 8 10" /><ellipse rx="5" ry="3.800" fill="var(--ink)"/></g>`;
const leaf = (x: number, y: number, turn: number, color: string) => `<path transform="translate(${x} ${y}) rotate(${turn})" d="M-10 0q10-11 20 0-10 11-20 0h13" fill="${color}"/>`;
const ray = (turn: number, from: number, to: number) => `<path transform="rotate(${turn} 30 46)" d="M30 ${46 - from}V${46 - to}"/>`;
const sparkle = (x: number, y: number, r: number) => `<path d="M${x} ${y - r}q${r * 0.2} ${r * 0.8} ${r} ${r}q${-r * 0.8} ${r * 0.2} ${-r} ${r}q${-r * 0.2} ${-r * 0.8} ${-r} ${-r}q${r * 0.8} ${-r * 0.2} ${r} ${-r}Z" fill="var(--gold)"/>`;

/** Three pictures each, shown one after another. */
const DRAWINGS: Record<Kind, [string, string, string]> = {
  food: [steam(0), steam(3), steam(6)],
  drinks: [
    bubble(22, 42, 4) + bubble(36, 30, 6) + burst(20, 18),
    bubble(24, 35, 5) + bubble(38, 20, 5) + burst(22, 14),
    bubble(20, 27, 6) + bubble(34, 42, 4) + burst(40, 15),
  ],
  sweets: [heart(22, 36, 0.9) + heart(40, 22, 0.7), heart(20, 31, 1) + heart(41, 17, 0.6), heart(23, 26, 0.9) + heart(38, 38, 0.6)],
  music: [note(20, 42, -8) + note(38, 28, 10), note(18, 37, 6) + note(40, 24, -6), note(21, 32, -8) + note(37, 40, 8)],
  green: [
    leaf(18, 20, 20, "#e9a13b") + leaf(40, 34, -30, "#8fae5d"),
    leaf(23, 28, -15, "#e9a13b") + leaf(37, 41, 25, "#8fae5d"),
    leaf(17, 36, 30, "#e9a13b") + leaf(41, 18, -10, "#8fae5d"),
  ],
  landmark: [
    [-50, 0, 50].map((turn) => ray(turn, 16, 32)).join("") + [-25, 25].map((turn) => ray(turn, 16, 25)).join(""),
    [-50, 0, 50].map((turn) => ray(turn, 19, 28)).join("") + [-25, 25].map((turn) => ray(turn, 17, 34)).join(""),
    [-50, 0, 50].map((turn) => ray(turn, 21, 37)).join("") + [-25, 25].map((turn) => ray(turn, 20, 27)).join(""),
  ],
  shop: [sparkle(23, 34, 11) + sparkle(41, 18, 6), sparkle(23, 34, 7) + sparkle(41, 18, 9), sparkle(24, 33, 9) + sparkle(40, 38, 6)],
};

/** Floats a small mark by every place that somebody vouches for. */
export class Emanata {
  private marks: { place: Vouched; marker: Marker; up: number }[] = [];

  constructor(
    private readonly map: MapLibreMap,
    private readonly whatsHere: WhatsHere,
    private readonly onPick: (place: Vouched) => void,
  ) {
    map.on("zoom", this.arrange);
    // Buildings have to be there before anything can come out of them.
    map.on("idle", this.settle);
  }

  update(places: Vouched[]) {
    for (const { marker } of this.marks) marker.remove();
    this.marks = places.map((place, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "emanata";
      button.innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true">${DRAWINGS[place.kind].map((picture) => `<g><g class="edge">${picture}</g>${picture}</g>`).join("")}</svg>`;
      // So neighbors don't move in step.
      button.style.setProperty("--late", `${-(i * 0.37) % 1.2}s`);
      button.addEventListener("click", (click) => {
        // Or the map would think the ground was tapped.
        click.stopPropagation();
        this.onPick(place);
      });
      const marker = new Marker({ element: button, anchor: "bottom" }).setLngLat(place.at).addTo(this.map);
      button.setAttribute("aria-label", `${place.name}, vouched for`);
      return { place, marker, up: 0 };
    });
    this.settle();
  }

  remove() {
    this.map.off("zoom", this.arrange);
    this.map.off("idle", this.settle);
    for (const { marker } of this.marks) marker.remove();
  }

  private get shown() {
    return this.map.getZoom() >= SHOWN_FROM;
  }

  private settle = () => {
    if (!this.shown) return this.arrange();
    const bounds = this.map.getBounds();
    for (const mark of this.marks) {
      if (!bounds.contains(mark.place.at)) continue;
      const { at, up, hidden } = this.whatsHere.frontOf(mark.place.at);
      mark.marker.setLngLat(at);
      mark.up = up;
      mark.marker.getElement().dataset.hidden = `${hidden}`;
    }
    this.arrange();
  };

  private arrange = () => {
    this.map.getContainer().dataset.emanata = `${this.shown}`;
    if (!this.shown) return;
    const raised = METER * 512 * 2 ** this.map.getZoom() * Math.sin((this.map.getPitch() * Math.PI) / 180);
    for (const { marker, up } of this.marks) marker.setOffset([0, -up * raised]);
  };
}
