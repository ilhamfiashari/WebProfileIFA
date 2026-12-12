import * as THREE from "three";

/**
 * GPU rain and snow around the camera, plus the storm's lightning bolt.
 *
 * Every drop lives in a camera-relative box; one integrated offset (wind, fall
 * and the aircraft's own motion) slides the whole field, so no per-drop work
 * happens on the CPU. Rain is drawn as thin screen-width ribbons along the
 * drop's velocity relative to the camera, so streaks lean with the wind and
 * converge toward the flight direction when flying fast. The field is on its
 * own layer and is left out of the canal reflection.
 */
const MAX_DROPS = 4200;
export const PRECIPITATION_LAYER = 1;

const VERTEX = /* glsl */ `
attribute vec2 corner;
attribute vec4 seed;
uniform vec3 box, offset, streak;
uniform vec2 resolution;
uniform float width, snow, time;
varying float vAlong, vAcross, vFade;
void main() {
  vec3 p = mod(seed.xyz * box + offset, box) - box * 0.5;
  // Snowflakes sway on their way down.
  p.x += snow * sin(time * (0.7 + seed.w) + seed.w * 40.0) * 0.6;
  vec3 head = cameraPosition + p;
  vec3 tail = head - streak * (0.65 + 0.7 * seed.w);
  vec4 a = projectionMatrix * viewMatrix * vec4(tail, 1.0);
  vec4 b = projectionMatrix * viewMatrix * vec4(head, 1.0);
  float dist = length(p);
  vFade = smoothstep(1.5, 5.0, dist) * (1.0 - smoothstep(box.z * 0.32, box.z * 0.5, dist)) * (0.55 + 0.45 * seed.w);
  if (a.w < 0.5 || b.w < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vFade = 0.0; return; }
  vec2 sa = a.xy / a.w * resolution, sb = b.xy / b.w * resolution;
  vec2 d = sb - sa;
  float len = length(d);
  vec2 dir = len > 1e-3 ? d / len : vec2(0.0, 1.0);
  vec2 normal = vec2(-dir.y, dir.x);
  vec4 c = mix(a, b, corner.y);
  // Flakes are round dots; drops at least one pixel wide.
  float w = mix(width, width * 3.2 + 4.5 * seed.w, snow);
  c.xy += normal * corner.x * w / resolution * c.w;
  c.xy -= dir * snow * (corner.y - 0.5) * w * 0.6 / resolution * c.w;
  vAlong = corner.y;
  vAcross = corner.x * 2.0;
  gl_Position = c;
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 color;
uniform float opacity, snow;
varying float vAlong, vAcross, vFade;
void main() {
  float across = 1.0 - abs(vAcross);
  float shape = mix(smoothstep(0.0, 0.6, across) * (0.35 + 0.65 * vAlong),
    smoothstep(0.0, 0.7, 1.0 - length(vec2(vAcross, vAlong * 2.0 - 1.0))), snow);
  float alpha = shape * vFade * opacity;
  if (alpha < 0.003) discard;
  gl_FragColor = vec4(color, alpha);
}`;

const hash = (n: number) => {
  const x = Math.sin(n * 12.9898 + 4.1414) * 43758.5453;
  return x - Math.floor(x);
};

export function createPrecipitation() {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute(
    "corner",
    new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0.5, 0, 0.5, 1, -0.5, 1]), 2),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  // Unused by the shader, but three needs a position attribute to draw.
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
  const seeds = new Float32Array(MAX_DROPS * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = hash(i + 1);
  geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = 0;
  const uniforms = {
    box: { value: new THREE.Vector3(90, 60, 140) },
    offset: { value: new THREE.Vector3() },
    streak: { value: new THREE.Vector3(0, -1, 0) },
    resolution: { value: new THREE.Vector2(1, 1) },
    width: { value: 1.2 },
    snow: { value: 0 },
    time: { value: 0 },
    color: { value: new THREE.Color(0.7, 0.75, 0.8) },
    opacity: { value: 0.3 },
  };
  const material = new THREE.ShaderMaterial({
    name: "Precipitation",
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    // The ribbon's winding follows the streak direction on screen.
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.layers.set(PRECIPITATION_LAYER);
  mesh.visible = false;

  const velocity = new THREE.Vector3();
  const grey = new THREE.Color(0.62, 0.65, 0.68);
  let baseWidth = 1.1;
  /**
   * `amount` 0..1, `snow` 0/1, `forward` = the scene's speed toward the
   * camera (m/s), `wind` m/s across the corridor, `quality` 0.5..1 by tier.
   */
  const update = (
    dt: number,
    time: number,
    amount: number,
    snowAmount: number,
    forward: number,
    wind: number,
    quality: number,
    light: THREE.Color,
  ) => {
    const isSnow = snowAmount > 0.5;
    // Drop size follows the rain rate, so the kinds read apart: drizzle is a
    // dense veil of fine, slow, short and pale drops; rain has long, fast
    // streaks; a storm the longest and fastest, driven by its wind.
    const size = Math.min(1, Math.max(0, (amount - 0.1) / 0.85));
    const density = isSnow ? 0.8 : 0.55 + 0.45 * size;
    // amount * 8 only eases the field in and out while the weather changes.
    const count = Math.round(MAX_DROPS * Math.min(1, amount * 8) * density * quality);
    mesh.visible = count > 8;
    geometry.instanceCount = count;
    if (!mesh.visible) return;
    const fall = isSnow ? 1.2 : 3.5 + 7.5 * size;
    // Perceived motion: the aircraft's own speed is softened so the streaks
    // suggest speed without a hyperspace effect.
    const ahead = Math.min(forward, 600) * (isSnow ? 0.035 : 0.03);
    velocity.set(wind * (isSnow ? 0.6 : 0.8), -fall, ahead);
    uniforms.offset.value.addScaledVector(velocity, dt);
    const box = uniforms.box.value;
    uniforms.offset.value.set(
      uniforms.offset.value.x % (box.x * 64),
      uniforms.offset.value.y % (box.y * 64),
      uniforms.offset.value.z % (box.z * 64),
    );
    const shutter = isSnow ? 0.03 : 0.05 + 0.05 * size;
    uniforms.streak.value.copy(velocity).multiplyScalar(shutter);
    if (!isSnow) uniforms.streak.value.clampLength(0.18 + 0.5 * size, 0.55 + 2.4 * size);
    uniforms.snow.value = isSnow ? 1 : 0;
    uniforms.time.value = time;
    uniforms.width.value = baseWidth * (isSnow ? 1.15 : 0.85 + 0.6 * size);
    uniforms.opacity.value = isSnow ? 1 : 0.34 + 0.36 * size;
    // Drizzle is a pale grey mist; rain picks up the sky; snow is bright white.
    // Streaks catch the light: brighter than the haze behind them, or they vanish in it.
    uniforms.color.value.copy(light).multiplyScalar(isSnow ? 3.4 : 2 + 0.5 * size);
    if (!isSnow) uniforms.color.value.lerp(grey, 0.35 * (1 - size));
  };
  const resize = (width: number, height: number, pixelRatio: number) => {
    uniforms.resolution.value.set(
      Math.max(1, width * pixelRatio) / 2,
      Math.max(1, height * pixelRatio) / 2,
    );
    baseWidth = Math.max(1, pixelRatio * 1.1);
    uniforms.width.value = baseWidth;
  };
  const dispose = () => {
    geometry.dispose();
    material.dispose();
  };
  return { mesh, update, resize, dispose };
}

/** A branching lightning channel, rebuilt (into fixed buffers) once per strike. */
export function createLightningBolt() {
  const SEGMENTS = 40;
  const MAX = SEGMENTS * 2;
  const positions = new Float32Array(MAX * 2 * 3);
  const geometry = new THREE.BufferGeometry();
  const attribute = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", attribute);
  const indices = new Uint16Array((MAX - 1) * 6);
  const index = new THREE.BufferAttribute(indices, 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(5, 5.6, 7),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    side: THREE.DoubleSide,
    toneMapped: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 4;
  let built = -1;
  const point = new THREE.Vector3(),
    side = new THREE.Vector3(),
    step = new THREE.Vector3();

  const write = (vertex: number, x: number, y: number, z: number, halfWidth: number) => {
    positions[vertex * 6] = x - side.x * halfWidth;
    positions[vertex * 6 + 1] = y;
    positions[vertex * 6 + 2] = z - side.z * halfWidth;
    positions[vertex * 6 + 3] = x + side.x * halfWidth;
    positions[vertex * 6 + 4] = y;
    positions[vertex * 6 + 5] = z + side.z * halfWidth;
  };
  /** `dir` = view-frame direction of the strike, `base` = cloud base (m). */
  const build = (strike: number, dir: readonly number[], base: number) => {
    built = strike;
    const distance = 5000 + hash(strike * 3.1) * 4500;
    const horizontal = Math.hypot(dir[0], dir[2]) || 1;
    point.set((dir[0] / horizontal) * distance, base, (dir[2] / horizontal) * distance);
    side.set(-dir[2] / horizontal, 0, dir[0] / horizontal);
    const halfWidth = 7 + hash(strike) * 4;
    let vertex = 0;
    const drop = (base + 10) / SEGMENTS;
    let branchAt = -1;
    for (let i = 0; i < SEGMENTS; i++) {
      write(vertex++, point.x, point.y, point.z, halfWidth * (1 - (i / SEGMENTS) * 0.4));
      if (i === 12) branchAt = vertex;
      step.set(
        (hash(strike + i * 1.7) - 0.5) * 220,
        -drop * (0.7 + hash(strike + i * 2.3) * 0.6),
        (hash(strike + i * 0.9) - 0.5) * 120,
      );
      point.add(step);
      point.y = Math.max(point.y, -4);
    }
    // One branch from a third of the way down.
    if (branchAt > 0) {
      const at = (branchAt - 1) * 6;
      point.set(
        (positions[at] + positions[at + 3]) / 2,
        positions[at + 1],
        (positions[at + 2] + positions[at + 5]) / 2,
      );
      const lean = hash(strike + 5) > 0.5 ? 1 : -1;
      for (let i = 0; i < SEGMENTS - 1 && vertex < MAX; i++) {
        write(vertex++, point.x, point.y, point.z, halfWidth * 0.45 * (1 - i / SEGMENTS));
        step.set(
          lean * (60 + hash(strike + i * 3.3) * 160) * side.x,
          -drop * 0.6,
          lean * 90 * side.z,
        );
        point.add(step);
        if (point.y < base * 0.35) break;
      }
    }
    // Quads join consecutive vertex pairs, except across the trunk/branch break.
    let n = 0;
    for (let i = 0; i < vertex - 1; i++) {
      if (i === SEGMENTS - 1) continue;
      const a = i * 2;
      indices[n++] = a;
      indices[n++] = a + 1;
      indices[n++] = a + 2;
      indices[n++] = a + 1;
      indices[n++] = a + 3;
      indices[n++] = a + 2;
    }
    geometry.setDrawRange(0, n);
    attribute.needsUpdate = true;
    index.needsUpdate = true;
  };
  /** Show the bolt for the current strike; hidden between strikes. */
  const update = (strike: number, flash: number, bolt: boolean, dir: readonly number[]) => {
    const show = bolt && flash > 0.02;
    mesh.visible = show;
    if (!show) return;
    if (built !== strike) build(strike, dir, 2300);
    material.opacity = Math.min(1, flash * 1.4);
  };
  const dispose = () => {
    geometry.dispose();
    material.dispose();
  };
  return { mesh, update, dispose };
}
