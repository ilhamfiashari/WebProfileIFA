"use client";

import { useEffect, useRef } from "react";
import { useStudioLayer, type LayerView } from "./studio-scene-layers";

type LeafPatch = LayerView & { hanging?: boolean; reach: number };
const plants = {
  panorama: {
    width: 1672, height: 941,
    patches: [
      { x: 1428, y: 0, width: 148, height: 532, reach: 4.2, hanging: true },
      { x: 440, y: 399, width: 279, height: 207, reach: 3.2 },
    ],
  },
  classic: {
    width: 1774, height: 887,
    patches: [
      { x: 0, y: 0, width: 180, height: 665, reach: 4.8, hanging: true },
      { x: 213, y: 301, width: 366, height: 240, reach: 3.8 },
      { x: 1493, y: 494, width: 163, height: 125, reach: 2.2 },
    ],
  },
} satisfies Record<string, { width: number; height: number; patches: LeafPatch[] }>;

function ease(value: number) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

function prepareMask(plate: HTMLImageElement, { x, y, width, height }: LeafPatch) {
  const mask = document.createElement("canvas");
  mask.width = width;
  mask.height = height;
  const context = mask.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(plate, x, y, width, height, 0, 0, width, height);
  const sample = context.getImageData(0, 0, width, height);
  const alpha = new Float32Array(width * height);
  // Keep shelf edges, window mullions and pots still even when they fall
  // inside the rectangle around a leaf cluster.
  for (let idx = 0; idx < alpha.length; idx++) {
    const [r, g, b] = [sample.data[idx * 4], sample.data[idx * 4 + 1], sample.data[idx * 4 + 2]];
    alpha[idx] = ease((g - r * 0.81 + 2) / 14) * ease((g - b * 1.23 - 3) / 17) * ease((g - 8) / 16);
  }
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const i = row * width + col;
      const edge = ease(Math.min(col, width - 1 - col, row, height - 1 - row) / 12);
      const fringe = Math.max(alpha[i], 0.56 * Math.max(
        alpha[i + Math.min(3, width - 1 - col)], alpha[i - Math.min(3, col)],
        alpha[i + width * Math.min(3, height - 1 - row)], alpha[i - width * Math.min(3, row)],
      ));
      sample.data[i * 4 + 3] = Math.round(255 * edge * fringe);
    }
  }
  context.putImageData(sample, 0, 0);
  return mask;
}

function Leaves({ patch, src, frame, phase }: {
  patch: LeafPatch;
  src: string;
  frame: { width: number; height: number };
  phase: number;
}) {
  const work = useRef<{ src: string; plate: HTMLImageElement; mask: HTMLCanvasElement; start: number | null } | null>(null);
  const { x, y, width, height, hanging, reach } = patch;
  const { canvasRef, redraw } = useStudioLayer(patch, (ctx, time, canvas, report) => {
    const asset = work.current;
    if (!asset || asset.src !== src || time === 0) return;
    asset.start ??= time;
    const entrance = ease((time - asset.start) / 1.4);
    if (entrance === 0) return;
    const gust = (0.72 + 0.28 * Math.sin(time * 0.41 + phase)) * entrance;
    ctx.globalAlpha = entrance;
    for (let row = 0; row < height; row += 8) {
      const rows = Math.min(8, height - row);
      const progress = (row + rows / 2) / height;
      const tip = hanging ? progress : 1 - progress;
      const wave = Math.sin(time * 1.22 - row * 0.014 + phase) + 0.25 * Math.sin(time * 2.03 - row * 0.008);
      const shift = wave * reach * Math.pow(tip, 0.9) * gust;
      ctx.drawImage(asset.plate, x - shift, y + row, width, rows, x, y + row, width, rows);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(asset.mask, x, y);
    if (report) canvas.dataset.leafTime = time.toFixed(2);
  }, src, { maxWidth: width });
  useEffect(() => {
    let cancelled = false;
    const plate = new Image();
    plate.onload = () => {
      if (cancelled) return;
      const mask = prepareMask(plate, patch);
      if (mask) work.current = { src, plate, mask, start: null };
      redraw.current?.();
    };
    plate.src = src;
    return () => { cancelled = true; plate.onload = null; };
  }, [patch, redraw, src]);
  return <canvas ref={canvasRef} data-studio-leaves aria-hidden="true" style={{
    position: "absolute", zIndex: 2, pointerEvents: "none",
    left: `${x / frame.width * 100}%`, top: `${y / frame.height * 100}%`,
    width: `${width / frame.width * 100}%`, height: `${height / frame.height * 100}%`,
  }} />;
}

export function StudioLeaves({ theme, src }: { theme: keyof typeof plants; src: string }) {
  const frame = plants[theme];
  return frame.patches.map((patch, index) => <Leaves key={patch.x} patch={patch} frame={frame} src={src} phase={index * 1.63} />);
}
