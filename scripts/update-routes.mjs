// Works out where the made-up buses, trains and boats go, from the same map data
// the site draws, and saves it to src/traffic/routes.json. Run it by hand after
// changing a route:  node scripts/update-routes.mjs
import { writeFile } from "node:fs/promises";
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";

const ZOOM = 14;
const EXTENT = 4096;
const AREA = [-122.79, 45.445, -122.55, 45.612]; // west, south, east, north
const ROADS = { primary: 1, secondary: 1, tertiary: 1.1, busway: 1, minor: 2.2, trunk: 1.3 };

// Each goes through these spots, by whatever's shortest in between.
const ROUTES = [
  { kind: "max", name: "Blue", via: [[-122.6925, 45.5181], [-122.6765, 45.5188], [-122.6665, 45.5303], [-122.6535, 45.5302], [-122.5655, 45.5302]] },
  { kind: "max", name: "Red", via: [[-122.6925, 45.5181], [-122.6765, 45.5188], [-122.6665, 45.5303], [-122.5655, 45.5302], [-122.593, 45.5876]] },
  { kind: "max", name: "Yellow", via: [[-122.6826, 45.5118], [-122.6771, 45.5273], [-122.6665, 45.5303], [-122.683, 45.577], [-122.6852, 45.6045]] },
  { kind: "max", name: "Orange", via: [[-122.6771, 45.5273], [-122.6826, 45.5118], [-122.662, 45.5053], [-122.6405, 45.4615]] },
  { kind: "streetcar", name: "NS", via: [[-122.6985, 45.5311], [-122.6817, 45.5225], [-122.6833, 45.5115], [-122.6717, 45.4995]] },
  { kind: "bus", name: "2", via: [[-122.6775, 45.5225], [-122.6793, 45.5146], [-122.662, 45.5053], [-122.6535, 45.5049], [-122.579, 45.5046]] },
  { kind: "bus", name: "4", via: [[-122.679, 45.5152], [-122.6705, 45.5303], [-122.6667, 45.541], [-122.6745, 45.5629], [-122.727, 45.5906]] },
  { kind: "bus", name: "6", via: [[-122.679, 45.5152], [-122.6613, 45.5127], [-122.6614, 45.535], [-122.6615, 45.5865]] },
  { kind: "bus", name: "12", via: [[-122.687, 45.499], [-122.679, 45.5152], [-122.659, 45.523], [-122.6213, 45.5358], [-122.579, 45.5505]] },
  { kind: "bus", name: "14", via: [[-122.679, 45.5152], [-122.6612, 45.5127], [-122.6115, 45.5121], [-122.6087, 45.499]] },
  { kind: "bus", name: "15", via: [[-122.6987, 45.535], [-122.6985, 45.5232], [-122.6775, 45.5185], [-122.6605, 45.517], [-122.6177, 45.5165], [-122.579, 45.5176]] },
  { kind: "bus", name: "20", via: [[-122.6985, 45.5232], [-122.6705, 45.5231], [-122.6367, 45.5229], [-122.579, 45.5226]] },
  { kind: "bus", name: "72", via: [[-122.697, 45.5629], [-122.6615, 45.5627], [-122.579, 45.5625], [-122.579, 45.4595]] },
  { kind: "bus", name: "75", via: [[-122.6975, 45.577], [-122.6385, 45.5715], [-122.6227, 45.5355], [-122.6227, 45.505], [-122.6227, 45.465]] },
  { kind: "boat", name: "Willamette", via: [[-122.6675, 45.462], [-122.6705, 45.505], [-122.6695, 45.523], [-122.7, 45.552], [-122.774, 45.594]] },
];

const world = (lon, lat) => [((lon + 180) / 360) * 2 ** ZOOM, ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** ZOOM];
const degrees = ([x, y]) => [(x / 2 ** ZOOM) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** ZOOM))) * 180) / Math.PI];
const METER = 2 ** ZOOM / (40030173 * Math.cos((45.52 * Math.PI) / 180)); // One meter, in tiles.

/** The piece of a line inside its own tile, so that neighbors meet at the edge. */
function clip([ax, ay], [bx, by]) {
  let [from, to] = [0, 1];
  for (const [p, d] of [[ax, bx - ax], [ay, by - ay]]) {
    if (!d && (p < 0 || p > 1)) return undefined;
    if (!d) continue;
    const [near, far] = [(0 - p) / d, (1 - p) / d].sort((m, n) => m - n);
    from = Math.max(from, near);
    to = Math.min(to, far);
  }
  const at = (t) => [ax + (bx - ax) * t, ay + (by - ay) * t];
  return from < to ? [at(from), at(to)] : undefined;
}

const { tiles: [address] } = await (await fetch("https://tiles.openfreemap.org/planet")).json();
const [left, bottom] = world(AREA[0], AREA[1]).map(Math.floor);
const [right, top] = world(AREA[2], AREA[3]).map(Math.floor);
const pieces = { max: [], streetcar: [], bus: [], boat: [] };
const add = (kind, feature, x, y, cost) => {
  for (const line of feature.loadGeometry()) {
    for (let i = 1; i < line.length; i++) {
      const ends = clip([line[i - 1].x / EXTENT, line[i - 1].y / EXTENT], [line[i].x / EXTENT, line[i].y / EXTENT]);
      if (ends) pieces[kind].push({ a: [ends[0][0] + x, ends[0][1] + y], b: [ends[1][0] + x, ends[1][1] + y], cost });
    }
  }
};
const wanted = [];
for (let x = left; x <= right; x++) for (let y = top; y <= bottom; y++) wanted.push([x, y]);
await Promise.all(
  Array.from({ length: 8 }, async () => {
    for (let at = wanted.pop(); at; at = wanted.pop()) {
      const [x, y] = at;
      const reply = await fetch(address.replace("{z}", ZOOM).replace("{x}", x).replace("{y}", y));
      if (!reply.ok) throw new Error(`Tile ${x}/${y} answered ${reply.status}`);
      const { transportation, waterway } = new VectorTile(new PbfReader(new Uint8Array(await reply.arrayBuffer()))).layers;
      for (let i = 0; transportation && i < transportation.length; i++) {
        const feature = transportation.feature(i);
        const { class: kind, subclass, service } = feature.properties;
        if (feature.type !== 2) continue;
        if (subclass === "light_rail" && !service) add("max", feature, x, y, 1);
        if (subclass === "tram" && !service) add("streetcar", feature, x, y, 1);
        if (ROADS[kind]) add("bus", feature, x, y, ROADS[kind]);
      }
      for (let i = 0; waterway && i < waterway.length; i++) {
        const feature = waterway.feature(i);
        if (feature.properties.name === "Willamette River") add("boat", feature, x, y, 1);
      }
    }
  }),
);

/** A web of corners, joining pieces wherever they touch or cross. */
function weave(list, snap) {
  const size = 40 * METER;
  const cells = new Map();
  list.forEach(({ a, b }, i) => {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / size) + 1;
    const near = new Set();
    for (let k = 0; k <= steps; k++) for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) near.add(`${Math.floor((a[0] + ((b[0] - a[0]) * k) / steps) / size) + dx},${Math.floor((a[1] + ((b[1] - a[1]) * k) / steps) / size) + dy}`);
    for (const key of near) cells.set(key, [...(cells.get(key) ?? []), i]);
  });
  const cuts = list.map(() => new Set([0, 1]));
  for (const group of cells.values()) {
    for (const i of group) {
      const { a, b } = list[i];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const long = dx * dx + dy * dy;
      for (const j of group) {
        if (i === j) continue;
        const { a: c, b: d } = list[j];
        for (const p of [c, d]) {
          const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / long;
          if (t > 0 && t < 1 && Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]) < snap) cuts[i].add(t);
        }
        const [ex, ey] = [d[0] - c[0], d[1] - c[1]];
        const cross = dx * ey - dy * ex;
        if (!cross) continue;
        const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / cross;
        const u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / cross;
        if (t > 0 && t < 1 && u > 0 && u < 1) cuts[i].add(t);
      }
    }
  }
  const corners = [];
  const next = [];
  const spots = new Map();
  const cornerAt = (p) => {
    const [cx, cy] = p.map((v) => Math.round(v / snap));
    for (const dx of [0, -1, 1]) for (const dy of [0, -1, 1]) for (const k of spots.get(`${cx + dx},${cy + dy}`) ?? []) if (Math.hypot(corners[k][0] - p[0], corners[k][1] - p[1]) < snap) return k;
    corners.push(p);
    next.push([]);
    spots.set(`${cx},${cy}`, [...(spots.get(`${cx},${cy}`) ?? []), corners.length - 1]);
    return corners.length - 1;
  };
  list.forEach(({ a, b, cost }, i) => {
    let before;
    for (const t of [...cuts[i]].sort((m, n) => m - n)) {
      const here = cornerAt([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      if (before !== undefined && before !== here) {
        const length = Math.hypot(corners[here][0] - corners[before][0], corners[here][1] - corners[before][1]) * cost;
        next[before].push([here, length]);
        next[here].push([before, length]);
      }
      before = here;
    }
  });
  return { corners, next };
}

const nearest = ({ corners }, p) => corners.reduce((best, c, i) => (Math.hypot(c[0] - p[0], c[1] - p[1]) < Math.hypot(corners[best][0] - p[0], corners[best][1] - p[1]) ? i : best), 0);

function shortest({ corners, next }, from, to) {
  const far = new Float64Array(corners.length).fill(Infinity);
  const came = new Int32Array(corners.length).fill(-1);
  const queue = [[0, from]];
  far[from] = 0;
  while (queue.length) {
    const [distance, here] = queue.shift();
    if (here === to) break;
    if (distance > far[here]) continue;
    for (const [there, length] of next[here]) {
      const total = distance + length;
      if (total >= far[there]) continue;
      far[there] = total;
      came[there] = here;
      let [low, high] = [0, queue.length];
      while (low < high) {
        const middle = (low + high) >> 1;
        if (queue[middle][0] < total) low = middle + 1;
        else high = middle;
      }
      queue.splice(low, 0, [total, there]);
    }
  }
  if (far[to] === Infinity) return undefined;
  const path = [];
  for (let at = to; at >= 0; at = came[at]) path.unshift(corners[at]);
  return path;
}

/** Leaves out corners that hardly change the line. */
function simplify(path, slack) {
  if (path.length < 3) return path;
  const [a, b] = [path[0], path[path.length - 1]];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-12;
  let [worst, most] = [0, -1];
  path.forEach((p, i) => {
    const off = Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / long;
    if (i && i < path.length - 1 && off > most) [worst, most] = [i, off];
  });
  if (most < slack) return [a, b];
  return [...simplify(path.slice(0, worst + 1), slack).slice(0, -1), ...simplify(path.slice(worst), slack)];
}

const webs = Object.fromEntries(Object.entries(pieces).map(([kind, list]) => [kind, weave(list, { boat: 12, bus: 2.5, max: 9, streetcar: 9 }[kind] * METER)]));
const routes = ROUTES.map(({ kind, name, via }) => {
  const web = webs[kind];
  const stops = via.map(([lon, lat]) => nearest(web, world(lon, lat)));
  const path = stops.slice(1).flatMap((stop, i) => {
    const part = shortest(web, stops[i], stop);
    if (!part) throw new Error(`No way through for ${kind} ${name}, part ${i + 1}`);
    return i ? part.slice(1) : part;
  });
  const tidy = simplify(path, 1.5 * METER);
  const miles = path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0) / METER / 1609;
  const off = Math.max(...via.map(([lon, lat], i) => Math.hypot(web.corners[stops[i]][0] - world(lon, lat)[0], web.corners[stops[i]][1] - world(lon, lat)[1]) / METER));
  console.log(kind, name, `${miles.toFixed(1)} miles, ${tidy.length} corners, stops within ${off.toFixed(0)} m`);
  return { kind, name, path: tidy.map((p) => degrees(p).map((v) => Number(v.toFixed(5)))) };
});
await writeFile(new URL("../src/traffic/routes.json", import.meta.url), `[\n${routes.map((route) => JSON.stringify(route)).join(",\n")}\n]\n`);
