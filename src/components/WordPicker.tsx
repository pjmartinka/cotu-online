"use client";

import { useState } from "react";
import "./WordPicker.css";

const LENGTH = 24; // The script cuts off anything longer.

type Props = {
  words: string[];
  /** What's said now. */
  current?: string;
  onPick: (word: string) => void;
};

/** For saying how you know someone, in one tap or in your own word. */
export function WordPicker({ words, current, onPick }: Props) {
  const [own, setOwn] = useState("");
  return (
    <form
      className="words"
      onSubmit={(event) => {
        event.preventDefault();
        if (own.trim()) onPick(own.trim());
      }}
    >
      {words.map((word) => (
        <button key={word} type="button" aria-pressed={word === current} onClick={() => onPick(word)}>{word}</button>
      ))}
      <input aria-label="Somewhere else" placeholder="somewhere else…" maxLength={LENGTH} enterKeyHint="done" autoComplete="off" value={own} onChange={(event) => setOwn(event.target.value)} />
      {own.trim() && <button type="submit" className="gold">OK</button>}
    </form>
  );
}
