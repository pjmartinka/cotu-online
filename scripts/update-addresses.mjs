// Works out where the house numbers are along every street in Portland, from the
// city's street list, for finding addresses in the search bar. Run it by hand to
// refresh public/addresses.json:  node scripts/update-addresses.mjs
//
// Each street is its name and then its stretches. A stretch is a list of number,
// longitude, latitude, number, longitude, latitude, and so on. The first three
// are whole and the rest say how much each has changed. Degrees are counted from
// 123° west and 45° north, in steps of 0.00001.
import { readFile, writeFile } from "node:fs/promises";

const SERVICE = "https://www.portlandmaps.com/arcgis/rest/services/Public/Street_Centerlines/MapServer/0";
const PAGE = 2000;
const CLOSE_ENOUGH = 20; // Meters. Spots that would be off by less than this are left out.
const [limits] = JSON.parse(await readFile("src/map/cityLimits.json", "utf8")).coordinates;

const meters = ([, ax, ay], [, bx, by]) => Math.hypot((ax - bx) * 0.78, (ay - by) * 1.11);

function inPortland([x, y]) {
  let inside = false;
  for (let i = 1; i < limits.length; i++) {
    const [ax, ay] = limits[i - 1];
    const [bx, by] = limits[i];
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
  }
  return inside;
}

async function ask(query) {
  for (let attempt = 1; ; attempt++) {
    try {
      const reply = await (await fetch(`${SERVICE}/query?${new URLSearchParams({ f: "json", outSR: "4326", ...query })}`)).json();
      if (reply.error) throw new Error(reply.error.message);
      return reply.features;
    } catch (error) {
      if (attempt === 4) throw error;
    }
  }
}

/** From "SE" and "MARTIN LUTHER KING JR" to "SE Martin Luther King Jr". Direction letters stay big. */
const nicely = (words) => words.toLowerCase().replace(/(^|[ '-])([a-z])/g, (all) => all.toUpperCase()).replace(/\bMc([a-z])/g, (_, letter) => `Mc${letter.toUpperCase()}`).replace(/'S\b/g, "'s");

/** One block as spots with house numbers, the lowest first. */
function blockOf({ LEFTADD1, RGTADD1, LEFTADD2, RGTADD2 }, line) {
  const real = (...numbers) => numbers.map(Number).filter((number) => number > 0);
  const [from, to] = [real(LEFTADD1, RGTADD1), real(LEFTADD2, RGTADD2)];
  if (!to.length) return undefined;
  const up = Math.max(...to) >= Math.max(0, ...from);
  const [low, high] = up ? [Math.min(...from, ...to), Math.max(...to)] : [Math.min(...to), Math.max(...from)];
  const spots = (up ? line : [...line].reverse()).map(([x, y]) => [0, (x + 123) * 1e5, (y - 45) * 1e5]);
  const far = [0];
  for (let i = 1; i < spots.length; i++) far.push(far[i - 1] + meters(spots[i - 1], spots[i]));
  if (!far.at(-1)) return undefined;
  return spots.map(([, x, y], i) => [low + ((high - low) * far[i]) / far.at(-1), x, y]);
}

/** Leaves out every spot that can be worked out from the ones around it. */
function simpler(spots) {
  const [a, b] = [spots[0], spots.at(-1)];
  let [worst, most] = [0, CLOSE_ENOUGH];
  for (let i = 1; i < spots.length - 1; i++) {
    const t = (spots[i][0] - a[0]) / (b[0] - a[0] || 1);
    const off = meters(spots[i], [0, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    if (off > most) [worst, most] = [i, off];
  }
  return worst ? [...simpler(spots.slice(0, worst + 1)), ...simpler(spots.slice(worst)).slice(1)] : [a, b];
}

const streets = new Map();
for (let last = 0; ; ) {
  const features = await ask({
    where: `(UPPER(LCITY)='PORTLAND' OR UPPER(RCITY)='PORTLAND') AND OBJECTID > ${last}`,
    outFields: "OBJECTID,PREFIX,STREETNAME,FTYPE,LEFTADD1,LEFTADD2,RGTADD1,RGTADD2",
    orderByFields: "OBJECTID",
    resultRecordCount: PAGE,
  });
  if (!features.length) break;
  last = features.at(-1).attributes.OBJECTID;
  for (const { attributes, geometry } of features) {
    const { PREFIX, STREETNAME, FTYPE } = attributes;
    const line = geometry?.paths.flat();
    if (!line || /^(RAMP|ALY)$/.test(FTYPE) || !STREETNAME?.trim() || /UNNAMED|-.*[A-Z]{3}/.test(STREETNAME) || !inPortland(line[line.length >> 1])) continue;
    const block = blockOf(attributes, line);
    if (!block) continue;
    const name = [PREFIX?.trim(), nicely(STREETNAME.trim()), nicely(FTYPE?.trim() ?? "")].filter(Boolean).join(" ");
    streets.set(name, [...(streets.get(name) ?? []), block]);
  }
}

const list = [...streets].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, blocks]) => {
  const stretches = [];
  for (const block of blocks.sort((a, b) => a[0][0] - b[0][0])) {
    const now = stretches.at(-1);
    const end = now?.at(-1);
    // The other half of a divided road.
    if (end && block.at(-1)[0] <= end[0]) continue;
    if (end && block[0][0] >= end[0] && block[0][0] - end[0] < 200 && meters(end, block[0]) < 80) now.push(...block);
    else stretches.push([...block]);
  }
  return [
    name,
    ...stretches.map((stretch) => {
      const whole = simpler(stretch).map((spot) => spot.map(Math.round));
      return whole.flatMap((spot, i) => (i ? spot.map((value, j) => value - whole[i - 1][j]) : spot));
    }),
  ];
});
await writeFile("public/addresses.json", `${JSON.stringify(list)}\n`);
console.log(`${list.length} streets, ${list.reduce((sum, [, ...stretches]) => sum + stretches.length, 0)} stretches`);
