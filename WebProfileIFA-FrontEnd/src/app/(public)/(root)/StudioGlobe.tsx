"use client";

import {
  Check,
  Compass,
  Copy,
  ExternalLink,
  Globe2,
  LocateFixed,
  Map as MapIcon,
  Navigation,
  RefreshCw,
  Satellite,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { tierPixelRatio, type FrameClock } from "./render-clock";
import { advanceGlobeRotation } from "./studio-globe-motion";
import { drawGlobeTexture, type GlobeCountry } from "./studio-globe-texture";
import styles from "./StudioGlobe.module.css";

// The canvas covers 3.4375 × 3.906 scene units; the scene origin is the centre
// of the base, which rests on the desk.
const VIEW = { left: -1.71875, right: 1.71875, top: 3.359, bottom: -0.547 };
const TILT = 0.41;
const CENTRE_Y = 2.05;
const RING_RADIUS = 1.09;
// Longitude 105° E faces the room when the globe is first drawn.
const START_ROTATION = 2.79;
const STUDIO_COORDS = { latitude: -5.358264, longitude: 105.314849 };

type FallbackLocation = { latitude: number; longitude: number; source: "campus" | "device" };

type GeoFix = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  source: "gps" | "fallback";
};

function brassMaterial() {
  return new THREE.MeshStandardMaterial({ color: 0xc9974a, metalness: 1, roughness: 0.3 });
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function zoomForAccuracy(accuracy: number | null, source: "gps" | "fallback"): number {
  if (source === "fallback") return 15;
  if (accuracy === null) return 15;
  if (accuracy <= 40) return 17;
  if (accuracy <= 150) return 16;
  if (accuracy <= 600) return 15;
  if (accuracy <= 2500) return 13;
  return 12;
}

function detailedPlaceFromGeocode(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  const parts: string[] = [];
  const pushUnique = (raw: unknown) => {
    if (typeof raw !== "string") return;
    const cleaned = raw.trim();
    if (!cleaned) return;
    const normalized = cleaned === "South Lampung" ? "Lampung Selatan" : cleaned;
    if (!parts.some((existing) => existing.toLowerCase() === normalized.toLowerCase())) {
      parts.push(normalized);
    }
  };
  pushUnique(data.locality);
  pushUnique(data.city);
  pushUnique(data.principalSubdivision);
  pushUnique(data.countryName);
  return parts.length ? parts.slice(0, 3).join(", ").slice(0, 120) : null;
}

const globeCopy = {
  id: {
    buttonLabel: "Globe meja — klik untuk melihat posisi Anda di peta secara akurat",
    heading: "POSISI ANDA DI PETA",
    subtitleGps: "Koordinat GPS akurat perangkat Anda",
    subtitleFallback: "Lokasi acuan (aktifkan GPS untuk posisi presisi)",
    locking: "Mengunci sinyal GPS akurat…",
    gpsAccurate: "GPS Akurat",
    gpsApprox: "Lokasi Perangkat",
    fallbackBadge: "Acuan Studio",
    deniedNote: "Izin lokasi browser belum diizinkan. Izinkan akses lokasi lalu tekan Perbarui GPS untuk posisi akurat.",
    unsupportedNote: "Browser tidak mendukung GPS. Menampilkan lokasi acuan studio.",
    locationLabel: "Lokasi",
    coordsLabel: "Koordinat",
    accuracyLabel: "Akurasi",
    distanceLabel: "Jarak ke Studio",
    findingPlace: "Mencari nama lokasi…",
    studioPlace: "ITERA, Lampung Selatan",
    mapRoad: "Peta",
    mapSatellite: "Satelit",
    refreshGps: "Perbarui GPS",
    openMaps: "Buka Google Maps",
    copyCoords: "Salin koordinat",
    copied: "Tersalin",
    close: "Tutup peta lokasi",
    mapTitle: "Peta interaktif posisi Anda",
  },
  en: {
    buttonLabel: "Desk globe — click to view your accurate location on the map",
    heading: "YOUR LOCATION MAP",
    subtitleGps: "High-accuracy GPS position from your device",
    subtitleFallback: "Reference location (enable GPS for exact position)",
    locking: "Locking high-accuracy GPS…",
    gpsAccurate: "Accurate GPS",
    gpsApprox: "Device Location",
    fallbackBadge: "Studio Reference",
    deniedNote: "Location permission is blocked. Allow location access and click Refresh GPS for your exact spot.",
    unsupportedNote: "Geolocation is unavailable in this browser. Showing studio reference.",
    locationLabel: "Location",
    coordsLabel: "Coordinates",
    accuracyLabel: "Accuracy",
    distanceLabel: "Distance to Studio",
    findingPlace: "Resolving address…",
    studioPlace: "ITERA, South Lampung",
    mapRoad: "Map",
    mapSatellite: "Satellite",
    refreshGps: "Refresh GPS",
    openMaps: "Open Google Maps",
    copyCoords: "Copy coordinates",
    copied: "Copied",
    close: "Close location map",
    mapTitle: "Interactive map of your position",
  },
} as const;

function GlobeLocationPopup({
  locale,
  fallbackLocation,
  fallbackLocationName,
  onClose,
}: {
  locale: "id" | "en";
  fallbackLocation?: FallbackLocation;
  fallbackLocationName?: string | null;
  onClose: () => void;
}) {
  const t = globeCopy[locale];
  const number = new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US", {
    maximumFractionDigits: 1,
  });

  const initialFallback: GeoFix = fallbackLocation
    ? {
        latitude: fallbackLocation.latitude,
        longitude: fallbackLocation.longitude,
        accuracy: null,
        source: "fallback",
      }
    : {
        latitude: STUDIO_COORDS.latitude,
        longitude: STUDIO_COORDS.longitude,
        accuracy: null,
        source: "fallback",
      };

  const [fix, setFix] = useState<GeoFix>(initialFallback);
  const [mapCenter, setMapCenter] = useState<{ latitude: number; longitude: number; zoom: number }>(
    () => ({
      latitude: initialFallback.latitude,
      longitude: initialFallback.longitude,
      zoom: zoomForAccuracy(initialFallback.accuracy, initialFallback.source),
    }),
  );
  const [placeLabel, setPlaceLabel] = useState<string | null>(
    fallbackLocationName ?? (fallbackLocation?.source === "device" ? null : t.studioPlace),
  );
  const [resolvingPlace, setResolvingPlace] = useState(false);
  const [locating, setLocating] = useState(true);
  const [statusError, setStatusError] = useState<"denied" | "unsupported" | null>(null);
  const [mapMode, setMapMode] = useState<"m" | "h">("m");
  const [copied, setCopied] = useState(false);

  const watchIdRef = useRef<number | null>(null);
  const lockTimerRef = useRef<number | null>(null);
  const geocodeAbortRef = useRef<AbortController | null>(null);
  const lastGeocodeKeyRef = useRef<string>("");

  const stopWatch = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (lockTimerRef.current !== null) {
      window.clearTimeout(lockTimerRef.current);
      lockTimerRef.current = null;
    }
  }, []);

  const reverseGeocode = useCallback(
    (latitude: number, longitude: number) => {
      const key = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
      if (key === lastGeocodeKeyRef.current) return;
      lastGeocodeKeyRef.current = key;
      geocodeAbortRef.current?.abort();
      const controller = new AbortController();
      geocodeAbortRef.current = controller;
      setResolvingPlace(true);
      const url = new URL("https://api-bdc.io/data/reverse-geocode-client");
      url.searchParams.set("latitude", latitude.toString());
      url.searchParams.set("longitude", longitude.toString());
      url.searchParams.set("localityLanguage", locale);
      void fetch(url, {
        signal: controller.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (controller.signal.aborted) return;
          const resolved = detailedPlaceFromGeocode(data);
          if (resolved) setPlaceLabel(resolved);
        })
        .catch(() => {
          /* Keep existing place label if reverse geocoding is unavailable. */
        })
        .finally(() => {
          if (!controller.signal.aborted) setResolvingPlace(false);
        });
    },
    [locale],
  );

  const lockGps = useCallback(() => {
    stopWatch();
    setStatusError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatusError("unsupported");
      setLocating(false);
      return;
    }
    setLocating(true);
    let bestAccuracy = Number.POSITIVE_INFINITY;
    let gotAnyFix = false;

    const acceptPosition = ({ coords }: GeolocationPosition) => {
      const acc = Number.isFinite(coords.accuracy) ? Math.round(coords.accuracy) : null;
      if (gotAnyFix && acc !== null && acc > bestAccuracy + 10) return;
      if (acc !== null) bestAccuracy = Math.min(bestAccuracy, acc);
      gotAnyFix = true;

      const nextFix: GeoFix = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: acc,
        source: "gps",
      };
      setFix(nextFix);
      setStatusError(null);

      const nextZoom = zoomForAccuracy(acc, "gps");
      setMapCenter((prev) => {
        const moved =
          Math.abs(prev.latitude - coords.latitude) > 0.00015 ||
          Math.abs(prev.longitude - coords.longitude) > 0.00015 ||
          prev.zoom !== nextZoom;
        return moved
          ? { latitude: coords.latitude, longitude: coords.longitude, zoom: nextZoom }
          : prev;
      });
      reverseGeocode(coords.latitude, coords.longitude);

      if (acc !== null && acc <= 25) {
        stopWatch();
        setLocating(false);
      }
    };

    const handleError = (error: GeolocationPositionError) => {
      if (gotAnyFix) {
        stopWatch();
        setLocating(false);
        return;
      }
      if (error.code === error.PERMISSION_DENIED) {
        setStatusError("denied");
      }
      stopWatch();
      setLocating(false);
    };

    watchIdRef.current = navigator.geolocation.watchPosition(acceptPosition, handleError, {
      enableHighAccuracy: true,
      timeout: 14_000,
      maximumAge: 15_000,
    });

    // Stop refining after 8.5s to preserve battery while keeping the tightest fix.
    lockTimerRef.current = window.setTimeout(() => {
      stopWatch();
      setLocating(false);
    }, 8500);
  }, [reverseGeocode, stopWatch]);

  useEffect(() => {
    lockGps();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      stopWatch();
      geocodeAbortRef.current?.abort();
    };
  }, [lockGps, onClose, stopWatch]);

  const coordsText = `${fix.latitude.toFixed(6)}, ${fix.longitude.toFixed(6)}`;
  const distanceKm = haversineKm(
    fix.latitude,
    fix.longitude,
    STUDIO_COORDS.latitude,
    STUDIO_COORDS.longitude,
  );
  const distanceText =
    distanceKm < 1
      ? `${Math.round(distanceKm * 1000)} m`
      : `${number.format(distanceKm)} km`;

  const embedUrl = `https://www.google.com/maps?q=${mapCenter.latitude.toFixed(6)},${mapCenter.longitude.toFixed(6)}&z=${mapCenter.zoom}&t=${mapMode}&hl=${locale}&output=embed`;
  const externalUrl = `https://www.google.com/maps?q=${fix.latitude.toFixed(6)},${fix.longitude.toFixed(6)}`;

  const badgeTone =
    fix.source === "gps" && fix.accuracy !== null && fix.accuracy <= 60
      ? "exact"
      : fix.source === "gps"
        ? "device"
        : "fallback";
  const badgeText =
    fix.source === "gps"
      ? fix.accuracy !== null
        ? `${fix.accuracy <= 60 ? t.gpsAccurate : t.gpsApprox} · ±${fix.accuracy} m`
        : t.gpsApprox
      : t.fallbackBadge;

  const copyCoords = () => {
    if (!navigator.clipboard) return;
    void navigator.clipboard.writeText(coordsText).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className={styles.mapBackdrop}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={styles.mapDialog}
        role="dialog"
        aria-modal="true"
        aria-label={t.heading}
        data-globe-map-dialog
      >
        <header className={styles.mapHead}>
          <div className={styles.mapTitleGroup}>
            <span className={styles.mapTitle}>
              <Globe2 aria-hidden="true" />
              <strong>{t.heading}</strong>
            </span>
            <p className={styles.mapSubtitle}>
              {locating
                ? t.locking
                : fix.source === "gps"
                  ? t.subtitleGps
                  : t.subtitleFallback}
            </p>
          </div>
          <div className={styles.mapHeadRight}>
            <span className={styles.mapBadge} data-tone={badgeTone}>
              <i aria-hidden="true" />
              {badgeText}
            </span>
            <button
              type="button"
              className={styles.mapClose}
              onClick={onClose}
              aria-label={t.close}
              title={t.close}
            >
              <X aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className={styles.mapViewport}>
          <iframe
            key={`${mapCenter.latitude.toFixed(4)}-${mapCenter.longitude.toFixed(4)}-${mapCenter.zoom}-${mapMode}`}
            src={embedUrl}
            title={t.mapTitle}
            className={styles.mapFrame}
            loading="eager"
            referrerPolicy="no-referrer-when-downgrade"
          />
          <span className={styles.mapCorners} aria-hidden="true" />
        </div>

        {statusError && (
          <p className={styles.mapNotice} role="status">
            {statusError === "denied" ? t.deniedNote : t.unsupportedNote}
          </p>
        )}

        <dl className={styles.mapMeta}>
          <div className={styles.mapMetaWide}>
            <dt>
              <LocateFixed aria-hidden="true" />
              {t.locationLabel}
            </dt>
            <dd>{placeLabel ?? (resolvingPlace ? t.findingPlace : t.studioPlace)}</dd>
          </div>
          <div>
            <dt>
              <Compass aria-hidden="true" />
              {t.coordsLabel}
            </dt>
            <dd className={styles.mapCoordsRow}>
              <span>{coordsText}</span>
              <button
                type="button"
                className={styles.copyBtn}
                onClick={copyCoords}
                aria-label={t.copyCoords}
                title={copied ? t.copied : t.copyCoords}
              >
                {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              </button>
            </dd>
          </div>
          <div>
            <dt>
              <Navigation aria-hidden="true" />
              {t.distanceLabel}
            </dt>
            <dd>{distanceText}</dd>
          </div>
        </dl>

        <footer className={styles.mapActions}>
          <div className={styles.mapModeSwitch} role="group" aria-label="Map style">
            <button
              type="button"
              aria-pressed={mapMode === "m"}
              onClick={() => setMapMode("m")}
            >
              <MapIcon aria-hidden="true" />
              {t.mapRoad}
            </button>
            <button
              type="button"
              aria-pressed={mapMode === "h"}
              onClick={() => setMapMode("h")}
            >
              <Satellite aria-hidden="true" />
              {t.mapSatellite}
            </button>
          </div>
          <div className={styles.mapActionLinks}>
            <button
              type="button"
              className={styles.mapActionBtn}
              onClick={lockGps}
              disabled={locating}
            >
              <RefreshCw
                aria-hidden="true"
                className={locating ? styles.spinning : undefined}
              />
              {t.refreshGps}
            </button>
            <a
              href={externalUrl}
              target="_blank"
              rel="noreferrer"
              className={styles.mapActionBtn}
            >
              {t.openMaps}
              <ExternalLink aria-hidden="true" />
            </a>
          </div>
        </footer>
      </section>
    </div>,
    document.body,
  );
}

export function StudioGlobe({
  clock,
  locale = "id",
  fallbackLocation,
  fallbackLocationName,
}: {
  clock: FrameClock;
  locale?: "id" | "en";
  fallbackLocation?: FallbackLocation;
  fallbackLocationName?: string | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spinBoostRef = useRef(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    } catch (error) {
      console.error("Unable to render the studio globe:", error);
      return;
    }
    renderer.setPixelRatio(tierPixelRatio(clock.tier));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    const environmentGenerator = new THREE.PMREMGenerator(renderer);
    const environment = environmentGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.22;

    // Looking down on the desk, as the photograph does.
    const camera = new THREE.OrthographicCamera(VIEW.left, VIEW.right, VIEW.top, VIEW.bottom, 0.1, 40);
    const pitch = THREE.MathUtils.degToRad(18);
    camera.position.set(0, 10 * Math.sin(pitch), 10 * Math.cos(pitch));
    camera.lookAt(0, 0, 0);

    // The desk lamp sits to the upper left of the globe.
    scene.add(new THREE.AmbientLight(0x2a1e15, 0.35));
    const key = new THREE.DirectionalLight(0xffc07a, 4.6);
    key.position.set(-7, 3.5, 2.5);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x7f9bb8, 0.3);
    fill.position.set(6, 0.5, 3);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xff9d4d, 1.4);
    rim.position.set(3, 3, -5);
    scene.add(rim);

    const brass = brassMaterial();
    const globeMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x1d4d70,
      roughness: 0.62,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.07,
    });

    const frame = new THREE.Group();
    frame.position.y = CENTRE_Y;
    frame.rotation.z = TILT;
    scene.add(frame);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), globeMaterial);
    globe.rotation.y = START_ROTATION;
    frame.add(globe);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_RADIUS, 0.038, 12, 64), brass);
    ring.rotation.y = 0.5;
    frame.add(ring);
    const poleGeometry = new THREE.CylinderGeometry(0.075, 0.075, 0.07, 16);
    const knobGeometry = new THREE.SphereGeometry(0.055, 14, 10);
    for (const direction of [1, -1]) {
      const cap = new THREE.Mesh(poleGeometry, brass);
      cap.position.y = direction * (RING_RADIUS + 0.01);
      frame.add(cap);
      const knob = new THREE.Mesh(knobGeometry, brass);
      knob.position.y = direction * (RING_RADIUS + 0.06);
      frame.add(knob);
    }

    const southPole = new THREE.Vector3(0, -RING_RADIUS, 0).applyEuler(new THREE.Euler(0, 0, TILT)).add(new THREE.Vector3(0, CENTRE_Y, 0));
    const armGeometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.5, 0),
      new THREE.Vector3(0, 0.84, 0),
      new THREE.Vector3(0.2, 0.99, 0),
      southPole,
    ]), 28, 0.04, 10);
    const arm = new THREE.Mesh(armGeometry, brass);
    scene.add(arm);

    const baseGeometry = new THREE.LatheGeometry([
      [0, 0], [0.6, 0], [0.62, 0.02], [0.62, 0.06], [0.58, 0.09], [0.5, 0.1], [0.42, 0.13],
      [0.3, 0.16], [0.22, 0.22], [0.14, 0.3], [0.1, 0.4], [0.085, 0.55], [0, 0.55],
    ].map(([radius, height]) => new THREE.Vector2(radius, height)), 48);
    const base = new THREE.Mesh(baseGeometry, brass);
    scene.add(base);

    // A soft contact shadow, pushed away from the lamp.
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = shadowCanvas.height = 128;
    const shadowContext = shadowCanvas.getContext("2d");
    if (shadowContext) {
      const gradient = shadowContext.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, "rgba(8, 4, 0, 0.8)");
      gradient.addColorStop(0.45, "rgba(8, 4, 0, 0.42)");
      gradient.addColorStop(1, "rgba(8, 4, 0, 0)");
      shadowContext.fillStyle = gradient;
      shadowContext.fillRect(0, 0, 128, 128);
    }
    const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
    const shadowGeometry = new THREE.PlaneGeometry(2.8, 1.7);
    const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, toneMapped: false });
    const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0.45, 0.004, 0.1);
    scene.add(shadow);

    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setPixelRatio(tierPixelRatio(clock.tier));
      renderer.setSize(width, height, false);
      clock.invalidate();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const removeTier = clock.onTier(resize);
    resize();

    const mapCanvas = document.createElement("canvas");
    mapCanvas.width = 1024;
    mapCanvas.height = 512;
    const mapContext = mapCanvas.getContext("2d");
    const controller = new AbortController();
    let texture: THREE.CanvasTexture | undefined;
    let disposed = false;
    if (mapContext) {
      fetch("/images/home/globe-countries.json", { signal: controller.signal }).then((response) => {
        if (!response.ok) throw new Error(`Map request failed: ${response.status}`);
        return response.json() as Promise<GlobeCountry[]>;
      }).then((countries) => {
        if (disposed) return;
        drawGlobeTexture(mapContext, countries);
        texture = new THREE.CanvasTexture(mapCanvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        globeMaterial.map = texture;
        globeMaterial.color.set(0xffffff);
        globeMaterial.needsUpdate = true;
        clock.invalidate();
      }).catch((error: unknown) => {
        if (!controller.signal.aborted) console.error("Unable to load the studio globe map:", error);
      });
    } else {
      console.error("Unable to create the studio globe texture.");
    }

    let pendingDt = 0;
    const removeStage = clock.add(35, ({ dt }) => {
      const boost = spinBoostRef.current;
      if (boost > 0) spinBoostRef.current = Math.max(0, boost - dt * 1.4);
      pendingDt += dt;
      // The slow idle globe spin looks equally smooth at ~30 fps; interactive click spin runs full speed.
      if (dt > 0 && boost <= 0 && pendingDt < 0.032) return;
      globe.rotation.y = advanceGlobeRotation(globe.rotation.y, pendingDt * (1 + boost * 4.5));
      pendingDt = 0;
      renderer.render(scene, camera);
    });
    clock.invalidate();
    return () => {
      disposed = true;
      controller.abort();
      observer.disconnect();
      removeTier();
      removeStage();
      texture?.dispose();
      shadowTexture.dispose();
      shadowGeometry.dispose();
      shadowMaterial.dispose();
      globe.geometry.dispose();
      ring.geometry.dispose();
      poleGeometry.dispose();
      knobGeometry.dispose();
      armGeometry.dispose();
      baseGeometry.dispose();
      brass.dispose();
      globeMaterial.dispose();
      environment.dispose();
      environmentGenerator.dispose();
      renderer.dispose();
    };
  }, [clock]);

  const label = globeCopy[locale].buttonLabel;

  return (
    <>
      <div className={styles.globe}>
        <canvas ref={canvasRef} aria-hidden="true" />
        <button
          type="button"
          className={styles.globeHit}
          aria-label={label}
          aria-haspopup="dialog"
          aria-expanded={open}
          title={label}
          data-studio-globe-hit
          onClick={() => {
            spinBoostRef.current = 1.4;
            clock.invalidate();
            setOpen(true);
          }}
        />
      </div>
      {open && (
        <GlobeLocationPopup
          locale={locale}
          fallbackLocation={fallbackLocation}
          fallbackLocationName={fallbackLocationName}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
