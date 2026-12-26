// Collects the names of places in Portland from the map data, for the search
// bar, into public/search.json. Run it by hand to refresh them:
//   node scripts/update-search.mjs
import { VectorTile } from "@mapbox/vector-tile";
import { readFile, writeFile } from "node:fs/promises";
import { PbfReader } from "pbf";

const ZOOM = 14;
const APART = 900; // Meters between two spots on the same street, or two shops with one name.

const SQUARES = JSON.parse(await readFile("src/map/sketch/treeSquares.json", "utf8")).map((square) => square.split("-").map(Number));
const [limits] = JSON.parse(await readFile("src/map/cityLimits.json", "utf8")).coordinates;

const DULL = /^(office|bus|parking|bicycle_parking|motorcycle_parking|bicycle_rental|car|atm|telephone|toilets|recycling|gate|bollard|entrance|information|waste_basket|drinking_water|fuel|bank|dentist|hairdresser|prison|police|dormitory|brownfield|lift_gate|laundry)$/;
const DULL_TOO = /^(artwork|clinic|doctors|nursing_home|shelter|beauty|copyshop|mobile_phone|massage|kindergarten|dormitory|parcel_locker|post_box|dry_cleaning|hearing_aids|wholesale|multi|erotic|weapons|yes)$/;
// Anything not here goes by its name in the map data.
const WORDS = {
  pub: "bar", nightclub: "nightclub", clothes: "clothes", christian: "church", place_of_worship: "place of worship", jewish: "synagogue",
  muslim: "mosque", buddhist: "temple", hindu: "temple", gallery: "gallery", books: "bookshop", halt: "MAX stop", tram_stop: "MAX or streetcar stop",
  convenience: "shop", supermarket: "groceries", university: "college", community_centre: "community center", sports_centre: "sports",
  theatre: "theater", second_hand: "thrift shop", biergarten: "beer garden", garden_centre: "garden shop", ice_cream: "ice cream", doityourself: "hardware shop",
  townhall: "town hall", grave_yard: "cemetery", toys: "toy shop", watches: "watch shop", shoes: "shoe shop", video_games: "video game shop",
  kiosk: "kiosk", mall: "mall", hifi: "hi-fi shop", musical_instrument: "instruments", alcohol: "liquor store", coffee: "coffee shop",
};
const STREET = /^(motorway|trunk|primary|secondary|tertiary|minor)$/;
const SHORT = { Northeast: "NE", Northwest: "NW", Southeast: "SE", Southwest: "SW" };

const longitudeAt = (x) => (x / 2 ** ZOOM) * 360 - 180;
const latitudeAt = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** ZOOM))) * 180) / Math.PI;
const meters = ([ax, ay], [bx, by]) => Math.hypot((ax - bx) * 78000, (ay - by) * 111000);

function inPortland([x, y]) {
  let inside = false;
  for (let i = 1; i < limits.length; i++) {
    const [ax, ay] = limits[i - 1];
    const [bx, by] = limits[i];
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
  }
  return inside;
}

async function download(url) {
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

/** What to call a place, or undefined to leave it out. */
function kindOf(layer, { class: main, subclass }) {
  if (layer === "place") return /^(suburb|neighbourhood|quarter)$/.test(main) ? "neighborhood" : undefined;
  if (layer === "transportation_name") return STREET.test(main) ? "street" : main === "path" && /^(path|cycleway)$/.test(subclass) ? "trail" : undefined;
  if (DULL.test(main) || DULL_TOO.test(subclass)) return undefined;
  return WORDS[subclass] ?? WORDS[main] ?? (main === "shop" && !/shop$/.test(subclass) ? `${subclass ?? ""} shop`.trim() : subclass ?? main).split(";")[0].replaceAll("_", " ");
}

/** From kind to name to spots. */
const found = new Map();
const [template] = (await (await download("https://tiles.openfreemap.org/planet")).json()).tiles;
const work = async () => {
  for (let square = SQUARES.shift(); square; square = SQUARES.shift()) {
    const [x, y] = square;
    const url = template.replace("{z}", ZOOM).replace("{x}", x).replace("{y}", y);
    const tile = new VectorTile(new PbfReader(new Uint8Array(await (await download(url)).arrayBuffer())));
    for (const layer of ["place", "transportation_name", "poi"]) {
      const features = tile.layers[layer];
      for (let i = 0; features && i < features.length; i++) {
        const feature = features.feature(i);
        const { properties, extent } = feature;
        const kind = properties.name && kindOf(layer, properties);
        if (!kind) continue;
        const name = String(properties.name).replace(/^(North|South)(east|west) /, (word) => `${SHORT[word.trim()]} `);
        const line = feature.loadGeometry()[0];
        const { x: px, y: py } = line[Math.floor(line.length / 2)];
        const spot = [+longitudeAt(x + px / extent).toFixed(5), +latitudeAt(y + py / extent).toFixed(5)];
        if (!inPortland(spot)) continue;
        if (!found.has(kind)) found.set(kind, new Map());
        const names = found.get(kind);
        const spots = names.get(name) ?? names.set(name, []).get(name);
        if (!spots.some((other) => meters(other, spot) < APART)) spots.push(spot);
      }
    }
  }
};
await Promise.all(Array.from({ length: 6 }, work));

const list = Object.fromEntries([...found].sort().map(([kind, names]) => [kind, [...names].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, spots]) => [name, ...spots.flat()])]));
await writeFile("public/search.json", `${JSON.stringify(list)}\n`);
console.log(Object.entries(list).map(([kind, names]) => `${kind} ${names.length}`).join(", "));
