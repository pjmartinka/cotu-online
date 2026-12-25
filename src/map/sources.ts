import type { FeatureCollection } from "geojson";
import type { SourceSpecification } from "maplibre-gl";
import { placePoints } from "./places";
import riverBridges from "./riverBridges.json";

// Every outside map service the site uses is listed here, and only here.
// To change provider, change the address and the credit line together.

export const CITY = "city";
export const BRIDGES = "river-bridges";
export const PLACES = "places";
export const PICKING = "picking";
export const ROUTE = "route";

export const WEATHER_CREDIT = 'Weather by <a href="https://open-meteo.com/" target="_blank">Open-Meteo</a>';

export const sources: Record<string, SourceSpecification> = {
  // Streets, water, parks and buildings (OpenStreetMap data, OpenMapTiles layout).
  [CITY]: {
    type: "vector",
    url: "https://tiles.openfreemap.org/planet",
    attribution:
      '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> ' +
      '<a href="https://www.openmaptiles.org/" target="_blank">© OpenMapTiles</a> ' +
      'Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
  },
  // The 13 big river crossings, taken from the same OpenStreetMap data and kept
  // in this project so they can be drawn apart from ordinary overpasses.
  [BRIDGES]: { type: "geojson", data: riverBridges as FeatureCollection },
  // The circle shown while someone picks where they live.
  [PICKING]: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
  // Where the bus or train that someone tapped goes.
  [ROUTE]: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
  // Names of neighborhoods and particular spots.
  [PLACES]: { type: "geojson", data: placePoints },
};
