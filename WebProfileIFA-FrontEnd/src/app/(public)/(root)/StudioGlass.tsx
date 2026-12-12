"use client";

import { layerStyle, sceneSeed, useStudioLayer, WINDOW_OPENING, type LayerProps } from "./studio-scene-layers";
import { panoramaEnv } from "./panorama-store";
import styles from "./WindowStudio.module.css";

const GLASS_VIEW = { x: 382, y: 0, width: 958, height: 550 };
let opening: Path2D | null = null, bead: HTMLCanvasElement | null = null;

/** One water bead: a dark upper rim, the bright inverted sky along its lower edge, a small glint. */
function beadSprite() {
  if (bead) return bead;
  bead = document.createElement("canvas"); bead.width = bead.height = 32;
  const ctx = bead.getContext("2d")!, body = ctx.createRadialGradient(16, 13, 2, 16, 16, 15);
  // A drop is a lens: it gathers light into its lower half and is darkest under its upper edge.
  body.addColorStop(0, "rgba(14,22,34,.3)"); body.addColorStop(.55, "rgba(120,150,180,.16)"); body.addColorStop(.9, "rgba(215,230,246,.34)"); body.addColorStop(1, "rgba(215,230,246,0)");
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(16, 16, 15, 0, Math.PI * 2); ctx.fill();
  const lower = ctx.createLinearGradient(0, 14, 0, 30);
  lower.addColorStop(0, "rgba(235,244,255,0)"); lower.addColorStop(1, "rgba(235,244,255,.7)");
  ctx.fillStyle = lower; ctx.beginPath(); ctx.arc(16, 16, 12.5, 0, Math.PI); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.beginPath(); ctx.arc(11.5, 10.5, 1.7, 0, Math.PI * 2); ctx.fill();
  return bead;
}

/**
 * Rain on the glass itself. This layer belongs to the room, so the drops stay
 * put when the view behind them shifts. Beads swell slowly and now and then one
 * lets go; a few runners slide down in stops and starts, each at its own pace.
 */
export function StudioGlass({ phase, scene }: LayerProps) {
  const wet = scene === "drizzle" || scene === "rain" || scene === "storm";
  const { canvasRef } = useStudioLayer(GLASS_VIEW, (ctx, time, canvas, report) => {
    const amount = panoramaEnv.wet;
    if (!wet || !amount) { if (report) canvas.dataset.drops = "0"; return; }
    const sprite = beadSprite(), beads = Math.round(36 + amount * 120), runners = Math.round(4 + amount * 15);
    ctx.clip(opening ??= new Path2D(WINDOW_OPENING));
    const dim = phase === "night" ? .55 : phase === "dusk" ? .75 : .9;
    for (let i = 0; i < beads; i++) {
      const age = (time * (.012 + sceneSeed(i + 400) * .03) + sceneSeed(i + 17)) % 1;
      const size = (2.2 + sceneSeed(i + 90) * 3.6) * (.55 + age * .45), x = 386 + sceneSeed(i + 5) * 950;
      // In its last moments a full bead breaks loose and falls out of view.
      const y = sceneSeed(i + 51) * 546 + Math.max(0, age - .93) ** 2 * 90000;
      ctx.globalAlpha = Math.min(1, age * 9) * dim * (.55 + sceneSeed(i + 3) * .45);
      ctx.drawImage(sprite, x - size, y - size * 1.12, size * 2, size * 2.24);
    }
    ctx.lineCap = "round";
    for (let i = 0; i < runners; i++) {
      const pace = 26 + sceneSeed(i + 700) * 60, surge = pace * .8, rhythm = .5 + sceneSeed(i + 730) * .9;
      // Speed never drops below zero, so the runner only ever travels down the pane.
      const y = ((sceneSeed(i + 760) * 640 + pace * time + surge / rhythm * Math.sin(time * rhythm + i)) % 640) - 40;
      const x = 392 + sceneSeed(i + 790) * 938 + Math.sin(y * .045 + i) * 2.6, tail = 26 + sceneSeed(i + 810) * 60, size = 2.6 + sceneSeed(i + 830) * 1.8;
      const trail = ctx.createLinearGradient(0, y - tail, 0, y);
      trail.addColorStop(0, "rgba(225,236,247,0)"); trail.addColorStop(1, `rgba(225,236,247,${.3 * dim})`);
      ctx.globalAlpha = 1; ctx.strokeStyle = trail; ctx.lineWidth = size * .55;
      ctx.beginPath(); ctx.moveTo(x - Math.sin((y - tail) * .045 + i) * 2.6 + Math.sin(y * .045 + i) * 2.6, y - tail); ctx.lineTo(x, y); ctx.stroke();
      ctx.globalAlpha = dim; ctx.drawImage(sprite, x - size, y - size * 1.25, size * 2, size * 2.5);
    }
    if (report) { canvas.dataset.drops = String(beads + runners); canvas.dataset.runners = String(runners); }
  }, `${phase}|${scene}`, { animated: wet, maxWidth: 1440 });
  return <canvas ref={canvasRef} className={styles.outdoorObject} style={layerStyle(GLASS_VIEW)} data-scene-object="glass" aria-hidden="true" />;
}
