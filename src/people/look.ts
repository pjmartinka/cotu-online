// Everything a character can look like. Each choice is a position in a list, so
// a whole character is a handful of small numbers.

export const SKINS = ["#ffe0c7", "#f8c9a0", "#e9ac7c", "#cf8d5c", "#ab6c42", "#824c2f", "#5c3422", "#9fd0a4", "#a9bdf0"];
export const HAIR_COLORS = ["#2a2430", "#54331f", "#8d5a2b", "#d9a441", "#f2dc9b", "#c4502b", "#9c9aa5", "#f4f1ea", "#e0628f", "#3f8fb5", "#5fa35a", "#8765c0"];
export const CLOTHES_COLORS = ["#e9566f", "#f08a3c", "#f3c53d", "#7fb841", "#2f9c8c", "#4c9fd6", "#4b5bb5", "#9561b8", "#f5f0e4", "#3a3844"];

/** How many versions of each feature there are. Must match `drawPerson.ts`. */
export const CHOICES = {
  face: 5,
  skin: SKINS.length,
  hair: 12,
  hairColor: HAIR_COLORS.length,
  brows: 5,
  eyes: 8,
  nose: 5,
  mouth: 8,
  beard: 5,
  glasses: 5,
  hat: 7,
  top: 6,
  topColor: CLOTHES_COLORS.length,
  pantsColor: CLOTHES_COLORS.length,
  balloonColor: CLOTHES_COLORS.length,
  height: 5,
  width: 5,
} as const;

export type Feature = keyof typeof CHOICES;
export type Look = Record<Feature, number>;

const features = Object.keys(CHOICES) as Feature[];

export function randomLook(random = Math.random): Look {
  const look = {} as Look;
  for (const feature of features) look[feature] = Math.floor(random() * CHOICES[feature]);
  // Most people have an everyday skin color, no beard and a bare face.
  look.skin = Math.floor(random() * 7);
  if (random() < 0.7) look.beard = 0;
  if (random() < 0.6) look.glasses = 0;
  if (random() < 0.55) look.hat = 0;
  return look;
}

/** Fills in anything missing or out of range, for characters saved long ago. */
export function repairLook(saved: Partial<Look>): Look {
  const look = {} as Look;
  for (const feature of features) {
    const value = Number(saved[feature]);
    look[feature] = Number.isInteger(value) && value >= 0 && value < CHOICES[feature] ? value : 0;
  }
  return look;
}
