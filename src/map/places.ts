import type { FeatureCollection } from "geojson";

// The drawing is only finished around these places. Everywhere else stays a
// faint pencil outline on bare paper. These are stand-ins for now: once there
// are real events, the events will decide where the city comes to life.

export type Place = {
  name: string;
  longitude: number;
  latitude: number;
  /** How far the finished part of the drawing reaches, in meters. */
  radius: number;
};

export const places: Place[] = [
  { name: "The Square", longitude: -122.6795, latitude: 45.5189, radius: 780 },
  { name: "Waterfront", longitude: -122.6702, latitude: 45.5205, radius: 600 },
  { name: "Lower Burnside", longitude: -122.6555, latitude: 45.5232, radius: 700 },
  { name: "Division", longitude: -122.6265, latitude: 45.5049, radius: 780 },
  { name: "Hawthorne", longitude: -122.6235, latitude: 45.5121, radius: 650 },
  { name: "Laurelhurst Park", longitude: -122.6259, latitude: 45.521, radius: 650 },
  { name: "Mount Tabor", longitude: -122.5945, latitude: 45.5122, radius: 980 },
  { name: "Mississippi", longitude: -122.6756, latitude: 45.5517, radius: 700 },
  { name: "Alberta", longitude: -122.6455, latitude: 45.559, radius: 800 },
  { name: "Twenty-Third", longitude: -122.6985, latitude: 45.5285, radius: 650 },
  { name: "Washington Park", longitude: -122.7075, latitude: 45.5185, radius: 800 },
  { name: "Cathedral Park", longitude: -122.7605, latitude: 45.5875, radius: 800 },
];

export const placePoints: FeatureCollection = {
  type: "FeatureCollection",
  features: places.map(({ name, longitude, latitude }) => ({
    type: "Feature",
    properties: { name },
    geometry: { type: "Point", coordinates: [longitude, latitude] },
  })),
};
