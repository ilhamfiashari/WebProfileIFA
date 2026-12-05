import { lighting } from "./desk-shaders";

/**
 * GLSL for the two studio mascots. Both use the desk renderer's room lights
 * (`lighting`) and add an image-based term from a procedural room environment
 * (sky and floor, the bright window, the lamp's hot spot, the CRT and the
 * shelf neon), so painted and gold metal reflect the same room the photo
 * shows. Per-vertex `aMat` holds metalness, roughness, coat (> 0 clear coat,
 * < 0 fabric sheen) and a tag for special surfaces.
 */
export const mascotVertex = /* glsl */ `
attribute vec3 aAlbedo;
attribute vec4 aMat;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocal;
varying vec3 vAlbedo;
varying vec4 vMat;
varying vec2 vUv;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vLocal = position;
  vAlbedo = aAlbedo;
  vMat = aMat;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const mascotFragment = /* glsl */ `
${lighting}
uniform float uMascotGain;
#ifdef ROBOT
uniform vec3 uGlowColor;
uniform float uGlowLevel;
uniform vec3 uThrustColor;
uniform float uThrust;
uniform vec4 uFlameLight[2];
uniform vec3 uFlameTint;
uniform float uEvo;
uniform float uEvo2;
uniform float uEvoTime;
#endif
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocal;
varying vec3 vAlbedo;
varying vec4 vMat;
varying vec2 vUv;

vec3 roomEnv(vec3 R, vec3 P) {
  vec3 c = mix(uGround * 1.5, uSky * 1.9, smoothstep(-0.35, 0.65, R.y));
  float w = max(dot(R, uWinDir), 0.0);
  c += uWinColor * (pow(w, 5.0) * 1.8 + pow(w, 36.0) * 2.6);
  vec3 L = normalize(uLampPos - P);
  c += uLampColor * pow(max(dot(R, L), 0.0), 28.0) * 1.1;
  c += uCrtColor * pow(max(dot(R, normalize(uCrtPos - P)), 0.0), 6.0) * 1.3;
  c += uFillColor * pow(max(dot(R, normalize(uFillPos - P)), 0.0), 8.0) * 0.9;
  return c;
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 albedo = vAlbedo;
  float metal = vMat.x;
  float rough = vMat.y;
  float coat = vMat.z;
  int tag = int(vMat.w + 0.5);
#ifdef ROBOT
  // Blue Evolution (Lv.1 & Lv.2): crimson armor transforms into metallic electric sapphire blue.
  if (uEvo > 0.001 && tag == 0) {
    float isRed = smoothstep(0.18, 0.42, albedo.r - albedo.g);
    float isGold = smoothstep(0.55, 0.85, metal) * smoothstep(0.35, 0.65, albedo.g);
    vec3 evoBlue = mix(vec3(0.06, 0.36, 0.96), vec3(0.03, 0.22, 1.0), uEvo2);
    vec3 evoTrim = mix(vec3(0.55, 0.86, 1.0), vec3(0.74, 0.94, 1.0), uEvo2);
    albedo = mix(albedo, evoBlue, isRed * uEvo);
    albedo = mix(albedo, evoTrim, isGold * uEvo * 0.82);
    metal = mix(metal, 0.88, isRed * uEvo * 0.65);
    rough = mix(rough, 0.17, uEvo * 0.45);
  }
#endif
#ifdef PROFESSOR
  if (tag == 6) {
    // Blazer front: white shirt in the V of the lapels, a tie and two buttons.
    float y = vLocal.y;
    float front = smoothstep(0.004, 0.01, vLocal.z);
    float vee = step(0.071, y) * step(abs(vLocal.x), (y - 0.071) * 0.3 + 0.0008) * front;
    float tie = step(abs(vLocal.x), 0.0016 - (0.097 - y) * 0.01) * step(0.074, y) * step(y, 0.097) * front;
    float lapel = (1.0 - smoothstep(0.0, 0.0007, abs(abs(vLocal.x) - (y - 0.071) * 0.3 - 0.0012))) * step(0.071, y) * front;
    vec2 b1 = vec2(vLocal.x, y - 0.064);
    vec2 b2 = vec2(vLocal.x, y - 0.055);
    float button = (1.0 - smoothstep(0.0009, 0.0013, min(length(b1), length(b2)))) * front;
    albedo = mix(albedo, vec3(0.62, 0.64, 0.66), vee);
    albedo = mix(albedo, vec3(0.16, 0.03, 0.04), tie * vee);
    albedo = mix(albedo, albedo * 0.45, max(lapel, button * 0.8));
    coat = mix(coat, -0.15, vee);
  }
#endif
  float wrap = tag == 8 ? 0.6 : coat < 0.0 ? 0.42 : 0.2;
  vec3 diff = shade(vWorld, N, V, albedo * (1.0 - metal), wrap, 0.0, 1.0, 1.0);
  float shin = mix(10.0, 160.0, (1.0 - rough) * (1.0 - rough));
  vec3 spec = shade(vWorld, N, V, vec3(0.0), 0.0, (0.05 + metal * 0.9) * (1.15 - rough), shin, 1.0);
  float nv = max(dot(N, V), 0.0);
  float fres = pow(1.0 - nv, 5.0);
  vec3 R = reflect(-V, N);
  vec3 env = roomEnv(normalize(mix(R, N, rough * rough)), vWorld);
  vec3 F0 = mix(vec3(0.04), albedo, metal);
  vec3 col = diff + spec * mix(vec3(1.0), albedo, metal);
  col += env * (F0 + (1.0 - F0) * fres * (1.0 - rough)) * (1.0 - rough * 0.6);
  if (coat > 0.0) col += (roomEnv(R, vWorld) * (0.035 + 0.6 * fres) + spec * 0.35) * coat;
  // Fabric and hair: a soft sheen toward grazing angles.
  if (coat < 0.0) col += (uSky + uGround + uWinColor * 0.3) * pow(1.0 - nv, 2.2) * (-coat) * (albedo + 0.04) * 3.0;
  // Skin: light scattering under the surface warms the shadow side.
  if (tag == 8) col += albedo * vec3(0.5, 0.16, 0.1) * (uSky + uGround + uWinColor * 0.4) * (1.0 - max(dot(N, uWinDir), 0.0) * 0.5);
  col *= uMascotGain;
#ifdef ROBOT
  // The thruster flames light the legs and the underside close to them.
  for (int i = 0; i < 2; i++) {
    vec3 q = uFlameLight[i].xyz - vWorld;
    float d2 = dot(q, q);
    col += (albedo + 0.06) * uFlameTint * uFlameLight[i].w * (0.25 + 0.75 * max(dot(N, q * inversesqrt(d2 + 1e-8)), 0.0)) * 0.0005 / (d2 + 0.0005);
  }
  // Emissive parts stay below the tone curve's shoulder so they keep their saturation.
  if (uEvo > 0.001 && tag == 0) {
    // Roaring fiery electric-blue plasma ki rim-glow climbing along the armor.
    float kiSpeed = 17.0 + uEvo2 * 8.0;
    float kiWave = 0.56 + 0.44 * sin(vLocal.y * 135.0 - uEvoTime * kiSpeed + vLocal.x * 55.0) * cos(vLocal.z * 85.0 - uEvoTime * 12.0);
    float rim = pow(1.0 - nv, 2.0);
    vec3 blueRim = mix(vec3(0.05, 0.42, 1.0), vec3(0.58, 0.94, 1.0), rim);
    col += blueRim * (rim * (1.55 + 0.55 * uEvo2) + 0.16) * kiWave * uEvo;
  }
  // Lv.1 eyes glow electric ice-blue; Lv.2 eyes ignite into fierce crimson RED.
  vec3 lv1Eye = mix(uGlowColor, vec3(0.28, 0.88, 1.0), uEvo);
  vec3 eyeGlow = mix(lv1Eye, vec3(1.0, 0.07, 0.04), uEvo2);
  vec3 coreGlow = mix(uGlowColor, mix(vec3(0.24, 0.82, 1.0), vec3(0.52, 0.92, 1.0), uEvo2), uEvo);
  vec3 thrustGlow = mix(uThrustColor, vec3(0.22, 0.78, 1.0), uEvo);
  if (tag == 1) col = eyeGlow * uGlowLevel * (1.0 + 0.35 * uEvo + 0.45 * uEvo2) * (0.72 + 0.52 * smoothstep(0.9, 0.2, length(vUv - 0.5) * 2.0));
  if (tag == 2) {
    float r = length(vUv - 0.5) * 2.0;
    col = mix(col, coreGlow * uGlowLevel * (1.0 + 0.45 * uEvo + 0.25 * uEvo2) * (0.45 + 0.9 * (1.0 - r * r)), smoothstep(1.0, 0.75, r));
  }
  if (tag == 3) col = mix(col, thrustGlow * uThrust * (2.6 + 0.85 * uEvo), 0.92);
#endif
  gl_FragColor = vec4(toneMap(col), 1.0);
}
`;

/** Soft additive glow sprites (eyes, chest core, repulsors): colour with zero alpha. */
export const glowVertex = /* glsl */ `
attribute vec3 aColor;
attribute float aSize;
uniform float uFocalPx;
varying vec3 vColor;
void main() {
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uFocalPx / -mv.z;
}
`;

export const glowFragment = /* glsl */ `
varying vec3 vColor;
void main() {
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r = dot(d, d);
  float g = exp(-r * 5.0) * 0.8 + exp(-r * 18.0) * 0.6;
  gl_FragColor = vec4(vColor * g * smoothstep(1.0, 0.7, r), 0.0);
}
`;

/** Thin thruster trail: a camera-facing ribbon, added to the photo. */
export const trailVertex = /* glsl */ `
attribute float aFade;
attribute float aSide;
varying float vFade;
varying float vSide;
void main() {
  vFade = aFade;
  vSide = aSide;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const trailFragment = /* glsl */ `
uniform vec3 uTrailColor;
varying float vFade;
varying float vSide;
void main() {
  float across = exp(-vSide * vSide * 3.5);
  gl_FragColor = vec4(uTrailColor * vFade * across, 0.0);
}
`;

export const wallVertex = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/**
 * The pegboard behind the robot: a soft occlusion shadow (alpha, darkening
 * the photo) and the repulsor/eye light spilling on the wall (colour with
 * zero alpha, added). Written unblended into the cleared canvas.
 */
export const wallFragment = /* glsl */ `
uniform vec4 uShadow;
uniform vec3 uSpillPos[3];
uniform vec3 uSpillColor[3];
varying vec3 vWorld;
void main() {
  vec2 d = (vWorld.xy - uShadow.xy) / uShadow.z;
  float shadow = uShadow.w * exp(-dot(d, d) * 1.6);
  vec3 add = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    vec3 q = vWorld - uSpillPos[i];
    float gap = max(abs(q.z), 0.02);
    add += uSpillColor[i] * exp(-dot(q.xy, q.xy) / (gap * gap * 2.2)) * 0.02 / gap;
  }
  // Only the wall above the desk top is visible (y 0 is the desk, behind it).
  float above = step(0.0, vWorld.y);
  gl_FragColor = vec4((1.0 - exp(-add)) * above, shadow * above);
}
`;

/** Contact and cast shadow of the professor's display base on the desk (premultiplied black). */
export const footVertex = wallVertex;
export const footFragment = /* glsl */ `
uniform vec4 uFoot;
uniform float uFootCast;
varying vec3 vWorld;
void main() {
  vec2 p = vWorld.xz - uFoot.xy;
  float d = length(p) - uFoot.z;
  float a = 0.82 * exp(-max(d, 0.0) / 0.0018);
  a = max(a, 0.45 * exp(-max(d, 0.0) / 0.008));
  float dc = length((p - vec2(-0.014, 0.016)) / vec2(1.25, 1.0)) - uFoot.z;
  a = max(a, uFootCast * (1.0 - smoothstep(-0.01, 0.03, dc)));
  gl_FragColor = vec4(0.0, 0.0, 0.0, a * step(0.0, d + 0.0005));
}
`;

/**
 * Thruster flames: one camera-facing quad per nozzle, stretched along the
 * exhaust axis. `aCorner` is (across -1..1, along 0..1, flame index).
 */
export const flameVertex = /* glsl */ `
uniform vec4 uFlameA[6];
uniform vec4 uFlameB[6];
attribute vec3 aCorner;
varying vec2 vUv;
varying float vSeed;
varying float vPower;
varying float vBase;
void main() {
  vec4 a = uFlameA[0];
  vec4 b = uFlameB[0];
  for (int k = 0; k < 6; k++) {
    if (abs(float(k) - aCorner.z) < 0.5) {
      a = uFlameA[k];
      b = uFlameB[k];
    }
  }
  vec3 axis = b.xyz;
  vec3 view = normalize(cameraPosition - a.xyz);
  vec3 side = cross(axis, view);
  float s = length(side);
  side = s > 1e-4 ? side / s : vec3(1.0, 0.0, 0.0);
  // Seen down its axis the flame shortens and rounds out.
  float len = a.w * mix(0.35, 1.0, s);
  float w = b.w * (1.0 + (1.0 - s) * 0.8);
  float back = w * 0.45;
  vec3 p = a.xyz + axis * mix(-back, len, aCorner.y) + side * aCorner.x * w;
  vUv = aCorner.xy;
  vSeed = aCorner.z * 1.37;
  vPower = len > 0.0 ? clamp(len / (w * 9.0), 0.0, 1.0) : 0.0;
  vBase = back / max(back + len, 1e-5);
  gl_Position = len > 1e-5 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`;

/** Hot white core, yellow and orange body, a soft blue base at the nozzle; additive. */
export const flameFragment = /* glsl */ `
uniform float uTime;
uniform float uFlameGain;
varying vec2 vUv;
varying float vSeed;
varying float vPower;
varying float vBase;
void main() {
  float y = (vUv.y - vBase) / max(1.0 - vBase, 1e-3);
  float r = abs(vUv.x);
  // Turbulent flicker: the tip breathes and the body wavers.
  float t = uTime + vSeed * 3.1;
  float flick = 0.86 + 0.09 * sin(t * 41.0) * sin(t * 23.0 + 1.3) + 0.05 * sin(t * 67.0 + vSeed);
  float wave = 0.06 * sin(y * 11.0 - t * 38.0) * y;
  float yy = y / flick;
  float width = mix(0.78, 0.06, pow(clamp(yy, 0.0, 1.0), 0.75));
  float rr = abs(vUv.x + wave);
  float body = smoothstep(width, width * 0.2, rr) * (1.0 - smoothstep(0.55, 1.0, yy)) * smoothstep(-0.1, 0.06, y);
  float core = smoothstep(width * 0.5, 0.0, rr) * (1.0 - smoothstep(0.08, 0.5 + 0.2 * vPower, yy)) * smoothstep(-0.05, 0.04, y);
  vec3 col = vec3(1.0, 0.3, 0.06) * body * 0.9;
  col += vec3(1.0, 0.72, 0.24) * body * (1.0 - smoothstep(0.15, 0.75, yy));
  col += vec3(1.0, 0.94, 0.8) * core * 1.1;
  // The blue base just out of the nozzle, and a soft round glow around it.
  float base = exp(-pow((y - 0.02) / 0.09, 2.0)) * smoothstep(0.95, 0.1, r);
  col += vec3(0.28, 0.5, 1.0) * base * 0.75;
  float halo = exp(-(r * r * 2.2 + max(y, 0.0) * 3.0)) * 0.22;
  col += vec3(1.0, 0.55, 0.2) * halo;
  gl_FragColor = vec4(col * uFlameGain, 0.0);
}
`;

/** Exhaust smoke puffs: `aSmoke` is (size m, alpha, seed, heat). */
export const smokeVertex = /* glsl */ `
attribute vec4 aSmoke;
uniform float uFocalPx;
varying vec4 vSmoke;
varying float vEdge;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSmoke.x > 0.0 ? aSmoke.x * uFocalPx / -mv.z : 0.0;
  // Fade out well before the canvas edges, so a puff never reaches the CRT
  // below or the window and weather card to the right.
  vec2 ndc = gl_Position.xy / gl_Position.w;
  vEdge = smoothstep(1.0, 0.86, abs(ndc.x)) * smoothstep(1.0, 0.62, -ndc.y) * smoothstep(1.0, 0.9, ndc.y);
  vSmoke = aSmoke;
}
`;

/** Soft, lumpy grey puffs, lit by the room and warmed by the flame when young (premultiplied). */
export const smokeFragment = /* glsl */ `
uniform vec3 uSmokeColor;
uniform vec3 uFlameTint;
varying vec4 vSmoke;
varying float vEdge;
void main() {
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r = length(d);
  float ang = atan(d.y, d.x);
  float lump = 0.8 + 0.11 * sin(ang * 3.0 + vSmoke.z * 6.28) + 0.07 * sin(ang * 5.0 - vSmoke.z * 11.0);
  float a = 1.0 - smoothstep(lump * 0.1, lump, r);
  a = a * sqrt(a) * vSmoke.y * vEdge;
  vec3 c = uSmokeColor * (0.9 - d.y * 0.12) + uFlameTint * vSmoke.w * 0.6;
  gl_FragColor = vec4(c * a, a);
}
`;

/** Fiery energy wing feathers attached to the robot's deployable Evolution wings. */
export const wingEnergyVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const wingEnergyFragment = /* glsl */ `
uniform float uEvo;
uniform float uEvo2;
uniform float uEvoTime;
varying vec2 vUv;
void main() {
  if (uEvo <= 0.005) discard;
  float span = vUv.x;
  float across = abs(vUv.y * 2.0 - 1.0);
  // Flowing electric-blue plasma flame streaks racing from shoulder root toward wing tips.
  float spd = 15.0 + uEvo2 * 8.0;
  float flow1 = sin(span * 16.0 - uEvoTime * spd + vUv.y * 5.0);
  float flow2 = sin(span * 28.0 - uEvoTime * (spd * 1.45) - vUv.y * 9.0);
  float wave = 0.55 + 0.3 * flow1 + 0.15 * flow2;
  // Taper smoothly to a fiery pointed feather tip.
  float width = mix(0.95, 0.12, pow(span, 1.25));
  float blade = smoothstep(width, width * 0.18, across) * smoothstep(0.0, 0.08, span) * (1.0 - smoothstep(0.74, 1.0, span));
  float spine = exp(-across * across * 14.0) * (1.0 - span * 0.65);
  vec3 outerBlue = vec3(0.05, 0.28, 1.0);
  vec3 midCyan = vec3(0.18, 0.78, 1.0);
  vec3 hotCore = vec3(0.84, 0.98, 1.0);
  vec3 col = mix(outerBlue, midCyan, smoothstep(0.85, 0.15, across) * (1.0 - span * 0.45));
  col = mix(col, hotCore, clamp(spine * 0.95 + (1.0 - span) * 0.35, 0.0, 1.0));
  float intensity = (blade * (0.78 + 0.52 * wave) + spine * 0.75) * uEvo * (1.0 + 0.25 * uEvo2);
  gl_FragColor = vec4(col * intensity * 1.2, 0.0);
}
`;

/** Camera-facing blazing electric-blue Super Saiyan aura + bio-electric lightning around the robot. */
export const auraVertex = /* glsl */ `
uniform vec3 uAuraPos;
uniform vec2 uAuraSize;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 view = normalize(cameraPosition - uAuraPos);
  vec3 worldUp = vec3(0.0, 1.0, 0.0);
  vec3 right = normalize(cross(worldUp, view));
  vec3 up = cross(view, right);
  vec3 pos = uAuraPos + right * (position.x * uAuraSize.x) + up * (position.y * uAuraSize.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
}
`;

export const auraFragment = /* glsl */ `
uniform float uEvo;
uniform float uEvo2;
uniform float uEvoTime;
varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  if (uEvo <= 0.005) discard;
  vec2 p = vUv * 2.0 - 1.0;
  vec2 q = vec2(p.x * 1.15, (p.y - 0.04) * 0.95);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float t = uEvoTime;

  // Roaring upward-licking electric-blue plasma flames (even fiercer at Lv.2).
  float speed = 1.0 + 0.38 * uEvo2;
  float n1 = sin(ang * 7.0 - t * 9.0 * speed + q.y * 6.5) * 0.5 + 0.5;
  float n2 = sin(ang * 13.0 + t * 14.0 * speed - q.y * 11.0) * 0.5 + 0.5;
  float n3 = sin(q.x * 14.0 + sin(q.y * 9.0 - t * 18.0 * speed) * 2.2) * 0.5 + 0.5;
  float rise = smoothstep(-0.85, 0.85, q.y);
  float tongue = (n1 * 0.45 + n2 * 0.35 + n3 * 0.2) * (0.28 + 0.26 * rise) * (1.0 + 0.2 * uEvo2);

  float outerMask = smoothstep(0.96, 0.22 + tongue * 0.55, r - tongue * 0.38);
  float hollowCenter = smoothstep(0.12, 0.42, r);
  float flameBody = outerMask * (0.45 + 0.55 * hollowCenter) * smoothstep(-0.95, -0.45, p.y);
  float coreGlow = exp(-r * r * 5.0) * (0.55 + 0.2 * uEvo2);

  float flicker = 0.84 + 0.16 * sin(t * 31.0) * cos(t * 19.0 + 0.7);
  vec3 blueOuter = vec3(0.04, 0.24, 1.0);
  vec3 blueMid = vec3(0.12, 0.72, 1.0);
  vec3 blueInner = vec3(0.84, 0.98, 1.0);
  vec3 col = mix(blueOuter, blueMid, smoothstep(0.86, 0.34, r));
  col = mix(col, blueInner, smoothstep(0.48, 0.15, r));
  vec3 outCol = col * (flameBody * (0.85 + 0.25 * uEvo2) * flicker + coreGlow);

  // Crisp bio-electric lightning arcs snapping around the aura (more frequent at Lv.2).
  float sparkSlot = floor(t * (11.0 + 5.0 * uEvo2));
  float sparkOn = step(0.56 - 0.22 * uEvo2, hash21(vec2(sparkSlot, 3.7)));
  float sparkAngle = (hash21(vec2(sparkSlot, 9.1)) - 0.5) * 6.283;
  float dAng = abs(atan(sin(ang - sparkAngle), cos(ang - sparkAngle)));
  float bolt = exp(-pow((r - (0.48 + 0.13 * sin(ang * 18.0 + sparkSlot))) / 0.028, 2.0)) * smoothstep(0.58, 0.0, dAng);
  outCol += vec3(0.75, 0.95, 1.0) * bolt * sparkOn * (1.35 + 0.65 * uEvo2);

  float edge = smoothstep(1.0, 0.78, max(abs(p.x), abs(p.y)));
  gl_FragColor = vec4(outCol * edge * uEvo, 0.0);
}
`;

/** Missile rocket trails, muzzle flashes, airburst shockwaves & glowing ember sparks. */
export const vfxVertex = /* glsl */ `
attribute vec3 aColor;
attribute vec3 aVfx;
uniform float uFocalPx;
varying vec3 vColor;
varying float vAlpha;
varying float vKind;
void main() {
  vColor = aColor;
  vAlpha = aVfx.y;
  vKind = aVfx.z;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aVfx.x > 0.0 ? aVfx.x * uFocalPx / -mv.z : 0.0;
}
`;

export const vfxFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
varying float vKind;
void main() {
  if (vAlpha <= 0.004) discard;
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r = length(d);
  if (r > 1.0) discard;
  if (vKind > 1.5) {
    // Crisp expanding airburst shockwave ring (additive).
    float ring = exp(-pow((r - 0.78) / 0.14, 2.0)) * (1.0 - smoothstep(0.92, 1.0, r));
    gl_FragColor = vec4(vColor * ring * vAlpha, 0.0);
  } else if (vKind > 0.5) {
    // Soft turbulent missile smoke vapor puff (premultiplied alpha).
    float a = (1.0 - smoothstep(0.12, 1.0, r)) * vAlpha;
    gl_FragColor = vec4(vColor * a, a * 0.75);
  } else {
    // Hot glowing rocket spark / explosion flash core (additive).
    float g = exp(-r * r * 5.2) * 0.9 + exp(-r * r * 18.0) * 0.7;
    gl_FragColor = vec4(vColor * g * vAlpha * smoothstep(1.0, 0.65, r), 0.0);
  }
}
`;
