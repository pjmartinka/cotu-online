// White paper, pencil lines, and a few loose washes of color. Rose is kept for
// the bridges.

export const palette = {
  paper: "#fcfaf5",
  street: "#e4ded3",
  rail: "#c9b494",
  grass: "#cfe06b",
  woods: "#b3cf58",
  river: "#a5d6e3",
  rose: "#d8436b",
  ink: "#2b2a35",
  riverInk: "#3d7c91",
} as const;

// Colors for the sketch renderer, as red, green and blue from 0 to 1.
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export const ink = {
  paper: rgb(palette.paper),
  rose: rgb(palette.rose),
  roseRoad: rgb("#f3b4bf"),
  roseInk: rgb("#7d1c3b"),
  ink: rgb(palette.ink),
  pencil: rgb("#8a8580"),
  white: rgb("#ffffff"),
  shade: rgb("#d5d3da"),
  glass: rgb("#a3d0d6"),
  ochre: rgb("#f3d587"),
  blush: rgb("#f3bfae"),
  wash: rgb("#fbe3a4"),
  leaf: rgb("#a4cc45"),
  leafDark: rgb("#5f9a3c"),
  cloud: rgb("#ffffff"),
  cloudShade: rgb("#d3e2ec"),
};
