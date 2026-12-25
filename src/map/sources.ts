import type { FeatureCollection } from "geojson";
import type { SourceSpecification } from "maplibre-gl";
import riverBridges from "./riverBridges.json";

// Every outside map service the site uses is listed here, and only here.
// To change provider, change the address and the credit line together.

export const CITY = "city";
export const AERIAL = "aerial";
export const BRIDGES = "river-bridges";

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
  // The City of Portland's newest aerial photo for each square mile.
  [AERIAL]: {
    type: "raster",
    tiles: [
      "https://www.portlandmaps.com/arcgis/rest/services/Public/Aerial_Photos_Multi_Year/MapServer/tile/{z}/{y}/{x}",
    ],
    tileSize: 256,
    maxzoom: 20,
    attribution:
      'Aerial photos: <a href="https://www.portlandmaps.com" target="_blank">City of Portland, Oregon</a>',
  },
};
