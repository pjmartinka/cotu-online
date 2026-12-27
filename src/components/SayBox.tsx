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
  /** Opens the character maker. */
  onEdit: () => void;
  /** While someone is typing, the camera shouldn't wander off. */
  onTyping: (typing: boolean) => void;
};

/** For giving your own character something to say. */
export function SayBox({ says = "", note, autoFocus, onSay, onEdit, onTyping }: Props) {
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
      <button type="button" className="round" aria-label="Edit your character" title="Edit your character" onClick={onEdit}>
        <svg className="pencil" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 20l1.200-5L16 4.200a1.700 1.700 0 0 1 2.400 0l1.400 1.400a1.700 1.700 0 0 1 0 2.400L9 18.800z" />
          <path d="M13.800 6.400l3.800 3.800" />
        </svg>
      </button>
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
