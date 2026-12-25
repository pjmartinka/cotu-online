"use client";

import { useState } from "react";
import { SAYS_LENGTH } from "../people/me";
import "./SayBox.css";

type Props = {
  says?: string;
  /** Who will see it, if that isn't everyone. */
  note?: string;
  autoFocus?: boolean;
  onSay: (text: string) => void;
  /** While someone is typing, the camera shouldn't wander off. */
  onTyping: (typing: boolean) => void;
};

/** For giving your own character something to say. */
export function SayBox({ says = "", note, autoFocus, onSay, onTyping }: Props) {
  const [text, setText] = useState(says);
  const said = text.trim();
  return (
    <form
      className="say"
      onSubmit={(event) => {
        event.preventDefault();
        if (said === says) return;
        // Puts a phone's keyboard away, so the bubble can be seen.
        (document.activeElement as HTMLElement | null)?.blur();
        onSay(said);
      }}
    >
      <input
        autoFocus={autoFocus}
        aria-label="What your character says"
        placeholder="Say something…"
        maxLength={SAYS_LENGTH}
        enterKeyHint="send"
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onFocus={() => onTyping(true)}
        onBlur={() => onTyping(false)}
      />
      <button type="submit" className="gold" disabled={said === says}>{says && !said ? "Clear" : "Say it"}</button>
      {note && <p>{note}</p>}
    </form>
  );
}
