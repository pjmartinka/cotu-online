// The old concrete plant at the top of the Springwater Corridor, closed and painted all
// over. Laid out from aerial photos. The silo tower is fatter than life so its paint can
// be read, and all the graffiti is ours: none of it copies anybody's real tag.
import type { Flat } from "../../ground";
import { rgb } from "../../palette";
import type { Landmark } from "./landmark";
import { Axis, type Shapes, type Vec, outline, pane } from "./Shapes";

const CONCRETE = rgb("#d3d0c8");
const PALE = rgb("#eeebe2");
const SLAB = rgb("#dcd8cf");
const RUST = rgb("#b9795a");
const TAN = rgb("#cfa88a");
const TIMBER = rgb("#6b6164");
const STEEL = rgb("#8f9196");
const DARK = rgb("#474350");

/** Turns a spot on something painted into meters: across, up, and how far off the surface. */
type Surface = (across: number, up: number, out: number) => Vec;

// Each letter as strokes of a fat marker, in a box one wide and one tall.
const LETTERS: Record<string, Flat[][]> = {
  A: [[[0, 0], [0.5, 1], [1, 0]], [[0.25, 0.35], [0.75, 0.35]]],
  C: [[[1, 0.9], [0.4, 1], [0, 0.6], [0, 0.35], [0.4, 0], [1, 0.1]]],
  F: [[[0, 0], [0, 1], [1, 1]], [[0, 0.5], [0.8, 0.5]]],
  G: [[[1, 0.9], [0.4, 1], [0, 0.6], [0, 0.35], [0.4, 0], [1, 0.1], [1, 0.45], [0.6, 0.45]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]],
  L: [[[0, 1], [0, 0], [1, 0]]],
  M: [[[0, 0], [0.1, 1], [0.5, 0.35], [0.9, 1], [1, 0]]],
  N: [[[0, 0], [0, 1], [1, 0], [1, 1]]],
  O: [[[0.5, 1], [0, 0.7], [0, 0.3], [0.5, 0], [1, 0.3], [1, 0.7], [0.5, 1]]],
  P: [[[0, 0], [0, 1], [0.8, 1], [1, 0.75], [0.8, 0.48], [0, 0.48]]],
  R: [[[0, 0], [0, 1], [0.8, 1], [1, 0.75], [0.8, 0.5], [0, 0.5]], [[0.45, 0.5], [1, 0]]],
  S: [[[1, 0.88], [0.5, 1], [0, 0.78], [0.25, 0.55], [0.8, 0.45], [1, 0.22], [0.5, 0], [0, 0.12]]],
  T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]],
  U: [[[0, 1], [0, 0.3], [0.5, 0], [1, 0.3], [1, 1]]],
};

/** One pass of the spray can, following a line, with round ends. */
function spray(shapes: Shapes, surface: Surface, path: Flat[], width: number, out: number) {
  const r = width / 2;
  for (let i = 0; i < path.length; i++) {
    const [x, y] = path[i];
    shapes.polygon(Array.from({ length: 8 }, (_, k) => surface(x + Math.cos((-k / 8) * Math.PI * 2) * r, y + Math.sin((-k / 8) * Math.PI * 2) * r, out)));
    if (!i) continue;
    const [a, b] = path[i - 1];
    const long = Math.hypot(x - a, y - b);
    const [nx, ny] = [(-(y - b) / long) * r, ((x - a) / long) * r];
    shapes.polygon([surface(a + nx, b + ny, out), surface(x + nx, y + ny, out), surface(x - nx, y - ny, out), surface(a - nx, b - ny, out)]);
  }
}

type Piece = { at: Flat; wide: number; tall: number; step: Flat; colors: string[]; edge?: string };

/** A word in fat bubble letters. Each is a bit crooked, and leans on the one before. */
function addWord(shapes: Shapes, surface: Surface, word: string, { at, wide, tall, step, colors, edge = "#2f2b3a" }: Piece) {
  const fat = Math.min(wide, tall) * 0.34;
  [...word].forEach((letter, i) => {
    const lean = [0.1, -0.08, 0.05, -0.12, 0.09][i % 5];
    const strokes = LETTERS[letter].map((stroke) =>
      stroke.map(([u, v]): Flat => [at[0] + step[0] * i + u * wide + (v - 0.5) * lean * tall, at[1] + step[1] * i + v * tall + (u - 0.5) * lean * wide + (i % 2 ? tall * 0.07 : 0)]),
    );
    const near = i * 0.015; // So letters that overlap don't flicker.
    for (const [color, width, out] of [[edge, fat * 1.45, 0.1], [colors[i % colors.length], fat, 0.22]] as const) {
      shapes.color = rgb(color);
      shapes.newPart();
      for (const stroke of strokes) spray(shapes, surface, stroke, width, out + near);
    }
  });
}

/** A cloud of color behind a word. */
function addHaze(shapes: Shapes, surface: Surface, [x, y]: Flat, [wide, tall]: Flat, color: string) {
  shapes.color = rgb(color);
  shapes.polygon(
    Array.from({ length: 18 }, (_, k) => {
      const angle = (-k / 18) * Math.PI * 2;
      const r = k % 3 ? 1 : 0.86;
      return surface(x + Math.cos(angle) * wide * r, y + Math.sin(angle) * tall * r, 0.05);
    }),
    true,
  );
}

/** The outside of something round. Across is measured from the side that faces the viewer. */
const around = ([x, y]: Flat, radius: number): Surface => (across, up, out) => {
  const angle = Math.PI * 0.345 - across / radius;
  return [x + Math.cos(angle) * (radius + out), y + Math.sin(angle) * (radius + out), up];
};
const flatOn = (wall: Axis): Surface => (across, up, out) => wall.at(across, out, up);

const box = (x0: number, y0: number, x1: number, y1: number): Flat[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

function addGround(shapes: Shapes) {
  // The river or the brambles on one side, the path on the other.
  const west: Flat[] = [[692, 1794], [692, 1893], [669, 1904], [659, 1913], [668, 1928], [677, 1941], [683, 1952], [685, 1965], [694, 1984], [706, 2009]];
  const east: Flat[] = [[721, 1794], [724.3, 1893], [725.4, 1904], [726.4, 1913], [728.3, 1928], [731, 1941], [733.2, 1952], [735.8, 1965], [740, 1984], [744, 2009]];
  shapes.color = SLAB;
  shapes.newPart();
  const up = ([x, y]: Flat, z: number): Vec => [x, y, z];
  for (let i = 1; i < west.length; i++) shapes.polygon([up(west[i - 1], 0.04), up(east[i - 1], 0.04), up(east[i], 0.04), up(west[i], 0.04)]);
  shapes.color = PALE;
  shapes.polygon([up([711, 1893], 0.1), up([720, 1893], 0.1), up([730, 1958], 0.1), up([719, 1959], 0.1)], true);
  shapes.polygon([up([701, 1940], 0.1), up([709, 1934], 0.1), up([712.5, 1946], 0.1), up([704, 1954], 0.1), up([700.5, 1951], 0.1)], true);
  // Square to the viewer, so it reads from up here.
  const floor = new Axis([706, 2003], [736, 1987.1]);
  const ground: Surface = (across, high, out) => floor.at(across, -high, 0.1 + out);
  addHaze(shapes, ground, [14.5, 5.6], [17, 6.6], "#f6d9d5");
  addWord(shapes, ground, "COTU", { at: [1.5, 1], wide: 5.4, tall: 9, step: [7.1, 0], colors: ["#f7c65b", "#ef8f9b", "#8fd0d6", "#c6a5dd"] });
  // Splashes of paint where somebody tried out their colors.
  const spill = new Axis([700, 1950], [710, 1944.7]);
  const splash: Surface = (across, high, out) => spill.at(across, -high, 0.1 + out);
  for (const [x, y, r, color] of [[3, 3, 1.9, "#ef9fae"], [6.5, 4.6, 1.5, "#85cdb9"], [8.6, 2.2, 1.2, "#f4c96a"]] as const) addHaze(shapes, splash, [x, y], [r, r * 0.8], color);
}

/** Low walls left over from whatever used to be here. */
function addWalls(shapes: Shapes) {
  const paths: Flat[][] = [
    [[684, 1900], [671, 1904.5], [673.5, 1915.5], [684, 1917.6]],
    [[678.5, 1928], [681.5, 1933], [691.5, 1934.5]],
    [[691.5, 1937], [688, 1942], [691.5, 1950], [700.5, 1941.5]],
    [[724, 1796], [724.2, 1815]],
    [[727.5, 1907], [730.5, 1935]],
  ];
  shapes.color = CONCRETE;
  for (const path of paths) {
    for (let i = 1; i < path.length; i++) {
      const line = new Axis(path[i - 1], path[i]);
      shapes.prism(outline(line, -0.3, line.length + 0.3, -0.35, 0.35), 0, 2);
    }
  }
  // One of them runs along the path, so everybody has had a go at it.
  const long = new Axis([730.5, 1935], [727.5, 1907]);
  ["#a9cfe6", "#ef9fae", "#f4c96a", "#85cdb9", "#cdb6e2", "#ef9fae", "#a9cfe6"].forEach((color, i) => {
    addHaze(shapes, (across, up, out) => long.at(across, 0.35 + out, up), [2.4 + i * 3.85, 1], [1.6 + (i % 3) * 0.2, 0.8], color);
  });
  // The long planter of brambles, and a few loose blocks.
  shapes.color = CONCRETE;
  for (const [x, y] of [[709, 1968], [713, 1972], [722, 1966]]) shapes.prism(box(x, y, x + 2.6, y + 1.1), 0, 1);
  shapes.color = rgb("#a9c25a");
  for (const [x, y, r] of [[699, 1957, 2.3], [700.5, 1962, 2.5], [702, 1967, 2.1], [703.5, 1971.5, 1.8], [714, 1944, 2], [726, 1953, 2], [734.5, 1972, 1.7], [682, 1936.5, 1.7], [706, 1933, 1.6]]) {
    shapes.turned([x, y], [[r, 0], [r * 1.1, r * 0.6], [r * 0.7, r * 1.25], [0.01, r * 1.5]], 9);
  }
}

/** The long low building at the gate, with a wall to paint on facing the path. */
function addLongWall(shapes: Shapes) {
  shapes.color = CONCRETE;
  shapes.prism(box(692.5, 1795, 705, 1841), 0, 6.6);
  shapes.color = PALE;
  shapes.prism(box(693.3, 1795.8, 704.2, 1840.2), 6.6, 6.7);
  const facing = flatOn(new Axis([705, 1841], [705, 1795]));
  addHaze(shapes, facing, [8.5, 3.2], [7.6, 3], "#a9cfe6");
  addHaze(shapes, facing, [23.5, 3.2], [7.4, 3], "#f5d489");
  addHaze(shapes, facing, [38, 3.2], [7.2, 3], "#cdb6e2");
  addWord(shapes, facing, "MOSS", { at: [1.2, 1.1], wide: 2.7, tall: 4.2, step: [3.5, 0], colors: ["#5fae62", "#8cc957"] });
  addWord(shapes, facing, "LUNCH", { at: [16.2, 1.1], wide: 2.3, tall: 4.2, step: [3, 0], colors: ["#e4574f", "#f08a4b"] });
  addWord(shapes, facing, "SLUG", { at: [32.4, 1.1], wide: 2.6, tall: 4.2, step: [3.4, 0], colors: ["#fbf5e4", "#f3a6bd"] });
}

/** The rusty one at the north end, where the gravel, sand and cement came together. */
function addMixer(shapes: Shapes) {
  // Bins side by side, with the ones in back a bit higher.
  for (const [x, y, top, color] of [[696.2, 1846, 27, TAN], [701.6, 1846.2, 24, RUST], [696, 1851.6, 24.5, RUST], [701.6, 1852, 21.5, TAN]] as const) {
    shapes.color = color;
    shapes.turned([x, y], [[2.9, 0], [2.9, top], [0.9, top + 2.2], [0.01, top + 2.2]], 12);
  }
  // Ribbed steel around the bottom, as high as anybody can reach from the roof next door.
  shapes.color = rgb("#b7bfc9");
  shapes.prism(box(692.8, 1842.6, 705, 1855.4), 0, 11.5);
  const [south, east] = [new Axis([705, 1855.4], [692.8, 1855.4]), new Axis([705, 1842.6], [705, 1855.4])];
  shapes.color = STEEL;
  shapes.newPart();
  for (const [wall, out] of [[south, -0.15], [east, -0.15]] as const) for (let t = 0.3; t < wall.length; t += 1.9) shapes.beam(wall.at(t, out, 0), wall.at(t, out, 11.5), 0.35);
  const ribs: Surface = (across, up, out) => south.at(south.length - across, -0.35 - out, up);
  addHaze(shapes, ribs, [8.9, 3.6], [3.1, 2.6], "#f5d489");
  addWord(shapes, ribs, "FOG", { at: [6.7, 1.8], wide: 1.2, tall: 3.4, step: [1.75, 0], colors: ["#8a6fc0", "#b79be0", "#8a6fc0"] });
  // What's left of the works on top.
  shapes.color = TAN;
  shapes.prism(box(695.4, 1845.4, 702.4, 1851.4), 24, 29.5);
  shapes.color = DARK;
  pane(shapes, new Axis([702.4, 1845.4], [702.4, 1851.4]), 3, 3, -0.15, 25.3, 28.2);
  pane(shapes, new Axis([702.4, 1851.4], [695.4, 1851.4]), 3.5, 3.6, -0.15, 25.3, 28.2);
  shapes.color = RUST;
  shapes.newPart();
  const rail: Flat[] = [[693.4, 1843.4], [704.4, 1843.4], [704.4, 1854], [693.4, 1854]];
  rail.forEach((corner, i) => {
    const next = rail[(i + 1) % 4];
    for (const up of [24.2, 25.8]) shapes.beam([...corner, up], [...next, up], up < 25 ? 0.7 : 0.3);
    shapes.beam([...corner, 11.5], [...corner, 25.8], 0.45);
  });
  shapes.beam([698, 1849, 29.5], [697, 1847, 35], 0.9);
  shapes.beam([700.5, 1847, 29.5], [703.6, 1850, 33], 0.6);
  shapes.beam([704, 1853, 21], [706.6, 1856, 12], 0.5);

  // The tube that sloped down to where the trucks filled up.
  const tube = new Axis([702.4, 1855], [704.8, 1876]);
  const sides = Array.from({ length: 9 }, (_, k) => (k / 8) * Math.PI * 2);
  shapes.color = PALE;
  shapes.newPart();
  for (let k = 1; k < sides.length; k++) {
    const point = (t: number, angle: number) => tube.at(t, Math.cos(angle) * 1.1, 18 - (t / tube.length) * 6.5 + Math.sin(angle) * 1.1);
    shapes.polygon([point(0, sides[k - 1]), point(tube.length, sides[k - 1]), point(tube.length, sides[k]), point(0, sides[k])]);
  }
  shapes.color = TAN;
  shapes.prism(box(702, 1875.4, 707.2, 1881), 6, 12.4);
  shapes.prism([[703.8, 1877.4], [705.4, 1877.4], [705.4, 1879], [703.8, 1879]], 3.4, 6, 3.2);
  shapes.color = DARK;
  pane(shapes, new Axis([707.2, 1881], [702, 1881]), 2.6, 3, -0.12, 8.4, 10.8);
  shapes.color = TIMBER;
  shapes.newPart();
  for (const [x, y] of [[702.4, 1875.8], [706.8, 1875.8], [706.8, 1880.6], [702.4, 1880.6]]) shapes.beam([x, y, 0], [x, y, 6], 0.6);

  // Hoppers and a belt along the brambles.
  shapes.color = RUST;
  shapes.prism(box(692.8, 1857, 697, 1861.4), 0, 8);
  shapes.prism(box(693, 1874, 697.2, 1886), 3.6, 8.4);
  shapes.color = rgb("#dcb79a");
  shapes.prism(box(693.5, 1874.5, 696.7, 1885.5), 8.4, 8.6);
  shapes.color = TIMBER;
  shapes.newPart();
  for (const y of [1874.6, 1880, 1885.4]) for (const x of [693.4, 696.8]) shapes.beam([x, y, 0], [x, y, 3.6], 0.5);
  shapes.beam([698.6, 1856, 12], [695.6, 1874, 8.6], 1.5);
  shapes.beam([699.6, 1872, 7], [697.4, 1897, 1], 1.1);
}

/** What's left of a round tank. Heights go around it, starting from the east. */
function addBrokenTank(shapes: Shapes, [x, y]: Flat, radius: number, heights: number[]) {
  const spot = (i: number, r: number, z: number): Vec => {
    const angle = (i / heights.length) * Math.PI * 2;
    return [x + Math.cos(angle) * r, y + Math.sin(angle) * r, z];
  };
  shapes.color = CONCRETE;
  for (const inner of [false, true]) {
    shapes.newPart();
    heights.forEach((high, i) => {
      const next = heights[(i + 1) % heights.length];
      const r = inner ? radius - 0.5 : radius;
      const face = [spot(i, r, high), spot(i + 1, r, next), spot(i + 1, r, 0), spot(i, r, 0)];
      shapes.polygon(inner ? face.reverse() : face);
    });
  }
  shapes.newPart();
  heights.forEach((high, i) => {
    const next = heights[(i + 1) % heights.length];
    shapes.polygon([spot(i, radius - 0.5, high), spot(i + 1, radius - 0.5, next), spot(i + 1, radius, next), spot(i, radius, high)]);
  });
}

function addTanks(shapes: Shapes) {
  addBrokenTank(shapes, [688.5, 1917.5], 4.6, [6, 10.4, 9.6, 3, 1.8, 1.4, 1.6, 2, 2.6, 9, 11, 10.2, 2.4, 1.5, 1.2, 1.4, 1.6, 2.2]);
  const tank: Flat = [696.3, 1934.4];
  shapes.color = CONCRETE;
  shapes.turned(tank, [[4.8, 0], [4.8, 10.4], [5.1, 10.4], [5.1, 11.4], [4.5, 11.4], [4.5, 5]], 24);
  shapes.color = STEEL;
  shapes.turned(tank, [[4.5, 5], [0.01, 5]], 24);
  const face = around(tank, 4.8);
  addHaze(shapes, face, [0, 3.7], [5, 3.1], "#bfe3de");
  addWord(shapes, face, "RAF", { at: [-4.1, 1.6], wide: 2.1, tall: 4.2, step: [3, 0], colors: ["#39a7a0", "#63c7ae", "#39a7a0"] });
}

/** A concrete blockhouse, and the stump of a second mixer beside it. */
function addMiddle(shapes: Shapes) {
  shapes.color = CONCRETE;
  shapes.prism(box(711.6, 1932.4, 717.8, 1940), 0, 9);
  shapes.color = PALE;
  shapes.prism(box(710.8, 1931.7, 718.6, 1940.7), 9, 9.8);
  const [south, east] = [new Axis([717.8, 1940], [711.6, 1940]), new Axis([717.8, 1932.4], [717.8, 1940])];
  shapes.color = DARK;
  pane(shapes, south, 3.1, 3.6, -0.12, 0, 3.8);
  pane(shapes, south, 3.1, 4.4, -0.12, 5.8, 7.6);
  pane(shapes, east, 2.3, 2, -0.12, 5.6, 7.6);
  addWord(shapes, flatOn(new Axis([717.8, 1940], [717.8, 1932.4])), "NAP", { at: [0.9, 1], wide: 1.5, tall: 2.9, step: [2.2, 0], colors: ["#ef8f9b", "#f7c65b", "#8fb7e6"] });

  shapes.color = CONCRETE;
  shapes.prism(box(721.6, 1935.4, 731, 1942.4), 0, 3.6);
  shapes.prism(box(723.4, 1936, 729, 1940.6), 3.6, 6.4);
  shapes.turned([726.4, 1938], [[1.8, 6.4], [1.8, 11.5], [2.5, 12], [2.5, 13], [0.01, 13]], 10);
  shapes.color = rgb("#8fb7e6");
  pane(shapes, new Axis([731, 1942.4], [721.6, 1942.4]), 3, 3.4, -0.12, 0.5, 2.7);
  shapes.color = TIMBER;
  shapes.newPart();
  shapes.beam([727, 1940, 9.5], [720, 1947, 0.3], 0.6);
  shapes.color = PALE;
  shapes.prism(box(727, 1945, 730.4, 1948), 0, 3);
  shapes.color = rgb("#c8b27e");
  shapes.prism(box(724.2, 1895, 727.6, 1904.6), 0, 3);
}

/** The tall silo on legs, closest to the path. */
function addSilo(shapes: Shapes) {
  const silo: Flat = [731.3, 1961];
  const [radius, low, top] = [3.7, 9.5, 28];
  const joint = (i: number, up: number): Vec => {
    const angle = ((i + 0.5) / 6) * Math.PI * 2;
    return [silo[0] + Math.cos(angle) * 3.3, silo[1] + Math.sin(angle) * 3.3, up];
  };
  for (let i = 0; i < 6; i++) {
    shapes.color = TIMBER;
    shapes.newPart();
    shapes.beam(joint(i, 0), joint(i, low), 0.65);
    for (const [a, b] of [[0.3, low / 2], [low / 2, low]]) {
      shapes.beam(joint(i, a), joint(i + 1, b), 0.28);
      shapes.beam(joint(i + 1, a), joint(i, b), 0.28);
      shapes.beam(joint(i, b), joint(i + 1, b), 0.35);
    }
  }
  shapes.color = STEEL;
  shapes.turned(silo, [[0.6, 4.4], [radius, low]], 18);
  shapes.color = rgb("#e9c3b0");
  shapes.turned(silo, [[radius, low], [radius, top]], 18);
  shapes.color = STEEL;
  shapes.turned(silo, [[radius + 0.5, low - 0.3], [radius + 0.5, low + 0.5]], 18);
  shapes.turned(silo, [[radius + 0.2, top - 0.6], [radius + 0.2, top], [0.01, top + 0.9]], 18);
  // Pipes and things still standing on the roof.
  for (const [x, y, r, up] of [[-1.5, -0.8, 0.7, 3.4], [1.3, -1, 0.5, 4.2], [0.6, 1.2, 0.9, 2.2]]) shapes.turned([silo[0] + x, silo[1] + y], [[r, top], [r, top + up], [0.01, top + up]], 8);
  const face = around(silo, radius);
  shapes.color = rgb("#a9d3e8");
  shapes.newPart();
  spray(shapes, face, [[-3.5, low + 1.4], [-3.5, top - 1.4]], 1.3, 0.1);
  addWord(shapes, face, "SPOON", { at: [-1.35, top - 4.2], wide: 2.7, tall: 2.5, step: [0, -3.3], colors: ["#e4574f", "#f7c65b", "#4f9fd0", "#f7c65b", "#e4574f"] });
}

/** Where barges unloaded: a tower of old timbers in the river, and the long belt up to it. */
function addUnloader(shapes: Shapes) {
  const [x0, y0, x1, y1, deck] = [667.5, 1930.5, 679, 1941.5, 12];
  const xs = [x0, (x0 + x1) / 2, x1];
  const ys = [y0, (y0 + y1) / 2, y1];
  shapes.color = TIMBER;
  shapes.newPart();
  for (const x of xs) for (const y of ys) shapes.beam([x, y, 0], [x, y, deck], 0.9);
  for (const up of [4, 8]) {
    shapes.beam([x0, y1, up], [x1, y1, up], 0.6);
    shapes.beam([x1, y0, up], [x1, y1, up], 0.6);
    shapes.beam([x0, y0, up], [x0, y1, up], 0.6);
  }
  shapes.beam([x0, y1, 0.5], [xs[1], y1, deck], 0.45);
  shapes.beam([x1, y1, 0.5], [xs[1], y1, deck], 0.45);
  shapes.beam([x1, y1, 0.5], [x1, ys[1], deck], 0.45);
  shapes.beam([x1, y0, 0.5], [x1, ys[1], deck], 0.45);
  shapes.prism(box(x0 - 0.5, y0 - 0.5, x1 + 0.5, y1 + 0.5), deck, deck + 0.8);
  shapes.color = STEEL;
  shapes.turned([675, 1933.6], [[2.6, deck + 0.8], [3.1, deck + 1.6], [3.1, deck + 5.4], [1.8, deck + 7], [0.01, deck + 7.2]], 12);
  shapes.color = RUST;
  shapes.prism(box(668.4, 1936.6, 671.8, 1940.4), deck + 0.8, deck + 3.6);

  // The belt, in a frame of zigzags. In life it lines up with our view and looks like
  // a pole, so its low end is swung around to the east.
  const belt = new Axis([705, 1960], [664.5, 1928.5]);
  const up = (t: number) => 0.7 + (t / belt.length) * 23;
  shapes.color = DARK;
  shapes.polygon([belt.at(0, -1, up(0)), belt.at(belt.length, -1, up(belt.length)), belt.at(belt.length, 1, up(belt.length)), belt.at(0, 1, up(0))], true);
  const bays = 15;
  for (let i = 0; i < bays; i++) {
    const [a, b] = [(belt.length * i) / bays, (belt.length * (i + 1)) / bays];
    shapes.color = i < 4 ? rgb("#d9b04e") : TIMBER; // Some of the yellow is still on it.
    shapes.newPart();
    for (const side of [-1.1, 1.1]) {
      for (const rail of [0, 2]) shapes.beam(belt.at(a, side, up(a) + rail), belt.at(b, side, up(b) + rail), 0.45);
      shapes.beam(belt.at(a, side, up(a) + (i % 2 ? 2 : 0)), belt.at(b, side, up(b) + (i % 2 ? 0 : 2)), 0.3);
    }
  }
  shapes.color = TIMBER;
  shapes.newPart();
  shapes.beam(belt.at(belt.length - 2, 0, up(belt.length - 2)), [675, 1934, deck + 7], 0.4);

  // The square landing next to it.
  shapes.color = CONCRETE;
  shapes.prism([[673.4, 1956.4], [682.5, 1952.4], [688.6, 1962.6], [678.6, 1966.8]], 0, 1.6);
  shapes.prism([[673.4, 1956.4], [674.4, 1956], [679.6, 1966.4], [678.6, 1966.8]], 1.6, 2.5);
}

export const concretePlant: Landmark = {
  add(shapes) {
    shapes.ownInk = true;
    addGround(shapes);
    addWalls(shapes);
    addLongWall(shapes);
    addMixer(shapes);
    addTanks(shapes);
    addMiddle(shapes);
    addSilo(shapes);
    addUnloader(shapes);
    shapes.ownInk = false;
  },
  replaces: [{ at: [698, 1817], reach: 14 }],
  clearings: [
    { from: [706, 1795], to: [706, 1890], reach: 17 },
    { from: [700, 1900], to: [722, 2000], reach: 20 },
  ],
};
