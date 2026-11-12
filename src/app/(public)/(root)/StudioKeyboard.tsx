"use client";

import { useEffect, useRef, useState } from "react";
import { layerStyle, phasePlate, quadProjection, sceneSeed, useStudioLayer, useStudioPlates, type LayerProps, type PlateName, type PlateSet } from "./studio-scene-layers";
import { KEYBOARD_KEYS, keysForChar } from "./keyboard-layout";
import { onStudioEvent } from "./studio-events";
import { setPanorama, usePanorama } from "./panorama-store";
import styles from "./WindowStudio.module.css";

const KEYS_VIEW = { x: 785, y: 705, width: 615, height: 133 };
// The photographed key field (TL, TR, BR, BL) holds a full-size board: 18.25
// units of main block and navigation cluster, a gap, then a four-unit numpad.
const FIELD = [[873, 708], [1379, 744], [1390, 812], [838, 776]] as const;
const UNITS = { width: 22.5, depth: 6.5 };
const projection = quadProjection(FIELD, UNITS.width, UNITS.depth, 1);
/** A point of the key field, in key units, on the plate. */
const onPlate = (u: number, v: number): [number, number] => {
  const w = projection[3] * u + projection[7] * v + 1;
  return [(projection[0] * u + projection[4] * v + projection[12]) / w, (projection[1] * u + projection[5] * v + projection[13]) / w];
};
const cell = (u0: number, v0: number, u1: number, v1: number) => {
  const path = new Path2D(), [a, b, c, d] = [onPlate(u0, v0), onPlate(u1, v0), onPlate(u1, v1), onPlate(u0, v1)];
  path.moveTo(...a); path.lineTo(...b); path.lineTo(...c); path.lineTo(...d); path.closePath(); return path;
};
type Shapes = { board: Path2D; columns: Path2D[]; keys: Path2D[] };
let shapes: Shapes | null = null;
/** Paths are built once: the case outline, one strip per key column, and every key. */
function keyboardShapes() {
  return shapes ??= {
    board: new Path2D("M869 709 L1372 747 L1395 825 L786 790 Z"),
    // Strips run past the field's edges so the light under the front row is tinted with its column.
    columns: Array.from({ length: COLUMNS }, (_, i) => cell(i * UNITS.width / COLUMNS - (i ? 0 : 2), -1, (i + 1) * UNITS.width / COLUMNS + (i === COLUMNS - 1 ? 2 : .04), 9)),
    keys: [...KEYBOARD_KEYS.map(key => cell(key.x, key.y, key.x + key.w, key.y + 1)), ...NUMPAD.map(([u, v]) => cell(u, v, u + 1, v + 1))],
  };
}
const COLUMNS = 30;
const NUMPAD = Array.from({ length: 20 }, (_, i): [number, number] => [18.5 + i % 4, 1.5 + Math.floor(i / 4)]);
const LETTERS = KEYBOARD_KEYS.map((key, index) => key.kind === "alpha" && key.code.length === 1 ? index : -1).filter(index => index >= 0);
export const RGB_MODES = ["static", "wave", "breathing", "reactive", "off"];
const MODE_NAMES: Record<string, [string, string]> = { static: ["Warna tetap", "Static colour"], wave: ["Gelombang pelangi", "Rainbow wave"], breathing: ["Bernapas", "Breathing"], reactive: ["Reaktif saat mengetik", "Reactive typing"], off: ["Mati", "Off"] };
export const rgbLabel = (mode: string, locale: "id" | "en") => MODE_NAMES[mode]?.[locale === "en" ? 1 : 0] ?? mode;
const SWATCHES = ["#22d3ee", "#a855f7", "#f59e0b", "#22c55e", "#f43f5e", "#f8fafc"];
const FLASH = 620;
type Emission = { mask: HTMLCanvasElement; shade: HTMLCanvasElement; wash: HTMLCanvasElement };

/**
 * Where the photographed board emits light: saturated, bright pixels (legends,
 * the glow between and under the keys). `mask` is that weight in white,
 * `shade` the same weight in black for dimming, `wash` a scratch layer.
 */
function emission(image: HTMLImageElement): Emission {
  const layer = () => { const canvas = document.createElement("canvas"); canvas.width = KEYS_VIEW.width; canvas.height = KEYS_VIEW.height; return canvas; };
  const mask = layer(), shade = layer(), ctx = mask.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, -KEYS_VIEW.x, -KEYS_VIEW.y, 1672, 941);
  const pixels = ctx.getImageData(0, 0, mask.width, mask.height), dark = shade.getContext("2d")!.createImageData(mask.width, mask.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const peak = Math.max(pixels.data[i], pixels.data[i + 1], pixels.data[i + 2]), low = Math.min(pixels.data[i], pixels.data[i + 1], pixels.data[i + 2]);
    const vivid = Math.max(0, Math.min(1, ((peak - low) / Math.max(1, peak) - .28) / .3)), bright = Math.max(0, Math.min(1, (peak - 46) / 70));
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 255; pixels.data[i + 3] = dark.data[i + 3] = vivid * bright * 255;
  }
  ctx.putImageData(pixels, 0, 0); shade.getContext("2d")!.putImageData(dark, 0, 0);
  return { mask, shade, wash: layer() };
}

/**
 * Lighting recolours the photographed keyboard itself: the "color" blend keeps
 * every keycap's own light and shadow and replaces only its hue, column by
 * column in the board's perspective. Typed keys are relit one by one.
 */
export function StudioKeyboard({ phase, locale }: Pick<LayerProps, "phase"> & { locale: "id" | "en" }) {
  const settings = usePanorama();
  const mode = RGB_MODES.includes(settings.rgb) ? settings.rgb : "wave", color = settings.rgbColor, level = settings.rgbLevel / 100;
  const [open, setOpen] = useState(false);
  const plates = useRef<PlateSet | null>(null);
  const pressed = useRef(new Float64Array(KEYBOARD_KEYS.length + NUMPAD.length));
  const lights = useRef<Partial<Record<PlateName, Emission>>>({});
  const panel = useRef<HTMLDivElement>(null);
  const { canvasRef, redraw } = useStudioLayer(KEYS_VIEW, (ctx, time, canvas, report) => {
    const name = phasePlate(phase), image = plates.current?.[name]; if (!image) return;
    const { board, columns, keys } = keyboardShapes(), light = lights.current[name] ??= emission(image);
    ctx.clip(board);
    ctx.drawImage(image, 0, 0, 1672, 941);
    // Paint this frame's colours, then keep them only where the photograph shows LED light.
    const wash = light.wash.getContext("2d")!;
    wash.setTransform(1, 0, 0, 1, -KEYS_VIEW.x, -KEYS_VIEW.y); wash.globalCompositeOperation = "source-over";
    if (mode === "wave") columns.forEach((strip, column) => { wash.fillStyle = `hsl(${(((column / COLUMNS) * 300 - time * 62) % 360 + 360) % 360} 95% 55%)`; wash.fill(strip); });
    else { wash.fillStyle = mode === "off" ? "#808080" : color; wash.fillRect(KEYS_VIEW.x, KEYS_VIEW.y, KEYS_VIEW.width, KEYS_VIEW.height); }
    wash.setTransform(1, 0, 0, 1, 0, 0); wash.globalCompositeOperation = "destination-in"; wash.drawImage(light.mask, 0, 0);
    ctx.globalCompositeOperation = "color"; ctx.drawImage(light.wash, KEYS_VIEW.x, KEYS_VIEW.y);
    // Each plate already shows the LEDs as bright as that hour allows; dimming darkens the light, never the plastic.
    const glow = mode === "off" ? 0 : mode === "breathing" ? level * (.3 + .7 * (.5 + .5 * Math.sin(time * 1.5))) : mode === "reactive" ? level * .2 : level;
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = Math.min(.9, 1 - glow); ctx.drawImage(light.shade, KEYS_VIEW.x, KEYS_VIEW.y); ctx.globalAlpha = 1;
    let lit = 0;
    if (mode === "reactive") {
      const now = performance.now();
      for (let key = 0; key < keys.length; key++) {
        const age = now - pressed.current[key];
        if (age >= FLASH) continue;
        // A struck key lights fully, then fades back into the dim board.
        const strength = (1 - age / FLASH) ** 1.6 * level;
        lit++;
        ctx.save(); ctx.clip(keys[key]); ctx.globalAlpha = strength;
        ctx.globalCompositeOperation = "source-over"; ctx.drawImage(image, 0, 0, 1672, 941);
        ctx.globalCompositeOperation = "color"; ctx.drawImage(light.wash, KEYS_VIEW.x, KEYS_VIEW.y);
        ctx.globalCompositeOperation = "screen"; ctx.globalAlpha = strength * .3; ctx.drawImage(light.wash, KEYS_VIEW.x, KEYS_VIEW.y); ctx.restore();
      }
    }
    if (report) { canvas.dataset.rgbMode = mode; canvas.dataset.litKeys = String(lit); canvas.dataset.rgbGlow = glow.toFixed(2); }
  }, `${phase}|${mode}|${color}|${level}`, { animated: mode === "wave" || mode === "breathing" || mode === "reactive" });
  useStudioPlates(value => { plates.current = value; redraw.current?.(); });
  useEffect(() => onStudioEvent("typing", detail => {
    const now = performance.now(), keys = detail.key ? keysForChar(detail.key) : [];
    // Scripted typing reports only how many characters: light that many letter keys.
    if (!detail.key) for (let i = 0; i < Math.min(3, detail.chars); i++) keys.push(LETTERS[Math.floor(sceneSeed(now + i * 7.3) * LETTERS.length)]);
    for (const key of keys) pressed.current[key] = now;
  }), []);
  useEffect(() => {
    if (!open) return;
    panel.current?.focus({ preventScroll: true });
    const close = (event: KeyboardEvent | PointerEvent) => { if (event instanceof KeyboardEvent ? event.key === "Escape" : !panel.current?.contains(event.target as Node)) setOpen(false); };
    window.addEventListener("keydown", close); window.addEventListener("pointerdown", close);
    return () => { window.removeEventListener("keydown", close); window.removeEventListener("pointerdown", close); };
  }, [open]);
  const english = locale === "en";
  return <><span className={styles.deskObject} style={layerStyle(KEYS_VIEW)} aria-hidden="true"><canvas ref={canvasRef} className={styles.keyboardRgb} data-scene-object="keyboard" /></span>
    <button type="button" className={styles.keyboardHitbox} style={layerStyle(KEYS_VIEW)} data-studio-keyboard aria-haspopup="dialog" aria-expanded={open} onPointerDown={event => event.stopPropagation()} onClick={() => setOpen(value => !value)}
      aria-label={english ? `Keyboard lighting: ${rgbLabel(mode, locale)}. Open lighting settings.` : `Lampu keyboard: ${rgbLabel(mode, locale)}. Buka pengaturan lampu.`} />
    {open && <div ref={panel} className={styles.objectPanel} style={{ left: "63%", top: "73%" }} role="dialog" tabIndex={-1} data-ui data-keyboard-panel aria-label={english ? "Keyboard lighting" : "Lampu keyboard"}>
      <strong>{english ? "Keyboard lighting" : "Lampu keyboard"}</strong>
      <div className={styles.panelChoices} role="group" aria-label={english ? "Mode" : "Mode"}>
        {RGB_MODES.map(option => <button key={option} type="button" aria-pressed={mode === option} onClick={() => setPanorama({ rgb: option })}>{rgbLabel(option, locale)}</button>)}
      </div>
      <div className={styles.panelSwatches} role="group" aria-label={english ? "Colour" : "Warna"}>
        {SWATCHES.map(swatch => <button key={swatch} type="button" style={{ background: swatch }} aria-pressed={color === swatch} aria-label={swatch} onClick={() => setPanorama({ rgbColor: swatch, ...(mode === "wave" || mode === "off" ? { rgb: "static" } : null) })} />)}
        <input type="color" value={color} aria-label={english ? "Custom colour" : "Warna lain"} onChange={event => setPanorama({ rgbColor: event.target.value })} />
      </div>
      <label>{english ? "Brightness" : "Kecerahan"} <output>{settings.rgbLevel}%</output><input type="range" min="10" max="100" step="5" value={settings.rgbLevel} onChange={event => setPanorama({ rgbLevel: Number(event.target.value) })} /></label>
    </div>}
  </>;
}
