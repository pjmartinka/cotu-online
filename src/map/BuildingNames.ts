import type { Position } from "geojson";
import { type Map as MapLibreMap, Marker, type Point } from "maplibre-gl";
import { WATER } from "../people/buildGround";
import { type Flat, type LngLat, fromMeters, toMeters } from "./ground";
import { OUR_NAMES, places } from "./places";
import { CITY } from "./sources";
import "./BuildingNames.css";

const SHOWN_FOR = 5000; // Milliseconds.
const MOST = 3; // An office tower can hold dozens.
const TALLEST = 180; // Meters.
// Things in the map data that nobody would call the name of a building.
const DULL = /^(bus|railway|parking|post|bicycle|bicycle_rental|fuel|atm|telephone|toilets|recycling|gate|bollard|entrance|information|motorcycle_parking|car|waste_basket|drinking_water)$/;
// These name the whole building, not somebody renting a corner of it.
const GRAND = /^(town_hall|stadium|theatre|museum|school|college|hospital|place_of_worship|lodging|library|cinema|castle|police|prison)$/;

/** Shows what's in a building when it's tapped. */
export class BuildingNames {
  private marker?: Marker;
  private timer = 0;

  constructor(
    private readonly map: MapLibreMap,
    /** How tall the city is at a spot, in meters. */
    private readonly heightAt: (x: number, y: number) => number | undefined,
  ) {}

  clear() {
    clearTimeout(this.timer);
    this.marker?.remove();
    this.marker = undefined;
  }

  show(point: Point, tries = 6) {
    this.clear();
    const { lng, lat } = this.map.unproject(point);
    // This part of town may still be on its way.
    if (tries && this.heightAt(...toMeters(lng, lat)) === undefined) {
      this.timer = window.setTimeout(() => this.show(point, tries - 1), 250);
      return;
    }
    const names = this.namesIn(this.outlinesAt(point));
    if (names.length) this.label([lng, lat], names);
  }

  /** The first name is the big one. */
  label(at: LngLat, names: string[]) {
    this.clear();
    const label = document.createElement("div");
    label.className = "building-name";
    label.setAttribute("role", "status");
    for (const [i, text] of names.entries()) {
      const line = document.createElement(i ? "span" : "strong");
      line.textContent = text;
      label.append(line);
    }
    this.marker = new Marker({ element: label, anchor: "bottom", offset: [0, -10] }).setLngLat(at).addTo(this.map);
    this.timer = window.setTimeout(() => this.clear(), SHOWN_FOR);
  }

  /** Whether a building stands between the viewer and this spot on the ground. */
  hides(spot: Flat) {
    return !this.inTheWay(spot).next().done;
  }

  /** Where buildings are along the line of sight, from the viewer's side down to the ground. */
  private *inTheWay([x, y]: Flat): Generator<Flat> {
    const bearing = (this.map.getBearing() * Math.PI) / 180;
    const steep = Math.tan((this.map.getPitch() * Math.PI) / 180);
    for (let far = TALLEST * steep; far >= 0; far -= 2) {
      const spot: Flat = [x - Math.sin(bearing) * far, y + Math.cos(bearing) * far];
      const height = this.heightAt(...spot) ?? 0;
      if (height !== WATER && height > far / steep) yield spot;
    }
  }

  /**
   * Around the frontmost building drawn at this spot on the screen. Towers can
   * come in several parts, one on top of another.
   */
  private outlinesAt(point: Point): Position[][] {
    const { lng, lat } = this.map.unproject(point);
    const [x, y] = toMeters(lng, lat);
    const outlines = this.map.querySourceFeatures(CITY, { sourceLayer: "building" }).flatMap(({ geometry }) =>
      geometry.type === "Polygon" ? [geometry.coordinates[0]] : geometry.type === "MultiPolygon" ? geometry.coordinates.map(([outer]) => outer) : [],
    );
    for (const spot of this.inTheWay([x, y])) {
      const at = fromMeters(spot);
      const found = outlines.filter((ring) => within(at, ring));
      if (found.length) return found;
    }
    return [];
  }

  private namesIn(outlines: Position[][]): string[] {
    if (!outlines.length) return [];
    const inside = (at: Position) => outlines.some((ring) => within(at, ring));
    const ours = places.filter(({ longitude, latitude }) => inside([longitude, latitude])).map(({ name }) => name);
    const listed = this.map
      .querySourceFeatures(CITY, { sourceLayer: "poi" })
      .filter(({ geometry, properties }) => properties.name && !DULL.test(properties.class) && properties.subclass !== "artwork" && geometry.type === "Point" && inside(geometry.coordinates))
      .map(({ properties }) => ({ name: OUR_NAMES[properties.name] ?? String(properties.name), order: Number(properties.rank) - (GRAND.test(properties.class) ? 1000 : 0) }))
      .sort((a, b) => a.order - b.order)
      .map(({ name }) => name);
    return [...new Set([...ours, ...listed])].slice(0, MOST);
  }
}

function within([x, y]: Position, ring: Position[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[ax, ay], [bx, by]] = [ring[i], ring[j]];
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
  }
  return inside;
}
