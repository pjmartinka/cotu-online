"use client";

import { useState } from "react";
import "./WordPicker.css";

const LENGTH = 24;
const MOST = 3;
// The rest only come up while typing.
const OFFERED = 12;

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
  const typed = own.split(",").map((word) => word.trim()).filter(Boolean);
  // What's typed already may be one of the words, give or take the capitals.
  const mine = typed.map((mine) => words.find((word) => word.toLowerCase() === mine.toLowerCase()) ?? mine);
  const how = [...new Set([...mine, ...picked])].slice(0, MOST).join(", ");
  const start = own.split(",").pop()!.trim().toLowerCase();
  const offered = words.filter((word, i) => picked.includes(word) || (start ? ` ${word.toLowerCase()}`.includes(` ${start}`) : i < OFFERED));

  const tap = (word: string) => {
    setPicked(picked.includes(word) ? picked.filter((other) => other !== word) : [...picked, word].slice(-MOST));
    // It stands in for what was being typed.
    if (start && !picked.includes(word)) setOwn(typed.slice(0, -1).join(", "));
  };

  return (
    <form
      className="words"
      onSubmit={(event) => {
        event.preventDefault();
        if (how) onPick(how);
      }}
    >
      <input aria-label="In your own words" placeholder="your own word, or tap a few" maxLength={LENGTH} enterKeyHint="done" autoComplete="off" value={own} onChange={(event) => setOwn(event.target.value)} />
      {offered.map((word) => (
        <button key={word} type="button" aria-pressed={picked.includes(word)} onClick={() => tap(word)}>
          {word}
        </button>
      ))}
      <button type="submit" className="gold" disabled={!how}>{action}</button>
    </form>
  );
}
