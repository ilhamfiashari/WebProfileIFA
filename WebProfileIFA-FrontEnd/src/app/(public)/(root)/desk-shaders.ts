/**
 * GLSL for the desk renderer. Lighting is computed in linear light in world
 * space (metres): the photographed lamp (warm spot from the right), window
 * light, the CRT's phosphor fill, the blue shelf neon, a hemisphere ambient
 * and the keyboard's own LEDs (sampled from a blurred light map laid on the
 * desk). Output is tone-mapped and sRGB-encoded by hand.
 */
export const lighting = /* glsl */ `
uniform vec3 uSky;
uniform vec3 uGround;
uniform vec3 uLampPos;
uniform vec3 uLampDir;
uniform vec3 uLampColor;
uniform vec2 uLampCone;
uniform vec3 uWinDir;
uniform vec3 uWinColor;
uniform vec3 uCrtPos;
uniform vec3 uCrtColor;
uniform vec3 uFillPos;
uniform vec3 uFillColor;
uniform float uExposure;
uniform sampler2D uLightNear;
uniform sampler2D uLightFar;
uniform vec4 uGrid;
uniform float uLedGain;

vec3 ledNear(vec2 p) { return texture2D(uLightNear, (p - uGrid.xy) / uGrid.zw).rgb * uLedGain; }
vec3 ledFar(vec2 p) { return texture2D(uLightFar, (p - uGrid.xy) / uGrid.zw).rgb * uLedGain; }

void addLight(vec3 N, vec3 V, vec3 L, vec3 c, float wrap, float specK, float shin, inout vec3 diff, inout vec3 spec) {
  float nl = dot(N, L);
  diff += c * max((nl + wrap) / (1.0 + wrap), 0.0);
  vec3 H = normalize(L + V);
  spec += c * pow(max(dot(N, H), 0.0), shin) * specK * smoothstep(0.0, 0.15, nl);
}

vec3 shade(vec3 P, vec3 N, vec3 V, vec3 albedo, float wrap, float specK, float shin, float ao) {
  vec3 diff = mix(uGround, uSky, N.y * 0.5 + 0.5) * ao;
  vec3 spec = vec3(0.0);
  vec3 L = uLampPos - P;
  float d = length(L);
  L /= d;
  float cone = smoothstep(uLampCone.x, uLampCone.y, dot(-L, uLampDir));
  addLight(N, V, L, uLampColor * cone * (0.72 / (d * d)), wrap, specK, shin, diff, spec);
  addLight(N, V, uWinDir, uWinColor, wrap, specK, shin, diff, spec);
  L = uCrtPos - P;
  d = length(L);
  addLight(N, V, L / d, uCrtColor * (0.18 / (d * d)), wrap, specK * 0.6, shin, diff, spec);
  L = uFillPos - P;
  d = length(L);
  addLight(N, V, L / d, uFillColor * (0.9 / (d * d)), wrap, specK * 0.5, shin, diff, spec);
  return albedo * diff + spec * ao;
}

vec3 toneMap(vec3 c) {
  c *= uExposure;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}
`;

const keyData = /* glsl */ `
uniform sampler2D uKeyTex;
uniform float uKeyCount;
vec4 keyBase(float k) { return texture2D(uKeyTex, vec2((k + 0.5) / uKeyCount, 0.25)); }
vec4 keyLed(float k) { return texture2D(uKeyTex, vec2((k + 0.5) / uKeyCount, 0.75)); }
`;

export const capVertex = /* glsl */ `
${keyData}
attribute float aKey;
attribute float aSkirt;
attribute vec4 aCell;
uniform float uTravel;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vUv;
varying vec4 vCell;
varying vec4 vBase;
varying vec3 vLed;
varying float vSkirt;
void main() {
  vBase = keyBase(aKey);
  vec4 led = keyLed(aKey);
  vLed = led.rgb;
  vec3 p = position;
  p.y -= led.a * uTravel;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vUv = uv;
  vCell = aCell;
  vSkirt = aSkirt;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const capFragment = /* glsl */ `
${lighting}
uniform sampler2D uAtlas;
uniform vec3 uLegendDark;
uniform vec3 uLegendLight;
uniform float uGlow;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vUv;
varying vec4 vCell;
varying vec4 vBase;
varying vec3 vLed;
varying float vSkirt;
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  vec2 inside = step(vec2(0.0), vUv) * step(vUv, vec2(1.0));
  float legend = vCell.z > 0.0 ? inside.x * inside.y * texture2D(uAtlas, vCell.xy + clamp(vUv, 0.0, 1.0) * vCell.zw).a : 0.0;
  vec3 albedo = mix(vBase.rgb, mix(uLegendDark, uLegendLight, vBase.a), legend * 0.9);
  float ao = mix(0.42, 1.0, smoothstep(0.0, 0.75, 1.0 - vSkirt));
  vec3 col = shade(vWorld, N, V, albedo, 0.35, 0.05, 22.0, ao);
  // PBT is slightly translucent: the switch LED glows through the lower skirt,
  // and light bouncing between caps tints the tops.
  vec3 near = ledNear(vWorld.xz);
  float sk = vSkirt * vSkirt;
  col += albedo * (vLed * uLedGain * (sk * 0.5 + 0.13) + near * (sk * 0.62 + 0.07)) * uGlow;
  gl_FragColor = vec4(toneMap(col), 1.0);
}
`;

export const switchVertex = /* glsl */ `
${keyData}
attribute float aKey;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLed;
varying float vH;
void main() {
  vLed = keyLed(aKey).rgb;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  vH = position.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const switchFragment = /* glsl */ `
${lighting}
uniform float uGlow;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLed;
varying float vH;
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 col = shade(vWorld, N, V, vec3(0.32, 0.31, 0.3), 0.3, 0.1, 30.0, 0.35);
  // Clear housings carry the LED (mounted at the top of the switch).
  col += vLed * uLedGain * (0.5 + 1.1 * smoothstep(0.0, 0.005, vH + 0.0025)) * uGlow;
  gl_FragColor = vec4(toneMap(col), 1.0);
}
`;

export const plainVertex = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocal;
#ifdef EDGE
attribute float aEdge;
varying float vEdge;
#endif
#ifdef SKIRT
attribute float aSkirt;
varying float vSkirt;
#endif
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vLocal = position;
  vNormal = normalize(mat3(modelMatrix) * normal);
#ifdef EDGE
  vEdge = aEdge;
#endif
#ifdef SKIRT
  vSkirt = aSkirt;
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** Switch plate (aluminium, bright where LEDs shine) and the case. */
export const plateFragment = /* glsl */ `
${lighting}
uniform float uGlow;
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 col = shade(vWorld, N, V, vec3(0.5, 0.5, 0.52), 0.2, 0.2, 40.0, 0.3);
  col += ledNear(vWorld.xz) * 0.3 * uGlow;
  gl_FragColor = vec4(toneMap(col), 1.0);
}
`;

export const caseFragment = /* glsl */ `
${lighting}
uniform vec3 uCaseColor;
uniform float uGlow;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocal;
varying float vEdge;
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  // Bead-blasted anodised aluminium: dark, satin, with a brighter diamond-cut chamfer.
  float ao = mix(0.55, 1.0, smoothstep(0.0, 0.006, vLocal.y));
  vec3 col = shade(vWorld, N, V, uCaseColor, 0.15, 0.32 + vEdge * 1.4, 26.0 + vEdge * 50.0, ao);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
  col += (uSky + uGround) * fres * 0.35;
  col += vEdge * (uSky * 0.9 + uLampColor * 0.05) * smoothstep(0.2, 0.9, N.y);
  // The inner bezel wall catches the LEDs.
  float inner = smoothstep(0.004, -0.001, abs(N.y)) * step(0.0, -dot(N.xz, vLocal.xz));
  col += ledNear(vWorld.xz) * inner * 0.6 * uGlow;
  gl_FragColor = vec4(toneMap(col), 1.0);
}
`;

export const mouseFragment = /* glsl */ `
${lighting}
uniform vec3 uMouseLed;
uniform vec3 uMouseLogoLedA;
uniform vec3 uMouseLogoLedB;
uniform vec3 uMouseColor;
uniform sampler2D uMouseLogo;
uniform float uMouseLogoOn;
uniform float uGlow;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocal;
varying float vSkirt;
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 albedo = uMouseColor;
  // Button seam and the seam between the buttons and the palm shell.
  float seam = (1.0 - smoothstep(0.00025, 0.0006, abs(vLocal.x))) * step(vLocal.z, -0.012) * step(0.012, vLocal.y);
  float across = (1.0 - smoothstep(0.0003, 0.0008, abs(vLocal.z + 0.012 - vLocal.x * vLocal.x * 4.0))) * step(0.02, vLocal.y);
  float groove = max(seam, across);
  // Scroll wheel slot with a vivid glowing RGB rim.
  vec2 w = vec2(vLocal.x / 0.0046, (vLocal.z + 0.031) / 0.0112);
  float wDist = length(w);
  float wheel = 1.0 - smoothstep(0.84, 1.0, wDist);
  float wheelRing = smoothstep(0.72, 0.92, wDist) * (1.0 - smoothstep(0.95, 1.18, wDist)) * step(0.018, vLocal.y);
  albedo *= 1.0 - groove * 0.75;
  float ao = mix(0.5, 1.0, smoothstep(0.0, 0.5, 1.0 - vSkirt));
  vec3 col = shade(vWorld, N, V, albedo, 0.3, 0.45, 28.0, ao);
  col += (uSky + uGround) * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.5;
  vec3 rubber = shade(vWorld, N, V, vec3(0.02), 0.3, 0.3, 40.0, 1.0);
  col = mix(col, rubber + uMouseLed * uLedGain * 1.35 * uGlow, wheel * step(0.018, vLocal.y));
  col += mix(uMouseLogoLedA, uMouseLogoLedB, 0.5) * uLedGain * 1.45 * wheelRing * uGlow;
  // Illuminated RGB IFA logo centered on the mouse palm shell (wide & legible from the studio angle).
  vec2 logoUv = vec2(vLocal.x / 0.038 + 0.5, (vLocal.z - 0.013) / 0.025 + 0.5);
  float inLogo = step(0.0, logoUv.x) * step(logoUv.x, 1.0) * step(0.0, logoUv.y) * step(logoUv.y, 1.0);
  vec2 logoMask = texture2D(uMouseLogo, clamp(logoUv, 0.0, 1.0)).rg * inLogo * smoothstep(0.013, 0.021, vLocal.y);
  float logoLit = uGlow * uMouseLogoOn;
  vec3 logoRgb = mix(uMouseLogoLedA, uMouseLogoLedB, clamp(logoUv.x, 0.0, 1.0));
  col = mix(col, col * 0.45, logoMask.r * (1.0 - logoLit));
  col += logoRgb * uLedGain * logoMask.g * 1.15 * logoLit;
  col = mix(col, col * 0.06 + logoRgb * uLedGain * 1.85, logoMask.r * logoLit);
  // Crisp RGB underglow light strip around the bottom skirt of the mouse (starts at y = 0.0012).
  float baseStrip = (1.0 - smoothstep(0.0022, 0.0052, vLocal.y)) * smoothstep(0.0005, 0.0014, vLocal.y);
  vec3 baseRgb = mix(uMouseLogoLedA, uMouseLogoLedB, clamp(vLocal.x / 0.061 + 0.5, 0.0, 1.0));
  col = mix(col, baseRgb * uLedGain * 1.75, baseStrip * 0.92 * uGlow);
  gl_FragColor = vec4(toneMap(col), 1.0);
}
`;

/**
 * Desk layer under everything: contact shadows (alpha, darkening the photo)
 * and LED spill (premultiplied colour with zero alpha, i.e. added to the photo).
 */
export const deskFragment = /* glsl */ `
uniform sampler2D uLightNear;
uniform sampler2D uLightFar;
uniform vec4 uGrid;
uniform float uLedGain;
uniform vec4 uKb;
uniform vec4 uMouse;
uniform vec3 uMouseLed;
uniform vec3 uLampShadow;
uniform vec4 uPad;
uniform float uSpill;
uniform vec4 uRouter;
uniform vec4 uIot;
uniform vec4 uPhone;
uniform vec2 uPhoneSize;
uniform vec4 uNetSize;
uniform vec3 uLeds[6];
uniform vec3 uLedPos[6];
varying vec3 vWorld;
float i_spill(float dr, float di) { return smoothstep(-0.001, 0.004, dr) * smoothstep(-0.001, 0.002, di); }
vec2 local(vec2 p, vec4 o) {
  vec2 q = p - o.xy;
  float c = cos(o.z), s = sin(o.z);
  return vec2(c * q.x - s * q.y, s * q.x + c * q.y);
}
float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
void main() {
  vec2 p = vWorld.xz;
  vec2 kp = p - uKb.xy;
  float dk = sdBox(kp, uKb.zw, 0.007);
  float shadow = 0.82 * exp(-max(dk, 0.0) / 0.0016);
  shadow = max(shadow, 0.5 * exp(-max(dk, 0.0) / 0.009));
  float dl = sdBox(kp - uLampShadow.xy, uKb.zw, 0.012);
  shadow = max(shadow, uLampShadow.z * (1.0 - smoothstep(-0.006, 0.022, dl)));
  float c = cos(uMouse.z), s = sin(uMouse.z);
  vec2 mp = p - uMouse.xy;
  mp = vec2(c * mp.x - s * mp.y, s * mp.x + c * mp.y);
  float dm = (length(mp / vec2(0.031, 0.06)) - 1.0) * 0.031;
  shadow = max(shadow, 0.8 * exp(-max(dm, 0.0) / 0.0018));
  shadow = max(shadow, 0.42 * exp(-max(dm, 0.0) / 0.008));
  float dml = (length((mp - uLampShadow.xy * 0.8) / vec2(0.031, 0.06)) - 1.0) * 0.031;
  shadow = max(shadow, uLampShadow.z * 0.8 * (1.0 - smoothstep(-0.004, 0.016, dml)));
  vec2 uv = (p - uGrid.xy) / uGrid.zw;
  vec3 led = (texture2D(uLightFar, uv).rgb * 0.75 + texture2D(uLightNear, uv).rgb * 0.35) * uLedGain;
  led *= smoothstep(-0.001, 0.003, dk);
  // The wooden desk reflects more than the black mat.
  float onPad = 1.0 - smoothstep(-0.002, 0.002, sdBox(p - uPad.xy, uPad.zw, 0.012));
  led *= mix(2.2, 1.0, onPad) * uSpill * (1.0 - shadow * 0.7);
  // Rich RGB underglow pool around the mouse base.
  vec3 mousePool = uMouseLed * uLedGain * 0.85 * exp(-max(dm, 0.0) / 0.016) * smoothstep(-0.001, 0.003, dm);
  led += mousePool * mix(1.4, 0.9, onPad) * max(uSpill, 0.72);
  // Router and IoT board: contact shadows, and a soft cast shadow toward the
  // front left (the lamp and the window light come from the right and behind).
  vec2 rp = local(p, uRouter);
  float dr = sdBox(rp, uNetSize.xy, 0.018);
  shadow = max(shadow, 0.78 * exp(-max(dr, 0.0) / 0.0022));
  shadow = max(shadow, 0.42 * exp(-max(sdBox(rp - vec2(-0.012, 0.012), uNetSize.xy, 0.022), 0.0) / 0.014));
  vec2 ip = local(p, uIot);
  float di = sdBox(ip, uNetSize.zw, 0.003);
  shadow = max(shadow, 0.6 * exp(-max(di, 0.0) / 0.0016));
  shadow = max(shadow, 0.28 * exp(-max(sdBox(ip - vec2(-0.004, 0.005), uNetSize.zw, 0.006), 0.0) / 0.006));
  vec2 pp = local(p, uPhone);
  float dp = sdBox(pp, uPhoneSize, 0.009);
  shadow = max(shadow, 0.7 * exp(-max(dp, 0.0) / 0.002));
  shadow = max(shadow, 0.24 * exp(-max(sdBox(pp - vec2(-0.004, 0.006), uPhoneSize, 0.012), 0.0) / 0.008));
  // The router's and the board's LEDs reflect faintly in the varnished wood in front of them.
  vec3 net = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    vec2 q = p - uLedPos[i].xz;
    float front = smoothstep(-0.004, 0.01, q.y);
    net += uLeds[i] * front * exp(-length(q * vec2(1.6, 0.8)) / (i < 4 ? 0.022 : 0.008));
  }
  led += net * (i_spill(dr, di)) * 0.32 * uSpill;
  vec3 add = 1.0 - exp(-led);
  gl_FragColor = vec4(add, shadow);
}
`;

export const deskVertex = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const netLeds = /* glsl */ `
uniform vec3 uLeds[6];
uniform vec3 uLedPos[6];
`;

/** Router and IoT board: per-vertex albedo, gloss and LED index. */
export const netVertex = /* glsl */ `
attribute vec3 aAlbedo;
attribute vec2 aMat;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vAlbedo;
varying vec2 vMat;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vAlbedo = aAlbedo;
  vMat = aMat;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const netFragment = /* glsl */ `
${lighting}
${netLeds}
uniform float uNetGain;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vAlbedo;
varying vec2 vMat;
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  float gloss = vMat.x;
  // Lower faces sit in the desk's occlusion.
  float ao = mix(0.55, 1.0, smoothstep(0.0, 0.012, vWorld.y));
  vec3 col = shade(vWorld, N, V, vAlbedo, 0.3, 0.04 + gloss * 0.5, 18.0 + gloss * 70.0, ao) * uNetGain;
  col += (uSky + uGround) * pow(1.0 - max(dot(N, V), 0.0), 4.0) * (0.15 + gloss * 0.3);
  // Each LED lights the casing right around it (a faint reflection on the glossy band).
  for (int i = 0; i < 6; i++) {
    vec3 d = vWorld - uLedPos[i];
    float r = length(d);
    col += uLeds[i] * vAlbedo * 1.6 * exp(-r / 0.0045) + uLeds[i] * gloss * 0.25 * exp(-r / 0.008);
  }
  int led = int(vMat.y + 0.5);
  for (int i = 0; i < 6; i++) {
    if (i == led && vMat.y > -0.5) col = uLeds[i] * 2.2 + vec3(0.02);
  }
  gl_FragColor = vec4(toneMap(col), 1.0);
}
`;

export const cableVertex = /* glsl */ `
attribute vec3 aAlbedo;
attribute float aCable;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vAlbedo;
varying float vCable;
varying float vT;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vAlbedo = aAlbedo;
  vCable = aCable;
  vT = uv.x;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** PVC cables with the travelling data pulses (cable index, position 0..1, strength). */
export const cableFragment = /* glsl */ `
${lighting}
uniform vec3 uPulses[8];
uniform vec3 uPulseColors[3];
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vAlbedo;
varying float vCable;
varying float vT;
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 col = shade(vWorld, N, V, vAlbedo, 0.4, 0.22, 30.0, 1.0);
  col += (uSky + uGround) * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.25;
  for (int i = 0; i < 8; i++) {
    vec3 p = uPulses[i];
    if (abs(p.x - vCable) < 0.5) {
      float g = exp(-pow((vT - p.y) / 0.035, 2.0)) * p.z;
      vec3 c = vCable < 0.5 ? uPulseColors[0] : vCable < 1.5 ? uPulseColors[1] : uPulseColors[2];
      col += c * g * 1.6;
    }
  }
  gl_FragColor = vec4(toneMap(col), 1.0);
}
`;

export const cableShadowVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** Contact shadow under a cable lying on the desk: premultiplied black. */
export const cableShadowFragment = /* glsl */ `
varying vec2 vUv;
void main() {
  float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
  float a = 0.55 * smoothstep(0.0, 0.9, across) * vUv.x;
  gl_FragColor = vec4(0.0, 0.0, 0.0, a);
}
`;

export const pulseVertex = /* glsl */ `
uniform vec3 uPulses[8];
uniform vec3 uPulseColors[3];
uniform float uFocalPx;
attribute float aPulse;
varying vec3 vColor;
void main() {
  vec3 p = vec3(-1.0);
  for (int i = 0; i < 8; i++) if (abs(float(i) - aPulse) < 0.5) p = uPulses[i];
  vColor = (p.x < 0.5 ? uPulseColors[0] : p.x < 1.5 ? uPulseColors[1] : uPulseColors[2]) * max(p.z, 0.0);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = p.x < -0.5 ? 0.0 : 0.024 * uFocalPx / -mv.z;
}
`;

/** Soft additive glow of a pulse: colour with zero alpha adds light over the photo. */
export const pulseFragment = /* glsl */ `
varying vec3 vColor;
void main() {
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float g = exp(-dot(d, d) * 4.0);
  gl_FragColor = vec4(vColor * g * 0.8, 0.0);
}
`;

/** A small bloom around each LED (same additive sprite as the pulses). */
export const ledGlowVertex = /* glsl */ `
uniform vec3 uLeds[6];
uniform float uFocalPx;
attribute float aLed;
varying vec3 vColor;
void main() {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 6; i++) if (abs(float(i) - aLed) < 0.5) c = uLeds[i];
  vColor = c * (aLed < 3.5 ? 0.5 : 0.35);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (aLed < 3.5 ? 0.011 : 0.006) * uFocalPx / -mv.z;
}
`;

export const phoneScreenVertex = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vUv;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** Realistic smartphone OLED glass surface: rounded corners, live emissive UI + room specular reflections. */
export const phoneScreenFragment = /* glsl */ `
${lighting}
uniform sampler2D uPhoneTex;
uniform float uPhoneWake;
uniform float uPhoneTime;
uniform float uNetGain;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vUv;
float sdRoundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
void main() {
  vec2 centered = (vUv - 0.5) * vec2(1.0, 2.0);
  float dist = sdRoundRect(centered, vec2(0.49, 0.985), 0.13);
  if (dist > 0.0) discard;
  float edgeMask = 1.0 - smoothstep(-0.025, 0.0, dist);
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  // Dark OLED glass base with realistic specular highlights from lamp, window and shelf neon.
  vec3 glass = shade(vWorld, N, V, vec3(0.006, 0.008, 0.011), 0.06, 0.72, 130.0, 1.0) * uNetGain;
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.5);
  glass += (uSky + uWinColor * 0.35 + uFillColor * 0.4) * fresnel * 0.38;
  // Subtle diagonal glass sheen sweep when awake.
  float sheen = exp(-pow((vUv.x * 0.75 + vUv.y * 0.42 - mod(uPhoneTime * 0.2, 2.8) + 0.5) * 7.5, 2.0));
  glass += vec3(0.55, 0.78, 1.0) * sheen * 0.06 * uPhoneWake;
  vec3 tex = texture2D(uPhoneTex, vUv).rgb;
  // Convert sRGB canvas texture to linear before tone mapping so OLED contrast stays razor-sharp.
  vec3 emitted = pow(max(tex, vec3(0.0)), vec3(2.2)) * (0.02 + 1.48 * uPhoneWake) * edgeMask;
  vec3 col = glass + emitted;
  gl_FragColor = vec4(toneMap(col), 1.0);
}
`;
