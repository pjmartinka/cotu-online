import type {
  DataDrivenPropertyValueSpecification,
  ExpressionSpecification,
  LayerSpecification,
  StyleSpecification,
} from "maplibre-gl";
import { houseColors, palette, towerColors } from "./palette";
import { AERIAL, BRIDGES, CITY, sources } from "./sources";
import type { Background } from "./types";

// The inner quotes matter: without them the browser rejects a font name with a
// digit-led word in it, and every label comes out tiny.
const FONT = ['"M PLUS Rounded 1c"'];

// Used when the data has no height at all. The map provider already fills in
// 5 meters for most buildings that OpenStreetMap has no height for.
const FALLBACK_HEIGHT_METERS = 5;
const HOUSE_COLORS_START_METERS = 3;
const HOUSE_MAX_METERS = 12;

const height: ExpressionSpecification = [
  "coalesce",
  ["get", "render_height"],
  FALLBACK_HEIGHT_METERS,
];

const buildingColor = [
  "case",
  ["<", height, HOUSE_MAX_METERS],
  // The map data groups buildings of equal height together, so height is the
  // only thing we can vary color by. One color per meter gives a good mix.
  [
    "match",
    ["round", height],
    ...houseColors.flatMap((color, i) => [i + HOUSE_COLORS_START_METERS, color]),
    towerColors.mid,
  ],
  [
    "interpolate",
    ["linear"],
    height,
    HOUSE_MAX_METERS,
    towerColors.mid,
    60,
    towerColors.tall,
    160,
    towerColors.tallest,
  ],
] as unknown as DataDrivenPropertyValueSpecification<string>;

// Road widths in pixels at zoom 12, 15 and 18.
function width(z12: number, z15: number, z18: number): ExpressionSpecification {
  return ["interpolate", ["exponential", 1.6], ["zoom"], 12, z12, 15, z15, 18, z18];
}

function classIn(...names: string[]): ExpressionSpecification {
  return ["match", ["get", "class"], names, true, false];
}

const notTunnel: ExpressionSpecification = ["!=", ["get", "brunnel"], "tunnel"];

const highway = classIn("motorway", "trunk");
const mainRoad = classIn("primary", "secondary", "tertiary");
const sideRoad = classIn("minor", "service");

// Ground colors. Hidden when the aerial photo is showing.
const ground: LayerSpecification[] = [
  {
    id: "woods",
    type: "fill",
    source: CITY,
    "source-layer": "landcover",
    filter: classIn("wood", "grass"),
    paint: { "fill-color": palette.moss, "fill-opacity": 0.6 },
  },
  {
    id: "parks",
    type: "fill",
    source: CITY,
    "source-layer": "park",
    // This layer also holds historic districts, which are neighborhoods, not greenery.
    filter: ["!", classIn("historic", "protected_site")],
    paint: { "fill-color": palette.moss, "fill-opacity": 0.85 },
  },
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
];

const roads: LayerSpecification[] = [
  {
    id: "paths",
    type: "line",
    source: CITY,
    "source-layer": "transportation",
    minzoom: 15,
    filter: ["all", classIn("path"), notTunnel],
    paint: {
      "line-color": palette.street,
      "line-width": width(0.3, 0.8, 3),
      "line-dasharray": [2, 1.5],
    },
  },
  {
    id: "rail",
    type: "line",
    source: CITY,
    "source-layer": "transportation",
    minzoom: 12,
    filter: ["all", classIn("rail", "transit"), notTunnel],
    paint: { "line-color": palette.rail, "line-width": width(0.5, 1.2, 3) },
  },
  {
    id: "side-roads",
    type: "line",
    source: CITY,
    "source-layer": "transportation",
    minzoom: 12.5,
    filter: ["all", sideRoad, notTunnel],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": palette.street, "line-width": width(0.4, 3, 18) },
  },
  {
    id: "main-road-edges",
    type: "line",
    source: CITY,
    "source-layer": "transportation",
    filter: ["all", ["any", mainRoad, highway], notTunnel],
    layout: { "line-cap": "butt", "line-join": "round" },
    paint: { "line-color": palette.streetEdge, "line-width": width(2.2, 8, 34) },
  },
  {
    id: "main-roads",
    type: "line",
    source: CITY,
    "source-layer": "transportation",
    filter: ["all", ["any", mainRoad, highway], notTunnel],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": palette.street, "line-width": width(1.2, 6, 30) },
  },
  {
    id: "bridges",
    type: "line",
    source: BRIDGES,
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": palette.rose, "line-width": width(2.4, 7, 32) },
  },
];

const buildings: LayerSpecification[] = [
  {
    id: "buildings",
    type: "fill-extrusion",
    source: CITY,
    "source-layer": "building",
    minzoom: 13,
    filter: ["!=", ["get", "hide_3d"], true],
    paint: {
      "fill-extrusion-color": buildingColor,
      "fill-extrusion-height": height,
      "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
      "fill-extrusion-vertical-gradient": true,
    },
  },
];

const halo = { "text-halo-color": palette.street, "text-halo-width": 1.6 };

const labels: LayerSpecification[] = [
  {
    id: "street-names",
    type: "symbol",
    source: CITY,
    "source-layer": "transportation_name",
    minzoom: 15,
    layout: {
      "symbol-placement": "line",
      "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
      "text-font": FONT,
      "text-size": 12,
    },
    paint: { "text-color": palette.ink, ...halo },
  },
  {
    id: "river-names",
    type: "symbol",
    source: CITY,
    "source-layer": "waterway",
    filter: classIn("river"),
    layout: {
      "symbol-placement": "line",
      "symbol-spacing": 500,
      "text-field": ["get", "name"],
      "text-font": FONT,
      "text-size": 16,
      "text-letter-spacing": 0.12,
    },
    paint: { "text-color": palette.street },
  },
  {
    id: "neighborhood-names",
    type: "symbol",
    source: CITY,
    "source-layer": "place",
    maxzoom: 16.5,
    // The whole map is Portland, so its own name would only be in the way.
    filter: ["all", classIn("neighbourhood", "suburb", "town", "city"), ["!=", ["get", "name"], "Portland"]],
    layout: {
      "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
      "text-font": FONT,
      "text-size": ["interpolate", ["linear"], ["zoom"], 11, 13, 15, 17],
      "text-max-width": 7,
      "text-padding": 12,
    },
    paint: { "text-color": palette.ink, ...halo, "text-halo-width": 2 },
  },
];

const aerial: LayerSpecification = {
  id: "aerial-photo",
  type: "raster",
  source: AERIAL,
  layout: { visibility: "none" },
};

// Drawing order, bottom to top. Future layers (people, events) go on the end.
export const cityStyle: StyleSpecification = {
  version: 8,
  // No "glyphs" address on purpose: labels then use the site's own web font.
  sources,
  sky: {
    "sky-color": palette.sky,
    "horizon-color": palette.mist,
    "fog-color": palette.mist,
  },
  light: { anchor: "viewport", color: "#ffffff", intensity: 0.32, position: [1.3, 210, 35] },
  layers: [
    { id: "ground", type: "background", paint: { "background-color": palette.mist } },
    ...ground,
    aerial,
    ...roads,
    ...buildings,
    ...labels,
  ],
};

// Which layers each background shows. Anything not named here is always on.
export function layerVisibility(background: Background): Record<string, boolean> {
  const drawn = background === "drawn";
  const result: Record<string, boolean> = { [aerial.id]: !drawn };
  for (const layer of [...ground, ...roads]) result[layer.id] = drawn;
  return result;
}
