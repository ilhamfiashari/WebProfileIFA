"use client";

import { type RefObject, useEffect, useRef } from "react";
import type { DeskPlate } from "./desk-renderer";
import styles from "./StudioDesk.module.css";

// Plate pixels (1774 × 887) holding the photographed green phosphor reflection:
// the bezel lip, the pool on the mousepad and the streak on the desk's front edge.
const PLATE_WIDTH = 1774;
const AREA = { x: 590, y: 600, width: 560, height: 287 } as const;
// The day plate shows the same desk with the screen's reflection washed out, so
// it gives the true surface colour under the green.
const plateUrl = (plate: DeskPlate) => `/images/home/studio-plate-${plate}.webp`;
// Matches the amber tint the CRT renderer draws its text with.
const AMBER: [number, number, number] = [1, 0.64, 0.18];

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const luma = (r: number, g: number, b: number) => r * 0.2126 + g * 0.7152 + b * 0.0722;

// Read the original files, not the page's <img> (next/image serves it resized).
const plateCache = new Map<DeskPlate, Promise<HTMLImageElement>>();
function loadPlate(plate: DeskPlate) {
  let cached = plateCache.get(plate);
  if (!cached) {
    cached = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => resolve(image);
      image.onerror = () => {
        plateCache.delete(plate);
        reject(new Error(`plate ${plate} failed to load`));
      };
      image.src = plateUrl(plate);
    });
    plateCache.set(plate, cached);
  }
  return cached;
}

function readArea(image: HTMLImageElement, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  // The page may serve a resized plate, so scale the plate-pixel rectangle.
  const scale = image.naturalWidth / PLATE_WIDTH;
  context.drawImage(image, AREA.x * scale, AREA.y * scale, AREA.width * scale, AREA.height * scale, 0, 0, width, height);
  return context.getImageData(0, 0, width, height);
}

/**
 * Replaces the green phosphor light baked into the photographed desk with the
 * screen's current tone: amber light when the CRT is amber, none when it is off.
 * The surface under the glow comes from the day plate, so wood, pad and bezel
 * keep their real colour and the new light follows the photo's reflection shape.
 */
export function CrtReflection({
  plates,
  plate,
  powerOn,
  amber,
}: {
  plates: RefObject<HTMLElement | null>;
  plate: DeskPlate;
  powerOn: boolean;
  amber: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const surface = canvas.current;
    const root = plates.current;
    if (!surface || !root) return;
    const tone = !powerOn ? "off" : amber ? "amber" : "green";
    surface.dataset.reflectionTone = tone;
    // The photo already shows the green screen's light, and the day plate has no
    // visible reflection to change.
    if (tone === "green" || plate === "day") {
      surface.style.opacity = "0";
      return;
    }
    const context = surface.getContext("2d");
    if (!context) return;
    surface.width = AREA.width;
    surface.height = AREA.height;
    let cancelled = false;

    const draw = async () => {
      let image: HTMLImageElement;
      let clean: HTMLImageElement;
      try {
        [image, clean] = await Promise.all([loadPlate(plate), loadPlate("day")]);
      } catch {
        return;
      }
      if (cancelled) return;
      const lit = readArea(image, AREA.width, AREA.height);
      const base = readArea(clean, AREA.width, AREA.height);
      if (!lit || !base) return;
      const out = context.createImageData(AREA.width, AREA.height);
      const src = lit.data;
      const ref = base.data;
      const dst = out.data;
      for (let y = 0; y < AREA.height; y++) {
        // Feather the box so no edge of the layer can show.
        const edgeY = smooth(Math.min(y, AREA.height - 1 - y) / 18);
        for (let x = 0; x < AREA.width; x++) {
          const i = (y * AREA.width + x) * 4;
          const r = src[i], g = src[i + 1], b = src[i + 2];
          // Green (and the cyan it turns into at the bezel) above the red and
          // blue channels; wood, pad and the blue room light stay below zero.
          const excess = Math.max(0, g - Math.max(r, b * 0.8));
          const weight = smooth((excess - 3) / 14) * edgeY * smooth(Math.min(x, AREA.width - 1 - x) / 24);
          if (weight <= 0) continue;
          // Light that is not the screen's, recoloured with the clean surface.
          const glow = excess * 0.8;
          const surfaceLuma = Math.max(luma(r, g, b) - glow, luma(r, g, b) * 0.25);
          const cr = ref[i], cg = ref[i + 1], cb = ref[i + 2];
          const ratio = Math.min(1.4, surfaceLuma / Math.max(luma(cr, cg, cb), 1));
          let nr = cr * ratio, ng = cg * ratio, nb = cb * ratio;
          if (tone === "amber") {
            const light = glow * 1.6;
            nr += AMBER[0] * light;
            ng += AMBER[1] * light;
            nb += AMBER[2] * light;
          }
          dst[i] = Math.min(255, nr);
          dst[i + 1] = Math.min(255, ng);
          dst[i + 2] = Math.min(255, nb);
          dst[i + 3] = Math.round(255 * weight);
        }
      }
      if (cancelled) return;
      context.putImageData(out, 0, 0);
      surface.style.opacity = "1";
    };
    void draw();
    return () => {
      cancelled = true;
    };
  }, [plates, plate, powerOn, amber]);

  return <canvas ref={canvas} className={styles.crtReflection} data-reflection-tone="green" aria-hidden="true" />;
}
