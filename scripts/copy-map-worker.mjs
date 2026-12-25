// MapLibre does its heavy work in a background "worker" file that the browser
// loads separately. This copies that file, and the one it imports, out of the
// package so they always match the installed version.
import { cpSync, mkdirSync } from "node:fs";

const from = "node_modules/maplibre-gl/dist";
const to = "public/maplibre";

mkdirSync(to, { recursive: true });
for (const file of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) {
  cpSync(`${from}/${file}`, `${to}/${file}`);
}
