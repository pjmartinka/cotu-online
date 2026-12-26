// The sign someone holds up now and then, and everything it might say.
import { INK, type Pen, heart, shape, unmirror } from "./pen";

// Seen on bumpers around Portland, mostly. A slash starts a new line.
const SLOGANS = [
  "I ♥/jury/nullification", "Jimmy/Carter/2024", "I ♥/AGING &/DYING", "Too Dumb for/New York City/Too Ugly/for L.A.", "Corndog",
  "Gluten-/Free Lap/Dances", "RESIST/I GUESS", "MY GRASS/IS BLUE", "THE TRUTH/IS OUT/THERE", "Don't even/think about/dating/my dog",
  "Ted Cruz/ate my son", "I am/sasquatch/and I vote", "I ♥/EMO BOYS", "I am/9 years old",
  "I ♥ my/rotten,/ungrateful/cat", "Plant/trees", "I BRAKE FOR/Historical/Markers", "No War/But/CRUST WAR", "CRIMINALIZE/LED/HEADLIGHTS",
  "I ♥ MUD", "I'd rather be/feeling good/all the time", "I BRAKE FOR/TINY GUYS", "my neopet is an/honour student at/HARVARD/LAW SCHOOL",
  "NO ONE'S/STEALING ON/YOUR SHIFT", "MY PUPPY/GIVES A SHIT/ABOUT HONOR/STUDENTS", "HELP!", "JAZZ/RUINED/MY LIFE", "KEEP/TOBIAS/BLUE",
  "STOP/PLATE/TECTONICS", "HONK IF/YOU READ/THE BOOK",
];
export const SIGN_COUNT = SLOGANS.length;

const BOARDS: [board: string, words: string][] = [["#d9b98a", INK], ["#fbfaf5", INK], ["#f3cf4a", INK], ["#2f5fa8", "#fffdf6"], ["#fbfaf5", "#c22f35"], ["#2f7d5b", "#fffdf6"]];
const [WIDE, HIGH] = [112, 74];
const HEART = 0.92; // As wide as this many letters are tall.

/** A board with one of the slogans, around the middle. */
export function placard(pen: Pen, which: number) {
  const lines = SLOGANS[which % SIGN_COUNT].split("/");
  const [board, words] = BOARDS[which % BOARDS.length];
  shape(pen, board, () => pen.rect(-WIDE / 2, -HIGH / 2, WIDE, HIGH), 4);
  pen.save();
  unmirror(pen);
  pen.textAlign = "left";
  pen.textBaseline = "middle";
  const font = (size: number) => `900 ${size}px "Arial Narrow", "Roboto Condensed", Arial, sans-serif`;
  pen.font = font(100);
  // Hearts are drawn, since phones may swap the letter for a picture.
  const pieces = lines.map((line) => line.split(/(♥)/).filter(Boolean).map((text) => ({ text, wide: text === "♥" ? HEART : pen.measureText(text).width / 100 })));
  const widths = pieces.map((line) => line.reduce((sum, { wide }) => sum + wide, 0));
  const size = Math.min((HIGH - 12) / lines.length, (WIDE - 12) / Math.max(...widths), 40);
  pen.font = font(size);
  pieces.forEach((line, i) => {
    let x = (-widths[i] * size) / 2;
    const y = (i - (lines.length - 1) / 2) * size * 1.02;
    for (const { text, wide } of line) {
      if (text === "♥") shape(pen, "#e0394a", () => heart(pen, x + (wide * size) / 2, y - size * 0.02, size * 0.36), board === "#2f5fa8" || board === "#2f7d5b" ? 2 : 0, "#fffdf6");
      else {
        pen.fillStyle = words;
        pen.fillText(text, x, y + size * 0.05);
      }
      x += wide * size;
    }
  });
  pen.restore();
}
