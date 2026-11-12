"use client";

import { type PointerEvent as ReactPointerEvent, useEffect, useRef } from "react";
import { gsap } from "gsap";
import { panoramaEnv } from "./panorama-store";
import { layerStyle, phasePlate, useStudioLayer, useStudioPlates, type LayerProps, type PlateName, type PlateSet } from "./studio-scene-layers";
import styles from "./WindowStudio.module.css";

const MOUSE_VIEW = { x: 1380, y: 730, width: 292, height: 163 };
const STEAM_VIEW = { x: 790, y: 450, width: 135, height: 164 };
const STEAM: Record<LayerProps["phase"], number> = { dawn: .6, morning: .58, day: .36, afternoon: .4, dusk: .48, night: .6 };
let mouseShape: Path2D | null = null, mouseShadow: HTMLCanvasElement | null = null;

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

export function StudioCoffeeSteam({ phase }: Pick<LayerProps, "phase">) {
  // Strokes stay sharp here; the element's CSS blur softens them on the GPU.
  const { canvasRef } = useStudioLayer(STEAM_VIEW, (ctx, time, canvas, report) => {
    ctx.strokeStyle = "rgb(242,237,227)"; ctx.fillStyle = "rgb(234,231,222)"; ctx.lineCap = "round";
    for (let i = 0; i < 8; i++) {
      const age = (time * .12 + i / 8) % 1;
      const height = 45 + age * 100, x = 838 + i * 4.2;
      // The room's draught leans the plume as it rises; cool hours show the vapour best.
      const sway = Math.sin(time * .65 + i * 1.6) * (9 + age * 15) + age * age * Math.min(14, panoramaEnv.wind * .35);
      const rise = Math.sin(age * Math.PI);
      ctx.globalAlpha = rise * STEAM[phase]; ctx.lineWidth = 4 + age * 5;
      ctx.beginPath(); ctx.moveTo(x, 607 - age * 12);
      ctx.bezierCurveTo(x + sway + 12, 591 - height * .15, x - sway - 13, 591 - height * .68, x + sway * .7, 605 - height); ctx.stroke();
      ctx.globalAlpha = rise * .13;
      ctx.beginPath(); ctx.ellipse(x + sway, 602 - age * 142, 4 + age * 7, 9 + age * 10, -.2, 0, Math.PI * 2); ctx.fill();
    }
    if (report) canvas.dataset.steamStrands = "8";
  }, phase);
  return <canvas ref={canvasRef} className={styles.coffeeSteam} style={layerStyle(STEAM_VIEW)} data-scene-object="coffee-steam" aria-hidden="true" />;
}

const REACH = { left: -95, right: 35, up: -8, down: 24 };
export function StudioMouse({ phase, locale }: Pick<LayerProps, "phase"> & { locale: "id" | "en" }) {
  const plates = useRef<PlateSet | null>(null);
  const cleaned = useRef<Partial<Record<PlateName, HTMLCanvasElement>>>({});
  // Position and yaw live outside React: dragging repaints one small canvas and nothing else.
  const pose = useRef({ x: 0, y: 0, yaw: 0 });
  const hitbox = useRef<HTMLButtonElement>(null);
  const dragging = useRef<{ id: number; x: number; y: number; startX: number; startY: number; scale: number; lastX: number } | null>(null);
  const { canvasRef, redraw } = useStudioLayer(MOUSE_VIEW, (ctx, _time, canvas) => {
    const name = phasePlate(phase), image = plates.current?.[name]; if (!image) return;
    let mat = cleaned.current[name];
    if (!mat) {
      mat = emptyMouseMat(image); cleaned.current[name] = mat;
    }
    const { x, y, yaw } = pose.current;
    ctx.drawImage(mat, 1482, 740);
    ctx.save(); ctx.translate(x, y);
    ctx.drawImage(mouseShadowSprite(), 1558 - 75, 822 - 37.5, 150, 75);
    // The body turns a few degrees about its own centre; its shadow stays flat on the mat.
    ctx.translate(1557, 792); ctx.rotate(yaw); ctx.translate(-1557, -792);
    ctx.clip(mouseShape ??= new Path2D("M1503 762 C1519 748 1550 753 1568 760 C1591 767 1609 785 1613 801 C1613 818 1583 827 1554 824 L1534 819 C1510 815 1501 794 1500 776 Z"));
    ctx.drawImage(image, 0, 0, 1672, 941); ctx.restore();
    canvas.dataset.mouseX = x.toFixed(2); canvas.dataset.mouseY = y.toFixed(2); canvas.dataset.mouseYaw = yaw.toFixed(3);
  }, phase, { animated: false });
  useStudioPlates(value => { plates.current = value; redraw.current?.(); });
  useEffect(() => { const state = pose.current; return () => { gsap.killTweensOf(state); }; }, []);
  const place = (x: number, y: number) => {
    const state = pose.current;
    state.x = Math.max(REACH.left, Math.min(REACH.right, x)); state.y = Math.max(REACH.up, Math.min(REACH.down, y));
    if (hitbox.current) Object.assign(hitbox.current.style, layerStyle({ x: 1497 + state.x, y: 752 + state.y, width: 120, height: 82 }));
    redraw.current?.();
  };
  const straighten = () => gsap.to(pose.current, { yaw: 0, duration: .35, ease: "power2.out", onUpdate: () => redraw.current?.() });
  const down = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    const scene = event.currentTarget.parentElement!;
    gsap.killTweensOf(pose.current);
    dragging.current = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: pose.current.x, startY: pose.current.y, scale: 1672 / scene.clientWidth, lastX: event.clientX };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragging.current; if (!drag || event.pointerId !== drag.id) return;
    // A hand pushing sideways swings the mouse slightly toward the direction of travel.
    const push = (event.clientX - drag.lastX) * drag.scale; drag.lastX = event.clientX;
    pose.current.yaw += (Math.max(-.13, Math.min(.13, push * .022)) - pose.current.yaw) * .35;
    place(drag.startX + (event.clientX - drag.x) * drag.scale, drag.startY + (event.clientY - drag.y) * drag.scale);
  };
  const release = () => { if (dragging.current) { dragging.current = null; straighten(); } };
  return <><canvas ref={canvasRef} className={styles.deskObject} style={layerStyle(MOUSE_VIEW)} data-scene-object="mouse" aria-hidden="true" />
    <button ref={hitbox} type="button" className={styles.mouseHitbox} style={layerStyle({ x: 1497, y: 752, width: 120, height: 82 })} data-studio-mouse aria-label={locale === "en" ? "Drag the desk mouse. Arrow keys also move it." : "Geser mouse meja. Tombol panah juga bisa menggerakkannya."} onPointerDown={down} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onKeyDown={event => {
      const delta = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[event.key];
      if (delta) { event.preventDefault(); place(pose.current.x + delta[0], pose.current.y + delta[1]); }
    }} />
  </>;
}
