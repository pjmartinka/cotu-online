import { useState } from "react";
import type { MapView } from "../map/createMap";
import "./ViewButton.css";

// The views, in the order that taps go through them. New ones go in this list.
const VIEWS: { view: MapView; name: string; icon: React.ReactNode }[] = [
  {
    view: "town",
    name: "Whole town",
    icon: (
      <>
        <path className="view-white" d="M3 16.500C7.500 9.500 11.800 7 16 7s8.500 2.500 13 9.500C24.500 22.800 20.200 25 16 25S7.500 22.800 3 16.500z" />
        <circle className="view-iris" cx="16" cy="16" r="5.600" />
        <circle className="view-pupil" cx="16" cy="16" r="1.600" />
      </>
    ),
  },
  {
    view: "people",
    name: "Who knows whom",
    icon: (
      <>
        <path d="M16 3v26M4.700 9.500l22.600 13M27.300 9.500l-22.600 13" />
        <path d="M16 11.500q1.600 2.300 4 2.200-1.300 2.300 0 4.600-2.400-.1-4 2.200-1.600-2.300-4-2.200 1.300-2.300 0-4.600 2.400.1 4-2.200z" />
        <path d="M16 6q3 4.700 8.700 5-2.600 5 0 10-5.700.3-8.700 5-3-4.700-8.700-5 2.600-5 0-10 5.700-.3 8.700-5z" />
      </>
    ),
  },
  {
    view: "places",
    name: "Places of note",
    icon: (
      <>
        <path className="view-pin" d="M16 29C11 22 7 17.500 7 12.200a9 9 0 0 1 18 0C25 17.500 21 22 16 29z" />
        <circle className="view-white" cx="16" cy="12.200" r="3.200" />
      </>
    ),
  },
];

const EDGE = [-2, -1, 0, 1, 2]; // Pixels. Discs stacked up, for a coin with some thickness.

/** A coin with a picture of the view on it, that flips to the next one. */
export function ViewButton({ view, onChange, children }: { view: MapView; onChange: (view: MapView) => void; /** What it’s painted on. */ children: React.ReactNode }) {
  const at = VIEWS.findIndex((each) => each.view === view);
  // How often it was flipped. The side facing away still has the last picture.
  const [turns, setTurns] = useState(0);
  const [last, setLast] = useState(at);
  const { name } = VIEWS[at];
  const next = VIEWS[(at + 1) % VIEWS.length];
  const sides = turns % 2 ? [last, at] : [at, last];
  return (
    <button
      type="button"
      className="view-button plank"
      aria-label={`Map view: ${name}. Switch to ${next.name}`}
      onClick={() => {
        // A small tick in the hand, on phones that have one.
        navigator.vibrate?.(12);
        setLast(at);
        setTurns(turns + 1);
        onChange(next.view);
      }}
    >
      {children}
      <span className="view-toss" data-toss={turns ? turns % 2 : undefined}>
        <span className="view-coin" style={{ transform: `rotateY(${turns * 180}deg)` }}>
          {EDGE.map((deep) => <span key={deep} className="view-edge" style={{ transform: `translateZ(${deep}px)` }} />)}
          {sides.map((which, i) => (
            <svg key={i} viewBox="0 0 32 32" aria-hidden="true">{VIEWS[which].icon}</svg>
          ))}
        </span>
      </span>
      <span>{name}</span>
    </button>
  );
}
