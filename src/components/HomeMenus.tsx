import { type ReactNode, useState } from "react";
import type { TownEvent } from "../events/events";
import type { MapView } from "../map/createMap";
import type { Person } from "../people/crew";
import type { Weather } from "../weather/weather";
import { PersonPicture } from "./PersonPicture";
import { Rose } from "./Rose";
import { ViewButton } from "./ViewButton";
import { WeatherBoard } from "./WeatherSky";
import "./HomeMenus.css";

// The three menus on the home screen: your name card for your character, the rose
// for everyone in COTU, and the road sign for the map. New features go in one of them.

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
const CURLS = ["M-6 -196c-14 6-24-6-17-15 6-7 17-1 13 7-2 4-8 3-7-1", "M50 -176c16 4 27-7 21-17-5-8-17-4-14 5 2 4 8 4 8 0", "M84 -100c14 6 26-3 22-13-4-9-16-6-14 3 1 4 7 5 8 1", "M8 -346c2-17 20-21 25-10 4 9-7 16-12 9-2-4 2-8 5-5"];
/** The one that holds up the invite, which not everyone has. */
const INVITE = VINES.length - 1;

/** Where a vine is after a share of the way, and which way it's growing. */
function along([a, b, c, d]: Vine, t: number) {
  const s = 1 - t;
  const [x, y] = [0, 1].map((k) => s * s * s * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t * t * t * d[k]);
  const [dx, dy] = [0, 1].map((k) => s * s * (b[k] - a[k]) + 2 * s * t * (c[k] - b[k]) + t * t * (d[k] - c[k]));
  return `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1)})`;
}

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
  const taken = events.filter(({ there }) => there.length > 0).length;
  const vines = onInvite ? VINES : VINES.slice(0, INVITE);
  return (
    <div className="rose-menu" data-open={open || undefined}>
      <svg className="vines" viewBox="-36 -380 200 416" aria-hidden="true">
        {["vine-edge", "vine"].map((name) => (
          <g key={name} className={name}>
            {vines.map(([a, b, c, d], i) => <path key={i} pathLength="1" d={`M${a}C${b} ${c} ${d}`} />)}
            {CURLS.map((d) => <path key={d} pathLength="1" className="curl" d={d} />)}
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
        <button type="button" className="bud" onClick={() => onEvents("gold")}>
          <Tile color="blue"><b className="mark" data-mood="gold">!</b></Tile>
          <span>What’s on!<small>{events.length ? `${taken} with folks going` : "Folks are going"}</small></span>
        </button>
        <button type="button" className="bud" onClick={() => onEvents("gray")}>
          <Tile color="red"><b className="mark" data-mood="gray">?</b></Tile>
          <span>Perchance?<small>{events.length ? `${events.length - taken} with no takers yet` : "No takers yet"}</small></span>
        </button>
        <button type="button" className="bud" aria-pressed={webbed} onClick={onWeb}>
          <Tile color="gray">{WEB}</Tile>
          <span>The web</span>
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

/** Drawn a little crooked. Stretches to whatever is written on it. */
const Plank = () => (
  <svg className="plank-wood" viewBox="0 0 200 48" preserveAspectRatio="none" aria-hidden="true">
    <path d="M22 4C70 9 124 0 196 5C200 18 193 30 197 44C140 40 80 49 25 44L4 26z" />
  </svg>
);

type SignProps = MenuProps & { weather?: Weather; view: MapView; onView: (view: MapView) => void; onAbout: () => void; onRequest: () => void };

/** Everything about the map, on a crooked road sign that springs up. */
export function SignMenu({ open, onToggle, weather, view, onView, onAbout, onRequest }: SignProps) {
  return (
    <div className="sign-menu" data-open={open || undefined}>
      <svg className="pole" viewBox="0 0 64 330" aria-hidden="true">
        {["pole-edge", "pole-white", "pole-stripes"].map((name) => <path key={name} className={name} d="M32 330C20 280 46 236 33 180S24 80 36 12" />)}
        <circle cx="36" cy="10" r="8" />
      </svg>
      <div id="sign-planks">
        {weather && <div className="plank board"><WeatherBoard weather={weather} /></div>}
        <ViewButton view={view} onChange={onView}><Plank /></ViewButton>
        <button type="button" className="plank" data-color="gold" onClick={onAbout}>
          <Plank />
          <b className="plank-what" aria-hidden="true">?</b>
          <span>About this place</span>
        </button>
        <button type="button" className="plank" data-color="pink" onClick={onRequest}>
          <Plank />
          <svg className="bulb" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 17c0-2.400-3.400-3.600-3.400-7.600a6.400 6.400 0 0 1 12.800 0c0 4-3.400 5.200-3.400 7.600z" />
            <path d="M9.400 20h5.200M10.600 22.600h2.800" />
          </svg>
          <span>Request a feature</span>
        </button>
      </div>
      <button type="button" className="sign-button" aria-label="The map: weather, views and about" title="The map" aria-expanded={open} aria-controls="sign-planks" onClick={onToggle}>
        <svg viewBox="0 0 64 72" aria-hidden="true">
          <path className="sign-post" d="M30 68C25 50 37 38 32 6" />
          <path fill="#ef8f98" d="M55 7L18 10 7 18l12 7 37-2q-3-8-1-16z" />
          <path fill="#5fbdb0" d="M12 29l36-2 11 8-10 9-36 1q3-8-1-16z" />
          <path fill="#8ebf4d" d="M8 69q6-11 14-8 8-7 17 0 12-3 17 8z" />
        </svg>
      </button>
    </div>
  );
}
