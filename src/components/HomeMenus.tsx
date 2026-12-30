import { type ReactNode, useState } from "react";
import type { TownEvent } from "../events/events";
import type { MapView } from "../map/createMap";
import type { Person } from "../people/crew";
import { type Weather, skyName } from "../weather/weather";
import { PersonPicture } from "./PersonPicture";
import { Rose } from "./Rose";
import { ViewButton } from "./ViewButton";
import { SkyPicture } from "./WeatherSky";
import "./HomeMenus.css";

// The three menus on the home screen: your name card for your character, the rose
// for everyone in COTU, and the signpost for the map. New features go in one of them.

export type Menu = "card" | "rose" | "sign";
/** Which events: those with someone going, or those without, like the gold and gray marks on the map. */
export type Mood = "gold" | "gray";

type MenuProps = { open: boolean; onToggle: () => void };

/** A small painted square, like the first letter of a page in an old manuscript. */
const Tile = ({ color, children }: { color: "blue" | "red" | "green" | "gray"; children: ReactNode }) => <span className="tile" data-color={color}>{children}</span>;

const icon = (d: string) => <svg className="tile-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const BUBBLE = icon("M12 4c5 0 8.800 2.700 8.800 6.600S17 17.200 12 17.200c-.9 0-1.800-.1-2.700-.3L5 20l.8-4.400c-1.600-1.200-2.600-2.900-2.600-5C3.200 6.700 7 4 12 4zM8 10.700h.01M12 10.700h.01M16 10.700h.01");
const KEY = icon("M8 8.500a4 4 0 1 0 .01 0zM11 15.500l8.500-8.500M16 10.500l2.800 2.800M8 12.400h.01");
const FRIEND = icon("M9 4.500a3.800 3.800 0 1 0 .01 0zM2.800 20c.5-4 2.900-6 6.200-6s5.700 2 6.200 6M18.500 7.500v6.500M15.200 10.800h6.600");

/** What monks drew when nobody was looking: a gentleman in a bathtub, towed by a goose. */
const Margin = () => (
  <svg className="margin" viewBox="0 0 220 72" aria-hidden="true">
    <path className="flourish" d="M4 62c18 8 22-14 8-14-9 0-8 13 2 12M216 14c-14-12-26 2-16 8 8 4 13-7 5-9M206 22c10 14-2 26 4 42M62 6C78-4 92 12 78 14c-7 1-7-8-1-8" />
    <path className="blue" d="M30 62q8-6 16 0t16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0v6H30z" />
    <path className="green" d="M62 8c-10-5-16 3-28-1 4 4 3 7 0 11 12 3 18-5 28-1z" />
    <path className="red" d="M59 7h7l2 20H57zM50 27q12-4 25 0l-1 3H51z" />
    <path className="bare" d="M54 30h17q3 9-3 13l8 5 16-5 2 4-17 8H50q-3-10 6-12-4-6-2-13z" />
    <path d="M66 35h.01M71 36l4 3-5 1M65 41l4 .5" />
    <path className="white" d="M36 47h52q2 15-11 17H49Q35 62 36 47zM32 46q29 4 60 0" />
    <path className="wood" d="M46 64l-4 5M80 64l4 5" />
    <path d="M94 45q24 9 48 4" />
    <path className="white" d="M138 50q14-9 26-1c6 0 5-14 8-21 2-5 11-5 11 1-1 8-4 32-17 34-14 2-26-3-28-13z" />
    <path className="red" d="M182 27l12 3-12 3z" />
    <path className="green" d="M147 50q-1-14-14-20 4 14 2 18 4 6 12 2z" />
    <path d="M177 28h.01M171 40q4 3 9 1" />
  </svg>
);

const WEB = icon("M12 2v20M3.300 7l17.400 10M20.700 7L3.300 17M12 8.600q1.200 1.700 3 1.700-1 1.700 0 3.400-1.800 0-3 1.700-1.200-1.700-3-1.700 1-1.700 0-3.400 1.800 0 3-1.700zM12 4.500q2.300 3.500 6.500 3.750-2 3.750 0 7.500-4.200.250-6.500 3.750-2.300-3.500-6.500-3.750 2-3.750 0-7.500 4.200-.250 6.500-3.750z");

const BULB = icon("M9 17c0-2.400-3.400-3.600-3.400-7.600a6.400 6.400 0 0 1 12.800 0c0 4-3.400 5.200-3.400 7.600zM9.600 20.500h4.800");

type CardProps = MenuProps & {
  me: Person;
  onMaker: (tab: "Body" | "Hat") => void;
  onSay: () => void;
  onMove: () => void;
  /** Missing without an invite. */
  onElsewhere?: () => void;
  /** For a device that thinks it belongs to someone else. */
  onNotMe?: () => void;
};

/** Your name and face, with everything about your own character folded up behind it. */
export function NameCard({ me, open, onToggle, onMaker, onSay, onMove, onElsewhere, onNotMe }: CardProps) {
  const [settings, setSettings] = useState(false);
  return (
    <div className="name-card" data-open={open || undefined}>
      <button type="button" className="portrait" aria-expanded={open} aria-controls="card-menu" onClick={onToggle}>
        <PersonPicture look={me.look} width={56} height={58} crop="head" />
        <span>{me.name}</span>
      </button>
      <div id="card-menu" className="card-menu">
        <div className="card-roll">
          <div className="card-window">
            <div className="card-paper">
              <button type="button" onClick={() => onMaker("Body")}>
                <Tile color="blue"><PersonPicture look={me.look} width={42} height={42} crop="face" /></Tile>
                <span>Look</span>
              </button>
              <button type="button" onClick={() => onMaker("Hat")}>
                <Tile color="red"><PersonPicture look={me.look} width={42} height={42} crop="chest" /></Tile>
                <span>Garb</span>
              </button>
              <button type="button" onClick={onSay}>
                <Tile color="green">{BUBBLE}</Tile>
                <span>Thoughts</span>
              </button>
              <button type="button" aria-expanded={settings} onClick={() => setSettings(!settings)}>
                <Tile color="gray">{KEY}</Tile>
                <span>Settings</span>
              </button>
              {settings && (
                <div className="card-settings">
                  <button type="button" onClick={onMove}>Move my spots</button>
                  {onElsewhere && <button type="button" onClick={onElsewhere}>Use on another device</button>}
                  {onNotMe && <button type="button" onClick={onNotMe}>This isn’t me</button>}
                </div>
              )}
              <Margin />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

type Spot = [x: number, y: number];
type Vine = [from: Spot, bend: Spot, bend: Spot, to: Spot];

// In pixels, from the middle of the rose. Each one ends at the square it holds up.
const VINES: Vine[] = [
  [[0, 0], [-56, -92], [48, -190], [4, -314]],
  [[0, 0], [-34, -110], [82, -130], [44, -234]],
  [[0, 0], [2, -78], [112, -66], [78, -154]],
  [[0, 0], [40, -50], [66, -10], [98, -74]],
];
/** Which vine each curl grows out of, how far along, and to which side. */
const CURLS: [vine: number, at: number, side: 1 | -1][] = [[0, 0.56, -1], [1, 0.72, 1], [2, 0.8, 1]];
const CURL = "M0 0C12 0 25 -3 26 -14C27 -25 12 -27 10 -17C9 -10 18 -8 19 -15";
/** The one that holds up the invite, which not everyone has. */
const INVITE = VINES.length - 1;

/** Where a vine is after a share of the way, and which way it's growing. */
function along([a, b, c, d]: Vine, t: number) {
  const s = 1 - t;
  const [x, y] = [0, 1].map((k) => s * s * s * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t * t * t * d[k]);
  const [dx, dy] = [0, 1].map((k) => s * s * (b[k] - a[k]) + 2 * s * t * (c[k] - b[k]) + t * t * (d[k] - c[k]));
  return `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1)})`;
}

/** Lives behind the web. Two sets of legs take turns while it walks. */
const Spider = () => (
  <span className="spider" aria-hidden="true">
    <svg viewBox="-15 -13 30 26">
      <path className="legs" d="M-3 -2Q-7 -11 -12 -8M-1 -3Q-3 -13 -6 -12M2 -3Q5 -13 8 -11M4 -2Q9 -9 13 -7M-3 2Q-8 9 -11 11M-1 3Q-1 11 -4 12M2 3Q3 12 7 12M4 2Q10 7 12 10" />
      <path className="legs" d="M-3 -2Q-9 -9 -13 -4M-1 -3Q-5 -12 -9 -11M2 -3Q3 -13 5 -12M4 -2Q8 -11 11 -10M-3 2Q-6 11 -8 12M-1 3Q-3 12 -7 12M2 3Q5 11 9 11M4 2Q11 5 13 7" />
      <ellipse cx="4" rx="6" ry="5.200" />
      <circle cx="-4" r="3.600" />
      <path className="eyes" d="M-5.800 -1.200h.01M-5.800 1.200h.01" />
    </svg>
  </span>
);

type RoseProps = MenuProps & {
  events?: TownEvent[];
  onEvents: (mood: Mood) => void;
  /** Whether the lines between people show. */
  webbed: boolean;
  onWeb: () => void;
  /** Missing without a character or an invite. */
  onInvite?: () => void;
};

/** Everything about COTU itself, at the ends of the thorny vines that grow out of the rose. */
export function RoseMenu({ open, onToggle, events = [], webbed, onWeb, onEvents, onInvite }: RoseProps) {
  // Which way the spider went last. It hides behind the web until the first tap.
  const [spider, setSpider] = useState<"out" | "in" | undefined>(webbed ? "out" : undefined);
  const taken = events.filter(({ there }) => there.length > 0).length;
  const vines = onInvite ? VINES : VINES.slice(0, INVITE);
  return (
    <div className="rose-menu" data-open={open || undefined}>
      <svg className="vines" viewBox="-36 -380 200 416" aria-hidden="true">
        {["vine-edge", "vine"].map((name) => (
          <g key={name} className={name}>
            {vines.map(([a, b, c, d], i) => <path key={i} pathLength="1" d={`M${a}C${b} ${c} ${d}`} />)}
            {CURLS.filter(([i]) => vines[i]).map(([i, at, side]) => <path key={i} pathLength="1" className="curl" transform={`${along(vines[i], at)} scale(1 ${-side})`} d={CURL} />)}
            {/* Comes out from behind the web. */}
            <path pathLength="1" className="curl" transform="translate(2 -322) rotate(-62)" d={CURL} />
          </g>
        ))}
        {vines.map((vine, i) => (
          <g key={i} className="thorns">
            {[0.34, 0.47, 0.6, 0.73].slice(i === INVITE ? 2 : 0).map((t, n) => <path key={t} className="thorn" transform={`${along(vine, t)} scale(1 ${n % 2 ? -1 : 1})`} d="M-5 -2.500L5 -12L5 -2.500z" />)}
            <path className="leaf" transform={`${along(vine, 0.66)} rotate(${i % 2 ? 50 : -50})`} d="M0 0C4 -10 16 -11 24 -3C17 5 6 7 0 0zM4 -1L17 -3" />
          </g>
        ))}
      </svg>
      <div id="rose-buds">
        <button type="button" className="bud web" aria-label="Who knows whom" title="Who knows whom" aria-pressed={webbed} data-spider={spider} onClick={() => { setSpider(webbed ? "in" : "out"); onWeb(); }}>
          <Spider />
          <span className="web-disc">{WEB}</span>
        </button>
        <button type="button" className="bud" onClick={() => onEvents("gold")}>
          <Tile color="blue"><b className="mark" data-mood="gold">!</b></Tile>
          <span>What’s on!<small>{events.length ? `${taken} with folks going` : "Folks are going"}</small></span>
        </button>
        <button type="button" className="bud" onClick={() => onEvents("gray")}>
          <Tile color="red"><b className="mark" data-mood="gray">?</b></Tile>
          <span>Perchance?<small>{events.length ? `${events.length - taken} with no takers yet` : "No takers yet"}</small></span>
        </button>
        {onInvite && (
          <button type="button" className="bud" onClick={onInvite}>
            <Tile color="green">{FRIEND}</Tile>
            <span>Invite a friend</span>
          </button>
        )}
      </div>
      <button type="button" className="rose-button" aria-label="COTU: what’s on, and friends" title="COTU" aria-expanded={open} aria-controls="rose-buds" onClick={onToggle}>
        <Rose />
      </button>
    </div>
  );
}

/** A board nailed to the post, cut to a point. Stretches to whatever is written on it. */
const BoardShape = () => (
  <svg className="board-shape" viewBox="0 0 200 50" preserveAspectRatio="none" aria-hidden="true">
    <path d="M15 3C70 1.500 140 4 198 2L197 48C140 46 70 49 15 47L2.500 25z" />
  </svg>
);

const WING = "M40 12C37 -3 25 -14 7 -17C12 -12 12 -9 16 -5C15 -4 17 0 21 2C20 4 24 9 28 13z";

/** Flies in, lands on the post and turns around. Now and then it caws or ruffles its feathers. */
const Raven = () => (
  <g className="raven">
    <g className="raven-turn">
      <path className="raven-wing far" d={WING} />
      <path className="raven-legs" d="M34 22V29M39 21V28" />
      <g className="raven-body">
        <path d="M9 29C11 22 15 17 20 13C25 7 31 4 37 4C44 6 46 13 42 18C39 22 36 23 34 23C27 23 20 24 9 29z" />
        <g className="raven-head">
          <path className="raven-jaw" d="M51 8L59 9.500L50 12z" />
          <path d="M51 4L61.500 8L51 9.500z" />
          <path d="M34 9C36 2 41 -.500 46 .500C51 1 53 5 52 9.500C50 15 46 17 41 18" />
          <circle cx="47" cy="5.800" r="1.300" />
        </g>
        <path className="raven-folded" d="M20 17C24 9 33 7 40 11C37 18 30 21 14 24z" />
      </g>
      <path className="raven-wing" d={WING} />
      <path className="raven-caw" d="M64 1L69 -2M66 7H72M64 12L69 15" />
    </g>
  </g>
);

type SignProps = MenuProps & { weather?: Weather; view: MapView; onView: (view: MapView) => void; onAbout: () => void; onRequest: () => void };

/** Everything about the map, on a signpost that grows out of the grass. */
export function SignMenu({ open, onToggle, weather, view, onView, onAbout, onRequest }: SignProps) {
  return (
    <div className="sign-menu" data-open={open || undefined}>
      <svg className="post" viewBox="0 0 72 420" aria-hidden="true">
        <path className="post-wood" d="M30.500 412C29 300 31.500 160 30 34L36 26L42 34C43 160 40.500 300 42 412z" />
        <path className="post-grain" d="M35 60C34 90 36 100 35 128M38 208C39 180 37 170 38 150M34 300C35 270 33 262 34 238M38 392C37 372 39 350 38 330" />
        {["vine-edge", "vine"].map((name) => <path key={name} className={name} d="M44 404C62 388 58 366 38 362C20 358 18 340 30 334" />)}
        <path className="leaf" transform="translate(54 382) rotate(-40)" d="M0 0C4 -10 16 -11 24 -3C17 5 6 7 0 0zM4 -1L17 -3" />
        <path className="leaf" transform="translate(23 352) rotate(200)" d="M0 0C3 -8 12 -9 18 -2C13 4 5 5 0 0zM3 -1L13 -2" />
        <Raven />
      </svg>
      <div id="sign-boards">
        {weather && (
          <div className="board">
            <span className="board-text">
              <BoardShape />
              <span>{weather.now}° {skyName(weather)}<small>{weather.high}° / {weather.low}°</small></span>
            </span>
            <Tile color="blue"><SkyPicture weather={weather} /></Tile>
          </div>
        )}
        <ViewButton view={view} onChange={onView}><BoardShape /></ViewButton>
        <button type="button" className="board" onClick={onAbout}>
          <span className="board-text"><BoardShape /><span>About this place</span></span>
          <Tile color="red"><b className="mark" data-mood="white">?</b></Tile>
        </button>
        <button type="button" className="board" onClick={onRequest}>
          <span className="board-text"><BoardShape /><span>Request a feature</span></span>
          <Tile color="green">{BULB}</Tile>
        </button>
      </div>
      <button type="button" className="sign-button" aria-label="The map: weather, views and about" title="The map" aria-expanded={open} aria-controls="sign-boards" onClick={onToggle}>
        <svg viewBox="0 0 72 72" aria-hidden="true">
          <path className="post-wood" d="M31 64C30 44 32 24 31 10L36 5L41 10C42 24 40 44 41 64z" />
          {/* These give way to the big ones. */}
          <g className="little-boards">
            <path fill="#cf5b4d" d="M59 13C46 11.500 30 14 17 12.500L9 20L17 27.500C32 26 46 28.500 59 27z" />
            <path fill="#4c86a3" d="M13 33C28 31.500 42 34 55 32.500L63 40L55 47.500C40 46 26 48.500 13 47z" />
          </g>
          <path className="grass" d="M8 67C10 60 14 57 17 60C17 53 21 50 25 57C27 50 31 49 33 56C36 49 41 49 42 57C45 50 50 51 50 59C54 54 60 57 63 67C46 71 24 71 8 67z" />
          <path className="blades" d="M22 65C22 61 21 60 20 59M36 66C36 61 37 59 38 57M50 65C51 62 53 61 54 61" />
        </svg>
      </button>
    </div>
  );
}
