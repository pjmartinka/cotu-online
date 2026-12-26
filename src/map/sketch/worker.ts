// Runs in the background so building the shapes never makes the map stutter.
import { type TileAddress, type TileShapes, buildTile } from "./buildTile";

export type TileRequest = { key: string; url: string; treesUrl?: string; roofsUrl?: string; address: TileAddress };
export type TileReply = { key: string; shapes?: TileShapes };

// Packed lists made from the city's records. The map is fine without them.
async function packedList(url: string): Promise<Uint32Array | undefined> {
  try {
    const response = await fetch(url);
    return response.ok ? new Uint32Array(await response.arrayBuffer()) : undefined;
  } catch {
    return undefined;
  }
}

self.onmessage = async (event: MessageEvent<TileRequest>) => {
  const { key, url, treesUrl, roofsUrl, address } = event.data;
  try {
    const [response, trees, roofs] = await Promise.all([
      fetch(url),
      treesUrl ? packedList(treesUrl) : undefined,
      roofsUrl ? packedList(roofsUrl) : undefined,
    ]);
    if (!response.ok) throw new Error(`Map tile ${key} answered ${response.status}`);
    const shapes = buildTile(await response.arrayBuffer(), address, trees, roofs);
    self.postMessage({ key, shapes } satisfies TileReply, {
      transfer: [shapes.vertices, shapes.indices.buffer, shapes.trees.buffer],
    });
  } catch (error) {
    console.error(error);
    self.postMessage({ key } satisfies TileReply);
  }
};
