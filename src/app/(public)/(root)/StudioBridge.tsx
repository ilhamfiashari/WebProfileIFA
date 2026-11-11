"use client";

import { useRef } from "react";
import { layerStyle, phasePlate, useStudioLayer, useStudioPlates, type LayerProps, type PlateSet } from "./studio-scene-layers";
import { panoramaEnv } from "./panorama-store";
import { cleanRiverPlate } from "./StudioWaterfront";
import styles from "./WindowStudio.module.css";

/**
 * The photographed rail bridge crosses the river only five pixels above the
 * water, too low for any ship. Over the channel it is replaced by a span that
 * rises to a navigable height and comes back down to the original deck, which
 * still stands on the bank. `RAIL` is the top of the deck, left to right.
 */
const RAIL: [number, number][] = [[627, 325.2], [660, 324.4], [700, 324.6], [735, 327], [765, 332], [790, 338], [803, 341.4], [940, 340.2]];
export const RAIL_RANGE = { from: 629, to: 903 };
/** Deck height and slope at `x`, for the train that runs on it. */
export function railAt(x: number) {
  let i = 1;
  while (i < RAIL.length - 1 && RAIL[i][0] < x) i++;
  const [x0, y0] = RAIL[i - 1], [x1, y1] = RAIL[i], t = Math.max(0, Math.min(1, (x - x0) / (x1 - x0)));
  return { y: y0 + (y1 - y0) * t, slope: Math.atan2(y1 - y0, x1 - x0) };
}
// Piers of the raised span stand clear of the shipping channel between them.
const PIERS = [[648, 349.5], [722, 349], [760, 346.5]];
const BED_VIEW = { x: 624, y: 335, width: 184, height: 24 };
const SPAN_VIEW = { x: 622, y: 316, width: 190, height: 44 };

/** The river where the old low span stood. It sits under the water and ship layers. */
export function StudioBridgeBed({ phase }: Pick<LayerProps, "phase">) {
  const plates = useRef<PlateSet | null>(null);
  const { canvasRef, redraw } = useStudioLayer(BED_VIEW, ctx => {
    const image = plates.current?.[phasePlate(phase)]; if (!image) return;
    ctx.drawImage(cleanRiverPlate(image), BED_VIEW.x, BED_VIEW.y, BED_VIEW.width, BED_VIEW.height, BED_VIEW.x, BED_VIEW.y, BED_VIEW.width, BED_VIEW.height);
  }, phase, { animated: false });
  useStudioPlates(value => { plates.current = value; redraw.current?.(); });
  return <canvas ref={canvasRef} className={styles.outdoorObject} style={layerStyle(BED_VIEW)} data-scene-object="bridge-bed" aria-hidden="true" />;
}

/** The raised span itself, drawn over the ships so they pass beneath it. */
export function StudioBridge({ phase }: Pick<LayerProps, "phase">) {
  const plates = useRef<PlateSet | null>(null);
  const tones = useRef<Partial<Record<string, { deck: string; edge: string; pier: string }>>>({});
  const { canvasRef, redraw } = useStudioLayer(SPAN_VIEW, (ctx, _time, canvas) => {
    const name = phasePlate(phase), image = plates.current?.[name]; if (!image) return;
    // Concrete and its lit upper edge are sampled from the surviving original deck, so the new span matches each plate.
    const tone = tones.current[name] ??= (() => {
      const probe = document.createElement("canvas"); probe.width = 80; probe.height = 6;
      const sample = probe.getContext("2d", { willReadFrequently: true })!; sample.drawImage(image, 830, 340, 80, 6, 0, 0, 80, 6);
      const mean = (row: number) => { const data = sample.getImageData(0, row, 80, 1).data, sum = [0, 0, 0]; for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += data[i + c] / 80; return sum; };
      const css = (rgb: number[], gain = 1) => `rgb(${rgb.map(value => Math.round(Math.min(255, value * gain))).join(",")})`, deck = mean(3);
      return { deck: css(deck), edge: css(mean(1), 1.08), pier: css(deck, .8) };
    })();
    const deck = () => { ctx.beginPath(); RAIL.slice(0, 7).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); };
    ctx.lineJoin = ctx.lineCap = "round";
    for (const [x, foot] of PIERS) {
      const top = railAt(x).y + 2.4;
      ctx.fillStyle = tone.pier; ctx.beginPath(); ctx.moveTo(x - 1.1, top); ctx.lineTo(x + 1.1, top); ctx.lineTo(x + 1.5, foot); ctx.lineTo(x - 1.5, foot); ctx.closePath(); ctx.fill();
      // Each pier darkens the water at its foot.
      const wet = ctx.createLinearGradient(0, foot, 0, foot + 6); wet.addColorStop(0, "rgba(8,12,20,.34)"); wet.addColorStop(1, "rgba(8,12,20,0)");
      ctx.fillStyle = wet; ctx.fillRect(x - 1.7, foot, 3.4, 6);
    }
    ctx.save(); ctx.translate(0, 1.5); deck(); ctx.strokeStyle = tone.deck; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
    deck(); ctx.strokeStyle = tone.edge; ctx.lineWidth = .9; ctx.stroke();
    if (panoramaEnv.darkness > .4) {
      // A few deck lamps, as on the other bridges at this hour.
      ctx.globalCompositeOperation = "lighter";
      for (let x = 640; x < 800; x += 22) {
        const y = railAt(x).y - 1, glow = ctx.createRadialGradient(x, y, 0, x, y, 1.9);
        glow.addColorStop(0, `rgba(255,214,160,${.6 * panoramaEnv.darkness})`); glow.addColorStop(1, "rgba(255,214,160,0)");
        ctx.fillStyle = glow; ctx.fillRect(x - 1.9, y - 1.9, 3.8, 3.8);
      }
    }
    canvas.dataset.clearance = (PIERS[0][1] - railAt(685).y - 3).toFixed(1);
  }, phase, { animated: false });
  useStudioPlates(value => { plates.current = value; redraw.current?.(); });
  return <canvas ref={canvasRef} className={styles.outdoorObject} style={layerStyle(SPAN_VIEW)} data-scene-object="bridge" aria-hidden="true" />;
}
