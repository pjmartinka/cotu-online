// Downloads the City of Portland's street and park tree inventories and packs
// them into small files in public/trees, one per square of the map. Run it by
// hand to refresh the trees:  node scripts/update-trees.mjs
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";

const SERVICE = "https://www.portlandmaps.com/arcgis/rest/services/Public/Parks_Misc/MapServer";
const STREETS = { layer: 0, fields: ["FUNCTIONAL_TYPE", "SPECIES", "DIAMETER", "MATURE_SIZE"] };
const PARKS = { layer: 8, fields: ["Functional_type", "Common_name", "DBH", "TreeHeight"] };
const PAGE = 2000;
const ZOOM = 14;
const STEPS = 4096;

async function ask(layer, query) {
  const url = `${SERVICE}/${layer}/query?${new URLSearchParams({ where: "1=1", f: "json", ...query })}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const reply = await (await fetch(url)).json();
      if (reply.error) throw new Error(reply.error.message);
      return reply;
    } catch (error) {
      if (attempt === 4) throw error;
    }
  }
}

async function download({ layer, fields }) {
  const { count } = await ask(layer, { returnCountOnly: "true" });
  const starts = Array.from({ length: Math.ceil(count / PAGE) }, (_, i) => i * PAGE);
  const trees = [];
  const work = async () => {
    for (let start = starts.shift(); start !== undefined; start = starts.shift()) {
      const page = await ask(layer, {
        outFields: fields.join(),
        orderByFields: "OBJECTID",
        resultOffset: `${start}`,
        resultRecordCount: `${PAGE}`,
        outSR: "4326",
        geometryPrecision: "6",
      });
      for (const { geometry, attributes } of page.features) {
        if (Number.isFinite(geometry?.x)) trees.push([geometry.x, geometry.y, ...fields.map((name) => attributes[name])]);
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, work));
  return trees;
}

// Trunk thickness in inches to a likely height in meters.
const guessHeight = (inches, conifer) => (conifer ? 4 * inches ** 0.6 : 3.2 * inches ** 0.53);
const limit = (value, low, high) => Math.min(high, Math.max(low, value));

// The color each species turns, roughly, on a good day in October. The first
// line that matches wins, so particular trees come before their families.
const colors = JSON.parse(await readFile("src/map/sketch/foliage.json", "utf8")).map(({ name }) => name);
const conifers = [
  [/larch|dawn redwood|bald ?cypress/i, "larch"],
  [/blue|noble|white fir|arizona cypress|sequoia|deodar|atlas|juniper/i, "blue spruce"],
  [/cedar|cypress|arborvitae|redwood|yew/i, "cedar"],
  [/./, "fir"],
];
const leafy = [
  [/plum|purple|crimson|smoke/i, "plum"],
  [/southern magnolia|holly|laurel|evergreen|holm|live oak|cork|madrone|myrtle.*oregon|oregon myrtle|strawberry tree|palm/i, "deep green"],
  [/olive|eucalyptus|willow(?! oak)|silver linden|silverleaf|russian/i, "sage"],
  [/japanese maple|red maple|red-silver|vine maple|amur maple|tupelo|scarlet|sumac|burning/i, "red"],
  [/dogwood|crabapple|crape|redbud|katsura|serviceberry/i, "rose"],
  [/red oak|pin oak|paperbark maple|hawthorn|sourwood|beech|mountain ash|persimmon/i, "rust"],
  [/ironwood|cherry|sweetgum|zelkova|sugar maple|glow maple|pistache|trident|stewartia/i, "amber"],
  [/ginkgo|birch|bigleaf|tulip|honey ?locust|aspen|cottonwood|poplar|yellowwood|hickory|goldenrain/i, "gold"],
  [/ash|pear|hornbeam|apple|walnut|mulberry|silver maple/i, "pear"],
  [/oak|chestnut|buckeye|sycamore|plane|hackberry/i, "olive"],
  [/maple|linden|basswood|elm|locust|snowbell|box elder/i, "lime"],
  [/./, "green"],
];

const squares = new Map();
function add([longitude, latitude, type, species, inches, extra]) {
  const conifer = String(type).startsWith("Conif");
  const trunk = inches > 0 ? Math.min(inches, 90) : { Small: 5, Medium: 9, Large: 14 }[extra] ?? 8;
  const height = extra > 10 && extra < 260 ? extra * 0.3048 : guessHeight(trunk, conifer);
  const across = ((longitude + 180) / 360) * 2 ** ZOOM;
  const down = ((1 - Math.asinh(Math.tan((latitude * Math.PI) / 180)) / Math.PI) / 2) * 2 ** ZOOM;
  const key = `${Math.floor(across)}-${Math.floor(down)}`;
  const color = colors.indexOf((conifer ? conifers : leafy).find(([words]) => words.test(species || "unknown"))[1]);
  // Each tree is one number: 12 bits across, 12 down, 4 for height, 4 for color.
  const step = Math.round((limit(height, 3, 63) - 3) / 4);
  const packed = (Math.floor((across % 1) * STEPS) * 2 ** 20 + Math.floor((down % 1) * STEPS) * 2 ** 8 + step * 16 + color) >>> 0;
  if (!squares.has(key)) squares.set(key, []);
  squares.get(key).push(packed);
}

for (const inventory of [STREETS, PARKS]) (await download(inventory)).forEach(add);
await rm("public/trees", { recursive: true, force: true });
await mkdir("public/trees", { recursive: true });
let total = 0;
const tally = colors.map(() => 0);
for (const [key, trees] of squares) {
  total += trees.length;
  for (const tree of trees) tally[tree & 15]++;
  // A steady order keeps unchanged files unchanged.
  await writeFile(`public/trees/${key}.bin`, Uint32Array.from(trees).sort());
}
await writeFile("src/map/sketch/treeSquares.json", `${JSON.stringify([...squares.keys()].sort())}\n`);
console.log(colors.map((name, i) => `${name} ${tally[i]}`).join(", "));
console.log(`${total} trees in ${squares.size} files`);
