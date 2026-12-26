import type { Polygon } from "geojson";
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";
import clearArea from "./clearArea.json";
import { bridgeColors } from "./bridgeColors";
import { palette } from "./palette";
import { OUR_NAMES, places } from "./places";
import { BRIDGES, CITY, PICKING, PLACES, ROUTE, sources } from "./sources";

// The inner quotes matter: map labels need them to accept some font names.
const FONT = ['"Macondo Swash Caps"'];

// Road widths in pixels at zoom 12, 15 and 18.
function width(z12: number, z15: number, z18: number): ExpressionSpecification {
  return ["interpolate", ["exponential", 1.6], ["zoom"], 12, z12, 15, z15, 18, z18];
}

function classIn(...names: string[]): ExpressionSpecification {
  return ["match", ["get", "class"], names, true, false];
}

const COLUMBIA_BRIDGES = ["Interstate Bridge", "Glenn L. Jackson Memorial Bridge"];

// The same paint as the models, a little darker because these lines are thin.
const bridgeColor = [
  "interpolate-hcl", ["linear"], 0.1,
  0, ["match", ["get", "name"], ...Object.entries(bridgeColors).flat(), "#8a8580"],
  1, palette.ink,
] as unknown as ExpressionSpecification;

const notTunnel: ExpressionSpecification = ["!=", ["get", "brunnel"], "tunnel"];
const mainRoad = classIn("motorway", "trunk", "primary", "secondary", "tertiary");
const sideRoad = classIn("minor", "service");
const isClear: ExpressionSpecification = ["within", clearArea as Polygon];

// Locals say "SE Division", not "Southeast Division".
const name: ExpressionSpecification = ["coalesce", ["get", "name:en"], ["get", "name"], ""];
const shortName = [
  "case",
  ...(["Northeast", "Northwest", "Southeast", "Southwest"] as const).flatMap((word) => [
    ["==", ["slice", name, 0, word.length + 1], `${word} `],
    ["concat", word[0] + (word.endsWith("east") ? "E" : "W"), ["slice", name, word.length]],
  ]),
  name,
] as unknown as ExpressionSpecification;

const WORTH_NAMING = classIn(
  "art_gallery", "bakery", "bar", "beer", "cafe", "cinema", "clothing_store", "college", "fast_food", "grocery", "hospital", "ice_cream",
  "library", "lodging", "museum", "music", "place_of_worship", "restaurant", "school", "shop", "stadium", "theatre", "town_hall",
);

// Flat color for the ground. The sketch layer turns it into pencil and paint.
const ground: LayerSpecification[] = [
  { id: "paper", type: "background", paint: { "background-color": palette.paper } },
  {
    id: "grass",
    type: "fill",
    source: CITY,
    "source-layer": "landcover",
    filter: classIn("grass"),
    paint: { "fill-color": palette.grass },
  },
  {
    id: "cemeteries",
    type: "fill",
    source: CITY,
    "source-layer": "landuse",
    filter: classIn("cemetery"),
    paint: { "fill-color": palette.grass },
  },
  {
    id: "reserves",
    type: "fill",
    source: CITY,
    "source-layer": "park",
    // This layer also holds historic districts, which are neighborhoods, not greenery.
    filter: ["!", classIn("historic", "protected_site")],
    paint: { "fill-color": palette.grass },
  },
  {
    id: "woods",
    type: "fill",
    source: CITY,
    "source-layer": "landcover",
    filter: classIn("wood"),
    paint: { "fill-color": palette.woods },
  },
  {
    id: "tracks",
    type: "fill",
    source: CITY,
    "source-layer": "landuse",
    filter: classIn("track"),
    paint: { "fill-color": palette.track },
  },
  {
    id: "fields",
    type: "fill",
    source: CITY,
    "source-layer": "landuse",
    filter: classIn("pitch"),
    paint: { "fill-color": palette.field },
  },
  {
    id: "paths",
    type: "line",
    source: CITY,
    "source-layer": "transportation",
    minzoom: 15.5,
    filter: ["all", classIn("path"), notTunnel],
    paint: { "line-color": palette.street, "line-width": width(0.3, 1, 5) },
  },
  {
    id: "rail",
    type: "line",
    source: CITY,
    "source-layer": "transportation",
    minzoom: 13,
    filter: ["all", classIn("rail", "transit"), notTunnel],
    paint: { "line-color": palette.rail, "line-width": width(0.5, 1.4, 6) },
  },
  {
    id: "side-roads",
    type: "line",
    source: CITY,
    "source-layer": "transportation",
    minzoom: 13,
    filter: ["all", sideRoad, notTunnel],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": palette.street, "line-width": width(0.4, 3.4, 26) },
  },
  {
    id: "main-roads",
    type: "line",
    source: CITY,
    "source-layer": "transportation",
    filter: ["all", mainRoad, notTunnel],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": palette.street, "line-width": width(1.4, 7, 40) },
  },
  // Water goes over the streets, so none show on the river. The bridges there
  // are models, drawn by the sketch layer.
  {
    id: "water",
    type: "fill",
    source: CITY,
    "source-layer": "water",
    paint: { "fill-color": palette.river },
  },
  {
    id: "streams",
    type: "line",
    source: CITY,
    "source-layer": "waterway",
    filter: notTunnel,
    paint: { "line-color": palette.river, "line-width": width(0.5, 1.5, 4) },
  },
  {
    id: "bridges",
    type: "line",
    source: BRIDGES,
    // Up close, models replace these lines, except on the two Columbia bridges.
    filter: ["any", ["<", ["zoom"], 13], ["in", ["get", "name"], ["literal", COLUMBIA_BRIDGES]]],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": bridgeColor, "line-width": width(3, 7, 34) },
  },
];

const halo = { "text-halo-color": palette.paper, "text-halo-width": 1.8, "text-halo-blur": 0.6 };

const labels: LayerSpecification[] = [
  { id: "picking-fill", type: "fill", source: PICKING, paint: { "fill-color": palette.pick, "fill-opacity": 0.28 } },
  {
    id: "picking-edge",
    type: "line",
    source: PICKING,
    layout: { "line-cap": "round" },
    paint: { "line-color": palette.pickEdge, "line-width": 3, "line-dasharray": [1.5, 2] },
  },
  {
    id: "runways",
    type: "fill",
    source: CITY,
    "source-layer": "aeroway",
    minzoom: 11,
    filter: ["all", ["==", ["geometry-type"], "Polygon"], classIn("runway")],
    paint: { "fill-color": palette.runway },
  },
  {
    id: "runway-stripes",
    type: "line",
    source: CITY,
    "source-layer": "aeroway",
    minzoom: 14,
    filter: ["all", ["==", ["geometry-type"], "LineString"], classIn("runway")],
    paint: { "line-color": "#ffffff", "line-width": width(0.5, 2, 9), "line-dasharray": [6, 5] },
  },
  {
    id: "route",
    type: "line",
    source: ROUTE,
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": ["get", "color"], "line-width": width(4, 7, 14), "line-opacity": 0.55 },
  },
  {
    id: "street-names",
    type: "symbol",
    source: CITY,
    "source-layer": "transportation_name",
    minzoom: 16,
    // The tram counts as a street here, and its name would run across the towers.
    filter: ["all", ["!=", ["get", "name"], "Portland Aerial Tram"], isClear],
    layout: {
      "symbol-placement": "line",
      "symbol-spacing": 420,
      "text-field": shortName,
      "text-font": FONT,
      "text-size": 14,
    },
    paint: { "text-color": palette.ink, ...halo },
  },
  {
    id: "river-names",
    type: "symbol",
    source: CITY,
    "source-layer": "waterway",
    // Lettering is never covered by the clouds, so stay out from under them.
    filter: ["all", ["==", ["get", "name"], "Willamette River"], isClear],
    layout: {
      "symbol-placement": "line",
      "symbol-spacing": 600,
      "text-field": name,
      "text-font": FONT,
      "text-size": 19,
      "text-letter-spacing": 0.16,
    },
    paint: { "text-color": palette.riverInk },
  },
  {
    // From far away: loose neighborhood names.
    id: "area-names",
    type: "symbol",
    source: PLACES,
    filter: ["all", ["==", ["get", "kind"], "area"], [">=", ["zoom"], ["get", "from"]], ["<", ["zoom"], ["get", "until"]]],
    layout: {
      "text-field": ["get", "name"],
      "text-font": FONT,
      "text-size": ["interpolate", ["linear"], ["zoom"], 11, 17, 14, 27, 16, 64],
      "text-max-width": 6,
      "text-line-height": 0.95,
      "text-padding": 5,
      "symbol-sort-key": ["get", "from"],
    },
    paint: { "text-color": palette.ink, ...halo, "text-halo-width": 2.4 },
  },
  {
    // Closest of all: cafes, shops and theaters, as listed in the map data.
    id: "small-names",
    type: "symbol",
    source: CITY,
    "source-layer": "poi",
    minzoom: 17.4,
    filter: ["all", ["has", "name"], WORTH_NAMING, ["!=", ["get", "subclass"], "artwork"], ["!", ["in", ["get", "name"], ["literal", [...Object.keys(OUR_NAMES), ...places.map((place) => place.name)]]]], isClear],
    layout: {
      "text-field": name,
      "text-font": FONT,
      "text-size": 14,
      "text-max-width": 7,
      "text-line-height": 1,
      "text-padding": 8,
      "symbol-sort-key": ["get", "rank"],
    },
    paint: { "text-color": palette.ink, ...halo },
  },
  {
    id: "building-names",
    type: "symbol",
    source: PLACES,
    filter: ["all", ["==", ["get", "kind"], "building"], [">=", ["zoom"], ["get", "from"]]],
    layout: {
      "text-field": ["get", "name"],
      "text-font": FONT,
      "text-size": 19,
      "text-max-width": 7,
      "text-line-height": 0.95,
      "text-padding": 6,
      "text-anchor": "top",
      "text-offset": [0, 0.5],
    },
    paint: { "text-color": palette.ink, ...halo, "text-halo-width": 2.2 },
  },
  {
    // Up close: particular spots.
    id: "spot-names",
    type: "symbol",
    source: PLACES,
    filter: ["all", ["==", ["get", "kind"], "spot"], [">=", ["zoom"], ["get", "from"]]],
    layout: {
      "text-field": ["get", "name"],
      "text-font": FONT,
      "text-size": ["interpolate", ["linear"], ["zoom"], 13, 17, 16, 26],
      "text-max-width": 6,
      "text-line-height": 0.95,
      "text-padding": 6,
      // Below the spot, so a name never covers its own building.
      "text-anchor": "top",
      "text-offset": [0, 0.5],
    },
    paint: { "text-color": palette.ink, ...halo, "text-halo-width": 2.4 },
  },
];

// The sketch layer goes in just before this one, over the ground and under the
// lettering. Future layers (people, events) go on the end.
export const FIRST_LABEL = labels[0].id;

export const cityStyle: StyleSpecification = {
  version: 8,
  // No "glyphs" address on purpose: labels then use the site's own web font.
  sources,
  layers: [...ground, ...labels],
};
