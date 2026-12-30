"use client";

import { useState } from "react";
import type { Person } from "../people/crew";
import type { MyTie } from "../town/town";
import { Heads } from "./Heads";
import { PersonPicture } from "./PersonPicture";
import { WordPicker } from "./WordPicker";
import "./WhoAreYou.css";
import "./WhoYouKnow.css";

const howIn = (tie?: MyTie) => (tie && "how" in tie ? tie.how : undefined);
const wordsIn = (how = "") => how.toLowerCase().split(", ").filter(Boolean);

type Props = {
  friends: Person[];
  /** Whoever sent the invite. */
  inviter?: Person;
  words: string[];
  onDone: (ties: MyTie[], inviter?: Person) => void;
};

/** Two quick questions for someone who just moved in. Both can be skipped. */
export function WhoYouKnow(props: Props) {
  // The town answers again while this is open, and nobody should move around.
  const [{ friends, inviter, words, onDone }] = useState(props);
  const [ties, setTies] = useState<MyTie[]>([]);
  const [asking, setAsking] = useState(inviter);
  const [asked, setAsked] = useState<string>();
  // Whoever the inviter knows is likeliest, above all if it's from the same place.
  const place = wordsIn(howIn(ties.find(({ who }) => who === inviter?.id)));
  const samePlace = ({ via }: Person) => (wordsIn(via?.[1]).some((word) => place.includes(word)) ? 0 : 1);
  const others = friends
    .filter(({ id }) => id !== inviter?.id)
    .sort((a, b) => (a.near ?? 3) - (b.near ?? 3) || samePlace(a) - samePlace(b) || a.name.localeCompare(b.name));
  const known = ties.filter(({ who }) => who !== inviter?.id);

  if (asking) {
    const { id, name } = asking;
    const said = ties.find(({ who }) => who === id);
    const answer = (tie?: MyTie) => {
      setTies([...ties.filter(({ who }) => who !== id), ...(tie ? [tie] : [])]);
      setAsked(id);
      setAsking(undefined);
    };
    return (
      <section className="popup know" role="dialog" aria-label={`How do you know ${name}?`}>
        <Heads people={[asking]} />
        <h2>How do you know {name}?</h2>
        {/* Whoever is next is likely from the same place. */}
        <WordPicker words={words} current={howIn(said ?? known[known.length - 1])} action="Next" onPick={(how) => answer({ who: id, how })}>
          {id === inviter?.id || said ? (
            <button type="button" onClick={() => answer(id === inviter?.id ? { who: id, no: true } : undefined)}>I don’t know them</button>
          ) : (
            <button type="button" onClick={() => answer()}>Back</button>
          )}
        </WordPicker>
      </section>
    );
  }

  return (
    <section className="popup who know" role="dialog" aria-label="Know anyone else here?">
      <Heads people={known.slice(-5).flatMap(({ who }) => friends.find(({ id }) => id === who) ?? [])} />
      <h2>{inviter ? "Know anyone else here?" : "Who do you know here?"}</h2>
      <ul>
        {others.map((friend) => (
          <li key={friend.id}>
            {/* Back where they were in the list. */}
            <button type="button" autoFocus={friend.id === asked} aria-pressed={known.some(({ who }) => who === friend.id)} onClick={() => setAsking(friend)}>
              <PersonPicture look={friend.look} width={64} height={68} crop="head" />
              <span>{friend.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="popup-end">
        <button type="button" className="gold" onClick={() => onDone(ties, inviter)}>{known.length ? "Done" : "Skip"}</button>
      </div>
    </section>
  );
}
