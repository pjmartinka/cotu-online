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
  /** Pops up in a speech bubble when someone gets close. */
  says?: string;
} & Partial<Tie>;

/** How the visitor is connected to someone. Missing in the made-up town. */
export type Tie = {
  /** 1 for a friend, 2 for a friend's friend, 3 for anyone further off. */
  near: 1 | 2 | 3;
  /** Where the visitor knows a friend from. */
  how: string;
  /** This friend says they know the visitor, who hasn't said so yet. */
  asks: boolean;
  /** The friend in between, where the two know each other from, and how many others there are. */
  via: [id: string, how: string, others: number];
  /** For anyone further off: the friend who's the way there, and how many steps it is. */
  far: [id: string, steps: number];
  /** Where they live isn't passed on, so `home` is their favorite place. */
  homeHidden: boolean;
  /** Drawn a bit smaller, because the visitor hasn't met them. */
  small: boolean;
};

/** Two people who know each other, by id, and where from. */
export type Pair = [one: string, other: string, how: string];

const PARK_BLOCKS: LngLat = [-122.6832, 45.5152];
const WATERFRONT: LngLat = [-122.6715, 45.5205];
const LADDS: LngLat = [-122.6494, 45.5085];
const BIKE_BRIDGE: LngLat = [-122.65863, 45.5265];
const WALLACE: LngLat = [-122.7039, 45.5333];

export const crew: Person[] = [
  { id: "heather", name: "Heather", home: [-122.6455, 45.559], favorite: BIKE_BRIDGE, look: repairLook({ skin: 8, face: 1, hair: 8, hairColor: 1, eyes: 1, mouth: 19, nose: 6, top: 49, topColor: 20, topColor2: 0, bottom: 3, pantsColor: 6, shoes: 3, shoeColor: 0, balloonColor: 18, stature: 3, build: 7, belly: 3 }) },
  { id: "lydia", name: "Lydia", home: [-122.683, 45.511], favorite: PARK_BLOCKS, look: repairLook({ stature: 5, skin: 1, face: 9, hair: 6, hairColor: 9, eyes: 5, brows: 6, mouth: 10, nose: 13, freckles: 2, top: 24, topColor: 0, topColor2: 0, shoes: 1, shoeColor: 26, bottom: 15, pantsColor: 22, extra: 13, extraColor: 24, balloonColor: 20, build: 3, chest: 2 }) },
  { id: "crosbie", name: "Crosbie", home: [-122.7075, 45.525], favorite: WALLACE, look: repairLook({ skin: 4, face: 2, hair: 17, hairColor: 2, eyes: 9, brows: 1, mouth: 8, nose: 12, beard: 7, top: 7, topColor: 12, topColor2: 0, pantsColor: 26, shoes: 1, shoeColor: 27, balloonColor: 14, stature: 8, build: 6, shoulders: 5, hat: 20, hatColor: 20, extra: 0 }) },
  { id: "mannie", name: "Mannie", home: [-122.6755, 45.553], favorite: WATERFRONT, look: repairLook({ skin: 3, face: 8, hair: 36, hairColor: 14, eyes: 1, mouth: 6, nose: 12, glasses: 3, age: 2, beard: 14, top: 25, topColor: 10, topColor2: 22, bottom: 4, pantsColor: 27, shoes: 13, shoeColor: 26, balloonColor: 10, stature: 4, build: 8, belly: 6, hat: 2, hatColor: 2 }) },
  { id: "tamera", name: "Tamera", home: [-122.6255, 45.5125], favorite: LADDS, look: repairLook({ stature: 5, skin: 11, face: 0, hair: 32, hairColor: 0, eyes: 15, mouth: 14, nose: 9, lipColor: 3, hat: 6, hatColor: 22, top: 38, topColor: 20, topColor2: 0, bottom: 6, pantsColor: 2, shoes: 6, shoeColor: 5, earring: 2, balloonColor: 16, chest: 3 }) },
  { id: "emery", name: "Emery", home: [-122.6835, 45.529], favorite: BIKE_BRIDGE, look: repairLook({ skin: 2, face: 3, hair: 17, hairColor: 12, eyes: 11, mouth: 18, nose: 5, freckles: 3, top: 52, topColor: 0, topColor2: 20, pantsColor: 7, bottom: 1, shoes: 0, shoeColor: 5, extra: 1, extraColor: 11, balloonColor: 20, stature: 8, build: 2, hat: 21, hatColor: 9 }) },
  { id: "renee", name: "Renee", home: [-122.652, 45.47], favorite: LADDS, look: repairLook({ skin: 3, face: 10, hair: 5, hairColor: 0, eyes: 12, mouth: 8, nose: 15, glasses: 5, frameColor: 2, top: 53, topColor: 5, topColor2: 18, bottom: 2, pantsColor: 4, shoes: 7, shoeColor: 1, extra: 0, extraColor: 5, balloonColor: 0, stature: 1, build: 4, hat: 32, hatColor: 5 }) },
  { id: "leon", name: "Leon", home: [-122.6865, 45.583], favorite: [-122.7605, 45.5885], look: repairLook({ skin: 13, face: 11, hair: 31, hairColor: 1, eyes: 19, mouth: 15, nose: 6, beard: 9, glasses: 13, top: 55, topColor: 11, topColor2: 0, bottom: 10, pantsColor: 4, shoes: 9, shoeColor: 20, balloonColor: 16, stature: 9, build: 4, shoulders: 4, hat: 37, hatColor: 11 }) },
  { id: "anna", name: "Anna", home: [-122.6205, 45.535], favorite: [-122.6259, 45.521], look: repairLook({ skin: 2, face: 4, hair: 19, hairColor: 12, eyes: 21, mouth: 11, nose: 2, hat: 9, hatColor: 27, top: 12, topColor: 8, topColor2: 0, pantsColor: 8, bottom: 9, shoes: 1, shoeColor: 17, balloonColor: 18, stature: 6, chest: 2, build: 6 }) },
  { id: "tiuak", name: "Tiua’k", home: [-122.5865, 45.519], favorite: [-122.5945, 45.5122], look: repairLook({ skin: 6, face: 2, hair: 15, hairColor: 0, eyes: 4, brows: 7, mouth: 9, nose: 8, beard: 17, glasses: 2, hat: 11, hatColor: 15, top: 19, topColor: 16, topColor2: 0, bottom: 9, pantsColor: 6, shoes: 0, shoeColor: 4, extra: 19, extraColor: 12, balloonColor: 11, stature: 5, build: 6, belly: 3 }) },
  { id: "louise", name: "Louise", home: [-122.6225, 45.494], favorite: [-122.5865, 45.5495], look: repairLook({ skin: 9, face: 5, hair: 7, hairColor: 1, eyes: 18, mouth: 1, nose: 14, top: 51, topColor: 12, topColor2: 0, pantsColor: 6, bottom: 7, shoes: 0, shoeColor: 20, earring: 1, balloonColor: 25, stature: 5, build: 5, chest: 2, hat: 23, hatColor: 3 }) },
  { id: "hillalum", name: "Hillalum", home: [-122.7605, 45.5885], favorite: WATERFRONT, look: repairLook({ skin: 2, face: 3, hair: 20, hairColor: 16, eyes: 17, brows: 1, mouth: 0, nose: 8, beard: 16, age: 4, hat: 3, hatColor: 25, top: 17, topColor: 24, topColor2: 25, pantsColor: 4, shoes: 1, shoeColor: 26, balloonColor: 9, stature: 8, build: 4, extra: 12, extraColor: 6 }) },
];

/** Who knows whom in the made-up town. */
export const crewPairs: Pair[] = [
  ["heather", "emery", "roommates"], ["heather", "tamera", "soccer"], ["heather", "anna", "buddies"], ["emery", "renee", "work"], ["emery", "leon", "grad school"],
  ["renee", "tamera", "dinner"], ["renee", "lydia", "work"], ["tamera", "anna", "soccer"], ["tamera", "tiuak", "neighbors"], ["anna", "louise", "family"],
  ["louise", "mannie", "jug band"], ["louise", "tiuak", "apps"], ["mannie", "crosbie", "dinner"], ["crosbie", "lydia", "happenstance"], ["crosbie", "hillalum", "school"],
  ["hillalum", "leon", "neighbors"], ["leon", "tiuak", "soccer"], ["lydia", "hillalum", "chess club"], ["mannie", "renee", "buddies"],
];

const LIVELY = 12;

/** Friends, plus made-up neighbors while there are only a few. */
export const withNeighbors = (friends: Person[]) => [...friends, ...crew.slice(0, Math.max(0, LIVELY - friends.length))];
