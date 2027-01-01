import type { FeatureCollection } from "geojson";

export type Place = {
  name: string;
  longitude: number;
  latitude: number;
  /** The zoom level where the name first shows up. Lower means from further away. */
  from: number;
  /** The zoom level where the name goes away. Spots keep theirs unless this says otherwise. */
  until?: number;
  /** For something tall without an outline in the map data: a tap this many meters away still counts. */
  reach?: number;
  /** Somewhere to lie around outside, for the mark that vouching for it leaves. The spots all are. */
  green?: boolean;
};

/** Neighborhood names give way to particular spots at this zoom level. */
export const AREAS_UNTIL = 14.2;

// Loose, the way people say them, not official borders.
export const areas: Place[] = [
  { name: "Downtown", longitude: -122.6795, latitude: 45.517, from: 11 },
  { name: "Northwest", longitude: -122.699, latitude: 45.5315, from: 11 },
  { name: "St. Johns", longitude: -122.752, latitude: 45.59, from: 11 },
  { name: "Mississippi", longitude: -122.6756, latitude: 45.5537, from: 11 },
  { name: "Alberta", longitude: -122.6455, latitude: 45.56, from: 11 },
  { name: "Hawthorne", longitude: -122.629, latitude: 45.512, from: 11 },
  { name: "Mount Tabor", longitude: -122.5945, latitude: 45.5122, from: 11 },
  { name: "Sellwood", longitude: -122.652, latitude: 45.468, from: 11 },
  { name: "Forest Park", longitude: -122.754, latitude: 45.57, from: 11 },
  { name: "PDX", longitude: -122.597, latitude: 45.588, from: 11 },
  { name: "Vancouver", longitude: -122.67, latitude: 45.6285, from: 11 },
  { name: "Laurelhurst", longitude: -122.6235, latitude: 45.5265, from: 12 },
  { name: "Division", longitude: -122.628, latitude: 45.5045, from: 12.4 },
  { name: "The Pearl", longitude: -122.682, latitude: 45.529, from: 12.6 },
  { name: "Ladd’s", longitude: -122.6494, latitude: 45.5085, from: 12.4 },
  { name: "SOWA", longitude: -122.6704, latitude: 45.4957, from: 12.4, until: 17.5 },
  { name: "Kenton", longitude: -122.6865, latitude: 45.583, from: 11.6 },
  { name: "Hollywood", longitude: -122.6205, latitude: 45.5355, from: 12 },
  { name: "Montavilla", longitude: -122.5855, latitude: 45.52, from: 12 },
];

export const spots: Place[] = [
  { name: "Ladd’s Circle", longitude: -122.64942, latitude: 45.50854, from: AREAS_UNTIL, until: 15.6 }, // Then the rose is big enough to say it.
  { name: "Wallace Park", longitude: -122.70387, latitude: 45.53326, from: AREAS_UNTIL },
  { name: "Cathedral Park", longitude: -122.7605, latitude: 45.5875, from: 13 },
  { name: "Laurelhurst Park", longitude: -122.6259, latitude: 45.521, from: AREAS_UNTIL },
  { name: "Washington Park", longitude: -122.7075, latitude: 45.5185, from: 13 },
  { name: "Mount Tabor", longitude: -122.5945, latitude: 45.5122, from: AREAS_UNTIL },
  { name: "Park Blocks", longitude: -122.6832, latitude: 45.5152, from: AREAS_UNTIL },
  { name: "Lone Fir Cemetery", longitude: -122.6424, latitude: 45.5181, from: 14.8 },
  { name: "Duckworth Dock", longitude: -122.6662, latitude: 45.5246, from: 15 },
  { name: "PDX", longitude: -122.5935, latitude: 45.5876, from: AREAS_UNTIL },
  { name: "Rose Garden", longitude: -122.7051, latitude: 45.5181, from: 14.8 },
];

// These have a look of their own, so their names stay off the map. Tapping one says what it is.
const buildings: Omit<Place, "from">[] = [
  { name: "Sandy Jug", longitude: -122.58651, latitude: 45.54925 },
  { name: "Big Pink", longitude: -122.67595, latitude: 45.52274 },
  { name: "ZGF", longitude: -122.68415, latitude: 45.52220 },
  { name: "11W", longitude: -122.68311, latitude: 45.52143 },
  { name: "State Office Building", longitude: -122.6575, latitude: 45.52835 },
  { name: "Bonneville Power", longitude: -122.65565, latitude: 45.52897 },
  { name: "Pantone Wall", longitude: -122.62640, latitude: 45.53430 },
  { name: "Portland Building", longitude: -122.67869, latitude: 45.51567 },
  { name: "Union Station", longitude: -122.67663, latitude: 45.5289 },
  { name: "Providence Park", longitude: -122.6921, latitude: 45.52085 },
  { name: "Chapman School", longitude: -122.7054, latitude: 45.5327 },
  { name: "Holy Trinity", longitude: -122.63205, latitude: 45.52625 },
  { name: "Courthouse", longitude: -122.67495, latitude: 45.51355 },
  { name: "OHSU", longitude: -122.6853, latitude: 45.4985 },
  { name: "Moda Center", longitude: -122.66665, latitude: 45.53045 },
  { name: "The Coliseum", longitude: -122.6697, latitude: 45.5312 },
  { name: "OMSI", longitude: -122.66545, latitude: 45.50745 },
  { name: "Pittock Mansion", longitude: -122.71617, latitude: 45.52495 },
  { name: "KOIN Tower", longitude: -122.67761, latitude: 45.51317 },
  { name: "New Market Theater", longitude: -122.67174, latitude: 45.5222 },
  // The top of the falls, and the pool. Without these it goes by the next park over.
  { name: "Keller Fountain Park", longitude: -122.67932, latitude: 45.51278, reach: 18, green: true },
  { name: "Keller Fountain Park", longitude: -122.67902, latitude: 45.51268, reach: 22, green: true },
  { name: "Skidmore Fountain", longitude: -122.67107, latitude: 45.52241, reach: 10, green: true },
  { name: "Maritime Museum", longitude: -122.66976, latitude: 45.52015 },
  { name: "R2-D2 Building", longitude: -122.67198, latitude: 45.52498 },
  { name: "Overlook Water Tower", longitude: -122.68714, latitude: 45.55674 },
  { name: "St. Johns Water Tower", longitude: -122.75135, latitude: 45.58626 },
  { name: "Paul Bunyan", longitude: -122.68660, latitude: 45.58382 },
  { name: "1000 Broadway", longitude: -122.68056, latitude: 45.51693 },
  { name: "The Schnitz", longitude: -122.68154, latitude: 45.51716 },
  { name: "The Newmark", longitude: -122.68158, latitude: 45.51644 },
  { name: "First Congregational Church", longitude: -122.6822, latitude: 45.51635 },
  // Three buildings, one museum.
  { name: "Portland Art Museum", longitude: -122.68356, latitude: 45.51623 },
  { name: "Portland Art Museum", longitude: -122.68338, latitude: 45.51656 },
  { name: "Portland Art Museum", longitude: -122.68321, latitude: 45.51688 },
  // At both pairs of spires, and in between.
  { name: "MLK Viaduct", longitude: -122.6609, latitude: 45.50597, reach: 30 },
  { name: "MLK Viaduct", longitude: -122.6609, latitude: 45.50536, reach: 30 },
  { name: "MLK Viaduct", longitude: -122.6609, latitude: 45.50475, reach: 30 },
  { name: "Oaks Park", longitude: -122.66094, latitude: 45.47189 },
  { name: "Adrenaline Peak", longitude: -122.66238, latitude: 45.47146, reach: 30 },
  { name: "AtmosFEAR", longitude: -122.66268, latitude: 45.473, reach: 24 },
  { name: "Ferris Wheel", longitude: -122.6617, latitude: 45.47255, reach: 17 },
  { name: "Oaks Park Carousel", longitude: -122.66216, latitude: 45.47273 },
  { name: "Montgomery Park", longitude: -122.70796, latitude: 45.53742 },
  // The boathouse, then down the dock and up the ramp.
  { name: "Fireboat Dock", longitude: -122.66898, latitude: 45.51367 },
  { name: "Fireboat Dock", longitude: -122.66883, latitude: 45.5135, reach: 12 },
  { name: "Fireboat Dock", longitude: -122.66877, latitude: 45.51326, reach: 10 },
  { name: "Fireboat Dock", longitude: -122.66865, latitude: 45.51315, reach: 10 },
  { name: "Fireboat Dock", longitude: -122.66849, latitude: 45.513, reach: 10 },
  { name: "Vera Katz Statue", longitude: -122.66824, latitude: 45.51388, reach: 9 },
  { name: "Audrey McCall Beach", longitude: -122.66805, latitude: 45.512, reach: 15, green: true },
  { name: "Audrey McCall Beach", longitude: -122.668, latitude: 45.51173, reach: 15, green: true },
  { name: "Audrey McCall Beach", longitude: -122.668, latitude: 45.51149, reach: 13, green: true },
  { name: "Swimming Dock", longitude: -122.66817, latitude: 45.51138, reach: 11, green: true },
  { name: "Swimming Dock", longitude: -122.66792, latitude: 45.51116, reach: 13, green: true },
  { name: "Tree Farm", longitude: -122.66248, latitude: 45.51703 },
  { name: "Fair-Haired Dumbbell", longitude: -122.66205, latitude: 45.5234 },
  { name: "Fair-Haired Dumbbell", longitude: -122.66205, latitude: 45.52313 },
  { name: "Revolution Hall", longitude: -122.65212, latitude: 45.51897 },
  { name: "Rev Hall Dog Park", longitude: -122.65317, latitude: 45.51862, reach: 34, green: true },
  { name: "Salmon Street Springs", longitude: -122.67331, latitude: 45.51537, reach: 16, green: true },
  { name: "Salmon Street Springs", longitude: -122.67278, latitude: 45.51522, reach: 18, green: true },
  // Down the middle of the boat, which sits lower than the park does.
  { name: "Portland Spirit", longitude: -122.67233, latitude: 45.51546, reach: 11 },
  { name: "Portland Spirit", longitude: -122.67243, latitude: 45.51533, reach: 11 },
  { name: "Portland Spirit", longitude: -122.67253, latitude: 45.5152, reach: 9 },
  { name: "Reservoir 1 Gatehouse", longitude: -122.59377, latitude: 45.50878, reach: 12 },
  { name: "Reservoir 5 Gatehouse", longitude: -122.59747, latitude: 45.51163, reach: 12 },
  { name: "Reservoir 6 Gatehouse", longitude: -122.59904, latitude: 45.51133, reach: 12 },
  { name: "Reservoir 6 Gatehouse", longitude: -122.60125, latitude: 45.5113, reach: 12 },
  { name: "Darigold", longitude: -122.65925, latitude: 45.5032 },
  { name: "The Old Church", longitude: -122.68550, latitude: 45.51514 },
  { name: "Jackson Tower", longitude: -122.67983, latitude: 45.51846 },
  { name: "Commonwealth Building", longitude: -122.67797, latitude: 45.52083 },
  { name: "Central Library", longitude: -122.68322, latitude: 45.51916 },
  { name: "Laurelhurst Theater", longitude: -122.63752, latitude: 45.52324 },
  // From the gate down to the south end.
  { name: "Old Concrete Plant", longitude: -122.66223, latitude: 45.50385, reach: 18 },
  { name: "Old Concrete Plant", longitude: -122.66222, latitude: 45.50357, reach: 12 },
  { name: "Old Concrete Plant", longitude: -122.66215, latitude: 45.50342, reach: 18 },
  { name: "Old Concrete Plant", longitude: -122.66236, latitude: 45.50296, reach: 15 },
  { name: "Old Concrete Plant", longitude: -122.66222, latitude: 45.50280, reach: 14 },
  { name: "Old Concrete Plant", longitude: -122.66195, latitude: 45.50277, reach: 14 },
  { name: "Old Concrete Plant", longitude: -122.66182, latitude: 45.50256, reach: 11 },
  { name: "Old Concrete Plant", longitude: -122.66254, latitude: 45.50279, reach: 13 },
  { name: "Old Concrete Plant", longitude: -122.66211, latitude: 45.50253, reach: 18 },
  { name: "Old Concrete Plant", longitude: -122.66193, latitude: 45.50230, reach: 20 },
  { name: "Nite Hawk", longitude: -122.68247, latitude: 45.56953 },
  { name: "Franklin High School", longitude: -122.60697, latitude: 45.50225 },
  // The tower, the yard, then each building.
  { name: "Fort Vancouver", longitude: -122.66395, latitude: 45.62289, reach: 14 },
  { name: "Fort Vancouver", longitude: -122.66329, latitude: 45.62250, reach: 62 },
  { name: "Fort Vancouver", longitude: -122.66246, latitude: 45.62258, reach: 62 },
  { name: "Fort Vancouver", longitude: -122.66151, latitude: 45.62267, reach: 62 },
  { name: "Fort Vancouver", longitude: -122.66269, latitude: 45.62224, reach: 8 },
  { name: "Fort Vancouver", longitude: -122.66153, latitude: 45.62232, reach: 8 },
  { name: "Fort Vancouver", longitude: -122.66124, latitude: 45.62238, reach: 8 },
  { name: "Fort Vancouver", longitude: -122.66133, latitude: 45.62298, reach: 8 },
  { name: "Fort Vancouver", longitude: -122.66169, latitude: 45.62292, reach: 8 },
  { name: "Fort Vancouver", longitude: -122.66170, latitude: 45.62305, reach: 8 },
  { name: "Fort Vancouver", longitude: -122.66273, latitude: 45.62295, reach: 8 },
  { name: "Fort Vancouver", longitude: -122.66244, latitude: 45.62285, reach: 8 },
  { name: "Fort Vancouver", longitude: -122.66234, latitude: 45.62295, reach: 8 },
  { name: "Fort Vancouver", longitude: -122.66199, latitude: 45.62302, reach: 8 },
  { name: "Fort Vancouver", longitude: -122.66104, latitude: 45.62303, reach: 8 },
  { name: "Salmon Run Bell Tower", longitude: -122.67438, latitude: 45.62589, reach: 14 },
  { name: "Grant Street Pier", longitude: -122.68103, latitude: 45.62372, reach: 20 },
  { name: "Grant Street Pier", longitude: -122.68125, latitude: 45.62363, reach: 14 },
  { name: "First Presbyterian Church", longitude: -122.6843, latitude: 45.52112 },
  { name: "Congregation Beth Israel", longitude: -122.69092, latitude: 45.52602 },
  { name: "Peninsula Park Rose Garden", longitude: -122.67361, latitude: 45.56712, reach: 50, green: true },
  { name: "Peninsula Park Bandstand", longitude: -122.67361, latitude: 45.56769, reach: 13 },
  { name: "Pioneer Courthouse", longitude: -122.67838, latitude: 45.51863 },
  { name: "Pioneer Place", longitude: -122.67727, latitude: 45.51834 },
  { name: "Pioneer Place", longitude: -122.67625, latitude: 45.51806 },
  // The floor, and the steps.
  { name: "Pioneer Courthouse Square", longitude: -122.67919, latitude: 45.51889, reach: 26, green: true },
  { name: "Pioneer Courthouse Square", longitude: -122.67936, latitude: 45.51873, reach: 20, green: true },
  { name: "Weather Machine", longitude: -122.67933, latitude: 45.51901 },
  { name: "Allow Me", longitude: -122.67948, latitude: 45.51869 },
  { name: "Mill Ends Park", longitude: -122.67321, latitude: 45.51621, green: true },
  // The white front half, the old back half, and the mast.
  { name: "KGW", longitude: -122.68935, latitude: 45.51795 },
  { name: "KGW", longitude: -122.68975, latitude: 45.51807, reach: 12 },
  { name: "Congregation Shaarie Torah", longitude: -122.702, latitude: 45.52935 },
  { name: "Hollywood Theatre", longitude: -122.62063, latitude: 45.53545 },
  { name: "Bagdad", longitude: -122.62546, latitude: 45.5118 },
  // The lake, each hall, the gate and the boat, then the teahouse.
  { name: "Lan Su Chinese Garden", longitude: -122.67296, latitude: 45.52565, reach: 34, green: true },
  { name: "Lan Su Chinese Garden", longitude: -122.67309, latitude: 45.52555 },
  { name: "Lan Su Chinese Garden", longitude: -122.67269, latitude: 45.52580 },
  { name: "Lan Su Chinese Garden", longitude: -122.67265, latitude: 45.52560 },
  { name: "Lan Su Chinese Garden", longitude: -122.67274, latitude: 45.52545 },
  { name: "Lan Su Chinese Garden", longitude: -122.67331, latitude: 45.52551 },
  { name: "Lan Su Chinese Garden", longitude: -122.67324, latitude: 45.52575 },
  { name: "Yun Shui Teahouse", longitude: -122.67293, latitude: 45.5259 },
  // The Pavilion, the three parts of the village, the raked gravel and the courtyard.
  { name: "Portland Japanese Garden", longitude: -122.70768, latitude: 45.51871 },
  { name: "Portland Japanese Garden", longitude: -122.70890, latitude: 45.51923 },
  { name: "Portland Japanese Garden", longitude: -122.70853, latitude: 45.51926 },
  { name: "Portland Japanese Garden", longitude: -122.70899, latitude: 45.51899 },
  { name: "Portland Japanese Garden", longitude: -122.70793, latitude: 45.51858, reach: 16, green: true },
  { name: "Portland Japanese Garden", longitude: -122.70865, latitude: 45.51905, reach: 14, green: true },
  { name: "Umami Cafe", longitude: -122.70845, latitude: 45.51905 },
  // Along the deck, which is so high up that a tap on it lands on the ground well behind it. Then the arch.
  { name: "Vista Bridge", longitude: -122.69841, latitude: 45.52000, reach: 13 },
  { name: "Vista Bridge", longitude: -122.69846, latitude: 45.51980, reach: 13 },
  { name: "Vista Bridge", longitude: -122.69851, latitude: 45.51961, reach: 13 },
  { name: "Vista Bridge", longitude: -122.69856, latitude: 45.51941, reach: 13 },
  { name: "Vista Bridge", longitude: -122.69860, latitude: 45.51922, reach: 13 },
  { name: "Vista Bridge", longitude: -122.69863, latitude: 45.51911, reach: 13 },
  { name: "Vista Bridge", longitude: -122.69833, latitude: 45.51967, reach: 13 },
  { name: "Vista Bridge", longitude: -122.69837, latitude: 45.51949, reach: 13 },
  { name: "Vista Bridge", longitude: -122.69842, latitude: 45.51932, reach: 13 },
  { name: "Vista Bridge", longitude: -122.69846, latitude: 45.51914, reach: 13 },
  // In both halves, and a courtyard.
  { name: "Kennedy School", longitude: -122.63001, latitude: 45.56447 },
  { name: "Kennedy School", longitude: -122.62970, latitude: 45.56412 },
  { name: "Kennedy School", longitude: -122.63001, latitude: 45.56470, reach: 14 },
  // At each of the five gates.
  { name: "Voices of Remembrance", longitude: -122.68555, latitude: 45.60583, reach: 9 },
  { name: "Voices of Remembrance", longitude: -122.68595, latitude: 45.60518, reach: 9 },
  { name: "Voices of Remembrance", longitude: -122.68599, latitude: 45.60501, reach: 9 },
  { name: "Voices of Remembrance", longitude: -122.68599, latitude: 45.60495, reach: 9 },
  { name: "Voices of Remembrance", longitude: -122.68605, latitude: 45.60490, reach: 9 },
  // The plaza, the cliff from one end to the other, and the chapel. Last, where a tap near the top of the cliff lands.
  { name: "The Grotto", longitude: -122.57194, latitude: 45.55318, reach: 12 },
  { name: "The Grotto", longitude: -122.57169, latitude: 45.55316, reach: 14 },
  { name: "The Grotto", longitude: -122.57139, latitude: 45.55314, reach: 13 },
  { name: "The Grotto", longitude: -122.57203, latitude: 45.55343, reach: 14 },
  { name: "The Grotto", longitude: -122.57178, latitude: 45.55349, reach: 15 },
  { name: "The Grotto", longitude: -122.57149, latitude: 45.55349, reach: 15 },
  { name: "The Grotto", longitude: -122.57121, latitude: 45.55349, reach: 15 },
  { name: "The Grotto", longitude: -122.57093, latitude: 45.55352, reach: 15 },
  { name: "The Grotto", longitude: -122.57098, latitude: 45.55321, reach: 10 },
  { name: "The Grotto", longitude: -122.57080, latitude: 45.55325, reach: 12 },
  { name: "The Grotto", longitude: -122.57067, latitude: 45.55338, reach: 12 },
  { name: "The Grotto", longitude: -122.57201, latitude: 45.55365, reach: 13 },
  { name: "The Grotto", longitude: -122.57175, latitude: 45.55368, reach: 13 },
  { name: "The Grotto", longitude: -122.57149, latitude: 45.55369, reach: 13 },
  { name: "The Grotto", longitude: -122.57121, latitude: 45.55369, reach: 13 },
  { name: "Wells Fargo Center", longitude: -122.67936, latitude: 45.51432 },
  // Each quarter of the block.
  { name: "Powell's City of Books", longitude: -122.68142, latitude: 45.52320 },
  { name: "Powell's City of Books", longitude: -122.68181, latitude: 45.52319 },
  { name: "Powell's City of Books", longitude: -122.68143, latitude: 45.52347 },
  { name: "Powell's City of Books", longitude: -122.68182, latitude: 45.52347 },
  { name: "Crystal Ballroom", longitude: -122.6848, latitude: 45.52271 },
  { name: "The Armory", longitude: -122.68165, latitude: 45.52418 },
  // The brewhouse, the tanks, the smokestack, and the two across the courtyard.
  { name: "Weinhard Brewhouse", longitude: -122.68294, latitude: 45.52315 },
  { name: "Weinhard Brewhouse", longitude: -122.68274, latitude: 45.52313 },
  { name: "Weinhard Brewhouse", longitude: -122.68285, latitude: 45.52336 },
  { name: "Weinhard Brewhouse", longitude: -122.68296, latitude: 45.52352 },
  { name: "Weinhard Brewhouse", longitude: -122.68278, latitude: 45.52352 },
];

/** What the map data calls some places above, so nothing gets named twice. */
export const OUR_NAMES: Record<string, string> = {
  "Arlene Schnitzer Concert Hall": "The Schnitz",
  "The Old Church Concert Hall": "The Old Church",
  "Newmark Theatre": "The Newmark",
  "The Armory (Portland, Oregon)": "The Armory",
  "Portland Center Stage at The Armory": "The Armory",
  "Chapman Elementary School": "Chapman School",
  "Contact Station": "Fort Vancouver",
  "Fort Vancouver National Historic Site": "Fort Vancouver",
  "Holy Trinity Greek Orthodox Church": "Holy Trinity",
  "Ladd Circle": "Ladd’s Circle",
  "Oregon Maritime Museum": "Maritime Museum",
  "Japanese Arts Learning Center": "Portland Japanese Garden",
  "Portland Japanese Garden Gift Shop": "Portland Japanese Garden",
  "Portland Spirit Dock": "Portland Spirit",
  "Portland International Airport": "PDX",
  "Portland Union Station": "Union Station",
  "Oaks Amusement Park": "Oaks Park",
  "Oregon Museum of Science and Industry": "OMSI",
  "Washington Monroe Property": "Rev Hall Dog Park",
  "Veterans Memorial Coliseum": "The Coliseum",
  "Yun Shui Teahouse 雲水茶樓": "Yun Shui Teahouse",
};

/** Particular spots, for guessing what someone tapped on or is looking for. */
export const places = [...spots, ...buildings];

const toPoints = (list: Place[], kind: "area" | "spot") =>
  list.map(({ name, longitude, latitude, from, until = kind === "area" ? AREAS_UNTIL : 99 }) => ({
    type: "Feature" as const,
    properties: { name, from, until, kind },
    geometry: { type: "Point" as const, coordinates: [longitude, latitude] },
  }));

export const placePoints: FeatureCollection = {
  type: "FeatureCollection",
  features: [...toPoints(areas, "area"), ...toPoints(spots, "spot")],
};
