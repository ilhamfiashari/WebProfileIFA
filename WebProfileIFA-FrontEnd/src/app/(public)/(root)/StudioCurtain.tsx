"use client";

import { useRef } from "react";
import { layerStyle, phasePlate, useStudioLayer, useStudioPlates, type LayerProps, type PlateSet } from "./studio-scene-layers";
import styles from "./WindowStudio.module.css";

const CURTAIN_VIEW = { x: 8, y: 0, width: 238, height: 654 };
const ROW_HEIGHT = 8;
// Bottom of the free cloth, traced above the chair, book tray and books.
const HEM = [[0, 558], [37, 606], [75, 646], [121, 636], [146, 610], [170, 568], [195, 508], [238, 445]];

function fade(value: number) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

function curtainBuffers() {
  const layer = document.createElement("canvas");
  const mask = document.createElement("canvas");
  const { width, height } = CURTAIN_VIEW;
  layer.width = mask.width = width;
  layer.height = mask.height = height;
  const ctx = layer.getContext("2d");
  const maskCtx = mask.getContext("2d");
  if (!ctx || !maskCtx) return null;

  const fabric = maskCtx.createImageData(width, height);
  let edge = 1;
  for (let x = 0; x < width; x++) {
    if (x > HEM[edge][0]) edge++;
    const [left, fromY] = HEM[edge - 1];
    const [right, toY] = HEM[edge];
    const hem = fromY + (toY - fromY) * (x - left) / (right - left);
    const sides = fade(x / 18) * fade((width - 1 - x) / 40);
    for (let y = 0; y < height; y++) {
      fabric.data[(y * width + x) * 4 + 3] = 255 * sides * fade(y / 42) * fade((hem - y) / 28);
    }
  }
  maskCtx.putImageData(fabric, 0, 0);
  return { layer, ctx, mask };
}

/** Shift the photographed folds a few pixels while the top stays pinned. */
export function StudioCurtain({ phase }: Pick<LayerProps, "phase">) {
  const plates = useRef<PlateSet | null>(null);
  const buffers = useRef<ReturnType<typeof curtainBuffers>>(null);
  const lighting = useRef({ plate: phasePlate(phase), changedAt: -Infinity });
  const { canvasRef, redraw } = useStudioLayer(CURTAIN_VIEW, (ctx, time, canvas, report) => {
    const name = phasePlate(phase);
    const plate = plates.current?.[name];
    const work = buffers.current;
    if (!plate || !work || time === 0) return;
    if (lighting.current.plate !== name) lighting.current = { plate: name, changedAt: time };
    // Let the underlying photo carry the lighting transition before the new folds appear.
    const opacity = fade((time - lighting.current.changedAt) / 1.4);
    if (opacity === 0) return;
    const { x, width, height } = CURTAIN_VIEW;
    const { layer, ctx: warp, mask } = work;
    const draught = (.66 + .34 * Math.sin(time * .37 + 1)) * Math.min(1, time);
    warp.clearRect(0, 0, width, height);
    for (let y = 0; y < height; y += ROW_HEIGHT) {
      const rows = Math.min(ROW_HEIGHT, height - y);
      const reach = Math.pow((y + rows / 2) / height, 1.55);
      const wave = Math.sin(time * 1.35 - y * .0105) + .28 * Math.sin(time * 2.3 - y * .015);
      const shift = wave * reach * draught * 6;
      warp.drawImage(plate, x - shift, y, width, rows, 0, y, width, rows);
    }
    warp.globalCompositeOperation = "destination-in";
    warp.drawImage(mask, 0, 0);
    warp.globalCompositeOperation = "source-over";
    ctx.globalAlpha = opacity;
    ctx.drawImage(layer, x, CURTAIN_VIEW.y);
    if (report) canvas.dataset.curtainTime = time.toFixed(2);
  }, phase, { maxWidth: 284 });

  useStudioPlates(value => {
    plates.current = value;
    buffers.current ??= curtainBuffers();
    redraw.current?.();
  });

  return <canvas ref={canvasRef} className={styles.curtain} style={layerStyle(CURTAIN_VIEW)} data-studio-curtain aria-hidden="true" />;
}
