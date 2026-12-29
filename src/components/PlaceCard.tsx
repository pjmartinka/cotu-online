"use client";

import { type Map as MapLibreMap, Marker } from "maplibre-gl";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Here } from "../map/WhatsHere";
import { blurbOf, linksOf, loadSites } from "../map/links";
import type { Person } from "../people/crew";
import { MY_ID } from "../people/me";
import { type Spot, type Vouched, samePlace } from "../vouches/vouches";
import { PersonPicture } from "./PersonPicture";
import "./PlaceCard.css";

const MOST_HEADS = 5;
const ROOM = { top: 76, side: 10 }; // Pixels to keep clear around the card.

type Props = {
  map: MapLibreMap;
  here: Here;
  vouched: Vouched[];
  /** Everyone in town, for the faces of whoever vouches. */
  people: Person[];
  note?: string;
  /** Missing for a visitor without a character. */
  onVouch?: (spot: Spot, yes: boolean) => void;
  onNeedCharacter: () => void;
  onClose: () => void;
};

/** What's in the building that was tapped, and who vouches for it. */
export function PlaceCard({ map, here, vouched, people, note, onVouch, onNeedCharacter, onClose }: Props) {
  const [holder] = useState(() => {
    const element = document.createElement("div");
    element.className = "place-holder";
    return element;
  });
  const card = useRef<HTMLElement>(null);

  // The order is settled when the card opens, so nothing jumps after a tap.
  const [rows] = useState(() => {
    const [first, ...rest] = here.spots;
    const known = (spot: Spot) => vouched.some((place) => samePlace(place, spot));
    const named = first && first.name === here.title;
    const others = named ? rest : here.spots;
    const sorted = [...others.filter(known), ...others.filter((spot) => !known(spot))];
    return named ? [first, ...sorted] : sorted;
  });
  const [sites, setSites] = useState<Awaited<ReturnType<typeof loadSites>>>();
  useEffect(() => {
    let closed = false;
    loadSites().then((found) => !closed && setSites(found), console.error);
    return () => {
      closed = true;
    };
  }, []);
  const vouchedFor = (spot: Spot) => vouched.find((place) => samePlace(place, spot));
  const [picked, setPicked] = useState(() => here.asked ?? rows.find(vouchedFor) ?? rows[0]);
  const whoFor = (spot?: Spot) => ((spot && vouchedFor(spot)?.by) ?? []).map((id) => people.find((person) => person.id === id)).filter((person) => person !== undefined);
  const heads = whoFor(picked).slice(0, MOST_HEADS);

  useEffect(() => {
    // Or the map would slide, zoom or think the ground was tapped. React listens here too, so it still hears everything.
    const keep = (event: Event) => event.stopPropagation();
    const kinds = ["click", "dblclick", "mousedown", "touchstart", "touchmove", "wheel"];
    for (const kind of kinds) holder.addEventListener(kind, keep, { passive: true });
    const marker = new Marker({ element: holder, anchor: "bottom", offset: [0, -10] }).setLngLat(here.at).addTo(map);
    // The library gives every marker a label of its own, but the card has one.
    holder.removeAttribute("aria-label");
    holder.removeAttribute("role");
    return () => {
      marker.remove();
      for (const kind of kinds) holder.removeEventListener(kind, keep);
    };
  }, [map, holder, here]);

  // Slides the map over if the card opened partly off the screen, or grew past the edge.
  useLayoutEffect(() => {
    const request = requestAnimationFrame(() => {
      if (!card.current) return;
      const { left, right, top } = card.current.getBoundingClientRect();
      const x = left < ROOM.side ? left - ROOM.side : Math.max(0, right - window.innerWidth + ROOM.side);
      const y = Math.min(0, top - ROOM.top);
      if (x || y) map.panBy([x, y], { duration: 350 });
    });
    return () => cancelAnimationFrame(request);
  }, [map, here, sites]);

  useEffect(() => {
    const close = (key: KeyboardEvent) => key.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  const titled = here.title !== undefined && here.title !== rows[0]?.name;
  return createPortal(
    <section ref={card} className="place-card" aria-label={here.title ?? rows[0]?.name}>
      <div className="place-heads" aria-hidden="true">
        {heads.map(({ id, look }, i) => (
          <span key={`${picked?.name} ${id}`} style={{ animationDelay: `${0.12 + i * 0.09}s` }}>
            <PersonPicture look={look} width={62} height={66} crop="head" />
          </span>
        ))}
      </div>
      <div className="place-body">
        {titled && <h2>{here.title}</h2>}
        <ul>
          {rows.map((spot, i) => {
            const names = whoFor(spot).map(({ id, name }) => (id === MY_ID ? "You" : name));
            const mine = names.includes("You");
            const blurb = blurbOf(spot);
            const links = linksOf(spot, sites);
            const Name = i === 0 && !titled ? "h2" : "strong";
            return (
              <li key={`${spot.name} ${spot.at}`} data-picked={(rows.length > 1 && spot.name === picked?.name) || undefined}>
                <button type="button" className="place-name" onClick={() => setPicked(spot)}>
                  <Name>{spot.name}</Name>
                  {i === 0 && here.address && <small>{here.address}</small>}
                  {names.length > 0 && <small className="place-by">{sayWho(names)}</small>}
                </button>
                <button
                  type="button"
                  className="place-vouch"
                  aria-pressed={mine}
                  aria-label={`Vouch for ${spot.name}`}
                  onClick={() => {
                    if (!onVouch) return onNeedCharacter();
                    setPicked(spot);
                    // Said the same way everyone else said it.
                    onVouch(vouchedFor(spot) ?? spot, !mine);
                  }}
                >
                  {mine ? "Vouched" : "Vouch"}
                </button>
                {(blurb || links.length > 0) && (
                  <div className="place-more">
                    {blurb && <p>{blurb}</p>}
                    {links.map(({ text, url }) => (
                      <a key={url} href={url} target="_blank" rel="noopener noreferrer">{text}</a>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {note && rows.some((spot) => vouchedFor(spot)?.by.includes(MY_ID)) && <p>{note}</p>}
      </div>
    </section>,
    holder,
  );
}

function sayWho(names: string[]) {
  const few = names.length > 3 ? [...names.slice(0, 2), `${names.length - 2} others`] : names;
  const list = few.length > 1 ? `${few.slice(0, -1).join(", ")} and ${few[few.length - 1]}` : few[0];
  return `${list} ${names.length > 1 || names[0] === "You" ? "vouch" : "vouches"} for it`;
}
