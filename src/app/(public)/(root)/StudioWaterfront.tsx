"use client";

import { useRef } from "react";
import { layerStyle, phasePlate, riverContour, sceneSeed, useStudioLayer, useStudioPlates as usePlates, type LayerProps, type PlateName, type PlateSet } from "./studio-scene-layers";
import styles from "./WindowStudio.module.css";

const WATER_VIEW = { x: 640, y: 325, width: 700, height: 215 };
const LIGHTS_VIEW = { x: 400, y: 38, width: 920, height: 370 };
type Boat = { id: string; x: number; y: number; width: number; height: number; shape: string; patchX: number; patchY: number; from: [number, number]; to: [number, number]; duration: number; start: number };
// Photographic hulls are separate objects, not markers painted on the water.
const BOATS: Boat[] = [
  { id: "water-taxi", x: 694, y: 374, width: 20, height: 13, shape: "M0 5 L3 3 L7 3 L8 6 L19 9 L20 11 L17 12 L3 8 Z", patchX: 718, patchY: 373, from: [686, 358], to: [837, 390], duration: 65, start: .25 },
  { id: "river-ferry", x: 882, y: 388, width: 54, height: 25, shape: "M0 8 L7 6 L8 2 L11 2 L12 7 L28 12 L31 9 L35 10 L37 16 L47 19 L52 18 L54 21 L49 24 L4 12 Z", patchX: 947, patchY: 389, from: [790, 375], to: [1140, 449], duration: 110, start: .28 },
  { id: "passenger-ship", x: 840, y: 460, width: 75, height: 35, shape: "M0 12 L9 8 L11 2 L14 2 L15 9 L32 13 L33 9 L36 10 L37 15 L60 23 L63 21 L69 22 L69 28 L75 29 L74 32 L66 35 L3 17 Z", patchX: 852, patchY: 420, from: [813, 442], to: [1070, 513], duration: 95, start: .16 },
];
const FLEET = [
  { source: 0, from: [681, 353], to: [851, 389], duration: 74, start: .14, size: .75 },
  { source: 0, from: [681, 353], to: [851, 389], duration: 83, start: .46, size: .84 },
  { source: 0, from: [681, 353], to: [851, 389], duration: 68, start: .78, size: .64 },
  { source: 1, from: [790, 374], to: [1130, 439], duration: 114, start: .1, size: .8 },
  { source: 1, from: [790, 374], to: [1130, 439], duration: 128, start: .4, size: 1 },
  { source: 1, from: [790, 374], to: [1130, 439], duration: 105, start: .71, size: .82 },
  { source: 0, from: [802, 404], to: [1170, 453], duration: 92, start: .34, size: 1.2 },
  { source: 2, from: [813, 442], to: [1055, 508], duration: 126, start: .13, size: .84 },
  { source: 2, from: [813, 442], to: [1055, 508], duration: 141, start: .59, size: .9 },
  { source: 0, from: [820, 426], to: [981, 470], duration: 77, start: .13, size: 1.05 },
];

export function StudioWater({ phase, scene }: LayerProps) {
  const textures = useRef<Partial<Record<PlateName, HTMLCanvasElement>>>({});
  const plates = useRef<PlateSet | null>(null);
  const { canvasRef, redraw } = useStudioLayer(WATER_VIEW, (ctx, time, canvas, report) => {
    const name = phasePlate(phase);
    const image = plates.current?.[name];
    if (!image) return;
    let texture = textures.current[name];
    if (!texture) {
      texture = document.createElement("canvas"); texture.width = 1672; texture.height = 941;
      const source = texture.getContext("2d")!; source.drawImage(image, 0, 0, 1672, 941);
      // Replace the baked moving hulls with neighboring water before animating
      // reflections. Soft clone patches retain the surrounding river grade.
      for (const boat of BOATS) {
        const margin = 6, width = boat.width + margin * 2, height = boat.height + margin * 2;
        const patch = document.createElement("canvas"); patch.width = width; patch.height = height;
        const p = patch.getContext("2d")!;
        p.drawImage(image, boat.patchX - margin, boat.patchY - margin, width, height, 0, 0, width, height);
        p.globalCompositeOperation = "destination-in";
        const feather = document.createElement("canvas"); feather.width = width; feather.height = height;
        const f = feather.getContext("2d")!, pixels = f.createImageData(width, height);
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
          const edge = Math.min(1, (x + .5) / margin, (width - x - .5) / margin, (y + .5) / margin, (height - y - .5) / margin);
          const offset = (y * width + x) * 4;
          pixels.data[offset] = pixels.data[offset + 1] = pixels.data[offset + 2] = 255;
          pixels.data[offset + 3] = edge * 255;
        }
        f.putImageData(pixels, 0, 0); p.drawImage(feather, 0, 0);
        source.drawImage(patch, boat.x - margin, boat.y - margin);
      }
      textures.current[name] = texture;
    }
    ctx.clip(riverContour());
    const wind = scene === "rain" || scene === "storm" ? 1.4 : 1;
    // Refract the photographed reflections in thin, depth-scaled water strips.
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
    if (report) canvas.dataset.waterPhase = name;
  }, `${phase}|${scene}`);
  usePlates(value => { plates.current = value; redraw.current?.(); });
  return <canvas ref={canvasRef} className={styles.outdoorObject} style={layerStyle(WATER_VIEW)} data-scene-object="water" aria-hidden="true" />;
}

export function StudioBoats({ phase }: LayerProps) {
  const plates = useRef<PlateSet | null>(null);
  const sprites = useRef<Partial<Record<PlateName, HTMLCanvasElement[]>>>({});
  const { canvasRef, redraw } = useStudioLayer(WATER_VIEW, (ctx, time, canvas, report) => {
    const name = phasePlate(phase), image = plates.current?.[name];
    if (!image) return;
    let frames = sprites.current[name];
    if (!frames) {
      frames = BOATS.map(boat => {
        const frame = document.createElement("canvas"); frame.width = boat.width * 2; frame.height = boat.height * 2;
        const sprite = frame.getContext("2d")!; sprite.scale(2, 2); sprite.clip(new Path2D(boat.shape));
        sprite.drawImage(image, boat.x, boat.y, boat.width, boat.height, 0, 0, boat.width, boat.height);
        return frame;
      });
      sprites.current[name] = frames;
    }
    ctx.clip(riverContour());
    let positions = "";
    FLEET.forEach((vessel, index) => {
      const boat = BOATS[vessel.source];
      const progress = (time / vessel.duration + vessel.start) % 1;
      const x = vessel.from[0] + (vessel.to[0] - vessel.from[0]) * progress;
      const y = vessel.from[1] + (vessel.to[1] - vessel.from[1]) * progress;
      const scale = (.68 + progress * .5) * vessel.size;
      const fade = Math.min(1, progress * 15, (1 - progress) * 15);
      const length = boat.width * scale, height = boat.height * scale;
      ctx.globalAlpha = fade * .24; ctx.strokeStyle = phase === "night" ? "#99ced5" : "#d4e6e5"; ctx.lineWidth = .8;
      // Narrow turbulent wakes follow each ship's stern, not the scene camera.
      for (let streak = 0; streak < 3; streak++) {
        ctx.beginPath(); ctx.moveTo(x + 2, y + height * .65);
        ctx.quadraticCurveTo(x - 8 - streak * 5, y + height * .5 + Math.sin(time + streak) * 1.2, x - 20 - streak * 7, y + height * (.35 + streak * .12)); ctx.stroke();
      }
      ctx.globalAlpha = fade;
      ctx.drawImage(frames![vessel.source], x, y + Math.sin(time * 1.8 + index) * .3, length, height);
      if (phase === "night" || phase === "dusk") {
        ctx.fillStyle = "#a0f1e3"; ctx.fillRect(x + length * .82, y + height * .74, 1, .8);
      }
      if (report) positions += `${index ? ";" : ""}${boat.id}-${index}:${x.toFixed(2)},${y.toFixed(2)}`;
    });
    // Diagnostics are written at most four times per second, not every frame.
    if (report) { canvas.dataset.shipPositions = positions; canvas.dataset.shipCount = String(FLEET.length); }
  }, phase);
  usePlates(value => { plates.current = value; redraw.current?.(); });
  return <canvas ref={canvasRef} className={styles.outdoorObject} style={layerStyle(WATER_VIEW)} data-scene-object="boats" aria-hidden="true" />;
}

const FACADES = [
  // x, y, width, height, columns, floors. Lights follow the photographed towers.
  [433, 247, 19, 75, 3, 12], [538, 259, 17, 72, 3, 12], [622, 258, 16, 82, 3, 14],
  [699, 246, 18, 84, 3, 14], [750, 240, 18, 110, 3, 18], [786, 252, 17, 93, 3, 15],
  [828, 145, 23, 184, 4, 29], [888, 157, 21, 62, 3, 10], [891, 315, 24, 35, 4, 6],
  [934, 254, 17, 99, 3, 17], [969, 237, 17, 104, 3, 17], [1009, 234, 22, 113, 4, 19],
  [1035, 286, 23, 96, 4, 17], [1058, 225, 20, 125, 3, 21], [1120, 155, 25, 185, 4, 31],
  [1169, 264, 21, 109, 4, 18], [1219, 98, 25, 235, 4, 38], [1287, 216, 21, 130, 3, 22],
];
const EMISSIVE_REGIONS = [[880, 226, 34, 101], [1108, 123, 52, 230], [1209, 77, 50, 282], [1046, 194, 42, 163]];
const LIGHT_COLORS = ["#ffdfb2", "#b5eaf1", "#ffdeb0", "#d8e6ed"];
const LIGHT_STRENGTH: Record<LayerProps["phase"], number> = { day: .28, morning: .36, afternoon: .9, dawn: .95, dusk: 1.2, night: 1.4 };
const MASK_OFFSETS = [-2, 0, 2];
const BEACONS = [[0, 837, 107], [1, 899, 94], [2, 1231, 44]];
const TRACE_REGIONS = [[880, 120, 36, 230], [1209, 77, 50, 282], [1209, 77, 50, 282], [1108, 123, 52, 230]];
const RUNNING_TRACES = [
  { d: "M902 129 L891 167 Q887 177 898 194 L908 211 L897 249 Q893 262 903 289 L915 327", color: "#7eeeff", speed: 48 },
  { d: "M1217 94 L1217 292 Q1216 322 1233 338 L1251 339", color: "#ff9ad3", speed: 57 },
  { d: "M1248 97 L1248 292 Q1248 319 1238 327 L1233 338", color: "#9cefff", speed: 64 },
  { d: "M1117 137 L1117 306 Q1117 331 1137 344", color: "#ffc68b", speed: 39 },
];

function officeOccupancy(time: number, group: number) {
  const period = 9 + sceneSeed(group + 42) * 18;
  const cycle = time / period + sceneSeed(group + 4) * 24;
  const current = Math.floor(cycle), fraction = (cycle - current) * period;
  const from = sceneSeed(group * 37 + (current - 1) * 119) > .4 ? 1 : .035;
  const to = sceneSeed(group * 37 + current * 119) > .4 ? 1 : .035;
  const blend = Math.min(1, fraction / 1.3);
  return from + (to - from) * blend * blend * (3 - 2 * blend);
}

export function StudioBuildingLights({ phase }: LayerProps) {
  const plates = useRef<PlateSet | null>(null);
  const emitters = useRef<Partial<Record<PlateName, HTMLCanvasElement[]>>>({});
  const glows = useRef<HTMLCanvasElement[] | null>(null);
  const facadePixels = useRef<ImageData | null>(null);
  const traceMask = useRef<HTMLCanvasElement | null>(null);
  const traceFrame = useRef<HTMLCanvasElement | null>(null);
  const runningTraces = useRef<{ path: Path2D; length: number; color: string; speed: number }[] | null>(null);
  const { canvasRef, redraw } = useStudioLayer(LIGHTS_VIEW, (ctx, time, canvas, report) => {
    // The afternoon plate already depicts sunset; office lights must be visible
    // there too, rather than inheriting the previous 6% daytime-only treatment.
    const strength = LIGHT_STRENGTH[phase];
    if (!glows.current) glows.current = LIGHT_COLORS.map(color => {
      const sprite = document.createElement("canvas"); sprite.width = sprite.height = 40;
      const glow = sprite.getContext("2d")!, gradient = glow.createRadialGradient(20, 20, 0, 20, 20, 20);
      gradient.addColorStop(0, `${color}b0`); gradient.addColorStop(.2, `${color}55`); gradient.addColorStop(1, `${color}00`);
      glow.fillStyle = gradient; glow.fillRect(0, 0, 40, 40); return sprite;
    });
    let luminance = 0, activeWindows = 0;
    ctx.globalCompositeOperation = "screen";
    FACADES.forEach(([left, top, width, height, columns, floors], building) => {
      const pitchX = width / columns, pitchY = height / floors;
      for (let floor = 0; floor < floors; floor++) for (let column = 0; column < columns; column++) {
        const index = building * 997 + floor * 17 + column;
        const permanent = sceneSeed(index + 83);
        // Most offices stay lit or dark; neighboring offices share a slow switch.
        const group = building * 111 + Math.floor(floor / 3) * 7 + Math.floor(column / 2);
        const occupancy = permanent < .29 ? .85 : permanent > .87 ? .025 : officeOccupancy(time, group);
        const x = left + (column + .5) * pitchX, y = top + (floor + .5) * pitchY;
        // Reject lights in sky gaps and outside sloping roofs. The registered
        // daylight plate supplies the same stable silhouette in every phase.
        const mask = facadePixels.current;
        if (!mask) continue;
        let sky = false;
        for (const offset of MASK_OFFSETS) {
          const pixel = (Math.round(y + offset) * mask.width + Math.round(x + offset)) * 4;
          const r = mask.data[pixel], g = mask.data[pixel + 1], b = mask.data[pixel + 2];
          if (r * .21 + g * .72 + b * .07 > 184 || b > 225) { sky = true; break; }
        }
        if (sky) continue;
        const intensity = occupancy * strength * (.64 + sceneSeed(index + 12) * .36);
        luminance += intensity; if (intensity > .28) activeWindows++;
        const color = building % LIGHT_COLORS.length;
        const windowWidth = Math.min(2.2, pitchX * .42), windowHeight = Math.min(2.6, pitchY * .48);
        ctx.globalAlpha = Math.min(.42, intensity * .22);
        ctx.drawImage(glows.current![color], x - 3.4, y - 3.4, 6.8, 6.8);
        ctx.globalAlpha = Math.min(.98, intensity * .9);
        ctx.fillStyle = LIGHT_COLORS[color]; ctx.fillRect(x - windowWidth / 2, y - windowHeight / 2, windowWidth, windowHeight);
      }
    });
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
      const pulse = .28 + .52 * (.5 + .5 * Math.sin(time * (.48 + index * .09) + index * 2));
      ctx.globalAlpha = Math.min(.95, strength * pulse); ctx.drawImage(emitter, x, y);
      // A soft light sweep travels through the sign's own alpha silhouette.
      const offset = ((time * (18 + index * 3) + index * 47) % (emitter.height + 48)) - 24;
      const from = Math.max(0, offset), span = Math.min(18, emitter.height - from);
      if (span > 0 && offset > 0) {
        ctx.globalAlpha = Math.min(.7, strength * .42);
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
        light.lineDashOffset = -((time * trace.speed + index * 49) % (trace.length + 49));
        light.strokeStyle = trace.color; light.lineWidth = 3;
        light.globalAlpha = Math.min(.28, strength * .18); light.stroke(trace.path);
        light.lineWidth = 1.05; light.globalAlpha = Math.min(.94, .3 + strength * .5); light.stroke(trace.path);
        light.restore();
      });
      light.restore(); light.globalCompositeOperation = "destination-in";
      light.drawImage(traceMask.current, 0, 0); light.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1; ctx.drawImage(frame, LIGHTS_VIEW.x, LIGHTS_VIEW.y);
      if (report) canvas.dataset.tracesClipped = "true";
    }
    for (const [index, x, y] of BEACONS) {
      const blink = Math.max(0, Math.sin(time * 1.3 + index * 2)) ** 7;
      ctx.globalAlpha = Math.min(1, blink * strength);
      ctx.drawImage(glows.current![0], x - 5, y - 5, 10, 10);
      ctx.fillStyle = "#ffa188"; ctx.beginPath(); ctx.arc(x, y, 1.5, 0, Math.PI * 2); ctx.fill();
    }
    if (report) {
      canvas.dataset.lightEnergy = luminance.toFixed(3);
      canvas.dataset.activeWindows = String(activeWindows);
      canvas.dataset.lightStrength = strength.toFixed(2);
      canvas.dataset.nightLights = strength >= .9 ? "active" : "dim";
      canvas.dataset.runningLightOffset = (time * 48).toFixed(2);
    }
  }, phase);
  usePlates(value => {
    plates.current = value;
    const sample = document.createElement("canvas"); sample.width = 1672; sample.height = 408;
    const source = sample.getContext("2d", { willReadFrequently: true })!;
    source.drawImage(value.day, 0, 0, 1672, 941);
    facadePixels.current = source.getImageData(0, 0, 1672, 408);
    const mask = document.createElement("canvas"); mask.width = LIGHTS_VIEW.width; mask.height = LIGHTS_VIEW.height;
    const output = mask.getContext("2d")!, alpha = output.createImageData(mask.width, mask.height);
    const pixels = facadePixels.current.data;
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
