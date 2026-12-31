// Everything the character maker offers, in order.
import { COLORS, EYE_COLORS, FRAME_COLORS, type Feature, HAIR_COLORS, LIP_COLORS, SKINS } from "../people/look";
import type { Crop } from "./PersonPicture";

/** Pick a picture, pick a color, or slide between two ends. */
export type Option = { feature: Feature; label: string; /** Only worth showing when this other choice isn't "none". */ needs?: Feature } & (
  | { kind: "pictures"; crop?: Crop; /** Shown before the rest. */ first?: number[] }
  | { kind: "colors"; colors: string[]; /** What the first one means, when it isn't a color. */ first?: string }
  | { kind: "slider"; ends: [string, string] }
);

const pictures = (feature: Feature, label: string, crop: Crop = "head"): Option => ({ kind: "pictures", feature, label, crop });
const colors = (feature: Feature, label: string, list: string[], needs?: Feature, first?: string): Option => ({ kind: "colors", feature, label, colors: list, needs, first });
const slider = (feature: Feature, label: string, from: string, to: string, needs?: Feature): Option => ({ kind: "slider", feature, label, ends: [from, to], needs });

export type Tab = { name: string; /** What the big picture shows meanwhile. */ view: Crop; options: Option[] };

export const TABS: Tab[] = [
  {
    name: "Body",
    view: "all",
    options: [
      slider("stature", "Height", "Shorter", "Taller"),
      slider("build", "Build", "Slighter", "Bigger"),
      slider("square", "Shape", "Curvier", "Boxier"),
      slider("shoulders", "Shoulders", "Narrower", "Broader"),
      slider("chest", "Chest", "Flatter", "Fuller"),
      slider("belly", "Belly", "Flatter", "Rounder"),
      slider("legs", "Legs", "Shorter", "Longer"),
    ],
  },
  {
    name: "Head",
    view: "face",
    options: [
      pictures("face", "Shape"),
      slider("faceWidth", "Width", "Narrower", "Wider"),
      slider("jaw", "Jaw", "Softer", "Stronger"),
      slider("chin", "Chin", "Shorter", "Longer"),
    ],
  },
  {
    name: "Skin",
    view: "face",
    options: [colors("skin", "Skin", SKINS), pictures("cheeks", "Cheeks", "face"), pictures("freckles", "Freckles", "face"), pictures("mark", "Moles, scars and marks", "face"), pictures("age", "Lines", "face")],
  },
  {
    name: "Hair",
    view: "head",
    options: [colors("hairColor", "Color", HAIR_COLORS), pictures("hair", "Style"), pictures("streaks", "Streaks"), colors("streakColor", "Streak color", HAIR_COLORS, "streaks")],
  },
  {
    name: "Eyes",
    view: "face",
    options: [
      pictures("eyes", "Shape", "eyes"),
      colors("eyeColor", "Color", EYE_COLORS),
      slider("eyeSize", "Size", "Smaller", "Bigger"),
      slider("eyeGap", "Spacing", "Closer", "Wider"),
      slider("eyeHeight", "Position", "Lower", "Higher"),
      slider("eyeTilt", "Tilt", "Down", "Up"),
      pictures("makeup", "Makeup", "eyes"),
    ],
  },
  {
    name: "Brows",
    view: "face",
    options: [
      pictures("brows", "Shape", "eyes"),
      slider("browThickness", "Thickness", "Thinner", "Thicker"),
      slider("browHeight", "Position", "Lower", "Higher"),
      colors("browColor", "Color", ["", ...HAIR_COLORS], undefined, "Same as hair"),
    ],
  },
  {
    name: "Nose",
    view: "face",
    options: [
      pictures("nose", "Shape", "nose"),
      slider("noseSize", "Size", "Smaller", "Bigger"),
      slider("noseWidth", "Width", "Narrower", "Wider"),
      slider("noseHeight", "Position", "Lower", "Higher"),
    ],
  },
  {
    name: "Mouth",
    view: "face",
    options: [
      pictures("mouth", "Shape", "mouth"),
      slider("mouthWidth", "Width", "Narrower", "Wider"),
      slider("lips", "Lips", "Thinner", "Fuller"),
      slider("mouthHeight", "Position", "Lower", "Higher"),
      colors("lipColor", "Lip color", LIP_COLORS, undefined, "Natural"),
    ],
  },
  {
    name: "Beard",
    view: "face",
    options: [pictures("beard", "Style"), colors("beardColor", "Color", ["", ...HAIR_COLORS], "beard", "Same as hair")],
  },
  {
    name: "Glasses",
    view: "face",
    options: [pictures("glasses", "Style", "face"), colors("frameColor", "Frames", FRAME_COLORS, "glasses"), slider("glassesSize", "Size", "Smaller", "Bigger", "glasses")],
  },
  {
    name: "Ears",
    view: "face",
    options: [slider("ears", "Size", "Smaller", "Bigger"), pictures("earring", "Earrings"), colors("earringColor", "Earring color", FRAME_COLORS, "earring")],
  },
  { name: "Hat", view: "head", options: [{ kind: "pictures", feature: "hat", label: "Hat", first: [0, 20, 2] }, colors("hatColor", "Color", COLORS, "hat")] },
  { name: "Top", view: "chest", options: [colors("topColor", "Color", COLORS), colors("topColor2", "Pattern, or the shirt underneath", COLORS), { kind: "pictures", feature: "top", label: "Style", crop: "chest", first: [0, 49, 50, 51, 52, 53, 54, 55, 56] }] },
  {
    name: "Bottoms",
    view: "all",
    options: [colors("pantsColor", "Color", COLORS), pictures("bottom", "Style", "legs"), colors("shoeColor", "Shoe color", COLORS), pictures("shoes", "Shoes", "feet")],
  },
  { name: "Extras", view: "all", options: [pictures("extra", "Carry or wear", "all"), colors("extraColor", "Color", COLORS, "extra"), colors("balloonColor", "Balloon", COLORS)] },
];
