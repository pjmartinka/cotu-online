"use client";

import { useEffect, useRef } from "react";
import { FACE_SCALE } from "../people/draw/body";
import { eyeSpot } from "../people/draw/face";
import { drawPerson, faceHeight } from "../people/drawPerson";
import type { Look } from "../people/look";

/** Which part to show. */
export type Crop = "all" | "head" | "face" | "eyes" | "nose" | "mouth" | "legs" | "feet";

type Props = {
  look: Look;
  width: number;
  height: number;
  crop?: Crop;
  /** Shuffles on the spot, blinks, and glides between crops. */
  lively?: boolean;
};

type View = { middle: number; tall: number };

/** The middle of the view, and how much fits in it, in the units of drawPerson.ts. */
function viewOf(crop: Crop, look: Look): View {
  const face = faceHeight(look);
  if (crop === "head") return { middle: face - 1, tall: 82 };
  if (crop === "face") return { middle: face + 1, tall: 62 };
  if (crop === "eyes") return { middle: face + eyeSpot(look).y * FACE_SCALE - 3, tall: 19 };
  if (crop === "nose") return { middle: face + 5, tall: 19 };
  if (crop === "mouth") return { middle: face + 14, tall: 19 };
  if (crop === "legs") return { middle: -35, tall: 88 };
  if (crop === "feet") return { middle: -9, tall: 36 };
  return { middle: -84, tall: 194 };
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
      drawPerson(pen, look, { blink: moving && time % 3400 < 130 });
      if (moving) request = requestAnimationFrame(draw);
    };
    if (moving) request = requestAnimationFrame(draw);
    else draw(1);
    return () => cancelAnimationFrame(request);
  }, [look, width, height, crop, lively]);

  return <canvas ref={canvas} style={{ width, height }} aria-hidden="true" />;
}
