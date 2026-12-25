// Made-up characters. They're the whole town for visitors without an invite, and
// keep it lively for friends until enough have joined. Names and homes are invented. This file is public: never put a real person in it.
import type { LngLat } from "../map/ground";
import { type Look, repairLook } from "./look";

export type Person = {
  id: string;
  name: string;
  look: Look;
  /** Roughly where they live. Never an exact address. */
  home: LngLat;
  favorite: LngLat;
};

const PARK_BLOCKS: LngLat = [-122.6832, 45.5152];
const WATERFRONT: LngLat = [-122.6715, 45.5205];
const LADDS: LngLat = [-122.6494, 45.5085];
const WALLACE: LngLat = [-122.7039, 45.5333];

export const crew: Person[] = [
  { id: "biscuit", name: "Biscuit", home: [-122.6455, 45.559], favorite: WATERFRONT, look: repairLook({ skin: 3, hair: 8, hairColor: 1, eyes: 2, mouth: 1, top: 3, topColor: 2, pantsColor: 5, balloonColor: 1, height: 1, width: 3 }) },
  { id: "marzipan", name: "Marzipan", home: [-122.683, 45.511], favorite: PARK_BLOCKS, look: repairLook({ skin: 0, hair: 6, hairColor: 8, eyes: 5, brows: 0, mouth: 0, top: 5, topColor: 7, pantsColor: 9, balloonColor: 0, height: 2, width: 1 }) },
  { id: "moss", name: "Moss", home: [-122.7075, 45.525], favorite: WALLACE, look: repairLook({ skin: 2, hair: 11, hairColor: 0, eyes: 4, brows: 1, beard: 2, top: 2, topColor: 3, pantsColor: 6, balloonColor: 3, height: 4, width: 2 }) },
  { id: "tater", name: "Tater", home: [-122.6755, 45.553], favorite: WATERFRONT, look: repairLook({ face: 2, skin: 1, hair: 2, hairColor: 2, eyes: 0, glasses: 2, mouth: 5, top: 1, topColor: 5, pantsColor: 6, balloonColor: 5, height: 1, width: 4 }) },
  { id: "juniper", name: "Juniper", home: [-122.6255, 45.5125], favorite: LADDS, look: repairLook({ skin: 4, hair: 9, hairColor: 0, eyes: 2, mouth: 1, hat: 6, top: 5, topColor: 1, pantsColor: 9, balloonColor: 2, height: 2, width: 2 }) },
  { id: "waffles", name: "Waffles", home: [-122.6835, 45.529], favorite: PARK_BLOCKS, look: repairLook({ face: 1, skin: 1, hair: 3, hairColor: 5, eyes: 1, mouth: 6, top: 4, topColor: 0, pantsColor: 6, balloonColor: 0, height: 3, width: 1 }) },
  { id: "dot", name: "Dot", home: [-122.652, 45.47], favorite: LADDS, look: repairLook({ skin: 0, hair: 5, hairColor: 0, eyes: 0, glasses: 1, mouth: 4, top: 1, topColor: 0, pantsColor: 9, balloonColor: 9, height: 0, width: 2 }) },
  { id: "pogo", name: "Pogo", home: [-122.6865, 45.583], favorite: [-122.7605, 45.5885], look: repairLook({ skin: 5, hair: 10, hairColor: 3, eyes: 3, glasses: 4, mouth: 1, top: 2, topColor: 7, pantsColor: 2, balloonColor: 2, height: 4, width: 0 }) },
  { id: "clementine", name: "Clementine", home: [-122.6205, 45.535], favorite: [-122.6259, 45.521], look: repairLook({ face: 3, skin: 1, hair: 4, hairColor: 5, eyes: 5, mouth: 7, hat: 5, top: 3, topColor: 4, pantsColor: 4, balloonColor: 1, height: 3, width: 2 }) },
  { id: "sprocket", name: "Sprocket", home: [-122.581, 45.519], favorite: [-122.5945, 45.5122], look: repairLook({ skin: 2, hair: 1, hairColor: 6, brows: 1, eyes: 6, glasses: 1, beard: 1, mouth: 2, hat: 2, top: 3, topColor: 6, pantsColor: 6, balloonColor: 4, height: 2, width: 3 }) },
  { id: "nutmeg", name: "Nutmeg", home: [-122.612, 45.479], favorite: [-122.5865, 45.5495], look: repairLook({ skin: 6, hair: 7, hairColor: 0, eyes: 1, mouth: 0, top: 4, topColor: 2, pantsColor: 7, balloonColor: 7, height: 2, width: 2 }) },
  { id: "old-fig", name: "Old Fig", home: [-122.7605, 45.5885], favorite: WATERFRONT, look: repairLook({ face: 4, skin: 1, hair: 4, hairColor: 7, eyes: 4, brows: 1, beard: 2, mouth: 0, hat: 3, top: 5, topColor: 6, pantsColor: 6, balloonColor: 6, height: 4, width: 2 }) },
];

const LIVELY = 12;

/** Friends, plus made-up neighbors while there are only a few. */
export const withNeighbors = (friends: Person[]) => [...friends, ...crew.slice(0, Math.max(0, LIVELY - friends.length))];
