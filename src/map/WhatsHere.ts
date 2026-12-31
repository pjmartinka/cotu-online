import type { Position } from "geojson";
import type { Map as MapLibreMap, Point } from "maplibre-gl";
import { WATER } from "../people/buildGround";
import { type Kind, type Spot } from "../vouches/vouches";
import { type Flat, type LngLat, fromMeters, metersApart, toMeters } from "./ground";
import { onDemand } from "./onDemand";
import { OUR_NAMES, places, spots } from "./places";
import { CITY } from "./sources";
import { metersPerPixel } from "./View";

const TALLEST = 180; // Meters.
// Taller than this, one business is somebody renting the ground floor.
const SHARED_FROM = 12;
const TOWER_FROM = 30;
const NEAR = 18; // Pixels between a tap on the street and something without a building.
const NEAR_FROM = 16; // The zoom level where that starts to count.
const BESIDE = 15; // Meters. An address is often on the sidewalk.
const PARK_REACH = 200; // Meters from a tap in a park to the spot its name is at.

// Things in the map data that nobody would call the name of a building.
const DULL = /^(bus|railway|parking|post|bicycle_rental|bicycle_parking|fuel|atm|telephone|toilets|recycling|gate|bollard|entrance|information|motorcycle_parking|waste_basket|drinking_water)$/;
const DULL_TOO = /^(artwork|parcel_locker|copyshop|property_management)$/;
// These name the whole building, not somebody renting a corner of it.
const GRAND = /^(town_hall|stadium|theatre|museum|school|college|hospital|place_of_worship|lodging|library|cinema|castle|police|prison)$/;
const GRAND_IN_A_TOWER = /^(town_hall|hospital|place_of_worship|lodging)$/;
const NOT_SO_GRAND = /^(clinic|kindergarten|community_centre|music_school|language_school|arts_centre)$/;
// Below the places anyone would go to for fun.
const ERRANDS = /^(car|office|bank|dentist|hospital|hairdresser|laundry|veterinary|pharmacy|doctors)$/;

const KIND_OF: [Kind, RegExp][] = [
  ["shop", /^books$/], // Filed under libraries.
  ["sweets", /^(ice_cream|confectionery|chocolate|florist)$/],
  ["music", /^(music|musical_instrument|theatre|cinema|nightclub|hifi)$/],
  ["drinks", /^(bar|beer|pub|alcohol_shop|wine)$/],
  ["food", /^(restaurant|fast_food|cafe|bakery|coffee|deli|marketplace)$/],
  ["green", /^(park|garden|dog_park|pitch|playground|golf|zoo|cemetery|campsite|picnic_site)$/],
  ["landmark", /^(museum|town_hall|library|stadium|castle|monument|attraction|place_of_worship|school|college|hospital|art_gallery|lodging)$/],
];
const kindOf = (main: string, sub: string): Kind => KIND_OF.find(([, words]) => words.test(sub) || words.test(main))?.[0] ?? "shop";

/** What's at some spot in town. */
export type Here = {
  at: LngLat;
  /** The building's own name, or its address when it has none. */
  title?: string;
  /** Its address, when it has a name too. */
  address?: string;
  /** Everything that can be vouched for. If the building has a name, that comes first. */
  spots: Spot[];
  /** The one that was asked for, if it wasn't the whole building. */
  asked?: Spot;
};

type Listed = Spot & { grand: boolean; main: string; order: number };
type Address = { name: string; at: LngLat };

/** The addresses collected by scripts/update-buildings.mjs. */
const loadAddresses = onDemand("buildings.json", (streets: [string, ...number[]][]) =>
  streets.flatMap(([street, ...numbers]) =>
    Array.from({ length: numbers.length / 3 }, (_, i): Address => ({ name: `${numbers[i * 3]} ${street}`, at: [numbers[i * 3 + 1] / 1e5 - 123, numbers[i * 3 + 2] / 1e5 + 45] })),
  ),
);

const green = new Set(spots.map(({ name }) => name));
const ourSpots: Spot[] = places.map(({ name, longitude, latitude, green: outside }) => ({ name, kind: outside || green.has(name) ? "green" : "landmark", at: [longitude, latitude] }));

/** Works out what someone tapped on: a building and everything inside it, or a place without one. */
export class WhatsHere {
  constructor(
    private readonly map: MapLibreMap,
    /** How tall the city is at a spot, in meters. */
    private readonly heightAt: (x: number, y: number) => number | undefined,
  ) {}

  /** What's drawn at this spot on the screen. */
  async under(point: Point): Promise<Here | undefined> {
    const { lng, lat } = this.map.unproject(point);
    const here = toMeters(lng, lat);
    await this.arrival(here);
    // Lettering lies on top of everything else.
    const [label] = this.map.queryRenderedFeatures(point, { layers: ["small-names", "spot-names"] });
    if (label?.geometry.type === "Point") {
      const name = String(label.properties.name);
      return this.around(label.geometry.coordinates as LngLat, OUR_NAMES[name] ?? name);
    }
    const outlines = this.outlinesAt(here);
    if (outlines.length) return this.building(outlines, [lng, lat]);
    return this.outdoors(here);
  }

  /** What's around a spot that's already known by name. Without that name, there's only a label to show. */
  async around(at: LngLat, name: string): Promise<Here> {
    await this.arrival(toMeters(...at));
    const outlines = this.outlines().filter((ring) => within(at, ring));
    const here = outlines.length ? await this.building(outlines, at) : undefined;
    const asked = here?.spots.find((spot) => spot.name === name);
    if (here && asked) return { ...here, asked };
    const alone = [...ourSpots, ...this.listed()].filter((spot) => spot.name === name).sort((a, b) => metersApart(a.at, at) - metersApart(b.at, at))[0];
    return { at, title: name, spots: alone && metersApart(alone.at, at) < PARK_REACH ? [alone] : [] };
  }

  /** This part of town may still be on its way. */
  private async arrival(spot: Flat) {
    const missing = () => this.heightAt(...spot) === undefined || !this.map.isSourceLoaded(CITY);
    for (let tries = 20; tries && missing(); tries--) await new Promise((resolve) => setTimeout(resolve, 200));
  }

  /** Whether a building stands between the viewer and this spot, which can be up in the air. */
  hides(spot: Flat, up = 0) {
    return !this.inTheWay(spot, up).next().done;
  }

  /**
   * Where to float something so it seems to come from a place: just outside the
   * wall that faces the viewer, or over the roof if another building hides that.
   * "Hidden" means neither can be seen.
   */
  frontOf(at: LngLat): { at: LngLat; up: number; hidden: boolean } {
    const spot = toMeters(...at);
    const roof = this.builtAt(spot);
    if (!roof) return { at, up: 2, hidden: this.hides(spot, 2) };
    const bearing = (this.map.getBearing() * Math.PI) / 180;
    for (let away = 1; away < 120; away++) {
      const front: Flat = [spot[0] - Math.sin(bearing) * away, spot[1] + Math.cos(bearing) * away];
      if (this.builtAt(front)) continue;
      const up = Math.min(roof, 5);
      if (!this.hides(front, up)) return { at: fromMeters(front), up, hidden: false };
      break;
    }
    return { at, up: roof, hidden: this.hides(spot, roof) };
  }

  private builtAt(spot: Flat) {
    const height = this.heightAt(...spot) ?? 0;
    return height === WATER ? 0 : height;
  }

  /** Where buildings are along the line of sight, from the viewer's side down to the spot. */
  private *inTheWay([x, y]: Flat, up = 0): Generator<Flat> {
    const bearing = (this.map.getBearing() * Math.PI) / 180;
    const steep = Math.tan((this.map.getPitch() * Math.PI) / 180);
    for (let far = (TALLEST - up) * steep; far >= 0; far -= 2) {
      const spot: Flat = [x - Math.sin(bearing) * far, y + Math.cos(bearing) * far];
      if (this.builtAt(spot) > up + far / steep) yield spot;
    }
  }

  /** The outlines of whatever building is at each of these spots, or right beside it, with every part of it. Empty where there's none. */
  footprints(spots: LngLat[]): Flat[][][] {
    const outlines = this.outlines();
    return spots.map((at) => {
      let main = outlines.filter((ring) => within(at, ring));
      if (!main.length) {
        const gaps = outlines.map((ring) => ({ ring, gap: gapTo(toMeters(...at), ring) })).sort((a, b) => a.gap - b.gap);
        if (gaps[0]?.gap < BESIDE) main = [gaps[0].ring];
      }
      const parts = outlines.filter((ring) => !main.includes(ring) && main.some((outer) => within(middleOf(ring), outer)));
      return [...main, ...parts].map((ring) => ring.map(([x, y]) => toMeters(x, y)));
    });
  }

  private outlines(): Position[][] {
    return this.map.querySourceFeatures(CITY, { sourceLayer: "building" }).flatMap(({ geometry }) =>
      geometry.type === "Polygon" ? [geometry.coordinates[0]] : geometry.type === "MultiPolygon" ? geometry.coordinates.map(([outer]) => outer) : [],
    );
  }

  /**
   * Around the frontmost building drawn at this spot on the screen. Towers can
   * come in several parts, one on top of another.
   */
  private outlinesAt(here: Flat): Position[][] {
    const outlines = this.outlines();
    for (const spot of this.inTheWay(here)) {
      const at = fromMeters(spot);
      const found = outlines.filter((ring) => within(at, ring));
      if (found.length) return found;
    }
    return [];
  }

  /** Everything with a name in the map data around here, the most interesting first. */
  private listed(): Listed[] {
    return this.map
      .querySourceFeatures(CITY, { sourceLayer: "poi" })
      .flatMap(({ geometry, properties }) => {
        const [main, sub] = [String(properties.class), String(properties.subclass)];
        if (!properties.name || geometry.type !== "Point" || DULL.test(main) || DULL_TOO.test(sub)) return [];
        const grand = GRAND.test(main) && !NOT_SO_GRAND.test(sub);
        const order = Number(properties.rank) + (grand ? -1000 : ERRANDS.test(main) ? 1000 : 0);
        return [{ name: OUR_NAMES[properties.name] ?? String(properties.name), kind: kindOf(main, sub), at: geometry.coordinates as LngLat, grand, main, order }];
      })
      .sort((a, b) => a.order - b.order);
  }

  private async building(outlines: Position[][], at: LngLat): Promise<Here | undefined> {
    const inside = (spot: { at: LngLat }) => outlines.some((ring) => within(spot.at, ring));
    // Asked for first, because the map may move while the addresses arrive.
    const ours = ourSpots.filter(inside);
    const listed = this.listed().filter(inside);
    // A tower's parts have different heights, and the tallest one counts.
    const height = Math.max(...outlines.flatMap((ring) => ring.map(([x, y]) => [(x + at[0]) / 2, (y + at[1]) / 2])).concat([at]).map(([x, y]) => this.builtAt(toMeters(x, y))));
    const addresses = await loadAddresses().catch((error) => {
      console.error(error);
      return [];
    });
    const address = addresses.find(inside);

    const all: Spot[] = [];
    for (const { name, kind, at: spot } of [...ours, ...listed]) if (!all.some((other) => other.name === name)) all.push({ name, kind, at: spot });
    const grand = listed.find((spot) => spot.grand && (height < TOWER_FROM || GRAND_IN_A_TOWER.test(spot.main)));
    const named = ours[0]?.name ?? grand?.name ?? (all.length === 1 && height < SHARED_FROM ? all[0].name : undefined);
    if (named) return { at, title: named, address: address?.name, spots: [...all.filter(({ name }) => name === named), ...all.filter(({ name }) => name !== named)] };
    // With nothing listed inside, the building itself will do.
    if (address && !all.length) all.push({ name: address.name, kind: "landmark", at: address.at });
    return all.length ? { at, title: address?.name, spots: all } : undefined;
  }

  /** A food cart, a fountain or a park. */
  private outdoors(here: Flat): Here | undefined {
    const zoom = this.map.getZoom();
    const near = ({ at }: Spot) => Math.hypot(toMeters(...at)[0] - here[0], toMeters(...at)[1] - here[1]);
    const closest = (list: Spot[], reach: number) => list.filter((spot) => near(spot) < reach).sort((a, b) => near(a) - near(b))[0];
    // Whatever is inside a building has to be found by tapping the building.
    const open = [...ourSpots, ...this.listed()].filter(({ at }) => !this.builtAt(toMeters(...at)));
    const at = fromMeters(here);
    const inPark = () =>
      this.map.querySourceFeatures(CITY, { sourceLayer: "landcover", filter: ["==", ["get", "subclass"], "park"] }).some(({ geometry }) =>
        (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.type === "MultiPolygon" ? geometry.coordinates : []).some(([outer]) => within(at, outer)),
      );
    const tall = () => closest(ourSpots.filter((spot, i) => near(spot) < (places[i].reach ?? 0)), Infinity);
    const found = (zoom >= NEAR_FROM && closest(open, NEAR * metersPerPixel(zoom))) || tall() || (inPark() && closest(open.filter(({ kind }) => kind === "green"), PARK_REACH));
    return found ? { at, title: found.name, spots: [{ name: found.name, kind: found.kind, at: found.at }] } : undefined;
  }
}

/** How many meters it is to the closest wall. */
function gapTo([x, y]: Flat, ring: Position[]) {
  const corners = ring.map(([longitude, latitude]) => toMeters(longitude, latitude));
  return corners.slice(1).reduce((least, [bx, by], i) => {
    const [ax, ay] = corners[i];
    const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
    return Math.min(least, Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t));
  }, Infinity);
}

const middleOf = (ring: Position[]): Position => [0, 1].map((k) => ring.reduce((sum, corner) => sum + corner[k], 0) / ring.length);

function within([x, y]: Position, ring: Position[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[ax, ay], [bx, by]] = [ring[i], ring[j]];
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
  }
  return inside;
}
