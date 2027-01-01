import type { Walker } from "./Crowd";

const TIME = 3.5; // Seconds.
const BELOW = 30; // Pixels from someone's feet, which leaves room for their name.

/** A few words right under someone, which go wherever they go. */
export class TapHint {
  private readonly words = document.createElement("p");
  private walker?: Walker;
  private timer = 0;

  constructor(
    area: HTMLElement,
    private readonly repaint: () => void,
  ) {
    this.words.className = "tap-hint outlined";
    this.words.hidden = true;
    area.append(this.words);
  }

  remove() {
    this.hide();
    this.words.remove();
  }

  show(walker: Walker, text: string) {
    this.hide();
    this.walker = walker;
    this.words.textContent = text;
    this.timer = window.setTimeout(() => this.hide(), TIME * 1000);
    this.repaint();
  }

  hide() {
    clearTimeout(this.timer);
    this.walker = undefined;
    this.words.hidden = true;
  }

  update(spots: { walker: Walker; x: number; y: number }[]) {
    if (!this.walker) return;
    const spot = spots.find(({ walker }) => walker === this.walker);
    this.words.hidden = !spot;
    if (spot) this.words.style.translate = `calc(${spot.x}px - 50%) ${spot.y + BELOW}px`;
  }
}
