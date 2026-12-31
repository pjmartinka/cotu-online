import type { View } from "../map/View";
import { type Walker, sizeOf } from "./Crowd";
import { headHeight } from "./drawPerson";
import "./SpeechBubbles.css";

const CLOSE = 16.6; // The zoom level where people start talking.
const GONE = 16.2; // Zoom out this far, and they'll say it again next time.
const EDGE = 8; // Pixels between a bubble and the side of the screen.

type Spot = { walker: Walker; x: number; y: number };

/** Longer messages stay up longer. In seconds. */
const readingTime = (text: string) => 4 + text.length * 0.05;

/**
 * Pops up what people have to say, once each time you get close to them. They
 * take turns, nearest to the middle first, so bubbles never cover each other.
 */
export class SpeechBubbles {
  private readonly bubble = document.createElement("p");
  private talking?: { walker: Walker; text: string; until: number };
  /** What each person has already said since you got close, by their id. */
  private readonly said = new Map<string, string>();
  private timer = 0;

  constructor(
    area: HTMLElement,
    private readonly repaint: () => void,
  ) {
    this.bubble.className = "speech";
    this.bubble.hidden = true;
    area.append(this.bubble);
  }

  remove() {
    clearTimeout(this.timer);
    this.bubble.remove();
  }

  update(spots: Spot[], view: View, tall: number, hidden: (walker: Walker) => boolean) {
    // How far from the middle of the screen: 1 is right at the edge.
    const off = ({ x, y }: Spot) => Math.max(Math.abs(x / view.width - 0.5), Math.abs((y - tall / 2) / view.height - 0.5)) * 2;
    const around = view.zoom < GONE ? [] : spots.filter((spot) => spot.walker.person.says && off(spot) < 1);
    for (const id of this.said.keys()) if (!around.some(({ walker }) => walker.person.id === id)) this.said.delete(id);

    const now = performance.now() / 1000;
    const { talking } = this;
    if (talking && (now > talking.until || !around.some(({ walker }) => walker === talking.walker && walker.person.says === talking.text))) this.stop();
    if (!this.talking && view.zoom >= CLOSE) {
      const next = around
        .filter((spot) => off(spot) < 0.65 && !spot.walker.flight && this.said.get(spot.walker.person.id) !== spot.walker.person.says && !hidden(spot.walker))
        .sort((a, b) => off(a) - off(b))[0];
      if (next) this.start(next.walker, now);
    }

    const spot = around.find(({ walker }) => walker === this.talking?.walker);
    if (!spot) return;
    const half = this.bubble.offsetWidth / 2 + EDGE;
    const x = Math.max(half, Math.min(view.width - half, spot.x));
    this.bubble.style.translate = `calc(${x}px - 50%) calc(${spot.y - tall * sizeOf(spot.walker) * Math.max(1.22, headHeight(spot.walker.person.look) + 0.2)}px - 100%)`;
    this.bubble.style.setProperty("--tail", `${spot.x - x}px`);
  }

  private start(walker: Walker, now: number) {
    const text = walker.person.says!;
    this.talking = { walker, text, until: now + readingTime(text) };
    this.said.set(walker.person.id, text);
    this.bubble.textContent = text;
    this.bubble.hidden = false;
    // The map may be standing still when it's time to stop.
    this.timer = window.setTimeout(this.repaint, readingTime(text) * 1000 + 50);
  }

  private stop() {
    clearTimeout(this.timer);
    this.talking = undefined;
    this.bubble.hidden = true;
  }
}
