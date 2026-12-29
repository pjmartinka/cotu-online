"use client";

import { useEffect, useState } from "react";
import type { Person } from "../people/crew";
import { type Invite, joinLink, loadPass, privateLink } from "../town/invite";
import { getInviteCode } from "../town/town";
import { Heads } from "./Heads";
import "./LinkBox.css";

type Props = {
  me: Person;
  invite: Invite;
  /** An invite for a friend, or the way in for my own other device. */
  kind: "invite" | "device";
  onClose: () => void;
};

const WORDS = {
  invite: { title: "Invite someone", note: "Good for ten people or two weeks." },
  device: { title: "Use on another device", note: "Whoever opens this can be you, so don’t pass it on." },
};

/** A link to copy or share. */
export function LinkBox({ me, invite, kind, onClose }: Props) {
  const [link, setLink] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [copied, setCopied] = useState(false);
  const { title, note } = WORDS[kind];

  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  useEffect(() => {
    if (kind === "device") {
      const pass = loadPass();
      if (pass) setLink(privateLink(invite, pass));
      else setProblem("The town hasn’t answered yet. Try again in a minute.");
      return;
    }
    let closed = false;
    getInviteCode(invite).then(
      (answer) => {
        if (closed) return;
        if (answer === "stopped") setProblem("Your invites are turned off. Ask whoever keeps the Sheet.");
        else setLink(joinLink(invite, answer.code));
      },
      (error) => {
        console.error(error);
        if (!closed) setProblem("Couldn’t get your link. Try again in a minute.");
      },
    );
    return () => {
      closed = true;
    };
  }, [invite, kind]);

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      // Some browsers refuse, so it's selected for copying by hand.
      (document.getElementById("link-box") as HTMLInputElement | null)?.select();
    }
  };
  const canShare = kind === "invite" && typeof navigator.share === "function";

  return (
    <section className="popup link-box" role="dialog" aria-label={title}>
      <Heads people={[me]} />
      <h2>{title}</h2>
      {problem ? <p role="alert">{problem}</p> : (
        <>
          <input id="link-box" readOnly aria-label="The link" value={link ?? "Getting your link…"} onFocus={(event) => event.target.select()} />
          <p>{note}</p>
        </>
      )}
      <div className="popup-end">
        <button type="button" onClick={onClose}>Close</button>
        {link && canShare && <button type="button" onClick={() => navigator.share({ title: "COTU Online", url: link }).catch(() => undefined)}>Share</button>}
        {!problem && <button type="button" className="gold" disabled={!link} onClick={copy}>{copied ? "Copied" : "Copy"}</button>}
      </div>
    </section>
  );
}
