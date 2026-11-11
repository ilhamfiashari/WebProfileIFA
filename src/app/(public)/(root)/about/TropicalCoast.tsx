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
import { createAtmosphereUniforms, createSkyMaterial, patchAtmosphereFog, syncAtmosphereUniforms } from "./atmosphere-shaders";
import { FLIGHT_MOON } from "./flight-cloud-motion";
import { createLightningBolt, createPrecipitation, PRECIPITATION_LAYER } from "./flight-precipitation";
import type { FlightAtmosphere } from "./use-flight-atmosphere";
import { COAST, createClipmap, createCoastWorld } from "./coast-world";
import { createCoastSurfaceMaterial, createCoastUniforms } from "./coast-shaders";

type Props = {
  running: boolean;
  phase: CockpitPhase;
  scene: WeatherScene;
  camera: "fps" | "tps";
  flightRef: RefObject<PilotState>;
  cameraRef: RefObject<FlightCameraRig>;
  clock: FrameClock;
  atmosphere: FlightAtmosphere;
};
const PRECIPITATION_QUALITY: Record<RenderTier, number> = { high: 1, medium: 0.75, low: 0.5 };
const BASE_ZOOM = 1.22;
/** Scenery passes a little faster than true ground speed, as in the city, so a slow cruise still reads as flight. */
const OPTICAL_SHARE = 0.9;
const BAND = (altitude: number) => altitude < 5000 ? "low" : altitude < 20000 ? "mid" : "high";

type Hull = "cargo" | "ferry" | "boat";
// Shipping lanes run along the strait, between the mainland and the islands: [lane x (m), start z (m), direction, hull].
const VOYAGES: [number, number, 1 | -1, Hull][] = [[2600, 9500, -1, "cargo"], [4400, -4000, 1, "cargo"], [3300, 2500, -1, "ferry"], [5900, -16000, 1, "ferry"], [2000, 11500, -1, "boat"], [3900, 7000, 1, "boat"], [7200, -9000, -1, "boat"], [1100, -27000, 1, "cargo"]];
const HULLS: Record<Hull, { length: number; speed: number }> = { cargo: { length: 230, speed: 9 }, ferry: { length: 130, speed: 13 }, boat: { length: 24, speed: 19 } };

/** A hull as a handful of coloured boxes, bow toward -Z, merged into one draw call. */
function shipGeometry(hull: Hull) {
  const parts: THREE.BufferGeometry[] = [];
  const box = (width: number, height: number, length: number, x: number, y: number, z: number, color: number) => {
    const part = new THREE.BoxGeometry(width, height, length).translate(x, y, z), tint = new THREE.Color(color), count = part.getAttribute("position").count;
    part.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: count }, () => tint.toArray()).flat(), 3));
    parts.push(part);
  };
  if (hull === "cargo") {
    box(32, 9, 230, 0, 1, 0, 0x7a2420); box(32, 4, 230, 0, 7.5, 0, 0x1c2633);
    const cargo = [0xa8482f, 0x2f6f96, 0x4f8a57, 0x9aa1a8, 0xc48a3a, 0x7b4f86];
    for (let stack = 0; stack < 9; stack++) for (let side = -1; side <= 1; side += 2) box(13, 8 + (stack * 7 + side) % 3 * 5, 19, side * 7.5, 13 + (stack * 7 + side) % 3 * 2.5, -92 + stack * 21, cargo[(stack * 2 + side + 6) % 6]);
    box(28, 22, 18, 0, 20, 100, 0xe9e9e4);
  } else if (hull === "ferry") {
    box(22, 7, 130, 0, 1, 0, 0xf0f0ec); box(20, 6, 104, 0, 7.5, 4, 0xe6e7e3); box(18, 5, 78, 0, 13, 8, 0xeeeeea); box(8, 9, 10, 0, 19, 30, 0x1f6f8b);
  } else {
    box(6, 2.4, 24, 0, 0.6, 0, 0xf2f2ee); box(4.6, 2.2, 8, 0, 2.6, 2, 0x27323d);
  }
  const merged = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return merged;
}

/**
 * The tropical coast in one WebGL scene: land and sea as a single surface that
 * follows the camera through a fixed world, ships with wakes, and the shared
 * sky, sun, moon and weather. The cloud field is the cockpit's own layer above it.
 */
export default function TropicalCoast(props: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const settings = useRef(props);
  const [fallback, setFallback] = useState(false);
  const { flightRef, cameraRef, clock, atmosphere } = props;
  useEffect(() => { settings.current = props; clock.invalidate(); }, [props, clock]);
  // The altitude band is published for the fallback pictures and for tests, WebGL or not.
  useEffect(() => clock.add(FLIGHT_STAGE.ocean + 1, ({ report }) => {
    if (report && mountRef.current) mountRef.current.dataset.band = BAND(flightRef.current.altitude);
  }), [clock, flightRef]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let teardown = () => {};
    const build = function* (): Generator<unknown, void, unknown> {
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
      } catch {
        mount.dataset.renderer = "fallback"; setFallback(true);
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
      const world = yield* createCoastWorld();
      const coast = createCoastUniforms(world.heightTexture);
      const surfaceMaterial = createCoastSurfaceMaterial(uniforms, coast);
      // Land and sea to the horizon; cells of 55 m under the aircraft, doubling outward.
      const surface = new THREE.Mesh(createClipmap(55, 9), surfaceMaterial);
      surface.frustumCulled = false;
      scene.add(surface);

      yield;
      const shipMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
      patchAtmosphereFog(shipMaterial, uniforms);
      const geometries = { cargo: shipGeometry("cargo"), ferry: shipGeometry("ferry"), boat: shipGeometry("boat") };
      const ships = VOYAGES.map(([, , , hull]) => { const mesh = new THREE.Mesh(geometries[hull], shipMaterial); mesh.frustumCulled = false; scene.add(mesh); return mesh; });
      // One point per ship for its masthead light after dark.
      const lampPositions = new Float32Array(VOYAGES.length * 3);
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
        rainLight.setRGB(lights.skyColor[0], lights.skyColor[1], lights.skyColor[2]).multiplyScalar(0.55 * Math.min(1.3, lights.hemiIntensity / 1.9) + 0.06);
      };
      const draw = ({ report, dt }: FrameInfo) => {
        if (disposed || lost) return;
        const pilot = flightRef.current, rig = cameraRef.current, state = atmosphere.state, look = state.look;
        if (atmosphere.lights.version !== lastLights) applyAtmosphere();
        // One flight state drives everything: heading turns the camera, distance moves it through the world.
        heading0 ??= pilot.heading;
        const yaw = ((pilot.heading - heading0) * Math.PI) / 180;
        const travel = pilot.distance + pilot.opticalDistance * OPTICAL_SHARE;
        const step = travelled >= 0 && Math.abs(travel - travelled) < 5000 ? travel - travelled : 0;
        travelled = travel;
        if (dt > 0) forward += (step / dt - forward) * Math.min(1, dt * 4);
        // The world repeats every tile, so the position wraps there and stays precise however long the flight.
        const half = COAST.tile / 2;
        origin.x = ((origin.x + Math.sin(yaw) * step + half) % COAST.tile + COAST.tile) % COAST.tile - half;
        origin.y = ((origin.y - Math.cos(yaw) * step + half) % COAST.tile + COAST.tile) % COAST.tile - half;
        // The camera never goes through a hillside: over high ground it rides above the terrain.
        const clearance = Math.max(pilot.altitude * 0.3048, Math.max(0, world.heightAt(origin.x, origin.y)) + 140);
        eye = eye ? eye + (clearance - eye) * (dt > 0 ? Math.min(1, dt * 3) : 1) : clearance;
        camera.position.set(0, eye, 0);
        const speedRatio = Math.max(0, Math.min(1, (pilot.speed - 180) / (1043 - 180)));
        camera.fov = 47 + speedRatio * 5;
        camera.updateProjectionMatrix();
        // Bank, pitch and lens zoom as in the city: the camera rolls and the projection carries the framing.
        const roll = (-rig.bank * FLIGHT_CAMERA_FOLLOW.roll * Math.PI) / 180;
        const power = (Math.max(FLIGHT_LIMITS.minSpeed, Math.min(FLIGHT_LIMITS.maxSpeed, pilot.speed)) - FLIGHT_LIMITS.minSpeed) / (FLIGHT_LIMITS.maxSpeed - FLIGHT_LIMITS.minSpeed);
        const zoom = BASE_ZOOM * (1.08 - power * 0.08), cos = Math.cos(roll), sin = Math.sin(roll);
        const px = vanish * width - originX * width, py = rig.horizon * height - originY * height;
        const cx = originX * width + zoom * (px * cos - py * sin), cy = originY * height + (rig.pitch * 0.55 * height) / 100 + zoom * (px * sin + py * cos);
        camera.rotation.set(0, -yaw, roll);
        const e = camera.projectionMatrix.elements;
        e[0] *= zoom; e[5] *= zoom; e[8] = 1 - (2 * cx) / width; e[9] = (2 * cy) / height - 1;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        uniforms.atmoEyeHeight.value = eye; uniforms.atmoSky.value.w = pilot.elapsed;
        uniforms.atmoFlash.value.w = state.flash * 0.2;
        coast.coastOrigin.value.copy(origin);
        coast.coastParams.value.z = pilot.elapsed;
        coast.coastSea.value.set(Math.min(1, 0.18 + Math.abs(state.wind) / 18 + look.storm * 0.5), Math.min(1, look.rain + look.storm * 0.5), (2 * Math.tan((camera.fov * Math.PI) / 360)) / (zoom * Math.max(1, height)), 0);
        // Rain falls from the cloud deck: above its top the air is dry.
        const wetAir = 1 - THREE.MathUtils.smoothstep(pilot.altitude, FLIGHT_CLOUDS.entry, FLIGHT_CLOUDS.top);
        precipitation.update(dt, pilot.elapsed, Math.max(look.rain, look.snow * 0.6) * wetAir, look.snow, forward, state.wind, PRECIPITATION_QUALITY[tier], rainLight);
        bolt.update(state.strike, state.flash, state.bolt, state.flashDir);
        let afloat = 0;
        VOYAGES.forEach(([laneX, startZ, direction, hull], index) => {
          const { length, speed } = HULLS[hull], mesh = ships[index], slot = coast.coastShips.value[index];
          const z = startZ + direction * speed * pilot.elapsed;
          // The nearest copy of the ship on the repeating world.
          const dx = laneX - origin.x - Math.round((laneX - origin.x) / COAST.tile) * COAST.tile, dz = z - origin.y - Math.round((z - origin.y) / COAST.tile) * COAST.tile;
          const open = world.heightAt(origin.x + dx, origin.y + dz) < -8;
          mesh.visible = open;
          slot.set(dx, dz, direction > 0 ? Math.PI : 0, open ? length * (0.6 + speed / 12) : 0);
          const drop = (dx * dx + dz * dz) / 12742000;
          mesh.position.set(dx, -drop, dz);
          mesh.rotation.set(Math.sin(pilot.elapsed * 0.6 + index) * 0.012, direction > 0 ? Math.PI : 0, Math.sin(pilot.elapsed * 0.8 + index * 2) * 0.02);
          lampPositions.set(open ? [dx, (hull === "boat" ? 6 : 34) - drop, dz] : [0, -9e5, 0], index * 3);
          if (open) afloat++;
        });
        lampGeometry.attributes.position.needsUpdate = true;
        renderer.render(scene, camera);
        if (report) {
          Object.assign(mount.dataset, {
            phase: settings.current.phase, weather: settings.current.scene, altitude: pilot.altitude.toFixed(0), eye: eye.toFixed(0),
            originX: origin.x.toFixed(0), originZ: origin.y.toFixed(0), heading: (yaw * 57.2958).toFixed(1), ships: String(afloat),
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
      // Link every program before the first frame, so it does not stall on shader compilation.
      yield renderer.compileAsync(scene, camera);
      mount.appendChild(renderer.domElement);
      mount.dataset.renderer = "webgl";
      const removeTier = clock.onTier(next => { tier = next; applyTier(); clock.invalidate(); });
      const removeStage = clock.add(FLIGHT_STAGE.ocean, draw);
      const onLost = (event: Event) => { event.preventDefault(); lost = true; mount.dataset.renderer = "fallback"; setFallback(true); };
      const onRestored = () => { lost = false; lastLights = -1; mount.dataset.renderer = "webgl"; setFallback(false); resize(); };
      renderer.domElement.addEventListener("webglcontextlost", onLost);
      renderer.domElement.addEventListener("webglcontextrestored", onRestored);
      const observer = new ResizeObserver(resize); observer.observe(mount); resize();
      teardown = () => {
        disposed = true; observer.disconnect(); removeStage(); removeTier();
        renderer.domElement.removeEventListener("webglcontextlost", onLost);
        renderer.domElement.removeEventListener("webglcontextrestored", onRestored);
        for (const geometry of [surface.geometry, sky.geometry, lampGeometry, ...Object.values(geometries)]) geometry.dispose();
        for (const material of [surfaceMaterial, skyMaterial, shipMaterial, lampMaterial]) material.dispose();
        world.dispose(); moonTexture.dispose(); precipitation.dispose(); bolt.dispose();
        renderer.forceContextLoss(); renderer.dispose(); renderer.domElement.remove();
      };
    };
    const cancel = runIdleSteps(build());
    return () => { cancel(); teardown(); };
  }, [flightRef, cameraRef, clock, atmosphere]);

  return <div ref={mountRef} className={styles.coastWorld} aria-hidden="true" data-coast-world>
    {/* Without WebGL the three reference views stand in, one per altitude band. */}
    {fallback && <div className={styles.coastFallback}>
      {(["low", "mid", "high"] as const).map(band => <Image key={band} src={`/images/about/coast-${band}.webp`} alt="" width={1821} height={864} data-band={band} sizes="100vw" />)}
    </div>}
  </div>;
}
