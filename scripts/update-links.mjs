// Finds the websites of everything with a name on the map, for the card that
// opens when a place is tapped. They come from Overture Maps, an open list of
// the world's shops and sights, and for parks from the OpenStreetMap data in it.
// Run it by hand to refresh public/links.json:
//   node scripts/update-links.mjs
//
// Each name has its website, or for a name with several places, each website,
// longitude and latitude, over and over. What we wrote ourselves is in
// src/map/blurbs.ts, and Wikipedia pages are in src/map/wikipedia.json.
import { writeFile } from "node:fs/promises";
import { asyncBufferFromUrl, parquetMetadataAsync, parquetReadObjects } from "hyparquet";
import { compressors } from "hyparquet-compressors";
import { OUR_NAMES, places as ours } from "../src/map/places.ts";
import { download, eachNamed, meters } from "./cityTiles.mjs";

const STORE = "https://overturemaps-us-west-2.s3.amazonaws.com/";
const AROUND = { west: -122.86, east: -122.44, south: 45.42, north: 45.68 };
const SAME_NAME = 200; // Meters.
const CLOSE_NAME = 60;
const APART = 100; // Meters between two places with one name.
const NEARBY = 400;
const SUREST = 0.5; // Below this, Overture itself doubts the place exists.
const DULL = /^(bus|railway|parking|post|bicycle_rental|bicycle_parking|fuel|atm|telephone|toilets|recycling|gate|bollard|entrance|motorcycle_parking|waste_basket|drinking_water)$/;
// Nobody comes here to look up a dentist, and these lists are full of old links.
const ERRANDS = /^(office|bank|dentist|hairdresser|laundry|doctors|car|pharmacy|clinic|mobile_phone|beauty|car_repair|insurance)$/;
// Somebody else's page about a place, a link that's really an ad, or the city's old addresses.
const NOT_THEIRS =
  /(^|\.)((yelp|mapquest|google|goo|doordash|ubereats|grubhub|postmates|yellowpages|foursquare|tripadvisor|groupon|bit|loopnet|opentable|indeed|linkedin|apple|bing|yahoo|wikipedia|youtube|placestars|ethnicfoodie|qmenu|squareup|discovertheforest|menufy|hiringthing|zmenu|allmenus|parkopedia|urbanspoon|citysearch|eventseeker|barflymag|foodcartsportland|giftrocket|gofund|taleo|eater|cafesplanet|placeweb|food-places|dinehere|uoregon|domainname|portland-apartment-living|superpages|dexknows|usdirectory|zomato|secondstreetapp|hub|factbook|marinersguide|virtualearth|gmail|westernunion|pgsdemo|impark|architizer|share|forms|studentdoc|askart|regionaldirectory|businessfinder|mealkeyway|chowbus|applova|smartonlineorder|talech|order|dindin|toasttab|clover|spotify|wa|tr|open)\.[a-z.]+|portlandonline\.com|portlandoregon\.gov)$/;
const EXTRAS = /\/(donate|calendar|contact|contact-us|nye\d+|the-tavern|index\.\w+)$/;
// Checked by hand. An empty one means the list has some other place by that name.
const CORRECTED = {
  "Hollywood Theatre": "https://hollywoodtheatre.org",
  "Maritime Museum": "https://oregonmaritimemuseum.org",
  "The ReBuilding Center": "https://www.rebuildingcenter.org",
  "Vera Katz Eastbank Esplanade": "https://www.portland.gov/parks/eastbank-esplanade",
  "Washington Park": "https://www.portland.gov/parks/washington-park",
  "Rose Garden": "https://www.portland.gov/parks/washington-park-international-rose-test-garden",
  "The Armory": "https://www.pcs.org",
  "Bagdad": "https://www.mcmenamins.com/bagdad-theater-pub",
  "Ladd’s Circle": "https://www.portland.gov/parks/ladd-circle-park-and-rose-gardens",
  "Montgomery Park": "",
  "Pizza Jerk": "",
  "Chapman School": "",
  "First Congregational Church": "",
  "Kell's Irish Pub": "",
  "Park Blocks": "https://www.portland.gov/parks/south-park-blocks",
};
const FILLER = new Set("the and of at in on a co company inc llc portland pdx or oregon restaurant bar pub cafe coffee shop store salon grill kitchen".split(" "));

const plainly = (text) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f'’.]/g, "").replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const telling = (plain) => plain.split(" ").filter((word) => !FILLER.has(word));

/** Without the tracking and other extras. Undefined if it isn't a proper website. */
function tidy(website) {
  try {
    const url = new URL(website.trim());
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (!/^https?:$/.test(url.protocol) || !host.includes(".") || url.username || NOT_THEIRS.test(host)) return undefined;
    for (const key of [...url.searchParams.keys()]) if (/^(utm_|y_|fbclid|gclid|cid|source|sc_|ref|cm_|mc_|lsd|extcmp)/i.test(key)) url.searchParams.delete(key);
    url.hash = "";
    // The state's food inspectors, listed for every corner store.
    if (host === "oregon.gov" && /^\/oda/i.test(url.pathname)) return undefined;
    // The city's front page says nothing about a park.
    if (host === "portland.gov" && url.pathname === "/") return undefined;
    url.pathname = url.pathname.replace(/\/$/, "").replace(EXTRAS, "");
    return url.href.replace(/\/$/, "");
  } catch {
    return undefined;
  }
}

const list = async (query) => [...(await (await download(STORE + query)).text()).matchAll(/<(?:Key|Prefix)>([^<]+)<\/(?:Key|Prefix)>/g)].map(([, key]) => key);
const release = (await list("?prefix=release/&delimiter=/")).filter((key) => /\d/.test(key)).sort().at(-1);

/** Everything of one type around Portland. Only fetches the parts of the world list that reach here. */
async function overture(type, columns) {
  const files = (await list(`?prefix=${release}${type}/`)).filter((key) => key.endsWith(".parquet"));
  const found = files.map(async (key) => {
    const file = await asyncBufferFromUrl({ url: STORE + key });
    const metadata = await parquetMetadataAsync(file);
    const rows = [];
    let row = 0;
    for (const group of metadata.row_groups) {
      const [rowStart, rowEnd] = [row, (row += Number(group.num_rows))];
      const span = (side) => group.columns.find(({ meta_data }) => meta_data.path_in_schema.join(".") === `bbox.${side}`).meta_data.statistics;
      if (span("xmin").min_value > AROUND.east || span("xmax").max_value < AROUND.west || span("ymin").min_value > AROUND.north || span("ymax").max_value < AROUND.south) continue;
      rows.push(...(await parquetReadObjects({ file, metadata, compressors, rowStart, rowEnd, columns: ["names", "bbox", ...columns] })));
    }
    return rows;
  });
  const inside = ({ names, bbox: { xmin, xmax, ymin, ymax } }) => names?.primary && xmin < AROUND.east && xmax > AROUND.west && ymin < AROUND.north && ymax > AROUND.south;
  return (await Promise.all(found)).flat().filter(inside);
}

const squares = new Map();
const squareAt = ([x, y]) => [Math.floor(x * 300), Math.floor(y * 400)];
let listed = 0;
function add({ names, bbox: { xmin, xmax, ymin, ymax } }, website, confidence) {
  if (!website) return;
  const plain = plainly(names.primary);
  const at = [(xmin + xmax) / 2, (ymin + ymax) / 2];
  const key = squareAt(at).join();
  if (!squares.has(key)) squares.set(key, []);
  squares.get(key).push({ plain, telling: telling(plain), website, confidence, at });
  listed++;
}
const [shops, grounds] = await Promise.all([
  overture("theme=places/type=place", ["websites", "confidence", "operating_status"]),
  overture("theme=base/type=land_use", ["source_tags"]),
]);
for (const shop of shops) {
  if (shop.confidence >= SUREST && shop.operating_status !== "permanently_closed") add(shop, shop.websites?.map(tidy).find(Boolean), shop.confidence);
}
for (const ground of grounds) {
  const tags = ground.source_tags instanceof Map ? Object.fromEntries(ground.source_tags) : Array.isArray(ground.source_tags) ? Object.fromEntries(ground.source_tags.map(({ key, value }) => [key, value])) : ground.source_tags;
  // Mapped by hand, so it wins.
  if (tags?.website) add(ground, tidy(tags.website), 2);
}
console.log(`${release} has ${listed} websites around here`);

function websiteOf(name, at) {
  const plain = plainly(name);
  const words = telling(plain);
  if (!plain) return undefined;
  const [x, y] = squareAt(at);
  const near = [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => squares.get(`${x + i},${y + j}`) ?? []));
  const matches = near.flatMap((place) => {
    const away = meters(place.at, at);
    if (place.plain === plain) return away < SAME_NAME ? [{ place, score: away / 1000 - place.confidence }] : [];
    if (away > CLOSE_NAME || !words.length || !place.telling.length) return [];
    // "Tin Shed" is the Tin Shed Garden Cafe.
    const [short, long] = [words, place.telling].sort((a, b) => a.length - b.length);
    return short.every((word) => long.includes(word)) && (short.length > 1 || (short[0].length > 3 && long[0] === short[0])) ? [{ place, score: 3 + (long.length - short.length) / 2 + away / 1000 - place.confidence }] : [];
  });
  return matches.sort((a, b) => a.score - b.score)[0]?.place.website;
}

const bare = (website) => website.replace(/^https?:\/\/(www\.)?/, "");

/** From the name on the card to its spots. */
const found = new Map();
function look(name, spot, called = [name]) {
  if (!found.has(name)) found.set(name, []);
  const spots = found.get(name);
  if (spots.some((other) => meters(other.at, spot) < APART && other.website)) return;
  spots.push({ at: spot, website: called.map((other) => websiteOf(other, spot)).find(Boolean) });
}
for (const { name, longitude, latitude } of ours) look(name, [longitude, latitude], [name, ...Object.keys(OUR_NAMES).filter((other) => OUR_NAMES[other] === name)]);
await eachNamed(["poi"], (_, { name, class: main }, spot) => {
  if (!DULL.test(main) && !ERRANDS.test(main)) look(OUR_NAMES[name] ?? String(name), spot, [String(name)]);
});

const linked = [...found].filter(([, spots]) => spots.some(({ website }) => website)).sort(([a], [b]) => (a < b ? -1 : 1));
const written = linked.map(([name, spots]) => {
  const known = spots.filter(({ website }) => website);
  const same = known.every(({ website }) => bare(website) === bare(known[0].website));
  if (same && (known.length === spots.length || spots.every(({ at }) => meters(at, spots[0].at) < NEARBY))) return [name, known[0].website];
  return [name, spots.flatMap(({ at, website }) => (website ? [website, ...at] : []))];
});
const all = { ...Object.fromEntries(written), ...CORRECTED };
for (const name in all) if (!all[name].length) delete all[name];
await writeFile("public/links.json", `${JSON.stringify(all)}\n`);
console.log(`${Object.keys(all).length} of ${found.size} names have one`);
