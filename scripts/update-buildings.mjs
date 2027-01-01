// Collects the street addresses of Portland's shops, offices and other big
// buildings from the city's building list, so a tower can go by something other
// than the coffee shop on its ground floor. Homes are left out on purpose. Run
// it by hand to refresh public/buildings.json:
//   node scripts/update-buildings.mjs
//
// Each street is its name and then its buildings: house number, longitude and
// latitude, over and over. Degrees are counted from 123° west and 45° north, in
// steps of 0.00001.
import { readFile, writeFile } from "node:fs/promises";

const SERVICE = "https://www.portlandmaps.com/arcgis/rest/services/Public/Basemap_Color_Buildings/MapServer/0";
const PAGE = 2000;
const SMALLEST = 200; // Square meters.
const SURE = 500;
const HOME = /house|duplex|triplex|plex|garage|accessory|manufactured|^res$/i;
const clear = JSON.parse(await readFile("src/map/clearArea.json", "utf8")).coordinates[0];

function within([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[ax, ay], [bx, by]] = [ring[i], ring[j]];
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
  }
  return inside;
}

/** The size of an outline in square meters, and a spot that's sure to be inside it. */
function measure(ring) {
  let [twice, cx, cy] = [0, 0, 0];
  const [x0, y0] = ring[0];
  for (let i = 1; i < ring.length; i++) {
    const [ax, ay, bx, by] = [ring[i - 1][0] - x0, ring[i - 1][1] - y0, ring[i][0] - x0, ring[i][1] - y0];
    const cross = ax * by - bx * ay;
    twice += cross;
    cx += (ax + bx) * cross;
    cy += (ay + by) * cross;
  }
  let spot = [x0 + cx / (3 * twice), y0 + cy / (3 * twice)];
  if (!within(spot, ring)) {
    // Bent around a courtyard. The middle of the widest stretch at that height is inside.
    const [, y] = spot;
    const walls = ring.slice(1).flatMap(([bx, by], i) => (ring[i][1] > y !== by > y ? [ring[i][0] + ((y - ring[i][1]) / (by - ring[i][1])) * (bx - ring[i][0])] : [])).sort((a, b) => a - b);
    const [from, to] = walls.flatMap((x, i) => (i % 2 ? [[walls[i - 1], x]] : [])).sort(([a, b], [c, d]) => d - c - (b - a))[0] ?? [];
    if (from === undefined) return { size: 0 };
    spot = [(from + to) / 2, y];
  }
  return { size: (Math.abs(twice) / 2) * 78000 * 111150, spot };
}

/** From "401-421 WI/ SW 6TH AVE" to 401 and "SW 6th Ave". */
function readAddress(text) {
  const [, number, side, street] = (text ?? "").trim().match(/^(\d+)(?:-\d+)?(?: [EWNSI]+\/)? (N|NE|NW|S|SE|SW|E|W) (.+)$/i) ?? [];
  if (!number || /[/&]/.test(street)) return undefined;
  const name = street
    .toLowerCase()
    .replace(/,.*/, "")
    .replace(/\bavenue\b/, "ave")
    .replace(/\bwy\b/, "way")
    .replace(/\bpky\b/, "pkwy")
    .replace(/\bbroadway (st|ave)\b/, "broadway")
    .replace(/\bfront ave\b/, "naito pkwy")
    .replace(/(^|[ '-])([a-z])/g, (all) => all.toUpperCase())
    .replace(/\bMc([a-z])/g, (_, letter) => `Mc${letter.toUpperCase()}`);
  const full = `${side.toUpperCase()} ${name}`;
  // The Nite Hawk, which the list files under the other end of its lot.
  if (full === "N Interstate Ave" && number === "6403") return { number: 6423, street: full };
  // The list still has the old name of this one.
  return { number: Number(number), street: full === "SW Stark St" ? "SW Harvey Milk St" : full };
}

async function ask(query) {
  for (let attempt = 1; ; attempt++) {
    try {
      const reply = await (await fetch(`${SERVICE}/query`, { method: "POST", body: new URLSearchParams({ f: "json", outSR: "4326", inSR: "4326", ...query }) })).json();
      if (reply.error) throw new Error(reply.error.message);
      return reply.features;
    } catch (error) {
      if (attempt === 5) throw error;
      await new Promise((wait) => setTimeout(wait, 1000 * attempt));
    }
  }
}

const [longitudes, latitudes] = [0, 1].map((i) => clear.map((spot) => spot[i]));
const [west, east, south, north] = [Math.min(...longitudes), Math.max(...longitudes), Math.min(...latitudes), Math.max(...latitudes)];
const streets = new Map();
// In strips side by side, to be quicker.
const STRIPS = 4;
const strip = async (i) => {
  const across = (east - west) / STRIPS;
  for (let start = 0; ; start += PAGE) {
    const page = await ask({
      where: "RETIRED_DATE IS NULL AND BLDG_ADDR IS NOT NULL AND (BLDG_USE IS NULL OR BLDG_USE NOT LIKE 'Single Family%')",
      geometry: [west + across * i, south, west + across * (i + 1), north].join(),
      geometryType: "esriGeometryEnvelope",
      outFields: "BLDG_ADDR,BLDG_TYPE,BLDG_USE",
      orderByFields: "OBJECTID",
      geometryPrecision: "6",
      resultOffset: `${start}`,
      resultRecordCount: `${PAGE}`,
    });
    for (const { attributes, geometry } of page) {
      const { BLDG_ADDR: text, BLDG_TYPE: type, BLDG_USE: use } = attributes;
      const address = readAddress(text);
      if (!address || !geometry?.rings || HOME.test(type ?? "")) continue;
      const { size, spot } = measure(geometry.rings[0]);
      // With nothing to say what it is, only a big one is sure not to be a home.
      if (size < (use?.trim() ? SMALLEST : SURE) || !within(spot, clear)) continue;
      const known = streets.get(address.street) ?? streets.set(address.street, new Map()).get(address.street);
      const [x, y] = [Math.round((spot[0] + 123) * 1e5), Math.round((spot[1] - 45) * 1e5)];
      known.set(`${x},${y}`, [address.number, x, y]);
    }
    if (page.length < PAGE) return;
  }
};
await Promise.all(Array.from({ length: STRIPS }, (_, i) => strip(i)));

const list = [...streets].sort(([a], [b]) => (a < b ? -1 : 1)).map(([street, buildings]) => [street, ...[...buildings.values()].sort((a, b) => a[0] - b[0]).flat()]);
await writeFile("public/buildings.json", `${JSON.stringify(list)}\n`);
console.log(`${list.reduce((sum, { length }) => sum + (length - 1) / 3, 0)} buildings on ${list.length} streets`);
