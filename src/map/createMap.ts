import { AttributionControl, Map as MapLibreMap, setWorkerUrl } from "maplibre-gl";
import { FIELD_OF_VIEW, MAX_ZOOM, MIN_ZOOM, PORTLAND_BOUNDS, START } from "./camera";
import { cityStyle, layerVisibility } from "./layers";
import type { Background } from "./types";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export async function createMap(container: HTMLElement): Promise<MapLibreMap> {
  setWorkerUrl(`${basePath}/maplibre/maplibre-gl-worker.mjs`);
  // Labels are drawn with the page's font, so it has to arrive first. If it
  // can't load, the map still works with a fallback font.
  await document.fonts.load('400 16px "M PLUS Rounded 1c"').catch(() => undefined);

  const map = new MapLibreMap({
    container,
    style: cityStyle,
    ...START,
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    maxBounds: PORTLAND_BOUNDS,
    // The tilt and direction stay fixed so the city always looks like one model.
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    attributionControl: false,
  });
  map.setVerticalFieldOfView(FIELD_OF_VIEW);
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(new AttributionControl({ compact: false }), "bottom-right");
  return map;
}

export function showBackground(map: MapLibreMap, background: Background) {
  for (const [id, visible] of Object.entries(layerVisibility(background))) {
    map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
  }
}
