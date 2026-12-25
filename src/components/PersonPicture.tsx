"use client";

import { useEffect, useRef } from "react";
import { drawPerson } from "../people/drawPerson";
import type { Look } from "../people/look";

type Props = {
  look: Look;
  width: number;
  height: number;
  /** Which part to show: the whole person, or just the head. */
  crop?: "all" | "head";
  /** Shuffles on the spot and blinks. */
  lively?: boolean;
};

const CROPS = {
  all: { x: 0, bottom: 10, tall: 200 },
  head: { x: 0, bottom: -38, tall: 122 },
};

export function PersonPicture({ look, width, height, crop = "all", lively = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const pen = element?.getContext("2d");
    if (!element || !pen) return;
    const sharp = Math.min(3, window.devicePixelRatio || 1);
    element.width = width * sharp;
    element.height = height * sharp;
    const { x, bottom, tall } = CROPS[crop];
    const scale = (height * sharp) / tall;
    const moving = lively && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let request = 0;

    const draw = (time: number) => {
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, element.width, element.height);
      const breath = moving ? 1 + Math.sin(time / 480) * 0.012 : 1;
      pen.setTransform(scale, 0, 0, scale * breath, element.width / 2 + x * scale, element.height - bottom * scale);
      drawPerson(pen, look, { blink: moving && time % 3400 < 130 });
      if (moving) request = requestAnimationFrame(draw);
    };
    draw(1000);
    return () => cancelAnimationFrame(request);
  }, [look, width, height, crop, lively]);

  return <canvas ref={canvas} style={{ width, height }} aria-hidden="true" />;
}
