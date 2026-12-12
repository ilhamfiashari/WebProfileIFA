import * as THREE from "three";
import { ATMOSPHERE_GLSL, patchAtmosphereFog, type AtmosphereUniforms } from "./atmosphere-shaders";
import { TRAFFIC_LAYER } from "./city-district";

/**
 * Distant air traffic over the city: two airliners and a blended-wing-body
 * transport, high above the towers.
 *
 * Supporting scenery only. Each aircraft flies a smooth track (two summed
 * sines in x, one in height, as functions of the distance it has flown), so
 * every turn is gradual and banked by its real lateral acceleration. The
 * tracks never cross a building: every aircraft stays at least 950 m up,
 * above the tallest tower (about 810 m with its mast), and at least 450 m to
 * the side of the corridor centre, so none ever passes close to the camera or
 * the jet. Speeds, track lengths and phases all differ, so they are never in
 * step. The world flows past at the city's optical speed, so the jet slowly
 * overtakes them: each one emerges from the haze 11–13 km ahead, climbs the
 * frame as it nears and leaves through the top edge about 3 km out, then is
 * respawned out of sight (beyond the haze, or behind the camera when the jet
 * is slower than it), and its lights fade in.
 *
 * The airframes are a few dozen flat-shaded triangles each (3–15 px on screen;
 * the glTF jet would be wasted at this size). Two instanced meshes plus one
 * instanced light sprite set: three draw calls, on the traffic layer (main
 * camera only: not reflected, no shadow).
 */

type V3 = [number, number, number];
type Tri = V3[];

/** Push a quad / triangle (double-sided material, so winding does not matter). */
function shape(out: number[], ...points: V3[]) {
  for (let i = 1; i + 1 < points.length; i++)
    out.push(...points[0], ...points[i], ...points[i + 1]);
}

function mirror(points: Tri): Tri {
  return points.map(([x, y, z]) => [-x, y, z]);
}

/** Box between two corners (engine nacelles). */
function box(out: number[], [x0, y0, z0]: V3, [x1, y1, z1]: V3) {
  shape(out, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  shape(out, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]);
  shape(out, [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]);
  shape(out, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]);
  shape(out, [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]);
}

/** Twin-engine wide-body airliner, 63 m long, 60 m span; nose toward -z. */
function airlinerGeometry() {
  const p: number[] = [];
  const ring = (z: number, r: number, y = 0): Tri =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      return [Math.cos(a) * r, y + Math.sin(a) * r, z];
    });
  const rings = [ring(-28, 1.8, -0.6), ring(-23, 2.9), ring(18, 2.9), ring(29, 0.9, 1.4)];
  for (let i = 0; i < 6; i++) shape(p, [0, -0.9, -31.5], rings[0][i], rings[0][(i + 1) % 6]);
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      shape(p, rings[k][i], rings[k + 1][i], rings[k + 1][j], rings[k][j]);
    }
  shape(p, ...rings[3]);
  const wing: Tri = [
    [2.5, -1.3, -7],
    [2.5, -1.3, 6],
    [30, 1, 16],
    [30, 1, 12.5],
  ];
  const stab: Tri = [
    [1.5, 1.2, 23],
    [1.5, 1.2, 30],
    [11, 1.8, 31.5],
    [11, 1.8, 28.5],
  ];
  for (const part of [wing, stab]) {
    shape(p, ...part);
    shape(p, ...mirror(part));
  }
  for (const side of [-1, 1]) box(p, [side * 8.6, -4.6, -11], [side * 11.4, -2, -3]);
  shape(p, [0, 2.4, 19], [0, 2.4, 29.5], [0, 13, 31.5], [0, 13, 26.5]);
  return finish(p);
}

/** Blended-wing-body transport, 40 m long, 65 m span, winglets and top engines. */
function blendedWingGeometry() {
  const p: number[] = [];
  const outline: Tri = [
    [0, 0, -20],
    [7, 0, -15],
    [12, 0, -6],
    [12, 0, 9],
    [5, 0, 13],
    [-5, 0, 13],
    [-12, 0, 9],
    [-12, 0, -6],
    [-7, 0, -15],
  ];
  const top: V3 = [0, 3.2, -4],
    bottom: V3 = [0, -2, -3];
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i],
      b = outline[(i + 1) % outline.length];
    shape(p, top, a, b);
    shape(p, bottom, a, b);
  }
  const wing: Tri = [
    [12, 0, -6],
    [12, 0, 9],
    [32.5, 1.2, 14],
    [32.5, 1.2, 9.5],
  ];
  const winglet: Tri = [
    [32.5, 1.2, 9.5],
    [32.5, 1.2, 14],
    [33.2, 6.5, 16],
    [33.2, 6.5, 13],
  ];
  for (const part of [wing, winglet]) {
    shape(p, ...part);
    shape(p, ...mirror(part));
  }
  for (const side of [-1, 1]) box(p, [side * 2.6, 2.2, 3], [side * 6.2, 4.6, 12]);
  return finish(p);
}

function finish(positions: number[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Light sprite kinds: steady nav light, white anti-collision strobe, red beacon. */
const NAV = 0,
  STROBE = 1,
  BEACON = 2;
type Light = { at: [number, number, number]; color: [number, number, number]; kind: number };
const AIRLINER_LIGHTS: Light[] = [
  { at: [-30, 1, 14], color: [1, 0.08, 0.05], kind: NAV },
  { at: [30, 1, 14], color: [0.1, 1, 0.35], kind: NAV },
  { at: [0, 13, 31], color: [1, 1, 1], kind: STROBE },
  { at: [0, 3.1, -2], color: [1, 0.06, 0.03], kind: BEACON },
];
const BLENDED_LIGHTS: Light[] = [
  { at: [-33.2, 6.5, 15], color: [1, 0.08, 0.05], kind: NAV },
  { at: [33.2, 6.5, 15], color: [0.1, 1, 0.35], kind: NAV },
  { at: [0, 0.2, 13.2], color: [1, 1, 1], kind: STROBE },
  { at: [0, 3.3, -4], color: [1, 0.06, 0.03], kind: BEACON },
];
const LIGHTS = [AIRLINER_LIGHTS, BLENDED_LIGHTS];

/** Per-aircraft track parameters; re-rolled on every respawn. */
type Plane = {
  kind: 0 | 1;
  /** Airframe scale (a smaller airliner reuses the same mesh). */
  size: number;
  seed: number;
  episode: number;
  /** Distance flown along the track (m). */
  s: number;
  /** Camera-relative z (m, negative is ahead). */
  z: number;
  speed: number;
  /** 1 flies with the jet (toward -z), -1 against it. */
  dir: number;
  X: number;
  A: number;
  K: number;
  phi: number;
  A2: number;
  K2: number;
  phi2: number;
  Y: number;
  B: number;
  KY: number;
  phiY: number;
  /** Light fade-in after a respawn (0..1). */
  fade: number;
};

function random(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Lateral track: X + A sin(K s + phi) + A2 sin(K2 s + phi2), K in rad/m. */
function trackX(p: Plane, s: number) {
  return p.X + p.A * Math.sin(p.K * s + p.phi) + p.A2 * Math.sin(p.K2 * s + p.phi2);
}

/** Lowest point of any track: clear of the tallest tower and its mast. */
const MIN_ALTITUDE = 950;
/** Closest any track comes to the corridor centre line (camera at |x| <= 8 m). */
const MIN_LATERAL = 450;
const AHEAD = -16000,
  BEHIND = 1600;

function roll(p: Plane, spawn: "initial" | "ahead" | "behind") {
  const r = (k: number) => random(p.seed * 31 + p.episode * 7.3 + k);
  p.episode++;
  p.speed = p.kind === 0 ? 150 + r(1) * 80 : 130 + r(1) * 50;
  // Now and then one flies the reciprocal track, far off to the side.
  p.dir = r(2) < 0.25 ? -1 : 1;
  // More open sky lies right of the vanishing point (page text is on the left).
  const side = r(3) < 0.65 ? 1 : -1;
  p.X = side * (side > 0 ? 900 + r(4) * 1900 : 900 + r(4) * 1100) * (p.dir < 0 ? 1.6 : 1);
  // Gentle weaves: track lengths of 16–28 km plus a 7–10 km ripple, so the
  // bank of a coordinated turn stays under about 20°.
  p.A = Math.max(0, Math.min(Math.abs(p.X) - MIN_LATERAL - 120, 100 + r(5) * 160));
  p.K = (2 * Math.PI) / (16000 + r(6) * 12000);
  p.phi = r(7) * Math.PI * 2;
  p.A2 = 20 + r(8) * 25;
  p.K2 = (2 * Math.PI) / (7000 + r(9) * 3000);
  p.phi2 = r(10) * Math.PI * 2;
  p.Y = 1150 + r(11) * 550;
  p.B = 15 + r(12) * 25;
  p.KY = (2 * Math.PI) / (9000 + r(13) * 6000);
  p.phiY = r(14) * Math.PI * 2;
  p.s = r(15) * 20000;
  p.z =
    spawn === "initial"
      ? -6500 - r(16) * 4000
      : spawn === "ahead"
        ? -13000 - r(16) * 2500
        : BEHIND - 200;
  p.fade = spawn === "initial" ? 1 : 0;
}

export function createAirTraffic(atmosphere: AtmosphereUniforms) {
  const group = new THREE.Group();
  const geometries = [airlinerGeometry(), blendedWingGeometry()];
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.5,
    metalness: 0.45,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  patchAtmosphereFog(material, atmosphere);
  const planes: Plane[] = [
    { kind: 0, size: 1, seed: 1 },
    { kind: 0, size: 0.62, seed: 2 },
    { kind: 1, size: 1, seed: 3 },
  ].map((base) => {
    const p = { ...base, episode: 0 } as Plane;
    roll(p, "initial");
    return p;
  });
  // Spread the initial frame (reduced motion shows only this one): one far
  // right, one left of the jet, the blended wing high on the right.
  Object.assign(planes[0], { X: 1300, Y: 1250, z: -8200, dir: 1 });
  Object.assign(planes[1], { X: -1300, Y: 1180, z: -7600, dir: 1 });
  Object.assign(planes[2], { X: 2600, Y: 1450, z: -10400, dir: 1 });
  const meshes = geometries.map((geometry, k) => {
    const mesh = new THREE.InstancedMesh(
      geometry,
      material,
      planes.filter((p) => p.kind === k).length,
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.layers.set(TRAFFIC_LAYER);
    group.add(mesh);
    return mesh;
  });
  // Liveries: light grey airliners, a blue-grey blended wing. Seen from below
  // they are in their own shade, so they read as silhouettes against the haze.
  const livery = new THREE.Color();
  planes.forEach((p, i) => {
    livery.setRGB(...((p.kind === 0 ? [0.62, 0.64, 0.66] : [0.42, 0.48, 0.55]) as V3));
    meshes[p.kind].setColorAt(planes.slice(0, i).filter((q) => q.kind === p.kind).length, livery);
  });

  // Light sprites: four per aircraft, billboarded, never smaller than ~2.4 px.
  const lights = planes.flatMap((p) => LIGHTS[p.kind]);
  const lightUniforms = {
    ...(atmosphere as unknown as Record<string, THREE.IUniform>),
    trafficTime: { value: 0 },
    trafficNight: { value: 0 },
    trafficPixel: { value: 0.001 },
  };
  const lightMaterial = new THREE.ShaderMaterial({
    name: "TrafficLights",
    uniforms: lightUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */ `
      uniform float trafficPixel;
      attribute vec4 aLight;
      varying vec2 vUv;
      varying vec3 vRel, vColor;
      varying vec2 vKind;
      void main() {
        vec3 centre = instanceMatrix[3].xyz;
        vec4 view = viewMatrix * vec4(centre, 1.0);
        float size = max(0.9, -view.z * trafficPixel * 2.4);
        view.xy += position.xy * size;
        vUv = position.xy;
        vRel = centre - cameraPosition;
        vColor = aLight.rgb;
        vKind = vec2(aLight.a, float(gl_InstanceID));
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform float trafficTime, trafficNight;
      varying vec2 vUv;
      varying vec3 vRel, vColor;
      varying vec2 vKind;
      ${ATMOSPHERE_GLSL}
      void main() {
        float d2 = dot(vUv, vUv);
        if (d2 > 1.0) discard;
        float kind = floor(vKind.x);
        float fade = clamp((vKind.x - kind - 0.01) / 0.48, 0.0, 1.0);
        float phase = fract(vKind.y * 0.618);
        float t = trafficTime + phase * 3.0;
        // Steady nav lights; double-flash white strobe every 1.3 s; slow red
        // beacon; a faint warm exhaust. Strobes stay visible by day.
        float on = 1.0;
        float gain = mix(0.0, 1.0, trafficNight);
        if (kind > 0.5 && kind < 1.5) {
          float f = fract(t / 1.3);
          on = step(f, 0.04) + step(0.1, f) * step(f, 0.14);
          gain = mix(0.7, 1.6, trafficNight);
        } else if (kind > 1.5 && kind < 2.5) {
          float f = fract(t / 1.1);
          on = smoothstep(0.0, 0.08, f) * (1.0 - smoothstep(0.2, 0.4, f));
          gain = mix(0.15, 1.2, trafficNight);
        } else if (kind > 2.5) {
          gain = mix(0.0, 0.5, trafficNight);
        }
        float core = exp(-d2 * 9.0), halo = exp(-d2 * 3.0) * 0.25;
        float dist = length(vRel);
        float haze = 1.0 - exp(-atmoOptical(atmoEyeHeight, vRel.y, dist));
        haze = max(haze, smoothstep(atmoFog.z, atmoFog.z * 1.4, dist));
        vec3 color = vColor * (core + halo * trafficNight) * on * gain * 2.4 * fade * (1.0 - haze);
        gl_FragColor = vec4(color, 0.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const lightGeometry = new THREE.PlaneGeometry(2, 2);
  const lightInfo = new Float32Array(lights.length * 4);
  lights.forEach((l, i) => lightInfo.set([...l.color, l.kind + 0.49], i * 4));
  const lightAttribute = new THREE.InstancedBufferAttribute(lightInfo, 4).setUsage(
    THREE.DynamicDrawUsage,
  );
  lightGeometry.setAttribute("aLight", lightAttribute);
  const lightMesh = new THREE.InstancedMesh(lightGeometry, lightMaterial, lights.length);
  lightMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lightMesh.frustumCulled = false;
  lightMesh.renderOrder = 951;
  lightMesh.layers.set(TRAFFIC_LAYER);
  group.add(lightMesh);

  const matrix = new THREE.Matrix4(),
    forward = new THREE.Vector3(),
    right = new THREE.Vector3(),
    upV = new THREE.Vector3(),
    back = new THREE.Vector3(),
    point = new THREE.Vector3(),
    worldUp = new THREE.Vector3(0, 1, 0);
  const slots = [0, 0];
  const index = planes.map((p) => slots[p.kind]++);
  const lightMatrix = new THREE.Matrix4();

  /**
   * `flow` is how far the ground moved toward the camera this frame (m), so
   * the traffic shares the city's optical speed; `pixel` = radians per CSS px.
   */
  const update = (dt: number, elapsed: number, flow: number, pixel: number, night: number) => {
    lightUniforms.trafficTime.value = elapsed;
    lightUniforms.trafficNight.value = night;
    lightUniforms.trafficPixel.value = pixel;
    let light = 0;
    for (let i = 0; i < planes.length; i++) {
      const p = planes[i];
      if (dt > 0) {
        p.s += p.speed * dt;
        p.z += flow - p.dir * p.speed * dt;
        p.fade = Math.min(1, p.fade + dt / 3);
        if (p.z > BEHIND) roll(p, "ahead");
        else if (p.z < AHEAD) roll(p, "behind");
      }
      const s = p.s;
      const x = trackX(p, s);
      const y = Math.max(MIN_ALTITUDE, p.Y + p.B * Math.sin(p.KY * s + p.phiY));
      // Slopes and curvature of the track per metre flown.
      const dx = p.A * p.K * Math.cos(p.K * s + p.phi) + p.A2 * p.K2 * Math.cos(p.K2 * s + p.phi2);
      const ddx =
        -p.A * p.K * p.K * Math.sin(p.K * s + p.phi) -
        p.A2 * p.K2 * p.K2 * Math.sin(p.K2 * s + p.phi2);
      const dy = p.B * p.KY * Math.cos(p.KY * s + p.phiY);
      forward.set(dx, dy, -p.dir).normalize();
      right.crossVectors(forward, worldUp).normalize();
      // Coordinated turn: bank = atan(lateral acceleration / g).
      const lateral = p.speed * p.speed * ddx * right.x;
      const bank = Math.atan(lateral / 9.81);
      upV.copy(worldUp).multiplyScalar(Math.cos(bank)).addScaledVector(right, Math.sin(bank));
      right.crossVectors(forward, upV).normalize();
      upV.crossVectors(right, forward).normalize();
      back.copy(forward).negate();
      matrix
        .makeBasis(
          right.multiplyScalar(p.size),
          upV.multiplyScalar(p.size),
          back.multiplyScalar(p.size),
        )
        .setPosition(x, y, p.z);
      meshes[p.kind].setMatrixAt(index[i], matrix);
      const set = LIGHTS[p.kind];
      for (let k = 0; k < set.length; k++, light++) {
        const at = set[k].at;
        point.set(at[0], at[1], at[2]).applyMatrix4(matrix);
        lightMatrix.makeTranslation(point.x, point.y, point.z);
        lightMesh.setMatrixAt(light, lightMatrix);
        // Kind in the integer part, fade-in in the fraction (0.01 + 0.48 * fade).
        lightInfo[light * 4 + 3] = set[k].kind + 0.01 + 0.48 * p.fade;
      }
    }
    meshes[0].instanceMatrix.needsUpdate = meshes[1].instanceMatrix.needsUpdate = true;
    lightMesh.instanceMatrix.needsUpdate = true;
    lightAttribute.needsUpdate = true;
  };
  /** Diagnostics: horizontal distance (m) from the camera to the nearest aircraft. */
  const nearest = () => {
    let best = Infinity;
    for (const p of planes) best = Math.min(best, Math.hypot(trackX(p, p.s), p.z));
    return best;
  };
  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    lightGeometry.dispose();
    material.dispose();
    lightMaterial.dispose();
    meshes.forEach((m) => m.dispose());
    lightMesh.dispose();
  };
  return { group, update, nearest, dispose, count: planes.length };
}
