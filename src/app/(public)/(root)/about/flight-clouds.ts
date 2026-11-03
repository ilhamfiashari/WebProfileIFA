import * as THREE from "three";
import { ATMOSPHERE_GLSL, type AtmosphereUniforms } from "./atmosphere-shaders";

/**
 * Lit cumulus impostors. Eight cloud shapes are baked once on the GPU into a
 * 1024x512 atlas (normal, thickness, alpha), so nothing is downloaded. Each
 * cloud is an upright billboard in world space: towers occlude it, the haze
 * fogs it by its real distance and height, and the shader lights it from the
 * current sun (wrap diffuse, silver lining when backlit, darker bases).
 *
 * Why impostors on every tier rather than a raymarched layer on High: the
 * render tier adapts at runtime, and the same clouds must not change shape
 * when it does; impostors are depth-correct against the skyline without a
 * depth-aware upsample; and the whole field is one draw call with a few
 * texture fetches per covered pixel.
 */
const COUNT = 46;
const RANGE = { x: 15000, near: 2500, far: 34000 };
const TILES = { cols: 4, rows: 2 };

const GENERATOR = /* glsl */ `
varying vec2 vUv;
float hash(vec2 p) { vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.07 + 5.1; a *= 0.5; } return v; }
// Dome thickness of one cloud: a row of puffs on a flat base, a taller
// second tier for the towering variants, eroded by noise.
float shape(vec2 uv, float seed) {
  float tower = step(3.5, seed) * step(seed, 5.5);
  float flat_ = step(5.5, seed);
  float base = 0.2 + flat_ * 0.12;
  float h = 0.0;
  for (int k = 0; k < 9; k++) {
    float fk = float(k);
    float x = 0.14 + 0.72 * fk / 8.0 + (hash(vec2(fk, seed)) - 0.5) * 0.06;
    float middle = sin(3.14159 * (x - 0.1) / 0.8);
    float r = (0.1 + 0.13 * middle * (1.0 - flat_ * 0.55)) * (0.75 + 0.5 * hash(vec2(seed, fk + 3.0)));
    float y = base + r * 0.55 + tower * middle * middle * 0.2 * hash(vec2(fk + 9.0, seed));
    float d = length((uv - vec2(x, y)) * vec2(1.0, 1.0 + flat_ * 0.8));
    h = max(h, sqrt(max(0.0, r * r - d * d)) / 0.23);
  }
  if (tower > 0.5) {
    for (int k = 0; k < 4; k++) {
      float fk = float(k);
      float x = 0.36 + 0.28 * fk / 3.0 + (hash(vec2(fk + 20.0, seed)) - 0.5) * 0.05;
      float r = 0.1 + 0.05 * hash(vec2(seed, fk + 30.0));
      float d = length(uv - vec2(x, 0.5 + 0.12 * hash(vec2(fk, seed + 7.0)) + r * 0.4));
      h = max(h, sqrt(max(0.0, r * r - d * d)) / 0.2);
    }
  }
  h *= smoothstep(base - 0.03, base + 0.05, uv.y);
  float erosion = fbm(uv * 11.0 + seed * 17.0);
  h = h - (1.0 - h) * 0.0 - erosion * 0.22 + 0.06;
  h += (fbm(uv * 26.0 + seed * 3.0) - 0.5) * 0.08 * smoothstep(0.0, 0.3, h);
  return clamp(h, 0.0, 1.0) * smoothstep(0.0, 0.08, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
}
void main() {
  vec2 cell = floor(vUv * vec2(${TILES.cols}.0, ${TILES.rows}.0));
  vec2 uv = fract(vUv * vec2(${TILES.cols}.0, ${TILES.rows}.0));
  float seed = cell.y * ${TILES.cols}.0 + cell.x;
  float e = 1.5 / 256.0;
  float h = shape(uv, seed);
  float hx = shape(uv + vec2(e, 0.0), seed) - shape(uv - vec2(e, 0.0), seed);
  float hy = shape(uv + vec2(0.0, e), seed) - shape(uv - vec2(0.0, e), seed);
  vec3 n = normalize(vec3(-hx * 9.0, -hy * 9.0, 1.0));
  float alpha = smoothstep(0.0, 0.12, h);
  gl_FragColor = vec4(n.xy * 0.5 + 0.5, h, alpha);
}`;

const VERTEX = /* glsl */ `
attribute vec3 iPos;
attribute vec4 iData; // width, height, tile, alpha
varying vec2 vUv;
varying vec2 vLocal;
varying float vAlpha;
varying vec3 vRel, vRight, vToCamera;
void main() {
  vec3 toCamera = cameraPosition - iPos;
  toCamera.y = 0.0;
  toCamera = normalize(toCamera);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCamera));
  vec3 world = iPos + right * position.x * iData.x + vec3(0.0, position.y * iData.y, 0.0);
  float tile = iData.z;
  vec2 cell = vec2(mod(tile, ${TILES.cols}.0), floor(tile / ${TILES.cols}.0));
  vLocal = position.xy + 0.5;
  vUv = (cell + vLocal) / vec2(${TILES.cols}.0, ${TILES.rows}.0);
  vAlpha = iData.w;
  vRel = world - cameraPosition;
  vRight = right;
  vToCamera = toCamera;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform sampler2D atlas;
varying vec2 vUv;
varying vec2 vLocal;
varying float vAlpha;
varying vec3 vRel, vRight, vToCamera;
${ATMOSPHERE_GLSL}
void main() {
  vec4 t = texture2D(atlas, vUv);
  float alpha = t.a * vAlpha;
  if (alpha < 0.004) discard;
  vec2 nxy = t.rg * 2.0 - 1.0;
  vec3 n = normalize(vRight * nxy.x + vec3(0.0, 1.0, 0.0) * nxy.y + vToCamera * max(0.25, 1.0 - dot(nxy, nxy)));
  float ndl = dot(n, atmoSunDir);
  float lit = clamp(ndl * 0.55 + 0.45, 0.0, 1.0) * smoothstep(-0.12, 0.06, atmoSunDir.y);
  // Bases are shaded by the cloud above them.
  float base = smoothstep(0.18, 0.6, vLocal.y);
  vec3 color = mix(atmoCloudShade, atmoCloudLit, lit * mix(0.35, 1.0, base));
  color *= mix(0.72, 1.0, base);
  // Backlit: thin edges glow (forward scattering) when the sun is behind it.
  vec3 view = normalize(vRel);
  float behind = pow(max(dot(view, atmoSunDir), 0.0), 4.0);
  color += atmoSunColor * 0.1 * behind * pow(1.0 - t.b, 2.0);
  color += vec3(0.6, 0.66, 0.85) * atmoFlash.w * pow(max(dot(view, atmoFlash.xyz), 0.0), 2.0) * 0.8;
  float dist = length(vRel);
  float haze = 1.0 - exp(-atmoOptical(atmoEyeHeight, vRel.y, dist));
  color = mix(color, atmoFogColor(view), haze);
  gl_FragColor = vec4(color, alpha * (1.0 - haze * 0.35));
}`;

type Cloud = {
  x: number;
  z: number;
  y: number;
  width: number;
  height: number;
  tile: number;
  threshold: number;
};

const hash = (n: number) => {
  const x = Math.sin(n * 91.7 + 47.3) * 43758.5453;
  return x - Math.floor(x);
};

export function createCloudLayer(renderer: THREE.WebGLRenderer, uniforms: AtmosphereUniforms) {
  // Bake the atlas once (and again after a context restore).
  const atlas = new THREE.WebGLRenderTarget(1024, 512, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  });
  const generator = new THREE.ShaderMaterial({
    vertexShader:
      "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: GENERATOR,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), generator);
  const bakeScene = new THREE.Scene();
  bakeScene.add(quad);
  const bakeCamera = new THREE.OrthographicCamera();
  /** Render the atlas. Run again after a WebGL context restore, which loses
   * render-target contents (the generator is kept for that, ~1 program). */
  const rebake = () => {
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(atlas);
    renderer.render(bakeScene, bakeCamera);
    renderer.setRenderTarget(previous);
  };
  rebake();

  const clouds: Cloud[] = Array.from({ length: COUNT }, (_, i) => {
    const width = 900 + hash(i + 3) * 1900;
    const tile = Math.floor(hash(i + 11) * 8);
    const flat = tile >= 6;
    return {
      // Denser toward the corridor axis, where the sky is visible between towers.
      x: Math.sign(hash(i + 1) - 0.5) * Math.abs(hash(i + 1) * 2 - 1) ** 1.7 * RANGE.x,
      z: hash(i + 2) * (RANGE.far + RANGE.near),
      y: 1150 + hash(i + 5) * 1100,
      width: width * (flat ? 1.5 : 1),
      height: width * (flat ? 0.38 : 0.62 + hash(i + 7) * 0.2),
      tile,
      threshold: hash(i + 13),
    };
  });
  const geometry = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  geometry.index = plane.index;
  geometry.setAttribute("position", plane.getAttribute("position"));
  const positions = new Float32Array(COUNT * 3);
  const data = new Float32Array(COUNT * 4);
  const iPos = new THREE.InstancedBufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  const iData = new THREE.InstancedBufferAttribute(data, 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("iPos", iPos);
  geometry.setAttribute("iData", iData);
  geometry.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    name: "CloudImpostors",
    uniforms: {
      ...(uniforms as unknown as Record<string, THREE.IUniform>),
      atlas: { value: atlas.texture },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;

  // Draw order: far to near; reused every frame (no allocation).
  const order = Int16Array.from({ length: COUNT }, (_, i) => i);
  const depth = new Float32Array(COUNT);
  const alpha = new Float32Array(COUNT);
  const cx = new Float32Array(COUNT);

  /** `travel` = metres flown along the corridor; `drift` = wind drift (m). */
  const update = (travel: number, drift: number, cumulus: number, storm: number) => {
    const span = RANGE.far + RANGE.near;
    for (let i = 0; i < COUNT; i++) {
      const c = clouds[i];
      const z = -((((c.z + travel) % span) + span) % span) + RANGE.near;
      const x =
        ((((c.x + drift + RANGE.x) % (2 * RANGE.x)) + 2 * RANGE.x) % (2 * RANGE.x)) - RANGE.x;
      const fade =
        Math.min(1, Math.max(0, (z + RANGE.far) / 7000)) *
        Math.min(1, Math.max(0, (RANGE.near - 1200 - z) / 2500));
      const edge = Math.min(1, Math.max(0, (RANGE.x - Math.abs(x)) / 2500));
      const amount = Math.min(1, Math.max(0, (cumulus - c.threshold * 0.92) / 0.14));
      depth[i] = z;
      cx[i] = x;
      alpha[i] = fade * edge * amount;
    }
    // Insertion sort by depth (far first): the order changes rarely.
    for (let i = 1; i < COUNT; i++) {
      const value = order[i];
      let j = i - 1;
      while (j >= 0 && depth[order[j]] > depth[value]) {
        order[j + 1] = order[j];
        j--;
      }
      order[j + 1] = value;
    }
    let n = 0;
    for (let k = 0; k < COUNT; k++) {
      const i = order[k];
      if (alpha[i] <= 0.002) continue;
      const c = clouds[i];
      const grow = 1 + storm * (c.tile >= 4 && c.tile < 6 ? 0.7 : 0.25);
      const height = c.height * grow;
      positions[n * 3] = cx[i];
      positions[n * 3 + 1] = c.y + height * 0.5 - c.height * 0.2;
      positions[n * 3 + 2] = depth[i];
      data[n * 4] = c.width * (1 + storm * 0.2);
      data[n * 4 + 1] = height;
      data[n * 4 + 2] = c.tile;
      data[n * 4 + 3] = alpha[i];
      n++;
    }
    geometry.instanceCount = n;
    iPos.needsUpdate = true;
    iData.needsUpdate = true;
  };

  const dispose = () => {
    geometry.dispose();
    plane.dispose();
    material.dispose();
    atlas.dispose();
    quad.geometry.dispose();
    generator.dispose();
  };
  return { mesh, update, rebake, dispose };
}
