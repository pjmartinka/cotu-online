"use client";

import { useEffect, useRef } from "react";
import { type TownEvent, isOn, whenText } from "../events/events";
import { type Person, crew } from "../people/crew";
import { PersonPicture } from "./PersonPicture";
import "./EventsPanel.css";

type Props = {
  events: TownEvent[];
  picked?: TownEvent;
  me?: Person;
  isGoing: (event: TownEvent) => boolean;
  onPick: (id?: string) => void;
  onAnswer: (event: TownEvent, yes: boolean) => void;
  onMakeCharacter: () => void;
  onClose: () => void;
};

/** The list of what's coming up, or one event from it. */
export function EventsPanel({ events, picked, me, isGoing, onPick, onAnswer, onMakeCharacter, onClose }: Props) {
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
        <Detail key={picked.id} event={picked} me={me} going={isGoing(picked)} onAnswer={onAnswer} onMakeCharacter={onMakeCharacter} />
      ) : (
        <ul>
          {events.map((event) => (
            <li key={event.id}>
              <button type="button" data-now={isOn(event) || undefined} onClick={() => onPick(event.id)}>
                <strong>{event.title}</strong>
                <span>{whenText(event)}</span>
                <span>{event.place}{isGoing(event) && ". You’re going"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="events-sample">{picked ? "This one is made up." : "These are made up for now."} Real events come later.</p>
    </section>
  );
}

type DetailProps = { event: TownEvent; me?: Person; going: boolean } & Pick<Props, "onAnswer" | "onMakeCharacter">;

function Detail({ event, me, going, onAnswer, onMakeCharacter }: DetailProps) {
  const people = [...(me && going ? [me] : []), ...crew.filter(({ id }) => event.going.includes(id))];
  return (
    <div className="event-detail">
      <p className="event-when">{whenText(event)}<br />{event.place}</p>
      <p>{event.note}</p>
      <h3>Who’s going</h3>
      <ul className="event-people">
        {people.map(({ id, name, look }) => (
          <li key={id}>
            <PersonPicture look={look} width={56} height={60} crop="head" />
            {name}
          </li>
        ))}
      </ul>
      {!me ? (
        <button type="button" className="gold" onClick={onMakeCharacter}>Create your character to join</button>
      ) : going ? (
        <button type="button" onClick={() => onAnswer(event, false)}>I can’t make it</button>
      ) : (
        <button type="button" className="gold" onClick={() => onAnswer(event, true)}>I’m going</button>
      )}
    </div>
  );
}
