# COTU Online

The Center of the Universe (Online).
A browser-based Portland, Oregon and a mapped social calendar.

Live site: https://cotu.online/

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

The site is built for cotu.online only. Without that domain in the repository's Pages
settings, it would need `NEXT_PUBLIC_BASE_PATH: /cotu-online` in that file to work at
https://pjmartinka.github.io/cotu-online/.

Friends' characters are saved in their browsers, by address. `src/town/moving.ts`
brings them from the old address to cotu.online, with the help of
`old-address/index.html`. That page has to stay up at
https://pjmartinka.github.io/cotu-move/, from a repository of its own.

## Where things are

| To change | Open |
| --- | --- |
| Named places | `src/map/places.ts` |
| Where the map is clear, and where the clouds start | `src/map/clearArea.json` |
| Bridge colors | `src/map/bridgeColors.ts` |
| Bridge models | `src/map/sketch/models/bridges.ts` |
| Ramps and other roads above the ground | `src/map/raisedRoads.json`, drawn by `src/map/sketch/models/raisedRoads.ts` |
| Where the Vista Bridge runs, and moving what drives on it | `src/map/vistaBend.ts` |
| Landmarks with their own look | One file each in `src/map/sketch/models/`, listed in `landmarks.ts` |
| Buildings that only need different walls | `src/map/sketch/models/plainBuildings.ts` |
| How buildings and trees spring up | `src/map/sketch/Spring.ts` |
| House roofs, and their steepness | `src/map/sketch/roofs.ts` |
| What a tapped building or place shows | `src/map/WhatsHere.ts` and `src/components/PlaceCard.tsx`, and our own names in `src/map/places.ts` |
| The sentences about places | `src/map/blurbs.ts` |
| Which Wikipedia page a place has | `src/map/wikipedia.json` |
| The little marks over places people vouch for | `src/vouches/Emanata.ts` |
| Which places the made-up townspeople vouch for | `src/vouches/vouches.ts` |
| What the search bar finds, and in what order | `src/search/search.ts` |
| The title | `src/components/Logo.tsx` |
| Colors | `src/map/palette.ts` |
| Pencil lines, floors, trees, paper and clouds | `src/map/sketch/shaders.ts` |
| Starting view, tilt, and how flat the perspective looks | `src/map/camera.ts` |
| Where the map data comes from | `src/map/sources.ts` |
| What gets drawn, and in what order | `src/map/layers.ts` |
| What characters can look like | The lists in `src/people/look.ts`, and the drawings in `src/people/draw/` |
| What the character maker offers, and in what order | `src/components/makerTabs.ts` |
| Tapping, throwing, bouncing and swimming | `src/people/play.ts` and `src/people/Hands.ts` |
| The made-up townspeople | `src/people/crew.ts` |
| What people get up to, like kayaking and picnics | `src/people/draw/acts.ts` |
| What two or three people do together, like acroyoga | `src/people/draw/together.ts` |
| Who they do it with, and how often | `src/people/mingle.ts` |
| What the signs people hold up can say | `src/people/draw/placard.ts` |
| How people walk, what they choose to do, and how big they're drawn | `src/people/Crowd.ts` and `src/people/PeopleLayer.ts` |
| Standing on heads, and how easily piles fall | `src/people/piles.ts` |
| Soccer balls, and heading, kicking and juggling them | `src/people/Ball.ts` |
| The cats and the old dog, and where each one hangs around | `src/people/Pet.ts`, and the drawings in `src/people/draw/cat.ts` and `dog.ts` |
| Who knows whom, in words | `src/town/ties.ts` |
| The three menus on the home screen: name card, rose and signpost. New features go in one of them | `src/components/HomeMenus.tsx` |
| The views the coin on the signpost flips through | `src/components/ViewButton.tsx`, and what each does to the map in `look` in `src/map/createMap.ts` |
| The lines between people, and their colors | `src/people/Web.ts` |
| Which places stay bright when the map fades | `src/map/PlacesOfNote.ts`, drawn by `src/map/sketch/Spotlight.ts` |
| Who is out on the map in a big town | `src/town/cast.ts` |
| Speech bubbles | `src/people/SpeechBubbles.ts` |
| Big boats, opening bridges, and who waits for whom | `src/traffic/Drawbridges.ts` |
| PDX, its gates and its made-up planes | `src/traffic/airport.ts` |
| The made-up events | `src/events/events.ts` |
| The rides moving at Oaks Park | `src/traffic/rides.ts` |
| The loaf turning on the bakery roof | `src/traffic/loafSign.ts` |
| The sign turning on top of the Darigold dairy | `src/traffic/darigoldSign.ts` |
| The small finds that open other games | `src/games/GameSigns.ts` |
| Places that calendar events can name | `src/events/calendar.ts` |
| How characters move from the old address to cotu.online | `src/town/moving.ts` and `old-address/index.html` |
| The script inside the Google Sheet | `sheet/town.gs` |
| Buses, trains, boats and planes | `src/traffic/Traffic.ts`, and the drawings in `src/traffic/drawVehicle.ts` |
| Little cars, bikes and walkers: how many, how fast, and who goes first | `src/street/StreetLife.ts`, and the drawings in `src/street/drawStreetLife.ts` |
| Freeway cars and trucks | `src/street/FreewayLife.ts`, and which freeway leads to which in `src/street/FreewayNet.ts` |
| The Portland sign with the stag, and the order it lights up in | `src/traffic/stagSign.ts` |
| The Portland sign on the Schnitz | `src/traffic/schnitzSign.ts`, and its board in `src/map/sketch/models/schnitz.ts` |
| The marquee at Powell's, and what it says | `src/traffic/powellsSign.ts` |
| The water at Keller Fountain, Skidmore Fountain and Pioneer Courthouse Square | `src/traffic/falls.ts` |
| The Montgomery Park sign, and its red light at night | `src/traffic/montgomerySign.ts` |
| The bulbs and the clock on Jackson Tower | `src/traffic/jacksonLights.ts` |
| Weather: the board on the signpost, and what falls on the map | `src/weather/` and `src/components/WeatherSky.tsx` |
| The camera that wanders when nobody touches the map, or follows whatever was tapped | `src/map/IdleCamera.ts` |
| What "About this place" on the signpost says, which lists every data source | `src/components/AboutBox.tsx` |
| Buttons and messages | `src/components/` |
| The picture and words when the link is shared, and the icon | `src/app/`: `opengraph-image.jpg`, `layout.tsx`, `icon.png` (a simpler drawing for browser tabs), `apple-icon.png` and `public/icons/` for home screens |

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

Low outlines of buildings appear when you zoom in past level 13. They spring up to
their real height at 14, trees follow just after, and it all folds away on the way out. `Spring.ts` has the timing. Map squares come in two sets,
simple and detailed, that swap at level 14. `SketchLayer.ts` fetches the other set a
little early and keeps the old one standing until its replacement is ready.

People, vehicles and the Portland sign are flat pictures placed on top. They share
three files in `src/map/`: `View.ts` finds where a spot in town is on the screen,
`PictureSheet.ts` draws each picture once and keeps it, and `Quads.ts` puts them
on the map, behind any buildings in the way.

## How it should feel

Like the best corners of the 2000s web: Club Penguin, Neopets, a buddy list full
of friends, Addicting Games, Twitter and Facebook before the pictures. You wander
around, and what you find feels personal, as if you were the first to notice it.

- **Nothing is forced.** No tours, scores, streaks or nudges to come back. Looking
  around for a minute and leaving is a fine way to use it.
- **Let people find things.** Leave small surprises unlabeled and unannounced. If
  poking at it is enough to work it out, it doesn't need a hint.
- **Everything answers a touch,** and always the same way. A tap pokes. A drag picks
  up, and letting go on the move throws. Anything that looks loose should be loose.
- **Things have weight.** They swing, bounce, splash and roll to a stop, and they
  stay where they land instead of snapping back.
- **There's no wrong move.** Playing around can't break or lose anything, or bother
  anyone else.
- **Somebody made this.** Specific, local and a bit odd beats polished and general.
- **One town, not many rooms,** so friends keep running into each other.

Worth reading:

- [My website is a shifting house next to a river of knowledge](https://thecreativeindependent.com/essays/laurel-schwulst-my-website-is-a-shifting-house-next-to-a-river-of-knowledge-what-could-yours-be/)
  by Laurel Schwulst, on websites as rooms, gardens and puddles.
- [An interview about Windosill](https://www.gamedeveloper.com/game-platforms/interview-windosill-s-smith-on-devising-indie-abstraction)
  with its maker, Patrick Smith: "Discovery is probably the point of the game."
- [We made these sites for kids](https://thehistoryoftheweb.com/we-made-these-sites-for-kids/)
  by Jay Hoffmann, on how players of Neopets and Club Penguin made up games of their own.
- [Twenty questions for Lance Priebe](https://theislandersapp.pages.dev/interview/rocketsnail-on-games-and-worlds),
  a creator of Club Penguin, including why more rooms mean fewer encounters.

## Decisions so far

- **Two views, one drawing:** the coin on the signpost flips between the plain map
  ("View mode") and "Psychogeography", where everybody is out of sight and everything
  fades except places somebody vouches for and places with an event coming up. Their
  buildings turn gold if they were white, and the ground around them keeps its color,
  in small patches with goo stretching between the ones that are close. So does the ground around your own
  rough home area and favorite place, which nobody else sees. It's a nod to Guy
  Debord's cut-up maps of Paris, without the arrows.
- **The web:** a switch on the rose, for either view. It brings people
  back in Psychogeography. A line joins everyone who knows
  each other, colored by how: gold for buddies, blue for school, green for sports,
  orange for work, red for family, neighbors and roommates, purple for dinner and clubs,
  teal for apps and happenstance, and gray for anything else. Your own lines are
  a little thicker than the ones between other people, and all have a pencil's grain.
  Tapping someone picks out their lines.
- **Three menus, one search bar:** the bottom row stays the same however much gets
  added. The rose holds everything about COTU and its people, the signpost everything
  about the map, and the name card everything about your own character. They're meant
  to look a little comic and a little like an illuminated manuscript, with something
  silly in the margin.
- **No photos:** there's no switch between drawn and photo. Aerial photos would
  mean loading a new batch of images with each move, so parks have drawn trees.
- **Where it's clear:** one loose, hand-drawn line around the middle of Portland
  and the Vancouver waterfront, in `src/map/clearArea.json`. Everything inside is
  drawn in full color.
- **Names:** loose neighborhood names from far away, particular spots up close.
- **Clouds** come in torn pieces past that line: stray scraps first, then banks with
  town showing through the gaps, then solid a few kilometers out. Each piece has a
  soft edge. It should never look like one clean outline, or like one even fade.
  They drift slowly through the edge, changing shape as they go, while the edge stays
  put. It's in `clearPicture.ts`, and `cloudFragment` in `shaders.ts`. Searching for something past the line goes to the
  edge of town in its direction, and people who live out there hang around the
  middle of town.
- **Camera:** the map library can't draw a true parallel (axonometric) view, but
  narrowing its field of view to 10 degrees comes very close.
- **Building heights:** many come from OpenStreetMap. Where a height isn't
  recorded, the building is drawn at 5 meters. Floors, windows and most wall
  colors are made up.
- **Trees:** street and park trees are the real ones, about 295,000 of them, from
  the City of Portland's tree inventories (December 2026). Their colors go by
  species, on a good day in October: gold ginkgos, red maples, plum-colored plums.
  The colors are in `foliage.json`, and which species gets which is in
  `scripts/update-trees.mjs`. Sizes are worked out from trunk width. Trees
  in yards and wild woods aren't on the city's list, so those are invented. To
  refresh the list, run `node scripts/update-trees.mjs`.
- **House roofs:** the city's building list gives each building's type and age, but
  not its roof, so `scripts/update-roofs.mjs` guesses: steep gables and some hips
  before 1940, low hips and gables mid-century, steep or flat for new ones. Shops
  and big apartments stay flat. `src/map/sketch/roofs.ts` then fits one or two
  simple roofs to each outline, on the visitor's device. Heights in the map data go
  to the peak, so the walls stop short of that. A height that looks like the tree
  next door or a steeple gets capped. Churches are found by their name on the map
  and get a steep gable. To refresh the list, run `node scripts/update-roofs.mjs`.
- **Small buildings** have finer pencil work than big ones: siding and small
  windows, in `house` in `shaders.ts`.
- **Bridges:** the 12 over the Willamette and I-5 over the Columbia are simple models. Spans and towers
  follow the real ones, but roadways sit lower, because the map's ground is flat
  and the ramps have to reach it. Ramps follow `riverBridges.json`, a copy of 13
  crossings from the map data (December 2026). Zoomed far out, bridges are plain
  lines, and I-205 always is.
- **The bike bridge:** the [Blumenauer Bridge](https://en.wikipedia.org/wiki/Blumenauer_Bridge)
  over the Banfield is the one bridge characters can cross, and most of them get on
  a bike for it. `bikeBridge.ts` says where it is, for both the model and the
  walkers. The little riders and walkers of the street traffic use it too.
  Its deck is about a third wider than life, and it climbs, since the freeway
  here isn't in a gully.
- **Raised roads:** ramps, overpasses and freeway interchanges are listed in
  `raisedRoads.json`: the ramps by Union Station, the tangles at both ends of the Fremont
  Bridge, the west end of the Marquam, the trains' way down at both ends of the Steel
  and Tilikum, both ends of the Morrison, I-5 and
  I-84 by the convention center, US-26 and I-405 in Goose Hollow, and the streets
  that cross I-405 from Naito up to Glisan, the ones that cross I-5 by Broadway and
  Weidler, the MLK viaduct, I-205 at Gateway, 102nd, Killingsworth and Airport Way, and
  the streets over the Banfield (I-84) from 12th to 82nd, and I-5 to Hayden Island with
  the cloverleaf at Marine Drive. Each has a width and a line as
  longitude, latitude and meters up. With a `bridge`, a road takes the place of that
  bridge's made-up ramps on its `from` bank, or on
  the ones its `listedBanks` says. `bridgeEnds.ts` then cuts or stretches every road that
  leads to a bridge so it starts right at the end of the deck and shares its width.
  Without one, it stands by itself. A `modeled` one is drawn by its landmark, and is only
  listed for its height.
  A `painted` one is in its bridge's color. Where buses and trains cross from one to
  another that doesn't quite meet it, `Traffic.ts` eases them up or down.
  Nothing of ours drives on a `freeway`, so buses and trains passing below one don't
  jump up onto it. Two roads can run on top of each other. Piers, walls near the
  ground, shorter trees underneath and the height of buses and trains all follow
  from that line. Lines are the map data's own, and heights are guesses. In life
  I-405 runs in a trench, but the ground here is flat, so the streets over it are
  low humps instead. Where a road comes down to a street, its last 12 meters fade
  into it, without an outline. Something with wheels is only on a road that runs its way, so
  traffic on the streets below stays down there.
- **Plain bridges:** a crossing with no model is a flat line over the water, straight
  from the map data. Once one gets a model, keep it out of those in `layers.ts`
  (`modeled`, or `harbor` for one that should still show from far away).
- **Little traffic:** cars, bikes and walkers are set dressing, and all made up.
  Cars are close to true size, and people about twice as big, or they'd be specks. They only exist around what's on screen, and only once you're
  zoomed in. Stop signs, traffic lights and bikeways are the city's own, from its
  [open data](https://gis-pdx.opendata.arcgis.com/) (December 2026). Cars stop at
  signs, line up at lights, wait for whoever is crossing and leave room for buses.
  Bikes keep to the bikeways, mostly go straight, and may roll through a stop sign
  once it's clear, which is legal in Oregon. Someone stuck for too long fades away. Freeways
  have traffic of their own, below. `src/street/buildRoads.ts` turns the map's roads into lanes and sidewalks,
  and `src/street/StreetNet.ts` joins them at corners. To refresh the signs, run
  `node scripts/update-street-signs.mjs`.
- **Freeway traffic** is apart from the streets, in `src/street/FreewayLife.ts`: one way,
  no stopping, keeping their distance and letting each other in. It shows from a little
  farther out than the street cars. A `freeway` in `raisedRoads.json` can have a `way`:
  `with` when its line is listed in the direction it's driven, or `against`. Cars then
  follow that line exactly. Without one, they follow the map data's lines, at its height.
  Flat freeways come from the map data too. Nothing lists which leads to which:
  `FreewayNet.ts` joins them where one ends or starts on another, at the same height and
  going the same way. So for a new ramp, it's enough that its ends touch the right roads.
  On the Fremont and the Marquam, each deck goes its real way.
- **Drawbridges** open the way the
  [real ones](https://multco.us/info/movable-bridges) do. The Broadway, Burnside
  and Morrison tip up in two halves. The Hawthorne, the [Steel](https://en.wikipedia.org/wiki/Steel_Bridge)
  (its lower deck slides up into the upper one), the
  [Interstate](https://en.wikipedia.org/wiki/Interstate_Bridge) and the railroad
  bridge lift straight up. They only do it for made-up boats: sailboats, the Portland
  Spirit, a sternwheeler, a barge on the Columbia, and a ship with masts that
  shows up a few times a day. Real tugs and barges are also
  [most of what lifts I-5](https://www.interstatebridge.org/media/y05hopo3/chapter-3-02-navigation.pdf).
  Everyone sees the same ones, but they drift ahead of schedule and behind it. Each
  bridge opens a few times an hour, for about a minute. A boat waits while a train
  or bus is on the bridge or close to it. Once a bridge starts to open, buses and
  trains stop short of it, real ones too, and make up the time afterwards.
- **Bridge colors** follow the real paint: [Hawthorne](https://en.wikipedia.org/wiki/Hawthorne_Bridge),
  [St. Johns](https://www.opb.org/news/article/oregon-bridges-green-paint-history),
  [Broadway and Burnside](https://www.oregonlive.com/portland-bridges/2015/09/broadway_bridge_distinctive_re.html),
  [Morrison](https://multco.us/bridges/news/completed-paint-project-honors-history-morrison-bridge-creates-safer-crossing-community)
  and [Ross Island](https://en.wikipedia.org/wiki/Ross_Island_Bridge). Fremont, Marquam,
  Sellwood, the railroad bridge and the Columbia bridges are best guesses.
- **One file per landmark.** It holds the model, the real buildings it replaces, the
  trees to leave out and any special walls (`landmark.ts` explains each). To add one,
  write its file and add it to the end of the list in `landmarks.ts`. The name that
  shows when it's tapped goes in `buildings` in `src/map/places.ts`.
- **Landmarks:** buildings use their real color where OpenStreetMap has one. Big
  Pink, the Portland Building, Wells Fargo Center and KOIN Center
  have hand-made walls. The Sandy Jug and Pittock Mansion are models, both bigger
  than life. So are the Duckworth dock, the rose gardens at Ladd's (the pattern of
  beds is simplified), the rose from the app icon on the lawn of Ladd's Circle and
  the headstones at Lone Fir, which are both made up. A few
  street trees are left out where they would hide a model. The duck is not real.
  Providence Park, the Moda Center, the Coliseum, the grain silos, OMSI and its
  submarine, the Washington Park rose beds, the playing fields and the tram's
  towers are models too, and so are the roofs around the courthouse
  (`courthouse.ts`). The federal building's solar roof is tipped up more than in
  life. Union Station and its platforms (`unionStation.ts`) and the maritime museum's
  sternwheeler (`museumShip.ts`) are models as well. The building at 220 NW 2nd has a lens and
  a red light (`droidBuilding.ts`) that only its nickname can explain. The green water
  tanks (`waterTowers.ts`) are in St. Johns and by Beach School. The map data doesn't
  have the second one, so its spot comes from an aerial photo, right to about 10
  meters. Paul Bunyan (`bunyan.ts`) is over twice his real 31 feet, and faces south
  here. In life [he looks north](https://npgallery.nps.gov/NRHP/GetAsset/NRHP/08001393_text),
  and we'd only see his back. Twelve West and 11W (`twelveWest.ts`) are models with
  their own massing. Twelve West's wind turbines have come down in life, but keep
  spinning here. Bonneville Power, the
  [State Office Building](https://en.wikipedia.org/wiki/Portland_State_Office_Building)
  with its dome of ribs, and the printers' wall of giant color chips by the freeway
  are in `lloyd.ts`. Models get rows of windows from `windowKinds` in `Shapes.ts`. Courthouse, South Waterfront and hospital
  buildings get their walls from the `facades` list. The hill under the hospital
  is missing, since the ground is flat, so the buildings up there are taller.
- **The Schnitz and its neighbors:** 1000 Broadway (`broadwayTower.ts`), the church
  and theaters across Main Street (`newmark.ts`) and the Schnitz (`schnitz.ts`) stand
  on one shared line along Main Street. The tall Portland sign is about 35 meters,
  where the [real one](https://en.wikipedia.org/wiki/Arlene_Schnitzer_Concert_Hall) is
  20. The model has its board, and `src/traffic/schnitzSign.ts` draws the lit face on
  top. The order it lights up in and its neon color are guesses. PacWest Center, two
  blocks south, is 98 meters here instead of 127, because it would hide the sign. The
  bell tower is stouter and a bit taller than life, and the dome is bigger.
- **Pioneer Courthouse and Pioneer Place** (`pioneer.ts`): placed from the map data and
  the city's 2024 aerial photo. The cupola, the glass pyramid and the glass dome are
  taller than life, so they show from farther out. Heights are guessed from pictures.
- **Pioneer Courthouse Square** (`courthouseSquare.ts`): laid out from the city's 2012 and
  2024 aerial photos. In life the block slopes. Here the corner by Broadway and Yamhill is a
  low terrace, which the steps climb to, and there are 7 of them, not two dozen. People
  sometimes sit there (`seats`), and `terraceAt` gives the height to stand at. Heights are
  guessed, which columns are broken and where the toppled one lies are made up, and "Allow
  Me" is half again life size. The Weather Machine always shows its sun. The real one only
  does at noon, and only if it will be clear. Two office buildings toward the river are
  drawn at about 60% of their height, or they would hide the steps.
- **Mill Ends Park** (`millEnds.ts`): two feet across, as in life, so it's about 6 pixels wide
  at the closest zoom. Peter wants it that way, so don't enlarge it. There's a leprechaun.
  It sits on the map data's single line for Naito, about 3 meters toward the river from its
  real spot in the median, so cars go by on both sides.
- **Portland Art Museum** (`artMuseum.ts`): the red brick front, the old Masonic temple
  and the frosted glass [Rothko Pavilion](https://en.wikipedia.org/wiki/Rothko_Pavilion)
  between them, on the same line along Main Street. The pavilion is newer than most
  aerial photos. Heights are guessed from pictures, and the pavilion is a bit taller
  than life so it shows above the bricks.
- **Fireboat dock** (`fireboatDock.ts`) and **Vera Katz** (`veraKatz.ts`), north of the
  Hawthorne Bridge: the dock, its ramp and its piles are traced from aerial photos. The
  red boats are made up. The statue is over five times life size, and turned a little to
  the south so we can see her face. Statues of people are made with `figure.ts`.
- **Audrey McCall Beach and the swimming dock** (`mccallBeach.ts`), just south of the
  Hawthorne Bridge: the sand is about twice its real width. The towels and umbrella are
  made up.
- **The Marquam's two decks** stay stacked where they curve along the east bank. Their
  lines are from the map data and end with "east bank" in `raisedRoads.json`. Heights are
  guesses, kept high enough to clear the Hawthorne's ramps.
- **Tree Farm** (`treeFarm.ts`), **Fair-Haired Dumbbell** (`dumbbell.ts`) and **Revolution
  Hall** (`revolutionHall.ts`): only the walls that face us have trees, paint and windows.
  The Dumbbell tapers more than in life, and its rings of agate are ours, not the real
  mural. The roof bar's umbrellas and lights are made up, and so are the dogs on the field
  next door, who are in `src/people/Pet.ts`.
- **The harbor wall** (`harborWall.ts`), along Waterfront Park from the Steel Bridge to the
  Bowl: the map's ground is level with the river, so the wall goes down below zero instead
  of the park going up. From above it looks the same, and nothing in the park has to move.
  It follows the edge of the water in the map data. Its height is a guess, `RIVER`, and
  things tied up right against it start from there.
- **Salmon Street Springs** (`salmonSprings.ts`): the steps go below zero too. The water is
  in `src/traffic/fountain.ts`, runs all year, and shoots higher than in life.
- **The Mount Tabor gatehouses** (`taborReservoirs.ts`): on their real outlines, a bit taller
  than life, with fewer and bigger teeth on top. Only Reservoir 5's and the east one at
  Reservoir 6 are drawn from a picture. The other two are guesses in the same style.
- **The bench** (`bench.ts`), on the lawn between those reservoirs: twice life size and still
  very small. It has no name or label on purpose, and nobody stops to do anything near it
  (`byTheBench`, used in `Crowd.ts`).
- **The Laurelhurst Theater** (`laurelhurstTheater.ts`): the sign is about half again its
  real size. Its faces are in `src/traffic/laurelhurstSign.ts`, painted by day and lit from
  sunset to sunrise, in the neon colors from
  [photos](https://commons.wikimedia.org/wiki/Category:Marquees_(signage)_in_Portland,_Oregon).
  The fan folding up and opening again every 24 seconds is ours. Peter picked the movies.
- **The Hollywood Theatre** (`hollywoodTheatre.ts`) and **the Bagdad** (`bagdadTheater.ts`): in
  life both show their fronts to the north, where we can't see them, so we cheat. The
  Hollywood's tower has the same face on its back, turned a little toward us, and its tall
  sign stands about 12 meters farther down Sandy, or the tower would hide it. The Bagdad's
  blade is turned around, and its marquee hangs about 2 meters too high. Both marquees have
  a board that faces south. Towers and signs are about half again life size. Layouts are
  from the city's outlines and aerial photos, and heights are guesses. Colors are from older
  photos ([Hollywood](https://commons.wikimedia.org/wiki/File:Hollywood_Theater_-_Portland_Oregon.jpg),
  [Bagdad](https://commons.wikimedia.org/wiki/File:BagdadTheatre.jpg)), and the Hollywood's
  2015 marquee is from a written description. Sign faces are in `src/traffic/hollywoodSign.ts`
  and `bagdadSign.ts`, with what all three theaters share in `neon.ts`. The movies are made
  up: change `SHOWING`.
- **The old concrete plant** (`concretePlant.ts`), at the top of the Springwater Corridor:
  the map data only has its long low building, so the rest is laid out from aerial photos,
  with heights judged from a picture. The silo by the path is fatter than life, and the
  long belt in the river is swung to the east, because in life it lines up with our view
  and looks like a pole. All the graffiti is made up. Don't copy real tags.
- **Powell's** (`powells.ts`): the marquee on the corner of 10th is about half again its real
  size, with faces in `src/traffic/powellsSign.ts`. What it says is made up; change `SHOWING`
  there. Layouts of this and the next three are from the map data, the city's outlines and
  aerial photos. No street photos were at hand, so colors, windows and the look of the sign are
  from written descriptions and memory, and most heights are guesses.
- **The Crystal Ballroom** (`crystalBallroom.ts`): the arched windows face north in life, so the
  back wall has a copy of them. The dancers are ours. The shops behind it are drawn at 6 meters,
  not 15, to keep the windows in view.
- **The Armory** (`armory.ts`): the turrets on 10th are about twice as stout as life. The Henry, the
  condos next door, is drawn at 16 meters instead of 51, or it would hide the roof.
- **The Weinhard Brewhouse** (`brewhouse.ts`): the smokestack is 45 meters. In life it's 29, and the
  brewhouse would hide it from here.
- **Franklin High School** (`franklin.ts`): on its real outlines, with heights guessed from an
  aerial picture. The clock tower is about half again as tall as in life, and the statue of
  Ben Franklin twice as big. The front door with the columns is on the far side, so we only
  see the one by the lawn. `replaces` lists the school several times, because the edge of a
  map square cuts its outline into pieces.
- **Jackson Tower** (`jacksonTower.ts`): on its real outline. The clock and the part it's on
  are about a third bigger than life. `src/traffic/jacksonLights.ts` draws the light bulbs,
  from sunset to sunrise, and the hands, which keep Portland time. The ledges
  [really have bulbs](https://npgallery.nps.gov/NRHP/GetAsset/NRHP/96000995_text). The ones up
  the corners are a guess. The block just south of it is drawn at 17 to 29 meters instead of
  40 to 59, because it would hide all but the clock.
- **The Old Church** (`oldChurch.ts`): on the city's outline of it, with heights guessed from
  photos. The spire is a few meters taller than life.
- **The Commonwealth Building** (`commonwealth.ts`), which opened as the Equitable Building: the
  north end of the top floor really is open to the sky. What's on the roof is simplified.
- **Central Library** (`centralLibrary.ts`): its outline and the roof garden are from the map
  data and aerial photos, and its heights are guessed from photos. The map data says 11 meters,
  which is too low. The plants out front are simplified.
- **Keller Fountain** (`kellerFountain.ts`): laid out from map data and aerial photos, with the
  heights judged from pictures. In life the top is level with Fourth and the pool is below
  Third. The map's ground is flat, so here the pool is on the ground and everything else
  rises from it, about half again as tall as life. The moving water is in
  `src/traffic/falls.ts`. Now and then someone passing by walks up the bank to the top
  (`climbFountain` in `Crowd.ts`), and anyone thrown there lands on it, since `ledgeAt` says
  how high it is. Trees on the near side are left out.
- **New Market Theater and Skidmore Fountain** (`newMarket.ts`): the theater, the building next
  door and the line of iron arches stand where the map data and aerial photos have them.
  We had no picture of the front on First, so its windows and colors are guesses, and so are
  the heights. The arches are about half again as tall as life, and the fountain about one
  and a half times as wide and over twice as tall, to show the two figures holding it up. It
  also stands a meter and a half east of its real spot, out of the way of people walking by.
  What drips from it is in `src/traffic/falls.ts`.
- **The Vista Bridge** (`vistaBridge.ts`): in life it points almost straight at us, which
  would hide the arch. Here it runs about 33 degrees off its real line, straight on from
  Vista Avenue, and curves back to the real street at the south end. `vistaBend.ts` moves
  the cars and buses over with it. Hills hold up both ends in life, and here long ramps do,
  so it's 25 meters up instead of about 37. Columns and arch follow its
  [National Register papers](https://npgallery.nps.gov/AssetDetail/NRIS/84003093), and
  the lamps are bigger than life. On purpose, nobody walks or stops on it, its card has no
  Wikipedia link, and there are no jokes about it.
- **The Grotto** (`grotto.ts`): in life the cliff is south of the plaza and faces north, so
  we'd only see the back of it. Here it's turned around and stands on the plaza's north side,
  with the elevator and the glass chapel moved along with it. The plaza and the Chapel of Mary
  are where they belong, though the chapel's tower is partly a guess. The rest of the gardens
  aren't drawn. The cave is bigger than life and the Pietà about twice life size. The cliff
  is 32 meters here and [34 in life](https://en.wikipedia.org/wiki/The_Grotto_(Portland,_Oregon)).
- **KGW** (`kgw.ts`), on SW Jefferson: laid out from aerial photos. The station's FCC license
  has the roof at 10 meters and the top of the mast at 33. Here they're 12 and 41, mostly so
  the windows show under their hoods. The sign out front is about twice life size. The back
  and the east side are simplified.
- **Congregation Shaarie Torah** (`shaarieTorah.ts`), in Northwest: on its real outline, with
  heights guessed from an aerial picture. The concrete frame spreads its feet a little wider
  than in life, and a few trees are left out so the ribbed walls show.
- **Lan Su Chinese Garden** (`lanSu.ts`), in Old Town: every hall, pavilion and covered walk
  stands where the map data and aerial photos have it. Heights are guesses. The roof corners
  curl up more than in life, the teahouse is a bit taller, and the rocks by the lake are
  bigger. The planting is made up, and the trees inside the walls and along Everett are left
  out, since they'd hide it all.
- **Portland Japanese Garden** (`japaneseGarden.ts`): the 1980 Pavilion, its raked gravel, and
  [Kengo Kuma's village](https://www.architecturalrecord.com/articles/12872-portland-japanese-garden-cultural-village-by-kengo-kuma-associates),
  on their real outlines. Heights are guesses, and the Pavilion's roof is taller than in life.
  The castle wall's spot is a guess too. The map data has no woods inside the garden, so its
  firs are `planted`, and only where they don't hide a building. Any landmark can do that.
- **Kennedy School** (`kennedySchool.ts`), in Concordia: laid out from aerial photos, with guessed
  heights. The courtyard umbrellas and the chimney are bigger than life. The arched front on 33rd
  faces away from the map's camera, and the soaking pool's exact spot is a guess.
- **Voices of Remembrance** (`toriiGates.ts`), the five torii gates at the Expo Center MAX station.
  It's a memorial to the Japanese Americans held at the Expo Center in 1942, so keep it life
  size and quiet, with no jokes on its card. Nobody stops to do things near it (`hushed` in
  `Crowd.ts`). The spots come from aerial photos up to 2022. TriMet later took the gates down to
  restore them, planning to have them back in 2025; we couldn't confirm that they are.
- **Fort Vancouver** (`fortVancouver.ts`): every building that has been put back up is on its
  real outline, and is measured along the north wall from the tower. Heights are judged from
  a picture. The wall of posts and the tower are taller than life, and there are fewer, fatter
  posts. The flag is a guess at the Hudson's Bay Company's. The garden's beds are simplified.
- **Salmon Run Bell Tower** (`salmonTower.ts`), in Esther Short Park: on its real outline but
  about 1.7 times its real 69 feet, with bigger salmon. The map data has the hotel to the
  south at 26 meters, and it's drawn at 18 so the falls at the foot of the tower show.
- **Grant Street Pier** (`grantStreetPier.ts`): traced from aerial photos. The cables run like
  [the real ones](https://www.structuremag.org/article/reclaiming-the-waterfront/): four to
  each side of the deck, and two sets of four back to blocks on shore. The deck is level with
  the ground, so people can walk on it, and its edges go below zero like the harbor wall. How
  far the mast leans is a guess.
- **The Nite Hawk** (`niteHawk.ts`), on Interstate: the diner is on its real outline. The sign
  is about half again life size, with the head and beak bigger still. It stands where
  aerial photos have it, and its heights are guessed from a picture. The letters are in
  `lettering.ts`, which any model can use.
- **First Presbyterian Church** (`firstPresbyterian.ts`): on its real outline, with the garden
  over its parking garage. The spire is about 10 meters taller than in life, and stouter.
- **Congregation Beth Israel** (`bethIsrael.ts`): the synagogue, and its school across the
  courtyard. The dome and entrance towers are a little taller than in life, and the other
  heights are guessed from a picture. The trees in front of it are left out, and the
  apartments across Flanders are drawn 20 meters tall instead of 48, or they'd hide it.
- **Peninsula Park** (`peninsulaPark.ts`): the sunken rose garden, its fountain and its
  bandstand, laid out from map data and aerial photos. One quarter is described and
  mirrored to the others. The floor goes below zero, like the harbor wall. There are far
  fewer roses than in life, each much bigger, and their colors, the heights and the
  fountain's spray (`src/traffic/fountain.ts`) are guesses. The big trees on the south side
  are left out, since they'd hide the roses.
- **Montgomery Park** (`montgomeryPark.ts`): the walls and sign are where aerial photos
  have them. The sign faces east, as in life, so we see it at an angle. Its letters are
  about 10 meters tall, twice the real ones so they can be read, and go red when the sun is
  down, worked out from the clock. Heights are guessed from a picture.
- **Darigold** (`darigold.ts`), on SE 6th: plain blocks on their outlines from an aerial photo,
  with heights guessed from a picture. The round sign on the tower is about twice life size,
  and its lettering and speed are guesses. The concrete tower next door is from when this
  was the Dairy Cooperative.
- **Oaks Park** (`oaksPark.ts`): the coaster, AtmosFEAR and the Ferris wheel are all
  about a quarter bigger than life. They stand where the map data has them, except that
  the Ferris wheel's spot is worked out from an aerial picture. In life the wheel is almost
  edge-on to our camera, so it's turned to face it. The coaster keeps
  [the real one's](https://en.wikipedia.org/wiki/Adrenaline_Peak) tower, drop, loop and
  roll, but the track between them is made up. What moves is in `src/traffic/rides.ts`.
- **MLK viaduct** (`viaduct.ts`): the railings, planters and two pairs of spires follow
  its two roads in `raisedRoads.json`. The spires stand where aerial photos show them,
  but rise well over life size so they can be spotted.
- **The tram and the swifts** move, in `src/traffic/SkyLayer.ts`. The two cars,
  [Jean and Walt](https://en.wikipedia.org/wiki/Portland_Aerial_Tram), trade
  places all day. The swifts are never gone for long: as they pour down Chapman
  School's chimney, they come up out of the one at Holy Trinity, and back again.
  In life they come in September, and
  [left Chapman in 2024](https://www.opb.org/article/2024/09/19/vauxs-swifts-chapman-elementary/).
- **The Portland sign** is a cartoon of the real one, and about half again its real
  size. Each word gets its green outline in turn, then all the bulbs come on, as
  [described here](https://pnwphotoblog.com/goodbye-made-in-oregon-sign-2/). The
  timing is a guess. The stag's nose is red in December.

## On a phone's home screen

People with a character see one tip, on phones only, about adding the site to
their home screen. On Android it's a button when Chrome allows that. On an iPhone
the home screen version can't see what Safari saved, so for an hour after the tip
shows, the character and the invite also sit in cookies, which iOS 17.2 and later
[copies over](https://webkit.org/?p=14787). While they last, those cookies go to
GitHub Pages with every request. Not yet tried on a real iPhone.

## Traffic and weather

- **Weather** comes straight from [Open-Meteo](https://open-meteo.com/) to each
  visitor's browser, when the page opens and every 15 minutes after.
- **Buses, MAX and planes** are live for people with an invite. Their feeds can't
  be read by a web page, so the script in the Google Sheet asks TriMet and
  [adsb.lol](https://www.adsb.lol/), and everyone's map shares its answer. Live
  buses and trains have an amber sign up close, saying where they're going.
- **Everyone else sees made-up ones** following real routes in
  `src/traffic/routes.json`. A map that has had real buses and trains never mixes
  in made-up ones. Planes are the exception: adsb.lol only answers so many times a
  day, so made-up ones often fill in. To refresh the routes, run
  `node scripts/update-routes.mjs`.
- **Tapping a bus or train** shows its line and route. The names are TriMet's own,
  in `src/traffic/lineNames.json`.
- **Events close together** huddle in a loose clump, without their names, and spring
  apart as you zoom in. Tapping a clump zooms in until each has room. The springs are
  in `src/events/EventMarkers.ts`.
- **Building names** stay off the map until someone taps the building. Shops and
  cafes from the map data show theirs up close, but landmarks with a look of their
  own never do. Only neighborhoods get big names.
- **Buildings with several businesses** list all of them when tapped. The building
  goes by its own name if we or the map data have one, and otherwise by its street
  address, so an office tower isn't named after the coffee shop downstairs.
  Addresses come from the city's building list, without houses, and are refreshed
  with `node scripts/update-buildings.mjs`.
- **Websites and blurbs:** a place's card shows a sentence if we wrote one, its website
  and its Wikipedia page. Websites are
  matched by name and distance from [Overture Maps](https://overturemaps.org/) (December
  2026), which covers about six in ten places. Nobody has opened each one, so expect some dead
  ones. Offices, banks, dentists and hairdressers are left out. To refresh them, run
  `node scripts/update-links.mjs`. Put a wrong one right in `CORRECTED` in that script.
- **Boats are always made up.** The free ship feeds are closing or need a contact
  address sent along.
- **Size:** up close, buses and trains are to scale with the little cars. Farther out
  they stay big enough to see, like people. Boats and flying planes are larger than life.

## Characters and events

- **Two towns:** visitors without an invite see made-up people and events. The
  invite link opens the real town, kept in a Google Sheet. See "The shared town".
- **No sign-in.** Each browser remembers its character and a key that proves it's
  theirs. "Use on another device", in the character maker, makes a private link
  that carries the key along. The link on the Sheet's Invite link tab also works
  for anyone, with a list to tap yourself in, so keep it for people who lost theirs.
- **Who knows whom:** tap anyone, and a line says how you're connected, like "Bo
  knows Ana from soccer". Tap the line to see more, or to say you know them too.
- **People you haven't met** are drawn a bit smaller, unless you're both going to
  the same event. Up to 40 people are out at once. Past that, your friends always
  are, and everyone else takes turns by the day. Search finds everybody.
- **What stays with friends:** where someone lives is only passed on once both
  people say they know each other, or the Sheet says so. Vouches reach friends and
  their friends. Lines between two other people only show if one of them is your
  friend, and never what they typed about it. The script decides this, so nothing
  else ever leaves the Sheet.
- **Neighbors:** made-up people fill the real town until 12 friends are in it.
- **Home stays private.** The spot someone taps is swapped at once for a random
  one nearby, and the original is never saved.
- **Style:** big heads, bean bodies and noodle arms, like Miis or Club Penguin.
  Realistic proportions looked creepy.
- **Roaming:** people walk the real streets from the map data and go wherever they
  like, drifting loosely toward the middle of town. Now and then someone takes a
  balloon farther off, partly because bridges aren't walkable yet. That's the only
  time balloons come out.
- **Things to do** depend on where someone is: boats on the water, bikes on the
  street, picnics on the grass, and guitars or headstands anywhere.
- **Going to an event:** open one and tap "I'm going". Its mark is a
  gray "?" until someone does, then a gold "?", and a gold "!" once you're going. Opening it also pops whoever
  is going into place around its sign. If hardly anyone is, a neighbor or two
  stands in. Real plans are kept on the Sheet's Going tab, and plans for made-up
  events only in that browser.
- **Vouching:** tap a building or place, then "Vouch" for anything in it. Up close,
  vouched places give off a small mark that goes with what they are, like steam
  for food or notes for music. Tap one and whoever vouches for it pops up. There
  are no counts or rankings. Vouches are kept on the Sheet's Vouches tab, or only
  in that browser for visitors without an invite. Made-up people only vouch in the
  made-up town, so a friend's word is always a friend's.
- **Events come from the calendar,** and can only be changed there. The real town
  shows the next six weeks of a shared Google Calendar. An event gets a sign if it
  has an address, or names a place listed in `src/events/calendar.ts`. The rest
  are only in the What's on list.
- **Several events at one spot** share a sign with a count, and tapping it lists
  them. Of a repeating event, only the next one is shown, with the dates after it.
- **Events under the clouds** get a sign in the fog, just past the edge of town in
  their direction. See `src/events/faraway.ts`.
- **Made-up events:** they always have dates coming up, and one is always on now.
- **Looks** are saved as a short list of numbers, each one a position in a list.
  So new hairstyles, hats and so on always go at the end of their list, or
  everyone's character would change.
- **Hiding:** people disappear behind buildings and trees that are in front of
  them. Your own character shows through faintly, so you can find yourself.
- **Playing:** tap someone and they hop, tap a lot and they fall over dizzy. Drag
  to pick them up, and let go while moving to throw them. In water they splash,
  then swim to shore or find a boat. They stay around wherever they land. Only the
  person doing it sees it.
- **Soccer balls:** there's one at Wallace Park and one on the field at Providence
  Park. Tap, carry and throw them the same way. Someone with a ball flying at them
  tries to head or kick it, to whoever is close by or back where it came from. One
  time in five it goes wrong. A ball goes home after two minutes alone.
- **Piles:** let go of someone gently over another person's head and they stand on
  it. Piles sway more with every person, and landing off center tips them. Left
  alone, they come down after about a minute. See `src/people/piles.ts`.
- **Search** finds places, streets, addresses and people, all on the visitor's own
  device, so nobody else learns what they typed. The names come from the map data,
  and are refreshed with `node scripts/update-search.mjs`. An address lands about
  where its number falls along the block, usually within 100 meters, going by the
  city's street list. That's refreshed with `node scripts/update-addresses.mjs`. There are no zoom buttons: pinch,
  scroll, or press + and - on a keyboard.
- **Speech bubbles:** tap your own character, or "Thoughts" on your name card,
  to give them something to say. The pencil beside it opens the character maker. It pops up for a few seconds whenever anyone gets close, one person at a
  time. In the real town it's kept in the People tab, in the Says column.
- **Size:** people are drawn many times larger than life, or they'd be specks.
- **Reduced motion:** for visitors whose device asks for less movement, people
  stand still, the rain hangs still, and the camera doesn't wander.

## The shared town

Everyone's characters live in a Google Sheet. A small script inside it,
`sheet/town.gs`, passes them to the website and reads the shared calendar. The
"Request a feature" board on the signpost adds to its Feature requests tab, "I'm going" to its Going
tab, and "Vouch" to its Vouches tab, for anyone with an invite. It
runs as the Sheet's owner, and is only allowed to use that Sheet, to read (never
change) calendars, and to fetch the live traffic.

To set one up:

1. Make a new Google Sheet, then open Extensions, Apps Script.
2. Paste in `sheet/town.gs`, and check that the calendar's name at the top is yours.
3. In Project Settings, turn on "Show appsscript.json", and paste
   `sheet/appsscript.json` over it.
4. Run `setUp` and allow what it asks for.
5. Choose Deploy, New deployment, Web app, and copy its link.
6. Paste that into the Sheet's Invite link tab. It answers with the link for friends.

7. For live buses and MAX, get a free [TriMet app
   ID](https://developer.trimet.org/appid/registration/) and paste it into the same
   tab. Planes don't need one.

The invite link holds the script's address and a secret word, so neither is in
this public code. Changing the word in the Sheet turns the old link off. After
changing the script, choose Deploy, Manage deployments, Edit, New version, so the
link stays the same.

Everyone in town can also make their own invite link, which works for ten people
or two weeks. The Sheet has two tabs for all this:

- **Connections:** who knows whom, one pair to a row, with a word for how. The word
  belongs to that pair alone, so "school" can be a different school in every row.
  The same pair can have a few rows for a few words. "don't know each other" and
  "keep apart" work as words too, and the second one hides two people from each other
  until the row is deleted. Newcomers pick from a few words listed in
  `sheet/town.gs`, and a word someone typed comes up for others once two pairs use it.
- **Invites:** every link and who made it. Writing anything under Stop turns off
  that person's invites.

Old pages keep working with a new script, and new pages with an old one, but the
connections only show up once both are new. Once most people have something in the
Key column of the People tab, the secret word can be changed, and nobody with a
key will notice.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
available under the Open Database License, including `riverBridges.json`. Tiles by
[OpenFreeMap](https://openfreemap.org) and
[OpenMapTiles](https://www.openmaptiles.org/). City limits: Metro Data
Resource Center, by way of the City of Portland's open data. House numbers,
trees, stop signs, traffic lights and bikeways: City of
Portland open data (public domain). Weather: [Open-Meteo](https://open-meteo.com/)
(CC BY 4.0). Live buses and trains: [TriMet](https://developer.trimet.org/). Live
planes: [adsb.lol](https://www.adsb.lol/) (ODbL). Lettering: Macondo
Swash Caps by John Vargas Beltrán, and Cinzel Decorative by Natanael Gama for the
title. Drawn with [MapLibre](https://maplibre.org).
