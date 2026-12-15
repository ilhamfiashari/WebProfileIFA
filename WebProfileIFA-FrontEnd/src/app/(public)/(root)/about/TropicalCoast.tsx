"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { WeatherScene } from "@/lib/local-weather";
import { runIdleSteps, tierPixelRatio, type FrameClock, type FrameInfo, type RenderTier } from "../render-clock";
import { FLIGHT_STAGE } from "./use-pilot-flight";
import { FLIGHT_CAMERA_FOLLOW, FLIGHT_CLOUDS, FLIGHT_LIMITS, type CockpitPhase, type FlightCameraRig, type PilotState } from "./cockpit-flight";
import styles from "./AboutCockpit.module.css";
import { ATMOSPHERE_GLSL, createAtmosphereUniforms, createSkyMaterial, patchAtmosphereFog, syncAtmosphereUniforms } from "./atmosphere-shaders";
import { FLIGHT_MOON } from "./flight-cloud-motion";
import { createCloudLayerSteps } from "./flight-clouds";
import { CockpitAtmosphere } from "./CockpitAtmosphere";
import { createLightningBolt, createPrecipitation, PRECIPITATION_LAYER } from "./flight-precipitation";
import type { FlightAtmosphere } from "./use-flight-atmosphere";
import { COAST, createClipmap, createCoastWorld } from "./coast-world";
import { createCoastSurfaceMaterial, createCoastUniforms } from "./coast-shaders";
import { createCoastProps } from "./coast-props";

type Props = {
  running: boolean;
  phase: CockpitPhase;
  scene: WeatherScene;
  camera: "fps" | "tps";
  flightRef: RefObject<PilotState>;
  cameraRef: RefObject<FlightCameraRig>;
  densityRef: RefObject<number>;
  densityValue: number;
  clock: FrameClock;
  atmosphere: FlightAtmosphere;
  onProgress?: (progress: number) => void;
  onReady?: () => void;
};
const PRECIPITATION_QUALITY: Record<RenderTier, number> = { high: 1, medium: 0.75, low: 0.5 };
const BASE_ZOOM = 1.22;
/** Scenery passes a little faster than true ground speed, as in the city, so a slow cruise still reads as flight. */
const OPTICAL_SHARE = 0.9;
const BAND = (altitude: number) => altitude < 5000 ? "low" : altitude < 20000 ? "mid" : "high";

type Hull = "cargo" | "tanker" | "cruise" | "barge" | "ferry" | "speedboat" | "fishing" | "yacht";
// length (m), speed (m/s), how long a wake it leaves (in hull lengths), masthead light height (m).
const HULLS: Record<Hull, { length: number; speed: number; wake: number; lamp: number }> = {
  cargo: { length: 348, speed: 9, wake: 1.3, lamp: 47 }, tanker: { length: 260, speed: 7, wake: 1.1, lamp: 34 }, cruise: { length: 290, speed: 10, wake: 1.4, lamp: 46 },
  barge: { length: 90, speed: 4, wake: 0.9, lamp: 12 }, ferry: { length: 130, speed: 13, wake: 1.7, lamp: 24 }, speedboat: { length: 14, speed: 24, wake: 7, lamp: 3 },
  fishing: { length: 22, speed: 3.5, wake: 1.4, lamp: 7 }, yacht: { length: 18, speed: 4.5, wake: 1.6, lamp: 17 },
};
// Lanes run along the strait between the mainland and the islands: big ships in
// mid-channel, small craft toward the shore. [lane x (m), direction, hull].
const LANES: [number, 1 | -1, Hull][] = [
  [-2000, -1, "cargo"], [100, 1, "cargo"], [2100, -1, "cargo"], [-900, 1, "tanker"], [1200, -1, "tanker"], [-3100, -1, "cruise"], [2900, 1, "cruise"],
  [-4400, 1, "barge"], [-1500, -1, "barge"], [-5900, -1, "ferry"], [-2700, 1, "ferry"], [-7300, -1, "speedboat"], [-5000, 1, "speedboat"], [-500, -1, "speedboat"],
  [-8100, 1, "fishing"], [-8700, -1, "fishing"], [-6600, 1, "fishing"], [-5500, -1, "yacht"],
  [-7450, 1, "fishing"], [-6100, 1, "yacht"], [-4800, -1, "ferry"], [-3900, 1, "fishing"],
  [-3400, -1, "speedboat"], [-1700, 1, "ferry"], [-350, 1, "barge"], [740, -1, "cargo"],
  [1800, 1, "tanker"], [3300, -1, "cargo"], [4100, 1, "yacht"], [5200, -1, "cruise"],
  [6100, 1, "cargo"], [7000, -1, "cargo"], [8200, 1, "tanker"], [9300, -1, "cargo"],
  [10600, 1, "cargo"], [11900, -1, "cargo"], [13000, 1, "ferry"], [14400, -1, "cargo"],
];
// Spread along the whole tile, so some vessel is always in sight.
const VOYAGES = LANES.map(([x, direction, hull], index) => ({ x, direction, hull, z: ((index * 7) % LANES.length) / LANES.length * COAST.tile - COAST.tile / 2 + (index % 3) * 900 }));

/** A vessel from coloured prisms, bow toward -Z, merged into one draw call. */
function shipGeometry(hull: Hull) {
  const parts: THREE.BufferGeometry[] = [];
  const add = (part: THREE.BufferGeometry, color: number) => {
    const plain = part.index ? part.toNonIndexed() : part, tint = new THREE.Color(color), count = plain.getAttribute("position").count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const o = i * 3;
      colors[o] = tint.r;
      colors[o + 1] = tint.g;
      colors[o + 2] = tint.b;
    }
    plain.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    if (plain !== part) part.dispose();
    parts.push(plain);
  };
  const box = (width: number, height: number, length: number, x: number, y: number, z: number, color: number) => add(new THREE.BoxGeometry(width, height, length).translate(x, y + height / 2, z), color);
  /** A hull with a pointed bow, standing on the waterline at z = centre. */
  const prow = (beam: number, length: number, height: number, bow: number, z: number, color: number, y = 0) => {
    const b = beam / 2, l = length / 2, outline = new THREE.Shape();
    outline.moveTo(-b, l); outline.lineTo(b, l); outline.lineTo(b, -l + length * bow); outline.lineTo(0, -l); outline.lineTo(-b, -l + length * bow); outline.closePath();
    add(new THREE.ExtrudeGeometry(outline, { depth: height, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y + height, z), color);
  };
  const colours = [0xa8482f, 0x2f6f96, 0x4f8a57, 0x9aa1a8, 0xc48a3a, 0x7b4f86];
  if (hull === "cargo") {
    prow(34, 240, 5, 0.14, 0, 0x7a2420); prow(34, 240, 8, 0.14, 0, 0x1c2633, 5);
    for (let stack = 0; stack < 10; stack++) for (let side = -1; side <= 1; side += 2) { const tall = 8 + ((stack * 7 + side + 9) % 3) * 5; box(14, tall, 17, side * 8, 13, -84 + stack * 18.5, colours[(stack * 2 + side + 7) % 6]); }
    box(30, 24, 16, 0, 13, 104, 0xe9e9e4); box(7, 9, 7, 0, 37, 106, 0x23303f);
  } else if (hull === "tanker") {
    prow(40, 260, 4, 0.13, 0, 0x16191d); prow(40, 260, 7, 0.13, 0, 0x7a2a22, 4);
    box(34, 1.2, 190, 0, 11, -12, 0x8e4034);
    for (const x of [-9, 0, 9]) box(1.6, 1.6, 180, x, 12.2, -12, 0xb9bcc0);
    for (let post = 0; post < 5; post++) box(30, 3, 1.4, 0, 12.2, -90 + post * 40, 0xb9bcc0);
    box(32, 22, 20, 0, 11, 108, 0xeceae4); box(8, 10, 8, 0, 33, 112, 0xc4572e);
  } else if (hull === "cruise") {
    prow(36, 290, 14, 0.17, 0, 0xf4f4f1); box(36.4, 1.2, 230, 0, 6, 20, 0x23405e);
    // Stepped passenger decks, each a little shorter, with a dark band of windows between them.
    for (let deck = 0; deck < 5; deck++) {
      const length = 232 - deck * 16;
      box(33 - deck, 3.2, length, 0, 14 + deck * 4.4, 16 + deck * 2, 0xf6f6f3); box(33.4 - deck, 1.2, length - 4, 0, 17.2 + deck * 4.4, 16 + deck * 2, 0x24384c);
    }
    box(26, 2, 60, 0, 36, 30, 0x9fd3e6); box(12, 13, 20, 0, 36, 78, 0x1f4f8b); box(9, 5, 14, 0, 36, -74, 0xe9e9e4);
  } else if (hull === "barge") {
    // A flat coal barge on a towline behind its tug.
    prow(26, 90, 5, 0.04, 30, 0x1b1d20);
    for (let heap = 0; heap < 4; heap++) box(20 - (heap % 2) * 3, 4 + (heap % 2) * 1.5, 17, 0, 5, 1 + heap * 19.5, 0x2a2521);
    prow(9, 28, 4, 0.3, -52, 0x24506f); box(6, 5, 9, 0, 4, -50, 0xecebe6); box(2.2, 4, 2.2, 0, 9, -47, 0xc4572e);
  } else if (hull === "ferry") {
    prow(22, 130, 7, 0.2, 0, 0xf0f0ec); box(20, 6, 100, 0, 7, 8, 0xe6e7e3); box(20.3, 1.4, 96, 0, 9.4, 8, 0x26384a); box(18, 5, 76, 0, 13, 12, 0xeeeeea); box(8, 9, 10, 0, 18, 34, 0x1f6f8b);
  } else if (hull === "speedboat") {
    prow(4.2, 14, 1.6, 0.45, 0, 0xf4f4f0); box(3, 1.1, 3.2, 0, 1.6, 0.6, 0x1d2832); box(3.4, 0.5, 4, 0, 1.6, 4.2, 0xc8362e);
  } else if (hull === "fishing") {
    prow(6.2, 22, 2.6, 0.32, 0, 0x2f6f96); box(6.4, 0.5, 15, 0, 2.6, 2, 0xe8e2d2); box(4.2, 3, 5.5, 0, 3.1, 5.5, 0xf0eee8); box(0.5, 7, 0.5, 0, 3.1, -2, 0x7b5a3c); box(4.4, 0.4, 0.4, 0, 8.5, -2, 0x7b5a3c);
  } else {
    prow(4.6, 18, 1.8, 0.4, 0, 0xf6f6f2); box(2.4, 1.2, 5, 0, 1.8, 2.5, 0xe2e4e6); box(0.3, 17, 0.3, 0, 1.8, -1.5, 0xc9ccd0); box(0.25, 13, 6, 0, 4.4, 2, 0xf4f1e8);
  }
  const merged = mergeGeometries(parts)!;
  if (hull === "cargo") merged.scale(1.45, 1.23, 1.45);
  for (const part of parts) part.dispose();
  return merged;
}

/**
 * The tropical coast in one WebGL scene: land and sea as a single surface that
 * follows the camera through a fixed world, ships with wakes, and the shared
 * sky, sun, moon and weather.
 */
export default function TropicalCoast(props: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const settings = useRef(props);
  const [fallback, setFallback] = useState(false);
  const { flightRef, cameraRef, clock, atmosphere, densityRef } = props;
  useEffect(() => { settings.current = props; clock.invalidate(); }, [props, clock]);
  // The altitude band is published for the fallback pictures and for tests, WebGL or not.
  useEffect(() => clock.add(FLIGHT_STAGE.ocean + 1, ({ report }) => {
    if (report && mountRef.current) mountRef.current.dataset.band = BAND(flightRef.current.altitude);
  }), [clock, flightRef]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let teardown = () => {};
    let readyNotified = false;
    const notifyProgress = (value: number) => settings.current.onProgress?.(value);
    const notifyReady = () => {
      if (readyNotified) return;
      readyNotified = true;
      settings.current.onProgress?.(100);
      settings.current.onReady?.();
    };
    const build = function* (): Generator<unknown, void, unknown> {
      notifyProgress(8);
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
      } catch {
        mount.dataset.renderer = "fallback"; setFallback(true);
        notifyReady();
        return;
      }
      teardown = () => { renderer.forceContextLoss(); renderer.dispose(); };
      renderer.setPixelRatio(tierPixelRatio(clock.tier));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      const scene = new THREE.Scene();
      // Only switches USE_FOG on for the ships; every shader uses the shared aerial perspective.
      scene.fog = new THREE.FogExp2(0x000000, 0.0001);
      const camera = new THREE.PerspectiveCamera(48, 1, 30, 720000);
      camera.rotation.order = "YXZ";
      camera.layers.enable(PRECIPITATION_LAYER);
      const xAxis = new THREE.Vector3(1, 0, 0);
      const yAxis = new THREE.Vector3(0, 1, 0);
      const zAxis = new THREE.Vector3(0, 0, 1);
      const qYaw = new THREE.Quaternion();
      const qRoll = new THREE.Quaternion();
      const qPitch = new THREE.Quaternion();
      const qLook = new THREE.Quaternion();
      const maneuverEuler = new THREE.Euler(0, 0, 0, "YXZ");
      const hemi = new THREE.HemisphereLight(0x95cadc, 0x16212b, 1.6), sun = new THREE.DirectionalLight(0xffd6a6, 2.4);
      scene.add(hemi, sun, sun.target);

      const uniforms = createAtmosphereUniforms();
      const skyMaterial = createSkyMaterial(uniforms);
      const sky = new THREE.Mesh(new THREE.SphereGeometry(500000, 32, 16), skyMaterial);
      sky.renderOrder = 1000; sky.frustumCulled = false;
      scene.add(sky);
      const moonTexture = new THREE.TextureLoader().load("/images/maintenance/moon.webp", () => {
        if (!mount.isConnected) return;
        uniforms.atmoMoonReady.value = 1; clock.invalidate();
      });
      moonTexture.colorSpace = THREE.SRGBColorSpace;
      uniforms.atmoMoonMap.value = moonTexture;

      yield;
      notifyProgress(18);
      const clouds = yield* createCloudLayerSteps(uniforms, () => clock.invalidate(), true);
      scene.add(clouds.mesh, clouds.detailMesh);
      // From above the overcast layer the mountain peaks occlude its top and
      // the lower valleys disappear underneath it through the normal depth test.
      const deckMaterial = new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false,
        vertexShader: `varying vec3 vRay;
          void main(){ vec4 world=modelMatrix*vec4(position,1.); vRay=world.xyz-cameraPosition;
            gl_Position=projectionMatrix*viewMatrix*world; }`,
        fragmentShader: `${ATMOSPHERE_GLSL}
          varying vec3 vRay;
          void main(){ vec4 deck=atmoDeck(normalize(vRay), 4);
            gl_FragColor=vec4(deck.rgb, deck.a*smoothstep(5.,180.,atmoEyeHeight-atmoCloud.w));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      });
      const deck = new THREE.Mesh(new THREE.PlaneGeometry(180000, 180000).rotateX(-Math.PI / 2), deckMaterial);
      deck.renderOrder = 1.8;
      scene.add(deck);
      yield;
      notifyProgress(32);
      const world = yield* createCoastWorld();
      notifyProgress(56);
      const coast = createCoastUniforms(world.heightTexture);
      const surfaceMaterial = createCoastSurfaceMaterial(uniforms, coast);
      // Land and sea to the horizon; cells of 55 m under the aircraft, doubling outward.
      const surface = new THREE.Mesh(createClipmap(55, 9), surfaceMaterial);
      surface.frustumCulled = false;
      scene.add(surface);

      yield;
      notifyProgress(64);
      const coastProps = yield* createCoastProps(world, uniforms, coast);
      scene.add(coastProps.group);
      mount.dataset.elephantHerds = String(coastProps.group.children.filter(mesh => mesh.name === "elephant").length);
      mount.dataset.giraffeHerds = String(coastProps.group.children.filter(mesh => mesh.name === "giraffe").length);

      yield;
      notifyProgress(82);
      const shipMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.54, metalness: 0.12 });
      patchAtmosphereFog(shipMaterial, uniforms);
      const geometries = {} as Record<Hull, THREE.BufferGeometry>;
      for (const hull of Object.keys(HULLS) as Hull[]) {
        geometries[hull] = shipGeometry(hull);
        yield;
      }
      const ships = VOYAGES.map(({ hull }) => { const mesh = new THREE.Mesh(geometries[hull], shipMaterial); mesh.frustumCulled = false; scene.add(mesh); return mesh; });
      // Lights after dark: one at the masthead, and a row along a cruise ship's decks.
      const lampSlots = VOYAGES.map(({ hull }) => hull === "cruise" ? [-100, -50, 0, 50, 100] : [0]);
      const lampPositions = new Float32Array(lampSlots.flat().length * 3);
      const lampGeometry = new THREE.BufferGeometry();
      lampGeometry.setAttribute("position", new THREE.BufferAttribute(lampPositions, 3).setUsage(THREE.DynamicDrawUsage));
      const lampMaterial = new THREE.PointsMaterial({ color: 0xffd9a0, size: 3, sizeAttenuation: false, transparent: true, opacity: 0, fog: false });
      const lamps = new THREE.Points(lampGeometry, lampMaterial);
      lamps.frustumCulled = false; scene.add(lamps);
      const precipitation = createPrecipitation();
      scene.add(precipitation.mesh);
      const bolt = createLightningBolt();
      scene.add(bolt.mesh);
      const rainLight = new THREE.Color();
      const moon = new THREE.Vector3(FLIGHT_MOON.x, FLIGHT_MOON.y, FLIGHT_MOON.z).normalize();

      let tier: RenderTier = clock.tier, disposed = false, lost = false;
      let width = 1, height = 1, vanish = 0.68, originX = 0.68, originY = 0.43;
      let lastLights = -1, travelled = -1, forward = 0, heading0: number | null = null, eye = 0;
      const origin = new THREE.Vector2(COAST.start.x, COAST.start.z);
      const applyTier = () => {
        renderer.setPixelRatio(tierPixelRatio(tier)); renderer.setSize(width, height);
        precipitation.resize(width, height, renderer.getPixelRatio());
        lastLights = -1; mount.dataset.renderTier = tier;
      };
      const applyAtmosphere = () => {
        const state = atmosphere.state, lights = atmosphere.lights;
        lastLights = lights.version;
        syncAtmosphereUniforms(uniforms, state, lights);
        // This world reaches the horizon: no far band hiding a city's edge.
        uniforms.atmoFog.value.z = 6e5;
        // Keep the distance cues and preserve thick fog when that weather is selected.
        uniforms.atmoFog.value.x *= THREE.MathUtils.lerp(1, 0.76, THREE.MathUtils.smoothstep(state.look.visibility, 3000, 16000));
        // No city below: the night horizon keeps only a faint, neutral glow.
        uniforms.atmoCityGlow.value.setRGB(0.012, 0.016, 0.026);
        uniforms.atmoGround.value.setRGB(lights.horizon[0], lights.horizon[1], lights.horizon[2]).multiplyScalar(0.5);
        renderer.toneMappingExposure = lights.exposure;
        sun.color.setRGB(lights.sunColor[0], lights.sunColor[1], lights.sunColor[2]); sun.intensity = lights.sunIntensity;
        sun.position.set(state.sun[0], Math.max(0.05, state.sun[1]), state.sun[2]).multiplyScalar(9000);
        hemi.color.setRGB(lights.skyColor[0], lights.skyColor[1], lights.skyColor[2]);
        hemi.groundColor.setRGB(lights.groundColor[0], lights.groundColor[1], lights.groundColor[2]);
        hemi.intensity = lights.hemiIntensity * 0.75;
        coast.coastAmbient.value.setRGB(lights.skyColor[0], lights.skyColor[1], lights.skyColor[2]).multiplyScalar(lights.hemiIntensity * 0.2).addScalar(0.012);
        coast.coastMoon.value.set(moon.x, moon.y, moon.z, state.night * (1 - state.look.cover * 0.8) * 0.5);
        lampMaterial.opacity = Math.min(1, state.night + state.twilight * 0.6);
        lamps.visible = lampMaterial.opacity > 0.01;
        rainLight.setRGB(lights.skyColor[0], lights.skyColor[1], lights.skyColor[2]).multiplyScalar(0.55 * Math.min(1.3, lights.hemiIntensity / 1.9) + 0.06);
      };
      const draw = ({ report, dt }: FrameInfo) => {
        if (disposed || lost) return;
        const pilot = flightRef.current, rig = cameraRef.current, state = atmosphere.state, look = state.look;
        if (atmosphere.lights.version !== lastLights) applyAtmosphere();
        // One flight state drives everything: heading turns the camera, distance moves it through the world.
        heading0 ??= pilot.heading;
        const yaw = ((COAST.start.bearing + pilot.heading - heading0) * Math.PI) / 180;
        const travel = pilot.distance + pilot.opticalDistance * OPTICAL_SHARE;
        const step = travelled >= 0 && Math.abs(travel - travelled) < 5000 ? travel - travelled : 0;
        travelled = travel;
        if (dt > 0) forward += (step / dt - forward) * Math.min(1, dt * 4);
        // The world repeats every tile, so the position wraps there and stays precise however long the flight.
        const half = COAST.tile / 2;
        origin.x = ((origin.x + Math.sin(yaw) * step + half) % COAST.tile + COAST.tile) % COAST.tile - half;
        origin.y = ((origin.y - Math.cos(yaw) * step + half) % COAST.tile + COAST.tile) % COAST.tile - half;
        // The camera never goes through a hillside: over high ground it rides above the terrain.
        const fpsWeight = 1 - rig.blend;
        const pose = pilot.maneuverPose;
        const liftOffset = pose ? pose.lift * 35 * fpsWeight : 0;
        const clearance = pilot.altitude * 0.3048 + Math.max(0, world.heightAt(origin.x, origin.y), world.levelAt(origin.x, origin.y));
        eye = Math.max(45, clearance + liftOffset);
        camera.position.set(0, eye, 0);
        const speedRatio = Math.max(0, Math.min(1, (pilot.speed - 180) / (1043 - 180)));
        camera.fov = 47 + speedRatio * 5;
        camera.updateProjectionMatrix();
        // Bank, pitch and lens zoom as in the city; in FPS the camera is bolted to
        // the cockpit so aerobatic roll/pitch/yaw rotate the outside 3D world realistically.
        const deg = Math.PI / 180;
        const rollFollow = FLIGHT_CAMERA_FOLLOW.roll + (1 - FLIGHT_CAMERA_FOLLOW.roll) * fpsWeight;
        const roll = -rig.bank * rollFollow * deg;
        const fpsPitch = rig.pitch * 0.58 * fpsWeight * deg;
        const power = (Math.max(FLIGHT_LIMITS.minSpeed, Math.min(FLIGHT_LIMITS.maxSpeed, pilot.speed)) - FLIGHT_LIMITS.minSpeed) / (FLIGHT_LIMITS.maxSpeed - FLIGHT_LIMITS.minSpeed);
        const zoom = BASE_ZOOM * (1.08 - power * 0.08);
        const cosLook = Math.cos(rig.lookYaw);
        const tpsRoll = -rig.bank * FLIGHT_CAMERA_FOLLOW.roll * deg * cosLook;
        const cos = Math.cos(tpsRoll), sin = Math.sin(tpsRoll);
        const px = vanish * width - originX * width, py = rig.horizon * height - originY * height;
        const levelCx = originX * width + zoom * px;
        const levelCy = originY * height + zoom * py;
        const tpsCx = originX * width + zoom * (px * cos - py * sin);
        const tpsCy = originY * height + (rig.pitch * 0.55 * cosLook * height) / 100 + zoom * (px * sin + py * cos);
        const cx = tpsCx + (levelCx - tpsCx) * fpsWeight;
        const cy = tpsCy + (levelCy - tpsCy) * fpsWeight;
        maneuverEuler.set(fpsPitch, -yaw, roll, "YXZ");
        camera.quaternion.setFromEuler(maneuverEuler);
        if (pose && fpsWeight > 0.001) {
          qYaw.setFromAxisAngle(yAxis, -pose.yaw * fpsWeight * deg);
          qRoll.setFromAxisAngle(zAxis, -pose.roll * fpsWeight * deg);
          qPitch.setFromAxisAngle(xAxis, pose.pitch * fpsWeight * deg);
          camera.quaternion.multiply(qYaw).multiply(qRoll).multiply(qPitch);
        }
        if (Math.abs(rig.lookYaw) > 0.0005) {
          qLook.setFromAxisAngle(yAxis, rig.lookYaw);
          camera.quaternion.multiply(qLook);
        }
        const e = camera.projectionMatrix.elements;
        e[0] *= zoom; e[5] *= zoom; e[8] = 1 - (2 * cx) / width; e[9] = (2 * cy) / height - 1;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        uniforms.atmoEyeHeight.value = eye; uniforms.atmoSky.value.w = pilot.elapsed;
        uniforms.atmoCloud.value.x = look.cover * densityRef.current;
        uniforms.atmoCloud.value.z = Math.max(0, 1 - look.cover * 1.6) * Math.sqrt(densityRef.current);
        uniforms.atmoDeckOffset.value.set(origin.x - state.drift, -origin.y);
        deck.position.y = uniforms.atmoCloud.value.w;
        deck.visible = eye > deck.position.y + 5 && uniforms.atmoCloud.value.x > .05;
        clouds.update(COAST.start.z - origin.y, state.drift, Math.sqrt(densityRef.current) * look.cumulus,
          look.storm, camera.position, tier === "high" ? 32 : tier === "medium" ? 24 : 16, origin.x - COAST.start.x);
        uniforms.atmoFlash.value.w = state.flash * 0.2;
        coast.coastOrigin.value.copy(origin);
        coast.coastParams.value.z = pilot.elapsed;
        coast.coastSea.value.set(Math.min(1, 0.18 + Math.abs(state.wind) / 18 + look.storm * 0.5), Math.min(1, look.rain + look.storm * 0.5), (2 * Math.tan((camera.fov * Math.PI) / 360)) / (zoom * Math.max(1, height)), 0);
        coastProps.update(origin, pilot.elapsed, Math.min(1, state.night + state.twilight * 0.65), state.wind);
        // Rain falls from the cloud deck: above its top the air is dry.
        const wetAir = 1 - THREE.MathUtils.smoothstep(pilot.altitude, FLIGHT_CLOUDS.entry, FLIGHT_CLOUDS.top);
        precipitation.update(dt, pilot.elapsed, Math.max(look.rain, look.snow * 0.6) * wetAir, look.snow, forward, state.wind, PRECIPITATION_QUALITY[tier], rainLight);
        bolt.update(state.strike, state.flash, state.bolt, state.flashDir);
        let afloat = 0, lamp = 0;
        const updateLamps = lamps.visible;
        for (let index = 0; index < VOYAGES.length; index++) {
          const { x: laneX, z: startZ, direction, hull } = VOYAGES[index];
          const { length, speed, wake, lamp: mast } = HULLS[hull], mesh = ships[index], slot = coast.coastShips.value[index];
          const z = startZ + direction * speed * pilot.elapsed;
          // The nearest copy of the ship on the repeating world.
          const dx = laneX - origin.x - Math.round((laneX - origin.x) / COAST.tile) * COAST.tile, dz = z - origin.y - Math.round((z - origin.y) / COAST.tile) * COAST.tile;
          // Open sea only: never on a beach, an island or a lake.
          const open = world.heightAt(origin.x + dx, origin.y + dz) < -8 && world.levelAt(origin.x + dx, origin.y + dz) < 0.5;
          mesh.visible = open;
          slot.set(dx, dz, direction > 0 ? Math.PI : 0, open ? length * wake : 0);
          const drop = (dx * dx + dz * dz) / 12742000;
          mesh.position.set(dx, -drop, dz);
          // Small craft ride the waves more than big hulls do.
          const lively = length < 30 ? 2.6 : 1;
          mesh.rotation.set(Math.sin(pilot.elapsed * 0.6 + index) * 0.012 * lively, direction > 0 ? Math.PI : 0, Math.sin(pilot.elapsed * 0.8 + index * 2) * 0.02 * lively);
          if (updateLamps) {
            for (const along of lampSlots[index]) {
              const o = lamp * 3;
              if (open) {
                lampPositions[o] = dx;
                lampPositions[o + 1] = mast - drop;
                lampPositions[o + 2] = dz + along * direction;
              } else {
                lampPositions[o] = 0;
                lampPositions[o + 1] = -9e5;
                lampPositions[o + 2] = 0;
              }
              lamp++;
            }
          }
          if (open) afloat++;
        }
        if (updateLamps) lampGeometry.attributes.position.needsUpdate = true;
        renderer.render(scene, camera);
        notifyReady();
        if (report) {
          Object.assign(mount.dataset, {
            phase: settings.current.phase, weather: settings.current.scene, altitude: pilot.altitude.toFixed(0), eye: eye.toFixed(0),
            originX: origin.x.toFixed(0), originZ: origin.y.toFixed(0), heading: (yaw * 57.2958).toFixed(1), ships: String(afloat), shipRoutes: String(VOYAGES.length),
            farms: String(coastProps.farmCount), trees: String(coastProps.trees),
            palms: String(coastProps.palms), canopyClusters: String(coastProps.canopyClusters),
            sunElevation: (state.elevation * 57.2958).toFixed(1), night: state.night.toFixed(2), drawCalls: String(renderer.info.render.calls), triangles: String(renderer.info.render.triangles),
          });
        }
      };
      const resize = () => {
        width = Math.max(1, mount.clientWidth); height = Math.max(1, mount.clientHeight);
        renderer.setSize(width, height);
        precipitation.resize(width, height, renderer.getPixelRatio());
        camera.aspect = width / height;
        vanish = parseFloat(getComputedStyle(mount).getPropertyValue("--flight-vanish-x")) || 0.68;
        const frame = mount.parentElement, pivot = frame ? getComputedStyle(frame).transformOrigin.split(" ").map(parseFloat) : [], box = frame?.getBoundingClientRect();
        if (box && box.width > 0 && pivot.length >= 2 && Number.isFinite(pivot[0])) { originX = pivot[0] / box.width; originY = pivot[1] / box.height; }
        clock.invalidate();
      };
      width = Math.max(1, mount.clientWidth); height = Math.max(1, mount.clientHeight);
      applyTier(); resize(); applyAtmosphere();
      yield;
      notifyProgress(90);
      // Link every program before the first frame, so it does not stall on shader compilation.
      yield renderer.compileAsync(scene, camera);
      notifyProgress(96);
      mount.appendChild(renderer.domElement);
      mount.dataset.renderer = "webgl";
      clock.resetPacing();
      const removeTier = clock.onTier(next => { tier = next; applyTier(); clock.invalidate(); });
      const removeStage = clock.add(FLIGHT_STAGE.ocean, draw);
      clock.invalidate();
      const onLost = (event: Event) => { event.preventDefault(); lost = true; mount.dataset.renderer = "fallback"; setFallback(true); };
      const onRestored = () => { lost = false; lastLights = -1; clouds.rebake(); mount.dataset.renderer = "webgl"; setFallback(false); resize(); };
      renderer.domElement.addEventListener("webglcontextlost", onLost);
      renderer.domElement.addEventListener("webglcontextrestored", onRestored);
      const observer = new ResizeObserver(resize); observer.observe(mount); resize();
      teardown = () => {
        disposed = true; observer.disconnect(); removeStage(); removeTier();
        renderer.domElement.removeEventListener("webglcontextlost", onLost);
        renderer.domElement.removeEventListener("webglcontextrestored", onRestored);
        for (const geometry of [surface.geometry, sky.geometry, lampGeometry, ...Object.values(geometries)]) geometry.dispose();
        for (const material of [surfaceMaterial, skyMaterial, shipMaterial, lampMaterial]) material.dispose();
        coastProps.dispose();
        world.dispose(); moonTexture.dispose(); clouds.dispose(); deck.geometry.dispose(); deckMaterial.dispose(); precipitation.dispose(); bolt.dispose();
        renderer.forceContextLoss(); renderer.dispose(); renderer.domElement.remove();
      };
    };
    const cancel = runIdleSteps(build());
    return () => { cancel(); teardown(); };
  }, [flightRef, cameraRef, clock, atmosphere, densityRef]);

  return <div ref={mountRef} className={styles.coastWorld} aria-hidden="true" data-coast-world>
    {/* Without WebGL the three reference views stand in, one per altitude band. */}
    {fallback && <div className={styles.coastFallback}>
      {(["low", "mid", "high"] as const).map(band => <Image key={band} src={`/images/about/coast-${band}.webp`} alt="" width={1821} height={864} data-band={band} sizes="100vw" />)}
      <CockpitAtmosphere {...props} night={props.phase === "night"} dusk={props.phase === "dawn" || props.phase === "dusk"} />
    </div>}
  </div>;
}
