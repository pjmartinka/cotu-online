import { AttributionControl, Map as MapLibreMap, setWorkerUrl } from "maplibre-gl";
import { FIELD_OF_VIEW, MAX_ZOOM, MIN_ZOOM, PORTLAND_BOUNDS, START } from "./camera";
import { FIRST_LABEL, cityStyle } from "./layers";
import { SketchLayer } from "./sketch/SketchLayer";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export async function createMap(container: HTMLElement): Promise<MapLibreMap> {
  setWorkerUrl(`${basePath}/maplibre/maplibre-gl-worker.mjs`);
  // Labels are drawn with the page's font, so it has to arrive first. If it
  // can't load, the map still works with a fallback font.
  await document.fonts.load('400 16px "Macondo Swash Caps"').catch(() => undefined);

  const map = new MapLibreMap({
    container,
    style: cityStyle,
    ...START,
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    maxBounds: PORTLAND_BOUNDS,
    // Sharper screens get no extra detail beyond this, to keep phones quick.
    pixelRatio: Math.min(window.devicePixelRatio, 2),
    // Keeps the current spot in the address bar, so a link can point at it.
    hash: true,
    // The tilt and direction stay fixed so the city always looks like one model.
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    attributionControl: false,
  });
  // A link to a spot sets only where to look. The angle is always ours.
  map.jumpTo({ bearing: START.bearing, pitch: START.pitch });
  map.setVerticalFieldOfView(FIELD_OF_VIEW);
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(new AttributionControl({ compact: false }), "bottom-right");
  map.once("style.load", () => map.addLayer(new SketchLayer(basePath), FIRST_LABEL));
  return map;
}
