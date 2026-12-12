import * as THREE from "three";
import { FLIGHT_MOON } from "./flight-cloud-motion";
import { FLASH_LIGHT, SKY, type Atmosphere, type AtmosphereLights } from "./flight-atmosphere";

/**
 * GLSL for the physically based sky, the cloud deck and the height fog, plus
 * the uniforms they share. One uniforms object per renderer: the sky dome, the
 * environment bake and every patched material read the same values, so the
 * fog at the horizon is exactly the sky behind it (no seam).
 *
 * Hooks for later work (T3 facades): `atmo.night` (0 day .. 1 night, the
 * `nightFactor`), `atmoSunDir`, `atmoSunColor` and `atmoWet` are plain
 * uniforms; add them to any material with `atmosphereUniforms` spread into
 * `material.uniforms` or `shader.uniforms` in `onBeforeCompile`.
 */
export type AtmosphereUniforms = ReturnType<typeof createAtmosphereUniforms>;

export function createAtmosphereUniforms() {
  return {
    atmoMoonMap: { value: null as THREE.Texture | null },
    atmoMoonReady: { value: 0 },
    atmoSunDir: { value: new THREE.Vector3(0, 1, 0) },
    atmoSunColor: { value: new THREE.Color(1, 1, 1) },
    atmoBetaR: { value: new THREE.Vector3() },
    atmoBetaM: { value: new THREE.Vector3() },
    /** x sunE, y Mie g, z sky gain, w time (s). */
    atmoSky: { value: new THREE.Vector4(0, 0.82, 0.5, 0) },
    /** x day, y night, z twilight, w golden. */
    atmoPhase: { value: new THREE.Vector4(1, 0, 0, 0) },
    atmoCityGlow: { value: new THREE.Color() },
    atmoTwilight: { value: new THREE.Color() },
    atmoGround: { value: new THREE.Color() },
    /** x deck cover, y darkness, z cirrus amount, w deck altitude (m). */
    atmoCloud: { value: new THREE.Vector4(0, 0, 0, 2600) },
    /** Deck drift: x wind (m), y travel along the corridor (m). */
    atmoDeckOffset: { value: new THREE.Vector2() },
    atmoCloudLit: { value: new THREE.Color() },
    atmoCloudShade: { value: new THREE.Color() },
    /** x sea-level extinction (1/m), y 1/scale height, z far fade (m), w grey mix. */
    atmoFog: { value: new THREE.Vector4(1e-4, 1 / 1300, 9500, 0) },
    atmoFogTint: { value: new THREE.Color() },
    atmoSunHaze: { value: new THREE.Color() },
    atmoSunDisc: { value: new THREE.Color() },
    /** Lightning: xyz direction, w intensity. */
    atmoFlash: { value: new THREE.Vector4(0, 0.1, -1, 0) },
    /** 0 dry .. 1 soaked (surfaces, T3 hook). */
    atmoWet: { value: 0 },
    /** Camera height used by the fog (the reflection camera sits below the water). */
    atmoEyeHeight: { value: 450 },
  };
}

/** Copy the CPU-side atmosphere into the uniforms (call when `lights.version` changed). */
export function syncAtmosphereUniforms(
  u: AtmosphereUniforms,
  state: Atmosphere,
  lights: AtmosphereLights,
) {
  u.atmoSunDir.value.set(state.sun[0], state.sun[1], state.sun[2]);
  u.atmoSunColor.value
    .setRGB(lights.sunColor[0], lights.sunColor[1], lights.sunColor[2])
    .multiplyScalar(lights.sunIntensity);
  u.atmoBetaR.value.set(lights.betaR[0], lights.betaR[1], lights.betaR[2]);
  u.atmoBetaM.value.set(lights.betaM[0], lights.betaM[1], lights.betaM[2]);
  u.atmoSky.value.set(lights.sunE, SKY.mieG, SKY.gain, state.elapsed);
  u.atmoPhase.value.set(state.day, state.night, state.twilight, state.golden);
  u.atmoCityGlow.value.setRGB(lights.cityGlow[0], lights.cityGlow[1], lights.cityGlow[2]);
  u.atmoTwilight.value.setRGB(
    lights.twilightColor[0],
    lights.twilightColor[1],
    lights.twilightColor[2],
  );
  u.atmoGround.value
    .setRGB(lights.groundColor[0], lights.groundColor[1], lights.groundColor[2])
    .multiplyScalar(0.12);
  const l = state.look;
  u.atmoCloud.value.set(l.cover, l.dark, Math.max(0, 1 - l.cover * 1.6) * 0.55, 2600);
  u.atmoCloudLit.value.setRGB(lights.cloudLit[0], lights.cloudLit[1], lights.cloudLit[2]);
  u.atmoCloudShade.value.setRGB(lights.cloudShade[0], lights.cloudShade[1], lights.cloudShade[2]);
  u.atmoFog.value.set(lights.fogDensity, lights.fogFalloff, lights.fogFar, lights.fogTintMix);
  u.atmoFogTint.value.setRGB(lights.fogTint[0], lights.fogTint[1], lights.fogTint[2]);
  u.atmoSunHaze.value.setRGB(lights.sunHaze[0], lights.sunHaze[1], lights.sunHaze[2]);
  u.atmoSunDisc.value.setRGB(lights.sunDisc[0], lights.sunDisc[1], lights.sunDisc[2]);
  u.atmoFlash.value.set(state.flashDir[0], state.flashDir[1], state.flashDir[2], state.flash * FLASH_LIGHT.sky);
  u.atmoWet.value = l.wet;
}

/** Uniform declarations and functions shared by the sky, clouds and fog. */
export const ATMOSPHERE_GLSL = /* glsl */ `
uniform vec3 atmoSunDir, atmoSunColor, atmoBetaR, atmoBetaM;
uniform vec4 atmoSky, atmoPhase, atmoCloud, atmoFog, atmoFlash;
uniform vec3 atmoCityGlow, atmoTwilight, atmoGround, atmoCloudLit, atmoCloudShade, atmoFogTint, atmoSunHaze, atmoSunDisc;
uniform vec2 atmoDeckOffset;
uniform float atmoWet, atmoEyeHeight;

// Preetham-Hoffman single scattering (three's Sky addon), in linear sky units.
vec3 atmoScatter(vec3 dir) {
  float y = max(dir.y, 0.0);
  float zenith = acos(y);
  float inv = 1.0 / (y + 0.15 * pow(max(93.885 - zenith * 57.2957795, 0.01), -1.253));
  vec3 fex = exp(-(atmoBetaR * 8400.0 + atmoBetaM * 1250.0) * inv);
  float c = dot(dir, atmoSunDir);
  float r = 0.0596831 * (1.0 + pow(c * 0.5 + 0.5, 2.0));
  float g = atmoSky.y, g2 = g * g;
  float m = 0.0795775 * (1.0 - g2) / pow(1.0 - 2.0 * g * c + g2, 1.5);
  vec3 ratio = (atmoBetaR * r + atmoBetaM * m) / (atmoBetaR + atmoBetaM);
  vec3 lin = pow(atmoSky.x * ratio * (1.0 - fex), vec3(1.5));
  lin *= mix(vec3(1.0), sqrt(atmoSky.x * ratio * fex), clamp(pow(1.0 - atmoSunDir.y, 5.0), 0.0, 1.0));
  return (lin + 0.1 * fex) * 0.04 * atmoSky.z;
}

// Clear sky without clouds: day scattering, blue hour, and a light-polluted night.
vec3 atmoSkyBase(vec3 dir) {
  float h = max(dir.y, 0.0);
  vec3 color = atmoScatter(dir);
  vec2 sunH = atmoSunDir.xz / max(length(atmoSunDir.xz), 1e-4);
  float toward = dot(dir.xz / max(length(dir.xz), 1e-4), sunH) * 0.5 + 0.5;
  // Blue hour: a warm band toward the set sun under a deepening blue.
  vec3 twilight = mix(atmoTwilight * (0.25 + 0.75 * pow(toward, 3.0)) * exp(-h * 5.0) + vec3(0.03, 0.035, 0.07),
    vec3(0.012, 0.024, 0.07), smoothstep(0.0, 0.6, h));
  color += twilight * atmoPhase.z;
  // Opposite a low sun: the pink "belt of Venus" above the blue earth shadow.
  float away = 1.0 - toward;
  vec3 belt = mix(vec3(0.022, 0.026, 0.045), vec3(0.07, 0.04, 0.045), smoothstep(0.0, 0.08, h)) * exp(-h * 7.0);
  color += belt * away * away * (atmoPhase.w + atmoPhase.z * 0.6);
  // Night: deep blue zenith, city light pollution low on the horizon.
  vec3 night = mix(atmoCityGlow * 1.3, vec3(0.004, 0.008, 0.02), pow(smoothstep(0.0, 0.55, h), 0.55));
  color += night * atmoPhase.y;
  if (dir.y < 0.0) color = mix(color, atmoGround, smoothstep(0.0, 0.2, -dir.y));
  return color;
}

// Height fog: extinction falls off exponentially with altitude.
float atmoOptical(float y0, float dy, float dist) {
  float k = atmoFog.y;
  float a = atmoFog.x * exp(-k * max(y0, 0.0));
  float t = k * dy;
  float f = abs(t) > 1e-3 ? (1.0 - exp(-t)) / t : 1.0 - 0.5 * t;
  return a * dist * max(f, 0.0);
}

// Haze colour toward a direction: the horizon sky in that azimuth, greyed by
// weather, plus sun light forward-scattered by the haze and lightning.
vec3 atmoFogColor(vec3 dir) {
  vec3 h = normalize(vec3(dir.x, 0.035, dir.z));
  vec3 color = mix(atmoSkyBase(h), atmoFogTint, atmoFog.w);
  float s = max(dot(dir, atmoSunDir), 0.0);
  color += atmoSunHaze * (pow(s, 10.0) + 0.25 * pow(s, 3.0));
  color += vec3(0.55, 0.62, 0.8) * atmoFlash.w * pow(max(dot(dir, atmoFlash.xyz), 0.0), 3.0) * 0.18;
  return color;
}

// Aerial perspective for scene geometry. \`rel\` = point - camera (world).
// The far band hides the district wrap-around behind the haze.
vec3 atmoApplyFog(vec3 color, vec3 rel) {
  float dist = length(rel);
  vec3 dir = rel / max(dist, 1.0);
  float amount = 1.0 - exp(-atmoOptical(atmoEyeHeight, rel.y, dist));
  amount = max(amount, smoothstep(atmoFog.z, atmoFog.z * 1.55, dist));
  return mix(color, atmoFogColor(dir), amount);
}

float atmoHash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float atmoNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(atmoHash(i), atmoHash(i + vec2(1.0, 0.0)), f.x),
    mix(atmoHash(i + vec2(0.0, 1.0)), atmoHash(i + 1.0), f.x), f.y);
}
float atmoFbm(vec2 p, int octaves) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    if (i >= octaves) break;
    v += a * atmoNoise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
    a *= 0.5;
  }
  return v;
}

// Stratocumulus / altostratus deck at atmoCloud.w metres, lit from above,
// thinning toward the sun (silver edges) and fading into the haze.
vec4 atmoDeck(vec3 dir, int octaves) {
  float cover = atmoCloud.x;
  if (abs(dir.y) <= 0.004 || cover < 0.01) return vec4(0.0);
  float rise = atmoCloud.w - atmoEyeHeight;
  if (rise * dir.y <= 0.0) return vec4(0.0);
  float dist = rise / dir.y;
  vec2 p = dir.xz * dist + vec2(atmoDeckOffset.x, -atmoDeckOffset.y);
  vec2 q = p / 3800.0;
  // Shear the broad cloud streets. Smaller lobes erode into gaps along their margins.
  float shear = atmoNoise(q * .47);
  q = q * vec2(.87, 1.24) + vec2(shear * 1.26, shear * .48);
  float n = atmoFbm(q, octaves);
  float threshold = 1.0 - cover * 0.92;
  float density = smoothstep(threshold - 0.12, threshold + 0.22, n + cover * 0.16);
  // Self-shadow: denser cloud toward the sun darkens this point's base.
  vec2 lightDir = mix(atmoSunDir.xz, vec2(-.11,-1.), atmoPhase.y);
  float toward = atmoFbm(q + lightDir * .26, octaves);
  float thick = clamp(density * .54 + (toward - n) * 2.8 + cover * .29, 0.0, 1.0);
  vec3 color = mix(atmoCloudLit, atmoCloudShade, smoothstep(0.15, 0.95, thick));
  if (dir.y < 0.) {
    vec2 cap = p / 370. + vec2(shear*2., n*3.);
    float billow = atmoFbm(cap, 4);
    float adjacent = atmoFbm(cap + lightDir*.32, 3);
    color = mix(atmoCloudShade, atmoCloudLit,
      clamp(.47 + (n-toward)*2.4 + density*.18 + (billow-adjacent)*1.65, .12, 1.));
  }
  float s = max(dot(dir, atmoSunDir), 0.0);
  color += atmoSunColor * 0.06 * pow(s, 6.0) * (1.0 - thick) * (1.0 - cover * 0.6);
  color += vec3(0.6, 0.66, 0.85) * atmoFlash.w * pow(max(dot(dir, atmoFlash.xyz), 0.0), 2.5) * (0.35 + thick) * 0.9;
  float alpha = max(1.0-exp(-density*2.7), smoothstep(.75, 1., cover)) *
    smoothstep(.004, .06, abs(dir.y)) * (1.0-smoothstep(30000.0, 90000.0, dist));
  float haze = 1.0 - exp(-atmoOptical(atmoEyeHeight, rise, dist));
  color = mix(color, atmoFogColor(dir), haze);
  return vec4(color, alpha);
}

// High cirrus streaks on fair days (very thin, stretched along the wind).
float atmoCirrus(vec3 dir) {
  if (atmoCloud.z < 0.01 || dir.y <= 0.02) return 0.0;
  vec2 p = dir.xz / dir.y * 0.7 + vec2(atmoDeckOffset.x * 0.00002, -atmoDeckOffset.y * 0.00001);
  p.y += atmoNoise(p * .72) * 1.8;
  float n = atmoFbm(p * vec2(1.2, 6.4), 4);
  return smoothstep(0.55, 0.85, n) * atmoCloud.z * smoothstep(0.02, 0.25, dir.y) * 0.5;
}

float atmoStars(vec3 dir) {
  vec3 p = dir * 420.0;
  vec3 cell = floor(p);
  float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  if (h < 0.975) return 0.0;
  vec3 center = cell + 0.5 + (fract(vec3(h * 13.1, h * 71.7, h * 29.3)) - 0.5) * 0.7;
  float d = length(p - center);
  float twinkle = 0.75 + 0.25 * sin(atmoSky.w * (1.5 + h * 4.0) + h * 60.0);
  return smoothstep(0.38, 0.0, d) * (h - 0.975) * 40.0 * twinkle * smoothstep(0.03, 0.25, dir.y);
}
`;

const SKY_VERTEX = /* glsl */ `
varying vec3 vAtmoDir;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vAtmoDir = world.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * world;
  gl_Position.z = gl_Position.w * 0.99999;
}`;

const skyFragment = (env: boolean) => /* glsl */ `
varying vec3 vAtmoDir;
uniform sampler2D atmoMoonMap;
uniform float atmoMoonReady;
${ATMOSPHERE_GLSL}
void main() {
  vec3 dir = normalize(vAtmoDir);
  vec3 sky = atmoSkyBase(dir);
  float c = dot(dir, atmoSunDir);
  ${
    env
      ? ""
      : `
  // Sun disc with limb darkening, and stars.
  float disc = smoothstep(0.99997, 0.999985, c);
  sky += atmoSunDisc * disc * (0.6 + 0.4 * smoothstep(0.99997, 0.999995, c));
  // A direction on the sky sphere: no positional parallax or bank-dependent zoom.
  vec3 moonDir = normalize(vec3(${FLIGHT_MOON.x}, ${FLIGHT_MOON.y}, ${FLIGHT_MOON.z}.));
  vec3 moonRight = normalize(cross(moonDir, vec3(0.0, 1.0, 0.0)));
  vec3 moonUp = cross(moonRight, moonDir);
  float facing = dot(dir, moonDir);
  vec2 moonUv = vec2(dot(dir, moonRight), dot(dir, moonUp)) / (2.0 * ${FLIGHT_MOON.radius} * max(facing, 0.001)) + 0.5;
  if (facing > 0.0 && all(greaterThanEqual(moonUv, vec2(0.0))) && all(lessThanEqual(moonUv, vec2(1.0)))) {
    vec4 lunar = texture2D(atmoMoonMap, (moonUv - 0.5) * 0.875 + 0.5);
    float edge = 1.0 - smoothstep(0.96, 1.0, length(moonUv - 0.5) * 2.0);
    sky = mix(sky, lunar.rgb * 0.65, lunar.a * edge * atmoPhase.y * atmoMoonReady);
  }
  sky += vec3(0.85, 0.9, 1.0) * atmoStars(dir) * atmoPhase.y * (1.0 - atmoCloud.x);`
  }
  sky = mix(sky, atmoCloudLit * 1.1, atmoCirrus(dir));
  // The clear-sky model already contains its own haze; only weather haze
  // (fog, rain) is added on top, plus a thin band that hides the far city edge.
  float far = 1.0 - exp(-atmoOptical(atmoEyeHeight, max(dir.y, 0.0) * 40000.0, 40000.0) * mix(0.3, 1.0, atmoFog.w));
  far = max(far, 1.0 - smoothstep(0.0, 0.03, dir.y));
  vec3 fog = atmoFogColor(dir);
  vec3 color = mix(sky, fog, far);
  vec4 deck = dir.y > 0. ? atmoDeck(dir, ${env ? 3 : 5}) : vec4(0.);
  color = mix(color, deck.rgb, deck.a);
  if (dir.y < -0.01) color = mix(fog, atmoGround, smoothstep(0.0, 0.25, -dir.y));
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Sky dome material. `env` drops the sun disc and stars (environment bakes). */
export function createSkyMaterial(uniforms: AtmosphereUniforms, env = false) {
  return new THREE.ShaderMaterial({
    name: env ? "AtmosphereEnvSky" : "AtmosphereSky",
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    vertexShader: SKY_VERTEX,
    fragmentShader: skyFragment(env),
  });
}

/** Replace three's fog on a built-in material with the shared height fog. */
export function patchAtmosphereFog(material: THREE.Material, uniforms: AtmosphereUniforms) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <fog_pars_vertex>", "#ifdef USE_FOG\nvarying vec3 vAtmoRel;\n#endif")
      .replace(
        "#include <fog_vertex>",
        "#ifdef USE_FOG\nvAtmoRel = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <fog_pars_fragment>",
        `#ifdef USE_FOG\nvarying vec3 vAtmoRel;\n${ATMOSPHERE_GLSL}\n#endif`,
      )
      // The fog colour is linear radiance, as it is in the terrain and sky.
      // Apply it before the renderer's exposure and display colour conversion.
      .replace("#include <fog_fragment>", "")
      .replace("#include <tonemapping_fragment>",
        "#ifdef USE_FOG\ngl_FragColor.rgb = atmoApplyFog(gl_FragColor.rgb, vAtmoRel);\n#endif\n#include <tonemapping_fragment>");
  };
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${key()}|atmo1`;
  material.needsUpdate = true;
}
