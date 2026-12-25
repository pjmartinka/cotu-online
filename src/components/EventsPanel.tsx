"use client";

import { useEffect, useRef } from "react";
import { type TownEvent, isOn, whenText } from "../events/events";
import "./EventsPanel.css";

type Props = {
  /** Missing when the shared calendar can't be read, or hasn't been yet. */
  events?: TownEvent[];
  picked?: TownEvent;
  /** Are these from the friends' own calendar, or made up? */
  real: boolean;
  waiting: boolean;
  onPick: (id?: string) => void;
  onClose: () => void;
};

/** The list of what's coming up, or one event from it. */
export function EventsPanel({ events, picked, real, waiting, onPick, onClose }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), [picked?.id]);

  return (
    <section className="events" aria-label="Events" onKeyDown={(key) => key.key === "Escape" && onClose()}>
      <header>
        {picked && <button type="button" onClick={() => onPick(undefined)}>All events</button>}
        <button type="button" className="round events-close" aria-label="Close" onClick={onClose}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg>
        </button>
      </header>
      <h2 ref={heading} tabIndex={-1}>{picked ? picked.title : "What’s on"}</h2>
      {picked ? (
        <div className="event-detail">
          <p className="event-when">{whenText(picked)}{picked.place && <><br />{picked.place}</>}</p>
          {picked.away && <p className="event-note">{picked.away}</p>}
          {picked.note && <p className="event-note">{withLinks(picked.note)}</p>}
        </div>
      ) : (
        <ul>
          {events?.map((event) => (
            <li key={event.id}>
              <button type="button" data-now={isOn(event) || undefined} onClick={() => onPick(event.id)}>
                <strong>{event.title}</strong>
                <span>{whenText(event)}</span>
                {event.place && <span>{event.place}</span>}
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
                : events.length
                  ? "From your shared calendar. Add or change events there."
                  : "Nothing on the shared calendar for the next six weeks."}
      </p>
    </section>
  );
}

/** Makes web addresses in a note tappable. */
function withLinks(note: string) {
  return note.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]])/).map((part, i) =>
    i % 2 ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part.replace(/^https?:\/\/(www\.)?/, "")}</a> : part,
  );
}
