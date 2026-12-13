"use client";

import { useRef } from "react";
import { layerStyle, phasePlate, riverContour, riverMask, sceneSeed, useStudioLayer, useStudioPlates as usePlates, type LayerProps, type PlateName, type PlateSet } from "./studio-scene-layers";
import { WATER_VIEW } from "./studio-fleet";
import styles from "./WindowStudio.module.css";

const LIGHTS_VIEW = { x: 400, y: 38, width: 920, height: 370 };
// Hulls baked into the plate on the shipping lanes: [x, y, width, height, clone-from x, clone-from y].
const BAKED_HULLS = [[694, 374, 20, 13, 718, 373], [882, 388, 54, 25, 947, 389], [840, 460, 75, 35, 852, 420]];
const cleaned = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

/** The plate with its baked moving hulls replaced by neighbouring water, feathered into the river grade. */
export function cleanRiverPlate(image: HTMLImageElement) {
  let texture = cleaned.get(image);
  if (texture) return texture;
  texture = document.createElement("canvas"); texture.width = 1672; texture.height = 941;
  const source = texture.getContext("2d")!; source.drawImage(image, 0, 0, 1672, 941);
  for (const [x, y, hullWidth, hullHeight, fromX, fromY] of BAKED_HULLS) {
    const margin = 6, width = hullWidth + margin * 2, height = hullHeight + margin * 2;
    const patch = document.createElement("canvas"); patch.width = width; patch.height = height;
    const p = patch.getContext("2d")!;
    p.drawImage(image, fromX - margin, fromY - margin, width, height, 0, 0, width, height);
    p.globalCompositeOperation = "destination-in";
    const feather = document.createElement("canvas"); feather.width = width; feather.height = height;
    const f = feather.getContext("2d")!, pixels = f.createImageData(width, height);
    for (let py = 0; py < height; py++) for (let px = 0; px < width; px++) {
      const edge = Math.min(1, (px + .5) / margin, (width - px - .5) / margin, (py + .5) / margin, (height - py - .5) / margin);
      const offset = (py * width + px) * 4;
      pixels.data[offset] = pixels.data[offset + 1] = pixels.data[offset + 2] = 255;
      pixels.data[offset + 3] = edge * 255;
    }
    f.putImageData(pixels, 0, 0); p.drawImage(feather, 0, 0);
    source.drawImage(patch, x - margin, y - margin);
  }
  // The low rail span over the channel (x 627-803) is painted out with the water
  // just downstream of it; StudioBridge draws the raised span that replaces it.
  // The source rows end above the bank tower's roof (y 370), so no building is copied into the river.
  const strip = document.createElement("canvas"); strip.width = 176; strip.height = 19;
  const s = strip.getContext("2d")!; s.drawImage(image, 627, 355.5, 176, 13.5, 0, 0, 176, 19);
  const fade = s.createLinearGradient(0, 0, 176, 0); fade.addColorStop(0, "#000"); fade.addColorStop(.95, "#000"); fade.addColorStop(1, "#0000");
  s.globalCompositeOperation = "destination-in"; s.fillStyle = fade; s.fillRect(0, 0, 176, 19);
  const soften = s.createLinearGradient(0, 0, 0, 19); soften.addColorStop(0, "#0000"); soften.addColorStop(.08, "#000"); soften.addColorStop(.82, "#000"); soften.addColorStop(1, "#0000");
  s.fillStyle = soften; s.fillRect(0, 0, 176, 19);
  source.drawImage(strip, 627, 337.5);
  cleaned.set(image, texture);
  return texture;
}

/** 2D refraction in thin strips: the river when WebGL is unavailable. */
export function StudioWaterFallback({ phase, scene }: LayerProps) {
  const plates = useRef<PlateSet | null>(null);
  const mask = useRef<HTMLCanvasElement | null>(null);
  const { canvasRef, redraw } = useStudioLayer(WATER_VIEW, (ctx, time, canvas, report) => {
    const name = phasePlate(phase);
    const image = plates.current?.[name];
    if (!image) return;
    const texture = cleanRiverPlate(image);

    const wind = scene === "rain" || scene === "storm" ? 1.4 : 1;
    for (let y = 338; y < 530; y += 2) {
      const depth = (y - 338) / 192;
      const dx = (Math.sin(y * .27 + time * 1.7) * .9 + Math.sin(y * .071 - time * .9) * 1.25) * (.3 + depth) * wind;
      const dy = Math.sin(y * .13 + time * .8) * .55 * depth;
      ctx.drawImage(texture, 638, y + dy, 710, 2.5, 638 + dx, y, 710, 2.5);
    }
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 95; i++) {
      const y = 350 + sceneSeed(i + 42) * 174;
      const x = 700 + sceneSeed(i + 113) * 620;
      const pulse = Math.max(0, Math.sin(time * 1.1 + i * 2.7));
      ctx.globalAlpha = pulse * (phase === "night" ? .15 : .09);
      ctx.fillStyle = i % 4 ? "#a6d3dd" : "#e4a5c4";
      ctx.fillRect(x + Math.sin(time * .6 + i) * 3, y, 2 + sceneSeed(i) * 11, .6);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(mask.current ??= riverMask(WATER_VIEW), WATER_VIEW.x, WATER_VIEW.y);
    if (report) canvas.dataset.waterPhase = name;
  }, `${phase}|${scene}`);
  usePlates(value => { plates.current = value; redraw.current?.(); });
  return <canvas ref={canvasRef} className={styles.outdoorObject} style={layerStyle(WATER_VIEW)} data-scene-object="water" data-water-renderer="2d" aria-hidden="true" />;
}

const EMISSIVE_REGIONS = [[880, 226, 34, 101], [1108, 123, 52, 230], [1209, 77, 50, 282], [1046, 194, 42, 163]];
const LIGHT_STRENGTH: Record<LayerProps["phase"], number> = { day: .28, morning: .36, afternoon: .9, dawn: .95, dusk: 1.2, night: 1.4 };
const BEACONS = [[0, 837, 107], [1, 899, 94], [2, 1231, 44]];
const TRACE_REGIONS = [[880, 120, 36, 230], [1209, 77, 50, 282], [1209, 77, 50, 282], [1108, 123, 52, 230]];
const RUNNING_TRACES = [
  { d: "M902 129 L891 167 Q887 177 898 194 L908 211 L897 249 Q893 262 903 289 L915 327", color: "#7eeeff", speed: 48 },
  { d: "M1217 94 L1217 292 Q1216 322 1233 338 L1251 339", color: "#ff9ad3", speed: 57 },
  { d: "M1248 97 L1248 292 Q1248 319 1238 327 L1233 338", color: "#9cefff", speed: 64 },
  { d: "M1117 137 L1117 306 Q1117 331 1137 344", color: "#ffc68b", speed: 39 },
];

// Rooms switch in blocks of a few windows. `share` is how many are lit, `glow`
// how strongly the night photograph's windows show, `dim` how dark an unlit room goes.
const CELL = 5, COLUMNS = LIGHTS_VIEW.width / CELL, ROWS = LIGHTS_VIEW.height / CELL;
const ROOMS: Record<LayerProps["phase"], { share: number; glow: number; dim: number }> = {
  day: { share: .08, glow: .3, dim: 0 }, morning: { share: .14, glow: .4, dim: 0 }, afternoon: { share: .5, glow: .75, dim: 0 },
  dawn: { share: .55, glow: .8, dim: 0 }, dusk: { share: .92, glow: .85, dim: 0 }, night: { share: .87, glow: .22, dim: .84 },
};

/** Which rooms are lit right now. Rooms come on one by one at dusk and a few change through the night. */
function createRooms() {
  const count = COLUMNS * ROWS, level = new Float32Array(count), goal = new Uint8Array(count), due = new Float32Array(count), fixed = new Uint8Array(count), seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) seeds[i] = sceneSeed(i + 7);
  const layer = () => { const canvas = document.createElement("canvas"); canvas.width = COLUMNS; canvas.height = ROWS; return canvas; };
  const lit = layer(), unlit = layer(), litContext = lit.getContext("2d")!, unlitContext = unlit.getContext("2d")!;
  const litPixels = litContext.createImageData(COLUMNS, ROWS), unlitPixels = unlitContext.createImageData(COLUMNS, ROWS);
  litPixels.data.fill(255); unlitPixels.data.fill(255);
  let random = 20261111, phase: LayerProps["phase"] | null = null, last = 0;
  const next = () => (random = (random * 1664525 + 1013904223) >>> 0) / 4294967296;
  return {
    lit, unlit, fixed,
    /** Advance to `time`; returns true when a room changed and the layers were rewritten. */
    update(time: number, current: LayerProps["phase"]) {
      const { share } = ROOMS[current], settle = current === "dusk" || current === "night" ? .4 : .12;
      let changed = false;
      if (current !== phase) {
        const first = phase === null; phase = current; changed = true;
        for (let i = 0; i < count; i++) {
          const wanted = fixed[i] || seeds[i] < share ? 1 : 0;
          if (first) {
            // Arriving at dusk, a third of the rooms are still dark and come on over the next minute.
            const arriving = current === "dusk" && !fixed[i] && wanted && sceneSeed(i + 91) > .64;
            goal[i] = level[i] = wanted && !arriving ? 1 : 0;
            due[i] = time + (arriving ? 2 + next() * 55 : 20 + next() * 140);
          } else due[i] = time + (goal[i] === wanted ? 20 + next() * 140 : 1 + next() * 45);
        }
      }
      const step = Math.min(1, Math.max(0, time - last) * 1.8); last = time;
      for (let i = 0; i < count; i++) {
        if (!fixed[i] && time >= due[i]) {
          const wanted = seeds[i] < share ? 1 : 0;
          if (goal[i] !== wanted) { goal[i] = wanted; due[i] = time + 25 + next() * 150; }
          else if (next() < settle) { goal[i] = 1 - wanted; due[i] = time + 6 + next() * 28; }
          else due[i] = time + 25 + next() * 150;
        }
        if (level[i] !== goal[i]) {
          level[i] += (goal[i] - level[i]) * step;
          if (Math.abs(goal[i] - level[i]) < .01) level[i] = goal[i];
          changed = true;
        }
        litPixels.data[i * 4 + 3] = level[i] * 255; unlitPixels.data[i * 4 + 3] = fixed[i] ? 0 : (1 - level[i]) * 255;
      }
      if (changed) { litContext.putImageData(litPixels, 0, 0); unlitContext.putImageData(unlitPixels, 0, 0); }
      return changed;
    },
  };
}

export function StudioBuildingLights({ phase }: LayerProps) {
  const plates = useRef<PlateSet | null>(null);
  const emitters = useRef<Partial<Record<PlateName, HTMLCanvasElement[]>>>({});
  const beacon = useRef<HTMLCanvasElement | null>(null);
  const windows = useRef<{ glow: HTMLCanvasElement; dark: HTMLCanvasElement; glowFrame: HTMLCanvasElement; darkFrame: HTMLCanvasElement; rooms: ReturnType<typeof createRooms>; tick: number } | null>(null);
  const traceMask = useRef<HTMLCanvasElement | null>(null);
  const traceFrame = useRef<HTMLCanvasElement | null>(null);
  const runningTraces = useRef<{ path: Path2D; length: number; color: string; speed: number }[] | null>(null);
  const { canvasRef, redraw } = useStudioLayer(LIGHTS_VIEW, (ctx, time, canvas, report) => {
    const strength = LIGHT_STRENGTH[phase];
    if (!beacon.current) {
      const sprite = beacon.current = document.createElement("canvas"); sprite.width = sprite.height = 40;
      const glow = sprite.getContext("2d")!, gradient = glow.createRadialGradient(20, 20, 0, 20, 20, 20);
      gradient.addColorStop(0, "#ff9a84c0"); gradient.addColorStop(.25, "#ff7a6055"); gradient.addColorStop(1, "#ff7a6000");
      glow.fillStyle = gradient; glow.fillRect(0, 0, 40, 40);
    }
    // Rooms are the night photograph's own windows, revealed block by block.
    // They change slowly, so the two window frames are recomposed five times a second at most.
    const view = windows.current;
    if (view) {
      const first = view.tick < 0;
      if (first || time - view.tick >= .2 || time < view.tick) {
        view.tick = time;
        if (view.rooms.update(time, phase) || first) {
          for (const [frame, source, mask] of [[view.glowFrame, view.glow, view.rooms.lit], [view.darkFrame, view.dark, view.rooms.unlit]] as const) {
            const layer = frame.getContext("2d")!;
            layer.globalCompositeOperation = "copy"; layer.drawImage(source, 0, 0);
            layer.globalCompositeOperation = "destination-in"; layer.drawImage(mask, 0, 0, LIGHTS_VIEW.width, LIGHTS_VIEW.height);
          }
        }
      }
      const { glow, dim } = ROOMS[phase];
      if (dim) { ctx.globalAlpha = dim; ctx.drawImage(view.darkFrame, LIGHTS_VIEW.x, LIGHTS_VIEW.y); }
      ctx.globalCompositeOperation = "screen"; ctx.globalAlpha = glow; ctx.drawImage(view.glowFrame, LIGHTS_VIEW.x, LIGHTS_VIEW.y);
    }
    ctx.globalCompositeOperation = "screen";
    // Reuse the real neon pixels, so animated light stays on the existing signs
    // and architectural contours instead of becoming a rectangular color block.
    const name = phasePlate(phase), image = plates.current?.[name];
    if (image && !emitters.current[name]) emitters.current[name] = EMISSIVE_REGIONS.map(([x, y, width, height]) => {
      const source = document.createElement("canvas"); source.width = width; source.height = height;
      const pixels = source.getContext("2d", { willReadFrequently: true })!;
      pixels.drawImage(image, x, y, width, height, 0, 0, width, height);
      const data = pixels.getImageData(0, 0, width, height);
      for (let i = 0; i < data.data.length; i += 4) {
        const max = Math.max(data.data[i], data.data[i + 1], data.data[i + 2]);
        const min = Math.min(data.data[i], data.data[i + 1], data.data[i + 2]);
        const saturation = (max - min) / Math.max(1, max);
        data.data[i + 3] = Math.max(0, Math.min(1, (max - 108) / 115)) * Math.max(0, Math.min(1, (saturation - .22) / .35)) * 235;
      }
      pixels.putImageData(data, 0, 0); return source;
    });
    emitters.current[name]?.forEach((emitter, index) => {
      const [x, y] = EMISSIVE_REGIONS[index];
      // Media facades breathe slowly; a brighter band of content scrolls down each one.
      const pulse = .22 + .34 * (.5 + .5 * Math.sin(time * (.31 + index * .07) + index * 2));
      ctx.globalAlpha = Math.min(.8, strength * pulse); ctx.drawImage(emitter, x, y);
      const offset = ((time * (11 + index * 2) + index * 47) % (emitter.height + 70)) - 35;
      const from = Math.max(0, offset), span = Math.min(30, emitter.height - from);
      if (span > 0 && offset > 0) {
        ctx.globalAlpha = Math.min(.55, strength * .34);
        ctx.drawImage(emitter, 0, from, emitter.width, span, x, y + from, emitter.width, span);
      }
    });
    if (!runningTraces.current) runningTraces.current = RUNNING_TRACES.map(trace => {
      const measurement = document.createElementNS("http://www.w3.org/2000/svg", "path"); measurement.setAttribute("d", trace.d);
      return { ...trace, path: new Path2D(trace.d), length: measurement.getTotalLength() };
    });
    if (traceMask.current) {
      if (!traceFrame.current) { traceFrame.current = document.createElement("canvas"); traceFrame.current.width = LIGHTS_VIEW.width; traceFrame.current.height = LIGHTS_VIEW.height; }
      const frame = traceFrame.current, light = frame.getContext("2d")!;
      light.clearRect(0, 0, frame.width, frame.height);
      light.save(); light.translate(-LIGHTS_VIEW.x, -LIGHTS_VIEW.y);
      runningTraces.current.forEach((trace, index) => {
        light.save(); light.lineCap = "round";
        // Each trail belongs to one tower; the measured daylight silhouette
        // below also excludes the sky beside that tower and above its roof.
        const [rx, ry, rw, rh] = TRACE_REGIONS[index];
        light.beginPath(); light.rect(rx, ry, rw, rh); light.clip();
        light.setLineDash([24, trace.length + 25]);
        light.lineDashOffset = -((time * trace.speed * .6 + index * 49) % (trace.length + 49));
        light.strokeStyle = trace.color; light.lineWidth = 3;
        light.globalAlpha = Math.min(.24, strength * .15); light.stroke(trace.path);
        light.lineWidth = 1.05; light.globalAlpha = Math.min(.85, .25 + strength * .45); light.stroke(trace.path);
        light.restore();
      });
      light.restore(); light.globalCompositeOperation = "destination-in";
      light.drawImage(traceMask.current, 0, 0); light.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1; ctx.drawImage(frame, LIGHTS_VIEW.x, LIGHTS_VIEW.y);
      if (report) canvas.dataset.tracesClipped = "true";
    }
    // Aviation beacons: a short red flash about once a second, each mast on its own count.
    for (const [index, x, y] of BEACONS) {
      const blink = Math.max(0, Math.sin(time * (2.9 + index * .23) + index * 2)) ** 9;
      ctx.globalAlpha = Math.min(1, (.12 + blink) * strength);
      ctx.drawImage(beacon.current, x - 5, y - 5, 10, 10);
      ctx.fillStyle = "#ffa188"; ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill();
    }
    if (report) {
      canvas.dataset.lightStrength = strength.toFixed(2);
      canvas.dataset.nightLights = strength >= .9 ? "active" : "dim";
      canvas.dataset.runningLightOffset = (time * 29).toFixed(2);
    }
  }, phase);
  usePlates(value => {
    plates.current = value;
    const sample = document.createElement("canvas"); sample.width = 1672; sample.height = 408;
    const source = sample.getContext("2d", { willReadFrequently: true })!;
    source.drawImage(value.day, 0, 0, 1672, 941);
    const pixels = source.getImageData(0, 0, 1672, 408).data;
    const mask = document.createElement("canvas"); mask.width = LIGHTS_VIEW.width; mask.height = LIGHTS_VIEW.height;
    const output = mask.getContext("2d")!, alpha = output.createImageData(mask.width, mask.height);
    for (let x = 0; x < mask.width; x++) {
      let solid = 0, roof = 408;
      for (let y = LIGHTS_VIEW.y; y < 408; y++) {
        const at = (y * 1672 + x + LIGHTS_VIEW.x) * 4;
        solid = pixels[at] < 183 && pixels[at + 1] < 177 && pixels[at + 2] < 202 ? solid + 1 : 0;
        if (solid >= 3) { roof = y - 2; break; }
      }
      for (let y = 0; y < mask.height; y++) {
        const at = (y * mask.width + x) * 4;
        alpha.data[at] = alpha.data[at + 1] = alpha.data[at + 2] = 255;
        const pixel = ((y + LIGHTS_VIEW.y) * 1672 + x + LIGHTS_VIEW.x) * 4;
        const sky = pixels[pixel] * .21 + pixels[pixel + 1] * .72 + pixels[pixel + 2] * .07 > 184 || pixels[pixel + 2] > 225;
        // Inset the roof by two source pixels so even the soft trail halo
        // remains inside the building at every device pixel ratio.
        alpha.data[at + 3] = sky ? 0 : Math.max(0, Math.min(1, (y + LIGHTS_VIEW.y - roof - 2) / 1.5)) * 255;
      }
    }
    output.putImageData(alpha, 0, 0); traceMask.current = mask;
    // Lit rooms: pixels that glow in the night photograph, inside the daylight
    // silhouette. Water, bridges and roads are cut out; their lights are not rooms.
    source.clearRect(0, 0, 1672, 408); source.drawImage(value.night, 0, 0, 1672, 941);
    const night = source.getImageData(LIGHTS_VIEW.x, LIGHTS_VIEW.y, LIGHTS_VIEW.width, LIGHTS_VIEW.height);
    const layer = () => { const canvas = document.createElement("canvas"); canvas.width = LIGHTS_VIEW.width; canvas.height = LIGHTS_VIEW.height; return canvas; };
    const glow = layer(), dark = layer(), glowContext = glow.getContext("2d")!, darkContext = dark.getContext("2d")!;
    const shade = darkContext.createImageData(LIGHTS_VIEW.width, LIGHTS_VIEW.height);
    for (let i = 0; i < night.data.length; i += 4) {
      const peak = Math.max(night.data[i], night.data[i + 1], night.data[i + 2]);
      const lit = Math.max(0, Math.min(1, (peak - 92) / 70)) * alpha.data[i + 3];
      night.data[i + 3] = lit;
      shade.data[i] = 9; shade.data[i + 1] = 13; shade.data[i + 2] = 27; shade.data[i + 3] = lit;
    }
    glowContext.putImageData(night, 0, 0); darkContext.putImageData(shade, 0, 0);
    for (const context of [glowContext, darkContext]) {
      context.save(); context.translate(-LIGHTS_VIEW.x, -LIGHTS_VIEW.y); context.globalCompositeOperation = "destination-out";
      context.fill(riverContour());
      context.lineWidth = 15; context.lineJoin = "round"; context.stroke(new Path2D("M400 303 L650 305 L742 309 L852 328 L970 342 L1100 357 L1200 375 L1340 403 M620 343 L945 341"));
      context.restore();
    }
    const rooms = createRooms();
    // Signs and the LED wall are not rooms: they never switch off with a block.
    for (const [x, y, width, height] of [...EMISSIVE_REGIONS, [884, 208, 19, 82]]) {
      for (let row = Math.floor((y - LIGHTS_VIEW.y) / CELL); row <= Math.floor((y + height - LIGHTS_VIEW.y) / CELL); row++) for (let column = Math.floor((x - LIGHTS_VIEW.x) / CELL); column <= Math.floor((x + width - LIGHTS_VIEW.x) / CELL); column++) {
        if (row >= 0 && row < ROWS && column >= 0 && column < COLUMNS) rooms.fixed[row * COLUMNS + column] = 1;
      }
    }
    windows.current = { glow, dark, glowFrame: layer(), darkFrame: layer(), rooms, tick: -1 };
    sample.width = sample.height = 0;
    redraw.current?.();
  });
  return <canvas ref={canvasRef} className={styles.outdoorObject} style={layerStyle(LIGHTS_VIEW)} data-scene-object="building-lights" aria-hidden="true" />;
}

const MUG_VIEW = { x: 774, y: 590, width: 157, height: 121 };
let mugShape: Path2D | null = null;
export function StudioMug({ phase }: Pick<LayerProps, "phase">) {
  const plates = useRef<PlateSet | null>(null);
  const { canvasRef, redraw } = useStudioLayer(MUG_VIEW, ctx => {
    const image = plates.current?.[phasePlate(phase)]; if (!image) return;
    // Preserve both handle openings so the robot is occluded by ceramic only.
    const mug = mugShape ??= new Path2D("M814 606 C814 593 899 594 900 610 L900 617 C923 606 932 621 925 643 C919 659 909 665 898 665 L895 681 C893 710 820 709 819 681 L817 665 C791 665 775 650 780 627 C783 615 796 613 815 622 Z M815 631 C793 617 785 630 789 643 C794 654 805 659 817 658 Z M900 627 C919 615 923 629 917 643 C912 651 904 655 899 657 Z");
    ctx.clip(mug, "evenodd"); ctx.drawImage(image, 0, 0, 1672, 941);
    const coffee = ctx.createRadialGradient(842, 607, 1, 855, 612, 40);
    coffee.addColorStop(0, "#81522b"); coffee.addColorStop(.4, "#4f2712"); coffee.addColorStop(1, "#180b06");
    ctx.save(); ctx.beginPath(); ctx.ellipse(855, 611, 38, 10.5, .025, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = coffee; ctx.fillRect(815, 599, 80, 25);
    // Crema, a reflected window and a thin meniscus distinguish a filled
    // coffee surface from the empty dark interior in the photograph.
    ctx.strokeStyle = "#c390547a"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(854, 611, 35, 8.5, .025, .1, Math.PI * 1.1); ctx.stroke();
    ctx.strokeStyle = "#e2b57580"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(844, 608, 16, 3.3, -.08, 2.8, 5.6); ctx.stroke();
    ctx.fillStyle = "#f1d2a34d"; ctx.beginPath(); ctx.ellipse(835, 607, 8, 1.2, -.08, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ecd2ac80"; ctx.fillRect(839, 605, 2.5, 3); ctx.fillRect(843, 605.5, 2, 2.5);
    ctx.restore();
  }, phase, { animated: false });
  usePlates(value => { plates.current = value; redraw.current?.(); });
  return <canvas ref={canvasRef} className={styles.mugObject} style={layerStyle(MUG_VIEW)} data-scene-object="mug" aria-hidden="true" />;
}
