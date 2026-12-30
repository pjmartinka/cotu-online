"use client";

import { useEffect, useState } from "react";
import type { Person } from "../people/crew";
import type { MyTie } from "../town/town";
import { sayTie } from "../town/ties";
import { Heads } from "./Heads";
import { WordPicker } from "./WordPicker";
import "./PersonCard.css";

type Props = {
  person: Person;
  everyone: Person[];
  words: string[];
  /** Missing for a visitor without a character. */
  onKnow?: (tie: MyTie) => void;
  onClose: () => void;
};

/** Someone's name, and who connects you if you don't know them. The rest is behind the dots. */
export function PersonCard({ person, everyone, words, onKnow, onClose }: Props) {
  const [view, setView] = useState<"card" | "words" | "more" | "apart">("card");
  const { id, name, near, how, asks, via, far } = person;
  const friend = near !== 1 ? everyone.find((other) => other.id === (via ?? far)?.[0]) : undefined;
  const tie = sayTie(person, everyone);
  const others = near === 2 && via ? via[2] : 0;

  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  const say = (tie: MyTie) => {
    onKnow?.(tie);
    setView("card");
  };

  return (
    <section className="person-card" role="dialog" aria-label={name} data-stays>
      {/* With the friend in between, if there is one. */}
      <Heads people={friend ? [person, friend] : [person]} />
      <div>
        <h2>{name}</h2>
        {tie && <p>{tie}{others > 0 && `, and ${others} more of your friends`}.</p>}
      </div>
      <div className="person-corner">
        {onKnow && <button type="button" className="person-dots" aria-label="More" aria-expanded={view !== "card"} onClick={() => setView(view === "card" ? "more" : "card")}>…</button>}
        <button type="button" aria-label="Close" onClick={onClose}>×</button>
      </div>

      {onKnow && asks && view === "card" && (
        <div className="person-end">
          <button type="button" className="gold" onClick={() => say({ who: id, how: how! })}>That’s right</button>
        </div>
      )}
      {view === "words" && (
        <div className="person-end">
          <p>How do you know {name}?</p>
          <WordPicker words={words} current={near === 1 ? how : undefined} action="Done" onPick={(word) => say({ who: id, how: word })} />
        </div>
      )}
      {view === "more" && (
        <div className="person-end person-menu">
          <button type="button" onClick={() => setView("words")}>Connection</button>
          {near === 1 && <button type="button" onClick={() => say({ who: id, no: true })}>We don’t know each other</button>}
          <button type="button" onClick={() => setView("apart")}>Keep us apart</button>
        </div>
      )}
      {view === "apart" && (
        <div className="person-end">
          <p>You won’t see each other here anymore, and {name} isn’t told. Only whoever keeps the Sheet can undo it.</p>
          <button type="button" onClick={() => setView("card")}>Never mind</button>
          <button
            type="button"
            className="gold"
            onClick={() => {
              say({ who: id, apart: true });
              onClose();
            }}
          >
            Keep us apart
          </button>
        </div>
      )}
    </section>
  );
}
