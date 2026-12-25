# COTU Online

COTU stands for Center of the Universe. It's an explorable, hand-drawn-looking
Portland you can pan and zoom in a browser.

Live site: https://pjmartinka.github.io/cotu-online/

## Run it on your computer (Windows)

You need [Node.js](https://nodejs.org) 22 or newer. In PowerShell:

```powershell
git clone https://github.com/pjmartinka/cotu-online
cd cotu-online
npm install
npm run dev
```

Then open http://localhost:3000. Press Ctrl+C in PowerShell to stop it.

## Publishing

Every change to the `main` branch is published automatically by
`.github/workflows/deploy.yml`. It takes a minute or two.

## Where things are

| To change | Open |
| --- | --- |
| Named places, and which spots are drawn in full color | `src/map/places.ts` |
| Bridge models | `src/map/sketch/models/bridges.ts` |
| Landmarks with their own look | `src/map/sketch/models/landmarks.ts` |
| The title | `src/components/Logo.tsx` |
| Colors | `src/map/palette.ts` |
| Pencil lines, floors, trees, paper and clouds | `src/map/sketch/shaders.ts` |
| Starting view, tilt, and how flat the perspective looks | `src/map/camera.ts` |
| Where the map data comes from | `src/map/sources.ts` |
| What gets drawn, and in what order | `src/map/layers.ts` |
| Buttons and messages | `src/components/` |

People and events will be added later as their own layers on top of the map.

## How the drawing works

The map library draws flat color for the ground and all the lettering. Our own
layer, in `src/map/sketch/`, does the rest on the visitor's graphics card:

1. `buildTile.ts` turns raw map data into walls, roofs and tree positions. It
   runs in the background so the map doesn't stutter.
2. `SketchLayer.ts` paints those into a hidden picture where every wall and roof
   has its own number.
3. The "paper" step in `shaders.ts` draws a wobbly pencil line wherever that
   number or the ground color changes, then adds crayon strokes, paper grain and
   the clouds.

## Decisions so far

- **One view:** there's no switch between drawn and photo. Aerial photos would
  mean loading a new batch of images with each move, so parks have drawn trees.
- **Places, not a whole city:** the drawing is only finished in the zones in
  `places.ts`, until real events can add their own. Names are for specific
  spots, not big areas.
- **Clouds** cover everything outside the city limits in `cityLimits.json`.
- **Camera:** the map library can't draw a true parallel (axonometric) view, but
  narrowing its field of view to 10 degrees comes very close.
- **Building heights:** many come from OpenStreetMap. Where a height isn't
  recorded, the building is drawn at 5 meters. Floors, windows, wall colors and
  street trees are made up.
- **Bridges:** the 12 over the Willamette are simple models. Spans and towers
  follow the real ones, but roadways sit lower, because the map's ground is flat
  and the ramps have to reach it. Ramps follow `riverBridges.json`, a copy of 13
  crossings from the map data (December 2026). Zoomed far out, and on the
  Columbia, bridges are plain red lines.
- **Landmarks:** buildings use their real color where OpenStreetMap has one. Big
  Pink, the Portland Building, Wells Fargo Center, KOIN Center and Twelve West
  have hand-made walls. The Sandy Jug and the stag sign are models. The jug's
  colors are a guess.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
available under the Open Database License, including `riverBridges.json`. Tiles by
[OpenFreeMap](https://openfreemap.org) and
[OpenMapTiles](https://www.openmaptiles.org/). City limits: Metro Data
Resource Center, by way of the City of Portland's open data. Lettering: Macondo
Swash Caps by John Vargas Beltrán, and Cinzel Decorative by Natanael Gama for the
title. Drawn with [MapLibre](https://maplibre.org).
