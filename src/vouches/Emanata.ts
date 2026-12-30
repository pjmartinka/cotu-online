import { type Map as MapLibreMap, Marker } from "maplibre-gl";
import { METER } from "../map/ground";
import { byZoom } from "../map/View";
import type { WhatsHere } from "../map/WhatsHere";
import type { Kind, Vouched } from "./vouches";
import "./Emanata.css";

// The little marks that come off things in comics. Mort Walker named most of
// them in The Lexicon of Comicana.
const SHOWN_FROM = 15.2;
const WIDE_FROM = 11; // While places are what the map is showing.
// A little smaller from farther out, where places are closer together.
const SIZES: [number, number][] = [[WIDE_FROM, 0.4], [SHOWN_FROM, 0.7], [17, 1]];

// A colored line with an ink edge, for things too thin to fill in.
const ribbon = (d: string, color: string, at = "") => `<g transform="${at}"><path d="${d}" stroke-width="11"/><path d="${d}" stroke="${color}" stroke-width="5.500"/></g>`;
const steam = (sway: number) => [14, 30, 46].map((x, i) => ribbon(`M${x} 57q${-7 - sway} -7 0 -14t0 -13`, "#fff", `translate(0 ${i === 1 ? -4 + sway / 2 : -sway / 2})`)).join("");
const bubble = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd55e"/><path d="M${x - r * 0.4} ${y - r * 0.3}l.1-.1" stroke="#fff"/>`;
const heart = (x: number, y: number, size: number) => `<path transform="translate(${x} ${y}) scale(${size})" d="M0 9C-14-1-9-11-4-11q3 0 4 4 1-4 4-4c5 0 10 10-4 20Z" fill="#ef6b78"/>`;
const note = (x: number, y: number, tilt: number) => `<g transform="translate(${x} ${y}) rotate(${tilt})"><path d="M6 0v-24q10 2 10 12"/><ellipse rx="7" ry="5.500" fill="#8f7fe0"/></g>`;
const leaf = (x: number, y: number, turn: number, color: string) => `<path transform="translate(${x} ${y}) rotate(${turn})" d="M-14 0q14-15 28 0-14 15-28 0h18" fill="${color}"/>`;
const flag = (wave: number) => `<path d="M18 58V24"/><path d="M18 25q8 ${-wave} 15 0t14 0v17q-7 ${wave}-14 0t-15 0Z" fill="#ef6b4a"/>`;
const sparkle = (x: number, y: number, r: number) => `<path d="M${x} ${y - r}q${r * 0.2} ${r * 0.8} ${r} ${r}q${-r * 0.8} ${r * 0.2} ${-r} ${r}q${-r * 0.2} ${-r * 0.8} ${-r} ${-r}q${r * 0.8} ${-r * 0.2} ${r} ${-r}Z" fill="#ffd55e"/>`;

/** Three pictures each, shown one after another. */
const DRAWINGS: Record<Kind, [string, string, string]> = {
  food: [steam(0), steam(3), steam(6)],
  drinks: [
    bubble(20, 48, 8) + bubble(39, 36, 10),
    bubble(22, 42, 10) + bubble(41, 50, 7) + bubble(40, 28, 6),
    bubble(20, 34, 9) + bubble(39, 45, 10),
  ],
  sweets: [heart(22, 46, 1.2) + heart(42, 34, 0.8), heart(21, 42, 1.3) + heart(43, 31, 0.8), heart(22, 38, 1.2) + heart(42, 48, 0.8)],
  music: [note(16, 52, -6) + note(38, 46, 8), note(15, 48, 6) + note(39, 50, -6), note(17, 45, -6) + note(37, 53, 6)],
  green: [
    leaf(20, 34, 20, "#f0a03a") + leaf(39, 50, -30, "#7fb04a"),
    leaf(23, 40, -15, "#f0a03a") + leaf(38, 53, 20, "#7fb04a"),
    leaf(20, 49, 25, "#f0a03a") + leaf(40, 34, -15, "#7fb04a"),
  ],
  landmark: [flag(5), flag(0), flag(-5)],
  shop: [sparkle(24, 42, 17) + sparkle(48, 32, 8), sparkle(24, 42, 13) + sparkle(47, 34, 11), sparkle(25, 42, 15) + sparkle(48, 50, 8)],
};

/** Floats a small mark by every place that somebody vouches for. */
export class Emanata {
  private from = SHOWN_FROM;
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
      button.innerHTML = `<svg viewBox="0 14 60 48" aria-hidden="true">${DRAWINGS[place.kind].map((picture) => `<g class="picture">${picture}</g>`).join("")}</svg>`;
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

  /** Shows them from farther out too, or not. */
  set wide(on: boolean) {
    this.from = on ? WIDE_FROM : SHOWN_FROM;
    this.settle();
  }

  remove() {
    this.map.off("zoom", this.arrange);
    this.map.off("idle", this.settle);
    for (const { marker } of this.marks) marker.remove();
  }

  private get shown() {
    return this.map.getZoom() >= this.from;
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
    this.map.getContainer().style.setProperty("--emanata", `${byZoom(SIZES, this.map.getZoom())}`);
    for (const { marker, up } of this.marks) marker.setOffset([0, -up * raised]);
  };
}
