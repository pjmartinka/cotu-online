import { useEffect } from "react";
import "./AboutBox.css";

// What the "?" button says. Each line in quotes is a paragraph, so add, change
// or remove them freely. The site is public, so nothing private goes here.
const TITLE = "About COTU Online";
const PARAGRAPHS = [
  "A small hand-drawn Portland for a group of friends. Make a character, put it on the map, and see what’s coming up.",
  "Nothing here needs doing. Poke at things and see what happens.",
];

export function AboutBox({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  return (
    <section className="popup about" role="dialog" aria-label={TITLE}>
      <h2>{TITLE}</h2>
      <div className="about-text">
        {PARAGRAPHS.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </div>
      <div className="popup-end">
        <button type="button" autoFocus onClick={onClose}>Close</button>
      </div>
    </section>
  );
}
