"use client";

import type { Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { START } from "../map/camera";
import { AERIAL, CITY } from "../map/sources";
import type { Background, MapStatus } from "../map/types";
import "maplibre-gl/dist/maplibre-gl.css";
import "./CityMap.css";

// A stray missing photo is barely visible, so only speak up when there are several.
const MISSING_PHOTOS_TO_MENTION = 8;

export function CityMap() {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [status, setStatus] = useState<MapStatus>("loading");
  const [background, setBackground] = useState<Background>("drawn");
  const [aerialFailures, setAerialFailures] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function start() {
      // Loaded here because the map library only works inside a browser.
      const { createMap } = await import("../map/createMap");
      if (cancelled || !container.current) return;
      const map = await createMap(container.current);
      if (cancelled) return map.remove();
      mapRef.current = map;

      // The library reports "load" even when the city data failed to arrive, so
      // an earlier failure has to win.
      map.once("load", () => setStatus((now) => (now === "failed" ? now : "ready")));
      map.on("error", (event) => {
        console.error(event.error);
        const source = (event as { sourceId?: string }).sourceId;
        if (source === AERIAL) setAerialFailures((count) => count + 1);
        // Before the first view is up, a city problem or an error in our own map
        // style means there's nothing to show. After that, one missing tile is
        // not worth covering a working map for.
        else if (!source || source === CITY) setStatus((now) => (now === "loading" ? "failed" : now));
      });
    }

    start().catch((error) => {
      console.error(error);
      if (!cancelled) setStatus("failed");
    });

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  async function chooseBackground(next: Background) {
    if (!mapRef.current) return;
    const { showBackground } = await import("../map/createMap");
    setAerialFailures(0);
    setBackground(next);
    showBackground(mapRef.current, next);
  }

  const ready = status === "ready";

  return (
    <main className="city">
      <div ref={container} className="city-map" aria-label="Map of Portland, Oregon" />

      <h1 className="wordmark">COTU</h1>

      <div className="dock">
        <div className="switch" role="group" aria-label="Map background">
          <button
            type="button"
            aria-pressed={background === "drawn"}
            disabled={!ready}
            onClick={() => chooseBackground("drawn")}
          >
            Model
          </button>
          <button
            type="button"
            aria-pressed={background === "aerial"}
            disabled={!ready}
            onClick={() => chooseBackground("aerial")}
          >
            Photo
          </button>
        </div>
        <button type="button" className="round" aria-label="Zoom out" disabled={!ready} onClick={() => mapRef.current?.zoomOut()}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" /></svg>
        </button>
        <button type="button" className="round" aria-label="Zoom in" disabled={!ready} onClick={() => mapRef.current?.zoomIn()}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12M10 4v12" /></svg>
        </button>
        <button type="button" className="home" disabled={!ready} onClick={() => mapRef.current?.flyTo(START)}>
          Downtown
        </button>
      </div>

      {status === "loading" && (
        <p className="notice" role="status">Setting up the city…</p>
      )}
      {status === "failed" && (
        <div className="notice" role="alert">
          <p>The map couldn’t load. Check your connection, then try again.</p>
          <button type="button" onClick={() => window.location.reload()}>Try again</button>
        </div>
      )}
      {ready && background === "aerial" && aerialFailures >= MISSING_PHOTOS_TO_MENTION && (
        <p className="notice notice-low" role="status">Some aerial photos aren’t loading. The model view still works.</p>
      )}
    </main>
  );
}
