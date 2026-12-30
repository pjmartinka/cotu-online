import type { Map as MapLibreMap } from "maplibre-gl";
import { type Flat, type LngLat, metersApart, toMeters } from "./ground";
import { spots as parks } from "./places";
import type { WhatsHere } from "./WhatsHere";

/** Somewhere that keeps its color while the rest of the map fades. */
export type Note = { at: LngLat; /** Known to be out in the open, like a park. */ open?: boolean; /** How far its patch of color goes, in meters, if not the usual. */ reach?: number };
/** Its outlines on the ground, in meters, if it's a building, and how much ground around it keeps its color. */
export type Lit = { at: Flat; rings: Flat[][]; reach: number };

// How much ground keeps its color, in meters. For a building, that's from its walls.
const PARK = 65;
const AROUND = 20;
const UNKNOWN = 40; // From the middle, until its walls are known.
export const HOME = 110;
export const FAVORITE = 60;
const SAME = 60;
const WHOLE_FROM = 14; // Farther out, the map data lumps neighboring buildings together.

const isPark = (at: LngLat) => parks.some(({ longitude, latitude }) => metersApart([longitude, latitude], at) < SAME);

/** Finds the buildings that places are in, as the map data for that part of town arrives. */
export class PlacesOfNote {
  private notes: Note[] = [];
  private readonly known = new Map<string, Flat[][]>();
  private on = false;

  constructor(
    private readonly map: MapLibreMap,
    private readonly whatsHere: WhatsHere,
    private readonly show: (places: Lit[]) => void,
  ) {
    map.on("idle", this.look);
  }

  update(notes: Note[]) {
    this.notes = notes.map((note) => ({ ...note, open: note.open || isPark(note.at) }));
    this.look();
    this.tell();
  }

  set shown(on: boolean) {
    this.on = on;
    this.look();
  }

  private look = () => {
    if (!this.on || this.map.getZoom() < WHOLE_FROM) return;
    const bounds = this.map.getBounds();
    const missing = this.notes.filter(({ at, open }) => !open && !this.known.has(at.join()) && bounds.contains(at));
    if (!missing.length || !this.map.areTilesLoaded()) return;
    this.whatsHere.footprints(missing.map(({ at }) => at)).forEach((rings, i) => this.known.set(missing[i].at.join(), rings));
    this.tell();
  };

  private tell() {
    this.show(
      this.notes.map(({ at, reach }) => {
        const spot = toMeters(...at);
        const rings = this.known.get(at.join()) ?? [];
        return { at: spot, rings, reach: reach ?? (isPark(at) ? PARK : rings.length ? AROUND : UNKNOWN) };
      }),
    );
  }
}
