# COTU Online

An explorable little digital Portland: a tilted, 3D model of the city you can
pan and zoom in a browser.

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
| Colors | `src/map/palette.ts` |
| Starting view, tilt, and how flat the perspective looks | `src/map/camera.ts` |
| Where the map data and photos come from | `src/map/sources.ts` |
| What gets drawn, and in what order | `src/map/layers.ts` |
| Buttons and messages | `src/components/` |

People and events will be added later as their own layers on top of the map.

## Decisions so far

- **Camera:** the map library can't draw a true parallel (axonometric) view, but
  narrowing its field of view to 10 degrees comes very close, so there's no need
  for a custom 3D engine.
- **Aerial photos:** from the City of Portland's public photo service. The
  state's 2024 photos were tested too, but their tile addresses returned "not
  found". We haven't found written reuse terms for the city service, so check
  with the city before relying on it. Everything else works without it.
- **Building heights:** many come from OpenStreetMap. Where a height isn't
  recorded, the building is drawn at 5 meters.
- **River bridges:** `src/map/riverBridges.json` is a copy of 13 crossings from
  the map data (December 2026), so they can have their own color.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
available under the Open Database License, including `riverBridges.json`. Tiles by
[OpenFreeMap](https://openfreemap.org) and
[OpenMapTiles](https://www.openmaptiles.org/). Aerial photos: City of Portland,
Oregon. Drawn with [MapLibre](https://maplibre.org).
