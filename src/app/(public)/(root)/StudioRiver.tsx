"use client";

import { useContext, useEffect, useRef, useState } from "react";
import { layerStyle, loadStudioPlates, phasePlate, riverContour, StudioClockContext, useStudioLayer, type LayerProps, type PlateName, type PlateSet } from "./studio-scene-layers";
import { panoramaEnv } from "./panorama-store";
import { createFleet, FLEET_VIEW, fleetAt, paintWaterEffects, shipBeam, shipLength, shipSprite, SPRITE_SCALE, UPRIVER, WATER_VIEW } from "./studio-fleet";
import { cleanRiverPlate, StudioWaterFallback } from "./StudioWaterfront";
import styles from "./WindowStudio.module.css";

const VERTEX = "attribute vec2 p; varying vec2 v; void main() { v = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }";
// The river is a ground plane under a horizon 25 px above this layer, so one
// noise field in plane coordinates gives ripples that grow toward the window.
const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uFrom, uTo, uFx, uMask;
uniform float uMix, uTime, uChop, uRain;
uniform vec3 uSky;
varying vec2 v;
const vec2 SIZE = vec2(700., 215.);
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
float swell(vec2 p) { return noise(p) * .58 + noise(p * 2.07 + 11.3) * .3 + noise(p * 4.31 + 4.7) * .12; }
void main() {
  float below = v.y * SIZE.y + 25.;
  vec2 plane = vec2((v.x * SIZE.x - 350.) * 240. / below, 179000. / below);
  float near = smoothstep(25., 240., below);
  vec2 flow = uTime * vec2(5.5, 3.2);
  float a = swell(plane * .062 + flow * .1) - .5;
  float b = swell(plane * vec2(.11, .085) - flow * .13 + 40.) - .5;
  vec2 texel = 1. / SIZE;
  vec3 fx = texture2D(uFx, v).rgb;
  // Wake crests refract what lies behind them; their slope comes from the effect map.
  vec2 crest = vec2(texture2D(uFx, v + vec2(texel.x * 1.5, 0.)).r, texture2D(uFx, v + vec2(0., texel.y * 1.5)).r) - fx.r;
  float reach = mix(.3, 2.6, near) * uChop;
  vec2 uv = clamp(v + (vec2(a * reach * 1.1, b * reach * 2.6) + crest * 9.) * texel, 0., 1.);
  // Never refract the bank, a pier or the laptop lid into the water beside it.
  uv = mix(v, uv, texture2D(uMask, uv).r);
  vec3 color = mix(texture2D(uFrom, uv).rgb, texture2D(uTo, uv).rgb, uMix);
  float facet = b * 2. + a;
  color *= 1. - .16 * clamp(-facet, 0., 1.) * (.4 + near * .6);
  color += uSky * pow(clamp(facet * 1.5, 0., 1.), 3.) * .14 * (.35 + near * .65);
  if (uRain > 0.) {
    vec2 cell = plane * .03, id = floor(cell);
    float seed = hash(id), age = fract(uTime * (.7 + seed * .6) + seed * 7.);
    vec2 centre = fract(cell) - .5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - .5) * .5;
    color += uSky * smoothstep(.05, 0., abs(length(centre) - age * .4)) * (1. - age) * uRain * .28;
  }
  // A crest is uneven along its length: it breaks where the swell crosses it.
  color += uSky * fx.r * (.1 + .22 * noise(plane * .21 + flow * .17));
  color = mix(color, uSky * 1.25 + .08, clamp(fx.g * .8, 0., .8));
  color += vec3(1., .72, .42) * texture2D(uFx, uv).b * .34;
  float alpha = texture2D(uMask, v).r;
  gl_FragColor = vec4(color * alpha, alpha);
}`;
const SKY: Record<PlateName, [number, number, number]> = { day: [.78, .86, .95], sunset: [1, .72, .55], night: [.25, .33, .5] };

function createRiver(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;
  const compile = (type: number, source: string) => { const shader = gl.createShader(type)!; gl.shaderSource(shader, source); gl.compileShader(shader); return shader; };
  const program = gl.createProgram()!, vertex = compile(gl.VERTEX_SHADER, VERTEX), fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "p"); gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const textures = ["uFrom", "uTo", "uFx", "uMask"].map((name, unit) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
    gl.uniform1i(uniform(name), unit); return texture;
  });
  const locations = { mix: uniform("uMix"), time: uniform("uTime"), chop: uniform("uChop"), rain: uniform("uRain"), sky: uniform("uSky") };
  return {
    gl, locations,
    upload(unit: number, source: TexImageSource) { gl.activeTexture(gl.TEXTURE0 + unit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source); },
    dispose() {
      for (const texture of textures) gl.deleteTexture(texture);
      // The context itself is left to the canvas: a remount reuses the same element and context.
      gl.deleteBuffer(quad); gl.deleteProgram(program); gl.deleteShader(vertex); gl.deleteShader(fragment);
    },
  };
}

/** The river as one small shader layer; without WebGL the 2D refraction remains. */
export function StudioWater({ phase, scene }: LayerProps) {
  const clock = useContext(StudioClockContext);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const plateName = phasePlate(phase);
  const wanted = useRef(plateName);
  useEffect(() => { wanted.current = plateName; clock?.invalidate(); }, [plateName, scene, clock]);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || failed) return;
    const river = createRiver(canvas);
    if (!river) { setFailed(true); return; }
    const { gl, locations } = river;
    const crop = (draw: (ctx: CanvasRenderingContext2D) => void) => {
      const layer = document.createElement("canvas"); layer.width = WATER_VIEW.width; layer.height = WATER_VIEW.height;
      const ctx = layer.getContext("2d")!; ctx.translate(-WATER_VIEW.x, -WATER_VIEW.y); draw(ctx); return layer;
    };
    river.upload(3, crop(ctx => { ctx.fillStyle = "#fff"; ctx.fill(riverContour()); }));
    const effects = document.createElement("canvas"); effects.width = WATER_VIEW.width; effects.height = WATER_VIEW.height;
    const effectContext = effects.getContext("2d")!, fleet = createFleet();
    let plates: PlateSet | null = null, shown: PlateName | null = null, blendFrom = 0, alive = true;
    const crops: Partial<Record<PlateName, HTMLCanvasElement>> = {};
    const source = (name: PlateName) => crops[name] ??= crop(ctx => ctx.drawImage(cleanRiverPlate(plates![name]), 0, 0));
    const paint = (elapsed: number) => {
      if (!plates) return;
      const name = wanted.current, now = performance.now();
      if (name !== shown) {
        // The outgoing plate keeps drawing while the incoming one fades in, like the room behind it.
        river.upload(0, source(shown ?? name)); river.upload(1, source(name));
        blendFrom = shown && clock?.isRunning ? now : -Infinity; shown = name;
      }
      fleetAt(elapsed, fleet); paintWaterEffects(effectContext, fleet, elapsed, panoramaEnv.darkness);
      river.upload(2, effects);
      gl.uniform1f(locations.mix, Math.min(1, (now - blendFrom) / 1400));
      gl.uniform1f(locations.time, elapsed % 3600);
      gl.uniform1f(locations.chop, .75 + Math.min(30, panoramaEnv.wind) / 40 + panoramaEnv.wet * .45);
      gl.uniform1f(locations.rain, panoramaEnv.scene === "snow" ? 0 : panoramaEnv.wet);
      gl.uniform3fv(locations.sky, SKY[name]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      canvas.dataset.waterPhase = name; canvas.dataset.objectTime = elapsed.toFixed(2);
    };
    const resize = () => {
      const ratio = Math.min(devicePixelRatio || 1, clock?.tier === "low" ? 1 : 1.5);
      canvas.width = Math.max(1, Math.min(1400, Math.round(canvas.clientWidth * ratio)));
      canvas.height = Math.max(1, Math.round(canvas.width * WATER_VIEW.height / WATER_VIEW.width));
      gl.viewport(0, 0, canvas.width, canvas.height); paint(clock?.elapsed ?? 0);
    };
    const observer = new ResizeObserver(resize); observer.observe(canvas); resize();
    const removeTier = clock?.onTier(resize), removeStage = clock?.add(0, frame => paint(frame.elapsed));
    const lost = (event: Event) => { event.preventDefault(); if (alive) setFailed(true); };
    canvas.addEventListener("webglcontextlost", lost);
    void loadStudioPlates().then(value => { if (alive) { plates = value; paint(clock?.elapsed ?? 0); } }).catch(() => { /* The photographed river stays visible. */ });
    return () => { alive = false; observer.disconnect(); removeTier?.(); removeStage?.(); canvas.removeEventListener("webglcontextlost", lost); river.dispose(); };
  }, [clock, failed]);
  if (failed) return <StudioWaterFallback phase={phase} scene={scene} />;
  return <canvas ref={canvasRef} className={styles.outdoorObject} style={layerStyle(WATER_VIEW)} data-scene-object="water" data-water-renderer="webgl" aria-hidden="true" />;
}

let contact: HTMLCanvasElement | null = null, navigable: Path2D | null = null;
/** One soft dark disc, stretched under every hull; blurred once, never per frame. */
function contactShadow() {
  if (contact) return contact;
  contact = document.createElement("canvas"); contact.width = contact.height = 64;
  const ctx = contact.getContext("2d")!, gradient = ctx.createRadialGradient(32, 32, 6, 32, 32, 32);
  gradient.addColorStop(0, "#04080f"); gradient.addColorStop(.55, "#04080fb0"); gradient.addColorStop(1, "#04080f00");
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
  return contact;
}

export function StudioFleet({ phase }: Pick<LayerProps, "phase">) {
  const [fleet] = useState(createFleet);
  const [order] = useState(() => fleet.map((_, index) => index));
  const { canvasRef } = useStudioLayer(FLEET_VIEW, (ctx, time, canvas, report) => {
    const plate = phasePlate(phase), ships = fleet;
    fleetAt(time, ships);
    // Open water: the animated river plus the reach beyond the bridge, where ships shrink into the distance.
    ctx.clip(navigable ??= (() => { const water = new Path2D(riverContour()); water.rect(...UPRIVER); return water; })());
    // Far hulls first, so a nearer ship passes in front.
    order.sort((a, b) => ships[a].y - ships[b].y);
    let positions = "", visible = 0;
    for (const index of order) {
      const ship = ships[index];
      if (ship.fade <= 0) continue;
      visible++;
      const length = shipLength(ship.kind) * ship.scale, beam = shipBeam(ship.kind) * ship.scale, c = Math.cos(ship.heading), s = Math.sin(ship.heading) * .32;
      ctx.save(); ctx.translate(ship.x, ship.y + beam * .1); ctx.rotate(Math.atan2(s, c)); ctx.globalAlpha = ship.fade * (phase === "day" || phase === "morning" ? .42 : .6);
      ctx.drawImage(contactShadow(), -length * Math.hypot(c, s) * .56, -beam * .34, length * Math.hypot(c, s) * 1.12, beam * .68); ctx.restore();
      const sprite = shipSprite(ship.kind, plate, ship.heading), size = ship.scale / SPRITE_SCALE;
      // Distance takes contrast out of the far hulls, as the haze does in the photograph.
      ctx.globalAlpha = ship.fade * (.8 + .2 * Math.min(1, ship.scale / .55));
      ctx.drawImage(sprite.canvas, ship.x - sprite.originX * size, ship.y - sprite.originY * size, sprite.canvas.width * size, sprite.canvas.height * size);
      if (report) positions += `${positions ? ";" : ""}${ship.kind}-${index}:${ship.x.toFixed(1)},${ship.y.toFixed(1)}`;
    }
    if (report) { canvas.dataset.shipPositions = positions; canvas.dataset.shipCount = String(visible); }
  }, phase);
  return <canvas ref={canvasRef} className={styles.outdoorObject} style={layerStyle(FLEET_VIEW)} data-scene-object="boats" aria-hidden="true" />;
}
