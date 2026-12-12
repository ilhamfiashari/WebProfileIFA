"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { WeatherScene } from "@/lib/local-weather";
import {
  advanceFlightCloud,
  createFlightClouds,
  flightScenery,
  flightCloudFade,
  flightCloudDensity,
  dampFlight,
  FLIGHT_CLOUD_DEPTH,
  FLIGHT_VIEW_HORIZON,
  projectFlightCloud,
  FLIGHT_CAMERA_FOLLOW,
  type FlightCameraRig,
  type PilotState,
} from "./cockpit-flight";
import styles from "./AboutCockpit.module.css";
import type { FrameClock, FrameInfo } from "../render-clock";
import { FLIGHT_STAGE } from "./use-pilot-flight";

/** Clouds in the whole field; the density slider decides how many of them are present. */
const BACKGROUND_CLOUDS = 960;

/** A fixed forward camera through a depth-sorted cloud field; no lateral loop. */
export function CockpitAtmosphere({
  running,
  night,
  dusk,
  scene,
  flightRef,
  foreground = false,
  camera = "tps",
  densityRef,
  densityValue,
  clock,
  cameraRef,
}: {
  clock: FrameClock;
  /** Shared camera rig; when given, the horizon and attitude follow it smoothly. */
  cameraRef?: RefObject<FlightCameraRig>;
  running: boolean;
  night: boolean;
  dusk: boolean;
  scene: WeatherScene;
  flightRef: RefObject<PilotState>;
  foreground?: boolean;
  camera?: "fps" | "tps";
  densityRef: RefObject<number>;
  densityValue: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const redraw = useRef<(() => void) | null>(null);
  useEffect(() => {
    densityRef.current = densityValue / 100;
    redraw.current?.();
  }, [densityValue, densityRef]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const context = element.getContext("2d", { alpha: true });
    if (!context) return;
    let disposed = false;
    let width = 1;
    let height = 1;
    let vanishingX = 0.73;
    const image = new window.Image();
    image.src = "/images/about/cumulus-atlas.webp";
    const sprites = Array.from({ length: 4 }, () => {
      const canvas = document.createElement("canvas");
      canvas.width = 840;
      canvas.height = 420;
      return canvas;
    });
    let ready = false;
    let density = densityRef.current;
    let lastFlightTime = flightRef.current.elapsed;
    const wet = ["rain", "drizzle", "storm"].includes(scene);
    const opaqueWeather = wet || scene === "fog" || scene === "snow";
    const dense = opaqueWeather || scene === "overcast";
    const coverage = opaqueWeather ? 1 : scene === "overcast" ? 0.62 : scene === "partly-cloudy" ? 0.46 : 0.12;
    const clouds = foreground
      ? createFlightClouds(36, FLIGHT_CLOUD_DEPTH.mistFar).map((cloud, i) => {
          const size = 520 + ((i * 73) % 380);
          return {
            ...cloud,
            width: size,
            x: ((i * 179) % 1600) - 800,
            y: -65 + ((i * 53) % 145),
          };
        })
      : createFlightClouds(BACKGROUND_CLOUDS);
    const draw = (frame?: FrameInfo) => {
      context.clearRect(0, 0, width, height);
      if (!ready) return;
      const pilot = flightRef.current;
      const elapsed = pilot.elapsed;
      density = running
        ? dampFlight(density, densityRef.current, Math.max(0, elapsed - lastFlightTime) * 0.5)
        : densityRef.current;
      lastFlightTime = elapsed;
      const scenery = flightScenery(pilot);
      const travel = scenery.travel;
      // Every cloud keeps its place in the field; the slider and the altitude only
      // decide how many of them are present. The first ones to appear are always the same.
      const mix = flightCloudDensity(density);
      const present = mix.share * (foreground ? 1 : scenery.cloudCover) * clouds.length * coverage;
      const ordered: (ReturnType<typeof advanceFlightCloud> & { variant: number; visibility: number })[] = [];
      for (let i = 0; i < clouds.length; i++) {
        // The last one to arrive fades in rather than popping.
        const visibility = Math.min(1, Math.max(0, present - i));
        if (visibility === 0) continue;
        ordered.push({
          ...advanceFlightCloud(
            clouds[i],
            travel / 180,
            180,
            foreground ? FLIGHT_CLOUD_DEPTH.mistFar : FLIGHT_CLOUD_DEPTH.far,
          ),
          variant: i % 4,
          visibility,
        });
      }
      ordered.sort((a, b) => b.z - a.z);
      context.save();
      if (foreground) {
        // In-cloud billows can cross the airframe/eye line. Above the deck their
        // opacity reaches zero, rather than clipping them against a hard line.
        const rig = cameraRef?.current;
        element.style.transform = `translateY(${(rig?.pitch ?? pilot.pitch) * 0.55}%) rotate(${-(rig?.bank ?? pilot.bank) * FLIGHT_CAMERA_FOLLOW.roll}deg) scale(1.22)`;
      }
      for (const cloud of ordered) {
        if (cloud.visibility === 0) continue;
        // Dense cloud swells so neighbours merge into one bank; a thin sky keeps them apart.
        const projected = projectFlightCloud(
          { ...cloud, y: cloud.y + scenery.cloudHeight, width: foreground ? cloud.width : cloud.width * mix.swell },
          width,
          height,
          vanishingX,
          cameraRef?.current.horizon ?? FLIGHT_VIEW_HORIZON[camera],
        );
        const sprite = sprites[cloud.variant];
        const h = ((projected.width * sprite.height) / sprite.width) * (cloud.heightScale ?? 1);
        if (
          projected.x + projected.width / 2 < 0 ||
          projected.x - projected.width / 2 > width ||
          projected.y - h / 2 > height
        )
          continue;
        // Fade in at far clip and out as billows pass the near camera plane.
        const depthFade = flightCloudFade(cloud.z, foreground);
        const opacity = foreground
          ? scenery.cloudImmersion * density * (opaqueWeather ? 0.54 : dense ? 0.38 : 0.23)
          : (dense ? 0.65 : 0.56) * scenery.cloudPresence * mix.gain;
        context.globalAlpha = cloud.opacity * opacity * depthFade * cloud.visibility;
        context.drawImage(
          sprite,
          projected.x - projected.width / 2,
          projected.y - h / 2,
          projected.width,
          h,
        );
      }
      context.restore();
      context.filter = "none";
      context.globalAlpha = 1;
      // Diagnostics only, at most four times per second while flying.
      if (!frame || frame.report) {
        element.dataset.flightTime = elapsed.toFixed(2);
        element.dataset.cloudDistance = travel.toFixed(2);
        element.dataset.cloudCount = String(clouds.length);
        element.dataset.cameraHeight = scenery.cloudHeight.toFixed(3);
        element.dataset.airflow = scenery.airflow.toFixed(3);
        element.dataset.cloudCover = scenery.cloudCover.toFixed(4);
        element.dataset.cloudImmersion = scenery.cloudImmersion.toFixed(4);
        element.dataset.cloudPresence = scenery.cloudPresence.toFixed(4);
        element.dataset.density = density.toFixed(4);
        element.dataset.camera = camera;
        element.dataset.horizon = String(FLIGHT_VIEW_HORIZON[camera]);
      }
      if (foreground) return;

      // Brief peripheral airflow/condensation, projected away from the same horizon.
      // Very faint when dry; stronger in wet weather, never a central sci-fi tunnel.
      context.lineWidth = 0.6;
      context.strokeStyle = night ? "#b1d5f4" : "#f1faff";
      for (let i = 0; i < 24; i++) {
        const phase = (travel / 900 + i * 0.173) % 1;
        const side = i % 2 ? 1 : -1;
        const startX = width * vanishingX + side * width * (0.16 + phase * 0.48);
        const startY = height * (0.43 + phase * 0.46 + (i % 3) * 0.045);
        context.globalAlpha =
          Math.sin(phase * Math.PI) * ((wet ? 0.09 : 0.025) + scenery.airflow * 0.15);
        context.beginPath();
        context.moveTo(startX, startY);
        context.quadraticCurveTo(
          startX + side * width * 0.024,
          startY + height * 0.024,
          startX + side * width * (0.025 + scenery.airflow * 0.1),
          startY + height * (0.025 + scenery.airflow * 0.1),
        );
        context.stroke();
      }
      context.globalAlpha = 1;
    };
    redraw.current = draw;
    const resize = () => {
      // CSS attitude/overscan transforms must not change the projection's units.
      width = Math.max(1, element.clientWidth);
      height = Math.max(1, element.clientHeight);
      vanishingX =
        parseFloat(getComputedStyle(element).getPropertyValue("--flight-vanish-x")) || 0.73;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    image.onload = () => {
      if (disposed) return;
      for (let variant = 0; variant < sprites.length; variant++) {
        const sprite = sprites[variant];
        const tint = sprite.getContext("2d");
        if (!tint) return;
        tint.filter = night
          ? "brightness(.3) saturate(.45)"
          : scene === "storm"
            ? "brightness(.38) saturate(.4)"
            : dusk
              ? "sepia(.3) saturate(1.1) brightness(.98)"
              : dense
                ? "brightness(1.1) saturate(.35)"
                : "brightness(1.12) saturate(.4)";
        const cell = image.naturalWidth / 2;
        tint.drawImage(
          image,
          (variant % 2) * cell,
          Math.floor(variant / 2) * cell,
          cell,
          cell,
          0,
          0,
          sprite.width,
          sprite.height,
        );
        // Feather the bitmap perimeter once, not by blurring detail every frame.
        tint.filter = "none";
        tint.globalCompositeOperation = "destination-in";
        const edge = tint.createLinearGradient(0, 0, sprite.width, 0);
        edge.addColorStop(0, "transparent");
        edge.addColorStop(0.12, "#fff");
        edge.addColorStop(0.88, "#fff");
        edge.addColorStop(1, "transparent");
        tint.fillStyle = edge;
        tint.fillRect(0, 0, sprite.width, sprite.height);
      }
      ready = true;
      draw();
    };
    resize();
    // Presented by the shared flight clock, on the same vsync as the pilot state.
    const removeStage = clock.add(FLIGHT_STAGE.ocean, draw);
    return () => {
      disposed = true;
      observer.disconnect();
      removeStage();
      image.onload = null;
      redraw.current = null;
    };
  }, [running, night, dusk, scene, flightRef, foreground, camera, densityRef, clock, cameraRef]);

  return (
    <canvas
      ref={canvas}
      className={foreground ? styles.cloudWisps : styles.atmosphere}
      aria-hidden="true"
      data-flight-direction="forward"
      data-cloud-layer={foreground ? "foreground" : "background"}
    />
  );
}
