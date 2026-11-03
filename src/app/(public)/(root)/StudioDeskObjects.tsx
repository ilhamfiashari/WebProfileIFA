"use client";

import { type PointerEvent as ReactPointerEvent, useRef, useState } from "react";
import { layerStyle, phasePlate, useStudioLayer, useStudioPlates, type LayerProps, type PlateName, type PlateSet } from "./studio-scene-layers";
import styles from "./WindowStudio.module.css";

const KEYS_VIEW = { x: 785, y: 705, width: 615, height: 133 };
const MOUSE_VIEW = { x: 1380, y: 730, width: 292, height: 163 };
const STEAM_VIEW = { x: 790, y: 450, width: 135, height: 164 };
let keyboardShape: Path2D | null = null, mouseShape: Path2D | null = null, mouseShadow: HTMLCanvasElement | null = null;

/** The soft contact shadow is blurred once into a sprite, never per frame. */
function mouseShadowSprite() {
  if (mouseShadow) return mouseShadow;
  const sprite = document.createElement("canvas"); sprite.width = 300; sprite.height = 150;
  const ctx = sprite.getContext("2d")!;
  ctx.scale(2, 2); ctx.filter = "blur(3px)"; ctx.fillStyle = "#06070a50";
  ctx.beginPath(); ctx.ellipse(75, 37.5, 57, 15, .2, 0, Math.PI * 2); ctx.fill();
  return mouseShadow = sprite;
}

/** Reconstruct the empty mat from its own edge colors and fine fabric texture. */
function emptyMouseMat(image: HTMLImageElement) {
  const width = 160, height = 116, x0 = 1482, y0 = 740;
  const patch = document.createElement("canvas"); patch.width = width; patch.height = height;
  const ctx = patch.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, -x0, -y0, 1672, 941);
  const original = ctx.getImageData(0, 0, width, height), pixels = original.data;
  // Sample only unoccluded fabric. Desk wood above the pad and the original
  // contact shadow must not bleed into the reconstructed mat. taste-skill-ignore: physical photographic lighting.
  const left = [0, 1, 2].map(c => pixels[(60 * width + 2) * 4 + c]);
  const right = [0, 1, 2].map(c => pixels[(60 * width + width - 2) * 4 + c]);
  const texture = document.createElement("canvas"); texture.width = 52; texture.height = 52;
  const surface = texture.getContext("2d", { willReadFrequently: true })!; surface.drawImage(image, 1408, 767, 52, 52, 0, 0, 52, 52);
  const grain = surface.getImageData(0, 0, 52, 52).data;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const index = (y * width + x) * 4, tx = x % 50 + 1, ty = y % 50 + 1;
    const radius = (((x - 80) / 79) ** 4 + ((y - 62) / 55) ** 4) ** .25;
    const feather = Math.max(0, Math.min(1, (1 - radius) * 15));
    pixels[index + 3] = feather * 255;
    for (let c = 0; c < 3; c++) {
      const g = (ty * 52 + tx) * 4 + c;
      const detail = grain[g] - (grain[g - 4] + grain[g + 4] + grain[g - 208] + grain[g + 208]) * .25;
      pixels[index + c] = left[c] * (1 - x / width) + right[c] * x / width + detail * .6;
    }
  }
  ctx.putImageData(original, 0, 0);
  return patch;
}

export function StudioKeyboard({ phase, mode, locale, onChange }: Pick<LayerProps, "phase"> & { mode: string; locale: "id" | "en"; onChange: () => void }) {
  const plates = useRef<PlateSet | null>(null);
  // The keyboard is cut from the plate once per phase. Its RGB colour cycle is
  // a CSS filter animation on that canvas, so it runs on the compositor.
  const { canvasRef, redraw } = useStudioLayer(KEYS_VIEW, ctx => {
    const image = plates.current?.[phasePlate(phase)]; if (!image) return;
    // Keep the photographed switches and perspective, without additive circles
    // or an artificial light stripe floating above the physical keyboard.
    ctx.clip(keyboardShape ??= new Path2D("M869 709 L1372 747 L1395 825 L786 790 Z"));
    ctx.drawImage(image, 0, 0, 1672, 941);
  }, phase, { animated: false });
  useStudioPlates(value => { plates.current = value; redraw.current?.(); });
  return <><span className={styles.deskObject} style={layerStyle(KEYS_VIEW)} aria-hidden="true"><canvas ref={canvasRef} className={styles.keyboardRgb} data-scene-object="keyboard" data-rgb-mode={mode} /></span>
    <button type="button" className={styles.keyboardHitbox} style={layerStyle(KEYS_VIEW)} data-studio-keyboard onClick={onChange} aria-label={locale === "en" ? `Keyboard RGB: ${mode}. Click to change color` : `RGB keyboard: ${mode}. Klik untuk mengganti warna`} title={locale === "en" ? "Click to change RGB lighting" : "Klik untuk mengganti lampu RGB"} />
  </>;
}

export function StudioCoffeeSteam({ phase }: Pick<LayerProps, "phase">) {
  // Strokes stay sharp here; the element's CSS blur softens them on the GPU.
  const { canvasRef } = useStudioLayer(STEAM_VIEW, (ctx, time, canvas, report) => {
    ctx.strokeStyle = "rgb(242,237,227)"; ctx.fillStyle = "rgb(234,231,222)"; ctx.lineCap = "round";
    for (let i = 0; i < 8; i++) {
      const age = (time * .12 + i / 8) % 1;
      const height = 45 + age * 100, x = 838 + i * 4.2;
      const sway = Math.sin(time * .65 + i * 1.6) * (9 + age * 15);
      const rise = Math.sin(age * Math.PI);
      ctx.globalAlpha = rise * (phase === "night" ? .57 : .48); ctx.lineWidth = 4 + age * 5;
      ctx.beginPath(); ctx.moveTo(x, 607 - age * 12);
      ctx.bezierCurveTo(x + sway + 12, 591 - height * .15, x - sway - 13, 591 - height * .68, x + sway * .7, 605 - height); ctx.stroke();
      ctx.globalAlpha = rise * .13;
      ctx.beginPath(); ctx.ellipse(x + sway, 602 - age * 142, 4 + age * 7, 9 + age * 10, -.2, 0, Math.PI * 2); ctx.fill();
    }
    if (report) canvas.dataset.steamStrands = "8";
  }, phase);
  return <canvas ref={canvasRef} className={styles.coffeeSteam} style={layerStyle(STEAM_VIEW)} data-scene-object="coffee-steam" aria-hidden="true" />;
}

export function StudioMouse({ phase, locale }: Pick<LayerProps, "phase"> & { locale: "id" | "en" }) {
  const plates = useRef<PlateSet | null>(null);
  const cleaned = useRef<Partial<Record<PlateName, HTMLCanvasElement>>>({});
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragging = useRef<{ id: number; x: number; y: number; startX: number; startY: number; scale: number } | null>(null);
  // Static until the mouse is dragged or the phase changes.
  const { canvasRef, redraw } = useStudioLayer(MOUSE_VIEW, (ctx, _time, canvas) => {
    const name = phasePlate(phase), image = plates.current?.[name]; if (!image) return;
    let mat = cleaned.current[name];
    if (!mat) {
      mat = emptyMouseMat(image); cleaned.current[name] = mat;
    }
    ctx.drawImage(mat, 1482, 740);
    ctx.save(); ctx.translate(offset.x, offset.y);
    ctx.drawImage(mouseShadowSprite(), 1558 - 75, 822 - 37.5, 150, 75);
    ctx.clip(mouseShape ??= new Path2D("M1503 762 C1519 748 1550 753 1568 760 C1591 767 1609 785 1613 801 C1613 818 1583 827 1554 824 L1534 819 C1510 815 1501 794 1500 776 Z"));
    ctx.drawImage(image, 0, 0, 1672, 941); ctx.restore();
    canvas.dataset.mouseX = offset.x.toFixed(2); canvas.dataset.mouseY = offset.y.toFixed(2);
  }, `${phase}|${offset.x}|${offset.y}`, { animated: false });
  useStudioPlates(value => { plates.current = value; redraw.current?.(); });
  const down = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    const scene = event.currentTarget.parentElement!;
    dragging.current = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: offset.x, startY: offset.y, scale: 1672 / scene.clientWidth };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragging.current; if (!drag || event.pointerId !== drag.id) return;
    setOffset({ x: Math.max(-95, Math.min(35, drag.startX + (event.clientX - drag.x) * drag.scale)), y: Math.max(-8, Math.min(24, drag.startY + (event.clientY - drag.y) * drag.scale)) });
  };
  const release = () => { dragging.current = null; };
  return <><canvas ref={canvasRef} className={styles.deskObject} style={layerStyle(MOUSE_VIEW)} data-scene-object="mouse" aria-hidden="true" />
    <button type="button" className={styles.mouseHitbox} style={layerStyle({ x: 1497 + offset.x, y: 752 + offset.y, width: 120, height: 82 })} data-studio-mouse aria-label={locale === "en" ? "Drag the desk mouse. Arrow keys also move it." : "Geser mouse meja. Tombol panah juga bisa menggerakkannya."} onPointerDown={down} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onKeyDown={event => {
      const delta = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[event.key];
      if (delta) { event.preventDefault(); setOffset(value => ({ x: Math.max(-95, Math.min(35, value.x + delta[0])), y: Math.max(-8, Math.min(24, value.y + delta[1])) })); }
    }} />
  </>;
}
