"use client";

import { useState } from "react";
import type { Person } from "../people/crew";
import type { MyTie } from "../town/town";
import { Heads } from "./Heads";
import { PersonPicture } from "./PersonPicture";
import { WordPicker } from "./WordPicker";
import "./WhoAreYou.css";
import "./WhoYouKnow.css";

const FACES = 12;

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
  const [first, setFirst] = useState<MyTie[]>();
  const [picked, setPicked] = useState<Record<string, string>>({});
  // Whoever is next is likely from the same place.
  const [last, setLast] = useState(words[0] ?? "buddies");
  const [all, setAll] = useState(false);
  // Whoever the inviter knows is likeliest.
  const others = friends.filter(({ id }) => id !== inviter?.id).sort((a, b) => (a.near ?? 3) - (b.near ?? 3) || a.name.localeCompare(b.name));

  if (inviter && !first) {
    return (
      <section className="popup know" role="dialog" aria-label={`How do you know ${inviter.name}?`}>
        <Heads people={[inviter]} />
        <h2>How do you know {inviter.name}?</h2>
        <WordPicker words={words} action="Next" onPick={(how) => setFirst([{ who: inviter.id, how }])} />
        <div className="popup-end">
          <button type="button" onClick={() => setFirst([{ who: inviter.id, no: true }])}>I don’t, someone passed this along</button>
        </div>
      </section>
    );
  }

  const ties: MyTie[] = Object.entries(picked).map(([who, how]) => ({ who, how }));
  return (
    <section className="popup who know" role="dialog" aria-label="Know anyone else here?">
      <Heads people={Object.keys(picked).slice(-5).flatMap((id) => friends.find((friend) => friend.id === id) ?? [])} />
      <h2>{inviter ? "Know anyone else here?" : "Who do you know here?"}</h2>
      <ul>
        {others.slice(0, all ? undefined : FACES).map(({ id, name, look }) => (
          <li key={id}>
            <button
              type="button"
              aria-pressed={id in picked}
              onClick={() => setPicked(({ [id]: was, ...rest }) => (was === undefined ? { ...rest, [id]: last } : rest))}
            >
              <PersonPicture look={look} width={64} height={68} crop="head" />
              <span>{name}</span>
            </button>
            {id in picked && (
              <select aria-label={`How you know ${name}`} value={picked[id]} onChange={(event) => {
                  setPicked({ ...picked, [id]: event.target.value });
                  setLast(event.target.value);
                }}
              >
                {words.map((word) => <option key={word}>{word}</option>)}
              </select>
            )}
          </li>
        ))}
      </ul>
      <div className="popup-end">
        {!all && others.length > FACES && <button type="button" onClick={() => setAll(true)}>More faces</button>}
        <button type="button" className="gold" onClick={() => onDone([...(first ?? []), ...ties], inviter)}>{ties.length ? "Done" : "Skip"}</button>
      </div>
    </section>
  );
}
