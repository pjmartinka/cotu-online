import type { Map as MapLibreMap } from "maplibre-gl";

// Keeps the current spot in the address bar (#zoom/latitude/longitude), so a
// link can point at it.

export function spotInAddress() {
  const parts = window.location.hash.slice(1).split("/").map(Number);
  if (parts.length < 3 || !parts.slice(0, 3).every(Number.isFinite)) return undefined;
  const [zoom, latitude, longitude] = parts;
  if (Math.abs(latitude) > 85 || Math.abs(longitude) > 180) return undefined;
  return { zoom, center: [longitude, latitude] as [number, number] };
}

/** Moves made by the idle camera don't count: only where the visitor went. */
export function keepAddress(map: MapLibreMap, wanted: () => boolean) {
  map.on("moveend", () => {
    if (!wanted()) return;
    const { lng, lat } = map.getCenter();
    window.history.replaceState(window.history.state, "", `#${map.getZoom().toFixed(2)}/${lat.toFixed(4)}/${lng.toFixed(4)}`);
  });
  window.addEventListener("hashchange", () => {
    const spot = spotInAddress();
    if (spot) map.jumpTo(spot);
  });
}
