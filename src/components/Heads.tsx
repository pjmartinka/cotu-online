import type { Look } from "../people/look";
import { PersonPicture } from "./PersonPicture";
import "./Heads.css";

const MOST = 5;

type Props = {
  people: { id: string; look: Look }[];
  /** They pop up again whenever this changes. */
  about?: string;
};

/** Whoever a panel is about, popping up from behind its top edge. Goes inside the panel, which says their names. */
export function Heads({ people, about = "" }: Props) {
  if (!people.length) return null;
  return (
    <div className="heads" aria-hidden="true">
      {people.slice(0, MOST).map(({ id, look }, i) => (
        <span key={`${about} ${id}`} style={{ animationDelay: `${0.12 + i * 0.09}s` }}>
          <PersonPicture look={look} width={62} height={66} crop="head" />
        </span>
      ))}
    </div>
  );
}
