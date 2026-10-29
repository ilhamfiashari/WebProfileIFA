"use client";

import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import type { WeatherScene } from "@/lib/local-weather";
import { FLIGHT_VIEW_HORIZON, type CockpitPhase, type PilotState } from "./cockpit-flight";
import styles from "./AboutCockpit.module.css";
import { canalWaterShader, createCanalShips } from "./canal-ships";

type Props = {
  running: boolean;
  phase: CockpitPhase;
  scene: WeatherScene;
  camera: "fps" | "tps";
  flightRef: RefObject<PilotState>;
};

// One repeatable district. Geometry wraps behind the viewer and emerges through
// distance fog; neither the camera nor the shared flight clock resets on a wrap.
const BLOCKS = 22;
const BLOCK_DEPTH = 760;
const DISTRICT = BLOCKS * BLOCK_DEPTH;
const mod = (n: number, size: number) => ((n % size) + size) % size;
function random(seed: number) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function facadeTexture(style: number, emission: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = emission ? "#000000" : ["#273942", "#34434a", "#2b3540"][style];
  ctx.fillRect(0, 0, 256, 1024);
  for (let y = 0; y < 1024; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      const value = random(x * 7 + y * 3 + style * 918);
      // Offices light up in clusters rather than a uniformly sparkling grid.
      const occupied = value > 0.62 && random(Math.floor(x / 48) * 39 + Math.floor(y / 80) * 71 + style) > 0.28;
      ctx.fillStyle = emission
        ? occupied ? ["#638b9a", "#bca07b", "#537b89"][Math.floor(value * 23) % 3] : "#000000"
        : occupied ? "#3f5964" : "#14272f";
      ctx.globalAlpha = emission ? 0.25 + value * 0.75 : 0.55 + value * 0.45;
      ctx.fillRect(x + 3, y + 3, style === 1 ? 10 : 8, 8);
      if (!emission) {
        ctx.globalAlpha = 0.32;
        ctx.fillStyle = "#0a141b";
        ctx.fillRect(x, y + 14, 16, 2);
        ctx.fillRect(x + 14, y, 2, 16);
      }
    }
  }
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Live city geometry, perspective, reflected canal and animated aerial traffic. */
export default function CyberpunkCity(props: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const settings = useRef(props);
  const refresh = useRef<(() => void) | null>(null);
  useEffect(() => {
    settings.current = props;
    refresh.current?.();
  }, [props]);

  const { flightRef } = props;
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
    } catch {
      mount.dataset.renderer = "fallback";
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    // Keep the city smooth: one sun shadow and instanced architecture give more
    // useful detail than rendering the whole city twice for every shadow.
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);
    mount.dataset.renderer = "webgl";

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x162f43, 0.00016);
    scene.fog = fog;
    const camera = new THREE.PerspectiveCamera(48, 1, 3, 45000);
    const hemi = new THREE.HemisphereLight(0x95cadc, 0x111721, 1.8);
    const sun = new THREE.DirectionalLight(0xffd6a6, 2.6);
    sun.position.set(-4000, 6500, -6000);
    sun.target.position.set(0, 0, -1800);
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -4000, right: 4000, top: 4000, bottom: -4000, near: 100, far: 18000 });
    sun.shadow.normalBias = 2;
    const rim = new THREE.DirectionalLight(0x21d9ef, 0.65);
    rim.position.set(3000, 500, 1200);
    scene.add(hemi, sun, sun.target, rim);

    const skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { time: { value: 0 }, night: { value: 1 }, warm: { value: 0 },
        wet: { value: 0 }, density: { value: 0.85 } },
      vertexShader: `varying vec3 direction;
        void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `precision highp float; varying vec3 direction;
        uniform float time,night,warm,wet,density;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
        void main(){vec3 d=normalize(direction);float h=max(0.,d.y);
          vec3 horizon=mix(vec3(.53,.71,.77),vec3(.055,.115,.17),night);
          vec3 zenith=mix(vec3(.12,.36,.57),vec3(.008,.017,.045),night);
          horizon=mix(horizon,vec3(.68,.31,.21),warm*.7);
          vec3 color=mix(horizon,zenith,pow(h,.45));
          vec2 p=d.xz/max(.09,d.y)*1.7+vec2(time*.003,0.);
          float cloud=noise(p)*.56+noise(p*2.1)*.28+noise(p*4.3)*.16;
          cloud=smoothstep(.72-density*.28,.88-density*.25,cloud)*smoothstep(0.,.13,h)*density;
          vec3 lit=mix(vec3(.76,.82,.84),vec3(.07,.105,.15),night);
          color=mix(color,lit,cloud*(.5+wet*.4));color*=1.-wet*.32;
          gl_FragColor=vec4(color,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(28000, 24, 14), skyMaterial);
    scene.add(sky);
    // Reflected sky gives metal/glazing something to reflect even on shaded faces.
    skyMaterial.uniforms.night.value = 0;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = pmrem.fromScene(scene, 0.06, 3, 45000);
    scene.environment = environment.texture;
    pmrem.dispose();

    const box = new THREE.BoxGeometry(1, 1, 1);
    const textures: THREE.Texture[] = [];
    const roof = new THREE.MeshStandardMaterial({ color: 0x263640, roughness: 0.8, metalness: 0.35 });
    const facade = [0, 1, 2].map(style => {
      const map = facadeTexture(style, false), emissiveMap = facadeTexture(style, true);
      textures.push(map, emissiveMap);
      return new THREE.MeshStandardMaterial({ color: 0xc0d2d8, map, emissiveMap,
        emissive: 0xb0e7ed, emissiveIntensity: 0.7, roughness: 0.34, metalness: 0.5 });
    });
    const neon = [0x30dce9, 0xf6558f, 0xffb971].map(color =>
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.4, roughness: 0.3 }));
    const concrete = new THREE.MeshStandardMaterial({ color: 0x34444a, roughness: 0.92 });
    const streets = new THREE.MeshStandardMaterial({ color: 0x17252d, metalness: 0.35, roughness: 0.5 });
    const materials: THREE.Material[] = [roof, ...facade, ...neon, concrete, streets, skyMaterial];
    const blocks: THREE.Group[] = [];
    const matrix = new THREE.Object3D();

    // Per-block instancing keeps hundreds of facade/roof/trim details inexpensive.
    const batch = (parent: THREE.Group, transforms: number[][], material: THREE.Material | THREE.Material[]) => {
      const mesh = new THREE.InstancedMesh(box, material, transforms.length);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      transforms.forEach(([x, y, z, w, h, d], i) => {
        matrix.position.set(x, y, z); matrix.scale.set(w, h, d); matrix.updateMatrix();
        mesh.setMatrixAt(i, matrix.matrix);
      });
      mesh.computeBoundingSphere();
      parent.add(mesh);
    };
    const signs: THREE.MeshBasicMaterial[] = [];
    for (let row = 0; row < BLOCKS; row++) {
      const block = new THREE.Group();
      const buildings: number[][][] = [[], [], []], details: number[][] = [], trim: number[][][] = [[], [], []];
      for (const side of [-1, 1]) {
        // Towers flank a clear flight corridor, with denser districts behind.
        // Continue the district well beyond the camera's side edges, including
        // the wider view exposed when the aircraft banks at high speed.
        for (let lane = 0; lane < 12; lane++) {
          for (let lot = 0; lot < 2; lot++) {
            const seed = row * 157 + lane * 19 + lot * 31 + (side + 1) * 997;
            const r = random(seed);
            const x = side * (490 + lane * 375 + random(seed + 4) * 125);
            const z = lot * -350 - random(seed + 9) * 130;
            const w = 100 + r * 130, d = 115 + random(seed + 5) * 120;
            const h = 95 + Math.pow(random(seed + 2), 1.6) * 590;
            const style = (row + lane + lot) % 3;
            if (r > 0.65) {
              buildings[style].push([x, h * 0.36 + 12, z, w, h * 0.72, d]);
              buildings[style].push([x, h * 0.86 + 12, z, w * 0.7, h * 0.28, d * 0.7]);
            } else buildings[style].push([x, h / 2 + 12, z, w, h, d]);
            details.push([x, 12, z, w + 38, 24, d + 38]);
            // Stepped crowns and roof machinery give the skyline varied silhouettes.
            const crown = 14 + r * 38;
            details.push([x, h + 12 + crown / 2, z, w * 0.63, crown, d * 0.65]);
            details.push([x + w * 0.18, h + crown + 30, z, 6, 38, 6]);
            details.push([x - w * 0.2, h + 17, z + d * 0.15, w * 0.22, 10, d * 0.2]);
            // Structural fins, recessed podiums and mechanical floors give the
            // facade depth beyond the illuminated window texture.
            for (const offset of [-0.48, 0, 0.48]) {
              details.push([x + w * offset, h * 0.36 + 12, z + d * 0.505, 2.5, h * 0.72, 3]);
            }
            details.push([x, h * 0.38, z, w + 3, 7, d + 3]);
            if (r > 0.45) {
              trim[style].push([x, h + 12, z, w + 2, 2.1, d + 2]);
              trim[style].push([x - w * 0.49, h * 0.52, z + d * 0.51, 2.6, h * 0.88, 2]);
            }
            if (lane === 0 && row % 3 === 1 && lot === 0) {
              const billboard = document.createElement("canvas");
              billboard.width = 256; billboard.height = 512;
              const ctx = billboard.getContext("2d")!;
              ctx.fillStyle = "#06202c"; ctx.fillRect(0, 0, 256, 512);
              ctx.fillStyle = style === 1 ? "#fa6b9e" : "#58eff1";
              ctx.fillRect(14, 16, 6, 480);
              ctx.font = "bold 78px sans-serif"; ctx.textAlign = "center";
              ["I", "F", "A"].forEach((letter, i) => ctx.fillText(letter, 140, 137 + i * 116));
              ctx.font = "18px sans-serif"; ctx.fillText("JAKARTA", 140, 474);
              const texture = new THREE.CanvasTexture(billboard);
              texture.colorSpace = THREE.SRGBColorSpace; textures.push(texture);
              const material = new THREE.MeshBasicMaterial({ map: texture, color: 0xffffff });
              signs.push(material); materials.push(material);
              const sign = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.55, h * 0.65), material);
              sign.position.set(x, h * 0.53, z + d * 0.5 + 2);
              block.add(sign);
            }
          }
        }
        // Canal promenades and raised transit decks catch the low sunlight.
        details.push([side * 310, 9, -350, 100, 18, BLOCK_DEPTH]);
        trim[0].push([side * 263, 19, -350, 2.4, 2.4, BLOCK_DEPTH]);
        if (row % 4 === 2) {
          details.push([side * 780, 125, -300, 850, 9, 36]);
          trim[1].push([side * 780, 130, -280, 850, 2, 2]);
        }
      }
      if (row % 7 === 3) {
        // A tapered observation tower punctuates the stepped office skyline.
        const side = row % 2 ? 1 : -1;
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(37, 85, 740, 8), facade[0]);
        tower.castShadow = true; tower.receiveShadow = true;
        tower.position.set(side * 840, 382, -240); block.add(tower);
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(68, 48, 26, 12), roof);
        crown.position.set(side * 840, 733, -240); block.add(crown);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(65, 1.8, 5, 32), neon[0]);
        ring.rotation.x = Math.PI / 2; ring.position.set(side * 840, 743, -240); block.add(ring);
        details.push([side * 840, 814, -240, 4, 140, 4]);
        trim[0].push([side * 840 + 38, 460, -201, 2, 520, 2]);
      }
      buildings.forEach((transforms, i) => batch(block, transforms,
        [facade[i], facade[i], roof, roof, facade[i], facade[i]]));
      batch(block, details, concrete);
      trim.forEach((transforms, i) => batch(block, transforms, neon[i]));
      blocks.push(block); scene.add(block);
    }

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(30000, 40000), streets);
    ground.receiveShadow = true;
    ground.rotation.x = -Math.PI / 2; ground.position.set(0, -4, -14000); scene.add(ground);
    // Canal traffic: ten vessels whose wakes are drawn by the water shader below.
    const canal = createCanalShips();
    scene.add(canal.group);
    materials.push(...canal.materials);
    textures.push(...canal.textures);
    // Planar reflection actually renders this district, rather than a second skyline image.
    const waterGeometry = new THREE.PlaneGeometry(510, 36000);
    const water = new Reflector(waterGeometry, { textureWidth: 1024, textureHeight: 1024,
      color: 0x526d7b, multisample: 0, clipBias: 0.003,
      shader: canalWaterShader(canal.shipUniform, canal.hullUniform) });
    water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -14000);
    const waterMaterial = water.material as THREE.ShaderMaterial;
    // The material deep-clones uniform arrays; rebind the live ones the fleet updates.
    waterMaterial.uniforms.ships.value = canal.shipUniform;
    waterMaterial.uniforms.hulls.value = canal.hullUniform;
    scene.add(water);

    const vehicles = new THREE.Group();
    scene.add(vehicles);
    const hull = new THREE.MeshStandardMaterial({ color: 0x4b6573, metalness: 0.65, roughness: 0.3 });
    materials.push(hull);
    const traffic = Array.from({ length: 22 }, (_, i) => {
      const vehicle = new THREE.Group();
      const body = new THREE.Mesh(box, hull); body.scale.set(9, 3, 23); vehicle.add(body);
      const light = new THREE.Mesh(box, neon[i % 3]);
      light.position.set(0, 0, 12); light.scale.set(7, 1.3, 1); vehicle.add(light);
      vehicles.add(vehicle);
      return vehicle;
    });

    // Elevated maglev line: rails stay fixed to the district, trains overtake
    // the aircraft at their own pace so the scene has layered city movement.
    const rail = new THREE.Group();
    scene.add(rail);
    const railMaterial = new THREE.MeshStandardMaterial({ color: 0x263e47, metalness: 0.78, roughness: 0.26 });
    const railLight = new THREE.MeshStandardMaterial({ color: 0x38dce7, emissive: 0x38dce7, emissiveIntensity: 1.8 });
    const trainBody = new THREE.MeshStandardMaterial({ color: 0x4a6872, metalness: 0.7, roughness: 0.24 });
    const trainGlass = new THREE.MeshStandardMaterial({ color: 0x082937, emissive: 0x144b5b, emissiveIntensity: 0.8, metalness: 0.85, roughness: 0.12 });
    materials.push(railMaterial, railLight, trainBody, trainGlass);
    const railZ = -DISTRICT / 2;
    for (const side of [-1, 1]) {
      const x = side * 530;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(70, 8, DISTRICT + 800), railMaterial);
      deck.position.set(x, 108, railZ); rail.add(deck);
      for (const offset of [-23, 23]) {
        const guide = new THREE.Mesh(new THREE.BoxGeometry(3, 3, DISTRICT + 800), railLight);
        guide.position.set(x + offset, 115, railZ); rail.add(guide);
      }
      for (let support = 0; support < BLOCKS; support++) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(22, 108, 22), concrete);
        pier.position.set(x, 52, -support * BLOCK_DEPTH - 340); rail.add(pier);
      }
    }
    const trains = Array.from({ length: 7 }, () => {
      const train = new THREE.Group();
      for (let car = 0; car < 4; car++) {
        const body = new THREE.Mesh(new THREE.BoxGeometry(48, 15, 112), trainBody);
        body.position.z = car * 118; train.add(body);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(44, 7, 82), trainGlass);
        glass.position.set(0, 4, car * 118); train.add(glass);
        const cabinLight = new THREE.Mesh(new THREE.BoxGeometry(38, 1.8, 98), railLight);
        cabinLight.position.set(0, -6, car * 118); train.add(cabinLight);
      }
      rail.add(train);
      return train;
    });

    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    const bloom = new UnrealBloomPass(new THREE.Vector2(512, 256), 0.35, 0.5, 1.05);
    const output = new OutputPass();
    composer.addPass(renderPass); composer.addPass(bloom); composer.addPass(output);
    let frame = 0, previous = -1000, disposed = false, lost = false;
    let width = 1, height = 1, vanish = 0.68;
    const color = new THREE.Color();
    const draw = () => {
      if (disposed || lost) return;
      const config = settings.current, pilot = flightRef.current;
      const night = config.phase === "night";
      const warm = config.phase === "dusk" || config.phase === "dawn";
      const wet = ["drizzle", "rain", "storm", "overcast", "fog"].includes(config.scene);
      const storm = config.scene === "storm";
      // Optics respond faster than geographic position: the city clearly moves
      // when the throttle changes, while true distance remains in the HUD.
      const travel = pilot.distance + pilot.opticalDistance * 1.75;
      const speedRatio = Math.max(0, Math.min(1, (pilot.speed - 180) / (1043 - 180)));
      camera.position.set(Math.sin(pilot.elapsed * 0.07) * 8, pilot.altitude * 0.3048, 0);
      // The parent world applies pilot bank/pitch. Keep a level forward camera here.
      camera.rotation.set(0, 0, 0);
      camera.fov = 47 + speedRatio * 5;
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8] = 1 - vanish * 2;
      camera.projectionMatrix.elements[9] = FLIGHT_VIEW_HORIZON[config.camera] * 2 - 1;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      sky.position.copy(camera.position);
      blocks.forEach((block, i) => {
        block.position.z = -mod(i * BLOCK_DEPTH - travel + BLOCK_DEPTH * 2, DISTRICT) + BLOCK_DEPTH * 2;
      });
      traffic.forEach((vehicle, i) => {
        const opposing = i % 2 === 0;
        vehicle.position.set((opposing ? -1 : 1) * (110 + random(i + 8) * 180),
          90 + random(i + 40) * 160 + Math.sin(pilot.elapsed * 0.5 + i) * 3,
          -mod(i * 823 - travel + pilot.elapsed * (opposing ? 130 : -65), DISTRICT));
        vehicle.rotation.y = opposing ? 0 : Math.PI;
      });
      trains.forEach((train, i) => {
        const side = i % 2 ? 1 : -1;
        const railSpeed = 180 + (i % 3) * 48;
        train.position.set(side * 530, 126, -mod(i * 2190 - travel + pilot.elapsed * railSpeed, DISTRICT));
        train.rotation.y = side < 0 ? Math.PI : 0;
      });
      fog.color.set(night ? 0x112734 : warm ? 0x827077 : 0x7699a9);
      fog.density = storm ? 0.00039 : config.scene === "fog" ? 0.00065 : wet ? 0.00027 : 0.00022;
      renderer.toneMappingExposure = night ? 0.92 : 1.16;
      hemi.intensity = night ? 0.65 : wet ? 1.4 : 2.2;
      sun.intensity = night ? 0.22 : storm ? 0.65 : wet ? 1.4 : 3.2;
      sun.castShadow = !night && !storm;
      scene.environmentIntensity = night ? 0.12 : wet ? 0.5 : 0.85;
      sun.color.set(warm ? 0xffb17c : night ? 0x83bbdc : 0xffe9cf);
      rim.intensity = night ? 1.1 : 0.4;
      facade.forEach(material => { material.emissiveIntensity = night ? 0.65 : warm ? 0.35 : 0.08; });
      neon.forEach(material => { material.emissiveIntensity = night ? 2.2 : 1.1; });
      signs.forEach(material => { material.color.copy(color.setScalar(night ? 2.3 : 1)); });
      bloom.strength = night ? 0.28 : 0.12;
      streets.roughness = wet ? 0.22 : 0.68;
      skyMaterial.uniforms.time.value = pilot.elapsed;
      skyMaterial.uniforms.night.value = night ? 1 : 0;
      skyMaterial.uniforms.warm.value = warm ? 1 : 0;
      skyMaterial.uniforms.wet.value = wet ? 1 : 0;
      // Cyberpunk owns its weather through rain, fog and neon reflections;
      // it deliberately has no visible cloud layer or cloud-density control.
      skyMaterial.uniforms.density.value = 0;
      waterMaterial.uniforms.time.value = pilot.elapsed;
      waterMaterial.uniforms.waterTravel.value = travel;
      waterMaterial.uniforms.fogDensity.value = fog.density;
      (waterMaterial.uniforms.skyColor.value as THREE.Color).setRGB(
        ...(night ? [0.08, 0.14, 0.2] : warm ? [0.52, 0.34, 0.27] : [0.32, 0.48, 0.58]) as [number, number, number]);
      (waterMaterial.uniforms.foamColor.value as THREE.Color).setRGB(
        ...(night ? [0.16, 0.23, 0.27] : warm ? [0.78, 0.68, 0.64] : wet ? [0.6, 0.66, 0.7] : [0.86, 0.9, 0.92]) as [number, number, number]);
      canal.update(pilot.elapsed, travel, night);
      // A distant flash lights the whole district as well as the rain overlay.
      if (storm && mod(pilot.elapsed, 11) > 5.05 && mod(pilot.elapsed, 11) < 5.2) sun.intensity = 7;
      composer.render();
      mount.dataset.cityTime = pilot.elapsed.toFixed(2);
      mount.dataset.cityTravel = travel.toFixed(2);
      mount.dataset.citySpeed = pilot.speed.toFixed(1);
      mount.dataset.citySpeedRatio = speedRatio.toFixed(3);
      mount.dataset.phase = config.phase;
      mount.dataset.weather = config.scene;
    };
    const tick = (now: number) => {
      frame = 0;
      if (disposed || lost || !settings.current.running) return;
      if (now - previous >= 1000 / 60) { draw(); previous = now; }
      frame = requestAnimationFrame(tick);
    };
    const update = () => {
      draw();
      if (settings.current.running && !frame && !lost) frame = requestAnimationFrame(tick);
      if (!settings.current.running) { cancelAnimationFrame(frame); frame = 0; }
    };
    refresh.current = update;
    const resize = () => {
      width = Math.max(1, mount.clientWidth); height = Math.max(1, mount.clientHeight);
      renderer.setSize(width, height);
      composer.setSize(width, height);
      camera.aspect = width / height;
      vanish = parseFloat(getComputedStyle(mount).getPropertyValue("--flight-vanish-x")) || 0.68;
      update();
    };
    const onLost = (event: Event) => {
      event.preventDefault(); lost = true; cancelAnimationFrame(frame); frame = 0;
      mount.dataset.renderer = "fallback";
    };
    const onRestored = () => { lost = false; mount.dataset.renderer = "webgl"; resize(); };
    renderer.domElement.addEventListener("webglcontextlost", onLost);
    renderer.domElement.addEventListener("webglcontextrestored", onRestored);
    const observer = new ResizeObserver(resize); observer.observe(mount); resize();
    return () => {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect(); refresh.current = null;
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onRestored);
      const geometries = new Set<THREE.BufferGeometry>();
      scene.traverse(node => {
        if (node instanceof THREE.Mesh) geometries.add(node.geometry);
        if (node instanceof THREE.InstancedMesh) node.dispose();
      });
      geometries.forEach(geometry => geometry.dispose());
      textures.forEach(texture => texture.dispose()); materials.forEach(material => material.dispose());
      environment.dispose(); sun.shadow.dispose();
      water.dispose(); bloom.dispose(); output.dispose(); renderPass.dispose(); composer.dispose();
      renderer.dispose(); renderer.domElement.remove();
    };
  }, [flightRef]);

  return <div ref={mountRef} className={styles.cyberCity} aria-hidden="true" data-moving-city>
    <svg className={styles.cityFallback} viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice">
      <path fill="#142a3b" d="M0 600V250h70V160h60v240h45V210h80V80h45v300h60V170h100v270h70V270h85v150h80V190h70v230h50V110h85v250h70V220h85v190h50V180h90v420Z" />
      <path stroke="#48b9c9" strokeWidth="3" fill="none" d="M70 350V160h60M255 330V80h45M815 320V110h85M1035 390V180h90" />
    </svg>
  </div>;
}
