"use client";

import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { FXAAPass } from "three/addons/postprocessing/FXAAPass.js";
import type { WeatherScene } from "@/lib/local-weather";
import { runIdleSteps, tierPixelRatio, type FrameClock, type FrameInfo, type RenderTier } from "../render-clock";
import { FLIGHT_STAGE } from "./use-pilot-flight";
import { FLIGHT_CAMERA_FOLLOW, FLIGHT_LIMITS, type CockpitPhase, type FlightCameraRig, type PilotState } from "./cockpit-flight";
import styles from "./AboutCockpit.module.css";
import { canalWaterShader, createCanalShipsSteps, createWaterNormalTexture } from "./canal-ships";
import { createAtmosphereUniforms, createSkyMaterial, patchAtmosphereFog, syncAtmosphereUniforms } from "./atmosphere-shaders";
import { FLASH_LIGHT } from "./flight-atmosphere";
import { FLIGHT_MOON } from "./flight-cloud-motion";
import { createCloudLayerSteps } from "./flight-clouds";
import { createLightningBolt, createPrecipitation, PRECIPITATION_LAYER } from "./flight-precipitation";
import type { FlightAtmosphere } from "./use-flight-atmosphere";
import { DISTRICT, createDistrictUniforms } from "./city-facades";
import { createDistrict, DETAIL_LAYER, TRAFFIC_LAYER } from "./city-district";
import { createAirTraffic } from "./flight-traffic";
import { createCityTraffic } from "./city-traffic";

type Props = {
  running: boolean;
  phase: CockpitPhase;
  scene: WeatherScene;
  camera: "fps" | "tps";
  flightRef: RefObject<PilotState>;
  /** Shared camera rig: the horizon eases between the FPS and TPS framing. */
  cameraRef: RefObject<FlightCameraRig>;
  clock: FrameClock;
  /** Continuous sky, sun and weather state (advanced on the same clock). */
  atmosphere: FlightAtmosphere;
  onProgress?: (progress: number) => void;
  onReady?: () => void;
};
/** Rain/snow density by tier (count only; the field looks the same). */
const PRECIPITATION_QUALITY: Record<RenderTier, number> = { high: 1, medium: 0.75, low: 0.5 };
const SHADOW_MAP: Record<RenderTier, number> = { high: 2048, medium: 1024, low: 1024 };
/** Planar canal reflection as a share of the viewport; Low uses the analytic sky. */
const REFLECTION_SCALE: Record<RenderTier, number> = { high: 0.5, medium: 0.35, low: 0 };
/** The CSS world used to zoom the city 22% about this point; the camera does it now. */
const BASE_ZOOM = 1.22;
const WATER_PERIOD = 1200;

/** Live city geometry, perspective, reflected canal and animated aerial traffic. */
export default function CyberpunkCity(props: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const settings = useRef(props);
  const { flightRef, cameraRef, clock, atmosphere } = props;
  useEffect(() => {
    settings.current = props;
    // Running frames pick the new props up; a paused scene gets one static frame.
    clock.invalidate();
  }, [props, clock]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    // The build runs in idle slices (runIdleSteps): every `yield` below is a
    // point where it may pause, so no step blocks the main thread for long and
    // the page stays responsive while the city is assembled. Until the first
    // frame is ready, cleaning up only has to give the context back.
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
        mount.dataset.renderer = "fallback";
        notifyReady();
        return;
      }
      teardown = () => { renderer.forceContextLoss(); renderer.dispose(); };
      renderer.setPixelRatio(tierPixelRatio(clock.tier));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      // Draw calls are counted over every pass of a frame (shadow, reflection, main, post).
      renderer.info.autoReset = false;
      // Sun shadows on High only, from a tight frustum around the corridor. The
      // shadow stays compiled on every tier (a tier change never recompiles);
      // Medium/Low just stop updating it and fade it out.
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;

      const scene = new THREE.Scene();
      // Only enables USE_FOG; every material's fog is replaced by the shared
      // height fog / aerial perspective (atmosphere-shaders.ts).
      scene.fog = new THREE.FogExp2(0x000000, 0.0001);
      const camera = new THREE.PerspectiveCamera(48, 1, 3, 45000);
      camera.rotation.order = "YXZ";
      const xAxis = new THREE.Vector3(1, 0, 0);
      const yAxis = new THREE.Vector3(0, 1, 0);
      const zAxis = new THREE.Vector3(0, 0, 1);
      const qYaw = new THREE.Quaternion();
      const qRoll = new THREE.Quaternion();
      const qPitch = new THREE.Quaternion();
      const maneuverEuler = new THREE.Euler(0, 0, 0, "YXZ");
      camera.layers.enable(PRECIPITATION_LAYER);
      camera.layers.enable(TRAFFIC_LAYER);
      camera.layers.enable(DETAIL_LAYER);
      const hemi = new THREE.HemisphereLight(0x95cadc, 0x111721, 1.8);
      const sun = new THREE.DirectionalLight(0xffd6a6, 2.6);
      sun.target.position.set(0, 0, -1500);
      sun.castShadow = true;
      Object.assign(sun.shadow.camera, { left: -1700, right: 1700, top: 1700, bottom: -1700, near: 200, far: 18000 });
      sun.shadow.normalBias = 1.2;
      sun.shadow.camera.layers.enable(DETAIL_LAYER);
      const rim = new THREE.DirectionalLight(0x90accd, 0.12);
      rim.position.set(3000, 500, 1200);
      scene.add(hemi, sun, sun.target, rim);

      // Physically based sky (Preetham scattering, blue hour, light-polluted
      // night, cloud deck). Drawn after the opaque city so covered pixels are
      // rejected by the depth test before the sky shader runs.
      const uniforms = createAtmosphereUniforms();
      const skyMaterial = createSkyMaterial(uniforms);
      const sky = new THREE.Mesh(new THREE.SphereGeometry(28000, 32, 16), skyMaterial);
      sky.renderOrder = 1000;
      sky.frustumCulled = false;
      scene.add(sky);
      // Environment: the same sky (no disc, no stars), re-baked only when the
      // atmosphere bumps envVersion (phase change, settled weather), never per
      // frame. The glass facades reflect it.
      const envScene = new THREE.Scene();
      const envMaterial = createSkyMaterial(uniforms, true);
      envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), envMaterial));
      const pmrem = new THREE.PMREMGenerator(renderer);
      let environment: THREE.WebGLRenderTarget | null = null;
      let baked = -1;
      const bake = () => {
        baked = atmosphere.state.envVersion;
        const previous = environment;
        environment = pmrem.fromScene(envScene, 0, 1, 1000, { size: 128 });
        scene.environment = environment.texture;
        previous?.dispose();
      };

      yield;
      notifyProgress(18);
      // The district: instanced prefab towers with atlas facades, rooftop kit,
      // beacons, greenery, streets, quays, bridges, rail and a few vehicles.
      const district = createDistrictUniforms();
      const city = yield* createDistrict(district, uniforms);
      scene.add(city.group);
      const materials: THREE.Material[] = [...city.materials];
      const textures: THREE.Texture[] = [];
      const moonTexture = new THREE.TextureLoader().load("/images/maintenance/moon.webp", () => {
        if (!mount.isConnected) return;
        uniforms.atmoMoonReady.value = 1;
        clock.invalidate();
      });
      moonTexture.colorSpace = THREE.SRGBColorSpace;
      uniforms.atmoMoonMap.value = moonTexture;
      textures.push(moonTexture);

      yield;
      notifyProgress(46);
      // Canal traffic: ten vessels merged per material; their wakes are drawn by the water shader.
      const canal = yield* createCanalShipsSteps();
      scene.add(canal.group);
      materials.push(...canal.materials);
      textures.push(...canal.textures);
      yield;
      notifyProgress(58);
      const waterNormal = createWaterNormalTexture();
      textures.push(waterNormal);
      // Planar reflection of the real district (High 0.5x / Medium 0.35x of the
      // viewport); Low skips the pass and reflects the analytic sky instead.
      const waterGeometry = new THREE.PlaneGeometry(510, 36000);
      const water = new Reflector(waterGeometry, { textureWidth: 1, textureHeight: 1,
        color: 0x526d7b, multisample: 0, clipBias: 0.003,
        shader: canalWaterShader(canal.shipUniform, canal.hullUniform) });
      water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -14000);
      const waterMaterial = water.material as THREE.ShaderMaterial;
      // The material deep-clones uniforms; rebind the live ones.
      waterMaterial.uniforms.ships.value = canal.shipUniform;
      waterMaterial.uniforms.hulls.value = canal.hullUniform;
      waterMaterial.uniforms.activeShips = canal.activeShips;
      waterMaterial.uniforms.waterNormal.value = waterNormal;
      // The canal joins the shared aerial perspective and glints toward the real sun.
      Object.assign(waterMaterial.uniforms, uniforms);
      scene.add(water);
      const reflect = water.onBeforeRender;
      const noReflect = () => {};
      // Flying traffic stays out of the reflection (camera layer only).
      water.getReflectionCamera(camera).layers.disable(TRAFFIC_LAYER);
      water.getReflectionCamera(camera).layers.disable(DETAIL_LAYER);
      for (const material of materials) patchAtmosphereFog(material, uniforms);
      yield;
      notifyProgress(66);
      // Distant air traffic above the towers (main camera only).
      const traffic = createAirTraffic(uniforms);
      scene.add(traffic.group);
      yield;
      // Road vehicles, sky lanes, drones, transports and airships within the district.
      const vehicles = createCityTraffic(uniforms);
      scene.add(vehicles.group);
      yield;
      notifyProgress(74);

      // Volumetric cumulus, GPU rain/snow and the storm's lightning bolt.
      const clouds = yield* createCloudLayerSteps(uniforms, () => clock.invalidate());
      scene.add(clouds.mesh, clouds.detailMesh);
      const passage = mount.closest("[data-environment]")?.querySelector<HTMLElement>("[data-cloud-passage]");
      const passageTint = new THREE.Color();
      const moonDirection = new THREE.Vector3(FLIGHT_MOON.x, FLIGHT_MOON.y, FLIGHT_MOON.z).normalize();
      const moonTangent = new THREE.Vector3().crossVectors(moonDirection, new THREE.Vector3(0, 1, 0)).normalize();
      const moonEdge = moonDirection.clone().multiplyScalar(Math.cos(FLIGHT_MOON.radius)).addScaledVector(moonTangent, Math.sin(FLIGHT_MOON.radius));
      const moonCenterScreen = new THREE.Vector3(), moonEdgeScreen = new THREE.Vector3();
      yield;
      const precipitation = createPrecipitation();
      scene.add(precipitation.mesh);
      const bolt = createLightningBolt();
      scene.add(bolt.mesh);

      yield;
      notifyProgress(84);
      // Quality tiers: High = 4x MSAA HalfFloat targets, Medium = FXAA after the
      // output transform, Low = no composer (the context's own MSAA). One
      // composer and one set of passes serve every tier, so a tier change only
      // reallocates targets and never recompiles shaders mid-flight. Bloom only
      // runs at twilight and night, at half the composer resolution.
      const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
      const renderPass = new RenderPass(scene, camera);
      const bloom = new UnrealBloomPass(new THREE.Vector2(512, 256), 0.35, 0.5, 1.05);
      const output = new OutputPass();
      const fxaa = new FXAAPass();
      composer.addPass(renderPass); composer.addPass(bloom); composer.addPass(output); composer.addPass(fxaa);
      let tier: RenderTier = clock.tier;
      let disposed = false, lost = false;
      let width = 1, height = 1, vanish = 0.68, originX = 0.68, originY = 0.43;
      const sizeReflection = () => {
        const scale = REFLECTION_SCALE[tier], ratio = renderer.getPixelRatio();
        water.onBeforeRender = scale > 0 ? reflect : noReflect;
        waterMaterial.uniforms.reflectMix.value = scale > 0 ? 1 : 0;
        const target = water.getRenderTarget();
        const w = Math.max(1, Math.round(width * ratio * Math.max(scale, 0.01)));
        const h = Math.max(1, Math.round(height * ratio * Math.max(scale, 0.01)));
        if (target.width !== w || target.height !== h) target.setSize(w, h);
      };
      const sizePipeline = () => {
        composer.setPixelRatio(renderer.getPixelRatio());
        composer.setSize(width, height);
        const ratio = renderer.getPixelRatio();
        bloom.setSize(Math.max(1, Math.round(width * ratio / 2)), Math.max(1, Math.round(height * ratio / 2)));
        sizeReflection();
      };
      const applyTier = () => {
        renderer.setPixelRatio(tierPixelRatio(tier));
        renderer.setSize(width, height);
        const samples = tier === "high" ? 4 : 0;
        for (const target of [composer.renderTarget1, composer.renderTarget2]) {
          if (target.samples !== samples) { target.samples = samples; target.dispose(); }
        }
        fxaa.enabled = tier === "medium";
        const size = SHADOW_MAP[tier];
        if (sun.shadow.mapSize.x !== size) {
          sun.shadow.mapSize.set(size, size);
          sun.shadow.map?.dispose();
          sun.shadow.map = null;
        }
        renderer.shadowMap.autoUpdate = tier === "high";
        renderer.shadowMap.needsUpdate = true;
        district.cityDetail.value = tier === "low" ? 0.55 : 1;
        sizePipeline();
        precipitation.resize(width, height, renderer.getPixelRatio());
        lastLights = -1;
        mount.dataset.renderTier = tier;
      };
      const foamColor = waterMaterial.uniforms.foamColor.value as THREE.Color;
      const skyline = waterMaterial.uniforms.waterSkyline.value as THREE.Color;
      const deep = waterMaterial.uniforms.waterDeep.value as THREE.Color;
      const rainLight = new THREE.Color();
      const neonTint = new THREE.Color(0.2, 0.55, 0.6);
      let lastLights = -1, lastFlash = -1, travelled = -1, forward = 0, hemiBase = 1, lastPassageOpacity = "";
      /** Lights, materials and uniforms follow the atmosphere only when it changed. */
      const applyAtmosphere = () => {
        const state = atmosphere.state, lights = atmosphere.lights, l = state.look;
        lastLights = lights.version;
        syncAtmosphereUniforms(uniforms, state, lights);
        const night = state.night, day = state.day;
        // Tame the magenta cast from the sky glow while keeping the horizon warm.
        const nightAir = night * 0.55;
        uniforms.atmoCloudShade.value.lerp(neonTint.setRGB(0.036, 0.047, 0.065), nightAir);
        uniforms.atmoCloudLit.value.lerp(neonTint.setRGB(0.086, 0.094, 0.107), nightAir);
        renderer.toneMappingExposure = lights.exposure * (1 + night * 0.08);
        sun.color.setRGB(lights.sunColor[0], lights.sunColor[1], lights.sunColor[2]);
        sun.intensity = lights.sunIntensity;
        sun.position.set(state.sun[0], Math.max(0.05, state.sun[1]), state.sun[2]).multiplyScalar(9000).add(sun.target.position);
        sun.shadow.intensity = tier === "high" ? Math.min(1, day * (1 - l.dim * 0.85) * 1.15) : 0;
        hemi.color.setRGB(lights.skyColor[0], lights.skyColor[1], lights.skyColor[2]);
        hemi.groundColor.setRGB(lights.groundColor[0], lights.groundColor[1], lights.groundColor[2]);
        // Blue-grey skylight keeps the unlit silhouettes readable.
        hemi.color.lerp(neonTint.setRGB(0.21, 0.27, 0.39), night * 0.48);
        hemiBase = lights.hemiIntensity * 0.75 + night * 0.16;
        hemi.intensity = hemiBase + state.flash * FLASH_LIGHT.cityHemi;
        // Glass reflects the phase's sky; a wet city reflects a little more.
        scene.environmentIntensity = (0.62 * (1 - l.dim * 0.3) + night * 0.15) * (1 + l.wet * 0.25);
        rim.intensity = 0.10 + night * 0.16;
        // Offices light up progressively through dusk (per-window thresholds in
        // the facade shader); overcast days keep a few more lit.
        district.cityLit.value = Math.min(1, 0.04 + night * 0.35 + state.twilight * 0.18 + l.dim * 0.05);
        district.cityEmit.value = 0.1 + night * 0.54 + state.twilight * 0.21 + l.dim * 0.05;
        district.cityNight.value = Math.min(1, night + state.twilight * 0.5);
        district.cityWet.value = l.wet;
        city.applyLights(night, lights.skyColor, lights.hemiIntensity);
        bloom.enabled = night > 0.25 || state.golden > 0.35 || l.storm > 0.5;
        bloom.strength = 0.10 + night * 0.14 + state.golden * 0.06;
        bloom.radius = 0.35;
        // Water: rougher and duller in rain, lit windows in the Low-tier skyline.
        waterMaterial.uniforms.waterRipple.value = 0.055 + l.wet * 0.07 + l.storm * 0.04;
        waterMaterial.uniforms.waterRain.value = Math.min(1, l.rain + l.storm * 0.5);
        waterMaterial.uniforms.waterNight.value = night;
        skyline.setRGB(lights.skyColor[0], lights.skyColor[1], lights.skyColor[2]).multiplyScalar(0.16 * Math.min(1.4, lights.hemiIntensity)).lerp(neonTint.setRGB(0.02, 0.03, 0.045), night * 0.8);
        deep.setRGB(0.014, 0.05, 0.058).multiplyScalar(0.4 + day * 0.9);
        foamColor.setRGB(0.86, 0.9, 0.92).multiplyScalar(Math.max(0.22, day * (1 - l.dim * 0.4)));
        // Rain picks up the sky light by day and the neon city at night.
        rainLight.setRGB(lights.skyColor[0], lights.skyColor[1], lights.skyColor[2])
          .multiplyScalar(0.55 * Math.min(1.3, lights.hemiIntensity / 1.9) + 0.06).lerp(neonTint.setRGB(0.2, 0.55, 0.6), night * 0.55);
      };
      const draw = ({ report, dt }: FrameInfo) => {
        if (disposed || lost) return;
        const config = settings.current, pilot = flightRef.current, rig = cameraRef.current;
        const state = atmosphere.state;
        renderer.info.reset();
        if (atmosphere.lights.version !== lastLights) applyAtmosphere();
        if (state.envVersion !== baked) bake();
        const night = state.night > 0.5;
        // Optics respond faster than geographic position: the city clearly moves
        // when the throttle changes, while true distance remains in the HUD.
        const travel = pilot.distance + pilot.opticalDistance * 1.75;
        const speedRatio = Math.max(0, Math.min(1, (pilot.speed - 180) / (1043 - 180)));
        const fpsWeight = 1 - rig.blend;
        const pose = pilot.maneuverPose;
        const sideOffset = pose ? pose.side * 16 * fpsWeight : 0;
        const liftOffset = pose ? pose.lift * 24 * fpsWeight : 0;
        camera.position.set(
          Math.sin(pilot.elapsed * 0.07) * 8 + sideOffset,
          Math.max(95, pilot.altitude * 0.3048 + liftOffset),
          0,
        );
        camera.fov = 47 + speedRatio * 5;
        camera.updateProjectionMatrix();
        // Bank, pitch and lens zoom used to be a CSS transform on the world
        // (a 22%+ upscale of this canvas). Now the camera rolls and the
        // projection carries the same zoom and shift, so the canvas is 1:1.
        // In FPS (cockpit), the camera is bolted to the airframe so it follows
        // full bank, pitch and 3D aerobatic maneuvers around the windshield boresight.
        const deg = Math.PI / 180;
        const rollFollow = FLIGHT_CAMERA_FOLLOW.roll + (1 - FLIGHT_CAMERA_FOLLOW.roll) * fpsWeight;
        const roll = -rig.bank * rollFollow * deg;
        const fpsPitch = rig.pitch * 0.58 * fpsWeight * deg;
        const power = (Math.max(FLIGHT_LIMITS.minSpeed, Math.min(FLIGHT_LIMITS.maxSpeed, pilot.speed)) - FLIGHT_LIMITS.minSpeed) / (FLIGHT_LIMITS.maxSpeed - FLIGHT_LIMITS.minSpeed);
        const zoom = BASE_ZOOM * (1.08 - power * 0.08);
        const tpsRoll = -rig.bank * FLIGHT_CAMERA_FOLLOW.roll * deg;
        const cos = Math.cos(tpsRoll), sin = Math.sin(tpsRoll);
        // Principal point in pixels (y down), moved like the old CSS transform:
        // p' = O + T + zoom * R(p - O) in TPS; anchored to boresight in FPS.
        const px = vanish * width - originX * width, py = cameraRef.current.horizon * height - originY * height;
        const levelCx = originX * width + zoom * px;
        const levelCy = originY * height + zoom * py;
        const tpsCx = originX * width + zoom * (px * cos - py * sin);
        const tpsCy = originY * height + (rig.pitch * 0.55 * height) / 100 + zoom * (px * sin + py * cos);
        const cx = tpsCx + (levelCx - tpsCx) * fpsWeight;
        const cy = tpsCy + (levelCy - tpsCy) * fpsWeight;
        maneuverEuler.set(fpsPitch, 0, roll, "YXZ");
        camera.quaternion.setFromEuler(maneuverEuler);
        if (pose && fpsWeight > 0.001) {
          qYaw.setFromAxisAngle(yAxis, -pose.yaw * fpsWeight * deg);
          qRoll.setFromAxisAngle(zAxis, -pose.roll * fpsWeight * deg);
          qPitch.setFromAxisAngle(xAxis, pose.pitch * fpsWeight * deg);
          camera.quaternion.multiply(qYaw).multiply(qRoll).multiply(qPitch);
        }
        const e = camera.projectionMatrix.elements;
        e[0] *= zoom; e[5] *= zoom;
        e[8] = 1 - (2 * cx) / width;
        e[9] = (2 * cy) / height - 1;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        sky.position.copy(camera.position);
        city.ring.position.set(camera.position.x, 0, camera.position.z);
        district.cityTravel.value = ((travel % DISTRICT) + DISTRICT) % DISTRICT;
        district.cityTime.value = pilot.elapsed;
        city.update(pilot.elapsed, travel, (2 * Math.tan((camera.fov * Math.PI) / 360)) / (zoom * Math.max(1, height)));
        // Measured speed of the scenery toward the camera, for rain streaks.
        const flow = travelled >= 0 && Math.abs(travel - travelled) < 3000 ? travel - travelled : 0;
        if (dt > 0 && travelled >= 0) forward += (flow / dt - forward) * Math.min(1, dt * 4);
        travelled = travel;
        traffic.update(dt, pilot.elapsed, flow, (2 * Math.tan((camera.fov * Math.PI) / 360)) / (zoom * Math.max(1, height)), state.night);
        vehicles.update(pilot.elapsed, travel, state.night);
        uniforms.atmoDeckOffset.value.set(state.drift, travel);
        uniforms.atmoEyeHeight.value = camera.position.y;
        uniforms.atmoSky.value.w = pilot.elapsed;
        if (state.flash !== lastFlash) {
          lastFlash = state.flash;
          uniforms.atmoFlash.value.w = state.flash * FLASH_LIGHT.sky;
          hemi.intensity = hemiBase + state.flash * FLASH_LIGHT.cityHemi;
        }
        clouds.update(travel, state.drift, state.look.cumulus, state.look.storm, camera.position, tier === "high" ? 32 : tier === "medium" ? 24 : 16);
        if (passage) {
          const opacity = (clouds.immersion * .86).toFixed(4);
          if (opacity !== lastPassageOpacity) {
            lastPassageOpacity = opacity;
            passage.style.opacity = opacity;
          }
          if (clouds.immersion > 0) {
            passage.style.backgroundColor = passageTint.copy(uniforms.atmoCloudLit.value).getStyle();
          }
        }
        precipitation.update(dt, pilot.elapsed, Math.max(state.look.rain, state.look.snow * 0.6), state.look.snow,
          forward, state.wind, PRECIPITATION_QUALITY[tier], rainLight);
        bolt.update(state.strike, state.flash, state.bolt, state.flashDir);
        waterMaterial.uniforms.time.value = pilot.elapsed;
        waterMaterial.uniforms.waterTravel.value = ((travel % WATER_PERIOD) + WATER_PERIOD) % WATER_PERIOD;
        canal.update(pilot.elapsed, travel, night);
        if (tier === "low") renderer.render(scene, camera); else composer.render();
        notifyReady();
        if (report) {
          moonCenterScreen.copy(moonDirection).multiplyScalar(28000).add(camera.position).project(camera);
          moonEdgeScreen.copy(moonEdge).multiplyScalar(28000).add(camera.position).project(camera);
          mount.dataset.moonReady = String(uniforms.atmoMoonReady.value);
          mount.dataset.moonRadius = Math.hypot((moonEdgeScreen.x - moonCenterScreen.x) * width / 2, (moonEdgeScreen.y - moonCenterScreen.y) * height / 2).toFixed(4);
          mount.dataset.moonX = ((moonCenterScreen.x + 1) * width / 2).toFixed(2);
          mount.dataset.moonY = ((1 - moonCenterScreen.y) * height / 2).toFixed(2);
          mount.dataset.cloudFlow = "toward-camera";
          mount.dataset.cloudRenderer = "volume";
          mount.dataset.cloudTravel = travel.toFixed(2);
          mount.dataset.cloudImmersion = clouds.immersion.toFixed(4);
          mount.dataset.cityTime = pilot.elapsed.toFixed(2);
          mount.dataset.cityTravel = travel.toFixed(2);
          mount.dataset.citySpeed = pilot.speed.toFixed(1);
          mount.dataset.citySpeedRatio = speedRatio.toFixed(3);
          mount.dataset.phase = config.phase;
          mount.dataset.weather = config.scene;
          mount.dataset.sunElevation = (state.elevation * 57.2958).toFixed(2);
          mount.dataset.night = state.night.toFixed(3);
          mount.dataset.envVersion = String(baked);
          mount.dataset.flash = state.flash.toFixed(3);
          mount.dataset.cameraRoll = ((roll * 180) / Math.PI).toFixed(2);
          mount.dataset.drawCalls = String(renderer.info.render.calls);
          mount.dataset.streetLamps = String(city.counts.streetLamps);
          mount.dataset.triangles = String(renderer.info.render.triangles);
          mount.dataset.activeShips = String(canal.activeShips.value);
          mount.dataset.trafficNearest = traffic.nearest().toFixed(0);
          mount.dataset.vehicles = vehicles.tally();
        }
      };
      const resize = () => {
        width = Math.max(1, mount.clientWidth); height = Math.max(1, mount.clientHeight);
        renderer.setSize(width, height);
        sizePipeline();
        precipitation.resize(width, height, renderer.getPixelRatio());
        camera.aspect = width / height;
        vanish = parseFloat(getComputedStyle(mount).getPropertyValue("--flight-vanish-x")) || 0.68;
        // Zoom origin of the old CSS world transform (68% 43%, 54.3% on narrow layouts).
        const world = mount.parentElement;
        const origin = world ? getComputedStyle(world).transformOrigin.split(" ").map(parseFloat) : [];
        const box = world?.getBoundingClientRect();
        if (box && box.width > 0 && origin.length >= 2 && Number.isFinite(origin[0])) {
          originX = origin[0] / box.width; originY = origin[1] / box.height;
        }
        clock.invalidate();
      };
      width = Math.max(1, mount.clientWidth); height = Math.max(1, mount.clientHeight);
      applyTier();
      resize();
      // Environment first (it is part of every lit program), then compile every
      // program in parallel (KHR_parallel_shader_compile) for the target this
      // tier draws into, so the first frame does not stall on shader linking.
      applyAtmosphere();
      yield;
      notifyProgress(88);
      bake();
      yield;
      notifyProgress(92);
      renderer.setRenderTarget(tier === "low" ? null : composer.readBuffer);
      const compiled = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      yield compiled;
      notifyProgress(97);
      mount.appendChild(renderer.domElement);
      mount.dataset.renderer = "webgl";
      clock.resetPacing();
      const removeTier = clock.onTier(next => { tier = next; applyTier(); clock.invalidate(); });
      const removeStage = clock.add(FLIGHT_STAGE.city, draw);
      clock.invalidate();
      const onLost = (event: Event) => {
        event.preventDefault(); lost = true;
        mount.dataset.renderer = "fallback";
      };
      // three.js re-creates its GL state on restore and re-uploads buffers and
      // textures on next use, but render-target contents are gone: re-bake the
      // sky environment (glass/IBL) and the cloud atlas, re-draw the shadow map
      // and re-apply the atmosphere before the loop resumes.
      const onRestored = () => {
        lost = false;
        baked = -1; lastLights = -1; lastFlash = -1;
        clouds.rebake();
        renderer.shadowMap.needsUpdate = true;
        mount.dataset.renderer = "webgl";
        resize();
      };
      renderer.domElement.addEventListener("webglcontextlost", onLost);
      renderer.domElement.addEventListener("webglcontextrestored", onRestored);
      const observer = new ResizeObserver(resize); observer.observe(mount); resize();
      teardown = () => {
        disposed = true; observer.disconnect(); removeStage(); removeTier();
        renderer.domElement.removeEventListener("webglcontextlost", onLost);
        renderer.domElement.removeEventListener("webglcontextrestored", onRestored);
        city.dispose(); traffic.dispose(); vehicles.dispose();
        const geometries = new Set<THREE.BufferGeometry>();
        scene.traverse(node => {
          if (node instanceof THREE.Mesh) geometries.add(node.geometry);
        });
        geometries.forEach(geometry => geometry.dispose());
        textures.forEach(texture => texture.dispose()); materials.forEach(material => material.dispose());
        environment?.dispose(); pmrem.dispose(); envMaterial.dispose(); skyMaterial.dispose();
        clouds.dispose(); precipitation.dispose(); bolt.dispose(); sun.shadow.dispose();
        water.dispose(); bloom.dispose(); output.dispose(); fxaa.dispose(); renderPass.dispose(); composer.dispose();
        // Give the context back now rather than at GC (Chrome caps live contexts).
        renderer.forceContextLoss(); renderer.dispose(); renderer.domElement.remove();
      };
    };
    const cancel = runIdleSteps(build());
    return () => { cancel(); teardown(); };
  }, [flightRef, cameraRef, clock, atmosphere]);

  return <div ref={mountRef} className={styles.cyberCity} aria-hidden="true" data-moving-city>
    <svg className={styles.cityFallback} viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice">
      <path fill="#142a3b" d="M0 600V250h70V160h60v240h45V210h80V80h45v300h60V170h100v270h70V270h85v150h80V190h70v230h50V110h85v250h70V220h85v190h50V180h90v420Z" />
      <path stroke="#48b9c9" strokeWidth="3" fill="none" d="M70 350V160h60M255 330V80h45M815 320V110h85M1035 390V180h90" />
    </svg>
  </div>;
}
