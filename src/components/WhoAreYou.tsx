"use client";

import { useState } from "react";
import type { Person } from "../people/crew";
import { PersonPicture } from "./PersonPicture";
import "./WhoAreYou.css";

type Props = {
  /** Missing while the town is still loading. */
  friends?: Person[];
  /** Only a private link can show who someone is. */
  locked: boolean;
  /** Settles once the town has answered. */
  onClaim: (friend: Person) => Promise<void>;
  onNew: () => void;
  onCancel: () => void;
};

/** For someone already in town, on a device that doesn't know them yet. */
export function WhoAreYou({ friends, locked, onClaim, onNew, onCancel }: Props) {
  const [pickedId, setPickedId] = useState<string>();
  const picked = friends?.find(({ id }) => id === pickedId);
  const [asking, setAsking] = useState(false);
  if (locked) {
    return (
      <section className="popup who" role="dialog" aria-label="Already have a character?">
        <h2>Bring your character over</h2>
        <p>On the device you made it with, tap your name in the corner, then “Use on another device”. Open the link it gives you here.</p>
        <div className="popup-end">
          <button type="button" onClick={onCancel}>Back</button>
          <button type="button" onClick={onNew}>I’m new here</button>
        </div>
      </section>
    );
  }
  const sorted = [...(friends ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <section className="popup who" role="dialog" aria-label="Which one is you?">
      <h2>Which one is you?</h2>
      {!friends && <p role="status">Finding your friends…</p>}
      {friends && !friends.length && <p>Nobody has moved in yet. You’re the first!</p>}
      <ul>
        {sorted.map((friend) => (
          <li key={friend.id}>
            <button type="button" aria-pressed={friend.id === pickedId} onClick={() => setPickedId(friend.id)}>
              <PersonPicture look={friend.look} width={64} height={68} crop="head" />
              <span>{friend.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="popup-end">
        <button type="button" onClick={onCancel}>Back</button>
        <button type="button" onClick={onNew}>I’m new here</button>
        <button
          type="button"
          className="gold"
          disabled={!picked || asking}
          onClick={async () => {
            if (!picked) return;
            setAsking(true);
            await onClaim(picked);
            setAsking(false);
          }}
        >
          {asking ? "One moment…" : "That’s me"}
        </button>
      </div>
    </section>
  );
}
