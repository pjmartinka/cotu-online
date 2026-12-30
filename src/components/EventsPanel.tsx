"use client";

import { useEffect, useRef } from "react";
import { type TownEvent, againText, isOn, whenText } from "../events/events";
import type { EventSpot } from "../events/spots";
import type { Person } from "../people/crew";
import { MY_ID } from "../people/me";
import type { Mood } from "./HomeMenus";
import { Heads } from "./Heads";
import "./EventsPanel.css";

type Props = {
  /** Missing when the shared calendar can't be read, or hasn't been yet. */
  events?: TownEvent[];
  /** The sign that was tapped, if several events share it. */
  spot?: EventSpot;
  picked?: TownEvent;
  /** Only the ones with someone going, or only the ones without. */
  mood?: Mood;
  /** Are these from the friends' own calendar, or made up? */
  real: boolean;
  waiting: boolean;
  /** Everyone in town, for the faces of whoever is going. */
  people: Person[];
  onPick: (id: string) => void;
  /** To the list this came from: everything at the spot, or everything. */
  onBack: () => void;
  /** Missing for a visitor without a character. */
  onGo?: (id: string, yes: boolean) => void;
  onNeedCharacter: () => void;
  onClose: () => void;
};

const MOODS: Record<Mood, string> = { gold: "Folks are going", gray: "No takers yet" };

/** The list of what's coming up, everywhere or at one spot, or one event from it. */
export function EventsPanel({ events, spot, picked, mood, real, waiting, people, onPick, onBack, onGo, onNeedCharacter, onClose }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), [picked?.id, spot?.key, mood]);
  const guests = (picked?.there ?? []).map((id) => people.find((person) => person.id === id)).filter((person) => person !== undefined);
  const list = spot?.events ?? events?.filter(({ there }) => !mood || (mood === "gold") === there.length > 0);
  const place = spot?.lead.place?.split(",")[0] ?? "this spot";

  return (
    <section className="events" aria-label="Events" data-heads={guests.length > 0 || undefined} onKeyDown={(key) => key.key === "Escape" && onClose()}>
      <Heads people={guests} about={picked?.id} />
      <div className="events-body">
        <header>
          {(picked || spot || mood) && <button type="button" onClick={onBack}>{picked && spot ? `All ${spot.events.length} here` : picked && mood ? MOODS[mood] : "All events"}</button>}
          <button type="button" className="round events-close" aria-label="Close" onClick={onClose}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg>
          </button>
        </header>
        <h2 ref={heading} tabIndex={-1}>{picked ? picked.title : spot ? `What’s on at ${place}` : mood ? MOODS[mood] : "What’s on"}</h2>
        {picked ? (
          <div className="event-detail">
            <p className="event-when">{whenText(picked)}{picked.place && <><br />{picked.place}</>}</p>
            {againText(picked) && <p>{againText(picked)}.</p>}
            {picked.away && <p className="event-note">{picked.away}</p>}
            {picked.note && <p className="event-note">{withLinks(picked.note)}</p>}
            <Guests event={picked} guests={guests} onGo={onGo} onNeedCharacter={onNeedCharacter} />
          </div>
        ) : (
          <ul>
            {list?.map((event) => (
              <li key={event.id}>
                <button type="button" data-now={isOn(event) || undefined} onClick={() => onPick(event.id)}>
                  <strong><b className="mark" data-mood={event.there.length ? "gold" : "gray"} aria-hidden="true">{event.there.includes(MY_ID) ? "!" : "?"}</b> {event.title}</strong>
                  <span>{whenText(event)}{event.later?.length ? ", and it repeats" : ""}</span>
                  {!spot && event.place && <span>{event.place}</span>}
                  {event.there.includes(MY_ID) && <span className="event-mine">You’re going</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="events-source">
          {!real
            ? picked ? "This one is made up." : "These are made up."
            : waiting
              ? "Checking the calendar…"
              : !events
                ? "The shared calendar can’t be read right now."
                : picked
                  ? !picked.at && "Not on the map, because there’s no address for it."
                  : events.length && !list?.length
                    ? "None of those right now."
                  : events.length
                    ? "From your shared calendar. Add or change events there."
                    : "Nothing on the shared calendar for the next six weeks."}
        </p>
      </div>
    </section>
  );
}

/** Who's going, and the button to join them. */
function Guests({ event, guests, onGo, onNeedCharacter }: { event: TownEvent; guests: Person[] } & Pick<Props, "onGo" | "onNeedCharacter">) {
  const mine = event.there.includes(MY_ID);
  if (event.closed) return <p className="events-source">You can say you’re going once the Sheet’s script is updated.</p>;
  return (
    <>
      {guests.length > 0 && <p>Going: {guests.map(({ id, name }) => (id === MY_ID ? "you" : name)).join(", ")}.</p>}
      {onGo ? (
        <button type="button" className={mine ? undefined : "gold"} onClick={() => onGo(event.id, !mine)}>{mine ? "Can’t make it after all" : "I’m going"}</button>
      ) : (
        <button type="button" onClick={onNeedCharacter}>Make a character to go</button>
      )}
    </>
  );
}

/** Makes web addresses in a note tappable. */
function withLinks(note: string) {
  return note.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]])/).map((part, i) =>
    i % 2 ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part.replace(/^https?:\/\/(www\.)?/, "")}</a> : part,
  );
}
