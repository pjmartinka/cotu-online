"use client";

import { useEffect, useState } from "react";
import type { Person } from "../people/crew";
import type { Invite } from "../town/invite";
import { type RequestAnswer, sendRequest } from "../town/town";
import { Heads } from "./Heads";
import "./RequestBox.css";

const LENGTH = 500; // The script cuts off anything longer.

const ANSWERS: Record<RequestAnswer | "failed", string> = {
  noted: "Got it. It’s on the list.",
  old: "The Sheet’s script needs updating before it can take requests.",
  link: "This invite link has been replaced. Ask for the new one.",
  worn: "This invite link has worn out. Ask for a new one.",
  full: "The list is full. Someone should probably build a few of these first.",
  failed: "That didn’t go through. Try again in a minute.",
};

type Props = {
  /** Requests go to the friends' Sheet, so sending one takes an invite. */
  invite?: Invite;
  /** The visitor, if they have a character. */
  me?: Person;
  onClose: () => void;
};

/** For asking for something new on the map. */
export function RequestBox({ invite, me, onClose }: Props) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [answer, setAnswer] = useState<keyof typeof ANSWERS>();

  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  const send = async () => {
    if (!invite || sending || !text.trim()) return;
    setSending(true);
    setAnswer(undefined);
    try {
      setAnswer(await sendRequest(invite, { text: text.trim(), from: me?.name }));
    } catch (error) {
      console.error(error);
      setAnswer("failed");
    }
    setSending(false);
  };

  const noted = answer === "noted";
  return (
    <form
      className="popup request"
      role="dialog"
      aria-label="Request a feature"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      {me && <Heads people={[me]} />}
      <h2>Request a feature</h2>
      {!invite && <p>Requests go on the friends’ list, so open your invite link first.</p>}
      {invite && !noted && (
        <textarea
          autoFocus
          aria-label="What should the map do next?"
          placeholder="What should the map do next?"
          rows={4}
          maxLength={LENGTH}
          value={text}
          disabled={sending}
          onChange={(event) => setText(event.target.value)}
        />
      )}
      {answer && <p role="status">{ANSWERS[answer]}</p>}
      <div className="popup-end">
        <button type="button" autoFocus={!invite} onClick={onClose}>{!invite || noted ? "Close" : "Cancel"}</button>
        {invite && !noted && <button type="submit" className="gold" disabled={sending || !text.trim()}>{sending ? "Sending…" : "Send"}</button>}
        {noted && (
          <button
            type="button"
            onClick={() => {
              setText("");
              setAnswer(undefined);
            }}
          >
            Another one
          </button>
        )}
      </div>
    </form>
  );
}
