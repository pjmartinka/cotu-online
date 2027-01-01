// Runs in the background so sorting out the streets never makes the map stutter.
import { buildGround } from "./buildGround";
import { type Road, buildRoads } from "../street/buildRoads";
import { buildFreeways } from "../street/buildFreeways";
import type { FreewayPiece } from "../street/listedFreeways";
import { type Streets, buildStreets } from "./buildStreets";

export type StreetsRequest = { key: string; url: string; x: number; y: number };
export type StreetsReply = { key: string; streets?: Streets; ground?: Uint8Array; roads?: Road[]; freeways?: FreewayPiece[] };

self.onmessage = async (event: MessageEvent<StreetsRequest>) => {
  const { key, url, x, y } = event.data;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Map tile ${key} answered ${response.status}`);
    const data = await response.arrayBuffer();
    self.postMessage({ key, streets: buildStreets(data, x, y), ground: buildGround(data, x, y), roads: buildRoads(data, x, y), freeways: buildFreeways(data, x, y) } satisfies StreetsReply);
  } catch (error) {
    console.error(error);
    self.postMessage({ key } satisfies StreetsReply);
  }
};
