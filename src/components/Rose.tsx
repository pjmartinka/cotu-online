import type { ReactNode } from "react";

// The rose from the middle of the app icon: a leaf tip, a petal and a small
// white petal, five times around.
const TURNS = [0, 72, 144, 216, 288];

export function Rose({ className }: { className?: string }) {
  const around = (shape: (turn: string) => ReactNode) => TURNS.map((turn) => shape(`rotate(${turn})`));
  return (
    <svg className={className} viewBox="-42 -42 84 84" stroke="#1d1a38" strokeWidth="3.5" strokeLinejoin="round" aria-hidden="true">
      {around((turn) => <path key={turn} transform={turn} d="M6.5 -20L23 -31.7L20 -6.8Z" fill="#3f9a4f" />)}
      {around((turn) => <circle key={turn} transform={turn} cy="-19.6" r="14.7" fill="#b3203f" />)}
      {around((turn) => <circle key={turn} transform={turn} cy="-14" r="7" fill="#fff6d8" strokeWidth="2.5" />)}
      <circle r="9.5" fill="#ffd55e" />
    </svg>
  );
}
