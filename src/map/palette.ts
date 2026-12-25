// A tabletop model of Portland under an overcast sky: misty ground, mossy
// parks, a slate river. Rose is kept for the bridges and the active control.
export const palette = {
  mist: "#dbe2de",
  sky: "#c3d3d8",
  river: "#7ba3b4",
  moss: "#9fb98a",
  street: "#f8faf9",
  streetEdge: "#c3cdc8",
  rail: "#a4b0ac",
  rose: "#d8436b",
  ink: "#16443f",
} as const;

// Low buildings take one of these by height (3 m, 4 m, 5 m and so on), so
// neighborhoods look like painted houses. The third is the most common, because
// it also covers buildings whose height nobody has recorded.
export const houseColors = [
  "#d3e4d2",
  "#f3e6b8",
  "#f3f1ea",
  "#d5e3ea",
  "#f2d9cf",
  "#dcd8ea",
  "#f3e6b8",
  "#d3e4d2",
  "#f2d9cf",
];

// Taller buildings fade from chalk to a cooler glass color.
export const towerColors = { mid: "#eef1f0", tall: "#d3dfe3", tallest: "#b9ccd4" };
