"use client";

import { useEffect, useRef } from "react";
import { FACE_SCALE, frameOf } from "../people/draw/body";
import { eyeSpot } from "../people/draw/face";
import { drawPerson, faceHeight } from "../people/drawPerson";
import type { Look } from "../people/look";

/** Which part to show. */
export type Crop = "all" | "chest" | "head" | "face" | "eyes" | "nose" | "mouth" | "legs" | "feet";

type Props = {
  look: Look;
  width: number;
  height: number;
  crop?: Crop;
  /** Shuffles on the spot, blinks, and glides between crops. */
  lively?: boolean;
};

type View = { middle: number; tall: number };

/** From this far below the ground, up. */
const room = (tall: number, below: number): View => ({ middle: below - tall / 2, tall });

/** The middle of the view, and how much fits in it, in the units of drawPerson.ts. */
function viewOf(crop: Crop, look: Look): View {
  const face = faceHeight(look);
  const { shoulder, hip, waist } = frameOf(look);
  if (crop === "head") return { middle: face - 6, tall: 128 };
  if (crop === "face") return { middle: face, tall: 96 };
  if (crop === "eyes") return { middle: face + eyeSpot(look).y * FACE_SCALE - 4, tall: 34 };
  if (crop === "nose") return { middle: face + 7, tall: 32 };
  if (crop === "mouth") return { middle: face + 20, tall: 32 };
  if (crop === "chest") return { middle: (shoulder + hip) / 2 + 1, tall: Math.max(76, hip - shoulder + 15, waist * 2 + 10) };
  if (crop === "legs") return room(Math.max(66, 28 - hip), 10);
  if (crop === "feet") return { middle: -8, tall: 32 };
  return room(Math.max(206, 87 - face), 15);
}

export function PersonPicture({ look, width, height, crop = "all", lively = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const seen = useRef<View>(undefined);

  useEffect(() => {
    const element = canvas.current;
    const pen = element?.getContext("2d");
    if (!element || !pen) return;
    const sharp = Math.min(3, window.devicePixelRatio || 1);
    element.width = width * sharp;
    element.height = height * sharp;
    const target = viewOf(crop, look);
    // Nothing hangs or gets carried in front of a shirt that's being picked.
    const shown = crop === "chest" ? { ...look, extra: 0, hair: 0, beard: 0 } : look;
    const moving = lively && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let request = 0;
    let last = 0;

    const draw = (time: number) => {
      // Glides a share of the remaining way each moment.
      const from = (moving && seen.current) || target;
      const share = last ? 1 - Math.exp((last - time) / 110) : 0;
      const view = { middle: from.middle + (target.middle - from.middle) * share, tall: from.tall + (target.tall - from.tall) * share };
      seen.current = view;
      last = time;
      const scale = (height * sharp) / view.tall;
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, element.width, element.height);
      const breath = moving ? 1 + Math.sin(time / 480) * 0.008 : 1;
      pen.setTransform(scale, 0, 0, scale * breath, element.width / 2, element.height / 2 - view.middle * scale);
      drawPerson(pen, shown, { mood: moving && time % 3400 < 130 ? "blink" : "calm" });
      if (moving) request = requestAnimationFrame(draw);
    };
    if (moving) request = requestAnimationFrame(draw);
    else draw(1);
    return () => cancelAnimationFrame(request);
  }, [look, width, height, crop, lively]);

  return <canvas ref={canvas} style={{ width, height }} aria-hidden="true" />;
}
