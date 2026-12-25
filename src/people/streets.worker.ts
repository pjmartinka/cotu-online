// Runs in the background so sorting out the streets never makes the map stutter.
import { type Streets, buildStreets } from "./buildStreets";

export type StreetsRequest = { key: string; url: string; x: number; y: number };
export type StreetsReply = { key: string; streets?: Streets };

self.onmessage = async (event: MessageEvent<StreetsRequest>) => {
  const { key, url, x, y } = event.data;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Map tile ${key} answered ${response.status}`);
    self.postMessage({ key, streets: buildStreets(await response.arrayBuffer(), x, y) } satisfies StreetsReply);
  } catch (error) {
    console.error(error);
    self.postMessage({ key } satisfies StreetsReply);
  }
};
