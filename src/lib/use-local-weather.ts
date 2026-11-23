"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  type WeatherConditions,
  campusAreaName,
  placeFromGeocode,
  rainIntensityFor,
  weatherSceneFor,
} from "./local-weather";
import { useLocalDaylight } from "./use-local-daylight";

type Coordinates = { latitude: number; longitude: number; source: "campus" | "device" };
type Place = { key: string; name: string; at: number };
const CAMPUS: Coordinates = { latitude: -5.36, longitude: 105.31, source: "campus" };
const REFRESH_MS = 5 * 60_000;
const STALE_MS = 20 * 60_000;
const PLACE_CACHE_KEY = "ifa-weather-place-v1";
const PLACE_CACHE_TTL_MS = 24 * 60 * 60_000;
const memoryPlaceCache = new Map<string, Place>();
const coordinateKey = (location: Coordinates) => `${location.latitude},${location.longitude}`;
const numeric = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

async function hashCoordinateKey(key: string): Promise<string | null> {
  if (typeof crypto === "undefined" || !crypto.subtle) return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function cachedMemoryPlace(key: string): Place | null {
  const cached = memoryPlaceCache.get(key);
  if (cached && Date.now() - cached.at < PLACE_CACHE_TTL_MS) return cached;
  memoryPlaceCache.delete(key);
  return null;
}

async function cachedSessionPlace(key: string): Promise<Place | null> {
  try {
    const hash = await hashCoordinateKey(key);
    if (!hash) return null;
    const cached = JSON.parse(sessionStorage.getItem(PLACE_CACHE_KEY) ?? "null");
    if (
      cached?.hash === hash &&
      typeof cached.name === "string" &&
      cached.name.trim() &&
      typeof cached.at === "number" &&
      Date.now() - cached.at < PLACE_CACHE_TTL_MS
    ) {
      const place: Place = { key, name: cached.name, at: cached.at };
      memoryPlaceCache.set(key, place);
      return place;
    }
  } catch {
    /* Private browsing may disable storage. */
  }
  return null;
}

async function cachePlace(place: Place): Promise<void> {
  memoryPlaceCache.set(place.key, place);
  try {
    const hash = await hashCoordinateKey(place.key);
    if (!hash) return;
    sessionStorage.setItem(
      PLACE_CACHE_KEY,
      JSON.stringify({ hash, name: place.name, at: place.at }),
    );
  } catch {
    /* Optional cache. */
  }
}

/** One weather, location and scene model for the public and authenticated UI. */
export function useLocalWeather() {
  const [location, setLocation] = useState<Coordinates>(CAMPUS);
  const [place, setPlace] = useState<Place | null>(null);
  const [locating, setLocating] = useState(true);
  const [resolvingPlace, setResolvingPlace] = useState(false);
  const [conditions, setConditions] = useState<WeatherConditions | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshIndex, setRefreshIndex] = useState(0);
  const locationRequest = useRef(0);
  const geocodeRequest = useRef<AbortController | null>(null);

  const locate = useCallback(() => {
    const requestId = ++locationRequest.current;
    geocodeRequest.current?.abort();
    setLocating(true);
    setResolvingPlace(false);
    const fallback = () => {
      if (requestId !== locationRequest.current) return;
      setLocation(CAMPUS);
      setPlace(null);
      setLocating(false);
    };
    if (!navigator.geolocation) return fallback();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (requestId !== locationRequest.current) return;
        const next: Coordinates = {
          latitude: Number(coords.latitude.toFixed(2)),
          longitude: Number(coords.longitude.toFixed(2)),
          source: "device",
        };
        const key = coordinateKey(next);
        const cached = cachedMemoryPlace(key);
        setLocation(next);
        setPlace(cached);
        setLocating(false);
        if (cached) return;
        setResolvingPlace(true);
        const controller = new AbortController();
        geocodeRequest.current = controller;
        const timer = window.setTimeout(() => controller.abort(), 10_000);
        // BigDataCloud moved this endpoint to api-bdc.io (the old hostname now answers
        // with a 307 redirect there, which the CSP connect-src rightly refuses to
        // follow), so call the new host directly.
        // This provider's free endpoint must be called by the browser, with
        // current, consented GPS coordinates, never through a server proxy.
        const url = new URL("https://api-bdc.io/data/reverse-geocode-client");
        url.searchParams.set("latitude", coords.latitude.toString());
        url.searchParams.set("longitude", coords.longitude.toString());
        url.searchParams.set("localityLanguage", "id");
        void (async () => {
          const sessionCached = await cachedSessionPlace(key);
          if (sessionCached) {
            if (!controller.signal.aborted && requestId === locationRequest.current) {
              setPlace(sessionCached);
            }
            return;
          }
          for (let attempt = 0; attempt < 2 && !controller.signal.aborted; attempt++) {
            try {
              const response = await fetch(url, {
                signal: controller.signal,
                credentials: "omit",
                referrerPolicy: "no-referrer",
              });
              if (response.status >= 400 && response.status < 500 && response.status !== 408) break;
              if (!response.ok) throw new Error("Place lookup unavailable");
              const name = placeFromGeocode(await response.json());
              if (!name) break;
              if (!controller.signal.aborted && requestId === locationRequest.current) {
                const resolved = { key, name, at: Date.now() };
                setPlace(resolved);
                await cachePlace(resolved);
              }
              break;
            } catch {
              if (!attempt && !controller.signal.aborted)
                await new Promise<void>((resolve) => window.setTimeout(resolve, 1000));
            }
          }
        })().finally(() => {
          window.clearTimeout(timer);
          if (requestId === locationRequest.current) setResolvingPlace(false);
        });
      },
      fallback,
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60_000 },
    );
  }, []);

  useEffect(() => {
    locate();
    return () => {
      locationRequest.current += 1;
      geocodeRequest.current?.abort();
    };
  }, [locate]);

  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;
    let fetchedAt = 0;
    const update = async () => {
      if (inFlight || controller.signal.aborted) return;
      inFlight = true;
      setLoading(true);
      try {
        const response = await fetch("/api/dashboard/weather", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ latitude: location.latitude, longitude: location.longitude }),
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Weather unavailable");
        const data = await response.json();
        if (
          numeric(data.temperature) === null ||
          numeric(data.feelsLike) === null ||
          numeric(data.code) === null ||
          typeof data.isDay !== "boolean" ||
          typeof data.timezone !== "string" ||
          typeof data.time !== "string"
        )
          throw new Error("Invalid weather response");
        new Intl.DateTimeFormat("en", { timeZone: data.timezone }).format();
        if (controller.signal.aborted) return;
        fetchedAt = Date.now();
        setConditions({
          ...data,
          sunrise: numeric(data.sunrise),
          sunset: numeric(data.sunset),
          humidity: numeric(data.humidity),
          dewPoint: numeric(data.dewPoint),
          cloudCover: numeric(data.cloudCover),
          precipitation: numeric(data.precipitation),
          windSpeed: numeric(data.windSpeed),
          receivedAt: fetchedAt,
          locationKey: coordinateKey(location),
        });
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        inFlight = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    const onVisible = () => {
      if (!document.hidden && Date.now() - fetchedAt >= REFRESH_MS) void update();
    };
    void update();
    const timer = window.setInterval(onVisible, REFRESH_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [location, refreshIndex]);

  const current = conditions?.locationKey === coordinateKey(location) ? conditions : null;
  const clock = useLocalDaylight(current?.timezone);
  const stale =
    current !== null && clock.now !== null && clock.now - current.receivedAt >= STALE_MS;
  const weather = stale ? null : current;
  // Never substitute another town's cached name after the device moves.
  const locationName =
    location.source === "campus"
      ? "Lampung Selatan"
      : place?.key === coordinateKey(location)
        ? place.name
        : campusAreaName(location.latitude, location.longitude);

  return {
    ...clock,
    location,
    locationName,
    locating,
    resolvingPlace,
    weather,
    loading,
    failed,
    stale,
    scene: weatherSceneFor(weather, clock.isNight),
    intensity: rainIntensityFor(weather),
    locate,
    refresh: () => setRefreshIndex((value) => value + 1),
  };
}
