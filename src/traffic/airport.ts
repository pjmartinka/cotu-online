// PDX, where made-up planes land, park, push back and take off all day long.
import type { Flat } from "../map/ground";
import { Path, mix } from "./Path";
import type { Vehicle } from "./Traffic";

// Everything here is measured along the south runway: how far east of its east
// end, then how far north of it, in meters.
const END: Flat = [6708, -6763];
const EAST = 0.5075; // The runways' heading.
const NORTH = EAST - Math.PI / 2;
const place = ([east, north]: Flat): Flat => [END[0] + Math.cos(EAST) * east + Math.cos(NORTH) * north, END[1] + Math.sin(EAST) * east + Math.sin(NORTH) * north];
const path = (...spots: Flat[]) => new Path(spots.map(place));

const LONG = 50; // Meters, for a plane on the ground.
const CORNER = 25; // How gently they turn.
const TAILS = ["#3c78c3", "#2f9c8c", "#cf3a3f", "#2c3f73", "#e2752c"];

// The real gates, a row for each side of a concourse.
const GATES: { north: number; nose: number; easts: number[] }[] = [
  { north: 294, nose: NORTH, easts: [-1470, -1332] },
  { north: 392, nose: NORTH + Math.PI, easts: [-1435, -1362, -1299, -1247, -1151] },
  { north: 550, nose: NORTH, easts: [-1328, -1241, -1143] },
  { north: 647, nose: NORTH + Math.PI, easts: [-1353, -1240, -1140] },
  { north: 658, nose: NORTH + Math.PI, easts: [-934, -879, -789, -691, -627, -566] },
];

const parked: Vehicle[] = GATES.flatMap(({ north, nose, easts }, row) =>
  easts.map((east, i) => {
    const [x, y] = place([east, north]);
    const id = `parked ${row} ${i}`;
    return { id, trip: id, model: "plane", color: TAILS[(row * 2 + i) % TAILS.length], x, y, up: 0, long: LONG, heading: nose };
  }),
);

/** So many meters, going from one speed to another. */
type Leg = [meters: number, from: number, to: number];

/** How far along after so many seconds. */
function driven(legs: Leg[], seconds: number) {
  let far = 0;
  for (const [meters, from, to] of legs) {
    const long = (2 * meters) / (from + to);
    if (seconds < long) return far + from * seconds + ((to - from) * seconds * seconds) / (2 * long);
    far += meters;
    seconds -= long;
  }
  return far;
}

const TAXI = 16; // Meters a second.
const ROUND = 864; // Seconds from one landing to the same plane's next. It fits a day exactly.
const LEAVES = 380;
const PUSHED = 420;

// Each lands on the south runway, stops at a gate, then goes around to the north one.
const flights = [-1418, -1282, -1179].map((gate) => {
  const landing = path([6500, 0], [-1900, 0], [-1980, 30], [-1980, 120], [-1900, 150], [gate, 150], [gate, 294]);
  const push = path([gate, 294], [gate, 225], [gate + 60, 225]);
  const leaving = path([gate + 60, 225], [-1620, 225], [-1620, 790], [1040, 790], [1110, 860], [1110, 944], [-7000, 944]);
  const toRunway = leaving.length - 8110;
  return {
    landing,
    landingLegs: [[6700, 75, 75], [1700, 75, TAXI], [landing.length - 8460, TAXI, TAXI], [60, TAXI, 2]] as Leg[],
    push,
    leaving,
    leavingLegs: [[80, 2, TAXI], [toRunway - 160, TAXI, TAXI], [80, TAXI, 5], [1610, 5, 80], [6500, 80, 80]] as Leg[],
  };
});

/** Everyone at the airport. Planes in the air are drawn as long as `flying`, in meters. */
export function airport(seconds: number, flying: number): Vehicle[] {
  const moving = [0, 1, 2, 3, 4, 5].flatMap((i): Vehicle[] => {
    const { landing, landingLegs, push, leaving, leavingLegs } = flights[i % flights.length];
    const t = (seconds + (i * ROUND) / 6) % ROUND;
    let spot: { x: number; y: number; heading: number };
    let up = 0;
    if (t < LEAVES) {
      const far = driven(landingLegs, t);
      spot = landing.ride(far, CORNER);
      up = Math.max(0, 6700 - far) * 0.05;
    } else if (t < PUSHED) {
      spot = push.ride((push.length * (t - LEAVES)) / (PUSHED - LEAVES), CORNER);
      spot.heading += Math.PI;
    } else {
      const far = driven(leavingLegs, t - PUSHED);
      if (far >= leaving.length) return [];
      spot = leaving.ride(far, CORNER);
      up = Math.max(0, far - leaving.length + 6500) * 0.06;
    }
    const id = `plane ${i}`;
    return [{ id, trip: id, model: "plane", color: TAILS[(i * 3) % TAILS.length], ...spot, up, long: mix(LONG, flying, Math.min(1, up / 200)) }];
  });
  return [...parked, ...moving];
}
