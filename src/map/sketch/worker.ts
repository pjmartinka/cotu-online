// Runs in the background so building the shapes never makes the map stutter.
import { type TileAddress, type TileShapes, buildTile } from "./buildTile";

export type TileRequest = { key: string; url: string; address: TileAddress };
export type TileReply = { key: string; shapes?: TileShapes };

self.onmessage = async (event: MessageEvent<TileRequest>) => {
  const { key, url, address } = event.data;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Map tile ${key} answered ${response.status}`);
    const shapes = buildTile(await response.arrayBuffer(), address);
    self.postMessage({ key, shapes } satisfies TileReply, {
      transfer: [shapes.vertices, shapes.indices.buffer, shapes.trees.buffer],
    });
  } catch (error) {
    console.error(error);
    self.postMessage({ key } satisfies TileReply);
  }
};
