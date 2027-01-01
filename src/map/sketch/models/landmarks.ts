// Every landmark on the map. Each has a file of its own with everything it takes to
// draw it. To add one, write its file and put it at the end of this list. The name
// that shows when it's tapped goes in places.ts.
import { controlHouses } from "./bridges";
import { type Flat, fromMeters } from "../../ground";
import type { Landmark } from "./landmark";
import { armory } from "./armory";
import { artMuseum } from "./artMuseum";
import { bagdadTheater } from "./bagdadTheater";
import { bench } from "./bench";
import { bethIsrael } from "./bethIsrael";
import { bigPink } from "./bigPink";
import { brewhouse } from "./brewhouse";
import { broadwayTower } from "./broadwayTower";
import { bunyan } from "./bunyan";
import { centralLibrary } from "./centralLibrary";
import { commonwealth } from "./commonwealth";
import { concretePlant } from "./concretePlant";
import { courthouse } from "./courthouse";
import { crystalBallroom } from "./crystalBallroom";
import { courthouseSquare } from "./courthouseSquare";
import { darigold } from "./darigold";
import { docks } from "./docks";
import { droidBuilding } from "./droidBuilding";
import { dumbbell } from "./dumbbell";
import { fireboatDock } from "./fireboatDock";
import { fortVancouver } from "./fortVancouver";
import { firstPresbyterian } from "./firstPresbyterian";
import { franklin } from "./franklin";
import { gardens } from "./gardens";
import { grantStreetPier } from "./grantStreetPier";
import { grotto } from "./grotto";
import { harborWall } from "./harborWall";
import { jacksonTower } from "./jacksonTower";
import { hollywoodTheatre } from "./hollywoodTheatre";
import { japaneseGarden } from "./japaneseGarden";
import { kellerFountain } from "./kellerFountain";
import { kennedySchool } from "./kennedySchool";
import { kgw } from "./kgw";
import { koinCenter } from "./koinCenter";
import { lanSu } from "./lanSu";
import { laurelhurstTheater } from "./laurelhurstTheater";
import { lloyd } from "./lloyd";
import { mccallBeach } from "./mccallBeach";
import { millEnds } from "./millEnds";
import { montgomeryPark } from "./montgomeryPark";
import { museumShip } from "./museumShip";
import { newMarket } from "./newMarket";
import { newmark } from "./newmark";
import { niteHawk } from "./niteHawk";
import { oaksPark } from "./oaksPark";
import { oldChurch } from "./oldChurch";
import { omsi } from "./omsi";
import { pantoneWall } from "./pantoneWall";
import { peninsulaPark } from "./peninsulaPark";
import { pioneer } from "./pioneer";
import { pittockMansion } from "./pittockMansion";
import { plainBuildings } from "./plainBuildings";
import { powells } from "./powells";
import { revolutionHall } from "./revolutionHall";
import { riverHotel } from "./riverHotel";
import { swiftRoosts } from "./roosts";
import { roseQuarter } from "./roseQuarter";
import { salmonSprings } from "./salmonSprings";
import { salmonTower } from "./salmonTower";
import { sandyJug } from "./sandyJug";
import { schnitz } from "./schnitz";
import { shaarieTorah } from "./shaarieTorah";
import { stadium } from "./stadium";
import { taborReservoirs } from "./taborReservoirs";
import { toriiGates } from "./toriiGates";
import { tram } from "./tram";
import { treeFarm } from "./treeFarm";
import { twelveWest } from "./twelveWest";
import { unionStation } from "./unionStation";
import { veraKatz } from "./veraKatz";
import { viaduct } from "./viaduct";
import { vistaBridge } from "./vistaBridge";
import { wallacePark } from "./wallace";
import { waterTowers } from "./waterTowers";
import type { Shapes } from "./Shapes";

const landmarks: Landmark[] = [
  sandyJug,
  pittockMansion,
  bigPink,
  twelveWest,
  lloyd,
  pantoneWall,
  koinCenter,
  unionStation,
  gardens,
  docks,
  courthouse,
  riverHotel,
  stadium,
  tram,
  wallacePark,
  swiftRoosts,
  roseQuarter,
  omsi,
  museumShip,
  droidBuilding,
  waterTowers,
  bunyan,
  plainBuildings,
  broadwayTower,
  newmark,
  schnitz,
  artMuseum,
  oaksPark,
  montgomeryPark,
  viaduct,
  controlHouses,
  fireboatDock,
  veraKatz,
  mccallBeach,
  treeFarm,
  dumbbell,
  revolutionHall,
  harborWall,
  salmonSprings,
  taborReservoirs,
  bench,
  darigold,
  laurelhurstTheater,
  concretePlant,
  franklin,
  fortVancouver,
  salmonTower,
  grantStreetPier,
  niteHawk,
  firstPresbyterian,
  bethIsrael,
  peninsulaPark,
  pioneer,
  kgw,
  shaarieTorah,
  oldChurch,
  jacksonTower,
  commonwealth,
  centralLibrary,
  hollywoodTheatre,
  bagdadTheater,
  kellerFountain,
  newMarket,
  lanSu,
  japaneseGarden,
  powells,
  crystalBallroom,
  armory,
  brewhouse,
  courthouseSquare,
  millEnds,
  vistaBridge,
  kennedySchool,
  toriiGates,
  grotto,
];

const inDegrees = <Spot extends { at: Flat }>(spots: Spot[]) => spots.map((spot) => ({ ...spot, at: fromMeters(spot.at) }));

export const facades = inDegrees(landmarks.flatMap(({ facades = [] }) => facades));
export const replaced = inDegrees(landmarks.flatMap(({ replaces = [] }) => replaces));
export const clearings = landmarks.flatMap(({ clearings = [] }) => clearings);
export const planted = inDegrees(landmarks.flatMap(({ planted = [] }) => planted));

export function addLandmarks(shapes: Shapes) {
  for (const { add } of landmarks) add?.(shapes);
}
