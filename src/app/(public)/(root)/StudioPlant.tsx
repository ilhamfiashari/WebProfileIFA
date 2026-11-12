"use client";

import { useRef } from "react";
import { layerStyle, phasePlate, sceneSeed, useStudioLayer, useStudioPlates, type LayerProps, type PlateName, type PlateSet } from "./studio-scene-layers";
import styles from "./WindowStudio.module.css";

const PLANT_VIEW = { x: 400, y: 410, width: 370, height: 250 };
// Leaves that stand clear of the rest: [centre x, centre y, radius, stem x, stem y] on the plate.
const LEAVES = [[720, 601, 34, 723, 574], [680, 537, 24, 673, 516], [502, 572, 28, 503, 550], [432, 586, 18, 432, 569], [568, 442, 23, 560, 457], [658, 626, 25, 646, 612], [600, 478, 22, 590, 494]];

/** A leaf cut from the plate as a soft-edged disc, so it can turn on its stem without a visible seam. */
function leafSprite(image: HTMLImageElement, [x, y, radius]: number[]) {
  const size = radius * 2, sprite = document.createElement("canvas"); sprite.width = sprite.height = size * 2;
  const ctx = sprite.getContext("2d")!;
  ctx.drawImage(image, x - radius, y - radius, size, size, 0, 0, size * 2, size * 2);
  const feather = ctx.createRadialGradient(size, size, size * .62, size, size, size);
  feather.addColorStop(0, "#000"); feather.addColorStop(1, "#0000");
  ctx.globalCompositeOperation = "destination-in"; ctx.fillStyle = feather; ctx.fillRect(0, 0, size * 2, size * 2);
  return sprite;
}

/**
 * Room air moves a few leaves, each on its own stem and rhythm, with lulls in
 * between. The tip of a leaf travels little more than a pixel of the plate.
 */
export function StudioPlant({ phase }: Pick<LayerProps, "phase">) {
  const plates = useRef<PlateSet | null>(null);
  const sprites = useRef<Partial<Record<PlateName, HTMLCanvasElement[]>>>({});
  const { canvasRef, redraw } = useStudioLayer(PLANT_VIEW, (ctx, time, canvas, report) => {
    const name = phasePlate(phase), image = plates.current?.[name]; if (!image) return;
    const leaves = sprites.current[name] ??= LEAVES.map(leaf => leafSprite(image, leaf));
    // A slow draught rises and dies away; between gusts the plant is still.
    const draught = Math.max(0, Math.sin(time * .21) * .6 + Math.sin(time * .083 + 1.7) * .55 - .15);
    LEAVES.forEach(([x, y, radius, stemX, stemY], index) => {
      const reach = Math.hypot(x - stemX, y - stemY) + radius * .6;
      const turn = (Math.sin(time * (.9 + sceneSeed(index + 3) * .7) + index * 2.1) + .45 * Math.sin(time * (2.1 + sceneSeed(index + 8)) + index)) * draught * 1.3 / reach;
      ctx.save(); ctx.translate(stemX, stemY); ctx.rotate(turn); ctx.translate(-stemX, -stemY);
      ctx.drawImage(leaves[index], x - radius, y - radius, radius * 2, radius * 2); ctx.restore();
    });
    if (report) { canvas.dataset.leaves = String(LEAVES.length); canvas.dataset.draught = draught.toFixed(2); }
  }, phase, { maxWidth: 760 });
  useStudioPlates(value => { plates.current = value; redraw.current?.(); });
  return <canvas ref={canvasRef} className={styles.plantObject} style={layerStyle(PLANT_VIEW)} data-scene-object="plant" aria-hidden="true" />;
}
