"use client";

import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import type { WeatherScene } from "@/lib/local-weather";
import {
  dampFlight, flightControlSurfaces, flightExhaust, stepSpring,
  FLIGHT_CAMERA_FOLLOW, FLIGHT_DEFAULTS, FLIGHT_LIMITS,
  type CockpitPhase, type FlightCameraRig, type FlightSpring, type LookDirection, type PilotState,
} from "./cockpit-flight";
import styles from "./AboutCockpit.module.css";
import { tierPixelRatio, type FrameClock, type FrameInfo } from "../render-clock";
import { FLIGHT_STAGE } from "./use-pilot-flight";
import { FLIGHT_MOON } from "./flight-cloud-motion";
import { createAtmosphereUniforms, createSkyMaterial, syncAtmosphereUniforms } from "./atmosphere-shaders";
import { FLASH_LIGHT } from "./flight-atmosphere";
import { bindFlightAirframe } from "./flight-airframe";
import type { FlightAtmosphere } from "./use-flight-atmosphere";

/**
 * Self-hosted glTF model (public/models/f35, CC BY 4.0, credited in the cockpit
 * caption). Plain .gltf + .bin + .webp: no wasm decoders and no blob: images, so
 * the site CSP is unchanged. Baked to this view's units: nose toward -z, nozzle
 * exit at z = +4.1, wingtips at x = ±3.8.
 */
const MODEL_URL = "/models/f35/f35.gltf";
const NOZZLE_Z = 4.1;
const TIP = { x: 3.78, y: 0.23, z: 1.27 };
const DEG = Math.PI / 180;
/** Chase framing. The canvas covers the whole stage (so wings and plume are never
 * cut by a box edge); the aim point is projected onto the centre of the layout's
 * `.chaseFallback` box and the jet keeps the size that box used to give it.
 * SIZE = tan(19 deg) x 14.78, the old in-box field of view times the old range. */
const CHASE = { distance: 18, elevation: 14 * DEG, side: 0.15, size: 5.089 };
const AIM = new THREE.Vector3(0, 0, -0.4);
/** Pilot eye point inside the canopy, where the FPS <-> TPS move starts and ends. */
const EYE = new THREE.Vector3(0, 0.74, -3.5);
/** Tangent of half the vertical field of view that matches the cockpit framing. */
const FPS_TAN = 0.36;
const AIR = 26;
const NOISE = `float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}`;
/** Light added on top of whatever is behind it, leaving the canvas alpha alone:
 * over the transparent canvas the page composites it as pure glow, never as a
 * dark fringe (AdditiveBlending would also write alpha). Shaders output premultiplied rgb. */
const GLOW = {
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
} as const;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
const spring = (value = 0): FlightSpring => ({ value, rate: 0 });

/**
 * Racing-game style exterior framing per look direction.
 * The camera azimuth itself comes straight from `rig.lookYaw` so the jet and
 * the 3D world (city / ocean) always rotate in exact 1:1 lockstep:
 * - front (0): behind tail looking forward (-Z), world rushes toward you
 * - back (π): in front of nose looking backward (+Z), world recedes behind the jet
 * - left (+π/2): starboard side looking left (-X), nose points right, world rushes right-to-left
 * - right (-π/2): port side looking right (+X), nose points left, world rushes left-to-right
 */
const LOOK_FRAMING: Record<LookDirection, { distance: number; elevation: number; side: number }> = {
  front: { distance: 18, elevation: 14 * DEG, side: 0.15 },
  back: { distance: 16.5, elevation: 8 * DEG, side: 0 },
  left: { distance: 20.5, elevation: 7 * DEG, side: 0 },
  right: { distance: 20.5, elevation: 7 * DEG, side: 0 },
};

export default function F35ChaseView({
  throttle,
  flightRef,
  cameraRef,
  clock,
  atmosphere,
  onReady,
}: {
  phase: CockpitPhase;
  scene: WeatherScene;
  /** Throttle lever: the selected airspeed in knots. */
  throttle: number;
  flightRef: RefObject<PilotState>;
  cameraRef: RefObject<FlightCameraRig>;
  clock: FrameClock;
  /** Shared sky, sun and weather: lighting, reflections and gusts follow it. */
  atmosphere: FlightAtmosphere;
  onReady?: () => void;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const onReadyRef = useRef(onReady);
  useEffect(() => { onReadyRef.current = onReady; }, [onReady]);
  // Throttle, light and weather are read per frame, so none of them ever rebuilds the WebGL context.
  const throttleRef = useRef(throttle);
  useEffect(() => {
    throttleRef.current = throttle;
    clock.invalidate();
  }, [throttle, clock]);
  const chaseRef = useRef({
    heading: spring(FLIGHT_DEFAULTS.heading), swayX: spring(), swayY: spring(), surge: spring(),
    throttle: spring(0.3), turbulence: 0.08, speed: -1, air: 0, time: 0,
    orbitDistance: CHASE.distance, orbitElevation: CHASE.elevation, orbitSide: CHASE.side,
    surfaces: flightControlSurfaces(0, 0),
  });
  useEffect(() => {
    const mount = mountRef.current;
    const box = boxRef.current;
    if (!mount || !box) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
    } catch {
      mount.dataset.fallback = "true";
      mount.dataset.model = "error";
      onReadyRef.current?.();
      return;
    }
    mount.dataset.fallback = "false";
    mount.dataset.model = "loading";
    renderer.setPixelRatio(tierPixelRatio(clock.tier));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    mount.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
    const hemi = new THREE.HemisphereLight(0xcbdff9, 0x29313b, 0.5);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(-4, 6, -3);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x9fcfff, 0.7);
    rim.position.set(3, 2, 8);
    scene.add(rim);
    const panelAngles = { value: new THREE.Vector4() };
    const rudderAngle = { value: 0 };
    const plane = new THREE.Group();
    plane.rotation.order = "YXZ";
    scene.add(plane);

    // Environment: the city's own sky shader (same uniforms, no sun disc),
    // prefiltered only when the atmosphere asks for a re-bake (phase change,
    // settled weather), so the skin reflects the sky and city glow behind it.
    const envUniforms = createAtmosphereUniforms();
    const envScene = new THREE.Scene();
    const envDome = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), createSkyMaterial(envUniforms, true));
    envScene.add(envDome);
    let pmrem: THREE.PMREMGenerator | null = null;
    let environment: THREE.WebGLRenderTarget | null = null;
    let baked = -1;
    const bake = () => {
      baked = atmosphere.state.envVersion;
      pmrem ??= new THREE.PMREMGenerator(renderer);
      const previous = environment;
      environment = pmrem.fromScene(envScene, 0, 0.1, 100, { size: 128 });
      scene.environment = environment.texture;
      previous?.dispose();
    };

    // Blinking exterior lights: wingtip nav (red left, green right) with a white
    // double-flash strobe on each tip, and one red beacon on the spine.
    // They glow at full strength only at night; in daylight they are subdued.
    let lightLevel = 0.22;
    const glowCanvas = document.createElement("canvas");
    glowCanvas.width = glowCanvas.height = 64;
    const glowContext = glowCanvas.getContext("2d")!;
    const glowGradient = glowContext.createRadialGradient(32, 32, 0, 32, 32, 32);
    glowGradient.addColorStop(0, "#ffffff");
    glowGradient.addColorStop(0.25, "#ffffffcc");
    glowGradient.addColorStop(1, "#ffffff00");
    glowContext.fillStyle = glowGradient;
    glowContext.fillRect(0, 0, 64, 64);
    const glowTexture = new THREE.CanvasTexture(glowCanvas);
    const blink = (period: number, phase: number, duty: number) => (time: number) => {
      const cycle = (((time + phase) % period) + period) % period / period;
      return cycle < duty ? smooth(Math.min(1, cycle / (duty * 0.18))) : Math.max(0, 1 - (cycle - duty) / 0.08);
    };
    // Two quick flashes, then a pause: the classic aircraft strobe.
    const strobe = (phase: number) => (time: number) => {
      const cycle = (((time + phase) % 1.5) + 1.5) % 1.5;
      return cycle < 0.07 || (cycle > 0.17 && cycle < 0.24) ? 1 : 0;
    };
    const lights: { sprite: THREE.Sprite; pattern: (time: number) => number }[] = [];
    const light = (color: number, x: number, y: number, z: number, size: number, pattern: (time: number) => number) => {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          color,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      sprite.position.set(x, y, z);
      sprite.scale.setScalar(size);
      plane.add(sprite);
      lights.push({ sprite, pattern });
    };
    for (const side of [-1, 1]) {
      const tipX = side * TIP.x;
      light(side < 0 ? 0xff2a1f : 0x35ff8c, tipX, TIP.y, TIP.z, 0.75, blink(1.2, side < 0 ? 0 : 0.6, 0.55));
      light(0xffffff, tipX, TIP.y, TIP.z, 1.05, strobe(side < 0 ? 0 : 0.35));
    }
    light(0xff2a1f, 0, 0.88, -2.3, 0.6, blink(1.1, 0.3, 0.3));
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
      const mesh = new THREE.Mesh(geometry, material);
      plane.add(mesh);
      return mesh;
    };

    // Engine. Everything below follows the throttle lever through a spool-up
    // spring (not the airspeed alone), so pushing the lever lights the burner
    // before the aircraft has accelerated.
    const emissionCanvas = document.createElement("canvas");
    emissionCanvas.width = emissionCanvas.height = 64;
    const emission = emissionCanvas.getContext("2d")!;
    const gradient = emission.createRadialGradient(32, 32, 2, 32, 32, 32);
    gradient.addColorStop(0, "#fffce6");
    gradient.addColorStop(0.32, "#ffedaa");
    gradient.addColorStop(0.66, "#ffac54cc");
    gradient.addColorStop(1, "#ff6d2000");
    emission.fillStyle = gradient;
    emission.fillRect(0, 0, 64, 64);
    const emissionTexture = new THREE.CanvasTexture(emissionCanvas);
    emissionTexture.colorSpace = THREE.SRGBColorSpace;
    // The hot core sits just inside the nozzle, so the model's petals frame it.
    const coreMaterial = new THREE.MeshBasicMaterial({
      map: emissionTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const core = add(new THREE.CircleGeometry(0.36, 32), coreMaterial);
    core.position.set(0, 0, NOZZLE_Z - 0.12);
    // Plume: an open tube from the nozzle exit (z = 0) to its tip (z = 1) whose
    // radius, colour and soft edge are shaped in the shader. Faint blue-white
    // when dry; with the burner, a hot core with faint shock diamonds.
    const plumeUniforms = {
      time: { value: 0 }, plumeLength: { value: 1 }, heat: { value: 0.3 },
      burner: { value: 0 }, strength: { value: 1 }, slip: { value: new THREE.Vector2() },
    };
    const plumeGeometry = new THREE.CylinderGeometry(1, 1, 1, 24, 16, true);
    plumeGeometry.translate(0, 0.5, 0);
    plumeGeometry.rotateX(Math.PI / 2);
    const plumeMaterial = new THREE.ShaderMaterial({
      uniforms: plumeUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float plumeLength,burner,time;
        uniform vec2 slip;
        varying float along,angle;
        varying vec3 viewNormal,viewPosition;
        void main(){
          along=position.z;
          angle=atan(position.y,position.x);
          float mixing=along*along;
          vec2 eddy=vec2(sin(along*15.0-time*4.6),sin(along*19.0-time*5.3));
          float radius=(0.32+0.28*mixing)*(1.0+0.07*mixing*sin(angle*3.0+along*28.0-time*7.2));
          vec3 p=vec3(position.xy*radius+mixing*(slip+eddy*(0.04+0.05*burner)),along*plumeLength);
          vec4 view=modelViewMatrix*vec4(p,1.0);
          viewPosition=view.xyz;
          viewNormal=normalize(normalMatrix*vec3(position.xy,0.0));
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader: `
        uniform float time,heat,burner,strength,plumeLength;
        varying float along,angle;
        varying vec3 viewNormal,viewPosition;
        ${NOISE}
        void main(){
          float facing=abs(dot(normalize(viewNormal),normalize(-viewPosition)));
          float body=pow(facing,2.6);
          float fade=smoothstep(0.0,0.03,along)*pow(1.0-along,1.9+(1.0-burner)*1.4);
          float flow=along*plumeLength;
          float swirl=noise(vec2(flow*3.2-time*9.4,cos(angle)*2.5))+noise(vec2(flow*6.6-time*17.8,sin(angle)*3.1))*0.43;
          float flicker=mix(0.62,1.04,smoothstep(0.21,1.0,swirl));
          float cells=pow(0.5+0.5*cos(flow*7.3-angle*0.04+swirl*0.74),7.0);
          float hotCore=burner*cells*pow(1.0-along,2.6)*body;
          vec3 cool=vec3(0.37,0.49,0.80),warm=vec3(1.0,0.58,0.30),white=vec3(1.0,0.88,0.70);
          vec3 gas=mix(cool,warm,burner*(1.0-smoothstep(0.18,0.82,along)));
          vec3 color=mix(gas,white,clamp(hotCore*1.1,0.0,0.83));
          float alpha=clamp((0.022+0.11*heat+0.58*burner)*body*fade*flicker+hotCore*0.32,0.0,0.66);
          gl_FragColor=vec4(color,alpha*strength);
        }`,
    });
    const plumeMesh = add(plumeGeometry, plumeMaterial);
    plumeMesh.position.set(0, 0, NOZZLE_Z - 0.02);
    plumeMesh.frustumCulled = false;
    // Afterburner halo around the nozzle, scaled with the throttle.
    const haloMaterial = new THREE.SpriteMaterial({
      map: glowTexture, color: 0xffa860, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Sprite(haloMaterial);
    halo.position.set(0, 0, NOZZLE_Z + 0.25);
    plane.add(halo);
    // Heat shimmer: a camera-facing sprite of slowly rising, wavering bands
    // behind the nozzle. Additive and very faint; it never hides the scene.
    const shimmerUniforms = { time: { value: 0 }, strength: { value: 0 } };
    const shimmerMaterial = new THREE.ShaderMaterial({
      uniforms: shimmerUniforms,
      transparent: true,
      depthWrite: false,
      ...GLOW,
      vertexShader: `varying vec2 vUv;
        void main(){vUv=uv;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
          vec2 scale=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
          gl_Position=projectionMatrix*(center+vec4(position.xy*scale,0.,0.));}`,
      fragmentShader: `uniform float time,strength;varying vec2 vUv;
        ${NOISE}
        void main(){vec2 p=vUv-.5;float mask=smoothstep(.5,.12,length(p*vec2(1.,1.25)));
          vec2 q=vec2(vUv.x*11.+sin(vUv.y*9.-time*3.)*.35,vUv.y*7.-time*3.4);
          float n=noise(q)*.6+noise(q*2.3+3.)*.4;
          float bands=smoothstep(.55,.65,n)*(1.-smoothstep(.65,.78,n));
          gl_FragColor=vec4(vec3(1.,.82,.64)*bands*mask*strength,0.);}`,
    });
    const shimmer = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shimmerMaterial);
    shimmer.position.set(0, 0, NOZZLE_Z + 1.1);
    shimmer.scale.set(1.9, 1.5, 1);
    shimmer.frustumCulled = false;
    plane.add(shimmer);
    const glow = new THREE.PointLight(0xffa45c, 4, 5);
    glow.position.set(0, 0, NOZZLE_Z + 0.2);
    plane.add(glow);
    const vaporUniforms = { time: { value: 0 }, opacity: { value: 0 }, trailLength: { value: 1 } };
    const vaporMaterial = new THREE.ShaderMaterial({
      uniforms: vaporUniforms,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        uniform float time,trailLength;
        varying float trail;
        void main(){
          trail=uv.x;
          vec3 p=position;
          p.z=(p.z-${TIP.z})*trailLength+${TIP.z};
          p.x+=sin(trail*13.0-time*2.8)*trail*trail*0.07;
          p.y+=sin(trail*19.0-time*3.5)*trail*trail*0.08;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
        }`,
      fragmentShader: `
        uniform float time,opacity;
        varying float trail;
        ${NOISE}
        void main(){
          float breakup=noise(vec2(trail*25.0-time*4.0,1.0));
          float alpha=opacity*smoothstep(0.0,0.12,trail)*pow(1.0-trail,1.6)*mix(0.35,1.0,breakup);
          gl_FragColor=vec4(0.84,0.90,0.95,alpha);
        }`,
    });
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * TIP.x, TIP.y, TIP.z),
        new THREE.Vector3(side * (TIP.x + 0.08), TIP.y - 0.04, TIP.z + 1.4),
        new THREE.Vector3(side * (TIP.x + 0.21), TIP.y - 0.18, TIP.z + 3.6),
        new THREE.Vector3(side * (TIP.x + 0.32), TIP.y - 0.38, TIP.z + 6.4),
      ]);
      add(new THREE.TubeGeometry(curve, 24, 0.034, 5, false), vaporMaterial);
    }
    const STREAKS = 7;
    const hashOf = (i: number, n: number) => {
      const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    const streakSeed = Array.from({ length: STREAKS }, (_, i) => {
      // Few and faint, hugging the wing/fuselage surface: air sliding over the skin.
      const wing = hashOf(i, 1) < 0.75;
      return {
        x: wing ? (hashOf(i, 2) * 2 - 1) * 3.4 : (hashOf(i, 2) * 2 - 1) * 0.5,
        y: wing ? 0.22 + hashOf(i, 3) * 0.12 : 0.8 + hashOf(i, 3) * 0.15,
        z0: hashOf(i, 4) * 8.5,
        rate: 0.75 + hashOf(i, 5) * 0.6,
      };
    });
    const streakPositions = new Float32Array(STREAKS * 6);
    const streakGeometry = new THREE.BufferGeometry();
    streakGeometry.setAttribute("position", new THREE.BufferAttribute(streakPositions, 3));
    const streakMaterial = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const streaks = new THREE.LineSegments(streakGeometry, streakMaterial);
    streaks.frustumCulled = false;
    plane.add(streaks);
    // Speed cue: a few faint motes of air rushing past the camera, well clear of
    // the airframe. They exist only in the chase view and fade in with airspeed.
    const airSeed = Array.from({ length: AIR }, (_, i) => {
      const angle = hashOf(i + 40, 1) * Math.PI * 2;
      const radius = 5 + hashOf(i + 40, 2) * 9;
      return { x: Math.cos(angle) * radius, y: 0.8 + Math.sin(angle) * radius * 0.7,
        z0: hashOf(i + 40, 3) * 125, rate: 0.8 + hashOf(i + 40, 4) * 0.4 };
    });
    const airPositions = new Float32Array(AIR * 6);
    const airColors = new Float32Array(AIR * 6);
    const airGeometry = new THREE.BufferGeometry();
    airGeometry.setAttribute("position", new THREE.BufferAttribute(airPositions, 3));
    airGeometry.setAttribute("color", new THREE.BufferAttribute(airColors, 3));
    const airMaterial = new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, ...GLOW,
    });
    const air = new THREE.LineSegments(airGeometry, airMaterial);
    air.frustumCulled = false;
    scene.add(air);
    const airTint = new THREE.Color(0xffffff);

    let model: THREE.Object3D | null = null;
    let ready = false;
    let formation: THREE.MeshStandardMaterial | null = null;
    let disposed = false;
    let lit = -1, hemiBase = 0.5;
    let night = false;
    const moon = new THREE.Vector3(FLIGHT_MOON.x, FLIGHT_MOON.y, FLIGHT_MOON.z).normalize();
    const dayRim = new THREE.Color(0x9fcfff), cityRim = new THREE.Color(0xff9e7a);
    /** Lights follow the atmosphere: the sun by day, moon and city glow by night. */
    const applyAtmosphere = () => {
      const state = atmosphere.state, lights = atmosphere.lights;
      lit = lights.version;
      const n = state.night, golden = state.golden;
      night = n > 0.5;
      syncAtmosphereUniforms(envUniforms, state, lights);
      envUniforms.atmoEyeHeight.value = 450;
      renderer.toneMappingExposure = 0.92 * Math.min(1.9, 0.6 + lights.exposure * 0.4);
      hemi.color.setRGB(lights.skyColor[0], lights.skyColor[1], lights.skyColor[2]);
      hemi.groundColor.setRGB(lights.groundColor[0], lights.groundColor[1], lights.groundColor[2]);
      hemiBase = 0.3 + Math.min(1.2, lights.hemiIntensity * 0.22) + n * 0.35;
      hemi.intensity = hemiBase + state.flash * FLASH_LIGHT.jetHemi;
      // Key light: the sun while it is up, then a cool moon from ahead.
      sun.color.setRGB(lights.sunColor[0], lights.sunColor[1], lights.sunColor[2]).lerp(cityRim.setRGB(0.72, 0.8, 0.95), n);
      const key = Math.max(0, state.sun[1]) > 0 ? lights.sunIntensity * 0.85 : 0;
      sun.intensity = key * (1 - n) + 0.75 * n;
      if (n < 0.5) sun.position.set(state.sun[0], Math.max(0.04, state.sun[1]), state.sun[2]).multiplyScalar(8);
      else sun.position.copy(moon).multiplyScalar(8);
      // Fill from below: sky bounce by day, warm neon/sodium city light by night.
      rim.color.copy(dayRim).lerp(cityRim.set(0xffa07c), n);
      rim.intensity = 0.55 + n * 0.85 + golden * 0.2;
      rim.position.set(3, 2 - n * 5, 8 - n * 2);
      lightLevel = 0.22 + n * 0.78 + golden * 0.3;
      streakMaterial.color.set(night ? 0x9fc4ff : 0xffffff);
      airTint.set(night ? 0x9fc4ff : 0xffffff);
      if (formation) formation.emissiveIntensity = 0.25 + n * 1.35 + golden * 0.4;
      if (model) scene.environmentIntensity = 0.6 + n * 0.45;
    };

    // Layout: the composition anchor (centre and height of the fallback box) as
    // fractions of the full-stage canvas, plus the cockpit vanishing point.
    const anchor = { x: 0.71, y: 0.475, height: 0.59, vanish: 0.68, aspect: 2.5 };
    const aim = new THREE.Vector3();
    const chasePosition = new THREE.Vector3();
    const eye = new THREE.Vector3();
    const chaseQuaternion = new THREE.Quaternion();
    const eyeQuaternion = new THREE.Quaternion();
    const rollQuaternion = new THREE.Quaternion();
    const lookQuaternion = new THREE.Quaternion();
    const lookMatrix = new THREE.Matrix4();
    const zAxis = new THREE.Vector3(0, 0, 1);
    const up = new THREE.Vector3(0, 1, 0);
    const euler = new THREE.Euler(0, 0, 0, "YXZ");
    let shown = -1;
    /** The airframe (or its photo fallback) appears once the camera has left
     * the canopy. Also run while the context is lost, so the fallback still
     * follows the FPS/TPS switch. */
    const fade = (blend: number) => {
      const visible = smooth(clamp01((blend - 0.12) / 0.2));
      if (visible !== shown) {
        shown = visible;
        mount.style.opacity = visible.toFixed(3);
      }
      return visible;
    };
    const draw = ({ report }: FrameInfo) => {
      const weather = atmosphere.state;
      if (lit !== atmosphere.lights.version) applyAtmosphere();
      if (model && baked !== weather.envVersion) bake();
      // Lightning lights the airframe briefly (cool, soft; never a white-out).
      hemi.intensity = hemiBase + weather.flash * FLASH_LIGHT.jetHemi;
      const state = flightRef.current;
      const rig = cameraRef.current;
      const chase = chaseRef.current;
      const dt = Math.max(0, Math.min(0.1, state.elapsed - chase.time));
      chase.time = state.elapsed;
      const targets = flightControlSurfaces(
        state.bank,
        state.pitch,
        state.bankRate,
        state.pitchRate,
        state.verticalSpeed,
      );
      for (const key of Object.keys(targets) as (keyof typeof targets)[]) {
        chase.surfaces[key] = dampFlight(chase.surfaces[key], targets[key], dt * 3);
      }
      const { leftFlaperon, rightFlaperon, leftStabilator, rightStabilator, rudder } = chase.surfaces;
      panelAngles.value.set(leftFlaperon * DEG, rightFlaperon * DEG, leftStabilator * DEG, rightStabilator * DEG);
      rudderAngle.value = rudder * DEG;
      for (const { sprite, pattern } of lights) {
        sprite.material.opacity = pattern(state.elapsed) * lightLevel;
      }

      // Mass and inertia: critically damped second-order followers. The camera's
      // heading trails the aircraft's, so in a turn the jet yaws into it and
      // drifts toward the inside of the turn; climbs lift it in the frame.
      const heading = chase.heading;
      stepSpring(heading, heading.value + (((state.heading - heading.value + 540) % 360) - 180), 1.3, dt);
      heading.value = (heading.value + 360) % 360;
      const yaw = ((state.heading - heading.value + 540) % 360) - 180;
      stepSpring(chase.swayX, (state.bank / 28) * 0.55, 1.8, dt);
      stepSpring(chase.swayY, (state.pitch / 11) * 0.45, 1.8, dt);
      const accel = chase.speed >= 0 && dt > 0 ? (state.speed - chase.speed) / dt : 0;
      chase.speed = state.speed;
      // Accelerating, the jet pulls slightly ahead of the camera; braking, it drops back.
      stepSpring(chase.surge, Math.max(-1, Math.min(1, accel * 0.012)), 1.4, dt);
      const exhaust = flightExhaust(state.speed);
      const power = exhaust.power;
      const lever = clamp01((throttleRef.current - FLIGHT_LIMITS.minSpeed) / (FLIGHT_LIMITS.maxSpeed - FLIGHT_LIMITS.minSpeed));
      // Demand leads the lever while the aircraft is still slower than selected.
      stepSpring(chase.throttle, clamp01(lever + (lever - power) * 1.5), 2.4, dt);
      const engine = clamp01(chase.throttle.value);
      const burner = smooth(clamp01((engine - 0.72) / 0.24));
      chase.turbulence = dampFlight(chase.turbulence, weather.look.turbulence, dt * 0.3);

      // Slow airframe drift reads at both render cadences; faster vibration
      // stays in the exhaust instead of jittering the silhouette.
      const t = state.elapsed, turbulence = chase.turbulence;
      const drift = (0.014 + 0.036 * turbulence) * (0.7 + power * 0.3);
      const shakeX = drift * (Math.sin(t * 1.15) * 0.72 + Math.sin(t * 2.3 + 1.3) * 0.28);
      const shakeY = drift * (Math.sin(t * 1.55 + 0.4) * 0.7 + Math.sin(t * 2.8 + 2.1) * 0.3);
      const gustRoll = turbulence * 0.9 * (Math.sin(t * 1.9) * 0.6 + Math.sin(t * 3.7 + 1.1) * 0.3 + Math.sin(t * 0.73 + 2) * 0.4);
      const gustPitch = turbulence * 0.35 * (Math.sin(t * 2.3 + 0.7) * 0.6 + Math.sin(t * 4.1 + 2.4) * 0.4);
      const heave = turbulence * 0.07 * (Math.sin(t * 1.6 + 0.3) * 0.7 + Math.sin(t * 3.3 + 1.7) * 0.3);

      const blend = rig.blend;
      const visible = fade(blend);
      const pose = state.maneuverPose;
      plane.position.set(
        (chase.swayX.value + (pose?.side ?? 0)) * blend + shakeX,
        (chase.swayY.value + (pose?.lift ?? 0)) * blend + shakeY + heave,
        -chase.surge.value * blend,
      );
      plane.rotation.set((state.pitch + gustPitch) * DEG, -yaw * DEG, -(state.bank + gustRoll) * DEG);
      if (pose) {
        plane.rotateY(-pose.yaw * DEG);
        plane.rotateX(pose.pitch * DEG);
        plane.rotateZ(-pose.roll * DEG);
      }
      plane.updateMatrixWorld();

      // Camera. Chase: orbits in exact lockstep with rig.lookYaw (shared with
      // the 3D city/ocean world) so front/back/left/right match racing-game views.
      const targetPreset = LOOK_FRAMING[rig.lookDir];
      const orbitStep = dt > 0 ? 1 - Math.exp(-dt * 7.2) : 1;
      chase.orbitDistance += (targetPreset.distance - chase.orbitDistance) * orbitStep;
      chase.orbitElevation += (targetPreset.elevation - chase.orbitElevation) * orbitStep;
      chase.orbitSide += (targetPreset.side - chase.orbitSide) * orbitStep;

      const roll = FLIGHT_CAMERA_FOLLOW.roll * rig.bank * DEG;
      const pitch = FLIGHT_CAMERA_FOLLOW.pitch * rig.pitch * DEG;
      const az = rig.lookYaw;
      const sinAz = Math.sin(az);
      const cosAz = Math.cos(az);
      aim.set(AIM.x + chase.swayX.value * 0.25 * blend, AIM.y + chase.swayY.value * 0.2 * blend, AIM.z);
      const elevation = chase.orbitElevation - pitch * cosAz - roll * sinAz;
      const horiz = Math.cos(elevation) * chase.orbitDistance;
      chasePosition.set(
        aim.x + sinAz * horiz + cosAz * chase.orbitSide,
        aim.y + Math.sin(elevation) * chase.orbitDistance,
        aim.z + cosAz * horiz - sinAz * chase.orbitSide,
      );
      lookMatrix.lookAt(chasePosition, aim, up);
      chaseQuaternion
        .setFromRotationMatrix(lookMatrix)
        .multiply(rollQuaternion.setFromAxisAngle(zAxis, -roll * cosAz + pitch * sinAz));
      eye.copy(EYE).applyMatrix4(plane.matrixWorld);
      eyeQuaternion.setFromEuler(euler.set(pitch, 0, -roll, "YXZ"));
      if (Math.abs(az) > 0.0005) {
        eyeQuaternion.multiply(lookQuaternion.setFromAxisAngle(up, az));
      }
      camera.position.set(
        eye.x + (chasePosition.x - eye.x) * blend,
        eye.y + (chasePosition.y - eye.y) * (1 - (1 - blend) * (1 - blend)),
        eye.z + (chasePosition.z - eye.z) * blend,
      );
      camera.quaternion.slerpQuaternions(eyeQuaternion, chaseQuaternion, blend);
      // Speed widens the lens a little (the city's lens does the same).
      const chaseTan = (CHASE.size / (chase.orbitDistance * anchor.height)) * (1 + 0.07 * power);
      camera.fov = (2 * Math.atan(FPS_TAN + (chaseTan - FPS_TAN) * blend)) / DEG;
      camera.aspect = anchor.aspect;
      camera.updateProjectionMatrix();
      // Off-axis projection: the optical axis lands on the cockpit vanishing
      // point (FPS) or on the composition anchor (TPS).
      camera.projectionMatrix.elements[8] = 1 - 2 * (anchor.vanish + (anchor.x - anchor.vanish) * blend);
      camera.projectionMatrix.elements[9] = 2 * (rig.horizon + (anchor.y - rig.horizon) * blend) - 1;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

      const plumeLength = (0.7 + exhaust.length * (0.5 + 0.62 * engine) + 1.65 * burner) * (0.98 + Math.sin(t * 4.2) * 0.02);
      if (visible > 0) {
        plumeUniforms.time.value = t;
        plumeUniforms.plumeLength.value = plumeLength;
        plumeUniforms.heat.value = engine;
        plumeUniforms.burner.value = burner;
        plumeUniforms.strength.value = night ? 1 : 0.82;
        plumeUniforms.slip.value.set(
          THREE.MathUtils.clamp(yaw * 0.035 + state.bankRate * 0.009, -0.68, 0.68),
          THREE.MathUtils.clamp(state.pitchRate * 0.018, -0.45, 0.45),
        );
        plumeMesh.scale.set(exhaust.width, exhaust.width, 1);
        haloMaterial.opacity = (0.018 + 0.065 * engine + 0.27 * burner) * (night ? 0.95 : 0.52);
        halo.scale.setScalar(0.9 + 0.5 * engine + 0.7 * burner);
        shimmerUniforms.time.value = t;
        shimmerUniforms.strength.value = (0.015 + 0.035 * engine + 0.03 * burner) * (night ? 0.6 : 1);
        shimmer.scale.set(1.6 + 0.8 * engine, 1.3 + 1.2 * engine + burner, 1);
        shimmer.position.z = NOZZLE_Z + 0.9 + 0.5 * engine;
        glow.intensity = exhaust.glow * (0.5 + 0.7 * engine) + 3 * burner;
        coreMaterial.opacity = 0.19 + 0.22 * engine + 0.56 * burner;
        core.scale.setScalar(exhaust.coreScale * (0.85 + 0.3 * engine) * (0.98 + Math.sin(t * 5.3) * 0.02));
        const load = Math.max(Math.abs(state.bank) / 32, Math.abs(state.pitchRate) / 24, (state.g - 1) * 1.5);
        const humidity = 0.38 + 0.44 * weather.look.cover + 0.24 * weather.look.rain;
        vaporUniforms.time.value = t;
        vaporUniforms.opacity.value = smooth(clamp01(load)) * humidity * (0.66 + power * 0.34);
        vaporUniforms.trailLength.value = 0.72 + 0.28 * power;
        const streakLength = 0.35 + power * 0.65;
        const streakSpeed = 3 + power * 5;
        for (let i = 0; i < STREAKS; i++) {
          const seed = streakSeed[i];
          const head = ((seed.z0 + t * streakSpeed * seed.rate) % 8.5) - 3.5;
          const at = i * 6;
          streakPositions[at] = streakPositions[at + 3] = seed.x;
          streakPositions[at + 1] = streakPositions[at + 4] = seed.y;
          streakPositions[at + 2] = head - streakLength;
          streakPositions[at + 5] = head;
        }
        streakGeometry.attributes.position.needsUpdate = true;
        streakMaterial.opacity = vaporUniforms.opacity.value * (.06 + power * .08);
        // Air motes: integrated distance, so a throttle change never jumps them.
        const airSpeed = 30 + 150 * power;
        chase.air = (chase.air + airSpeed * dt) % 100000;
        const airLength = 1.2 + 5 * power;
        const airStrength = blend * power ** 1.5 * weather.look.wet * (night ? .16 : .09);
        air.visible = airStrength > .005;
        if (air.visible) {
          for (let i = 0; i < AIR; i++) {
            const seed = airSeed[i];
            const z = -110 + ((seed.z0 + chase.air * seed.rate) % 125);
            const fadeAmt = airStrength * smooth(clamp01((z + 110) / 30)) * (1 - smooth(clamp01(z / 15)));
            const at = i * 6;
            airPositions[at] = airPositions[at + 3] = seed.x;
            airPositions[at + 1] = airPositions[at + 4] = seed.y;
            airPositions[at + 2] = z;
            airPositions[at + 5] = z - airLength;
            airColors[at] = airTint.r * fadeAmt; airColors[at + 1] = airTint.g * fadeAmt; airColors[at + 2] = airTint.b * fadeAmt;
            airColors[at + 3] = airColors[at + 4] = airColors[at + 5] = 0;
          }
          airGeometry.attributes.position.needsUpdate = true;
          airGeometry.attributes.color.needsUpdate = true;
        }
        if (ready) renderer.render(scene, camera);
      }
      if (!report) return;
      // Diagnostics only, at most four times per second.
      mount.dataset.jetLength = plumeLength.toFixed(4);
      mount.dataset.jetWidth = exhaust.width.toFixed(4);
      mount.dataset.jetPower = power.toFixed(4);
      mount.dataset.jetBase = (plumeMesh.position.z - NOZZLE_Z).toFixed(4);
      mount.dataset.throttle = engine.toFixed(3);
      mount.dataset.afterburner = burner.toFixed(3);
      mount.dataset.bank = state.bank.toFixed(2);
      mount.dataset.pitch = state.pitch.toFixed(2);
      mount.dataset.yaw = (-yaw).toFixed(2);
      mount.dataset.offsetX = chase.swayX.value.toFixed(3);
      mount.dataset.offsetY = chase.swayY.value.toFixed(3);
      mount.dataset.cameraBlend = blend.toFixed(3);
      mount.dataset.cameraRoll = (roll / DEG).toFixed(2);
      mount.dataset.turbulence = turbulence.toFixed(3);
      for (const key of Object.keys(chase.surfaces) as (keyof typeof chase.surfaces)[]) {
        mount.dataset[key] = chase.surfaces[key].toFixed(2);
      }
    };

    const disposeObject = (root: THREE.Object3D) => {
      root.traverse((object) => {
        if (object instanceof THREE.Sprite) object.material.dispose();
        if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) {
            for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
            material.dispose();
          }
        }
      });
    };
    // Load lazily once the stage is (nearly) on screen. Parsing is light
    // (quantized buffers are used as-is) and the shaders compile through
    // compileAsync, so the model never blocks a frame.
    const load = async () => {
      try {
        const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
        const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
        if (disposed) { disposeObject(gltf.scene); return; }
        gltf.scene.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return;
          const material = object.material as THREE.MeshStandardMaterial;
          if (material.name === "formation") formation = material;
          if (material.name === "ifa-mark") {
            material.polygonOffset = true;
            material.polygonOffsetFactor = -2;
            material.polygonOffsetUnits = -2;
            material.depthWrite = false;
            object.renderOrder = 1;
          }
        });
        const articulated = bindFlightAirframe(gltf.scene, panelAngles, rudderAngle);
        mount.dataset.airframeMeshes = String(articulated);
        gltf.scene.traverse((object) => { object.matrixAutoUpdate = false; });
        model = gltf.scene;
        // Let the browser present a frame before PMREM baking and shader compilation
        // so the cockpit loading animation never stutters.
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        if (disposed) { disposeObject(gltf.scene); return; }
        applyAtmosphere();
        bake();
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        if (disposed) { disposeObject(gltf.scene); return; }
        // Nothing has been drawn yet: compile every program of the scene (model,
        // plume, sprites, lines) off the main thread before the first frame.
        plane.add(gltf.scene);
        await renderer.compileAsync(scene, camera);
        if (disposed) return;
        ready = true;
        mount.dataset.model = "ready";
        onReadyRef.current?.();
        clock.invalidate();
      } catch {
        ready = false;
        if (!disposed) {
          mount.dataset.model = "error";
          onReadyRef.current?.();
        }
      }
    };
    const visibility = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      visibility.disconnect();
      void load();
    }, { rootMargin: "200px" });
    visibility.observe(mount);

    let lost = false;
    const render = (frame: FrameInfo) => {
      if (lost) fade(cameraRef.current.blend);
      else draw(frame);
    };
    const resize = () => {
      const r = mount.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      const width = Math.max(1, r.width), height = Math.max(1, r.height);
      renderer.setSize(width, height);
      anchor.aspect = width / height;
      if (b.height > 0) {
        anchor.x = (b.left - r.left + b.width / 2) / width;
        anchor.y = (b.top - r.top + b.height / 2) / height;
        anchor.height = b.height / height;
      }
      anchor.vanish = parseFloat(getComputedStyle(mount).getPropertyValue("--flight-vanish-x")) || 0.68;
      clock.invalidate();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    resize();
    const removeTier = clock.onTier(tier => { renderer.setPixelRatio(tierPixelRatio(tier)); resize(); });
    const removeStage = clock.add(FLIGHT_STAGE.jet, render);
    const onLost = (event: Event) => {
      event.preventDefault();
      mount.dataset.fallback = "true";
      lost = true;
    };
    // three.js re-creates its GL state and re-uploads buffers and textures on
    // next use; the PMREM environment (a render target) must be re-baked.
    const onRestored = () => {
      lost = false;
      baked = -1; // draw() re-bakes the environment
      lit = -1;
      if (!disposed && mount.dataset.model !== "error") mount.dataset.fallback = "false";
      clock.invalidate();
    };
    renderer.domElement.addEventListener("webglcontextlost", onLost);
    renderer.domElement.addEventListener("webglcontextrestored", onRestored);
    return () => {
      disposed = true;
      removeStage();
      removeTier();
      observer.disconnect();
      visibility.disconnect();
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onRestored);
      scene.environment = null;
      disposeObject(scene);
      disposeObject(envScene);
      environment?.dispose();
      pmrem?.dispose();
      // Give the context back now rather than at GC (Chrome caps live contexts).
      renderer.forceContextLoss();
      renderer.dispose();
      emissionTexture.dispose();
      glowTexture.dispose();
      renderer.domElement.remove();
      mount.style.opacity = "";
    };
  }, [flightRef, cameraRef, clock, atmosphere]);
  return (
    <div
      ref={mountRef}
      className={styles.chaseAircraft}
      data-ownship="F-35 Lightning II"
      aria-hidden="true"
    >
      <div ref={boxRef} className={styles.chaseFallback} />
    </div>
  );
}
