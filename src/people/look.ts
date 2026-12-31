// Everything a character can look like. Each choice is a position in a list, so
// a whole character is a set of small numbers. Saved characters hold those
// numbers, so only ever add to the END of a list, here or in `draw/`.

export const SKINS = [
  "#fde7d6", "#fbdcc4", "#f6cdb0", "#f3c6a0", "#ecb98f", "#e3a97c", "#d99a6c", "#cb8a5b",
  "#b97849", "#a5683f", "#8f5734", "#7a482b", "#653a23", "#53301f", "#42261a", "#33201a",
  "#9fd0a4", "#a9bdf0", "#d8b4e8", "#c9c9c9",
];
export const HAIR_COLORS = [
  "#1d1a20", "#2c2528", "#3b2820", "#4f3423", "#6b462c", "#7d4a2c", "#94683f", "#b08b52", "#d6b26a",
  "#ead59b", "#f3ead0", "#cf8a52", "#c2602b", "#8a3a22", "#6d6c73", "#9d9ca3", "#c9c8cc", "#f0eeea",
  "#e0628f", "#c8323c", "#ee8434", "#5fa35a", "#3aa59a", "#3f8fb5", "#3d4a9a", "#8765c0",
];
export const COLORS = [
  "#fbfaf5", "#ece2cc", "#c9c8c6", "#8b8a90", "#4b4a53", "#24232a", "#27345c", "#3f5f8a", "#8fb0cf",
  "#3c78c3", "#7cc0e4", "#2f9c8c", "#2f5d46", "#6f7440", "#5aa24a", "#a9c94a", "#f3cf4a", "#cf9a2f",
  "#ee8434", "#b1532f", "#d63a3f", "#7a2337", "#e9668f", "#f2bcc4", "#c3b1e1", "#7d55ab", "#6b4a34", "#c7a97c",
];
export const EYE_COLORS = ["#3a2417", "#5d3a20", "#7b5a2c", "#a87432", "#5f7d3a", "#71876f", "#3f74a8", "#7fb2d6", "#7f8b96", "#7b5bb0"];
/** The first is whatever suits their skin. */
export const LIP_COLORS = ["", "#c98079", "#c9566a", "#c4242f", "#8e2445", "#5e2340", "#e8705c", "#8a5140", "#2b2a35", "#e86fa8"];
export const FRAME_COLORS = ["#24232a", "#6b4226", "#c79a3c", "#a9adb5", "#dcd8cc", "#c8323c", "#3c78c3", "#2f7a55", "#e9668f", "#fbfaf5"];

type Choice = {
  count: number;
  /** For characters saved before this choice existed. */
  start?: number;
  /**
   * Steps past either end of a slider, added later. Saved numbers can't shift,
   * so these come after the ones that were there first: the extra steps up,
   * then the extra steps down.
   */
  more?: number;
  less?: number;
};

const slider = (count: number, less = 0, more = 0): Choice => ({ count, start: (count - 1) / 2, less, more });

/** How many versions of each feature there are. Must match the lists in `draw/`. */
const LIST = {
  face: { count: 14 },
  faceWidth: slider(7),
  jaw: slider(7),
  chin: slider(7),
  skin: { count: SKINS.length },
  cheeks: { count: 5, start: 0 },
  freckles: { count: 4 },
  mark: { count: 8 },
  age: { count: 5 },
  ears: slider(5),
  earring: { count: 7 },
  earringColor: { count: FRAME_COLORS.length, start: 2 },

  eyes: { count: 28 },
  eyeColor: { count: EYE_COLORS.length },
  eyeSize: slider(7),
  eyeGap: slider(7),
  eyeHeight: slider(7),
  eyeTilt: slider(7),
  makeup: { count: 6 },
  brows: { count: 12 },
  browThickness: slider(7),
  browHeight: slider(7),
  /** 0 matches the hair. */
  browColor: { count: HAIR_COLORS.length + 1 },

  nose: { count: 20 },
  noseSize: slider(7),
  noseWidth: slider(7),
  noseHeight: slider(7),
  mouth: { count: 25 },
  mouthWidth: slider(7),
  mouthHeight: slider(7),
  lips: slider(7),
  lipColor: { count: LIP_COLORS.length },

  hair: { count: 46 },
  hairColor: { count: HAIR_COLORS.length },
  streaks: { count: 5 },
  streakColor: { count: HAIR_COLORS.length, start: 15 },
  beard: { count: 18 },
  /** 0 matches the hair. */
  beardColor: { count: HAIR_COLORS.length + 1 },

  glasses: { count: 14 },
  frameColor: { count: FRAME_COLORS.length },
  glassesSize: slider(5),
  hat: { count: 43 },
  hatColor: { count: COLORS.length, start: 20 },

  stature: slider(11, 5, 7),
  legs: slider(7, 3, 8),
  build: slider(11, 7, 7),
  shoulders: slider(7, 4, 5),
  belly: { count: 7, start: 1, more: 5 },
  chest: { count: 5 },

  top: { count: 57 },
  topColor: { count: COLORS.length },
  /** The shirt underneath, or the pattern. */
  topColor2: { count: COLORS.length },
  bottom: { count: 20 },
  pantsColor: { count: COLORS.length, start: 7 },
  shoes: { count: 14 },
  shoeColor: { count: COLORS.length },
  extra: { count: 20 },
  extraColor: { count: COLORS.length, start: 17 },
  balloonColor: { count: COLORS.length, start: 20 },
  /** From an hourglass to a box. */
  square: slider(9),
} satisfies Record<string, Choice>;

export type Feature = keyof typeof LIST;
export type Look = Record<Feature, number>;

const features = Object.keys(LIST) as Feature[];
const choice = (feature: Feature): Choice => LIST[feature];
export const countOf = (feature: Feature) => choice(feature).count;

/** The ends of a slider, in steps. Anything below 0 was added later. */
export const endsOf = (feature: Feature): [number, number] => [-(choice(feature).less ?? 0), choice(feature).count - 1 + (choice(feature).more ?? 0)];
/** Which step a saved number stands for, and back. */
export const stepOf = (feature: Feature, value: number) => {
  const [, last] = endsOf(feature);
  return value > last ? last - value : value;
};
export const valueAt = (feature: Feature, step: number) => (step < 0 ? endsOf(feature)[1] - step : step);

/** Where a slider sits, from -1 to 1, or past that on the ones that go farther. */
export const slide = (look: Look, feature: Feature) => (stepOf(feature, look[feature]) / (countOf(feature) - 1)) * 2 - 1;

const any = <T>(list: T[], random: () => number) => list[Math.floor(random() * list.length)];

const SHORT_HAIR = [1, 11, 12, 13, 15, 16, 22, 39];
const LONG_HAIR = [7, 18, 19, 20, 21, 23, 26, 28, 41, 45];

/** Who a new visitor starts from: a man or a woman with everyday hair, and otherwise plain and middle-sized, so there's little to undo. */
export function starterLook(random = Math.random): Look {
  const isWoman = random() < 0.5;
  const skin = Math.floor(random() * 16);
  return repairLook({
    skin,
    hair: any(isWoman ? LONG_HAIR : SHORT_HAIR, random),
    // Black to dark blond, and only the dark ones on darker skin.
    hairColor: Math.floor(random() * (skin < 7 ? 8 : 4)),
    chest: isWoman ? 2 : 0,
    mouth: 8,
    topColor: 8,
    pantsColor: 6,
  });
}

/** Someone you could plausibly meet on the street here. */
export function randomLook(random = Math.random): Look {
  const look = repairLook({});
  for (const feature of features) {
    const { count, start } = choice(feature);
    const isSlider = start === (count - 1) / 2;
    // Two rolls, so sliders end up near the middle more often than not.
    look[feature] = Math.floor(isSlider ? ((random() + random()) / 2) * count : random() * count);
  }
  const chance = (odds: number, feature: Feature) => {
    if (random() >= odds) look[feature] = 0;
  };
  look.skin = Math.floor(random() * 16);
  // Lighter hair mostly goes with lighter skin.
  look.hairColor = random() < 0.15 ? 14 + Math.floor(random() * 12) : Math.floor(random() * (look.skin < 7 ? 14 : 5));
  // Mostly brown eyes, and rarely spirals.
  look.eyeColor = random() < 0.6 ? 0 : Math.floor(random() * 9);
  if (look.eyes > 21 && random() < 0.7) look.eyes = Math.floor(random() * 22);
  look.browColor = look.beardColor = 0;
  look.lipColor = random() < 0.2 ? 1 + Math.floor(random() * 6) : 0;
  chance(0.3, "beard");
  chance(0.3, "glasses");
  chance(0.45, "hat");
  chance(0.3, "freckles");
  chance(0.25, "mark");
  chance(0.2, "age");
  chance(0.3, "earring");
  chance(0.15, "makeup");
  chance(0.15, "streaks");
  chance(0.4, "extra");
  // Pants and patterns that go with things.
  look.pantsColor = any([1, 3, 4, 5, 6, 7, 7, 8, 12, 13, 26, 27], random);
  if (look.topColor2 === look.topColor) look.topColor2 = (look.topColor + 11) % COLORS.length;
  return look;
}

/** Fills in anything missing or out of range, and brings very old characters up to date. */
export function repairLook(saved: Partial<Look> & { width?: number; height?: number }): Look {
  const from = "face" in saved && !("stature" in saved) ? modernize(saved) : saved;
  const look = {} as Look;
  for (const feature of features) {
    const { count, start = 0, less = 0, more = 0 } = choice(feature);
    const value = Number(from[feature] ?? start);
    look[feature] = Number.isInteger(value) && value >= 0 && value < count + more + less ? value : start;
  }
  return look;
}

// The first characters had far fewer choices, in other positions.
const OLD_SKINS = [1, 3, 5, 7, 9, 11, 13, 16, 17];
const OLD_HAIR_COLORS = [1, 3, 6, 8, 9, 12, 15, 17, 18, 23, 21, 25];
const OLD_COLORS = [20, 18, 16, 14, 11, 10, 9, 25, 1, 4];
const OLD_FACES = [0, 3, 1, 2, 4];
const OLD_TOPS = [0, 1, 9, 12, 14, 13];

function modernize(old: Partial<Look> & { width?: number; height?: number }): Partial<Look> {
  const { topColor = 0, pantsColor = 0, balloonColor = 0, height = 2, width = 2, top = 0 } = old;
  return {
    ...old,
    face: OLD_FACES[old.face ?? 0],
    skin: OLD_SKINS[old.skin ?? 0],
    hairColor: OLD_HAIR_COLORS[old.hairColor ?? 0],
    top: OLD_TOPS[top],
    topColor: OLD_COLORS[topColor],
    pantsColor: OLD_COLORS[pantsColor],
    balloonColor: OLD_COLORS[balloonColor],
    hatColor: OLD_COLORS[balloonColor],
    stature: Math.round(height * 2.5),
    build: Math.round(width * 2.5),
  };
}
