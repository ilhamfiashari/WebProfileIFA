"use client";

import { useContext, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  layerStyle,
  loadStudioPlates,
  phasePlate,
  riverContour,
  riverMask,
  StudioClockContext,
  useStudioLayer,
  type LayerProps,
  type PlateName,
  type PlateSet,
} from "./studio-scene-layers";
import { panoramaEnv } from "./panorama-store";
import {
  createFleet,
  FLEET_VIEW,
  fleetAt,
  paintWaterEffects,
  shipBeam,
  shipLength,
  shipSprite,
  SPRITE_SCALE,
  UPRIVER,
  WATER_VIEW,
} from "./studio-fleet";
import { cleanRiverPlate, StudioWaterFallback } from "./StudioWaterfront";
import styles from "./WindowStudio.module.css";

const VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// Three.js multi-directional Gerstner ocean/waterfront wave shader:
// Perspective-projects screen UVs onto a 3D water plane below the horizon,
// synthesizes 6 directional trochoidal swells + capillary ripples for genuine 3D
// surface normals, Fresnel reflections, subsurface crest glow, diamond specular
// glints, wind-whipped foam wisps, raindrop rings, and ship Kelvin wake refraction.
const FRAGMENT_SHADER = /* glsl */ `
precision highp float;
uniform sampler2D uFrom;
uniform sampler2D uTo;
uniform sampler2D uFx;
uniform sampler2D uMask;
uniform float uMix;
uniform float uTime;
uniform float uChop;
uniform float uRain;
uniform float uSunGlint;
uniform vec3 uSky;
uniform vec3 uSunColor;
uniform vec3 uCrestTint;
varying vec2 vUv;

const vec2 SIZE = vec2(700.0, 215.0);

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  return noise(p) * 0.56 + noise(p * 2.07 + 11.3) * 0.30 + noise(p * 4.29 + 4.7) * 0.14;
}

// Returns vec3(slopeX, slopeY, crestHeight) from 6 directional Gerstner wave trains.
vec3 gerstnerWaves(vec2 plane, float t, float chop) {
  vec2 slope = vec2(0.0);
  float crest = 0.0;
  float warp = fbm(plane * 0.015 + vec2(t * 0.04, -t * 0.02)) * 3.8;

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float angle = 0.42 + fi * 0.94 + sin(fi * 1.9) * 0.35;
    vec2 dir = vec2(cos(angle), sin(angle));
    float freq = 0.042 * pow(1.56, fi);
    float speed = sqrt(9.81 * freq) * 1.45;
    float phase = dot(dir, plane) * freq - t * speed + warp * (0.45 + fi * 0.18) + fi * 2.1;
    float s = sin(phase);
    float c = cos(phase);
    float steep = 1.0 + 0.42 * max(0.0, s) * clamp(chop, 0.6, 1.8);
    float amp = (0.34 / pow(1.36, fi)) * chop;
    slope += dir * c * steep * amp;
    crest += max(0.0, s) * (0.28 / pow(1.32, fi));
  }

  // Fine capillary micro-ripples for crisp sunlit facets.
  vec2 capA = plane * 0.34 + vec2(t * 0.85, t * 0.48);
  vec2 capB = plane * 0.58 + vec2(-t * 0.65, t * 0.72);
  slope += vec2(noise(capA) - 0.5, noise(capB) - 0.5) * 0.28 * chop;
  return vec3(slope, crest);
}

void main() {
  // Flip V because Three.js Plane UV y=0 is bottom while our canvas masks use y=0 at top.
  vec2 uvTop = vec2(vUv.x, 1.0 - vUv.y);
  float mask = texture2D(uMask, uvTop).a;
  if (mask <= 0.002) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float below = uvTop.y * SIZE.y + 25.0;
  vec2 plane = vec2((uvTop.x * SIZE.x - 350.0) * 240.0 / below, 179000.0 / below);
  float near = smoothstep(25.0, 240.0, below);
  vec2 texel = 1.0 / SIZE;

  vec3 wave = gerstnerWaves(plane, uTime, uChop);
  vec2 slope = wave.xy;
  float crestH = wave.z;

  vec3 fx = texture2D(uFx, uvTop).rgb;
  // Ship Kelvin wake crests refract neighboring water pixels.
  vec2 wakeGrad = vec2(
    texture2D(uFx, uvTop + vec2(texel.x * 1.5, 0.0)).r,
    texture2D(uFx, uvTop + vec2(0.0, texel.y * 1.5)).r
  ) - fx.r;

  float reach = mix(0.45, 3.3, near) * uChop;
  vec2 refrUv = clamp(uvTop + (vec2(slope.x * reach * 0.85, slope.y * reach * 2.15) + wakeGrad * 10.5) * texel, 0.0, 1.0);
  // Prevent shoreline buildings or piers from bleeding into water refraction.
  refrUv = mix(uvTop, refrUv, texture2D(uMask, refrUv).a * mask);

  vec3 baseColor = mix(texture2D(uFrom, refrUv).rgb, texture2D(uTo, refrUv).rgb, uMix);

  // Build 3D surface normal for Fresnel reflection and specular sun/moon sparkle.
  vec3 normal = normalize(vec3(-slope.x * (0.45 + 0.55 * near), 1.0, -slope.y * (0.55 + 0.45 * near)));
  vec3 viewDir = normalize(vec3((uvTop.x - 0.5) * 0.6, 0.34 + 0.48 * near, 1.0));
  float ndotv = max(dot(normal, viewDir), 0.0);
  float fresnel = clamp(0.04 + 0.96 * pow(1.0 - ndotv, 4.2), 0.0, 0.85);

  // Wave trough darkening + sky reflection on sloped facets.
  float trough = clamp(-slope.y * 0.65 - slope.x * 0.25, 0.0, 1.0);
  vec3 color = baseColor * (1.0 - 0.20 * trough * (0.35 + 0.65 * near));
  color = mix(color, mix(baseColor, uSky, 0.52), fresnel * (0.28 + 0.32 * near));

  // Subsurface crest glow (turquoise in daylight, amber at sunset).
  float crestGlow = smoothstep(0.32, 0.95, crestH) * (0.35 + 0.65 * near);
  color += uCrestTint * crestGlow * 0.14;

  // Dual-lobe sun/moon specular glint dancing across wave facets.
  vec3 lightDir = normalize(vec3(0.28, 0.46, -0.84));
  vec3 halfVec = normalize(viewDir + lightDir);
  float nh = max(dot(normal, halfVec), 0.0);
  float glint = pow(nh, 180.0) * 0.72 + pow(nh, 28.0) * 0.10;
  color += uSunColor * glint * uSunGlint * (0.30 + 0.70 * near);

  // Subtle whitecap wisps on steep crests in choppy/windy weather.
  float foamNoise = noise(plane * 0.24 + uTime * vec2(0.75, 0.45));
  float whitecap = smoothstep(0.68, 0.96, crestH * (0.65 + 0.35 * foamNoise) * uChop)
    * smoothstep(0.92, 1.55, uChop) * (0.3 + 0.7 * near);
  color = mix(color, uSky * 1.15 + 0.14, clamp(whitecap * 0.55, 0.0, 0.55));

  // Concentric raindrop impact rings.
  if (uRain > 0.01) {
    vec2 cell = plane * 0.032;
    vec2 id = floor(cell);
    float seed = hash(id);
    float age = fract(uTime * (0.78 + seed * 0.62) + seed * 7.0);
    vec2 centre = fract(cell) - 0.5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.5;
    float ring = smoothstep(0.055, 0.0, abs(length(centre) - age * 0.42)) * (1.0 - age);
    color += uSky * ring * uRain * 0.34;
  }

  // Ship wakes, churned foam, and warm reflected navigation lights.
  color += uSky * fx.r * (0.14 + 0.26 * noise(plane * 0.22 + uTime * vec2(0.9, 0.5)));
  color = mix(color, uSky * 1.26 + 0.09, clamp(fx.g * 0.82, 0.0, 0.82));
  color += vec3(1.0, 0.74, 0.44) * texture2D(uFx, refrUv).b * 0.36;

  gl_FragColor = vec4(color, mask);
}`;

const PALETTE: Record<
  PlateName,
  {
    sky: [number, number, number];
    sun: [number, number, number];
    crest: [number, number, number];
    glint: number;
  }
> = {
  day: { sky: [0.76, 0.87, 0.98], sun: [1.0, 0.97, 0.9], crest: [0.16, 0.62, 0.66], glint: 0.72 },
  sunset: { sky: [1.0, 0.7, 0.52], sun: [1.0, 0.76, 0.46], crest: [0.78, 0.45, 0.32], glint: 0.88 },
  night: { sky: [0.24, 0.34, 0.54], sun: [0.68, 0.82, 1.0], crest: [0.14, 0.36, 0.56], glint: 0.48 },
};

function makeTexture(source: HTMLCanvasElement) {
  const tex = new THREE.CanvasTexture(source);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

/** Realistic Three.js Gerstner wave waterfront shader; gracefully falls back to 2D without WebGL. */
export function StudioWater({ phase, scene }: LayerProps) {
  const clock = useContext(StudioClockContext);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const plateName = phasePlate(phase);
  const wanted = useRef(plateName);

  useEffect(() => {
    wanted.current = plateName;
    clock?.invalidate();
  }, [plateName, scene, clock]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || failed) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
        powerPreference: "low-power",
      });
    } catch {
      setFailed(true);
      return;
    }

    const crop = (draw: (ctx: CanvasRenderingContext2D) => void) => {
      const layer = document.createElement("canvas");
      layer.width = WATER_VIEW.width;
      layer.height = WATER_VIEW.height;
      const ctx = layer.getContext("2d")!;
      ctx.translate(-WATER_VIEW.x, -WATER_VIEW.y);
      draw(ctx);
      return layer;
    };

    const blankCanvas = document.createElement("canvas");
    blankCanvas.width = 2;
    blankCanvas.height = 2;

    const maskCanvas = riverMask(WATER_VIEW);
    const effectsCanvas = document.createElement("canvas");
    effectsCanvas.width = WATER_VIEW.width;
    effectsCanvas.height = WATER_VIEW.height;
    const effectContext = effectsCanvas.getContext("2d")!;

    const fromTex = makeTexture(blankCanvas);
    const toTex = makeTexture(blankCanvas);
    const fxTex = makeTexture(effectsCanvas);
    const maskTex = makeTexture(maskCanvas);

    const uniforms = {
      uFrom: { value: fromTex },
      uTo: { value: toTex },
      uFx: { value: fxTex },
      uMask: { value: maskTex },
      uMix: { value: 1.0 },
      uTime: { value: 0.0 },
      uChop: { value: 1.0 },
      uRain: { value: 0.0 },
      uSunGlint: { value: 0.72 },
      uSky: { value: new THREE.Color(...PALETTE[wanted.current].sky) },
      uSunColor: { value: new THREE.Color(...PALETTE[wanted.current].sun) },
      uCrestTint: { value: new THREE.Color(...PALETTE[wanted.current].crest) },
    };

    const threeScene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(geometry, material);
    threeScene.add(quad);

    const fleet = createFleet();
    let plates: PlateSet | null = null;
    let shown: PlateName | null = null;
    let blendFrom = 0;
    let alive = true;
    const crops: Partial<Record<PlateName, HTMLCanvasElement>> = {};
    const source = (name: PlateName) =>
      (crops[name] ??= crop((ctx) => ctx.drawImage(cleanRiverPlate(plates![name]), 0, 0)));

    let lastFxAt = Number.NEGATIVE_INFINITY;
    const paint = (elapsed: number) => {
      if (!plates) return;
      const name = wanted.current;
      const now = performance.now();
      let forceFx = false;
      if (name !== shown) {
        fromTex.image = source(shown ?? name);
        fromTex.needsUpdate = true;
        toTex.image = source(name);
        toTex.needsUpdate = true;
        blendFrom = shown && clock?.isRunning ? now : -Infinity;
        shown = name;
        forceFx = true;
      }
      // Ships glide slowly: updating wake/reflection canvas texture at ~20 Hz saves ~67% CPU->GPU upload bandwidth.
      if (forceFx || now - lastFxAt >= 50) {
        fleetAt(elapsed, fleet);
        paintWaterEffects(effectContext, fleet, elapsed, panoramaEnv.darkness);
        fxTex.needsUpdate = true;
        lastFxAt = now;
      }

      const pal = PALETTE[name];
      uniforms.uMix.value = Math.min(1, (now - blendFrom) / 1400);
      uniforms.uTime.value = elapsed % 3600;
      uniforms.uChop.value = 0.82 + Math.min(30, panoramaEnv.wind) / 36 + panoramaEnv.wet * 0.55;
      uniforms.uRain.value = panoramaEnv.scene === "snow" ? 0 : panoramaEnv.wet;
      uniforms.uSunGlint.value = pal.glint * (1 - panoramaEnv.wet * 0.45);
      uniforms.uSky.value.setRGB(...pal.sky);
      uniforms.uSunColor.value.setRGB(...pal.sun);
      uniforms.uCrestTint.value.setRGB(...pal.crest);

      renderer.render(threeScene, camera);
      canvas.dataset.waterPhase = name;
      canvas.dataset.objectTime = elapsed.toFixed(2);
    };

    const resize = () => {
      const ratio = Math.min(devicePixelRatio || 1, clock?.tier === "low" ? 1 : 1.5);
      const width = Math.max(1, Math.min(1400, Math.round(canvas.clientWidth * ratio)));
      const height = Math.max(1, Math.round((width * WATER_VIEW.height) / WATER_VIEW.width));
      renderer.setSize(width, height, false);
      paint(clock?.elapsed ?? 0);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const removeTier = clock?.onTier(resize);
    const removeStage = clock?.add(0, (frame) => paint(frame.elapsed));
    const lost = (event: Event) => {
      event.preventDefault();
      if (alive) setFailed(true);
    };
    canvas.addEventListener("webglcontextlost", lost);

    void loadStudioPlates()
      .then((value) => {
        if (alive) {
          plates = value;
          paint(clock?.elapsed ?? 0);
        }
      })
      .catch(() => {
        /* The photographed river stays visible. */
      });

    return () => {
      alive = false;
      observer.disconnect();
      removeTier?.();
      removeStage?.();
      canvas.removeEventListener("webglcontextlost", lost);
      geometry.dispose();
      material.dispose();
      fromTex.dispose();
      toTex.dispose();
      fxTex.dispose();
      maskTex.dispose();
      renderer.dispose();
    };
  }, [clock, failed]);

  if (failed) return <StudioWaterFallback phase={phase} scene={scene} />;
  return (
    <canvas
      ref={canvasRef}
      className={styles.outdoorObject}
      style={layerStyle(WATER_VIEW)}
      data-scene-object="water"
      data-water-renderer="three"
      aria-hidden="true"
    />
  );
}

let contact: HTMLCanvasElement | null = null;
let navigable: Path2D | null = null;
/** One soft dark disc, stretched under every hull; blurred once, never per frame. */
function contactShadow() {
  if (contact) return contact;
  contact = document.createElement("canvas");
  contact.width = contact.height = 64;
  const ctx = contact.getContext("2d")!;
  const gradient = ctx.createRadialGradient(32, 32, 6, 32, 32, 32);
  gradient.addColorStop(0, "#04080f");
  gradient.addColorStop(0.55, "#04080fb0");
  gradient.addColorStop(1, "#04080f00");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return contact;
}

export function StudioFleet({ phase }: Pick<LayerProps, "phase">) {
  const [fleet] = useState(createFleet);
  const [order] = useState(() => fleet.map((_, index) => index));
  const { canvasRef } = useStudioLayer(
    FLEET_VIEW,
    (ctx, time, canvas, report) => {
      const plate = phasePlate(phase);
      const ships = fleet;
      fleetAt(time, ships);
      // Open water: the animated river plus the reach beyond the bridge, where ships shrink into the distance.
      ctx.clip(
        (navigable ??= (() => {
          const water = new Path2D(riverContour());
          water.rect(...UPRIVER);
          return water;
        })()),
      );
      // Far hulls first, so a nearer ship passes in front.
      order.sort((a, b) => ships[a].y - ships[b].y);
      let positions = "";
      let visible = 0;
      for (const index of order) {
        const ship = ships[index];
        if (ship.fade <= 0) continue;
        visible++;
        const length = shipLength(ship.kind) * ship.scale;
        const beam = shipBeam(ship.kind) * ship.scale;
        const c = Math.cos(ship.heading);
        const s = Math.sin(ship.heading) * 0.32;
        ctx.save();
        ctx.translate(ship.x, ship.y + beam * 0.1);
        ctx.rotate(Math.atan2(s, c));
        ctx.globalAlpha = ship.fade * (phase === "day" || phase === "morning" ? 0.42 : 0.6);
        ctx.drawImage(
          contactShadow(),
          -length * Math.hypot(c, s) * 0.56,
          -beam * 0.34,
          length * Math.hypot(c, s) * 1.12,
          beam * 0.68,
        );
        ctx.restore();
        const sprite = shipSprite(ship.kind, plate, ship.heading);
        const size = ship.scale / SPRITE_SCALE;
        // Distance takes contrast out of the far hulls, as the haze does in the photograph.
        ctx.globalAlpha = ship.fade * (0.8 + 0.2 * Math.min(1, ship.scale / 0.55));
        ctx.drawImage(
          sprite.canvas,
          ship.x - sprite.originX * size,
          ship.y - sprite.originY * size,
          sprite.canvas.width * size,
          sprite.canvas.height * size,
        );
        if (report) {
          positions += `${positions ? ";" : ""}${ship.kind}-${index}:${ship.x.toFixed(1)},${ship.y.toFixed(1)}`;
        }
      }
      if (report) {
        canvas.dataset.shipPositions = positions;
        canvas.dataset.shipCount = String(visible);
      }
    },
    phase,
  );
  return (
    <canvas
      ref={canvasRef}
      className={styles.outdoorObject}
      style={layerStyle(FLEET_VIEW)}
      data-scene-object="boats"
      aria-hidden="true"
    />
  );
}
