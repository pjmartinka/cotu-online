import { AttributionControl, type GeoJSONSource, Map as MapLibreMap, type VectorTileSource, setWorkerUrl } from "maplibre-gl";
import { Crowd } from "../people/Crowd";
import { Hands } from "../people/Hands";
import { PeopleLayer } from "../people/PeopleLayer";
import { StreetLife } from "../street/StreetLife";
import { FreewayLife } from "../street/FreewayLife";
import { StreetLifeLayer } from "../street/StreetLifeLayer";
import { Traffic, lineRoute } from "../traffic/Traffic";
import { SkyLayer } from "../traffic/SkyLayer";
import { TrafficLayer } from "../traffic/TrafficLayer";
import { keepAddress, spotInAddress } from "./address";
import { FIELD_OF_VIEW, MAX_ZOOM, MIN_ZOOM, PORTLAND_BOUNDS, START } from "./camera";
import { type LngLat, fromMeters, toMeters } from "./ground";
import { IdleCamera } from "./IdleCamera";
import { FIRST_LABEL, cityStyle } from "./layers";
import { PlacesOfNote } from "./PlacesOfNote";
import { SketchLayer } from "./sketch/SketchLayer";
import { CITY, PICKING, ROUTE, WEATHER_CREDIT } from "./sources";
import { type Here, WhatsHere } from "./WhatsHere";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const SPOT_ZOOM = 15.5;
// How close the camera gets to whatever was tapped, if it isn't closer already.
const CHASE_ZOOM = { plane: 15.5, bus: 17.2, car: 17.8, person: 18.3 };
const FINGER = window.matchMedia("(pointer: coarse)").matches ? 24 : 12; // Pixels a tap can miss by.

/** The plain map, who knows whom, or the places of note. */
export type MapView = "town" | "people" | "places";

type Raised = { x: number; y: number; up: number };

export type World = {
  map: MapLibreMap;
  crowd: Crowd;
  people: PeopleLayer;
  camera: IdleCamera;
  hands: Hands;
  traffic: Traffic;
  whatsHere: WhatsHere;
  places: PlacesOfNote;
  /** Changes what stands out on the map. */
  look: (view: MapView) => void;
  /** Shows what's at a place that's known by name. */
  lookAt: (name: string, at: LngLat) => void;
  /** Shows a circle on the ground, while someone picks a spot. */
  showCircle: (center?: LngLat, radius?: number) => void;
  /** Flies somewhere and says what it's called. */
  visit: (name: string, at: LngLat, zoom: number) => void;
  remove: () => void;
};

export async function createWorld(container: HTMLElement, onHere: (here?: Here) => void): Promise<World> {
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
    // The tilt and direction stay fixed so the city always looks like one model.
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    attributionControl: false,
  });
  map.setVerticalFieldOfView(FIELD_OF_VIEW);
  const spot = spotInAddress();
  if (spot) map.jumpTo(spot);
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(new AttributionControl({ compact: false, customAttribution: WEATHER_CREDIT }), "bottom-right");

  const crowd = new Crowd(() => map.getSource<VectorTileSource>(CITY)?.tiles?.[0]);
  const traffic = new Traffic();
  const sketch = new SketchLayer(basePath, (bridge) => traffic.bridges.openness(bridge));
  const people = new PeopleLayer(crowd, sketch);
  const camera = new IdleCamera(map, () => crowd.walkers);
  const vehicles = new TrafficLayer(traffic, sketch);
  const streetLife = new StreetLife((middle, reach) => crowd.roadsAround(middle, reach), (bridge) => traffic.bridges.openness(bridge));
  const freewayLife = new FreewayLife((middle, reach) => crowd.roadsAround(middle, reach), (bridge) => traffic.bridges.openness(bridge));
  const streets = new StreetLifeLayer(streetLife, freewayLife, sketch, () => vehicles.onRoads(), () => camera.following);
  const hands = new Hands(map, crowd, people, (x, y) => Boolean(vehicles.vehicleAt(x, y) ?? streets.moverAt(x, y, FINGER)), () => camera.stop());
  const whatsHere = new WhatsHere(map, (x, y) => crowd.groundAt(x, y));
  const places = new PlacesOfNote(map, whatsHere, (lit) => sketch.light(lit));
  // Finding out can take a moment. Only the latest tap counts.
  let asked = 0;
  const show = (finding?: Promise<Here | undefined>) => {
    const mine = ++asked;
    onHere(undefined);
    finding?.then((here) => mine === asked && onHere(here)).catch((error) => console.error(error));
  };
  /** The spot on the ground that something this high up is in front of. */
  const behind = ({ x, y, up }: Raised) => {
    const [bearing, far] = [(map.getBearing() * Math.PI) / 180, up * Math.tan((map.getPitch() * Math.PI) / 180)];
    return { x: x + Math.sin(bearing) * far, y: y - Math.cos(bearing) * far };
  };
  const chase = (who: unknown, find: () => Raised | undefined, zoom: number) => {
    camera.follow({ who, zoom: () => zoom, now: () => { const found = find(); return found && behind(found); } });
  };
  // Tapping something that moves makes the camera follow it, and a bus or train
  // shows its line too. Tapping a building shows what's in it. Tapping anything
  // else puts those away.
  map.on("click", ({ point }) => {
    if (!hands.allowed) return;
    const nearby = vehicles.vehicleAt(point.x, point.y);
    // Not one that's out of sight behind a building.
    const inSight = <One extends Raised>(one?: One) => (one && (one.up > 0 || !whatsHere.hides([one.x, one.y])) ? one : undefined);
    const tapped = inSight(nearby);
    const mover = tapped ? undefined : inSight(streets.moverAt(point.x, point.y, FINGER));
    traffic.picked = tapped?.trip;
    show(tapped || mover ? undefined : whatsHere.under(point));
    const zoom = map.getZoom();
    if (tapped) chase(tapped.id, () => traffic.vehicles.find(({ id }) => id === tapped.id), tapped.model === "plane" ? CHASE_ZOOM.plane : Math.max(zoom, CHASE_ZOOM.bus));
    else if (mover) chase(mover, () => (streets.has(mover) ? mover : undefined), Math.max(zoom, mover.kind === "car" ? CHASE_ZOOM.car : CHASE_ZOOM.person));
    const path = tapped && lineRoute(tapped);
    map.getSource<GeoJSONSource>(ROUTE)?.setData({
      type: "FeatureCollection",
      features: path ? [{ type: "Feature", properties: { color: tapped.color }, geometry: { type: "LineString", coordinates: path } }] : [],
    });
  });
  keepAddress(map, () => !camera.running);
  const addCustomLayers = () => {
    if (!map.getLayer(sketch.id)) map.addLayer(sketch, FIRST_LABEL);
    if (!map.getLayer(streets.id)) map.addLayer(streets);
    if (!map.getLayer(vehicles.id)) map.addLayer(vehicles);
    if (!map.getLayer(people.id)) map.addLayer(people);
    if (!map.getLayer("sky")) map.addLayer(new SkyLayer(sketch));
  };
  map.on("style.load", addCustomLayers);
  map.getCanvas().addEventListener("webglcontextrestored", () => {
    // Give MapLibre a tick to re-initialize its style, then ensure custom layers are back.
    setTimeout(() => {
      if (map.isStyleLoaded()) addCustomLayers();
      map.triggerRepaint();
    }, 50);
  });

  return {
    map,
    crowd,
    people,
    camera,
    hands,
    traffic,
    whatsHere,
    places,
    look(view) {
      people.web.shown = view === "people";
      places.shown = view === "places";
      sketch.fade(view === "places");
    },
    lookAt: (name, at) => show(whatsHere.around(at, name)),
    showCircle(center, radius = 0) {
      map.getSource<GeoJSONSource>(PICKING)?.setData({ type: "FeatureCollection", features: center ? [circle(center, radius)] : [] });
    },
    visit(name, at, zoom) {
      camera.stop();
      show();
      map.flyTo({ center: at, zoom });
      // Neighborhoods have a name on the map already.
      if (zoom >= SPOT_ZOOM) map.once("moveend", () => show(whatsHere.around(at, name)));
    },
    remove() {
      asked++;
      camera.remove();
      hands.remove();
      crowd.stop();
      map.remove();
    },
  };
}

function circle([longitude, latitude]: LngLat, radius: number) {
  const [x, y] = toMeters(longitude, latitude);
  const ring = Array.from({ length: 65 }, (_, i) => {
    const angle = (i / 64) * Math.PI * 2;
    return fromMeters([x + Math.cos(angle) * radius, y + Math.sin(angle) * radius]);
  });
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [ring] } };
}
