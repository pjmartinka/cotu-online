// Collects the city's stop signs, traffic lights and bikeways into
// public/street-signs.json, for the little traffic that shows up close. Run it
// by hand to refresh them:  node scripts/update-street-signs.mjs
import { writeFile } from "node:fs/promises";

const SERVICE = "https://www.portlandmaps.com/arcgis/rest/services/Public";
const PAGE = 1000;
const APART = 45; // Meters between two points along a bikeway.

const lists = {
  stops: { layer: "PBOT_Assets/MapServer/100", where: "SignCode='R1010'" },
  lights: { layer: "PBOT_Assets/MapServer/199", where: "SignalType in (2510, 2530)" },
  bikeways: { layer: "Transportation/MapServer/74", where: "1=1" },
};

async function ask(layer, query) {
  const url = `${SERVICE}/${layer}/query?${new URLSearchParams({ f: "json", ...query })}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const reply = await (await fetch(url)).json();
      if (reply.error) throw new Error(reply.error.message);
      return reply;
    } catch (error) {
      if (attempt === 5) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    }
  }
}

/** A spot every so often along a line, from half a step in. */
function spread(line) {
  const spots = [];
  let due = APART / 2;
  for (let i = 1; i < line.length; i++) {
    const [[ax, ay], [bx, by]] = [line[i - 1], line[i]];
    const long = Math.hypot((bx - ax) * 78000, (by - ay) * 111000);
    for (; due < long; due += APART) spots.push([ax + ((bx - ax) * due) / long, ay + ((by - ay) * due) / long]);
    due -= long;
  }
  return spots.length ? spots : [line[Math.floor(line.length / 2)]];
}

async function download({ layer, where }) {
  const spots = [];
  for (let start = 0, more = true; more; start += PAGE) {
    const page = await ask(layer, { where, orderByFields: "OBJECTID", resultOffset: `${start}`, resultRecordCount: `${PAGE}`, outSR: "4326", geometryPrecision: "6" });
    for (const { geometry } of page.features) {
      if (geometry?.paths) spots.push(...geometry.paths.flatMap(spread));
      else if (Number.isFinite(geometry?.x)) spots.push([geometry.x, geometry.y]);
    }
    more = page.features.length > 0 && page.exceededTransferLimit === true;
  }
  // In hundred-thousandths of a degree: how far east of the one before, starting at 123 west, and
  // how far north of 45. A steady order keeps unchanged files unchanged.
  const packed = spots.map(([x, y]) => [Math.round((x + 123) * 1e5), Math.round((y - 45) * 1e5)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return packed.flatMap(([x, y], i) => [x - (i ? packed[i - 1][0] : 0), y]);
}

const signs = {};
for (const [name, list] of Object.entries(lists)) signs[name] = await download(list);
await writeFile("public/street-signs.json", `${JSON.stringify(signs)}\n`);
console.log(Object.entries(signs).map(([name, { length }]) => `${name} ${length / 2}`).join(", "));
