import type { FeatureCollection } from "geojson";

// The drawing is only finished in these zones. Everywhere else stays a faint
// pencil outline on bare paper. Later, real events can add zones of their own.

export type Zone = {
  longitude: number;
  latitude: number;
  /** How far the finished part of the drawing reaches, in meters. */
  radius: number;
};

export const zones: Zone[] = [
  { longitude: -122.6793, latitude: 45.5172, radius: 780 }, // Downtown and the Park Blocks
  { longitude: -122.6735, latitude: 45.5232, radius: 520 }, // Big Pink, the stag, the waterfront
  { longitude: -122.6838, latitude: 45.5222, radius: 380 }, // Twelve West
  { longitude: -122.6765, latitude: 45.529, radius: 330 }, // Union Station
  { longitude: -122.6494, latitude: 45.5091, radius: 720 }, // Ladd's Addition
  { longitude: -122.7039, latitude: 45.5333, radius: 460 }, // Wallace Park
  { longitude: -122.5865, latitude: 45.5495, radius: 380 }, // Sandy Jug
  { longitude: -122.6259, latitude: 45.521, radius: 620 }, // Laurelhurst Park
  { longitude: -122.5945, latitude: 45.5122, radius: 950 }, // Mount Tabor
  { longitude: -122.7075, latitude: 45.5185, radius: 760 }, // Washington Park
  { longitude: -122.7605, latitude: 45.5875, radius: 780 }, // Cathedral Park
];

export type Place = {
  name: string;
  longitude: number;
  latitude: number;
  /** The zoom level where the name first shows up. Lower means from further away. */
  from: number;
};

export const places: Place[] = [
  { name: "Ladd’s Circle", longitude: -122.64942, latitude: 45.50854, from: 11 },
  { name: "Wallace Park", longitude: -122.70387, latitude: 45.53326, from: 11 },
  { name: "Mount Tabor", longitude: -122.5945, latitude: 45.5122, from: 11 },
  { name: "Cathedral Park", longitude: -122.7605, latitude: 45.5875, from: 11 },
  { name: "Sandy Jug", longitude: -122.58651, latitude: 45.54948, from: 11 },
  { name: "Laurelhurst Park", longitude: -122.6259, latitude: 45.521, from: 12 },
  { name: "Washington Park", longitude: -122.7075, latitude: 45.5185, from: 12 },
  { name: "Park Blocks", longitude: -122.6832, latitude: 45.5152, from: 13 },
  { name: "Big Pink", longitude: -122.67595, latitude: 45.52274, from: 13.5 },
  { name: "ZGF", longitude: -122.68384, latitude: 45.52223, from: 14 },
  { name: "Portland Building", longitude: -122.67869, latitude: 45.51567, from: 14.5 },
  { name: "Union Station", longitude: -122.67663, latitude: 45.5289, from: 14.5 },
];

export const placePoints: FeatureCollection = {
  type: "FeatureCollection",
  features: places.map(({ name, longitude, latitude, from }) => ({
    type: "Feature",
    properties: { name, from },
    geometry: { type: "Point", coordinates: [longitude, latitude] },
  })),
};
