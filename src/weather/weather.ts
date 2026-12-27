// Today's weather, from Open-Meteo. It's free for projects like this one and
// needs no key.
export type Sky = "clear" | "breaks" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "storm";

export type Weather = {
  sky: Sky;
  /** Is the sun down in Portland? */
  night: boolean;
  /** Fahrenheit. */
  now: number;
  high: number;
  low: number;
  /** Miles an hour, from the west if positive. */
  wind: number;
  /** 0 for a few drops to 1 for a downpour. */
  heavy: number;
};

const ADDRESS = `https://api.open-meteo.com/v1/forecast?${new URLSearchParams({
  latitude: "45.52",
  longitude: "-122.67",
  current: "temperature_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m",
  daily: "temperature_2m_max,temperature_2m_min",
  temperature_unit: "fahrenheit",
  wind_speed_unit: "mph",
  timezone: "America/Los_Angeles",
  forecast_days: "1",
})}`;

/** What people here would call it. There are no sun breaks at night. */
const SKY_NAMES: Record<Sky, string> = {
  clear: "Clear",
  breaks: "Sun breaks",
  cloudy: "Gray",
  fog: "Fog",
  drizzle: "Drizzle",
  rain: "Rain",
  snow: "Snow",
  storm: "Thunder",
};

export const skyName = ({ sky, night }: Weather) => (sky === "breaks" && night ? "Some clouds" : SKY_NAMES[sky]);

// The numbers are the weather service's own codes, from 0 to 99.
function readSky(code: number): Pick<Weather, "sky" | "heavy"> {
  if (code <= 1) return { sky: "clear", heavy: 0 };
  if (code === 2) return { sky: "breaks", heavy: 0 };
  if (code < 45) return { sky: "cloudy", heavy: 0 };
  if (code < 50) return { sky: "fog", heavy: 0 };
  if (code < 60) return { sky: "drizzle", heavy: 0.15 };
  if (code >= 95) return { sky: "storm", heavy: 0.9 };
  // Within each kind, light ones end in 0 or 1, and heavy ones in 5 or more.
  if ((code >= 70 && code < 80) || code >= 85) return { sky: "snow", heavy: code === 75 || code === 86 ? 1 : 0.5 };
  return { sky: "rain", heavy: [65, 67, 82].includes(code) ? 1 : [63, 81].includes(code) ? 0.65 : 0.35 };
}

/** Throws if the weather can't be reached. */
export async function askWeather(): Promise<Weather> {
  const response = await fetch(ADDRESS, { credentials: "omit", signal: AbortSignal.timeout(15_000) });
  const { current, daily } = await response.json();
  const weather = {
    ...readSky(current.weather_code),
    night: current.is_day === 0,
    now: Math.round(current.temperature_2m),
    high: Math.round(daily.temperature_2m_max[0]),
    low: Math.round(daily.temperature_2m_min[0]),
    wind: -Math.sin((current.wind_direction_10m * Math.PI) / 180) * current.wind_speed_10m,
  };
  if (!Object.values(weather).every((value) => typeof value !== "number" || Number.isFinite(value))) throw new Error("The weather made no sense");
  return weather;
}
