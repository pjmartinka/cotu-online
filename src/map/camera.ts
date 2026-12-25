import type { LngLatBoundsLike, LngLatLike } from "maplibre-gl";

export const START = {
  center: [-122.6712, 45.5202] as LngLatLike,
  zoom: 14.6,
  pitch: 55,
  bearing: -28,
};

// How strongly things shrink with distance, in degrees. MapLibre's default is
// about 37. A small number flattens the perspective, so the city reads as a
// model seen from above (close to a true axonometric drawing).
export const FIELD_OF_VIEW = 10;

export const MIN_ZOOM = 11;
export const MAX_ZOOM = 19;

// The map can't be dragged beyond the Portland area: [west, south], [east, north].
export const PORTLAND_BOUNDS: LngLatBoundsLike = [
  [-122.95, 45.38],
  [-122.38, 45.68],
];
