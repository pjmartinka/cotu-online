"use client";

import { useState } from "react";
import "./WordPicker.css";

const LENGTH = 24;
const MOST = 3;

type Props = {
  words: string[];
  /** What's said now, with commas between the words. */
  current?: string;
  action: string;
  onPick: (how: string) => void;
};

/** For saying how you know someone: a word or a few, or something of your own. */
export function WordPicker({ words, current = "", action, onPick }: Props) {
  const [picked, setPicked] = useState(() => current.split(", ").filter((word) => words.includes(word)));
  const [own, setOwn] = useState(() => current.split(", ").filter((word) => !words.includes(word)).join(", "));
  const how = [own.trim(), ...picked].filter(Boolean).join(", ");
  return (
    <form
      className="words"
      onSubmit={(event) => {
        event.preventDefault();
        if (how) onPick(how);
      }}
    >
      <input aria-label="In your own words" placeholder="your own word, or tap a few" maxLength={LENGTH} enterKeyHint="done" autoComplete="off" value={own} onChange={(event) => setOwn(event.target.value)} />
      {words.map((word) => (
        <button
          key={word}
          type="button"
          aria-pressed={picked.includes(word)}
          onClick={() => setPicked(picked.includes(word) ? picked.filter((other) => other !== word) : [...picked, word].slice(-MOST))}
        >
          {word}
        </button>
      ))}
      <button type="submit" className="gold" disabled={!how}>{action}</button>
    </form>
  );
}
