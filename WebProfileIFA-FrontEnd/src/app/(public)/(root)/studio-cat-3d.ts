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

type CatEyelids = { upper: THREE.Mesh; lower: THREE.Mesh };

interface CatMouthRig {
  opening: THREE.Uniform<number>;
  tongue: THREE.Mesh;
  lick: THREE.Mesh;
  reachPaw: (extension: number) => void;
  lowerJaw: THREE.Group;
  fangs: THREE.Group;
}

export interface Cat3DRig {
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  root: THREE.Group;
  modelAnchor: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  actions: Partial<Record<CatClipName, THREE.AnimationAction>>;
  currentClip: CatClipName | null;
  eyelids: CatEyelids[];
  mouth: CatMouthRig | null;
  paws: ReturnType<typeof trackPaws> | null;
  squint: number;
  accents: { bone: THREE.Bone; rotation: THREE.Quaternion; scale: THREE.Vector3 }[];
  castShadow: THREE.ShadowMaterial;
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
  /** Horizontal desk position, with 100 plate pixels per scene unit. */
  posX: number;
  /**
   * Target yaw heading in radians:
   *  0           = facing +X (profile right)
   * -Math.PI / 2 = facing +Z (FULL FRONT facing the viewer!)
   * -Math.PI     = facing -X (profile left)
   */
  targetYaw: number;
  headingLimit: number;
  /** Mouth openness 0..1 synchronized with meow audio. */
  mouthOpen?: number;
  /** Relaxed happy squint (e.g. while purring). */
  happySquint?: boolean;
  /** Distance travelled in walk cycles. */
  stride?: number;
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

// The GLB has unusually narrow ankles (especially the rear pair). Shape the
// shared rest mesh before skinning so all fur layers and the shadow agree.
function shapeCat(mesh: THREE.SkinnedMesh) {
  const geometry = mesh.geometry;
  const position = geometry.getAttribute("position");
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    if (v.y < 1.3) {
      const front = v.z > 0;
      const ankle = 1 - THREE.MathUtils.smoothstep(v.y, 0.42, 1.3);
      const foot = 1 - THREE.MathUtils.smoothstep(v.y, 0.1, 0.38);
      const axis = Math.sign(v.x) * (front ? 0.4 : 0.54 + 0.09 * v.y);
      v.x += (v.x - axis) * (ankle * (front ? 0.4 : 0.55) + foot * (front ? 0.55 : 0.85));
      v.y *= 1 + foot * 0.34;
      const heel = front ? 1.12 : -1.98;
      v.z += (v.z - heel) * foot * 0.1;
    } else if (v.z > 1.7) {
      // Blend a broader skull into the neck. Keep the cheek volume below
      // the eyes, then flatten the long nose bridge into a short kitten muzzle.
      const head = THREE.MathUtils.smoothstep(v.z, 1.7, 2.27);
      const cheek = 1 - THREE.MathUtils.smoothstep(v.y, 2.58, 2.96);
      const brow = THREE.MathUtils.smoothstep(v.y, 2.75, 3.12);
      const crown = 1 - THREE.MathUtils.smoothstep(Math.abs(v.x), 0.14, 0.4);
      const ear = THREE.MathUtils.smoothstep(v.y, 3.15, 3.37)
        * THREE.MathUtils.smoothstep(Math.abs(v.x), 0.2, 0.34);
      const fullness = Math.exp(-(((v.y - 2.67) / 0.32) ** 2));
      v.x *= 1 + head * (0.16 + 0.16 * fullness);
      v.y += head * (0.026 * cheek + 0.105 * brow + 0.068 * crown * brow + 0.083 * ear);
      v.z += head * (0.13 * brow * crown + 0.07 * cheek)
        - 0.49 * Math.max(0, v.z - 2.66) - 0.14 * Math.max(0, v.z - 2.89);
    }
    position.setXYZ(i, v.x, v.y, v.z);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
}

/** Sample only the sole vertices, including during crossfades and grooming.
 * A lifted foot casts a softer shadow, while the lowest foot sets desk height. */
function trackPaws(mesh: THREE.SkinnedMesh, root: THREE.Group, anchor: THREE.Group,
  geometry: THREE.PlaneGeometry, material: THREE.MeshBasicMaterial, materials: Set<THREE.Material>) {
  const { position, skinIndex } = mesh.geometry.attributes;
  const paws = mesh.skeleton.bones.flatMap((bone, joint) => {
    if (!bone.name.startsWith("Paw_")) return [];
    const sole: number[] = [];
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) < 0.1 && skinIndex.getX(i) === joint) sole.push(i);
    }
    if (!sole.length) return [];
    const shadow = new THREE.Mesh(geometry, material.clone());
    materials.add(shadow.material);
    shadow.rotation.x = -Math.PI / 2;
    shadow.renderOrder = -1;
    root.add(shadow);
    return [{ bone, rest: bone.position.clone(), sole, shadow, height: 0 }];
  });
  const point = new THREE.Vector3();
  const toDesk = new THREE.Matrix4();
  const inverse = new THREE.Matrix4();
  const vertical = new THREE.Vector3();
  const ground = (opacity: number) => {
    anchor.position.y = 0;
    root.updateMatrixWorld(true);
    toDesk.copy(root.matrixWorld).invert().multiply(mesh.matrixWorld);
    let floor = Infinity;
    for (const paw of paws) {
      const { sole, shadow } = paw;
      paw.rest.copy(paw.bone.position);
      paw.height = Infinity;
      let x = 0, z = 0;
      for (const i of sole) {
        mesh.getVertexPosition(i, point).applyMatrix4(toDesk);
        paw.height = Math.min(paw.height, point.y);
        x += point.x;
        z += point.z;
      }
      shadow.position.set(x / sole.length, 0.002, z / sole.length);
      floor = Math.min(floor, paw.height);
    }
    if (!Number.isFinite(floor)) return;
    anchor.position.y = -floor;
    for (const { shadow, height, bone } of paws) {
      // Correct small gaps in the planted feet without flattening the swing.
      const gap = height - floor;
      const lift = THREE.MathUtils.smoothstep(gap, 0.018, 0.085);
      if (lift < 1 && bone.parent) {
        inverse.copy(bone.parent.matrixWorld).invert();
        vertical.setFromMatrixColumn(inverse, 1);
        bone.position.addScaledVector(vertical, -gap * (1 - lift));
      }
      shadow.material.opacity = opacity * 1.25 * (1 - lift);
      shadow.scale.setScalar(1 + lift * 0.65);
    }
  };
  return {
    ground,
    restore() {
      for (const { bone, rest } of paws) bone.position.copy(rest);
    },
  };
}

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
uniform float mouthOpening;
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
  vec3 gingerMid   = vec3(0.48, 0.17, 0.036);
  vec3 gingerLight = vec3(0.71, 0.32, 0.095);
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
  float sideCoord = rp.z * 9.4 + abs(rp.x) * 1.9 + rp.y * 0.85 + organicWarp * 3.1;
  float ribWave = pow(0.5 + 0.5 * sin(sideCoord), 3.1);
  float torsoMask = smoothstep(-1.4, -0.95, rp.z)
    * (1.0 - smoothstep(2.1, 2.55, rp.z))
    * smoothstep(-0.58, 0.18, rn.y)
    * (1.0 - wTail) * (1.0 - wHead);
  coat = mix(coat, stripeDark, ribWave * torsoMask * 0.78);

  float limbBand = pow(0.5 + 0.5 * sin(rp.y * 10.5 + organicWarp * 2.4), 3.0);
  coat = mix(coat, stripeDark, limbBand * wLimb * (1.0 - wPaw) * smoothstep(0.62, 1.12, rp.y) * 0.42);

  // 3. Crisp 360-degree ringed tabby tail + cream tip
  float tailArc = length(rp - vec3(0.0, 2.15, -1.28));
  float tailRings = pow(0.5 + 0.5 * sin(tailArc * 11.2 + organicWarp * 1.4), 2.6);
  vec3 tailCol = mix(gingerLight, stripeDark, tailRings * 0.82);
  float tailTip = smoothstep(3.92, 4.32, rp.y);
  tailCol = mix(tailCol, creamWhite, tailTip * 0.92);
  coat = mix(coat, tailCol, smoothstep(0.25, 0.75, wTail));

  // 4. Tabby Head & Face Markings (Forehead M, cheek streaks, soft white muzzle)
  if (wHead > 0.05) {
    float ax = abs(rp.x);
    float mLines = pow(0.5 + 0.5 * cos(ax * 30.0 - (rp.y - 2.95) * 6.0), 3.6)
      * smoothstep(2.46, 2.75, rp.z) * (1.0 - smoothstep(2.94, 3.12, rp.z))
      * smoothstep(2.96, 3.15, rp.y) * (1.0 - smoothstep(0.14, 0.32, ax));
    float cheekLines = pow(0.5 + 0.5 * sin((rp.y - 2.72) * 32.0 + rp.z * 6.0), 4.0)
      * smoothstep(0.32, 0.48, ax) * smoothstep(2.45, 2.73, rp.z)
      * smoothstep(2.48, 2.62, rp.y) * (1.0 - smoothstep(2.73, 2.85, rp.y));
    float earTip = smoothstep(3.27, 3.49, rp.y) * (1.0 - smoothstep(2.4, 2.63, rp.z));
    // A pair of pale cheek patches framing the small nose.
    float muzzleMask = smoothstep(2.65, 2.89, rp.z)
      * (1.0 - smoothstep(0.075, 0.218, length(vec2((ax - 0.105) * 0.83, rp.y - 2.535))));
    float chinMask = (1.0 - smoothstep(2.4, 2.58, rp.y)) * smoothstep(2.42, 2.83, rp.z);
    vec2 eyeDelta = vec2(ax - 0.236, rp.y - 2.832);
    float eyeRing = exp(-dot(eyeDelta, eyeDelta) / 0.035) * smoothstep(2.57, 2.84, rp.z);

    // Short hairs fan out from the bridge of the nose toward the ears.
    float fiber = catNoise(vec3((ax - (rp.y - 2.76) * ax * 1.25) * 104.0, rp.y * 23.0, rp.z * 36.0));
    float tearLine = exp(-pow(abs(ax - 0.124 + (2.80 - rp.y) * 0.28) / 0.026, 2.0))
      * smoothstep(2.65, 2.78, rp.y) * (1.0 - smoothstep(2.79, 2.84, rp.y)) * smoothstep(2.7, 2.82, rp.z);
    vec3 headCoat = coat;
    headCoat = mix(headCoat, creamWhite, eyeRing * 0.68);
    headCoat = mix(headCoat, stripeDark, clamp((mLines * 0.81 + cheekLines * 0.58), 0.0, 0.78));
    headCoat = mix(headCoat, earTipDark, earTip * 0.68);
    headCoat = mix(headCoat, creamWhite, clamp(max(muzzleMask, chinMask) * 0.96, 0.0, 0.97));
    headCoat = mix(headCoat, stripeDark, tearLine * 0.7) * (0.68 + fiber * 0.64);
    // The philtrum and lip are creases in the coat, following the skin
    // through head turns without a separate raised outline.
    float lipY = 2.556 - 0.018 * sin(min(1.0, ax / 0.15) * 2.65);
    float lip = (1.0 - smoothstep(0.002, 0.009 + fwidth(rp.y), abs(rp.y - lipY)))
      * (1.0 - smoothstep(0.073, 0.153, ax));
    float groove = (1.0 - smoothstep(0.001, 0.008 + fwidth(rp.x), ax))
      * smoothstep(2.548, 2.561, rp.y) * (1.0 - smoothstep(2.61, 2.643, rp.y));
    headCoat = mix(headCoat, vec3(0.076, 0.033, 0.022),
      max(lip, groove * 0.82) * smoothstep(2.875, 2.935, rp.z) * 0.9);
    // Open down from the lip line, narrowing at the corners. The upper
    // lip stays against the muzzle even during the widest part of a meow.
    float arch = 1.0 - smoothstep(0.028, 0.096, ax);
    float topLip = lipY + 0.012 * mouthOpening * arch;
    float bottomLip = lipY - 0.116 * mouthOpening * arch;
    float aperture = smoothstep(bottomLip - 0.008, bottomLip + 0.008, rp.y)
      * (1.0 - smoothstep(topLip - 0.006, topLip + 0.006, rp.y))
      * smoothstep(0.0, 0.02, topLip - bottomLip) * smoothstep(2.87, 2.92, rp.z);
    headCoat = mix(headCoat, vec3(0.032, 0.008, 0.009), aperture);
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
  coat = mix(coat, creamWhite * 0.81, sockMask * 0.93);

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
      wPaw += wt * (1.0 - smoothstep(0.34, 0.72, position.y));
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
  opening: THREE.Uniform<number>,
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
    shader.uniforms.mouthOpening = opening;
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
        float muzzleQuiet = 1.0 - smoothstep(2.7, 2.92, position.z) * (1.0 - smoothstep(2.6, 2.9, position.y));
        float eyeQuiet = 1.0 - smoothstep(2.61, 2.8, position.z) * (1.0 - smoothstep(0.37, 0.51, abs(position.x))) * smoothstep(2.64, 2.78, position.y) * (1.0 - smoothstep(2.92, 3.06, position.y));
        float earQuiet = 1.0 - smoothstep(3.21, 3.47, position.y) * (1.0 - smoothstep(2.4, 2.62, position.z)) * 0.6;
        float plushChest = 1.0 + smoothstep(1.35, 2.15, position.z) * (1.0 - vAnatMasks.z) * 0.48;
        float plushCheek = 1.0 + vAnatMasks.z * smoothstep(0.24, 0.42, abs(position.x)) * (1.0 - smoothstep(2.55, 2.85, position.y)) * 0.48;
        float plushTail = 1.0 + vAnatMasks.y * 0.45;
        float furLen = 0.052 * ${shellFrac.toFixed(4)} * mix(1.0, 0.30, vAnatMasks.x) * mix(0.22, 1.0, muzzleQuiet) * mix(0.12, 1.0, eyeQuiet) * earQuiet * plushChest * plushCheek * plushTail;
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

  // The iris is mapped onto the front of the cornea. Keep the fibers
  // deterministic so the eyes match when the scene is reloaded.
  const iris = ctx.createRadialGradient(128, 128, 14, 128, 128, 126);
  iris.addColorStop(0, "#7a6034");
  iris.addColorStop(0.38, "#c9aa68");
  iris.addColorStop(0.76, "#e0ca8d");
  iris.addColorStop(0.91, "#ac955e");
  iris.addColorStop(0.97, "#503729");
  iris.addColorStop(1, "#241812");
  ctx.fillStyle = iris;
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.translate(128, 128);
  for (let i = 0; i < 420; i++) {
    ctx.rotate(2.4);
    const offset = Math.sin(i * 49.3);
    ctx.strokeStyle = i % 2 ? "rgba(255,244,189,.24)" : "rgba(66,53,29,.22)";
    ctx.lineWidth = 1.3 + offset;
    ctx.beginPath();
    ctx.moveTo(29 + 16 * offset, 0);
    ctx.quadraticCurveTo(55, 9 * offset, 92 + 22 * Math.sin(i * 3.3), 0);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = "#0c0d10";
  ctx.beginPath();
  ctx.moveTo(128, 32);
  ctx.bezierCurveTo(165, 87, 158, 151, 128, 199);
  ctx.bezierCurveTo(98, 151, 91, 87, 128, 32);
  ctx.fill();

  const shade = ctx.createLinearGradient(0, 16, 0, 178);
  shade.addColorStop(0, "rgba(26,16,12,.88)");
  shade.addColorStop(0.56, "rgba(35,22,13,.34)");
  shade.addColorStop(1, "rgba(35,22,13,0)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#fffef4";
  ctx.beginPath();
  ctx.ellipse(114, 78, 10, 8, -0.35, 0, Math.PI * 2);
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
 * Attaches recessed eyes, blinking eyelids,
 * sculpted heart-pink nose, articulated opening 3D mouth + tongue + tiny fangs (for meowing!),
 * pink inner ears + ear-tuft hairs, and curved 3D whiskers locked to the Head bone.
 */
function attachRealisticFaceDetails(
  skinnedMesh: THREE.SkinnedMesh,
  opening: THREE.Uniform<number>,
  disposableGeos: Set<THREE.BufferGeometry>,
  disposableMats: Set<THREE.Material>,
  disposableTex: Set<THREE.Texture>,
): { eyelids: CatEyelids[]; mouth: CatMouthRig } | null {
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
    color: irisTex ? 0xffffff : 0x967443,
    emissive: irisTex ? 0xffffff : 0x000000,
    emissiveMap: irisTex,
    emissiveIntensity: 0.11,
    roughness: 0.36,
    clearcoat: 0.14,
    clearcoatRoughness: 0.22,
  });
  const lashMat = new THREE.MeshStandardMaterial({
    color: 0x24140b,
    roughness: 0.6,
  });
  const lidMat = new THREE.MeshStandardMaterial({
    color: 0xca945d,
    roughness: 0.88,
  });
  const noseMat = new THREE.MeshPhysicalMaterial({
    color: 0xb96f62,
    roughness: 0.3,
    clearcoat: 0.18,
    clearcoatRoughness: 0.24,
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
    noseMat,
    tongueMat,
    fangMat,
    innerEarMat,
    whiskerMat,
  ]) {
    disposableMats.add(m);
  }

  // Project onto the front of each cornea. A spherical wrap puts the
  // pupil at the seam and stretches the highlights when the head turns.
  const eyeRadius = 0.112;
  const eyeGeo = new THREE.SphereGeometry(eyeRadius, 24, 16);
  const { position: eyePoints, uv: eyeUV } = eyeGeo.attributes;
  for (let i = 0; i < eyePoints.count; i++) {
    eyeUV.setXY(i, 0.5 + eyePoints.getX(i) / (2 * eyeRadius), 0.5 + eyePoints.getY(i) / (2 * eyeRadius));
  }
  const upperLashGeo = new THREE.TorusGeometry(0.119, 0.007, 6, 20, Math.PI);
  const lidGeo = new THREE.SphereGeometry(0.118, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const noseGeo = new THREE.SphereGeometry(0.056, 14, 12);
  const nosePoints = noseGeo.attributes.position;
  for (let i = 0; i < nosePoints.count; i++) {
    nosePoints.setX(i, nosePoints.getX(i) * (1 + 9 * nosePoints.getY(i)));
  }
  noseGeo.computeVertexNormals();
  const tongueGeo = new THREE.SphereGeometry(0.054, 12, 10);
  // A rounded tongue with its root fixed at the lip. Curl the tip back
  // toward the pad so it can retract along the same arc without detaching.
  const lickGeo = new THREE.SphereGeometry(1, 16, 16);
  const vertices = lickGeo.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const t = (1 - vertices.getY(i)) / 2;
    vertices.setXYZ(i,
      vertices.getX(i) * 0.068,
      -0.255 * t,
      vertices.getZ(i) * 0.034 + 0.09 * t + 0.06 * Math.sin(Math.PI * t),
    );
  }
  lickGeo.computeVertexNormals();
  const fangGeo = new THREE.ConeGeometry(0.011, 0.036, 6);
  const earGeo = new THREE.ConeGeometry(0.082, 0.22, 4);
  const whiskerGeo = new THREE.CylinderGeometry(0.005, 0.002, 0.56, 5);
  const browWhiskerGeo = new THREE.CylinderGeometry(0.0028, 0.0012, 0.16, 5);

  for (const g of [
    eyeGeo,
    upperLashGeo,
    lidGeo,
    noseGeo,
    tongueGeo,
    lickGeo,
    fangGeo,
    earGeo,
    whiskerGeo,
    browWhiskerGeo,
  ]) {
    disposableGeos.add(g);
  }

  const eyelids: CatEyelids[] = [];
  const upLocal = toLocalDir(0, 1, 0);

  for (const side of [-1, 1] as const) {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.copy(toLocalPos(side * 0.236, 2.832, 2.841));

    const forward = toLocalDir(side * 0.22, 0.03, 0.975);
    const lookMatrix = new THREE.Matrix4().lookAt(
      new THREE.Vector3(0, 0, 0),
      forward.clone().negate(),
      upLocal,
    );
    eyeSocket.quaternion.setFromRotationMatrix(lookMatrix);
    faceGroup.add(eyeSocket);

    // Rotate both lids inside the same flattened socket as the cornea.
    // The lash follows the upper edge all the way to the closed seam.
    eyeSocket.rotateZ(side * 0.16);
    eyeSocket.scale.set(1.08, 0.96, 0.63);
    const eyeball = new THREE.Mesh(eyeGeo, eyeMat);
    const upper = new THREE.Mesh(lidGeo, lidMat);
    const lower = new THREE.Mesh(lidGeo, lidMat);
    const lash = new THREE.Mesh(upperLashGeo, lashMat);
    lash.rotation.x = Math.PI / 2;
    const lowerRim = new THREE.Mesh(upperLashGeo, lashMat);
    lowerRim.rotation.x = -Math.PI / 2;
    lower.add(lowerRim);
    upper.add(lash);
    eyeSocket.add(eyeball, upper, lower);
    eyelids.push({ upper, lower });
  }

  // The nose and jaw move together with the shortened muzzle.
  const muzzleFrame = new THREE.Group();
  muzzleFrame.position.copy(toLocalPos(0, 2.61, 2.966));
  const faceFwd = toLocalDir(0, -0.04, 1);
  const faceLook = new THREE.Matrix4().lookAt(
    new THREE.Vector3(0, 0, 0),
    faceFwd.clone().negate(),
    upLocal,
  );
  muzzleFrame.quaternion.setFromRotationMatrix(faceLook);
  faceGroup.add(muzzleFrame);

  const nose = new THREE.Mesh(noseGeo, noseMat);
  nose.position.set(0, 0.043, 0.005);
  nose.scale.set(1.02, 0.65, 0.36);
  muzzleFrame.add(nose);

  const fangs = new THREE.Group();
  fangs.position.set(0, -0.066, -0.011);
  fangs.visible = false;
  for (const side of [-1, 1] as const) {
    const fang = new THREE.Mesh(fangGeo, fangMat);
    fang.position.set(side * 0.036, 0, 0);
    fang.rotation.x = Math.PI;
    fangs.add(fang);
  }
  muzzleFrame.add(fangs);

  // The tongue pivots from inside the jaw as the mouth opens.
  const lowerJaw = new THREE.Group();
  lowerJaw.position.set(0, -0.052, -0.075);
  muzzleFrame.add(lowerJaw);

  const tongue = new THREE.Mesh(tongueGeo, tongueMat);
  tongue.position.set(0, -0.028, 0.055);
  tongue.scale.set(0.76, 0.34, 1.05);
  tongue.visible = false;
  lowerJaw.add(tongue);

  const lick = new THREE.Mesh(lickGeo, tongueMat);
  lick.position.set(0, -0.056, -0.008);
  lick.visible = false;
  muzzleFrame.add(lick);

  // Bind the tip to the inside of the left forepaw. Select the surface
  // point once in bind space, then skin only that vertex during a lick.
  const pawIndex = skeleton.bones.findIndex(bone => bone.name === "Paw_FL");
  const { position, skinIndex } = skinnedMesh.geometry.attributes;
  const target = new THREE.Vector3(0.27, 0.21, 1.24);
  const point = new THREE.Vector3();
  let contact = -1, nearest = Infinity;
  for (let i = 0; i < position.count; i++) {
    if (skinIndex.getX(i) !== pawIndex) continue;
    const distance = point.fromBufferAttribute(position, i).distanceToSquared(target);
    if (distance < nearest) {
      nearest = distance;
      contact = i;
    }
  }
  const toLip = new THREE.Matrix4();
  const tip = new THREE.Vector3(0, -0.255, 0.09);
  const length = tip.length();
  tip.normalize();
  const reachPaw = (extension: number) => {
    lick.visible = extension > 0.04 && contact >= 0;
    if (!lick.visible) return;
    toLip.copy(muzzleFrame.matrixWorld).invert().multiply(skinnedMesh.matrixWorld);
    skinnedMesh.getVertexPosition(contact, point).applyMatrix4(toLip).sub(lick.position);
    const reach = point.length() * extension / length;
    lick.scale.set(0.7 + extension * 0.3, reach, reach);
    lick.quaternion.setFromUnitVectors(tip, point.normalize());
  };

  // Pink inner ears and fine ear tufts.
  for (const side of [-1, 1] as const) {
    const innerEar = new THREE.Mesh(earGeo, innerEarMat);
    innerEar.position.copy(toLocalPos(side * 0.421, 3.344, 2.456));
    const earUp = toLocalDir(side * 0.26, 0.95, 0.12);
    innerEar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), earUp);
    innerEar.scale.set(1.13, 1.19, 0.42);
    faceGroup.add(innerEar);

    for (let t = 0; t < 2; t++) {
      const tuft = new THREE.Mesh(browWhiskerGeo, whiskerMat);
      const tuftBase = toLocalPos(side * 0.405, 3.26 + t * 0.05, 2.49);
      const tuftDir = toLocalDir(side * -0.45, 0.65, 0.58);
      tuft.position.copy(tuftBase).addScaledVector(tuftDir, 0.062);
      tuft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tuftDir);
      faceGroup.add(tuft);
    }
  }

  // Cheek and brow whiskers.
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 3; i++) {
      const whisker = new THREE.Mesh(whiskerGeo, whiskerMat);
      const anchor = toLocalPos(side * 0.194, 2.605 - i * 0.032, 2.918 - i * 0.006);
      const dir = toLocalDir(side * 0.92, -0.06 - (i - 1) * 0.15, 0.18 - i * 0.1);
      whisker.position.copy(anchor).addScaledVector(dir, 0.26);
      whisker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      faceGroup.add(whisker);
    }
    for (let b = 0; b < 2; b++) {
      const brow = new THREE.Mesh(browWhiskerGeo, whiskerMat);
      const anchor = toLocalPos(side * (0.225 + b * 0.055), 2.995, 2.75);
      const dir = toLocalDir(side * 0.54, 0.74, 0.42);
      brow.position.copy(anchor).addScaledVector(dir, 0.065);
      brow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      faceGroup.add(brow);
    }
  }

  return {
    eyelids,
    mouth: {
      opening,
      tongue,
      lick,
      reachPaw,
      lowerJaw,
      fangs,
    },
  };
}

const FUR_SHELL_COUNT = 6;

export function createCat3DRig(): Cat3DRig {
  const scene = new THREE.Scene();
  // Match the desk angle and keep the same projected scale across the lane.
  const camera = new THREE.OrthographicCamera(-1.6, 1.6, 1.2, -1.2, 0.1, 12);
  camera.position.set(0, 1.6, 3.9);
  camera.lookAt(0, 0.6, 0);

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

  key.castShadow = true;
  key.shadow.mapSize.set(256, 256);
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.1, far: 10 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.radius = 4;
  key.shadow.bias = -0.0005;

  const castShadow = new THREE.ShadowMaterial({ color: 0x24150f, depthWrite: false });
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), castShadow);
  desk.rotation.x = -Math.PI / 2;
  desk.receiveShadow = true;
  desk.renderOrder = -3;
  scene.add(desk);

  const root = new THREE.Group();
  root.rotation.y = -Math.PI / 2;
  scene.add(root);
  const ambientShadowTex = createGroundShadowTexture(false);
  const tightShadowTex = createGroundShadowTexture(true);
  const ambient = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 1.05),
    new THREE.MeshBasicMaterial({ map: ambientShadowTex, transparent: true, opacity: 0.57, depthWrite: false }));
  ambient.rotation.x = -Math.PI / 2;
  ambient.renderOrder = -2;
  root.add(ambient);
  const contactGeometry = new THREE.PlaneGeometry(0.33, 0.29);
  const contactMaterial = new THREE.MeshBasicMaterial({
    map: tightShadowTex, transparent: true, depthWrite: false,
  });

  const modelAnchor = new THREE.Group();
  root.add(modelAnchor);

  let loadedRoot: THREE.Object3D | null = null;
  const disposableMats = new Set<THREE.Material>();
  const disposableGeos = new Set<THREE.BufferGeometry>();
  const disposableTex = new Set<THREE.Texture>();
  if (ambientShadowTex) disposableTex.add(ambientShadowTex);
  if (tightShadowTex) disposableTex.add(tightShadowTex);
  disposableGeos.add(ambient.geometry);
  disposableGeos.add(desk.geometry);
  disposableGeos.add(contactGeometry);
  disposableMats.add(ambient.material);
  disposableMats.add(castShadow);
  disposableMats.add(contactMaterial);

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
    paws: null,
    squint: 0,
    accents: [],
    castShadow,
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
        prevAction.crossFadeTo(nextAction, fadeDuration, false);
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

          const opening = new THREE.Uniform(0);
          const baseFurMat = createPrecisionTabbyMaterial(furBump, 0, FUR_SHELL_COUNT, opening);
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
            shapeCat(skinned);
            for (const bone of skinned.skeleton.bones) {
              if (["Head", "Arm_L", "Forearm_L"].includes(bone.name) || bone.name.startsWith("Tail")) {
                rig.accents.push({ bone, rotation: bone.quaternion.clone(), scale: bone.scale.clone() });
              }
            }
            skinned.castShadow = true;
            rig.paws = trackPaws(skinned, root, modelAnchor, contactGeometry, contactMaterial, disposableMats);
            for (let s = 1; s <= FUR_SHELL_COUNT; s++) {
              const shellMat = createPrecisionTabbyMaterial(null, s, FUR_SHELL_COUNT, opening);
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
              opening,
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
          // The rest paws span z = -2.03 .. 1.46 and the nose reaches 3.23.
          model.scale.set(0.36, 0.33, 0.29);
          model.position.x = -0.12;
          modelAnchor.add(model);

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
      key.shadow.dispose();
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
  const safeDt = THREE.MathUtils.clamp(dt, 0, 0.1);

  const l = PHASE_LIGHTING[phase];
  rig.lights.key.color.setHex(l.keyColor);
  rig.lights.key.intensity = l.keyIntensity;
  const [lightX, lightY, lightZ] = l.keyPos;
  rig.lights.key.position.set(lightX * 0.52, lightY, lightZ * 0.35);
  rig.castShadow.opacity = l.shadowOpacity * 0.54;
  rig.lights.fill.color.setHex(l.skyColor);
  rig.lights.fill.groundColor.setHex(l.groundColor);
  rig.lights.fill.intensity = l.hemiIntensity;
  rig.lights.rim.color.setHex(l.rimColor);
  rig.lights.rim.intensity = l.rimIntensity;
  rig.lights.faceFill.intensity = l.faceIntensity;

  rig.root.position.x = posX;
  // Enforce clearance after smoothing too, even on interrupted turns.
  const front = -Math.PI / 2;
  const limit = input.headingLimit;
  const heading = THREE.MathUtils.clamp(targetYaw, front - limit, front + limit);
  const yaw = lerpAngle(rig.root.rotation.y, heading, 1 - Math.exp(-7 * safeDt));
  rig.root.rotation.y = THREE.MathUtils.clamp(yaw, front - limit, front + limit);

  if (rig.currentClip !== clip) {
    rig.playClip(clip, fadeDuration, loopOnce);
  }

  let grooming = 0;
  if (rig.mixer) {
    const walk = rig.actions["Walk-loop"];
    if (walk && input.stride !== undefined) {
      walk.time = input.stride * walk.getClip().duration;
      walk.setEffectiveTimeScale(0);
    }
    rig.paws?.restore();
    // Restore the authored pose before mixing. Three skips unchanged tracks,
    // so applying offsets directly without restoring them would accumulate.
    for (const { bone, rotation, scale } of rig.accents) {
      bone.quaternion.copy(rotation);
      bone.scale.copy(scale);
    }
    rig.mixer.update(safeDt * timeScale);
    const weight = (name: CatClipName) => {
      const action = rig.actions[name];
      return action?.isScheduled() ? action.getEffectiveWeight() : 0;
    };
    grooming = weight("Groom-loop");
    const upright = weight("Idle-loop") + weight("Walk-loop") + weight("Stretch");
    const turn = THREE.MathUtils.clamp(heading - rig.root.rotation.y, -0.3, 0.3);
    for (const { bone, rotation, scale } of rig.accents) {
      rotation.copy(bone.quaternion);
      scale.copy(bone.scale);
      if (bone.name === "Head") {
        // Look into a turn first. Meowing raises the chin without tilting the paws.
        const glance = Math.sin(elapsed * 0.89) * Math.sin(elapsed * 0.46);
        bone.scale.multiplyScalar(1.1);
        bone.rotateZ(turn * 0.72 + glance * weight("Sit-loop") * 0.19);
        bone.rotateY(weight("Sit-loop") * 0.065 * Math.sin(elapsed * 1.18));
        bone.rotateX(mouthOpen * 0.11 + weight("Sit-loop") * 0.035 - grooming * 0.58);
      } else if (bone.name === "Arm_L") {
        // Bring the lifted paw in front of the muzzle at the bottom of each nod.
        bone.rotateZ(grooming * 0.45);
        bone.rotateX(-grooming * 0.06);
      } else if (bone.name === "Forearm_L") {
        bone.rotateZ(grooming * 0.1);
      } else {
        const joint = Number(bone.name.slice(-1));
        const sway = Math.sin(elapsed * 1.85 - joint * 0.58);
        bone.rotateZ(upright * (0.13 * sway - turn * 0.26));
        if (joint >= 3) bone.rotateX(upright * (0.29 + 0.09 * sway));
      }
    }
    rig.paws?.ground(l.shadowOpacity);
  }

  // Five nods per two-second GLB loop, with the first contact at 0.30 s.
  // Use the action clock so pausing or interrupting grooming keeps the lip in sync.
  const groomTime = rig.actions["Groom-loop"]?.time ?? 0;
  const stroke = ((groomTime + 0.3) % 0.4) / 0.4;
  const lick = THREE.MathUtils.smoothstep(grooming, 0.72, 1)
    * THREE.MathUtils.smoothstep(stroke, 0.06, 0.4)
    * (1 - THREE.MathUtils.smoothstep(stroke, 0.6, 0.94));
  if (rig.mouth) {
    const mouth = rig.mouth;
    const open = THREE.MathUtils.clamp(Math.max(mouthOpen, lick * 0.56), 0, 1);
    mouth.opening.value = open;
    mouth.tongue.visible = mouthOpen > 0.1;
    mouth.fangs.visible = mouthOpen > 0.28;
    mouth.reachPaw(lick);
    mouth.tongue.scale.set(0.74, 0.28 + open * 0.22, 0.28 + open * 0.13);
    mouth.tongue.rotation.x = -0.15 + open * 0.28;
    mouth.lowerJaw.rotation.x = open * 0.52;
  }

  // Fast close, brief full contact, then a slower opening. Keep the hold
  // longer than a low-tier frame and smooth only the resting expression.
  const cycle = elapsed % 13;
  const t = cycle - (cycle >= 10.4 ? 10.4 : cycle >= 5.6 ? 5.6 : 2.1);
  const blink = THREE.MathUtils.smoothstep(t, 0, 0.095)
    * (1 - THREE.MathUtils.smoothstep(t, 0.21, 0.4));
  const relaxed = happySquint ? 0.58 + Math.sin(elapsed * 4.5) * 0.04 : 0;
  rig.squint = THREE.MathUtils.damp(rig.squint, relaxed, 12, safeDt);
  const closed = clip === "Sleep-loop" ? 1 : Math.max(blink, rig.squint, grooming * 0.45 + lick * 0.38);
  for (const { upper, lower } of rig.eyelids) {
    upper.rotation.x = THREE.MathUtils.lerp(-1.12, 0.18, closed);
    lower.rotation.x = THREE.MathUtils.lerp(-2.07, 0.18 - Math.PI, closed);
  }
}
