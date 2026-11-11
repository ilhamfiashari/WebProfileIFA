import * as THREE from "three";
import { ATMOSPHERE_GLSL, type AtmosphereUniforms } from "./atmosphere-shaders";
import { COAST } from "./coast-world";

/** Ships whose wakes the sea shader draws. */
export const COAST_SHIPS = 8;

/**
 * Uniforms of the coast, next to the shared atmosphere ones. Land and sea are
 * one surface: the shader reads the same height field for both, so the
 * shoreline, the shallows and the surf always agree with the terrain.
 */
export function createCoastUniforms(heightTexture: THREE.Texture) {
  return {
    coastHeight: { value: heightTexture },
    /** Camera position on the world plane (m). */
    coastOrigin: { value: new THREE.Vector2() },
    /** x terrain tile (m), y relief scale, z time (s), w 1 / height-map size. */
    coastParams: { value: new THREE.Vector4(COAST.tile, 1, 0, 1 / COAST.size) },
    coastAmbient: { value: new THREE.Color(0.3, 0.35, 0.42) },
    /** Moon direction and how much light it gives. */
    coastMoon: { value: new THREE.Vector4(0, 1, 0, 0) },
    /** x sea state 0..1, y rain 0..1, z radians per pixel. */
    coastSea: { value: new THREE.Vector4(0.3, 0, 0.001, 0) },
    /** Per ship: xz relative to the camera, heading (rad, 0 = -Z), length (0 = unused). */
    coastShips: { value: Array.from({ length: COAST_SHIPS }, () => new THREE.Vector4()) },
  };
}
export type CoastUniforms = ReturnType<typeof createCoastUniforms>;

const COAST_GLSL = /* glsl */ `
uniform sampler2D coastHeight;
uniform vec2 coastOrigin;
uniform vec4 coastParams, coastMoon, coastSea;
float coastElevation(vec2 w) { return texture2D(coastHeight, w / coastParams.x + 0.5).r * coastParams.y; }`;

// The earth falls away from the camera: without it the sea would run to a flat, too-high horizon.
const CURVE = "12742000.0";

const SURFACE_VERTEX = /* glsl */ `
attribute float aCell;
${COAST_GLSL}
varying vec3 vRel;
varying vec2 vWorld;
void main() {
  // Vertices stay on world-aligned positions of their own ring.
  vec2 world = position.xz + floor(coastOrigin / aCell) * aCell;
  vWorld = world;
  vec2 d = world - coastOrigin;
  vec3 p = vec3(d.x, max(coastElevation(world), 0.0) - dot(d, d) / ${CURVE}, d.y);
  vRel = p - vec3(0.0, cameraPosition.y, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const SURFACE_FRAGMENT = /* glsl */ `
${ATMOSPHERE_GLSL}
${COAST_GLSL}
uniform vec3 coastAmbient;
uniform vec4 coastShips[${COAST_SHIPS}];
varying vec3 vRel;
varying vec2 vWorld;
void main() {
  float dist = length(vRel);
  vec3 view = vRel / dist;
  float texel = coastParams.x * coastParams.w, t = coastParams.z;
  float h = coastElevation(vWorld);
  float d1 = atmoFbm(vWorld / 190.0, 4), d2 = atmoFbm(vWorld / 41.0, 3);
  float near = 1.0 - smoothstep(3000.0, 26000.0, dist);
  // Height above the waterline; fine noise keeps the coast from following map texels.
  float shore = h + (d1 - 0.5) * 9.0 * near;
  vec3 sun = atmoSunDir;
  float sunUp = smoothstep(-0.02, 0.08, sun.y);
  vec3 sunLight = atmoSunColor * sunUp;
  vec3 color;
  if (shore > 0.0) {
    float hx = coastElevation(vWorld + vec2(texel, 0.0)) - coastElevation(vWorld - vec2(texel, 0.0));
    float hz = coastElevation(vWorld + vec2(0.0, texel)) - coastElevation(vWorld - vec2(0.0, texel));
    vec3 n = normalize(vec3(-hx, 2.0 * texel, -hz));
    n = normalize(n + vec3(atmoNoise(vWorld / 23.0 + 7.0) - 0.5, 0.0, atmoNoise(vWorld / 23.0 + 31.0) - 0.5) * near * 0.5);
    float slope = 1.0 - n.y;
    // Rainforest to the tree line, then bare volcanic scree; rock where it is steep, sand at the water.
    float trees = smoothstep(2350.0, 1450.0, h + (d1 - 0.5) * 520.0);
    vec3 forest = mix(vec3(0.022, 0.07, 0.018), vec3(0.06, 0.13, 0.03), d1) * (0.75 + 0.5 * d2);
    vec3 scree = mix(vec3(0.17, 0.12, 0.12), vec3(0.27, 0.21, 0.2), d2);
    vec3 land = mix(scree, mix(forest, vec3(0.13, 0.19, 0.05), smoothstep(0.56, 0.78, d2) * 0.55), trees);
    land = mix(land, mix(vec3(0.16, 0.14, 0.12), vec3(0.26, 0.23, 0.2), d2), smoothstep(0.3, 0.58, slope));
    land = mix(land, vec3(0.56, 0.47, 0.33), smoothstep(8.0, 1.5, shore) * smoothstep(0.22, 0.04, slope));
    // Coastal villages on low, level ground: roofs nearby, a pale patch from far away.
    float settled = smoothstep(0.55, 0.7, atmoFbm(vWorld / 2700.0 + 3.0, 3)) * smoothstep(150.0, 25.0, h) * smoothstep(3.0, 9.0, shore) * smoothstep(0.16, 0.04, slope);
    float roof = atmoHash(floor(vWorld / 24.0));
    float fine = 1.0 - smoothstep(2500.0, 9000.0, dist);
    land = mix(land, mix(vec3(0.6, 0.57, 0.52), vec3(0.5, 0.24, 0.16), step(0.86, roof)), mix(settled * 0.28, step(0.7, roof) * settled, fine));
    // Relief shadow: three samples toward the sun, longer when it is low.
    float reach = max(length(sun.xz), 0.05), lit = 1.0;
    vec2 toward = sun.xz / reach;
    float gain = sun.y / reach;
    for (int i = 0; i < 3; i++) {
      float stride = 260.0 * pow(3.2, float(i));
      lit = min(lit, 1.0 - smoothstep(0.0, 40.0 + stride * 0.06, coastElevation(vWorld + toward * stride) - h - gain * stride - 12.0));
    }
    color = land * (coastAmbient * (0.55 + 0.45 * n.y) + sunLight * max(dot(n, sun), 0.0) * lit * 0.42);
    color *= 1.0 - atmoWet * 0.22;
    // After dark the villages are their lamps.
    color += vec3(1.0, 0.72, 0.38) * atmoPhase.y * mix(settled * 0.05, step(0.82, roof) * settled * 1.6, fine);
  } else {
    float depth = -shore, sea = coastSea.x;
    // Metres of water under one pixel: wave trains too small to resolve fade
    // out and widen the highlights instead of flickering.
    float foot = dist * coastSea.z / max(-view.y, 0.04);
    float warp = atmoNoise(vWorld / 900.0) * 6.0, kept = 0.0;
    vec2 tilt = vec2(0.0);
    for (int i = 0; i < 6; i++) {
      float fi = float(i), lambda = 430.0 * pow(0.42, fi), k = 6.2832 / lambda;
      float angle = 0.9 + sin(fi * 2.4) * 0.75;
      vec2 dir = vec2(cos(angle), sin(angle));
      float fade = 1.0 - smoothstep(lambda * 0.2, lambda * 0.8, foot);
      // Each train is bent by its own slow noise, so crests are short and never line up into stripes;
      // the long swell is the gentlest, the chop the steepest.
      float bend = warp * (1.0 + fi * 0.3) + atmoNoise(vWorld / (lambda * 1.7) + fi * 17.0) * 5.0;
      tilt += dir * cos(dot(dir, vWorld) * k - sqrt(9.81 * k) * t + bend) * (0.022 + sea * 0.075) * mix(0.22, 1.0, fi / 5.0) * fade;
      kept += fade;
    }
    float rough = clamp(1.0 - kept / 6.0 + coastSea.y * 0.3, 0.0, 1.0);
    float crisp = 1.0 - smoothstep(1.0, 6.0, foot);
    tilt += vec2(atmoNoise(vWorld / 3.1 + t * 0.9) - 0.5, atmoNoise(vWorld / 3.1 - t * 0.8 + 19.0) - 0.5) * crisp * (0.1 + sea * 0.25 + coastSea.y * 0.3);
    vec3 n = normalize(vec3(-tilt.x, 1.0, -tilt.y));
    float fresnel = (0.02 + 0.98 * pow(1.0 - max(dot(-view, n), 0.0), 5.0)) * (1.0 - rough * 0.35);
    vec3 r = reflect(view, n);
    r = normalize(vec3(r.x, abs(r.y) + 0.02, r.z));
    vec3 sky = mix(atmoSkyBase(r), mix(atmoCloudShade, atmoCloudLit, 0.5), smoothstep(0.5, 1.0, atmoCloud.x) * 0.6);
    // Turquoise over the sandy shallows, deepening to navy in the strait.
    vec3 glow = coastAmbient * 1.4 + sunLight * 0.28 * max(sun.y, 0.0);
    vec3 body = mix(vec3(0.03, 0.27, 0.26), vec3(0.006, 0.03, 0.062), 1.0 - exp(-depth / 13.0)) * glow;
    body = mix(vec3(0.56, 0.47, 0.33) * glow * 0.7, body, 1.0 - exp(-depth / 1.7));
    color = mix(body, sky, fresnel);
    // Sun glitter and, at night, the moon's path.
    color += sunLight * pow(max(dot(r, sun), 0.0), mix(900.0, 38.0, rough)) * mix(2.2, 0.22, rough);
    color += vec3(0.55, 0.62, 0.8) * coastMoon.w * pow(max(dot(r, coastMoon.xyz), 0.0), mix(500.0, 30.0, rough)) * mix(1.4, 0.16, rough);
    // Surf: crests follow the depth contours toward the beach and break in the last few metres.
    float breakup = atmoNoise(vWorld / 6.5 + t * 0.15);
    float crests = pow(0.5 + 0.5 * sin(depth * 1.55 + t * 1.1 + atmoNoise(vWorld / 46.0) * 5.0), 5.0);
    float surf = (crests * smoothstep(5.5, 0.5, depth) * 0.75 + smoothstep(1.1, 0.1, depth)) * smoothstep(0.25, 0.6, breakup + crests * 0.3);
    surf = mix(smoothstep(4.5, 0.0, depth) * 0.55, surf, 1.0 - smoothstep(4000.0, 16000.0, dist));
    // Whitecaps only in a strong wind, and only close enough to resolve.
    float caps = smoothstep(0.72, 0.9, atmoNoise(vWorld / 38.0 + t * 0.25) * (0.55 + sea * 0.55)) * (1.0 - smoothstep(600.0, 9000.0, dist)) * smoothstep(0.45, 1.0, sea);
    float wake = 0.0;
    for (int i = 0; i < ${COAST_SHIPS}; i++) {
      vec4 ship = coastShips[i];
      if (ship.w <= 0.0) continue;
      vec2 p = vRel.xz - ship.xy, ahead = vec2(sin(ship.z), -cos(ship.z));
      float behind = -dot(p, ahead) - ship.w * 0.45, side = dot(p, vec2(-ahead.y, ahead.x));
      if (behind <= 0.0 || behind > ship.w * 6.0) continue;
      float fade = 1.0 - behind / (ship.w * 6.0);
      // Two faint Kelvin arms at 19.5 degrees and the churned track between them, both breaking up as they age.
      wake += smoothstep(ship.w * 0.03 + behind * 0.022, 0.0, abs(abs(side) - behind * 0.354 - ship.w * 0.07)) * fade * fade * 0.3 * (0.4 + 0.6 * breakup);
      wake += exp(-pow(side / (ship.w * 0.07 + behind * 0.03), 2.0)) * fade * fade * 0.6 * (0.45 + 0.55 * breakup);
    }
    color = mix(color, vec3(0.86, 0.9, 0.92) * (coastAmbient * 1.2 + sunLight * 0.34), clamp(surf + caps + wake, 0.0, 1.0));
  }
  color += vec3(0.5, 0.56, 0.75) * atmoFlash.w * 0.12;
  gl_FragColor = vec4(atmoApplyFog(color, vRel), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const material = (name: string, vertexShader: string, fragmentShader: string, atmosphere: AtmosphereUniforms, coast: CoastUniforms, extra: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ name, vertexShader, fragmentShader, fog: false, uniforms: { ...atmosphere, ...coast } as unknown as Record<string, THREE.IUniform>, ...extra });

export const createCoastSurfaceMaterial = (atmosphere: AtmosphereUniforms, coast: CoastUniforms) => material("CoastSurface", SURFACE_VERTEX, SURFACE_FRAGMENT, atmosphere, coast);
