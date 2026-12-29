// Reads the map data itself, square by square, for the scripts next to this one.
import { VectorTile } from "@mapbox/vector-tile";
import { readFile } from "node:fs/promises";
import { PbfReader } from "pbf";

const ZOOM = 14;

const readRing = async (file) => JSON.parse(await readFile(file, "utf8")).coordinates[0];
const city = await readRing("scripts/cityLimits.json");
export const clear = await readRing("src/map/clearArea.json");

const longitudeAt = (x) => (x / 2 ** ZOOM) * 360 - 180;
const latitudeAt = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** ZOOM))) * 180) / Math.PI;
export const meters = ([ax, ay], [bx, by]) => Math.hypot((ax - bx) * 78000, (ay - by) * 111000);

function isWithin([x, y], limits) {
  let inside = false;
  for (let i = 1; i < limits.length; i++) {
    const [ax, ay] = limits[i - 1];
    const [bx, by] = limits[i];
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
  }
  return inside;
}

export async function download(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url} answered ${response.status}`);
      return response;
    } catch (error) {
      if (attempt === 4) throw error;
    }
  }
}

async function squares() {
  const list = JSON.parse(await readFile("src/map/sketch/treeSquares.json", "utf8")).map((square) => square.split("-").map(Number));
  // The city's trees don't reach across the Columbia.
  const columns = clear.map(([longitude]) => Math.floor(((longitude + 180) / 360) * 2 ** ZOOM));
  const rows = clear.map(([, latitude]) => Math.floor(((1 - Math.asinh(Math.tan((latitude * Math.PI) / 180)) / Math.PI) / 2) * 2 ** ZOOM));
  for (let x = Math.min(...columns); x <= Math.max(...columns); x++) {
    for (let y = Math.min(...rows); y <= Math.max(...rows); y++) if (!list.some(([sx, sy]) => sx === x && sy === y)) list.push([x, y]);
  }
  return list;
}

/** Calls back with every feature that has a name in these layers, in Portland and in the bit of Vancouver that's on the map. */
export async function eachNamed(layers, use) {
  const waiting = await squares();
  const [template] = (await (await download("https://tiles.openfreemap.org/planet")).json()).tiles;
  const work = async () => {
    for (let square = waiting.shift(); square; square = waiting.shift()) {
      const [x, y] = square;
      const url = template.replace("{z}", ZOOM).replace("{x}", x).replace("{y}", y);
      const tile = new VectorTile(new PbfReader(new Uint8Array(await (await download(url)).arrayBuffer())));
      for (const layer of layers) {
        const features = tile.layers[layer];
        for (let i = 0; features && i < features.length; i++) {
          const feature = features.feature(i);
          const { properties, extent } = feature;
          if (!properties.name) continue;
          const line = feature.loadGeometry()[0];
          const { x: px, y: py } = line[Math.floor(line.length / 2)];
          const spot = [+longitudeAt(x + px / extent).toFixed(5), +latitudeAt(y + py / extent).toFixed(5)];
          if (isWithin(spot, city) || isWithin(spot, clear)) use(layer, properties, spot);
        }
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, work));
}
