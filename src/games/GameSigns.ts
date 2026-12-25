import { type Map as MapLibreMap, Marker } from "maplibre-gl";
import { type LngLat, METER } from "../map/ground";
import "./GameSigns.css";

// They're small finds, sized like things in the city, so they shrink away with
// the streets. Any further out than this they'd be specks.
const SHOWN_FROM = 14.5;
const SIZE = 16; // meters
const FINGER_ROOM = 8; // pixels around the picture that can be tapped too

type Game = { name: string; about: string; url: string; at: LngLat; /** Meters above the ground. */ up: number; icon: string };

// The icons are redrawn from the ones inside each game.
const GAMES: Game[] = [
  {
    name: "Local Hero",
    about: "a game about crossing the Hawthorne Bridge",
    url: "https://pjmartinka.github.io/LocalHero/",
    // Standing on the deck, at the east end.
    at: [-122.66845, 45.51253],
    up: 14,
    icon: `<svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(-45 24 24)">
      <path class="edge" style="stroke-width: 10" d="M2 24h28"/><ellipse class="edge" cx="36" cy="24" rx="11" ry="7.5"/>
      <path d="M2 24h28" stroke="#1a8888" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="36" cy="24" rx="11" ry="7.5" fill="#1eb8aa"/><ellipse cx="35" cy="23" rx="7.5" ry="4.5" fill="#3ddacc"/>
      <path d="M30 22q2-3 6-3" fill="none" stroke="#d6fffa" stroke-width="2" stroke-linecap="round"/></g></svg>`,
  },
  {
    name: "It Is Tempting",
    about: "a wood shop game",
    url: "https://pjmartinka.github.io/MaximumCoolidge/",
    // On the bar Roadside Attraction.
    at: [-122.65327, 45.51562],
    up: 8,
    icon: `<svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(9 24 24)">
      <path class="edge" d="M15 5q9-4 18 0l3 6v27l-3 5q-9 4-18 0l-3-5V11Z"/>
      <path d="M15 5q9-4 18 0l3 6v27l-3 5q-9 4-18 0l-3-5V11Z" fill="#aab4be"/>
      <path d="M12 11q12 5 24 0v27q-12 5-24 0Z" fill="#fbfbf8"/>
      <path d="M12 11q4 2 8 2.3L36 30v8q-3 1.3-6 1.8L12 21Z" fill="#d3142f"/>
      <circle cx="24" cy="26" r="7.5" fill="#0b45a8" stroke="#fbfbf8" stroke-width="1.5"/>
      <ellipse cx="24" cy="5.5" rx="9" ry="2.8" fill="#e6ebf0" stroke="#1d2340" stroke-width="1.2"/>
      <path d="M23 5.5h4" stroke="#6a7480" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M15.5 15v21" stroke="#fff" stroke-opacity=".65" stroke-width="2.5" stroke-linecap="round"/></g></svg>`,
  },
];

/** Small things hidden on the map that open other games. */
export class GameSigns {
  private readonly signs: { marker: Marker; up: number }[];

  constructor(private readonly map: MapLibreMap) {
    this.signs = GAMES.map(({ name, about, url, at, up, icon }) => {
      const link = document.createElement("a");
      link.className = "game-sign";
      link.href = url;
      // A new tab, so the map is still there afterwards.
      link.target = "_blank";
      link.rel = "noopener";
      link.innerHTML = icon;
      link.style.padding = `${FINGER_ROOM}px`;
      // Or the map would think the ground was tapped.
      link.addEventListener("click", (click) => click.stopPropagation());
      const marker = new Marker({ element: link, anchor: "bottom" }).setLngLat(at).addTo(map);
      link.setAttribute("aria-label", `${name}, ${about} (opens in a new tab)`);
      return { marker, up };
    });
    map.on("zoom", this.arrange);
    this.arrange();
  }

  remove() {
    this.map.off("zoom", this.arrange);
    for (const { marker } of this.signs) marker.remove();
  }

  private arrange = () => {
    const zoom = this.map.getZoom();
    this.map.getContainer().dataset.gameSigns = `${zoom >= SHOWN_FROM}`;
    const perMeter = METER * 512 * 2 ** zoom;
    const raised = perMeter * Math.sin((this.map.getPitch() * Math.PI) / 180);
    for (const { marker, up } of this.signs) {
      marker.getElement().style.width = `${SIZE * perMeter + FINGER_ROOM * 2}px`;
      marker.setOffset([0, FINGER_ROOM - up * raised]);
    }
  };
}
