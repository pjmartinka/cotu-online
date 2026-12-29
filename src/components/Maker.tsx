"use client";

import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { type Look, countOf, randomLook, starterLook } from "../people/look";
import { NAME_LENGTH } from "../people/me";
import { type Crop, PersonPicture } from "./PersonPicture";
import { type Option, TABS } from "./makerTabs";
import "./Maker.css";

type Props = {
  start?: { name: string; look: Look };
  /** What the main button says. */
  action: string;
  onDone: (name: string, look: Look) => void;
  onCancel: () => void;
  /** For someone already in town: pick home and favorite place again. */
  onMove?: (name: string, look: Look) => void;
  /** For a device that thinks it belongs to someone else. */
  onNotMe?: () => void;
  /** For bringing this character to another device. */
  onElsewhere?: (name: string, look: Look) => void;
};

/** The character maker. */
export function Maker({ start, action, onDone, onCancel, onMove, onNotMe, onElsewhere }: Props) {
  const [look, setLook] = useState<Look>(() => start?.look ?? starterLook());
  const [name, setName] = useState(start?.name ?? "");
  const [tab, setTab] = useState(0);
  // Everyone they had before each "Surprise me", so a good one isn't lost.
  const [earlier, setEarlier] = useState<Look[]>([]);
  const [needsName, setNeedsName] = useState(false);

  const panel = useRef<HTMLDivElement>(null);
  // The small pictures can lag a moment behind a moving slider.
  const slowLook = useDeferredValue(look);
  const { view, options } = TABS[tab];

  useEffect(() => {
    panel.current?.scrollTo(0, 0);
    document.getElementById(`tab-${tab}`)?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [tab]);

  const surprise = () => {
    setEarlier([...earlier, look]);
    setLook(randomLook());
  };

  const finish = (next: (name: string, look: Look) => void) => {
    const tidy = name.trim();
    if (tidy) return next(tidy, look);
    setNeedsName(true);
    document.getElementById("maker-name")?.focus();
  };

  return (
    <form
      className="maker"
      role="dialog"
      aria-label="Character maker"
      onSubmit={(event) => {
        event.preventDefault();
        finish(onDone);
      }}
    >
      <div className="maker-stage">
        <PersonPicture look={look} width={277} height={280} crop={view} lively />
        <label className="maker-name">
          <span>Name</span>
          <input
            id="maker-name"
            value={name}
            maxLength={NAME_LENGTH}
            autoComplete="off"
            aria-invalid={needsName}
            aria-describedby={needsName ? "maker-problem" : undefined}
            onChange={(event) => {
              setName(event.target.value);
              setNeedsName(false);
            }}
          />
        </label>
        {needsName && <p id="maker-problem" className="maker-problem" role="alert">Give your character a name first.</p>}
        <div className="maker-luck">
          <button type="button" onClick={surprise}>Surprise me</button>
          <button
            type="button"
            disabled={!earlier.length}
            onClick={() => {
              setLook(earlier[earlier.length - 1]);
              setEarlier(earlier.slice(0, -1));
            }}
          >
            Go back
          </button>
        </div>
        {onElsewhere && <button type="button" className="maker-not-me" onClick={() => finish(onElsewhere)}>Use on another device</button>}
        {onNotMe && <button type="button" className="maker-not-me" onClick={onNotMe}>This isn’t me</button>}
      </div>

      <div className="maker-choices">
        <div className="maker-tabs" role="tablist" aria-label="Features">
          {TABS.map(({ name: title }, i) => (
            <button key={title} type="button" role="tab" id={`tab-${i}`} aria-selected={i === tab} aria-controls="maker-panel" onClick={() => setTab(i)}>
              {title}
            </button>
          ))}
        </div>
        <div className="maker-panel" id="maker-panel" role="tabpanel" ref={panel} aria-labelledby={`tab-${tab}`}>
          {options.map((option) =>
            option.needs && !look[option.needs] ? null : (
              <Choices key={option.feature} option={option} look={slowLook} current={look[option.feature]} onPick={(value) => setLook({ ...look, [option.feature]: value })} />
            ),
          )}
        </div>
        <div className="maker-end">
          <button type="button" onClick={onCancel}>{start ? "Cancel" : "Back"}</button>
          {onMove && <button type="button" onClick={() => finish(onMove)}>Move my spots</button>}
          <button type="submit" className="gold">{action}</button>
        </div>
      </div>
    </form>
  );
}

const THUMBNAILS: Record<Crop, [number, number]> = { all: [70, 104], chest: [78, 86], head: [70, 76], face: [70, 66], eyes: [74, 48], nose: [74, 48], mouth: [74, 48], legs: [70, 76], feet: [70, 44] };

function Choices({ option, look, current, onPick }: { option: Option; look: Look; current: number; onPick: (value: number) => void }) {
  const { feature, label } = option;
  const count = countOf(feature);
  if (option.kind === "slider") {
    return (
      <label className="maker-slider">
        <span>{label}</span>
        <span className="maker-range">
          <span>{option.ends[0]}</span>
          <input type="range" min={0} max={count - 1} value={current} onChange={(event) => onPick(Number(event.target.value))} />
          <span>{option.ends[1]}</span>
        </span>
      </label>
    );
  }
  const colors = option.kind === "colors" ? option.colors : undefined;
  const first = option.kind === "colors" ? option.first : undefined;
  const early = option.kind === "pictures" ? (option.first ?? []) : [];
  const order = [...early, ...Array.from({ length: count }, (_, i) => i).filter((i) => !early.includes(i))];
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className={colors ? "maker-colors" : "maker-grid"}>
        {order.map((i) => (
          <button
            key={i}
            type="button"
            className={colors ? (i === 0 && first ? "swatch swatch-word" : "swatch") : "option"}
            style={colors ? { background: colors[i] } : undefined}
            aria-label={i === 0 && first ? first : `${label} ${i + 1}`}
            aria-pressed={i === current}
            onClick={() => onPick(i)}
          >
            {i === 0 && first}
            {option.kind === "pictures" && <Thumbnail look={look} option={option} value={i} />}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const Thumbnail = memo(function Thumbnail({ look, option, value }: { look: Look; option: Option & { kind: "pictures" }; value: number }) {
  const { feature, crop = "head" } = option;
  const version = useMemo(() => {
    const next = { ...look, [feature]: value };
    // Hats and glasses come off when they'd hide the thing being chosen.
    if (feature !== "hat" && crop !== "all") next.hat = 0;
    if (crop === "eyes" || crop === "nose" || crop === "mouth") next.glasses = next.hair = next.beard = 0;
    return next;
  }, [look, feature, value, crop]);
  const [width, height] = THUMBNAILS[crop];
  return <PersonPicture look={version} width={width} height={height} crop={crop} />;
});
