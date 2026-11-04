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
#endif
#ifdef PROFESSOR
uniform sampler2D uLabel;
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
#ifdef PROFESSOR
  if (tag == 5) {
    // "IFA LAB" printed in gold around the front of the display base.
    vec2 uv = vec2((vUv.x - 0.5) * 3.6 + 0.5, vUv.y);
    float ink = (step(0.0, uv.x) * step(uv.x, 1.0)) * texture2D(uLabel, clamp(uv, 0.0, 1.0)).a;
    albedo = mix(albedo, vec3(0.78, 0.55, 0.22), ink);
    metal = mix(metal, 1.0, ink);
    rough = mix(rough, 0.32, ink);
  }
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
  if (tag == 7) {
    // Lapel pin: gold disc with a blue IFA chevron.
    vec2 q = (vUv - 0.5) * 2.0;
    float chevron = step(abs(q.x) * 0.9 - 0.55, q.y) * step(q.y, abs(q.x) * 0.9 - 0.05) * step(abs(q.x), 0.62);
    albedo = mix(albedo, vec3(0.03, 0.12, 0.55), chevron);
    metal = mix(metal, 0.2, chevron);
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
  // Emissive parts stay below the tone curve's shoulder so they keep their cyan.
  if (tag == 1) col = uGlowColor * uGlowLevel * (0.7 + 0.5 * smoothstep(0.9, 0.2, length(vUv - 0.5) * 2.0));
  if (tag == 2) {
    float r = length(vUv - 0.5) * 2.0;
    col = mix(col, uGlowColor * uGlowLevel * (0.45 + 0.9 * (1.0 - r * r)), smoothstep(1.0, 0.75, r));
  }
  if (tag == 3) col = mix(col, uThrustColor * uThrust * 2.6, 0.92);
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
  gl_FragColor = vec4(1.0 - exp(-add), shadow);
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
