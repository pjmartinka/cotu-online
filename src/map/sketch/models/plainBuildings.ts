// Buildings that are the right shape already, and only need different walls.
import { toMeters } from "../../ground";
import { BANDS, FINS, GLASS, type Landmark } from "./landmark";

export const plainBuildings: Landmark = {
  facades: [
    { at: toMeters(-122.67869, 45.51567), reach: 12, look: 2 }, // Portland Building
    { at: toMeters(-122.67936, 45.51432), reach: 12, look: 3 }, // Wells Fargo Center
    { at: [-1559, 95], reach: 14, look: 9, color: "#c2483f", tall: 18, over: 4 }, // Lincoln High, behind its red track

    // South Waterfront.
    { at: [83.6, 2590], reach: 4, look: GLASS, color: "#6fc4b8" }, // The round one
    { at: [74, 2509.5], reach: 4, look: GLASS, color: "#64b8dc" }, // The one like a sail
    { at: [63, 2698], reach: 9, look: BANDS, color: "#edcf9d" },
    { at: [-9, 2444], reach: 9, look: BANDS, color: "#d8e2ea" },
    { at: [145, 2543], reach: 4, look: GLASS, color: "#6d8f9c" },
    { at: [190, 2612], reach: 22, look: BANDS, color: "#c9d3da" },
    { at: [208, 2512], reach: 9, look: BANDS, color: "#e8ddd0" },
    { at: [-15, 2685], reach: 12, look: BANDS, color: "#dcebf2" },
    { at: [-7, 2375], reach: 9, look: FINS, color: "#8fa3ad" },
  ],
};
