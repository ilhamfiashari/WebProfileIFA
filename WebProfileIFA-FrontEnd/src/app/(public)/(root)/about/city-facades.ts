import * as THREE from "three";

/**
 * Facades for the flight-sim city.
 *
 * - A procedural facade atlas is baked once at init into three 2D texture
 *   arrays (8 layers of 128², less than one 1024² atlas; every tile repeats
 *   and mips on its own, with no bleeding): albedo + glass mask,
 *   roughness / metalness / cavity / height, and a tangent-space normal derived
 *   from that height with a Sobel pass.
 * - Facade UVs are world-scale (metres) and computed in the vertex shader from
 *   the instance scale, so every tower keeps a constant floor pitch and bay
 *   width whatever its size.
 * - The whole district is a handful of InstancedMeshes; each instance carries a
 *   block index and the vertex shader wraps it along the corridor from one
 *   `cityTravel` uniform (no per-block matrices are touched on the CPU).
 */

export const BLOCKS = 22;
export const BLOCK_DEPTH = 760;
export const DISTRICT = BLOCKS * BLOCK_DEPTH;
/** Distance kept behind z = 0 so rear/side racing-style camera views see deep city skyline too. */
export const DISTRICT_BEHIND = BLOCK_DEPTH * 10;

/** Texels per facade cell (one bay x one floor); a cell is never more than ~20 px on screen. */
const TILE = 128;
/** The paint calls below are authored on a 256 grid. */
const K = TILE / 256;
/** Layers 0-5 are facade styles, 6 roof, 7 mechanical louvres. */
export const FACADE_STYLES = 6;
const LAYERS = 8;

/** Bay width x floor height (m) per style; must match FACADE_CELL in GLSL. */
export const FACADE_CELL: [number, number][] = [
  [3.0, 4.0], // 0 blue-green curtain wall
  [3.6, 4.0], // 1 bronze ribbon glass
  [3.2, 3.6], // 2 punched windows in limestone
  [3.0, 3.8], // 3 ribbon windows, white aluminium spandrels
  [1.6, 4.0], // 4 dark glass behind white vertical fins
  [3.4, 3.2], // 5 residential concrete with balconies
];

export type DistrictUniforms = ReturnType<typeof createDistrictUniforms>;

export function createDistrictUniforms() {
  return {
    /** Travel along the corridor, reduced modulo DISTRICT on the CPU (float precision). */
    cityTravel: { value: 0 },
    /** Seconds (beacons, traffic lights). */
    cityTime: { value: 0 },
    /** 0..1 share of offices that are lit (follows the night factor). */
    cityLit: { value: 0.1 },
    /** Window emission (HDR scale). */
    cityEmit: { value: 0.2 },
    /** 0 dry .. 1 soaked. */
    cityWet: { value: 0 },
    /** Night factor for accents (LED crowns, street lights). */
    cityNight: { value: 0 },
    /** 1 = detail normals and per-pane tilt (High/Medium), 0 = Low. */
    cityDetail: { value: 1 },
    cityAtlasA: { value: null as THREE.DataArrayTexture | null },
    cityAtlasM: { value: null as THREE.DataArrayTexture | null },
    cityAtlasN: { value: null as THREE.DataArrayTexture | null },
  };
}

/** Block-wrap function shared by every district material (vertex stage). */
const WRAP_GLSL = /* glsl */ `
uniform float cityTravel;
#ifdef USE_INSTANCING
attribute float cityBlock;
float cityBlockZ() {
  return -mod(cityBlock * ${BLOCK_DEPTH.toFixed(1)} - cityTravel + ${DISTRICT_BEHIND.toFixed(1)}, ${DISTRICT.toFixed(1)}) + ${DISTRICT_BEHIND.toFixed(1)};
}
#else
float cityBlockZ() { return 0.0; }
#endif
`;

const PROJECT_WRAPPED = /* glsl */ `
vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition.z += cityBlockZ();
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
`;

const WORLDPOS_WRAPPED = /* glsl */ `
#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
vec4 worldPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
worldPosition = instanceMatrix * worldPosition;
#endif
worldPosition.z += cityBlockZ();
worldPosition = modelMatrix * worldPosition;
#endif
`;

type ShaderLike = {
  vertexShader: string;
  fragmentShader: string;
  uniforms: Record<string, THREE.IUniform>;
};

/** Vertex-stage block wrap for a built-in material (also its shadow depth material). */
function applyWrap(shader: ShaderLike, uniforms: DistrictUniforms) {
  shader.uniforms.cityTravel = uniforms.cityTravel;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${WRAP_GLSL}`)
    .replace("#include <project_vertex>", PROJECT_WRAPPED)
    .replace("#include <worldpos_vertex>", WORLDPOS_WRAPPED);
}

function chain(material: THREE.Material, key: string, patch: (shader: ShaderLike) => void) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    patch(shader as unknown as ShaderLike);
  };
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${previousKey()}|${key}`;
}

/** Make a built-in material follow the district wrap (instanced meshes only). */
export function patchDistrict<T extends THREE.Material>(
  material: T,
  uniforms: DistrictUniforms,
): T {
  chain(material, "district1", (shader) => applyWrap(shader, uniforms));
  return material;
}

/** Shadow caster for wrapped instanced meshes (High tier only renders it). */
export function districtDepthMaterial(uniforms: DistrictUniforms) {
  return patchDistrict(new THREE.MeshDepthMaterial(), uniforms);
}

// ---------------------------------------------------------------------------
// Atlas bake
// ---------------------------------------------------------------------------

type Paint = {
  albedo: [number, number, number];
  glass?: number;
  rough: number;
  metal: number;
  cavity?: number;
  height: number;
  /** Albedo noise amplitude. */
  grain?: number;
};

/** Integer hash -> [0, 1). */
function hash2(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Tileable value-noise table on the 256 grid (period = TILE / cell). */
function noiseTable(cell: number, seed: number) {
  const period = TILE / cell;
  const lattice = new Float32Array(period * period);
  for (let i = 0; i < lattice.length; i++)
    lattice[i] = hash2(i % period, Math.floor(i / period), seed);
  const out = new Float32Array(TILE * TILE);
  for (let y = 0; y < TILE; y++) {
    const gy = y / cell,
      iy = Math.floor(gy),
      fy = gy - iy,
      sy = fy * fy * (3 - 2 * fy);
    const y0 = (iy % period) * period,
      y1 = ((iy + 1) % period) * period;
    for (let x = 0; x < TILE; x++) {
      const gx = x / cell,
        ix = Math.floor(gx),
        fx = gx - ix,
        sx = fx * fx * (3 - 2 * fx);
      const x0 = ix % period,
        x1 = (ix + 1) % period;
      const a = lattice[y0 + x0],
        b = lattice[y0 + x1],
        c = lattice[y1 + x0],
        d = lattice[y1 + x1];
      out[y * TILE + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    }
  }
  return out;
}

class Layer {
  albedo = new Float32Array(TILE * TILE * 3);
  glass = new Float32Array(TILE * TILE);
  rough = new Float32Array(TILE * TILE);
  metal = new Float32Array(TILE * TILE);
  cavity = new Float32Array(TILE * TILE).fill(1);
  height = new Float32Array(TILE * TILE);
  private grain: Float32Array | null = null;
  constructor(readonly seed: number) {}
  /** Two octaves of tileable grain, centred on 0 (built on first use). */
  private noise() {
    if (!this.grain) {
      const a = noiseTable(8 * K, this.seed),
        b = noiseTable(32 * K, this.seed + 3);
      this.grain = new Float32Array(TILE * TILE);
      for (let i = 0; i < this.grain.length; i++) this.grain[i] = a[i] + b[i] - 1;
    }
    return this.grain;
  }
  /** Fill [x0,x1) x [y0,y1) (y up from the slab) with a material. */
  rect(x0: number, y0: number, x1: number, y1: number, p: Paint) {
    const grain = p.grain ? this.noise() : null;
    x0 *= K;
    y0 *= K;
    x1 *= K;
    y1 *= K;
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(TILE, Math.ceil(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(TILE, Math.ceil(x1)); x++) {
        const i = y * TILE + x;
        const n = p.grain ? grain![i] * p.grain : 0;
        this.albedo[i * 3] = Math.max(0, p.albedo[0] * (1 + n));
        this.albedo[i * 3 + 1] = Math.max(0, p.albedo[1] * (1 + n));
        this.albedo[i * 3 + 2] = Math.max(0, p.albedo[2] * (1 + n));
        this.glass[i] = p.glass ?? 0;
        this.rough[i] = p.rough;
        this.metal[i] = p.metal;
        this.cavity[i] = p.cavity ?? 1;
        this.height[i] = p.height;
      }
    }
  }
  /** Darken toward the given edges of a recess (baked contact shadow). */
  shade(x0: number, y0: number, x1: number, y1: number, top: number, left: number, amount: number) {
    x0 *= K;
    y0 *= K;
    x1 *= K;
    y1 *= K;
    top *= K;
    left *= K;
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(TILE, Math.ceil(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(TILE, Math.ceil(x1)); x++) {
        const dt = (y1 - y) / Math.max(1, top),
          dl = (x - x0) / Math.max(1, left);
        const s = Math.min(top > 0 ? dt : 1, left > 0 ? dl : 1);
        this.cavity[y * TILE + x] *= 1 - amount * (1 - Math.min(1, s));
      }
    }
  }
}

const ALU: Paint = { albedo: [0.55, 0.57, 0.58], rough: 0.42, metal: 0.45, height: 1 };

/** One layer per step, so the bake can be spread over idle time. */
function* bakeLayers(): Generator<undefined, Layer[], unknown> {
  const FULL = 256;
  const layers: Layer[] = [];
  // 0: blue-green curtain wall, 3.0 x 4.0 m. Slab spandrel, vision glass, mullions.
  {
    const l = new Layer(1);
    l.rect(0, 0, FULL, 52, {
      albedo: [0.3, 0.33, 0.35],
      rough: 0.38,
      metal: 0.35,
      height: 0.62,
      grain: 0.05,
    });
    l.rect(0, 52, FULL, FULL, {
      albedo: [0.08, 0.18, 0.24],
      glass: 1,
      rough: 0.05,
      metal: 0.72,
      height: 0.5,
    });
    l.rect(0, 46, FULL, 56, { ...ALU, albedo: [0.42, 0.46, 0.48] });
    for (const x of [0, 125, 250]) l.rect(x, 0, x + 6, FULL, ALU);
    l.shade(0, 46, FULL, 56, 0, 0, 0);
    layers.push(l);
    yield;
  }
  // 1: bronze ribbon glass, 3.6 x 4.0 m. Tall bronze spandrel, bronze-tinted glass.
  {
    const l = new Layer(2);
    l.rect(0, 0, FULL, 92, {
      albedo: [0.26, 0.18, 0.11],
      rough: 0.3,
      metal: 0.78,
      height: 0.8,
      grain: 0.06,
    });
    l.rect(0, 30, FULL, 33, { albedo: [0.12, 0.08, 0.05], rough: 0.4, metal: 0.6, height: 0.6 });
    l.rect(0, 92, FULL, FULL, {
      albedo: [0.15, 0.12, 0.085],
      glass: 1,
      rough: 0.05,
      metal: 0.72,
      height: 0.5,
    });
    for (const x of [0, 84, 168, 252])
      l.rect(x, 92, x + 4, FULL, { albedo: [0.2, 0.14, 0.09], rough: 0.35, metal: 0.8, height: 1 });
    l.rect(0, 88, FULL, 94, { albedo: [0.2, 0.14, 0.09], rough: 0.35, metal: 0.8, height: 1 });
    layers.push(l);
    yield;
  }
  // 2: punched windows in limestone, 3.2 x 3.6 m. Deep reveals, dark frames, a sill.
  {
    const l = new Layer(3);
    l.rect(0, 0, FULL, FULL, {
      albedo: [0.68, 0.6, 0.48],
      rough: 0.86,
      metal: 0,
      height: 1,
      grain: 0.1,
    });
    l.rect(0, 0, FULL, 5, { albedo: [0.48, 0.44, 0.38], rough: 0.9, metal: 0, height: 0.85 });
    l.rect(52, 50, 204, 60, {
      albedo: [0.7, 0.66, 0.58],
      rough: 0.8,
      metal: 0,
      height: 1.15,
      grain: 0.06,
    });
    l.rect(60, 60, 196, 236, {
      albedo: [0.4, 0.37, 0.32],
      rough: 0.88,
      metal: 0,
      height: 0.55,
      grain: 0.08,
    });
    l.rect(68, 64, 188, 230, { albedo: [0.13, 0.14, 0.15], rough: 0.4, metal: 0.6, height: 0.42 });
    l.rect(73, 68, 183, 225, {
      albedo: [0.08, 0.1, 0.11],
      glass: 1,
      rough: 0.05,
      metal: 0.6,
      height: 0.3,
    });
    l.rect(126, 68, 130, 225, { albedo: [0.13, 0.14, 0.15], rough: 0.4, metal: 0.6, height: 0.42 });
    l.shade(60, 60, 196, 236, 26, 14, 0.55);
    layers.push(l);
    yield;
  }
  // 3: ribbon windows with white aluminium spandrels, 3.0 x 3.8 m.
  {
    const l = new Layer(4);
    l.rect(0, 0, FULL, 104, {
      albedo: [0.82, 0.83, 0.82],
      rough: 0.32,
      metal: 0.25,
      height: 0.9,
      grain: 0.03,
    });
    l.rect(0, 0, 3, 104, { albedo: [0.3, 0.32, 0.33], rough: 0.5, metal: 0.4, height: 0.7 });
    l.rect(0, 50, FULL, 52, { albedo: [0.45, 0.47, 0.48], rough: 0.5, metal: 0.4, height: 0.75 });
    l.rect(0, 104, FULL, 238, {
      albedo: [0.09, 0.13, 0.16],
      glass: 1,
      rough: 0.05,
      metal: 0.7,
      height: 0.45,
    });
    for (const x of [0, 128]) l.rect(x, 104, x + 5, 238, { ...ALU, albedo: [0.6, 0.62, 0.63] });
    l.rect(0, 238, FULL, FULL, {
      albedo: [0.74, 0.76, 0.77],
      rough: 0.32,
      metal: 0.42,
      height: 0.9,
    });
    l.shade(0, 104, FULL, 238, 18, 0, 0.35);
    layers.push(l);
    yield;
  }
  // 4: dark glass behind white vertical fins, 1.6 x 4.0 m (fin per bay).
  {
    const l = new Layer(5);
    l.rect(0, 0, FULL, FULL, {
      albedo: [0.08, 0.11, 0.13],
      glass: 1,
      rough: 0.05,
      metal: 0.7,
      height: 0.4,
    });
    l.rect(0, 0, FULL, 22, { albedo: [0.1, 0.11, 0.12], rough: 0.3, metal: 0.6, height: 0.55 });
    // Fin: rounded profile in the height field, so the Sobel normal shades its sides.
    for (let x = 0; x < 40; x++) {
      const t = x / 39,
        h = 0.6 + 0.4 * Math.sin(t * Math.PI);
      l.rect(x, 0, x + 1, FULL, {
        albedo: [0.8, 0.8, 0.78],
        rough: 0.45,
        metal: 0.18,
        height: h,
        grain: 0.02,
      });
    }
    l.shade(40, 0, 70, FULL, 0, 30, 0.35);
    layers.push(l);
    yield;
  }
  // 5: residential concrete, 3.4 x 3.2 m. Balcony slab with glass rail, door and window.
  {
    const l = new Layer(6);
    l.rect(0, 0, FULL, FULL, {
      albedo: [0.56, 0.56, 0.54],
      rough: 0.9,
      metal: 0,
      height: 0.7,
      grain: 0.12,
    });
    l.rect(0, 0, FULL, 24, {
      albedo: [0.68, 0.68, 0.66],
      rough: 0.85,
      metal: 0,
      height: 1.2,
      grain: 0.06,
    });
    l.rect(24, 40, 150, 232, { albedo: [0.85, 0.85, 0.83], rough: 0.4, metal: 0.1, height: 0.62 });
    l.rect(30, 44, 144, 226, {
      albedo: [0.07, 0.09, 0.1],
      glass: 1,
      rough: 0.05,
      metal: 0.55,
      height: 0.5,
    });
    l.rect(172, 120, 236, 226, {
      albedo: [0.85, 0.85, 0.83],
      rough: 0.4,
      metal: 0.1,
      height: 0.62,
    });
    l.rect(177, 125, 231, 221, {
      albedo: [0.07, 0.09, 0.1],
      glass: 1,
      rough: 0.05,
      metal: 0.55,
      height: 0.5,
    });
    l.rect(0, 24, FULL, 84, { albedo: [0.32, 0.38, 0.4], rough: 0.08, metal: 0.4, height: 1.1 });
    l.rect(0, 82, FULL, 86, ALU);
    l.shade(0, 24, FULL, 64, 40, 0, 0.5);
    layers.push(l);
    yield;
  }
  // 6: roof, 8 x 8 m: gravel/concrete with joints.
  {
    const l = new Layer(7);
    l.rect(0, 0, FULL, FULL, {
      albedo: [0.4, 0.39, 0.37],
      rough: 0.95,
      metal: 0,
      height: 0.6,
      grain: 0.22,
    });
    for (const v of [0, 128]) {
      l.rect(v, 0, v + 3, FULL, { albedo: [0.26, 0.26, 0.25], rough: 0.9, metal: 0, height: 0.45 });
      l.rect(0, v, FULL, v + 3, { albedo: [0.26, 0.26, 0.25], rough: 0.9, metal: 0, height: 0.45 });
    }
    layers.push(l);
    yield;
  }
  // 7: mechanical louvres, 2 x 1 m.
  {
    const l = new Layer(8);
    for (let y = 0; y < FULL; y++) {
      const t = (y % 32) / 31;
      const g = 0.18 + 0.22 * t;
      l.rect(0, y, FULL, y + 1, {
        albedo: [g, g * 1.02, g * 1.04],
        rough: 0.5,
        metal: 0.55,
        height: t,
        cavity: 0.55 + 0.45 * t,
      });
    }
    for (const x of [0, 128])
      l.rect(x, 0, x + 6, FULL, { albedo: [0.32, 0.33, 0.34], rough: 0.45, metal: 0.6, height: 1 });
    layers.push(l);
    yield;
  }
  return layers;
}

let cachedFacadeBuffers: { a: Uint8Array; m: Uint8Array; n: Uint8Array } | null = null;

/**
 * Bake the facade arrays (albedo sRGB + glass mask, PBR data, normal). About
 * 16 ms in all; a generator that yields after every layer so the city build
 * never blocks the main thread for long (see `runIdleSteps`). Cached after the
 * first bake so environment switches and revisits reuse the exact pixels.
 */
export function* bakeFacadeAtlas(): Generator<
  undefined,
  { albedo: THREE.DataArrayTexture; data: THREE.DataArrayTexture; normal: THREE.DataArrayTexture },
  unknown
> {
  let a: Uint8Array;
  let m: Uint8Array;
  let n: Uint8Array;
  if (cachedFacadeBuffers) {
    ({ a, m, n } = cachedFacadeBuffers);
  } else {
    const layers = yield* bakeLayers();
    const size = TILE * TILE * 4 * LAYERS;
    a = new Uint8Array(size);
    m = new Uint8Array(size);
    n = new Uint8Array(size);
    const lut = new Uint8Array(4096);
    for (let i = 0; i < 4096; i++) {
      const v = i / 4095;
      lut[i] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
    }
    const srgb = (v: number) => lut[Math.max(0, Math.min(4095, Math.round(v * 4095)))];
    for (let k = 0; k < layers.length; k++) {
      const l = layers[k];
      const base = k * TILE * TILE * 4;
      for (let i = 0; i < TILE * TILE; i++) {
        const o = base + i * 4;
        a[o] = srgb(l.albedo[i * 3] * l.cavity[i]);
        a[o + 1] = srgb(l.albedo[i * 3 + 1] * l.cavity[i]);
        a[o + 2] = srgb(l.albedo[i * 3 + 2] * l.cavity[i]);
        a[o + 3] = Math.round(l.glass[i] * 255);
        m[o] = Math.round(l.rough[i] * 255);
        m[o + 1] = Math.round(l.metal[i] * 255);
        m[o + 2] = Math.round(l.cavity[i] * 255);
        m[o + 3] = Math.round(Math.min(1, l.height[i] / 1.2) * 255);
      }
      // Sobel of the (wrapping) height field -> tangent-space normal.
      const hf = l.height,
        M = TILE - 1;
      const strength = 2.2 * K;
      for (let y = 0; y < TILE; y++) {
        const up = ((y + 1) & M) * TILE,
          row = y * TILE,
          down = ((y - 1) & M) * TILE;
        for (let x = 0; x < TILE; x++) {
          const r = (x + 1) & M,
            lft = (x - 1) & M;
          const dx =
            hf[down + r] +
            2 * hf[row + r] +
            hf[up + r] -
            (hf[down + lft] + 2 * hf[row + lft] + hf[up + lft]);
          const dy =
            hf[up + lft] +
            2 * hf[up + x] +
            hf[up + r] -
            (hf[down + lft] + 2 * hf[down + x] + hf[down + r]);
          let nx = -dx * strength,
            ny = -dy * strength;
          const len = Math.hypot(nx, ny, 1);
          nx /= len;
          ny /= len;
          const o = base + (y * TILE + x) * 4;
          n[o] = Math.round((nx * 0.5 + 0.5) * 255);
          n[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
          n[o + 2] = Math.round((1 / len) * 255);
          n[o + 3] = 255;
        }
      }
      yield;
    }
    cachedFacadeBuffers = { a, m, n };
  }
  const make = (data: Uint8Array, color: boolean) => {
    const texture = new THREE.DataArrayTexture(data, TILE, TILE, LAYERS);
    texture.format = THREE.RGBAFormat;
    texture.type = THREE.UnsignedByteType;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.needsUpdate = true;
    return texture;
  };
  return { albedo: make(a, true), data: make(m, false), normal: make(n, false) };
}

// ---------------------------------------------------------------------------
// Facade material
// ---------------------------------------------------------------------------

const FACADE_VERTEX_PARS = /* glsl */ `
attribute vec3 aMetric;
attribute vec4 aFace;
attribute float aTier;
attribute vec4 aInfo;
varying vec2 vFacadeUV;
varying vec4 vFacade;
varying vec4 vInfo;
varying vec3 vTanV;
`;

const FACADE_VERTEX = /* glsl */ `
#include <begin_vertex>
vec3 cityScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
transformed += aMetric / cityScale;
vec3 pm = transformed * cityScale;
vec2 tu = normalize(vec2(normal.z, -normal.x) + vec2(1e-5, 0.0));
vec2 tm = tu * cityScale.xz;
float tl = max(length(tm), 1e-4);
float faceW = aFace.z * tl;
if (aFace.w > 0.5 && aFace.w < 1.5) {
  vFacadeUV = pm.xz + instanceMatrix[3].xz * 0.37;
} else {
  vFacadeUV = vec2(dot(pm.xz - aFace.xy * cityScale.xz, tm / tl) + 0.5 * faceW, pm.y + instanceMatrix[3].y);
}
vFacade = vec4(aFace.w, faceW, pm.y - aTier * cityScale.y, pm.y + instanceMatrix[3].y);
vInfo = aInfo;
vTanV = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * vec3(tu.x, 0.0, tu.y));
`;

const FACADE_FRAGMENT_PARS = /* glsl */ `
uniform highp sampler2DArray cityAtlasA, cityAtlasM, cityAtlasN;
uniform float cityLit, cityEmit, cityWet, cityNight, cityDetail;
varying vec2 vFacadeUV;
varying vec4 vFacade;
varying vec4 vInfo;
varying vec3 vTanV;
const vec2 FACADE_CELL[6] = vec2[6](${FACADE_CELL.map(([w, h]) => `vec2(${w.toFixed(2)}, ${h.toFixed(2)})`).join(", ")});
const vec3 FACADE_ACCENT[4] = vec3[4](vec3(0.0), vec3(0.15, 0.85, 1.0), vec3(1.0, 0.22, 0.55), vec3(1.0, 0.62, 0.25));
float cityHash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float cityNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cityHash(i), cityHash(i + vec2(1.0, 0.0)), f.x), mix(cityHash(i + vec2(0.0, 1.0)), cityHash(i + 1.0), f.x), f.y);
}
`;

// Runs in place of map_fragment: albedo, roughness, metalness, emission and a
// detail normal for this fragment, from the atlas and per-window hashes.
const FACADE_FRAGMENT = /* glsl */ `
float kind = vFacade.x;
int packedStyle = int(vInfo.x + 0.5);
int style = packedStyle - (packedStyle / 8) * 8;
int accent = packedStyle / 8;
float seed = vInfo.y, tint = vInfo.z, ratio = vInfo.w;
vec3 fAlbedo; float fRough, fMetal, fGlass = 0.0, fEnvOcc = 1.0;
vec3 fEmit = vec3(0.0);
vec2 fNormal = vec2(0.0);
vec2 cellSize = FACADE_CELL[style];
float u = vFacadeUV.x - 0.5 * mod(vFacade.y, cellSize.x);
vec2 cell = vec2(u, vFacadeUV.y) / cellSize;
float footprint = max(length(dFdx(cell)), length(dFdy(cell)));
float fade = smoothstep(0.22, 0.75, footprint);
vec3 tintShift = mix(vec3(0.84, 0.96, 1.1), vec3(1.12, 1.0, 0.84), tint) * (0.75 + 0.5 * fract(tint * 7.31));
if (kind < 0.5) {
  vec3 uvw = vec3(cell, float(style));
  vec4 A = texture(cityAtlasA, uvw);
  vec4 M = texture(cityAtlasM, uvw);
  fNormal = texture(cityAtlasN, uvw).xy * 2.0 - 1.0;
  fGlass = A.a;
  vec2 id = floor(cell);
  vec2 f = fract(cell);
  float office = cityHash(vec2(floor(u / 9.0), id.y) + seed * 97.3);
  float pane = cityHash(id + seed * 41.7);
  // Interior seen through the glass by day: darker/lighter offices, blinds.
  float interior = mix(mix(0.45, 1.35, office), 0.9, fade);
  float blind = step(0.62, pane) * step(1.0 - (0.25 + 0.6 * fract(pane * 13.7)), f.y);
  blind = mix(blind, 0.14, fade) * fGlass;
  fAlbedo = A.rgb * mix(vec3(1.0), tintShift, 0.5 + 0.5 * fGlass);
  fAlbedo = mix(fAlbedo, fAlbedo * interior, fGlass * (1.0 - blind));
  fAlbedo = mix(fAlbedo, vec3(0.5, 0.49, 0.46), blind * 0.85);
  fRough = mix(M.r, 0.5, blind);
  fMetal = mix(M.g, 0.05, blind);
  // Lit offices: thresholds clustered per office so floors light in groups.
  // Close to the camera fewer offices are lit (a near tower is a few lit
  // floors, not a lit grid); far away the share returns to the tower's own.
  float threshold = office * 0.78 + pane * 0.22;
  float nearShare = mix(0.62, 1.0, smoothstep(220.0, 1600.0, length(vViewPosition)));
  float level0 = cityLit * ratio * nearShare;
  float lit = smoothstep(threshold - 0.035, threshold + 0.035, level0);
  // Far away single windows merge, then whole offices; once a floor is under
  // ~1 px the lit share is averaged, so nothing smaller than a pixel can
  // twinkle while flying (Low renders at DPR 1 without MSAA).
  float officeFade = smoothstep(0.45, 1.1, max(footprint * cellSize.x / 9.0, footprint));
  lit = mix(lit, smoothstep(office - 0.05, office + 0.05, level0), fade);
  // Averaged share, varied by large lit / dark patches that also fade out
  // before they get small enough to alias.
  float patchSize = footprint * cellSize.y / 40.0;
  float patchLit = cityNoise(vec2(vFacadeUV.x / 60.0 + seed * 13.0, vFacadeUV.y / 40.0));
  float average = level0 * mix(1.0, 0.35 + 1.3 * patchLit, 1.0 - smoothstep(0.2, 0.5, patchSize));
  lit = mix(lit, average, officeFade);
  // Warm, varied lamps (2700-3500 K, a few cool-white offices); per-office
  // brightness varies little, so lit and unlit floors are not hard contrast.
  float warmth = cityHash(vec2(floor(u / 9.0) + 3.1, id.y + seed * 13.0));
  vec3 lamp = warmth < 0.45 ? vec3(1.0, 0.64, 0.36) : warmth < 0.78 ? vec3(1.0, 0.75, 0.5) : warmth < 0.93 ? vec3(1.0, 0.86, 0.68) : vec3(0.8, 0.88, 1.0);
  lamp = mix(lamp, vec3(1.0, 0.74, 0.5), fade);
  float ceiling = mix(0.6 + 0.4 * smoothstep(0.25, 0.95, f.y), 0.8, fade);
  float level = mix(0.62 + 0.38 * cityHash(id.yx + seed * 7.1), 0.8, fade);
  fEmit = lamp * (fGlass * lit * ceiling * level * (1.0 - blind * 0.55)) * cityEmit * 0.85 * mix(1.0, 0.8, officeFade);
  // Unlit offices keep a faint warm interior glow at night (less contrast).
  fEmit += vec3(1.0, 0.7, 0.45) * fGlass * (1.0 - lit) * cityEmit * cityNight * 0.035;
  // Glass reflects its neighbours, not only sky: low floors and patches
  // mirroring other towers reflect less of the environment.
  // Project the reflected ray onto an opposite street frontage. Parallax reveals
  // sky above its irregular roofline and small reflected offices below it.
  vec3 up = mat3(viewMatrix) * vec3(0., 1., 0.);
  vec3 tangent = normalize(vTanV), face = normalize(cross(tangent, up));
  vec3 sight = normalize(vViewPosition);
  vec3 bounce = reflect(-sight, face);
  float acrossStreet = (42.0 + 55.0 * tint) / max(.25, abs(dot(bounce, face)));
  vec2 mirror = vFacadeUV + acrossStreet * vec2(dot(bounce, tangent), dot(bounce, up));
  float block = floor(mirror.x / 47.0) + floor(seed * 83.0);
  float skyline = 30.0 + 240.0 * cityHash(vec2(block, .73));
  float softness = 3.0 + min(26.0, footprint * 6.0);
  float opposite = 1.0 - smoothstep(skyline - softness, skyline + softness, mirror.y);
  float grazing = pow(1.0 - abs(dot(sight, face)), 3.0);
  fEnvOcc = mix(1.0, mix(1.06, .28, opposite), fGlass);
  vec2 reflectedBay = mirror / vec2(6.8, 4.0);
  float occupied = cityHash(floor(reflectedBay) + block);
  vec2 frame = abs(fract(reflectedBay) - .5);
  float litPane = step(.75, occupied) * (1.0 - smoothstep(.30, .47, max(frame.x, frame.y)));
  float blur = smoothstep(.18, .65, max(length(dFdx(reflectedBay)), length(dFdy(reflectedBay))));
  fEmit += vec3(.59,.40,.23) * mix(litPane, .12, blur) * opposite * fGlass
    * cityNight * (.20 + .42 * grazing) * (1.0 - blind);
  // Each pane is set at a slightly different angle: reflections break per pane.
  vec2 tilt = (vec2(pane, fract(pane * 7.77)) - 0.5) * 0.05 * fGlass * (1.0 - fade);
  fNormal = (fNormal + tilt) * cityDetail;
  // LED accents (the city's cyberpunk hint): strips up the corners of some
  // towers, and thin bands every 48 m on the pink ones. At least ~1 px wide at
  // any distance, with the energy kept constant, so they neither vanish nor
  // shimmer far away; a faint glow by day, full at night.
  if (accent > 0) {
    float metres = footprint * cellSize.x;
    float ledW = max(0.45, 1.3 * metres);
    float energy = 0.45 / ledW;
    float edge = min(vFacadeUV.x, vFacade.y - vFacadeUV.x);
    float led = 1.0 - smoothstep(ledW * 0.55, ledW * 1.3, edge);
    if (accent == 2) {
      float bandW = max(0.35, 1.2 * footprint * cellSize.y);
      led = max(led, (1.0 - smoothstep(bandW * 0.5, bandW, abs(mod(vFacade.w, 48.0) - 24.0))) * 0.4 * min(1.0, 0.35 / bandW * 1.6));
    }
    fEmit += FACADE_ACCENT[accent] * led * energy * (0.1 + 0.9 * cityNight) * 1.7;
  }
} else if (kind < 1.5) {
  vec3 uvw = vec3(vFacadeUV / 8.0, 6.0);
  vec4 A = texture(cityAtlasA, uvw);
  vec4 M = texture(cityAtlasM, uvw);
  fAlbedo = A.rgb * (0.8 + 0.4 * fract(seed * 5.3));
  fRough = M.r; fMetal = M.g;
} else if (kind < 2.5) {
  // Fins and frames: painted aluminium.
  fAlbedo = vec3(0.72, 0.73, 0.72) * (0.85 + 0.3 * tint);
  fRough = 0.42; fMetal = 0.3;
} else if (kind < 3.5) {
  vec3 uvw = vec3(vFacadeUV.x / 2.0, vFacadeUV.y, 7.0);
  vec4 A = texture(cityAtlasA, uvw);
  vec4 M = texture(cityAtlasM, uvw);
  fNormal = (texture(cityAtlasN, uvw).xy * 2.0 - 1.0) * cityDetail;
  fAlbedo = A.rgb; fRough = M.r; fMetal = M.g;
} else {
  // Parapet coping; crown LEDs on accent towers at night.
  fAlbedo = vec3(0.6, 0.6, 0.58) * tintShift;
  fRough = 0.7; fMetal = 0.1;
  if (accent > 0) fEmit += FACADE_ACCENT[accent] * (0.08 + 0.92 * cityNight) * 1.6;
}
// Fake ambient occlusion: contact with the ground and with the roof below a
// setback, plus some sky occlusion low in the street canyon.
float contact = mix(0.5, 1.0, smoothstep(0.0, 16.0, vFacade.z));
float canyon = mix(0.66, 1.0, smoothstep(0.0, 140.0, vFacade.w));
fAlbedo *= contact * canyon;
// Rain: porous surfaces darken; everything gets glossier.
float porous = 1.0 - max(fGlass, fMetal);
fAlbedo *= 1.0 - cityWet * 0.32 * porous;
fRough = mix(fRough, fRough * 0.42, cityWet);
diffuseColor.rgb *= fAlbedo;
`;

/** The single facade material shared by every tower prefab. */
export function createFacadeMaterial(uniforms: DistrictUniforms) {
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  material.name = "CityFacade";
  chain(material, "facade1", (shader) => {
    applyWrap(shader, uniforms);
    for (const key of [
      "cityAtlasA",
      "cityAtlasM",
      "cityAtlasN",
      "cityLit",
      "cityEmit",
      "cityWet",
      "cityNight",
      "cityDetail",
    ] as const) {
      shader.uniforms[key] = uniforms[key];
    }
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${FACADE_VERTEX_PARS}`)
      .replace("#include <begin_vertex>", FACADE_VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FACADE_FRAGMENT_PARS}`)
      .replace("#include <map_fragment>", FACADE_FRAGMENT)
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = clamp(fRough, 0.03, 1.0);",
      )
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = fMetal;")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        if (abs(fNormal.x) + abs(fNormal.y) > 0.0) {
          vec3 bitV = normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));
          normal = normalize(normal + vTanV * fNormal.x + bitV * fNormal.y);
        }`,
      )
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = fEmit;")
      .replace(
        "#include <lights_fragment_end>",
        "#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= fEnvOcc;",
      );
  });
  return material;
}

// ---------------------------------------------------------------------------
// Prefab geometry
// ---------------------------------------------------------------------------

/** Vertex in unit space (x, z in -0.5..0.5) plus an offset in metres. */
export type Pt = [x: number, z: number, mx?: number, mz?: number];

export const FACE = { facade: 0, roof: 1, fin: 2, louvre: 3, parapet: 4 } as const;

/** Builds flat-shaded prefab geometry with the facade attributes. */
export class PrefabBuilder {
  private position: number[] = [];
  private normal: number[] = [];
  private metric: number[] = [];
  private face: number[] = [];
  private tierBase: number[] = [];

  private vertex(
    x: number,
    y: number,
    z: number,
    mx: number,
    my: number,
    mz: number,
    n: number[],
    f: number[],
    tier: number,
  ) {
    this.position.push(x, y, z);
    this.metric.push(mx, my, mz);
    this.normal.push(n[0], n[1], n[2]);
    this.face.push(f[0], f[1], f[2], f[3]);
    this.tierBase.push(tier);
  }

  /**
   * Side walls between polygon `bottom` at unit height y0 (+dy0 m) and `top` at
   * y1 (+dy1 m). Polygons are listed in the same order, either winding.
   */
  walls(
    bottom: Pt[],
    top: Pt[],
    y0: number,
    y1: number,
    kind: number,
    dy0 = 0,
    dy1 = 0,
    tierBase = y0,
  ) {
    const count = bottom.length;
    let cx = 0,
      cz = 0;
    for (const p of bottom) {
      cx += p[0];
      cz += p[1];
    }
    cx /= count;
    cz /= count;
    for (let i = 0; i < count; i++) {
      const a = bottom[i],
        b = bottom[(i + 1) % count],
        c = top[(i + 1) % count],
        d = top[i];
      // Unit-space face normal (the instance transform scales it correctly),
      // oriented away from the centroid. Tapered walls lean, so it tilts up.
      const ux = b[0] - a[0],
        uz = b[1] - a[1];
      const len = Math.hypot(ux, uz) || 1;
      const vy = y1 - y0 > 1e-6 ? y1 - y0 : 1;
      const vx = y1 - y0 > 1e-6 ? d[0] - a[0] : 0,
        vz = y1 - y0 > 1e-6 ? d[1] - a[1] : 0;
      let nx = -uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy;
      const mx = (a[0] + b[0]) / 2 - cx,
        mz = (a[1] + b[1]) / 2 - cz;
      if (nx * mx + nz * mz < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const nl = Math.hypot(nx, ny, nz) || 1;
      const n = [nx / nl, ny / nl, nz / nl];
      const f = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, len, kind];
      const quad: [Pt, number, number][] = [
        [a, y0, dy0],
        [b, y0, dy0],
        [c, y1, dy1],
        [d, y1, dy1],
      ];
      // Winding: (b - a) x up must point along n.
      // For a vertical quad, cross((ux,0,uz), (0,1,0)) = (-uz, 0, ux).
      const forward = -uz * n[0] + ux * n[2] > 0;
      const order = forward ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const k of order) {
        const [p, y, dy] = quad[k];
        this.vertex(p[0], y, p[1], p[2] ?? 0, dy, p[3] ?? 0, n, f, tierBase);
      }
    }
  }

  /** Convex cap facing up (roof) at unit height y (+dy m). */
  cap(poly: Pt[], y: number, dy = 0, kind: number = FACE.roof) {
    const n = [0, 1, 0],
      f = [0, 0, 0, kind];
    for (let i = 1; i < poly.length - 1; i++) {
      const tri = [poly[0], poly[i], poly[i + 1]];
      // Counter-clockwise seen from above: (p1-p0) x (p2-p0) has +y.
      const cy =
        (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]) -
        (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]);
      const order = cy > 0 ? [0, 1, 2] : [0, 2, 1];
      for (const k of order) {
        const p = tri[k];
        this.vertex(p[0], y, p[1], p[2] ?? 0, dy, p[3] ?? 0, n, f, y);
      }
    }
  }

  /** A tier: walls + parapet + roof cap. */
  tier(
    poly: Pt[],
    y0: number,
    y1: number,
    kind: number = FACE.facade,
    parapet = 1.4,
    tierBase = y0,
  ) {
    this.walls(poly, poly, y0, y1, kind, 0, 0, tierBase);
    if (parapet > 0) this.walls(poly, poly, y1, y1, FACE.parapet, 0, parapet, y1);
    this.cap(poly, y1, 0);
  }

  /** Box of metric height on top of a unit height (penthouses, crowns). */
  block(poly: Pt[], y: number, dy0: number, dy1: number, kind: number) {
    this.walls(poly, poly, y, y, kind, dy0, dy1, y);
    this.cap(poly, y, dy1);
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute("aMetric", new THREE.Float32BufferAttribute(this.metric, 3));
    geometry.setAttribute("aFace", new THREE.Float32BufferAttribute(this.face, 4));
    geometry.setAttribute("aTier", new THREE.Float32BufferAttribute(this.tierBase, 1));
    return geometry;
  }
}

export const rect = (x0: number, z0: number, x1: number, z1: number): Pt[] => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];
export const chamfer = (half: number, c: number, ox = 0, oz = 0): Pt[] => [
  [ox - half + c, oz - half],
  [ox + half - c, oz - half],
  [ox + half, oz - half + c],
  [ox + half, oz + half - c],
  [ox + half - c, oz + half],
  [ox - half + c, oz + half],
  [ox - half, oz + half - c],
  [ox - half, oz - half + c],
];
export const ngon = (sides: number, r: number, phase = 0): Pt[] =>
  Array.from({ length: sides }, (_, i) => {
    const a = phase + (i / sides) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r] as Pt;
  });
