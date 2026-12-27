import { useEffect, useRef, useState } from "react";
import { drawSky } from "../weather/drawSky";
import { type Weather, askWeather, skyName } from "../weather/weather";
import "./WeatherSky.css";

const CHECK_EVERY = 15 * 60_000;
const FRAME = 1000 / 24;

/** Today's weather. Missing until it's known, or if it can't be reached. */
export function useWeather() {
  const [weather, setWeather] = useState<Weather>();
  useEffect(() => {
    const ask = () => askWeather().then(setWeather, (error) => console.warn("No weather today.", error));
    ask();
    const timer = window.setInterval(() => document.hidden || ask(), CHECK_EVERY);
    return () => window.clearInterval(timer);
  }, []);
  return weather;
}

/** The weather itself, falling on the map. */
export function WeatherSky({ weather }: { weather: Weather }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const { current } = canvas;
    const pen = current?.getContext("2d");
    if (!current || !pen) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let request = 0;
    let last = -Infinity;
    const draw = (now: number) => {
      if (!calm) request = requestAnimationFrame(draw);
      if (now - last < FRAME) return;
      last = now;
      drawSky(pen, current, weather, now / 1000);
    };
    const fit = () => {
      current.width = current.clientWidth;
      current.height = current.clientHeight;
      drawSky(pen, current, weather, performance.now() / 1000);
    };
    fit();
    request = requestAnimationFrame(draw);
    window.addEventListener("resize", fit);
    return () => {
      cancelAnimationFrame(request);
      window.removeEventListener("resize", fit);
    };
  }, [weather]);
  return <canvas ref={canvas} className="sky" aria-hidden="true" />;
}

/** The corner that says what it's doing out there. */
export function WeatherCorner({ weather }: { weather: Weather }) {
  const { now, high, low } = weather;
  return (
    <p className="weather">
      <SkyPicture weather={weather} />
      <span className="weather-now">{now}°</span>
      <span className="weather-words">
        {skyName(weather)}
        <small>{high}° / {low}°</small>
      </span>
    </p>
  );
}

function SkyPicture({ weather: { sky, night } }: { weather: Weather }) {
  const wet = sky === "drizzle" ? [22] : sky === "rain" || sky === "storm" ? [14, 23, 32] : [];
  return (
    <svg viewBox="0 0 46 44" aria-hidden="true">
      {(sky === "clear" || sky === "breaks") && (
        <g className="weather-light" transform={sky === "clear" ? "translate(23 22)" : "translate(30 16)"}>
          {night ? (
            <path d="M-3 -11.3A11.7 11.7 0 1 1 -10 6A9.5 9.5 0 0 0 -3 -11.3z" />
          ) : (
            <>
              {Array.from({ length: 8 }, (_, i) => <path key={i} d="M0 -13V-18" transform={`rotate(${i * 45})`} />)}
              <circle r="9" />
            </>
          )}
        </g>
      )}
      {sky !== "clear" && sky !== "fog" && <path className="weather-cloud" d="M11 31a8 8 0 0 1 1-15.5 10.5 10.5 0 0 1 20-2 8.8 8.8 0 0 1 3 17.500z" />}
      {sky === "fog" && [12, 21, 30].map((y, i) => <path key={y} className="weather-fog" d={`M${6 + i * 3} ${y}q7 -5 14 0t16 0`} />)}
      {wet.map((x) => <path key={x} className="weather-drop" d={`M${x} 35l-2.5 6`} />)}
      {sky === "snow" && [14, 23, 32].map((x) => <circle key={x} className="weather-flake" cx={x} cy={x === 23 ? 40 : 37} r="2.4" />)}
    </svg>
  );
}
