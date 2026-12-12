import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { SolarPhase } from "@/lib/solar-phase";

export const CAT_MODEL_URL = "/models/studio-cat.glb";

export type CatClipName =
  | "Sleep-loop"
  | "Loaf-loop"
  | "Idle-loop"
  | "Sit-loop"
  | "Groom-loop"
  | "Stretch"
  | "Walk-loop"
  | "Trot-loop"
  | "Startle";

interface CatMouthRig {
  cavity: THREE.Mesh;
  tongue: THREE.Mesh;
  lowerJaw: THREE.Group;
  fangs: THREE.Group;
  closedSmile: THREE.Group;
}

export interface Cat3DRig {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  root: THREE.Group;
  modelAnchor: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  actions: Partial<Record<CatClipName, THREE.AnimationAction>>;
  currentClip: CatClipName | null;
  eyelids: THREE.Mesh[];
  mouth: CatMouthRig | null;
  modelScale: number;
  shadowAmbient: THREE.Mesh;
  shadowFrontContact: THREE.Mesh;
  shadowBackContact: THREE.Mesh;
  ready: boolean;
  lights: {
    key: THREE.DirectionalLight;
    fill: THREE.HemisphereLight;
    rim: THREE.PointLight;
    faceFill: THREE.DirectionalLight;
  };
  playClip: (name: CatClipName, fadeDuration?: number, loopOnce?: boolean) => void;
  load: (onLoaded: () => void) => () => void;
  dispose: () => void;
}

export interface CatAnimInput {
  clip: CatClipName;
  loopOnce?: boolean;
  elapsed: number;
  dt: number;
  /** Horizontal desk position in local world units (-0.55 .. +0.55). */
  posX: number;
  /**
   * Target yaw heading in radians:
   *  0           = facing +X (profile right)
   * -Math.PI / 2 = facing +Z (FULL FRONT facing the viewer!)
   * -Math.PI     = facing -X (profile left)
   */
  targetYaw: number;
  /** Mouth openness 0..1 synchronized with meow audio. */
  mouthOpen?: number;
  /** Relaxed happy squint (e.g. while purring). */
  happySquint?: boolean;
  /** Animation playback speed multiplier (matched to walk velocity to prevent foot sliding). */
  timeScale?: number;
  /** Crossfade transition duration in seconds. */
  fadeDuration?: number;
  /** Studio solar phase for matched lighting. */
  phase: SolarPhase;
}

const PHASE_LIGHTING: Record<
  SolarPhase,
  {
    keyColor: number;
    keyIntensity: number;
    keyPos: [number, number, number];
    skyColor: number;
    groundColor: number;
    hemiIntensity: number;
    rimColor: number;
    rimIntensity: number;
    faceIntensity: number;
    shadowOpacity: number;
  }
> = {
  day: {
    keyColor: 0xfff8ec,
    keyIntensity: 2.25,
    keyPos: [2.5, 4.0, 2.8],
    skyColor: 0xdbeafe,
    groundColor: 0x70503b,
    hemiIntensity: 1.25,
    rimColor: 0xffe6c7,
    rimIntensity: 0.7,
    faceIntensity: 0.88,
    shadowOpacity: 0.56,
  },
  morning: {
    keyColor: 0xffe8c6,
    keyIntensity: 2.15,
    keyPos: [3.2, 3.2, 2.4],
    skyColor: 0xe2eeff,
    groundColor: 0x6b4c37,
    hemiIntensity: 1.18,
    rimColor: 0xffd3a3,
    rimIntensity: 0.78,
    faceIntensity: 0.84,
    shadowOpacity: 0.58,
  },
  afternoon: {
    keyColor: 0xffd7a8,
    keyIntensity: 2.1,
    keyPos: [3.0, 3.0, 2.6],
    skyColor: 0xdce6f7,
    groundColor: 0x5f412f,
    hemiIntensity: 1.12,
    rimColor: 0xffc188,
    rimIntensity: 0.86,
    faceIntensity: 0.8,
    shadowOpacity: 0.6,
  },
  dawn: {
    keyColor: 0xffcaa2,
    keyIntensity: 1.72,
    keyPos: [3.4, 2.4, 2.2],
    skyColor: 0xb1c2e6,
    groundColor: 0x4c3326,
    hemiIntensity: 1.0,
    rimColor: 0xffb175,
    rimIntensity: 1.1,
    faceIntensity: 0.74,
    shadowOpacity: 0.52,
  },
  dusk: {
    keyColor: 0xffad78,
    keyIntensity: 1.62,
    keyPos: [2.5, 2.2, 2.5],
    skyColor: 0x7e8ec2,
    groundColor: 0x412b20,
    hemiIntensity: 0.92,
    rimColor: 0xffb772,
    rimIntensity: 1.5,
    faceIntensity: 0.72,
    shadowOpacity: 0.56,
  },
  night: {
    keyColor: 0x99bbf0,
    keyIntensity: 1.08,
    keyPos: [-1.6, 3.5, 2.4],
    skyColor: 0x4d628c,
    groundColor: 0x332219,
    hemiIntensity: 0.9,
    rimColor: 0xffad5c,
    rimIntensity: 2.35,
    faceIntensity: 0.7,
    shadowOpacity: 0.64,
  },
};

/** Exact skinned vertex minY in model rest units per clip so paws kiss y = 0 cleanly. */
const CLIP_MIN_Y: Record<CatClipName, number> = {
  "Idle-loop": 0.002,
  "Sit-loop": 0.013,
  "Groom-loop": 0.013,
  "Walk-loop": -0.028,
  "Trot-loop": 0.003,
  Stretch: 0.001,
  Startle: 0.001,
  "Loaf-loop": 0.054,
  "Sleep-loop": 0.054,
};

/** Fine directional micro-fur bump texture for tactile strand shading. */
function createFurMicroBumpTexture() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, size, size);

  let seed = 482713;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 16000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 5 + rand() * 12;
    const angle = Math.PI + (rand() - 0.5) * 0.32;
    const bright = rand() > 0.5;
    ctx.strokeStyle = bright ? "rgba(235, 235, 235, 0.44)" : "rgba(28, 28, 28, 0.44)";
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }

  const bump = new THREE.CanvasTexture(canvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3, 3);
  bump.anisotropy = 4;
  bump.needsUpdate = true;
  return bump;
}

const SHARED_FUR_NOISE_GLSL = /* glsl */ `
varying vec3 vRestPos;
varying vec3 vRestNorm;
varying vec4 vAnatMasks;

float catHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float catNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(catHash(i), catHash(i + vec3(1.0, 0.0, 0.0)), f.x),
      mix(catHash(i + vec3(0.0, 1.0, 0.0)), catHash(i + vec3(1.0, 1.0, 0.0)), f.x),
      f.y
    ),
    mix(
      mix(catHash(i + vec3(0.0, 0.0, 1.0)), catHash(i + vec3(1.0, 0.0, 1.0)), f.x),
      mix(catHash(i + vec3(0.0, 1.0, 1.0)), catHash(i + vec3(1.0, 1.0, 1.0)), f.x),
      f.y
    ),
    f.z
  );
}

float catFbm(vec3 p) {
  return catNoise(p) * 0.56 + catNoise(p * 2.13 + 7.1) * 0.30 + catNoise(p * 4.41 + 13.7) * 0.14;
}

vec3 computeCatCoatColor(vec3 rp, vec3 rn, vec4 anat, out float furGrain) {
  float wPaw = anat.x;
  float wTail = anat.y;
  float wHead = anat.z;
  float wLimb = anat.w;

  // Anisotropic combed hair fibers flowing naturally along the body
  furGrain = catNoise(rp * vec3(24.0, 20.0, 10.0)) * 0.62
    + catNoise(rp * vec3(52.0, 42.0, 22.0)) * 0.38;
  float organicWarp = (catFbm(rp * 1.85) - 0.5) * 0.40;

  // Rich, warm realistic ginger tabby palette (stays vivid without washing out)
  vec3 gingerMid   = vec3(0.55, 0.23, 0.052);
  vec3 gingerLight = vec3(0.76, 0.40, 0.135);
  vec3 stripeDark  = vec3(0.21, 0.068, 0.012);
  vec3 creamWhite  = vec3(0.90, 0.82, 0.71);
  vec3 earTipDark  = vec3(0.28, 0.095, 0.022);

  float topFactor = smoothstep(-0.35, 0.72, rn.y);
  vec3 coat = mix(gingerLight, gingerMid, topFactor);

  // 1. Centered dark dorsal spine stripe
  float spineBand = exp(-pow(rp.x / 0.18, 2.0))
    * smoothstep(0.16, 0.68, rn.y)
    * smoothstep(-1.45, -1.05, rp.z)
    * (1.0 - smoothstep(2.45, 2.95, rp.z))
    * (1.0 - wTail);
  coat = mix(coat, stripeDark, spineBand * 0.72);

  // 2. Symmetrical mackerel tabby stripes on flanks & upper limbs
  float sideCoord = rp.z * 5.6 + abs(rp.x) * 1.9 + rp.y * 0.85 + organicWarp * 3.1;
  float ribWave = pow(0.5 + 0.5 * sin(sideCoord), 3.1);
  float torsoMask = smoothstep(-1.4, -0.95, rp.z)
    * (1.0 - smoothstep(2.1, 2.55, rp.z))
    * smoothstep(-0.22, 0.28, rn.y)
    * (1.0 - wTail) * (1.0 - wHead);
  coat = mix(coat, stripeDark, ribWave * torsoMask * 0.62);

  float limbBand = pow(0.5 + 0.5 * sin(rp.y * 10.5 + organicWarp * 2.4), 3.0);
  coat = mix(coat, stripeDark, limbBand * wLimb * (1.0 - wPaw) * smoothstep(0.62, 1.12, rp.y) * 0.42);

  // 3. Crisp 360-degree ringed tabby tail + cream tip
  float tailArc = length(rp - vec3(0.0, 2.15, -1.28));
  float tailRings = pow(0.5 + 0.5 * sin(tailArc * 11.2 + organicWarp * 1.4), 2.6);
  vec3 tailCol = mix(gingerLight, stripeDark, tailRings * 0.82);
  float tailTip = smoothstep(3.92, 4.32, rp.y);
  tailCol = mix(tailCol, creamWhite, tailTip * 0.92);
  coat = mix(coat, tailCol, smoothstep(0.25, 0.75, wTail));

  // 4. Cute Tabby Head & Face Markings (Forehead M, cheek streaks, soft white muzzle)
  if (wHead > 0.05) {
    float ax = abs(rp.x);
    float mLines = pow(0.5 + 0.5 * cos(ax * 30.0 - (rp.y - 2.95) * 6.0), 3.6)
      * smoothstep(2.48, 2.82, rp.z) * (1.0 - smoothstep(2.94, 3.12, rp.z))
      * smoothstep(2.86, 3.04, rp.y) * smoothstep(0.32, 0.14, ax);
    float cheekLines = pow(0.5 + 0.5 * sin((rp.y - 2.72) * 32.0 + rp.z * 6.0), 4.0)
      * smoothstep(0.18, 0.35, ax) * smoothstep(2.55, 2.88, rp.z)
      * smoothstep(2.50, 2.68, rp.y) * (1.0 - smoothstep(2.78, 2.92, rp.y));
    float earTip = smoothstep(3.15, 3.38, rp.y) * smoothstep(2.62, 2.42, rp.z);
    // Bright adorable white muzzle & chin under the nose bridge
    float muzzleMask = smoothstep(2.88, 3.06, rp.z) * smoothstep(2.76, 2.60, rp.y)
      * smoothstep(0.28, 0.13, ax);
    float chinMask = smoothstep(2.58, 2.38, rp.y) * smoothstep(2.55, 2.95, rp.z)
      * smoothstep(-0.02, -0.42, rn.y);
    // Soft light fur ring framing the eyes for bright cute expression
    float eyeRing = exp(-pow((ax - 0.21) / 0.11, 2.0) - pow((rp.y - 2.81) / 0.11, 2.0))
      * smoothstep(2.70, 2.92, rp.z);

    vec3 headCoat = coat;
    headCoat = mix(headCoat, gingerLight * 1.15, eyeRing * 0.42);
    headCoat = mix(headCoat, stripeDark, clamp((mLines * 0.68 + cheekLines * 0.48), 0.0, 0.78));
    headCoat = mix(headCoat, earTipDark, earTip * 0.68);
    headCoat = mix(headCoat, creamWhite, clamp(max(muzzleMask, chinMask) * 0.96, 0.0, 0.97));
    coat = mix(coat, headCoat, smoothstep(0.15, 0.65, wHead));
  }

  // 5. Soft cream chest bib & underbelly
  float furEdge = (furGrain - 0.5) * 0.16;
  float bellyMask = smoothstep(-0.16 + furEdge, -0.56 + furEdge, rn.y)
    * (1.0 - wTail) * (1.0 - wHead) * (1.0 - wLimb * 0.65);
  float chestMask = smoothstep(1.36 + furEdge, 1.86 + furEdge, rp.z)
    * (1.0 - smoothstep(2.38, 2.75, rp.z))
    * smoothstep(0.40, 0.14, abs(rp.x))
    * smoothstep(0.05, 0.55, rn.z)
    * (1.0 - wHead);
  coat = mix(coat, creamWhite, clamp(max(bellyMask, chestMask) * 0.94, 0.0, 0.95));

  // 6. Clean white paw socks ONLY on the 4 paws & ankles
  float sockMask = smoothstep(0.28 + furEdge * 0.8, 0.72 + furEdge * 0.8, wPaw);
  coat = mix(coat, creamWhite * 1.04, sockMask * 0.96);

  return coat;
}
`;

const SHARED_SKIN_MASKS_VERT = /* glsl */ `
vRestPos = position;
vRestNorm = normalize(normal);
float wPaw = 0.0;
float wTail = 0.0;
float wHead = 0.0;
float wLimb = 0.0;
#ifdef USE_SKINNING
  vec4 si = vec4(skinIndex);
  vec4 sw = skinWeight;
  for (int k = 0; k < 4; k++) {
    float idx = k == 0 ? si.x : (k == 1 ? si.y : (k == 2 ? si.z : si.w));
    float wt = k == 0 ? sw.x : (k == 1 ? sw.y : (k == 2 ? sw.z : sw.w));
    if (abs(idx - 4.0) < 0.5 || abs(idx - 7.0) < 0.5 || abs(idx - 16.0) < 0.5 || abs(idx - 19.0) < 0.5) {
      wPaw += wt;
    }
    if ((abs(idx - 3.0) < 0.5 || abs(idx - 6.0) < 0.5 || abs(idx - 15.0) < 0.5 || abs(idx - 18.0) < 0.5) && position.y < 0.72) {
      wPaw += wt * smoothstep(0.72, 0.34, position.y);
    }
    if (idx > 9.5 && idx < 13.5) {
      wTail += wt;
    }
    if (abs(idx - 9.0) < 0.5) {
      wHead += wt;
    }
    if ((idx > 1.5 && idx < 7.5) || (idx > 13.5 && idx < 19.5)) {
      wLimb += wt;
    }
  }
#endif
vAnatMasks = vec4(clamp(wPaw, 0.0, 1.0), clamp(wTail, 0.0, 1.0), clamp(wHead, 0.0, 1.0), clamp(wLimb, 0.0, 1.0));
`;

/**
 * Creates either the solid inner fur base coat (shellIndex = 0) or a silky
 * alpha-blended GPU-skinned volumetric fur shell (shellIndex = 1..totalShells).
 * Smooth alpha blending eliminates harsh binary-discard pixel static around the silhouette
 * while preserving rich tabby stripes and feathery soft hair edges!
 */
function createPrecisionTabbyMaterial(
  bumpMap: THREE.Texture | null,
  shellIndex: number,
  totalShells: number,
) {
  const isShell = shellIndex > 0;
  const shellFrac = isShell ? shellIndex / totalShells : 0;

  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    ...(!isShell && bumpMap ? { bumpMap, bumpScale: 0.032 } : {}),
    roughness: isShell ? 0.88 : 0.86,
    metalness: 0.0,
    sheen: isShell ? 0.38 : 0.34,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color(0xffe9cf),
    vertexColors: false,
    transparent: isShell,
    depthWrite: !isShell,
    side: THREE.FrontSide,
  });

  material.customProgramCacheKey = () => `cat-silky-fur-shell-${shellIndex}`;

  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vRestPos;
        varying vec3 vRestNorm;
        varying vec4 vAnatMasks;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        ${SHARED_SKIN_MASKS_VERT}
        ${
          isShell
            ? `
        // Anatomical fur length: plush on chest/cheeks/tail/flanks, velvety short on muzzle/eyes/paws
        float muzzleQuiet = 1.0 - smoothstep(2.74, 3.06, position.z) * smoothstep(2.96, 2.58, position.y);
        float eyeQuiet = 1.0 - smoothstep(2.66, 2.86, position.z) * smoothstep(0.35, 0.13, abs(position.x)) * smoothstep(2.64, 2.78, position.y) * (1.0 - smoothstep(2.92, 3.06, position.y));
        float earQuiet = 1.0 - smoothstep(3.08, 3.36, position.y) * smoothstep(2.62, 2.40, position.z) * 0.6;
        float plushChest = 1.0 + smoothstep(1.35, 2.15, position.z) * (1.0 - vAnatMasks.z) * 0.48;
        float plushCheek = 1.0 + vAnatMasks.z * smoothstep(0.24, 0.42, abs(position.x)) * smoothstep(2.85, 2.55, position.y) * 0.35;
        float plushTail = 1.0 + vAnatMasks.y * 0.45;
        float furLen = 0.068 * ${shellFrac.toFixed(4)} * mix(1.0, 0.30, vAnatMasks.x) * mix(0.22, 1.0, muzzleQuiet) * mix(0.12, 1.0, eyeQuiet) * earQuiet * plushChest * plushCheek * plushTail;
        vec3 combDir = normalize(normal + vec3(0.0, -0.20 * ${shellFrac.toFixed(4)}, -0.28 * (1.0 - vAnatMasks.y)));
        transformed += combDir * furLen;`
            : ""
        }`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        ${SHARED_FUR_NOISE_GLSL}`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec3 rp = vRestPos;
        vec3 rn = normalize(vRestNorm);
        float furGrain = 0.5;
        vec3 coat = computeCatCoatColor(rp, rn, vAnatMasks, furGrain);

        ${
          isShell
            ? `
        // Smooth anti-aliased volumetric hair tufts (no pixelated discard noise!)
        float h = ${shellFrac.toFixed(4)};
        vec3 flowPos = rp * vec3(24.0, 20.0, 14.0) + vec3(0.0, h * 1.1, h * 1.6);
        float tuftA = catNoise(flowPos);
        float tuftB = catNoise(flowPos * 2.05 + vec3(5.2, 1.7, 8.4));
        float strandDensity = tuftA * 0.65 + tuftB * 0.35;
        // Taper tufts smoothly as shell height h increases toward soft fuzzy tips
        float cutoff = mix(0.22, 0.56, h);
        float strandAlpha = smoothstep(cutoff, cutoff + 0.24, strandDensity);
        float layerOpacity = mix(0.68, 0.20, h);
        float finalAlpha = strandAlpha * layerOpacity;
        if (finalAlpha < 0.02) discard;

        // Warm root-to-tip shading keeps tabby stripes rich and soft
        float rootAO = mix(0.84, 1.06, h);
        coat *= rootAO * (0.92 + furGrain * 0.16);
        diffuseColor.a = finalAlpha;`
            : `
        coat *= (0.86 + furGrain * 0.18);`
        }

        diffuseColor.rgb = coat;`,
      );
  };

  return material;
}

/** Expressive cute emerald-amber cat iris with large dilated kitten-cute pupil & dual glossy catchlights. */
function createIrisTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Deep warm emerald-amber gradient with dark outer limbal ring
  const grad = ctx.createRadialGradient(128, 128, 28, 128, 128, 122);
  grad.addColorStop(0.0, "#e5d362");
  grad.addColorStop(0.38, "#94bd42");
  grad.addColorStop(0.72, "#4b7c2d");
  grad.addColorStop(0.9, "#243b18");
  grad.addColorStop(1.0, "#12180e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Delicate radial iris fibers
  ctx.save();
  ctx.translate(128, 128);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? "rgba(248, 240, 155, 0.24)" : "rgba(25, 45, 14, 0.22)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
    ctx.lineTo(Math.cos(a) * 114, Math.sin(a) * 114);
    ctx.stroke();
  }
  ctx.restore();

  // Large adorable almond-oval cat pupil (cute & expressive, not harsh thin slit)
  ctx.fillStyle = "#08090d";
  ctx.beginPath();
  ctx.ellipse(128, 128, 44, 72, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle upper shadow cast by the eyelid onto the glossy cornea
  const topShade = ctx.createLinearGradient(0, 16, 0, 108);
  topShade.addColorStop(0, "rgba(10, 14, 18, 0.52)");
  topShade.addColorStop(1, "rgba(10, 14, 18, 0)");
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, size, 110);

  // Primary bright window catchlight (upper-left) — brings the eyes to life!
  ctx.fillStyle = "rgba(255, 255, 255, 0.97)";
  ctx.beginPath();
  ctx.ellipse(94, 88, 22, 16, -0.45, 0, Math.PI * 2);
  ctx.fill();

  // Secondary lower-right bounce catchlight
  ctx.fillStyle = "rgba(255, 252, 240, 0.72)";
  ctx.beginPath();
  ctx.ellipse(158, 162, 10, 8, 0.3, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGroundShadowTexture(tight: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(64, 64, tight ? 16 : 8, 64, 64, 60);
  if (tight) {
    grad.addColorStop(0, "rgba(14, 8, 4, 0.94)");
    grad.addColorStop(0.5, "rgba(22, 12, 6, 0.62)");
    grad.addColorStop(0.82, "rgba(26, 15, 8, 0.18)");
    grad.addColorStop(1, "rgba(26, 15, 8, 0)");
  } else {
    grad.addColorStop(0, "rgba(22, 12, 6, 0.72)");
    grad.addColorStop(0.55, "rgba(28, 16, 8, 0.32)");
    grad.addColorStop(1, "rgba(28, 16, 8, 0)");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function lerpAngle(current: number, target: number, alpha: number) {
  let diff = ((target - current + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

/**
 * Attaches cute, realistic recessed 3D eyes, blinking eyelids, plush white whisker pads,
 * sculpted heart-pink nose, articulated opening 3D mouth + tongue + tiny fangs (for meowing!),
 * pink inner ears + ear-tuft hairs, and curved 3D whiskers locked to the Head bone.
 */
function attachRealisticFaceDetails(
  skinnedMesh: THREE.SkinnedMesh,
  disposableGeos: Set<THREE.BufferGeometry>,
  disposableMats: Set<THREE.Material>,
  disposableTex: Set<THREE.Texture>,
): { eyelids: THREE.Mesh[]; mouth: CatMouthRig } | null {
  const skeleton = skinnedMesh.skeleton;
  if (!skeleton) return null;

  const headIndex = skeleton.bones.findIndex((b) => b.name === "Head");
  if (headIndex < 0) return null;

  const headBone = skeleton.bones[headIndex];
  const ibm = skeleton.boneInverses[headIndex];
  if (!headBone || !ibm) return null;

  const toLocalPos = (x: number, y: number, z: number) =>
    new THREE.Vector3(x, y, z).applyMatrix4(ibm);
  const rotOnly = new THREE.Matrix3().setFromMatrix4(ibm);
  const toLocalDir = (x: number, y: number, z: number) =>
    new THREE.Vector3(x, y, z).applyMatrix3(rotOnly).normalize();

  const faceGroup = new THREE.Group();
  faceGroup.name = "CatRealisticFace";
  headBone.add(faceGroup);

  const irisTex = createIrisTexture();
  if (irisTex) disposableTex.add(irisTex);

  const eyeMat = new THREE.MeshPhysicalMaterial({
    ...(irisTex ? { map: irisTex } : {}),
    color: irisTex ? 0xffffff : 0x94bd42,
    roughness: 0.04,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
  });
  const lashMat = new THREE.MeshStandardMaterial({
    color: 0x24140b,
    roughness: 0.6,
  });
  const lidMat = new THREE.MeshStandardMaterial({
    color: 0xd17e3c,
    roughness: 0.88,
  });
  const muzzlePuffMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0e4d4,
    roughness: 0.9,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xfff5e8),
  });
  const noseMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6848d,
    roughness: 0.3,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
  });
  const mouthInsideMat = new THREE.MeshStandardMaterial({
    color: 0x5c1824,
    roughness: 0.65,
  });
  const tongueMat = new THREE.MeshPhysicalMaterial({
    color: 0xeb7c8d,
    roughness: 0.32,
    clearcoat: 0.45,
    clearcoatRoughness: 0.28,
  });
  const fangMat = new THREE.MeshStandardMaterial({
    color: 0xfffaf2,
    roughness: 0.2,
  });
  const innerEarMat = new THREE.MeshStandardMaterial({
    color: 0xe6a0a5,
    roughness: 0.84,
  });
  const whiskerMat = new THREE.MeshStandardMaterial({
    color: 0xfcf6ee,
    roughness: 0.48,
    transparent: true,
    opacity: 0.86,
  });

  for (const m of [
    eyeMat,
    lashMat,
    lidMat,
    muzzlePuffMat,
    noseMat,
    mouthInsideMat,
    tongueMat,
    fangMat,
    innerEarMat,
    whiskerMat,
  ]) {
    disposableMats.add(m);
  }

  const eyeGeo = new THREE.SphereGeometry(0.112, 20, 16);
  // Sleek upper-arch eyeliner (only top half — cute almond shape, not a chunky goggle ring!)
  const upperLashGeo = new THREE.TorusGeometry(0.106, 0.013, 8, 20, Math.PI * 1.15);
  const lidGeo = new THREE.SphereGeometry(0.118, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const puffGeo = new THREE.SphereGeometry(0.088, 14, 12);
  const noseGeo = new THREE.SphereGeometry(0.056, 14, 12);
  const smileArcGeo = new THREE.TorusGeometry(0.044, 0.0065, 6, 14, Math.PI * 0.78);
  const philtrumGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.052, 6);
  const cavityGeo = new THREE.SphereGeometry(0.082, 14, 12);
  const tongueGeo = new THREE.SphereGeometry(0.054, 12, 10);
  const fangGeo = new THREE.ConeGeometry(0.011, 0.036, 6);
  const chinGeo = new THREE.SphereGeometry(0.082, 14, 12);
  const earGeo = new THREE.ConeGeometry(0.082, 0.22, 4);
  const whiskerGeo = new THREE.CylinderGeometry(0.005, 0.002, 0.56, 5);
  const browWhiskerGeo = new THREE.CylinderGeometry(0.0042, 0.0018, 0.3, 5);

  for (const g of [
    eyeGeo,
    upperLashGeo,
    lidGeo,
    puffGeo,
    noseGeo,
    smileArcGeo,
    philtrumGeo,
    cavityGeo,
    tongueGeo,
    fangGeo,
    chinGeo,
    earGeo,
    whiskerGeo,
    browWhiskerGeo,
  ]) {
    disposableGeos.add(g);
  }

  const eyelids: THREE.Mesh[] = [];
  const upLocal = toLocalDir(0, 1, 0);

  // 1. Recessed Cute Almond Emerald-Amber Eyes + Delicate Upper Eyeliner + Hidden Blink Lids
  for (const side of [-1, 1] as const) {
    const eyeSocket = new THREE.Group();
    // Nestled smoothly inside the measured eye socket (no frog-eye bulging!)
    eyeSocket.position.copy(toLocalPos(side * 0.194, 2.812, 2.868));

    const forward = toLocalDir(side * 0.36, 0.08, 0.93);
    const lookMatrix = new THREE.Matrix4().lookAt(
      new THREE.Vector3(0, 0, 0),
      forward.clone().negate(),
      upLocal,
    );
    eyeSocket.quaternion.setFromRotationMatrix(lookMatrix);
    faceGroup.add(eyeSocket);

    const eyeball = new THREE.Mesh(eyeGeo, eyeMat);
    eyeball.scale.set(0.98, 1.04, 0.54);
    eyeball.rotation.y = -Math.PI / 2;
    eyeSocket.add(eyeball);

    // Subtle feline upper lash curve tilted gently up at the outer corner
    const lash = new THREE.Mesh(upperLashGeo, lashMat);
    lash.position.set(0, 0.012, 0.036);
    lash.rotation.z = side > 0 ? -0.18 : 0.02;
    eyeSocket.add(lash);

    // Blinking lid tucked cleanly behind the upper brow when open (-1.52 rad)
    const eyelid = new THREE.Mesh(lidGeo, lidMat);
    eyelid.scale.set(1.02, 1.02, 0.58);
    eyelid.rotation.x = -1.52;
    eyeSocket.add(eyelid);
    eyelids.push(eyelid);
  }

  // 2. Sculpted Fluffy White Whisker Pads (gives the irresistible cute ":3" feline muzzle!)
  const muzzleFrame = new THREE.Group();
  muzzleFrame.position.copy(toLocalPos(0, 2.57, 3.16));
  const faceFwd = toLocalDir(0, -0.04, 1);
  const faceLook = new THREE.Matrix4().lookAt(
    new THREE.Vector3(0, 0, 0),
    faceFwd.clone().negate(),
    upLocal,
  );
  muzzleFrame.quaternion.setFromRotationMatrix(faceLook);
  faceGroup.add(muzzleFrame);

  for (const side of [-1, 1] as const) {
    const puff = new THREE.Mesh(puffGeo, muzzlePuffMat);
    puff.position.set(side * 0.072, -0.012, -0.008);
    puff.scale.set(1.02, 0.78, 0.72);
    muzzleFrame.add(puff);
  }

  // 3. Cute Heart/Triangle Sculpted Pink Nose Pad
  const nose = new THREE.Mesh(noseGeo, noseMat);
  nose.position.set(0, 0.064, 0.068);
  nose.scale.set(1.25, 0.78, 0.65);
  muzzleFrame.add(nose);

  // Cute closed ":3" cat smile (visible when mouth is closed, hides as mouth opens to meow)
  const closedSmile = new THREE.Group();
  muzzleFrame.add(closedSmile);

  const philtrum = new THREE.Mesh(philtrumGeo, lashMat);
  philtrum.position.set(0, 0.012, 0.062);
  closedSmile.add(philtrum);

  for (const side of [-1, 1] as const) {
    const smile = new THREE.Mesh(smileArcGeo, lashMat);
    smile.position.set(side * 0.04, -0.014, 0.056);
    smile.rotation.z = Math.PI + (side > 0 ? 0.2 : -0.2);
    closedSmile.add(smile);
  }

  // 4. Articulated 3D Opening Mouth (dark rosy cavity + curled pink tongue + tiny fangs + hinged chin)
  const cavity = new THREE.Mesh(cavityGeo, mouthInsideMat);
  cavity.position.set(0, -0.056, 0.025);
  cavity.scale.set(0.86, 0.01, 0.65);
  cavity.visible = false;
  muzzleFrame.add(cavity);

  const fangs = new THREE.Group();
  fangs.position.set(0, -0.028, 0.056);
  fangs.visible = false;
  for (const side of [-1, 1] as const) {
    const fang = new THREE.Mesh(fangGeo, fangMat);
    fang.position.set(side * 0.036, 0, 0);
    fang.rotation.x = Math.PI;
    fangs.add(fang);
  }
  muzzleFrame.add(fangs);

  // Lower jaw hinge sits behind the chin so opening rotates the chin downward naturally
  const lowerJaw = new THREE.Group();
  lowerJaw.position.set(0, -0.052, -0.075);
  muzzleFrame.add(lowerJaw);

  const chinMesh = new THREE.Mesh(chinGeo, muzzlePuffMat);
  chinMesh.position.set(0, -0.044, 0.092);
  chinMesh.scale.set(0.92, 0.52, 0.85);
  lowerJaw.add(chinMesh);

  const tongue = new THREE.Mesh(tongueGeo, tongueMat);
  tongue.position.set(0, -0.018, 0.118);
  tongue.scale.set(0.76, 0.34, 1.05);
  tongue.visible = false;
  lowerJaw.add(tongue);

  // 5. Pink Inner Ears + Fine Cream Ear-Tuft Hairs
  for (const side of [-1, 1] as const) {
    const innerEar = new THREE.Mesh(earGeo, innerEarMat);
    innerEar.position.copy(toLocalPos(side * 0.352, 3.21, 2.478));
    const earUp = toLocalDir(side * 0.26, 0.95, 0.12);
    innerEar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), earUp);
    innerEar.scale.set(0.9, 0.98, 0.36);
    faceGroup.add(innerEar);

    for (let t = 0; t < 2; t++) {
      const tuft = new THREE.Mesh(browWhiskerGeo, whiskerMat);
      const tuftBase = toLocalPos(side * 0.31, 3.16 + t * 0.05, 2.52);
      const tuftDir = toLocalDir(side * -0.45, 0.65, 0.58);
      tuft.position.copy(tuftBase).addScaledVector(tuftDir, 0.12);
      tuft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tuftDir);
      faceGroup.add(tuft);
    }
  }

  // 6. Cheek & Eyebrow 3D Whiskers
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 3; i++) {
      const whisker = new THREE.Mesh(whiskerGeo, whiskerMat);
      const anchor = toLocalPos(side * 0.175, 2.565 - i * 0.032, 3.105 - i * 0.015);
      const dir = toLocalDir(side * 0.92, -0.06 - (i - 1) * 0.15, 0.18 - i * 0.1);
      whisker.position.copy(anchor).addScaledVector(dir, 0.26);
      whisker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      faceGroup.add(whisker);
    }
    for (let b = 0; b < 2; b++) {
      const brow = new THREE.Mesh(browWhiskerGeo, whiskerMat);
      const anchor = toLocalPos(side * (0.15 + b * 0.045), 2.96, 2.86);
      const dir = toLocalDir(side * 0.54, 0.74, 0.42);
      brow.position.copy(anchor).addScaledVector(dir, 0.13);
      brow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      faceGroup.add(brow);
    }
  }

  return {
    eyelids,
    mouth: {
      cavity,
      tongue,
      lowerJaw,
      fangs,
      closedSmile,
    },
  };
}

const FUR_SHELL_COUNT = 6;

export function createCat3DRig(): Cat3DRig {
  const scene = new THREE.Scene();
  // Slightly lower eye-level desk perspective so paws visibly rest flat on the table surface!
  const camera = new THREE.PerspectiveCamera(27, 396 / 278, 0.1, 30);
  camera.position.set(0, 1.02, 3.88);
  camera.lookAt(0, 0.44, 0);

  const key = new THREE.DirectionalLight(0xfff8ec, 2.25);
  key.position.set(2.5, 4.0, 2.8);
  scene.add(key);

  const fill = new THREE.HemisphereLight(0xdbeafe, 0x70503b, 1.25);
  scene.add(fill);

  const faceFill = new THREE.DirectionalLight(0xfff4e6, 0.88);
  faceFill.position.set(-0.35, 1.15, 3.8);
  scene.add(faceFill);

  const rim = new THREE.PointLight(0xffb772, 0.9, 12);
  rim.position.set(-2.2, 1.5, -1.6);
  scene.add(rim);

  // Dual-layer studio desk shadow: broad soft body shadow + crisp tight paw contact occlusion
  const ambientShadowTex = createGroundShadowTexture(false);
  const tightShadowTex = createGroundShadowTexture(true);

  const ambientShadowGeo = new THREE.PlaneGeometry(1.65, 1.02);
  const ambientShadowMat = new THREE.MeshBasicMaterial({
    ...(ambientShadowTex ? { map: ambientShadowTex } : {}),
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });

  const contactShadowGeo = new THREE.PlaneGeometry(0.68, 0.44);
  const contactFrontMat = new THREE.MeshBasicMaterial({
    ...(tightShadowTex ? { map: tightShadowTex } : {}),
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const contactBackMat = new THREE.MeshBasicMaterial({
    ...(tightShadowTex ? { map: tightShadowTex } : {}),
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });

  const root = new THREE.Group();
  scene.add(root);

  const shadowAmbient = new THREE.Mesh(ambientShadowGeo, ambientShadowMat);
  shadowAmbient.rotation.x = -Math.PI / 2;
  shadowAmbient.position.set(-0.04, 0.002, 0.02);
  root.add(shadowAmbient);

  const shadowFrontContact = new THREE.Mesh(contactShadowGeo, contactFrontMat);
  shadowFrontContact.rotation.x = -Math.PI / 2;
  shadowFrontContact.position.set(0.24, 0.004, 0);
  root.add(shadowFrontContact);

  const shadowBackContact = new THREE.Mesh(contactShadowGeo, contactBackMat);
  shadowBackContact.rotation.x = -Math.PI / 2;
  shadowBackContact.position.set(-0.28, 0.004, 0);
  root.add(shadowBackContact);

  const modelAnchor = new THREE.Group();
  root.add(modelAnchor);

  let loadedRoot: THREE.Object3D | null = null;
  const disposableMats = new Set<THREE.Material>();
  const disposableGeos = new Set<THREE.BufferGeometry>();
  const disposableTex = new Set<THREE.Texture>();
  if (ambientShadowTex) disposableTex.add(ambientShadowTex);
  if (tightShadowTex) disposableTex.add(tightShadowTex);
  disposableGeos.add(ambientShadowGeo);
  disposableGeos.add(contactShadowGeo);
  disposableMats.add(ambientShadowMat);
  disposableMats.add(contactFrontMat);
  disposableMats.add(contactBackMat);

  const rig: Cat3DRig = {
    scene,
    camera,
    root,
    modelAnchor,
    mixer: null,
    actions: {},
    currentClip: null,
    eyelids: [],
    mouth: null,
    modelScale: 0.28,
    shadowAmbient,
    shadowFrontContact,
    shadowBackContact,
    ready: false,
    lights: { key, fill, rim, faceFill },
    playClip(name: CatClipName, fadeDuration = 0.32, loopOnce = false) {
      if (rig.currentClip === name) return;
      const nextAction = rig.actions[name];
      if (!nextAction) return;
      const prevAction = rig.currentClip ? rig.actions[rig.currentClip] : null;

      nextAction.reset();
      nextAction.setLoop(
        loopOnce ? THREE.LoopOnce : THREE.LoopRepeat,
        loopOnce ? 1 : Number.POSITIVE_INFINITY,
      );
      nextAction.clampWhenFinished = loopOnce;
      nextAction.enabled = true;
      nextAction.setEffectiveTimeScale(1);
      nextAction.setEffectiveWeight(1);
      nextAction.play();

      if (prevAction && prevAction !== nextAction) {
        prevAction.crossFadeTo(nextAction, fadeDuration, true);
      }
      rig.currentClip = name;
    },
    load(onLoaded: () => void) {
      let cancelled = false;
      const loader = new GLTFLoader();
      loader.load(
        CAT_MODEL_URL,
        (gltf) => {
          if (cancelled) return;
          const model = gltf.scene;
          loadedRoot = model;

          const furBump = createFurMicroBumpTexture();
          if (furBump) disposableTex.add(furBump);

          const baseFurMat = createPrecisionTabbyMaterial(furBump, 0, FUR_SHELL_COUNT);
          disposableMats.add(baseFurMat);

          let mainSkinnedMesh: THREE.SkinnedMesh | null = null;

          model.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              mesh.frustumCulled = false;

              if (mesh.geometry) {
                disposableGeos.add(mesh.geometry);
                if (mesh.geometry.hasAttribute("color")) {
                  mesh.geometry.deleteAttribute("color");
                }
              }

              const oldMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const old of oldMats) old?.dispose();
              mesh.material = baseFurMat;

              if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
                mainSkinnedMesh = mesh as THREE.SkinnedMesh;
              }
            }
          });

          if (mainSkinnedMesh) {
            const skinned: THREE.SkinnedMesh = mainSkinnedMesh;
            for (let s = 1; s <= FUR_SHELL_COUNT; s++) {
              const shellMat = createPrecisionTabbyMaterial(null, s, FUR_SHELL_COUNT);
              disposableMats.add(shellMat);
              const shellMesh = new THREE.SkinnedMesh(skinned.geometry, shellMat);
              shellMesh.position.copy(skinned.position);
              shellMesh.quaternion.copy(skinned.quaternion);
              shellMesh.scale.copy(skinned.scale);
              shellMesh.bind(skinned.skeleton, skinned.bindMatrix);
              shellMesh.frustumCulled = false;
              shellMesh.renderOrder = s;
              skinned.parent?.add(shellMesh);
            }

            const faceRig = attachRealisticFaceDetails(
              skinned,
              disposableGeos,
              disposableMats,
              disposableTex,
            );
            if (faceRig) {
              rig.eyelids = faceRig.eyelids;
              rig.mouth = faceRig.mouth;
            }
          }

          const mixer = new THREE.AnimationMixer(model);
          rig.mixer = mixer;
          for (const clip of gltf.animations) {
            const name = clip.name as CatClipName;
            rig.actions[name] = mixer.clipAction(clip);
          }

          // Orient nose (+Z in GLB) along +X; negative yaw then turns the cat toward the viewer (+Z)!
          model.rotation.y = Math.PI / 2;
          const idleAction = rig.actions["Idle-loop"] ?? Object.values(rig.actions)[0];
          if (idleAction) {
            idleAction.play();
            mixer.update(0.1);
          }
          model.updateMatrixWorld(true);

          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          const targetHeight = 1.24;
          const scale = size.y > 0.001 ? targetHeight / size.y : 0.28;
          rig.modelScale = scale;
          model.scale.setScalar(scale);
          // Ground directly at y = 0 (model rest paws are at y = 0.001); dynamic per-clip grounding adjusts fine offset
          model.position.set(-center.x * scale, 0, -center.z * scale);
          modelAnchor.add(model);

          if (idleAction) idleAction.stop();
          rig.currentClip = null;
          rig.playClip("Sit-loop", 0, false);
          mixer.update(0.05);

          rig.ready = true;
          onLoaded();
        },
        undefined,
        () => {
          // Silently ignore load errors
        },
      );
      return () => {
        cancelled = true;
      };
    },
    dispose() {
      rig.mixer?.stopAllAction();
      if (loadedRoot) modelAnchor.remove(loadedRoot);
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
      for (const t of disposableTex) t.dispose();
    },
  };

  return rig;
}

/** Smoothly crossfades native GLTF skeletal animations with exact desk grounding & synced meow mouth. */
export function updateCat3D(rig: Cat3DRig, input: CatAnimInput) {
  const {
    clip,
    loopOnce = false,
    elapsed,
    dt,
    posX,
    targetYaw,
    mouthOpen = 0,
    happySquint = false,
    timeScale = 1,
    fadeDuration = 0.32,
    phase,
  } = input;
  const safeDt = Math.min(Math.max(dt, 0.001), 0.1);

  const l = PHASE_LIGHTING[phase];
  rig.lights.key.color.setHex(l.keyColor);
  rig.lights.key.intensity = l.keyIntensity;
  rig.lights.key.position.set(...l.keyPos);
  rig.lights.fill.color.setHex(l.skyColor);
  rig.lights.fill.groundColor.setHex(l.groundColor);
  rig.lights.fill.intensity = l.hemiIntensity;
  rig.lights.rim.color.setHex(l.rimColor);
  rig.lights.rim.intensity = l.rimIntensity;
  rig.lights.faceFill.intensity = l.faceIntensity;

  rig.root.position.x = posX;
  rig.root.position.z = posX * 0.04;
  rig.root.rotation.y = lerpAngle(rig.root.rotation.y, targetYaw, 1 - Math.exp(-5.5 * safeDt));

  // Keep paws planted flush on the desk surface (y = 0) across Sit, Idle, Walk, Stretch, and Groom
  const targetGroundY = -CLIP_MIN_Y[clip] * rig.modelScale;
  rig.modelAnchor.position.y = THREE.MathUtils.lerp(
    rig.modelAnchor.position.y,
    targetGroundY,
    1 - Math.exp(-10 * safeDt),
  );

  // Subtle expressive head/body lift when meowing so the cat looks warmly at the user
  const targetMeowPitch = mouthOpen * 0.045;
  rig.modelAnchor.rotation.z = THREE.MathUtils.lerp(
    rig.modelAnchor.rotation.z,
    targetMeowPitch,
    1 - Math.exp(-12 * safeDt),
  );

  if (rig.currentClip !== clip) {
    rig.playClip(clip, fadeDuration, loopOnce);
  }

  if (rig.mixer) {
    rig.mixer.update(safeDt * timeScale);
  }

  // Articulated 3D opening mouth synced to meow sound
  if (rig.mouth) {
    const open = THREE.MathUtils.clamp(mouthOpen, 0, 1);
    const isOpen = open > 0.04;
    rig.mouth.cavity.visible = isOpen;
    rig.mouth.tongue.visible = open > 0.1;
    rig.mouth.fangs.visible = open > 0.28;
    rig.mouth.closedSmile.visible = open < 0.22;

    if (isOpen) {
      rig.mouth.cavity.scale.set(0.76 + open * 0.24, 0.18 + open * 0.96, 0.65);
      rig.mouth.cavity.position.y = -0.04 - open * 0.036;
      rig.mouth.tongue.scale.set(0.74, 0.28 + open * 0.22, 0.92 + open * 0.25);
      rig.mouth.tongue.rotation.x = -0.15 + open * 0.28;
    }
    rig.mouth.lowerJaw.rotation.x = open * 0.52;
  }

  // Expressive eyelid blink & happy purr squint (fully hidden at -1.52 when eyes are wide open)
  let targetLid = 0;
  if (clip === "Sleep-loop") {
    targetLid = 1.0;
  } else if (happySquint) {
    targetLid = 0.56 + Math.sin(elapsed * 4.5) * 0.04;
  } else if (mouthOpen > 0.15) {
    // Wide-eyed adorable look while meowing
    targetLid = 0;
  } else {
    const blinkCycle = (elapsed + 1.2) % 4.4;
    if (blinkCycle > 4.24) {
      targetLid = Math.sin(((blinkCycle - 4.24) / 0.16) * Math.PI);
    }
  }
  const desiredLidAngle = THREE.MathUtils.lerp(-1.52, 0.16, targetLid);
  const lidAlpha = 1 - Math.exp(-16 * safeDt);
  for (const lid of rig.eyelids) {
    lid.rotation.x = THREE.MathUtils.lerp(lid.rotation.x, desiredLidAngle, lidAlpha);
  }

  // Morph dual-layer contact shadows to match sitting vs standing/walking paw footprints!
  const sitting = clip === "Sit-loop" || clip === "Groom-loop";
  const walking = clip === "Walk-loop" || clip === "Trot-loop";
  const sleeping = clip === "Sleep-loop" || clip === "Loaf-loop";

  rig.shadowAmbient.scale.set(
    sleeping ? 1.05 : sitting ? 0.88 : 1.12,
    sleeping ? 1.05 : sitting ? 0.94 : 0.86,
    1,
  );
  (rig.shadowAmbient.material as THREE.MeshBasicMaterial).opacity =
    l.shadowOpacity * (walking ? 0.62 : 0.72);

  // Front paw contact shadow directly under front paws
  const frontX = sitting ? 0.26 : sleeping ? 0.16 : 0.34;
  rig.shadowFrontContact.position.x = THREE.MathUtils.lerp(
    rig.shadowFrontContact.position.x,
    frontX,
    1 - Math.exp(-8 * safeDt),
  );
  rig.shadowFrontContact.scale.set(sitting ? 0.82 : 0.9, sitting ? 0.88 : 0.82, 1);
  (rig.shadowFrontContact.material as THREE.MeshBasicMaterial).opacity =
    l.shadowOpacity * (walking ? 0.72 : 1.08);

  // Back rump / hind-paw contact shadow
  const backX = sitting ? -0.22 : sleeping ? -0.18 : -0.4;
  rig.shadowBackContact.position.x = THREE.MathUtils.lerp(
    rig.shadowBackContact.position.x,
    backX,
    1 - Math.exp(-8 * safeDt),
  );
  rig.shadowBackContact.scale.set(sitting ? 1.16 : sleeping ? 1.2 : 0.92, sitting ? 1.12 : 0.85, 1);
  (rig.shadowBackContact.material as THREE.MeshBasicMaterial).opacity =
    l.shadowOpacity * (walking ? 0.72 : 1.06);
}
