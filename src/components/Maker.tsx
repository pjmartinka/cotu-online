"use client";

import { useMemo, useState } from "react";
import { CHOICES, CLOTHES_COLORS, type Feature, HAIR_COLORS, type Look, SKINS, randomLook } from "../people/look";
import { NAME_LENGTH } from "../people/me";
import { PersonPicture } from "./PersonPicture";
import "./Maker.css";

type Option = { feature: Feature; label: string; colors?: string[]; crop?: "all" | "head"; slider?: [string, string] };

const TABS: { name: string; options: Option[] }[] = [
  { name: "Face", options: [{ feature: "skin", label: "Skin", colors: SKINS }, { feature: "face", label: "Shape" }, { feature: "nose", label: "Nose" }] },
  { name: "Hair", options: [{ feature: "hairColor", label: "Color", colors: HAIR_COLORS }, { feature: "hair", label: "Style" }, { feature: "beard", label: "Beard" }] },
  { name: "Eyes", options: [{ feature: "eyes", label: "Eyes" }, { feature: "brows", label: "Eyebrows" }, { feature: "glasses", label: "Glasses" }] },
  { name: "Mouth", options: [{ feature: "mouth", label: "Mouth" }] },
  {
    name: "Body",
    options: [
      { feature: "height", label: "Height", slider: ["Short", "Tall"] },
      { feature: "width", label: "Width", slider: ["Narrow", "Wide"] },
    ],
  },
  {
    name: "Clothes",
    options: [
      { feature: "topColor", label: "Top color", colors: CLOTHES_COLORS },
      { feature: "top", label: "Top", crop: "all" },
      { feature: "pantsColor", label: "Pants color", colors: CLOTHES_COLORS },
    ],
  },
  { name: "Hat", options: [{ feature: "balloonColor", label: "Hat and balloon color", colors: CLOTHES_COLORS }, { feature: "hat", label: "Hat" }] },
];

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
};

/** The character maker. */
export function Maker({ start, action, onDone, onCancel, onMove, onNotMe }: Props) {
  const [look, setLook] = useState<Look>(() => start?.look ?? randomLook());
  const [name, setName] = useState(start?.name ?? "");
  const [tab, setTab] = useState(0);
  const [needsName, setNeedsName] = useState(false);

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
        <PersonPicture look={look} width={210} height={250} lively />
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
        <button type="button" onClick={() => setLook(randomLook())}>Surprise me</button>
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
        <div className="maker-panel" id="maker-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
          {TABS[tab].options.map((option) => (
            <Choices key={option.feature} option={option} look={look} onPick={(value) => setLook({ ...look, [option.feature]: value })} />
          ))}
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

function Choices({ option, look, onPick }: { option: Option; look: Look; onPick: (value: number) => void }) {
  const { feature, label, colors, crop = "head", slider } = option;
  const current = look[feature];
  // Bare-headed versions, so a hat never hides the thing being chosen.
  const looks = useMemo(
    () => Array.from({ length: CHOICES[feature] }, (_, i) => ({ ...look, hat: feature === "hat" ? look.hat : 0, [feature]: i })),
    [feature, look],
  );

  if (slider) {
    return (
      <label className="maker-slider">
        <span>{label}</span>
        <span className="maker-range">
          {slider[0]}
          <input type="range" min={0} max={CHOICES[feature] - 1} value={current} onChange={(event) => onPick(Number(event.target.value))} />
          {slider[1]}
        </span>
      </label>
    );
  }
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className={colors ? "maker-colors" : "maker-grid"}>
        {looks.map((version, i) => (
          <button
            key={i}
            type="button"
            className={colors ? "swatch" : "option"}
            style={colors ? { background: colors[i] } : undefined}
            aria-label={`${label} ${i + 1}`}
            aria-pressed={i === current}
            onClick={() => onPick(i)}
          >
            {!colors && <PersonPicture look={version} width={crop === "all" ? 62 : 68} height={crop === "all" ? 84 : 72} crop={crop} />}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
