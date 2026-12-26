// Sorts houses on the City of Portland's building list by the kind of roof they
// probably have, and packs that into small files in public/roofs, one per square
// of the map. The list has no roof shapes, so this goes by age and type. Run it
// by hand:  node scripts/update-roofs.mjs
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";

const SERVICE = "https://www.portlandmaps.com/arcgis/rest/services/Public/Basemap_Color_Buildings/MapServer/0";
const ZOOM = 14;
const STEPS = 4096;
const PAGE = 2000;
// The same squares as the street trees, which cover the whole city.
const SQUARES = JSON.parse(await readFile("src/map/sketch/treeSquares.json", "utf8")).map((square) => square.split("-").map(Number));
// Buildings just over the edge are drawn from both sides, so both need to know.
const EDGE = 128;
const SHIFT = 512;

const HOME = /house|duplex|triplex|residen|garage|accessory|manufactured|^res$/i;

// In the order buildTile.ts expects them.
const STEEP_GABLE = 0;
const STEEP_HIP = 1;
const LOW_GABLE = 2;
const LOW_HIP = 3;

/** The size of an outline given in longitude and latitude. */
function squareMeters(points) {
  const [east, north] = [111320 * Math.cos((45.52 * Math.PI) / 180), 111150];
  const [[x0, y0]] = points;
  const twice = points.slice(1).reduce((sum, [x, y], i) => sum + (points[i][0] - x0) * (y - y0) - (x - x0) * (points[i][1] - y0), 0);
  return (Math.abs(twice) / 2) * east * north;
}

/** The likely roof, or undefined for a flat one. "Chance" is from 0 to 1, and always the same for a building. */
function roofFor({ BLDG_TYPE: type, BLDG_USE: use, YEAR_BUILT: year }, size, chance) {
  const known = (type ?? "").trim();
  // With no type, "residential" is about the lot. Churches turn up here too.
  if ((!known || known === "Unknown") && size > 330) return undefined;
  if (!HOME.test(known && known !== "Unknown" ? known : use ?? "")) return undefined;
  if (/multi/i.test(use ?? "") && !/house|plex/i.test(known)) return undefined;
  if (/garage|accessory/i.test(known)) return chance < 0.7 ? LOW_GABLE : LOW_HIP;
  // Craftsman houses, with some foursquares among them.
  if (!year || year < 1940) return chance < 0.76 ? STEEP_GABLE : STEEP_HIP;
  if (year < 1985) return chance < 0.45 ? LOW_GABLE : LOW_HIP;
  if (year < 2005) return chance < 0.8 ? STEEP_GABLE : LOW_HIP;
  // New ones are tall and thin, or a box.
  return chance < 0.6 ? STEEP_GABLE : undefined;
}

const across = (longitude) => ((longitude + 180) / 360) * 2 ** ZOOM;
const down = (latitude) => ((1 - Math.asinh(Math.tan((latitude * Math.PI) / 180)) / Math.PI) / 2) * 2 ** ZOOM;
const longitudeAt = (x) => (x / 2 ** ZOOM) * 360 - 180;
const latitudeAt = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** ZOOM))) * 180) / Math.PI;

async function ask(query) {
  for (let attempt = 1; ; attempt++) {
    try {
      const reply = await (await fetch(`${SERVICE}/query?${query}`)).json();
      if (reply.error) throw new Error(reply.error.message);
      return reply.features;
    } catch (error) {
      if (attempt === 4) throw error;
      await new Promise((wait) => setTimeout(wait, 1000 * attempt));
    }
  }
}

async function buildingsIn(x, y) {
  const margin = EDGE / STEPS;
  const found = [];
  for (let start = 0; ; start += PAGE) {
    const query = new URLSearchParams({
      where: "RETIRED_DATE IS NULL",
      geometry: [longitudeAt(x - margin), latitudeAt(y + 1 + margin), longitudeAt(x + 1 + margin), latitudeAt(y - margin)].join(),
      geometryType: "esriGeometryEnvelope",
      inSR: "4326",
      outSR: "4326",
      outFields: "BLDG_TYPE,BLDG_USE,YEAR_BUILT",
      orderByFields: "OBJECTID",
      geometryPrecision: "6",
      resultOffset: `${start}`,
      resultRecordCount: `${PAGE}`,
      f: "json",
    });
    const page = await ask(query);
    found.push(...page);
    if (page.length < PAGE) return found;
  }
}

const tally = [0, 0, 0, 0];
const files = new Map();
for (const [x, y] of SQUARES) {
  const packed = new Set();
  for (const { attributes, geometry } of await buildingsIn(x, y)) {
    if (!geometry?.rings) continue;
    const points = geometry.rings[0];
    const middle = (values) => Math.round((Math.min(...values) + Math.max(...values)) / 2);
    const px = middle(points.map(([longitude]) => (across(longitude) - x) * STEPS));
    const py = middle(points.map(([, latitude]) => (down(latitude) - y) * STEPS));
    if (px < -EDGE || py < -EDGE || px > STEPS + EDGE || py > STEPS + EDGE) continue;
    // Tied to the spot on the whole map, so both squares agree at an edge.
    const chance = Math.abs(Math.sin((x * STEPS + px) * 12.9898 + (y * STEPS + py) * 78.233) * 43758.5453) % 1;
    const roof = roofFor(attributes, squareMeters(points), chance);
    if (roof === undefined) continue;
    tally[roof]++;
    // One number per building: 13 bits across, 13 down, 2 for the roof.
    packed.add(((px + SHIFT) * 2 ** 15 + (py + SHIFT) * 4 + roof) >>> 0);
  }
  if (packed.size) files.set(`${x}-${y}`, Uint32Array.from(packed).sort());
}
await rm("public/roofs", { recursive: true, force: true });
await mkdir("public/roofs", { recursive: true });
for (const [square, roofs] of files) await writeFile(`public/roofs/${square}.bin`, roofs);
await writeFile("src/map/sketch/roofSquares.json", `${JSON.stringify([...files.keys()].sort())}\n`);
console.log(`steep gables ${tally[0]}, steep hips ${tally[1]}, low gables ${tally[2]}, low hips ${tally[3]}`);
