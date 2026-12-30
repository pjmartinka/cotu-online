import type { Map as MapLibreMap } from "maplibre-gl";
import { type Flat, type LngLat, metersApart, toMeters } from "./ground";
import { spots as parks } from "./places";
import type { WhatsHere } from "./WhatsHere";

/** Somewhere that keeps its color while the rest of the map fades. */
export type Note = { at: LngLat; /** Known to be out in the open, like a park. */ open?: boolean; /** How far its patch of color goes, in meters, if not the usual. */ reach?: number };
/** Its outlines on the ground, in meters, if it's a building, and how far around it the ground pulls color in. */
export type Lit = { at: Flat; rings: Flat[][]; reach: number };

// Meters. By itself, a patch goes about 60% this far. See Spotlight.ts.
const PARK = 320;
const AROUND = 180;
export const HOME = 580;
export const FAVORITE = 360;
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
        // Measured from the walls, so a big building gets as much ground as a small one.
        const size = Math.max(0, ...rings.flat().map(([x, y]) => Math.hypot(x - spot[0], y - spot[1])));
        return { at: spot, rings, reach: reach ?? (isPark(at) ? PARK : AROUND + size) };
      }),
    );
  }
}
