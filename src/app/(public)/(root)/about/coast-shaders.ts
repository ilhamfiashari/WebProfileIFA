import * as THREE from "three";
import { ATMOSPHERE_GLSL, type AtmosphereUniforms } from "./atmosphere-shaders";
import { COAST, COAST_FARMS, COAST_RIVER, COAST_ROAD } from "./coast-world";

/** Ships whose wakes the sea shader draws. */
export const COAST_SHIPS = 38;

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
// x: terrain height, y: level of the water standing there (0 = the sea, more over a lake).
vec2 coastGround(vec2 w) { return texture2D(coastHeight, w / coastParams.x + 0.5).rg * coastParams.y; }
float coastElevation(vec2 w) { return coastGround(w).x; }`;

// The earth falls away from the camera: without it the sea would run to a flat, too-high horizon.
const CURVE = "12742000.0";

const SURFACE_VERTEX = /* glsl */ `
attribute float aCell;
${COAST_GLSL}
varying vec3 vRel;
varying vec2 vWorld;
varying float vCrest;
void main() {
  // Vertices stay on world-aligned positions of their own ring.
  vec2 world = position.xz + floor(coastOrigin / aCell) * aCell;
  vWorld = world;
  vec2 d = world - coastOrigin;
  vec2 ground = coastGround(world);
  float waterDepth = max(0.0, ground.y - ground.x);
  float dist2d = length(d);
  float isLake = step(0.5, ground.y);
  float seaAmp = (0.35 + coastSea.x * 1.35) * mix(1.0, 0.22, isLake);
  float waveMask = smoothstep(0.5, 16.0, waterDepth) * (1.0 - smoothstep(1800.0, 9500.0, dist2d)) * step(0.01, waterDepth);
  float t = coastParams.z;
  vec3 disp = vec3(0.0);
  float crest = 0.0;
  if (waveMask > 0.001) {
    // 4 directional 3D Gerstner swells displace ocean vertices for real undulating waves.
    vec2 dir0 = vec2(0.84, 0.54);
    float ph0 = dot(dir0, world) * 0.022 - t * 1.45;
    float a0 = 1.15 * seaAmp;
    disp += vec3(dir0.x * cos(ph0) * a0 * 0.45, sin(ph0) * a0, dir0.y * cos(ph0) * a0 * 0.45);
    crest += max(0.0, sin(ph0)) * 0.42;

    vec2 dir1 = vec2(-0.38, 0.92);
    float ph1 = dot(dir1, world) * 0.041 - t * 1.98 + 1.3;
    float a1 = 0.68 * seaAmp;
    disp += vec3(dir1.x * cos(ph1) * a1 * 0.45, sin(ph1) * a1, dir1.y * cos(ph1) * a1 * 0.45);
    crest += max(0.0, sin(ph1)) * 0.30;

    vec2 dir2 = vec2(0.96, -0.28);
    float ph2 = dot(dir2, world) * 0.078 - t * 2.75 + 2.7;
    float a2 = 0.34 * seaAmp;
    disp += vec3(dir2.x * cos(ph2) * a2 * 0.4, sin(ph2) * a2, dir2.y * cos(ph2) * a2 * 0.4);
    crest += max(0.0, sin(ph2)) * 0.18;

    vec2 dir3 = vec2(-0.76, -0.65);
    float ph3 = dot(dir3, world) * 0.13 - t * 3.45 + 4.1;
    float a3 = 0.18 * seaAmp;
    disp += vec3(dir3.x * cos(ph3) * a3 * 0.35, sin(ph3) * a3, dir3.y * cos(ph3) * a3 * 0.35);
    crest += max(0.0, sin(ph3)) * 0.10;

    disp *= waveMask;
    crest *= waveMask;
  }
  vCrest = crest;
  vec3 p = vec3(d.x + disp.x, max(ground.x, ground.y) + disp.y - dot(d, d) / ${CURVE}, d.y + disp.z);
  vRel = p - vec3(0.0, cameraPosition.y, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const coastRoadLine = COAST_ROAD.map(([z, x], i) => {
  if (!i) return "";
  const [start, a] = COAST_ROAD[i - 1];
  const [, p] = COAST_ROAD[Math.max(0, i - 2)];
  const [, q] = COAST_ROAD[Math.min(COAST_ROAD.length - 1, i + 1)];
  return `if (z < ${z.toFixed(1)}) {
    float t = (z - ${start.toFixed(1)}) / ${(z - start).toFixed(1)};
    return ${a.toFixed(1)} + 0.5 * t * (${(x - p).toFixed(1)} + t * (${(2 * p - 5 * a + 4 * x - q).toFixed(1)} + t * ${(3 * (a - x) + q - p).toFixed(1)}));
  }`;
}).join("\n");

const farmCentres = COAST_FARMS.map(({ x, z }) => `vec2(${x.toFixed(1)}, ${z.toFixed(1)})`).join(", ");

const SURFACE_FRAGMENT = /* glsl */ `
${ATMOSPHERE_GLSL}
${COAST_GLSL}
uniform vec3 coastAmbient;
uniform vec4 coastShips[${COAST_SHIPS}];
varying vec3 vRel;
varying vec2 vWorld;
varying float vCrest;
float coastRoadX(float z) {
  ${coastRoadLine}
  return ${COAST_ROAD[COAST_ROAD.length - 1][1].toFixed(1)};
}
void main() {
  float dist = length(vRel);
  vec2 tile = mod(vWorld + coastParams.x * 0.5, coastParams.x) - coastParams.x * 0.5;
  vec2 river = tile - vec2(${COAST_RIVER.x.toFixed(1)}, ${COAST_RIVER.lip.toFixed(1)});
  vec3 view = vRel / dist;
  float texel = coastParams.x * coastParams.w, t = coastParams.z;
  vec2 ground = coastGround(vWorld);
  float h = ground.x, lake = step(0.5, ground.y);
  float d1 = atmoFbm(vWorld / 190.0, 4), d2 = atmoFbm(vWorld / 41.0, 3);
  float near = 1.0 - smoothstep(3000.0, 26000.0, dist);
  // Height above the waterline; fine noise keeps the shore from following map texels.
  float shore = h - ground.y + (d1 - 0.5) * mix(9.0, 2.5, lake) * near;
  // Metres of ground under one pixel: detail finer than this fades out instead of shimmering.
  float foot = dist * coastSea.z / max(-view.y, 0.04);
  vec3 sun = atmoSunDir;
  float sunUp = smoothstep(-0.02, 0.08, sun.y);
  vec3 sunLight = atmoSunColor * sunUp;
  vec3 color;
  if (shore > 0.0) {
    float hx = coastElevation(vWorld + vec2(texel, 0.0)) - coastElevation(vWorld - vec2(texel, 0.0));
    float hz = coastElevation(vWorld + vec2(0.0, texel)) - coastElevation(vWorld - vec2(0.0, texel));
    vec3 n = normalize(vec3(-hx, 2.0 * texel, -hz));
    float micro = near * (1.0 - smoothstep(4.0, 22.0, foot));
    n = normalize(n + vec3(atmoNoise(vWorld / 23.0 + 7.0) - 0.5, 0.0, atmoNoise(vWorld / 23.0 + 31.0) - 0.5) * micro * 0.38);
    float slope = 1.0 - n.y;
    // Rainforest to the tree line, then bare volcanic scree; rock where it is steep, sand at the water.
    float trees = smoothstep(2350.0, 1450.0, h + (d1 - 0.5) * 520.0);
    // Broad crown groups remain readable at cruise altitude when individual
    // trees are smaller than a pixel. The near canopy adds individual detail.
    float crownGroups = smoothstep(0.3, 0.76, mix(d1, d2, 0.28));
    vec3 forest = mix(vec3(0.021, 0.09, 0.025), vec3(0.095, 0.177, 0.048), crownGroups) * (0.77 + 0.46 * d2);
    float strata = mix(d1, atmoFbm(tile / 880. + vec2(h * .0014, d1 * 1.8), 3), .58);
    vec3 scree = mix(vec3(.148,.137,.124), vec3(.257,.245,.22), smoothstep(.17,.76,strata));
    vec3 land = mix(scree, mix(forest, vec3(0.16, 0.24, 0.07), smoothstep(0.63, 0.84, d2) * 0.34), trees);
    // Farmland on the plains: plots of maize, rice, bare soil, palm groves and pasture between hedges and tracks.
    float farm = smoothstep(0.46, 0.57, atmoFbm(vWorld / 5200.0 + 9.0, 3)) * smoothstep(240.0, 110.0, shore) * smoothstep(0.1, 0.03, slope) * smoothstep(5.0, 16.0, shore);
    if (farm > 0.01) {
      vec2 fp = mat2(0.8, 0.6, -0.6, 0.8) * vWorld, plot = fp / vec2(190.0, 280.0), id = floor(plot), pf = fract(plot);
      float kind = atmoHash(id + 5.0), tone = atmoHash(id + 71.0);
      // Planting rows seven metres apart, visible only from close above.
      float rows = sin(pf.x * 170.5) * (1.0 - smoothstep(1.5, 5.0, foot));
      vec3 crop;
      if (kind < 0.3) crop = mix(vec3(0.3, 0.34, 0.07), vec3(0.46, 0.42, 0.11), tone) * (1.0 + 0.16 * rows);
      else if (kind < 0.52) crop = mix(vec3(0.14, 0.34, 0.07), vec3(0.24, 0.42, 0.1), tone) * (1.0 + 0.1 * rows);
      else if (kind < 0.66) crop = mix(vec3(0.27, 0.19, 0.12), vec3(0.36, 0.26, 0.17), tone) * (1.0 + 0.08 * rows);
      else if (kind < 0.84) {
        // Palms stand on a regular grid: dark crowns over pale ground.
        float crown = smoothstep(0.42, 0.2, length(fract(fp / 9.0) - 0.5));
        crop = mix(vec3(0.24, 0.22, 0.1), vec3(0.05, 0.15, 0.04), mix(0.6, crown, 1.0 - smoothstep(2.0, 7.0, foot)));
      } else crop = mix(vec3(0.19, 0.28, 0.08), vec3(0.26, 0.32, 0.1), tone);
      float edge = min(min(pf.x, 1.0 - pf.x) * 190.0, min(pf.y, 1.0 - pf.y) * 280.0);
      crop = mix(crop, mix(vec3(0.04, 0.08, 0.03), vec3(0.3, 0.26, 0.2), step(0.5, fract(tone * 7.0))), 1.0 - smoothstep(2.0, 5.0 + foot, edge));
      land = mix(land, crop, farm);
    }
    // Forest canopy from close above: separate crowns, each its own green, with dark gaps between them.
    float canopy = (1.0 - smoothstep(2.0, 9.0, foot)) * trees * (1.0 - farm) * (1.0 - smoothstep(0.3, 0.6, slope));
    if (canopy > 0.01) {
      vec2 gp = vWorld / 13.0, gi = floor(gp), gf = fract(gp);
      float nearest = 1.0, tint = 0.5;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y));
        float r = atmoHash(gi + o);
        float d = length(o + vec2(r, fract(r * 57.31)) * 0.8 + 0.1 - gf) / (0.45 + 0.35 * fract(r * 13.7));
        if (d < nearest) { nearest = d; tint = r; }
      }
      land = mix(land, land * (0.5 + (1.0 - smoothstep(0.0, 1.0, nearest))) * (0.8 + 0.4 * tint), canopy);
    }
    land = mix(land, scree, smoothstep(0.22, 0.51, slope));
    // Subtle terraced agriculture contours on gentle volcanic foothills.
    float terraceMask = smoothstep(35.0, 90.0, h) * smoothstep(420.0, 220.0, h) * smoothstep(0.22, 0.07, slope) * smoothstep(0.02, 0.08, slope) * smoothstep(0.45, 0.62, atmoFbm(vWorld / 3800.0 + 17.0, 3));
    if (terraceMask > 0.01) {
      float stepBand = sin(h * 0.55 + d2 * 3.0);
      vec3 paddy = mix(vec3(0.13, 0.27, 0.07), vec3(0.24, 0.33, 0.09), 0.5 + 0.5 * stepBand);
      land = mix(land, paddy, terraceMask * 0.65);
    }
    // Dry pale sand beach, darkening smoothly into wet sand right at the water's edge.
    float beach = smoothstep(9.0, 1.5, shore) * smoothstep(0.24, 0.04, slope);
    vec3 sand = mix(vec3(0.58, 0.49, 0.34), vec3(0.32, 0.27, 0.19), smoothstep(2.4, 0.2, shore));
    land = mix(land, sand, beach);
    // Coastal villages on low, level ground: roofs & paved lots nearby, pale warm cluster from afar.
    float settled = smoothstep(0.52, 0.68, atmoFbm(vWorld / 2700.0 + 3.0, 3)) * smoothstep(150.0, 25.0, h) * smoothstep(3.0, 9.0, shore) * smoothstep(0.16, 0.04, slope);
    float roof = atmoHash(floor(vWorld / 22.0));
    float fine = 1.0 - smoothstep(2500.0, 11000.0, dist);
    vec3 townPad = mix(vec3(0.34, 0.33, 0.31), vec3(0.46, 0.44, 0.41), d2);
    land = mix(land, townPad, settled * 0.35);
    land = mix(land, mix(vec3(0.62, 0.58, 0.52), vec3(0.52, 0.24, 0.15), step(0.82, roof)), mix(settled * 0.34, step(0.66, roof) * settled, fine));
    // A continuous two-lane road follows the foothills above the bay. Markings
    // resolve up close; from altitude the asphalt and gravel shoulder read as one.
    float z = tile.y;
    if (z > 7350.0 && z < 23200.0 && tile.x > -11400.0 && tile.x < -8230.0) {
      float roadDist = abs(tile.x - coastRoadX(z));
      float blur = clamp(foot * 0.46, 0.7, 60.0);
      float route = smoothstep(7350.0, 7800.0, z) * (1.0 - smoothstep(21800.0, 23200.0, z)) * smoothstep(2.0, 10.0, shore);
      float roadBand = (1.0 - smoothstep(13.5 - blur, 13.5 + blur, roadDist)) * route * min(1.0, 18.0 / blur);
      vec3 asphalt = mix(vec3(0.33, 0.28, 0.20), vec3(0.09, 0.102, 0.115), 1.0 - smoothstep(7.0 - blur, 8.5 + blur, roadDist));
      land = mix(land, asphalt, roadBand);
      float line = 1.0 - smoothstep(0.10, 0.32 + blur * 0.15, roadDist);
      land = mix(land, vec3(0.71, 0.62, 0.35), line * roadBand * (1.0 - smoothstep(2.0, 6.0, blur)) * step(0.58, fract(z / 18.0)));
    }
    // Grazed paddocks read as shorter grass from the air, with a dirt
    // service lane and the worn track between field gates.
    const vec2 farms[${COAST_FARMS.length}] = vec2[${COAST_FARMS.length}](${farmCentres});
    for (int i = 0; i < ${COAST_FARMS.length}; i++) {
      vec2 f = tile - farms[i];
      if (abs(f.x) > 485.0 || abs(f.y) > 450.0) continue;
      float edge = max(abs(f.x) - 205.0, abs(f.y + 44.0) - 176.0);
      float field = 1.0 - smoothstep(-2.0, 16.0, edge + (d2 - 0.5) * 6.0);
      float growth = 0.7 + d1 * 0.37 + d2 * 0.12;
      vec3 meadow = mix(vec3(0.137, 0.214, 0.067), vec3(0.18, 0.248, 0.086), smoothstep(-20.0, 20.0, f.x)) * growth;
      float trail = 1.0 - smoothstep(3.0, 11.0, abs(f.x));
      land = mix(land, mix(meadow, vec3(0.26, 0.22, 0.151), trail * 0.78), field * 0.96);
      float lane = (1.0 - smoothstep(4.0, 11.0, abs(f.y - 161.0))) * (1.0 - smoothstep(196.0, 249.0, abs(f.x)));
      float walkX = sin((f.y - 161.0) / 74.0) * 37.0;
      float path = (1.0 - smoothstep(2.0, 7.0 + min(5.0, foot * 0.16), abs(f.x - walkX)))
        * smoothstep(155.0, 170.0, f.y) * (1.0 - smoothstep(399.0, 448.0, f.y));
      float hillsideZ = 161.0 + 28.0 * sin((abs(f.x) - 179.0) / 70.0);
      float branch = (1.0 - smoothstep(1.8, 6.5 + min(4.0, foot * 0.13), abs(f.y - hillsideZ)))
        * smoothstep(180.0, 211.0, f.x) * (1.0 - smoothstep(426.0, 480.0, f.x));
      land = mix(land, vec3(0.30, 0.25, 0.17) * growth, max(lane, max(path, branch) * smoothstep(3.0, 12.0, shore)) * 0.88);
    }
    // Relief shadow: three samples toward the sun, longer when it is low.
    float reach = max(length(sun.xz), 0.05), lit = 1.0;
    vec2 toward = sun.xz / reach;
    float gain = sun.y / reach;
    for (int i = 0; i < 3; i++) {
      float stride = 260.0 * pow(3.2, float(i));
      lit = min(lit, 1.0 - smoothstep(0.0, 40.0 + stride * 0.06, coastElevation(vWorld + toward * stride) - h - gain * stride - 12.0));
    }
    // Surrounding relief limits the sky visible to a valley floor.
    float bowl = (coastElevation(vWorld + vec2(580.,320.)) + coastElevation(vWorld - vec2(580.,320.))) * .5 - h;
    float skylight = 1.0 - .27 * smoothstep(10., 160., bowl);
    color = land * (coastAmbient * (.7 + .55 * n.y) * skylight + sunLight * max(dot(n, sun), 0.0) * lit * .42);
    if (h > 2420.0) {
      // Wind scours steep exposed rock; snow remains in the sheltered high gullies.
      float snowLine = h + (atmoFbm(vWorld / 1060.0, 4) - 0.5) * 1280.0
        + (d1 - 0.5) * 260.0 + n.z * 170.0 - slope * 1100.0;
      snowLine += clamp(bowl, -170., 160.) * 2.6 + (strata - .45) * 720.;
      float snow = smoothstep(2760.0, 3360.0, snowLine) * (1.0 - smoothstep(0.13, 0.5, slope));
      vec3 ice = mix(vec3(0.61, 0.73, 0.86), vec3(0.91, 0.95, 0.97), smoothstep(0.16, 0.84, d2));
      vec3 skySnow = mix(vec3(0.24, 0.29, 0.40), vec3(0.042, 0.065, 0.10), atmoPhase.y);
      vec3 snowLight = coastAmbient * 0.52 + skySnow + sqrt(max(sunLight, vec3(0.0))) * max(dot(n, sun), 0.0) * lit * 0.46;
      color = mix(color, ice * snowLight, snow);
    }
    color *= 1.0 - atmoWet * 0.22;
    // After dark only the settlements emit light.
    color += vec3(1.0, 0.72, 0.38) * atmoPhase.y * mix(settled * 0.07, step(0.8, roof) * settled * 1.8, fine);
    if (abs(river.x) < 250.0 && river.y > -3150.0 && river.y < 700.0) {
      // The river narrows over the lip; flow streaks accelerate down the face.
      float fall = smoothstep(-340.0, -90.0, river.y) * (1.0 - smoothstep(100.0, 340.0, river.y));
      float flowX = river.x - (sin(river.y / 340.0) * 38.0 + sin(river.y / 136.0) * 15.0) * (1.0 - fall * 0.75);
      float spread = mix(24.0, 48.0, fall) + smoothstep(60.0, 320.0, river.y) * 22.0;
      float margin = (d2 - 0.5) * 12.0 + min(foot, 34.0) * 0.7;
      float channel = (1.0 - smoothstep(spread - margin, spread + 8.0 + margin, abs(flowX))) * smoothstep(-3110.0, -2400.0, river.y);
      vec2 stream = vec2(flowX / 14.0, h / 110.0 + t * 0.78 - river.y / 90.0);
      float aerated = mix(atmoNoise(stream), 0.57, smoothstep(9.0, 28.0, foot)) * 0.58 + 0.42;
      vec3 waterLight = coastAmbient * 1.18 + mix(vec3(0.08, 0.14, 0.20), vec3(0.025, 0.055, 0.09), atmoPhase.y)
        + sqrt(max(sunLight, vec3(0.0))) * (0.12 + max(dot(n, sun), 0.0) * 0.25);
      vec3 cascade = mix(vec3(0.14, 0.35, 0.37), vec3(0.78, 0.90, 0.93) * aerated, fall * 0.94 + 0.06);
      color *= 1.0 - (1.0 - smoothstep(spread, spread + 34.0, abs(flowX))) * 0.29;
      color = mix(color, cascade * waterLight, channel);
    }
  } else {
    // A lake is sheltered: a fraction of the sea's waves, no surf, no ships.
    float depth = -shore, sea = coastSea.x * mix(1.0, 0.25, lake);
    vec2 windPatch = vec2(atmoNoise(vWorld / 1730.0), atmoNoise(vWorld / 2130.0 + 8.));
    float warp = windPatch.x * 6.0, kept = 0.0;
    vec2 tilt = vec2(0.0);
    float crestEnergy = vCrest;
    // 8 multi-directional Gerstner-sharpened wave trains (long ocean swells down to wind chop).
    for (int i = 0; i < 8; i++) {
      float fi = float(i), lambda = 440.0 * pow(0.47, fi), k = 6.2832 / lambda;
      float angle = 0.72 + sin(fi * 2.31 + 0.4) * 1.18 + fi * 0.42;
      vec2 dir = vec2(cos(angle), sin(angle));
      float fade = 1.0 - smoothstep(lambda * 0.18, lambda * 0.85, foot);
      // Domain-warped wave fronts break into realistic interlocking crests instead of regular stripes.
      float bend = warp * (1.0 + fi * 0.28) + atmoNoise(vWorld / (lambda * 1.25) + fi * 17.3) * 8.5;
      float phase = dot(dir, vWorld) * k - sqrt(9.81 * k) * t * (1.0 + sea * 0.14) + bend;
      float s = sin(phase);
      float c = cos(phase);
      // Steepness sharpens wave ridges (trochoidal Gerstner profile).
      float steep = 1.0 + 0.38 * max(0.0, s) * (0.4 + sea * 0.8);
      float amp = (0.026 + sea * 0.088) * mix(0.24, 1.05, fi / 7.0) * fade;
      tilt += dir * c * steep * amp;
      crestEnergy += max(0.0, s) * mix(0.18, 0.06, fi / 7.0) * fade;
      kept += fade;
    }
    float rough = clamp(1.0 - kept / 8.0 + coastSea.y * 0.28, 0.0, 1.0);
    float crisp = 1.0 - smoothstep(1.0, 8.5, foot);
    // Fine capillary ripples + raindrop micro-rings on close water.
    vec2 capUvA = vWorld / 2.9 + vec2(t * 0.85, -t * 0.62);
    vec2 capUvB = vWorld / 1.45 + vec2(-t * 1.15, t * 0.92);
    tilt += (vec2(atmoNoise(capUvA) - 0.5, atmoNoise(capUvA + 19.0) - 0.5) * 0.72
      + vec2(atmoNoise(capUvB) - 0.5, atmoNoise(capUvB + 37.0) - 0.5) * 0.42)
      * crisp * (0.12 + sea * 0.28 + coastSea.y * 0.34);
    if (coastSea.y > 0.05 && crisp > 0.05) {
      vec2 rCell = vWorld / 4.2, rId = floor(rCell);
      float rSeed = atmoHash(rId);
      float rAge = fract(t * (0.95 + rSeed * 0.6) + rSeed * 6.3);
      vec2 rDelta = fract(rCell) - 0.5;
      float rRing = smoothstep(0.08, 0.0, abs(length(rDelta) - rAge * 0.44)) * (1.0 - rAge);
      tilt += normalize(rDelta + 0.001) * rRing * coastSea.y * crisp * 0.36;
    }
    vec3 n = normalize(vec3(-tilt.x, 1.0, -tilt.y));
    // Schlick Fresnel reflection.
    float ndotv = max(dot(-view, n), 0.0);
    float fresnel = (0.02 + 0.98 * pow(1.0 - ndotv, 5.0)) * (1.0 - rough * 0.32) * mix(1.0, 0.52, lake);
    vec3 r = reflect(view, n);
    r = normalize(vec3(r.x, abs(r.y) + 0.02, r.z));
    vec3 sky = mix(atmoSkyBase(r), mix(atmoCloudShade, atmoCloudLit, 0.5), smoothstep(0.5, 1.0, atmoCloud.x) * 0.6);
    // Physically-inspired water absorption: sandy turquoise shallows -> emerald mid-water -> deep cobalt ocean.
    vec3 glow = coastAmbient * 1.42 + sunLight * 0.32 * max(sun.y, 0.0);
    vec3 shallowCol = mix(vec3(0.035, 0.34, 0.33), vec3(0.05, 0.17, 0.12), lake);
    vec3 midCol = mix(vec3(0.012, 0.12, 0.18), vec3(0.02, 0.08, 0.07), lake);
    vec3 deepCol = mix(vec3(0.005, 0.028, 0.068), vec3(0.011, 0.042, 0.038), lake);
    vec3 body = mix(shallowCol, midCol, 1.0 - exp(-depth / 6.5));
    body = mix(body, deepCol, 1.0 - exp(-depth / 18.0)) * glow;
    body *= .84 + .38 * windPatch.y;
    // Subsurface scattering (SSS): sunlight refracting turquoise-emerald through backlit wave crests.
    float sssFacing = pow(clamp(dot(view, normalize(sun + n * 0.45)), 0.0, 1.0), 3.6);
    float sssCrest = clamp(crestEnergy * 0.85, 0.0, 1.2) * (0.25 + 0.75 * smoothstep(2.0, 22.0, depth));
    vec3 sssColor = mix(vec3(0.03, 0.46, 0.42), vec3(0.08, 0.54, 0.44), smoothstep(20.0, 3.0, depth));
    body += sssColor * sunLight * (sssFacing * 0.55 + 0.16 * max(0.0, dot(n, sun))) * sssCrest * (1.0 - lake * 0.7);
    // Coral and seagrass darken patches of the shallows.
    body = mix(body, vec3(0.028, 0.095, 0.078) * glow, smoothstep(0.55, 0.75, atmoFbm(vWorld / 260.0, 3)) * smoothstep(14.0, 4.0, depth) * smoothstep(0.6, 2.5, depth) * 0.6 * (1.0 - lake));
    // Animated shallow-water caustics sparkling on the sandy seafloor.
    float causticMask = smoothstep(6.5, 0.6, depth) * smoothstep(0.08, 0.55, depth) * (1.0 - smoothstep(140.0, 1800.0, dist)) * (1.0 - lake * 0.75);
    if (causticMask > 0.01) {
      float cA = abs(atmoNoise(vWorld / 5.2 + vec2(t * 0.42, t * 0.28)) - 0.5);
      float cB = abs(atmoNoise(vWorld / 3.7 - vec2(t * 0.35, -t * 0.48) + 11.0) - 0.5);
      float caustic = pow(1.0 - min(1.0, (cA + cB) * 2.4), 3.0);
      body += vec3(0.45, 0.78, 0.74) * sunLight * caustic * causticMask * 0.52;
    }
    body = mix(vec3(0.56, 0.47, 0.33) * glow * 0.72, body, 1.0 - exp(-depth / 1.65));
    color = mix(body, sky, fresnel);
    // Dual-lobe sun glitter (sharp diamond sparkle + warm golden sheen) and moon path at night.
    vec3 halfSun = normalize(-view + sun);
    float nhSun = max(dot(n, halfSun), 0.0);
    color += sunLight * (pow(max(dot(r, sun), 0.0), mix(1100.0, 48.0, rough)) * mix(2.6, 0.25, rough)
      + pow(nhSun, mix(260.0, 26.0, rough)) * mix(0.42, 0.08, rough));
    color += vec3(0.58, 0.66, 0.86) * coastMoon.w * pow(max(dot(r, coastMoon.xyz), 0.0), mix(620.0, 34.0, rough)) * mix(1.6, 0.18, rough);
    // Multi-layered surf: two staggered wave trains rolling shoreward + lacy foam breakup.
    float breakup = atmoNoise(vWorld / 5.8 + t * 0.18);
    float foamWeb = atmoNoise(vWorld / 2.6 - t * 0.22 + breakup * 1.4);
    float shorePhase = depth * 1.65 + t * 1.35 + atmoNoise(vWorld / 44.0) * 5.2;
    float crestA = pow(0.5 + 0.5 * sin(shorePhase), 5.0);
    float crestB = pow(0.5 + 0.5 * sin(shorePhase * 0.62 - 1.4), 6.0);
    float surf = ((crestA * 0.78 + crestB * 0.48) * smoothstep(7.2, 0.45, depth) + smoothstep(1.25, 0.08, depth) * 0.92)
      * smoothstep(0.22, 0.62, breakup * 0.65 + foamWeb * 0.45 + crestA * 0.25);
    surf = mix(smoothstep(4.8, 0.0, depth) * 0.55, surf, 1.0 - smoothstep(4200.0, 16500.0, dist)) * (1.0 - lake * 0.92);
    // Dynamic wind-driven whitecaps forming along steep wave crests.
    float steepMask = smoothstep(0.32, 0.82, crestEnergy + length(tilt) * 0.85);
    float caps = smoothstep(0.58, 0.86, (breakup * 0.6 + foamWeb * 0.4) * (0.45 + sea * 0.65) + steepMask * 0.35)
      * (1.0 - smoothstep(700.0, 10500.0, dist)) * smoothstep(0.25, 0.95, sea) * (1.0 - lake * 0.9);
    float wake = 0.0;
    for (int i = 0; i < ${COAST_SHIPS}; i++) {
      vec4 ship = coastShips[i];
      if (ship.w <= 0.0) continue;
      vec2 p = vRel.xz - ship.xy, ahead = vec2(sin(ship.z), -cos(ship.z));
      float behind = -dot(p, ahead) - ship.w * 0.45, side = dot(p, vec2(-ahead.y, ahead.x));
      if (behind <= 0.0 || behind > ship.w * 6.0) continue;
      float fade = 1.0 - behind / (ship.w * 6.0);
      // Two faint Kelvin arms at 19.5 degrees and the churned track between them, both breaking up as they age.
      wake += smoothstep(ship.w * 0.03 + behind * 0.022, 0.0, abs(abs(side) - behind * 0.354 - ship.w * 0.07)) * fade * fade * 0.32 * (0.4 + 0.6 * breakup);
      wake += exp(-pow(side / (ship.w * 0.07 + behind * 0.03), 2.0)) * fade * fade * 0.62 * (0.45 + 0.55 * breakup);
    }
    float plunge = 0.0;
    if (lake > 0.5 && abs(river.x) < 258.0 && abs(river.y - 620.0) < 382.0) {
      float radius = length(vec2(river.x - 15.0, (river.y - 354.0) * 0.60));
      float eddies = 0.55 + 0.45 * sin(radius / 11.0 - t * 2.4 + breakup * 4.0);
      plunge = exp(-pow(radius / 109.0, 2.0)) * (0.67 + 0.22 * eddies);
    }
    color = mix(color, vec3(0.88, 0.92, 0.95) * (coastAmbient * 1.24 + sunLight * 0.38), clamp(surf + caps + wake + plunge, 0.0, 1.0));
  }
  color += vec3(0.5, 0.56, 0.75) * atmoFlash.w * 0.12;
  gl_FragColor = vec4(atmoApplyFog(color, vRel), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const material = (name: string, vertexShader: string, fragmentShader: string, atmosphere: AtmosphereUniforms, coast: CoastUniforms, extra: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ name, vertexShader, fragmentShader, fog: false, uniforms: { ...atmosphere, ...coast } as unknown as Record<string, THREE.IUniform>, ...extra });

export const createCoastSurfaceMaterial = (atmosphere: AtmosphereUniforms, coast: CoastUniforms) => material("CoastSurface", SURFACE_VERTEX, SURFACE_FRAGMENT, atmosphere, coast);
