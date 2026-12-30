"use client";

import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { type TownEvent, whenText } from "../events/events";
import type { LngLat } from "../map/ground";
import type { Person } from "../people/crew";
import { type Found, loadPlaces, loadStreets, search } from "../search/search";
import { MY_ID } from "../people/me";
import { PersonPicture } from "./PersonPicture";
import "./SearchBar.css";

type Props = {
  people: Person[];
  /** What's coming up, soonest first. */
  events: TownEvent[];
  disabled: boolean;
  /** The middle of the map, since closer places come first. */
  around: () => LngLat;
  onOpen: (open: boolean) => void;
  onPerson: (id: string) => void;
  onEvent: (id: string) => void;
  onPlace: (place: { name: string; at: LngLat; zoom: number }) => void;
};

/** For going straight to a place, an address, a person or an event. */
export function SearchBar({ people, events, disabled, around, onOpen, onPerson, onEvent, onPlace }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [listed, setListed] = useState<Awaited<ReturnType<typeof loadPlaces>>>();
  const [streets, setStreets] = useState<Awaited<ReturnType<typeof loadStreets>>>();
  const [chosen, setChosen] = useState(0);
  // Moving the map on purpose doesn’t shuffle the list, so `around` isn’t in there.
  const found = useMemo(() => search(text, people, events, listed ?? [], streets ?? [], around()), [text, people, events, listed, streets]);
  // An address starts with a number.
  const numbered = /^\s*\d/.test(text);
  useEffect(() => {
    if (numbered) loadStreets().then(setStreets, (error) => console.error(error));
  }, [numbered]);

  const start = () => {
    setOpen(true);
    onOpen(true);
    // Without the long list it still finds people, events and the best-known places.
    if (!listed) loadPlaces().then(setListed, (error) => console.error(error));
  };
  const stop = () => {
    setOpen(false);
    onOpen(false);
  };

  const pick = (match?: Found) => {
    if (!match) return;
    setText("");
    // Puts a phone's keyboard away too.
    input.current?.blur();
    if ("person" in match) onPerson(match.person.id);
    else if ("event" in match) onEvent(match.event.id);
    else onPlace(match);
  };

  const onKey = (event: KeyboardEvent) => {
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step && found.length) {
      event.preventDefault();
      setChosen((chosen + step + found.length) % found.length);
    } else if (event.key === "Escape") {
      setText("");
      input.current?.blur();
    }
  };

  const asking = open && text.trim() !== "";
  return (
    <form
      className="search"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        pick(found[chosen]);
      }}
    >
      {asking && found.length > 0 && (
        <ul id="search-found" role="listbox" aria-label="Places, addresses, people and events">
          {found.map((match, i) => (
            <li
              key={match.key}
              id={`search-found-${i}`}
              role="option"
              aria-selected={i === chosen}
              // Keeps the bar from closing before the tap counts.
              onPointerDown={(event) => event.preventDefault()}
              onMouseDown={(event) => event.preventDefault()}
              onPointerEnter={() => setChosen(i)}
              onClick={() => pick(match)}
            >
              {"person" in match && <PersonPicture look={match.person.look} width={34} height={36} crop="head" />}
              {"event" in match && <b className="mark" data-mood={match.event.there.length ? "gold" : "gray"} aria-hidden="true">{match.event.there.includes(MY_ID) ? "!" : "?"}</b>}
              <span>{match.name}</span>
              {"event" in match && <small>{whenText(match.event)}</small>}
              {"kind" in match && match.kind && <small>{match.kind}</small>}
            </li>
          ))}
        </ul>
      )}
      {asking && !found.length && listed && (streets || !numbered) && <p role="status">Nobody and nothing by that name.</p>}
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.500 4a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13zM15.500 15.500 20.500 20.500" /></svg>
      <input
        ref={input}
        role="combobox"
        aria-label="Search for a place, address, person or event"
        aria-expanded={asking && found.length > 0}
        aria-controls="search-found"
        aria-activedescendant={asking && found.length ? `search-found-${chosen}` : undefined}
        aria-autocomplete="list"
        placeholder="Search"
        enterKeyHint="go"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        disabled={disabled}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setChosen(0);
        }}
        onFocus={start}
        onBlur={stop}
        onKeyDown={onKey}
      />
    </form>
  );
}
