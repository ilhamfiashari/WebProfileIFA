"use client";

import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { dampFlight, flightControlSurfaces, flightExhaust, FLIGHT_DEFAULTS, type CockpitPhase, type PilotState } from "./cockpit-flight";
import styles from "./AboutCockpit.module.css";

/** Local procedural F-35-inspired mesh: no remote model/CDN, no tracking data. */
export default function F35ChaseView({
  running,
  phase,
  flightRef,
}: { running: boolean; phase: CockpitPhase; flightRef: RefObject<PilotState> }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const chaseRef = useRef({ heading: FLIGHT_DEFAULTS.heading as number, x: 0, y: 0, time: 0,
    surfaces: flightControlSurfaces(0, 0) });
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
    } catch {
      mount.dataset.fallback = "true";
      return;
    }
    mount.dataset.fallback = "false";
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = phase === "night" ? 0.65 : 1.15;
    mount.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0.15, 4.1, 13.8);
    camera.lookAt(0, 0, -0.4);
    const night = phase === "night";
    scene.add(new THREE.HemisphereLight(night ? 0x779ace : 0xcbdff9, 0x29313b, night ? 1.5 : 3));
    const sun = new THREE.DirectionalLight(
      phase === "dawn" || phase === "dusk" ? 0xffc78e : 0xffffff,
      night ? 0.8 : 3.5,
    );
    sun.position.set(-4, 6, -3);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x9fcfff, 2);
    rim.position.set(3, 2, 8);
    scene.add(rim);
    const plane = new THREE.Group();
    plane.rotation.order = "YXZ";
    scene.add(plane);
    const surface = document.createElement("canvas");
    surface.width = surface.height = 512;
    const paint = surface.getContext("2d")!;
    paint.fillStyle = "#78838d";
    paint.fillRect(0, 0, 512, 512);
    // Restrained RAM-panel seams and material variation, not toy-flat plastic.
    for (let i = 0; i < 1100; i++) {
      const x = (i * 137) % 512,
        y = (i * 239) % 512;
      paint.fillStyle = i % 2 ? "#6e7a8522" : "#a0aab222";
      paint.fillRect(x, y, 3, 2);
    }
    paint.strokeStyle = "#38475388";
    paint.lineWidth = 1.1;
    for (let row = 0; row < 5; row++) {
      const y = 65 + row * 86;
      paint.beginPath();
      paint.moveTo(0, y);
      for (let x = 0; x <= 512; x += 32) paint.lineTo(x, y + (x % 64 ? 7 : 0));
      paint.stroke();
    }
    for (let i = 0; i < 6; i++) {
      paint.strokeRect(28 + i * 79, 100 + (i % 3) * 80, 53, 127);
    }
    const skinTexture = new THREE.CanvasTexture(surface);
    skinTexture.colorSpace = THREE.SRGBColorSpace;
    skinTexture.anisotropy = 4;
    const metal = new THREE.MeshStandardMaterial({
      color: 0xc2cbd2,
      map: skinTexture,
      metalness: 0.32,
      roughness: 0.64,
    });
    const dark = new THREE.MeshStandardMaterial({
      color: 0x202832,
      metalness: 0.7,
      roughness: 0.38,
    });
    const edgeMaterial = new THREE.LineBasicMaterial({
      color: 0x9da7b3,
      transparent: true,
      opacity: 0.22,
    });
    const add = (
      geometry: THREE.BufferGeometry,
      material: THREE.Material = metal,
      edges = false,
    ) => {
      if (material === metal) {
        const positions = geometry.getAttribute("position"),
          uvs: number[] = [];
        for (let i = 0; i < positions.count; i++)
          uvs.push((positions.getX(i) + 4.5) / 9, (positions.getZ(i) + 5) / 10);
        geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      }
      const mesh = new THREE.Mesh(geometry, material);
      plane.add(mesh);
      if (edges)
        mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 24), edgeMaterial));
      return mesh;
    };
    // Eight-sided cross sections form a faceted, blended stealth fuselage.
    const rings = [
      [-5, 0.025, 0.025, 0],
      [-3.8, 0.3, 0.2, 0.05],
      [-2.7, 0.55, 0.38, 0.08],
      [-1.2, 1.0, 0.36, 0],
      [0.6, 1.13, 0.36, 0],
      [2.5, 0.85, 0.36, -0.04],
      [3.75, 0.48, 0.43, -0.02],
    ];
    const vertices: number[] = [],
      indices: number[] = [];
    for (const [z, w, h, cy] of rings)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        vertices.push(Math.cos(a) * w, Math.sin(a) * h + cy, z);
      }
    for (let j = 0; j < rings.length - 1; j++)
      for (let i = 0; i < 8; i++) {
        const a = j * 8 + i,
          b = j * 8 + ((i + 1) % 8),
          c = (j + 1) * 8 + i,
          d = (j + 1) * 8 + ((i + 1) % 8);
        indices.push(a, b, c, b, d, c);
      }
    const fuselage = new THREE.BufferGeometry();
    fuselage.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    fuselage.setIndex(indices);
    fuselage.computeVertexNormals();
    add(fuselage);
    const plate = (points: number[][], material = metal) => {
      const shape = new THREE.Shape();
      points.forEach(([x, z], i) => (i ? shape.lineTo(x, z) : shape.moveTo(x, z)));
      shape.closePath();
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.065,
        bevelEnabled: true,
        bevelSegments: 1,
        steps: 1,
        bevelSize: 0.035,
        bevelThickness: 0.035,
      });
      geometry.rotateX(Math.PI / 2);
      return add(geometry, material, true);
    };
    const hinges: { pivot: THREE.Group; key: keyof ReturnType<typeof flightControlSurfaces>; axis: THREE.Vector3 }[] = [];
    const hinge = (mesh: THREE.Mesh, point: THREE.Vector3, key: typeof hinges[number]["key"], axis = new THREE.Vector3(1, 0, 0)) => {
      const pivot = new THREE.Group();
      pivot.name = key;
      pivot.position.copy(point);
      mesh.position.sub(point);
      pivot.add(mesh);
      plane.add(pivot);
      hinges.push({ pivot, key, axis });
    };
    for (const side of [-1, 1]) {
      // Fixed wing ends at a real hinge; the trailing flaperon is a separate mesh.
      plate([
        [side * 0.65, -1.65],
        [side * 4.05, 1.65],
        [side * 3.95, 2.04],
        [side * 0.65, 1.95],
      ]);
      plate([[side * 0.65, 1.95], [side * 1.4, 1.97], [side * 1.4, 2.43], [side * 0.65, 2.4]]);
      const flaperon = plate([
        [side * 1.4, 1.99],
        [side * 3.95, 2.06],
        [side * 3.8, 2.55],
        [side * 1.4, 2.43],
      ]);
      hinge(flaperon, new THREE.Vector3(side * 2.65, 0, 2.025), side < 0 ? "leftFlaperon" : "rightFlaperon");
      const stabilator = plate([
        [side * 0.55, 2.15],
        [side * 2.25, 3.35],
        [side * 2.05, 4.1],
        [side * 0.45, 3.6],
      ]);
      hinge(stabilator, new THREE.Vector3(side * 1.15, 0, 3.08), side < 0 ? "leftStabilator" : "rightStabilator");
      // Twin canted vertical stabilizers, each with thickness and panel edges.
      const fin = new THREE.BufferGeometry();
      const p = [
        [side * 0.6, 0.25, 1.55],
        [side * 1.25, 1.85, 2.7],
        [side * 1.3, 1.8, 3.6],
        [side * 0.72, 0.2, 3.45],
      ];
      const frontBottom = new THREE.Vector3(...p[0] as [number, number, number]);
      const frontTop = new THREE.Vector3(...p[1] as [number, number, number]);
      const rearTop = new THREE.Vector3(...p[2] as [number, number, number]);
      const rearBottom = new THREE.Vector3(...p[3] as [number, number, number]);
      const hingeBottom = frontBottom.clone().lerp(rearBottom, 0.62);
      const hingeTop = frontTop.clone().lerp(rearTop, 0.62);
      fin.setAttribute("position", new THREE.Float32BufferAttribute(
        [frontBottom, frontTop, hingeTop, hingeBottom].flatMap(v => v.toArray()), 3));
      fin.setIndex([0, 1, 2, 0, 2, 3]);
      fin.computeVertexNormals();
      const finMaterial = metal.clone();
      finMaterial.side = THREE.DoubleSide;
      add(fin, finMaterial, true);
      const rudderGeometry = new THREE.BufferGeometry();
      rudderGeometry.setAttribute("position", new THREE.Float32BufferAttribute(
        [hingeBottom, hingeTop, rearTop, rearBottom].flatMap(v => v.toArray()), 3));
      rudderGeometry.setIndex([0, 1, 2, 0, 2, 3]);
      rudderGeometry.computeVertexNormals();
      const rudder = add(rudderGeometry, finMaterial, true);
      hinge(rudder, hingeBottom, "rudder", hingeTop.clone().sub(hingeBottom).normalize());
      const intake = add(new THREE.BoxGeometry(0.48, 0.42, 1.3), dark);
      intake.position.set(side * 0.67, -0.17, -1.7);
      intake.rotation.y = side * 0.12;
      const nav = add(
        new THREE.SphereGeometry(0.035, 8, 6),
        new THREE.MeshBasicMaterial({ color: side < 0 ? 0xff4d3d : 0x76ffb3 }),
      );
      nav.position.set(side * 3.9, 0.03, 1.9);
    }
    const canopy = add(
      new THREE.SphereGeometry(1, 32, 20),
      new THREE.MeshPhysicalMaterial({
        color: 0x403b28,
        metalness: 0.55,
        roughness: 0.16,
        transparent: true,
        opacity: 0.88,
        clearcoat: 1,
      }),
    );
    canopy.position.set(0, 0.42, -2.1);
    canopy.scale.set(0.42, 0.43, 1.1);
    // Blinking exterior lights: wingtip nav (red left, green right) with a white
    // double-flash strobe on each tip, and one red beacon on top of the canopy.
    // They glow at full strength only at night; in daylight they are subdued.
    const lightLevel = phase === "night" ? 1 : phase === "dawn" || phase === "dusk" ? 0.55 : 0.22;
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
    const smooth = (x: number) => x * x * (3 - 2 * x);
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
      const tipX = side * 3.9;
      light(side < 0 ? 0xff2a1f : 0x35ff8c, tipX, 0.03, 1.9, 0.75, blink(1.2, side < 0 ? 0 : 0.6, 0.55));
      light(0xffffff, tipX, 0.03, 1.9, 1.05, strobe(side < 0 ? 0 : 0.35));
    }
    light(0xff2a1f, 0, 0.9, -2.05, 0.6, blink(1.1, 0.3, 0.3));
    const collar = add(new THREE.CylinderGeometry(0.47, 0.43, 0.56, 32, 1, true), dark);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -0.02, 3.85);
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
    const core = add(
      new THREE.CircleGeometry(0.41, 32),
      new THREE.MeshBasicMaterial({
        map: emissionTexture,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    core.position.set(0, -0.02, 4.15);
    for (let i = 0; i < 3; i++) {
      const ring = add(new THREE.TorusGeometry(0.44 - i * 0.02, 0.025, 6, 32), dark);
      ring.position.set(0, -0.02, 3.65 + i * 0.18);
    }
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const petal = add(new THREE.BoxGeometry(0.07, 0.13, 0.45), dark);
      petal.position.set(Math.cos(angle) * 0.435, -0.02 + Math.sin(angle) * 0.435, 3.89);
      petal.rotation.z = angle;
    }
    const plumeMaterial = new THREE.MeshBasicMaterial({
      color: 0x6b9cff,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const plume = add(new THREE.ConeGeometry(0.36, 1.7, 24, 1, true), plumeMaterial);
    plume.rotation.x = Math.PI / 2;
    plume.position.set(0, -0.02, 4.9);
    const innerMaterial = new THREE.MeshBasicMaterial({
      color: 0xffc277,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const inner = add(new THREE.ConeGeometry(0.26, 0.9, 24, 1, true), innerMaterial);
    inner.rotation.x = Math.PI / 2;
    inner.position.set(0, -0.02, 4.5);
    const glow = new THREE.PointLight(0xffa45c, 4, 5);
    glow.position.set(0, 0, 4.3);
    plane.add(glow);
    const vaporMaterial = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
    });
    const vaporLines = [-1, 1].map((side) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 3.9, 0.03, 1.9),
        new THREE.Vector3(side * 4, 0.01, 3),
        new THREE.Vector3(side * 4.1, -0.1, 5.2),
        new THREE.Vector3(side * 4.2, -0.3, 7.2),
      ]);
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(curve.getPoints(20)),
        vaporMaterial,
      );
      plane.add(line);
      return line;
    });
    // Airflow: short streaks that rush past the wings and fuselage from nose to
    // tail, longer and faster with airspeed. Positions are recomputed every frame.
    const STREAKS = 7;
    const streakSeed = Array.from({ length: STREAKS }, (_, i) => {
      const hash = (n: number) => {
        const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
        return x - Math.floor(x);
      };
      // Few and faint, hugging the wing/fuselage surface: air sliding over the skin.
      const wing = hash(1) < 0.75;
      return {
        x: wing ? (hash(2) * 2 - 1) * 3.4 : (hash(2) * 2 - 1) * 0.5,
        y: wing ? 0.12 + hash(3) * 0.14 : 0.45 + hash(3) * 0.2,
        z0: hash(4) * 8.5,
        rate: 0.75 + hash(5) * 0.6,
      };
    });
    const streakPositions = new Float32Array(STREAKS * 6);
    const streakGeometry = new THREE.BufferGeometry();
    streakGeometry.setAttribute("position", new THREE.BufferAttribute(streakPositions, 3));
    const streakMaterial = new THREE.LineBasicMaterial({
      color: night ? 0x9fc4ff : 0xffffff,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const streaks = new THREE.LineSegments(streakGeometry, streakMaterial);
    streaks.frustumCulled = false;
    plane.add(streaks);
    let frame = 0,
      previous = 0;
    const draw = () => {
      const state = flightRef.current;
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
      for (const { pivot, key, axis } of hinges) {
        pivot.quaternion.setFromAxisAngle(axis, THREE.MathUtils.degToRad(chase.surfaces[key]));
      }
      for (const { sprite, pattern } of lights) {
        sprite.material.opacity = pattern(state.elapsed) * lightLevel;
      }
      const deltaHeading = ((state.heading - chase.heading + 540) % 360) - 180;
      chase.heading = (chase.heading + deltaHeading * (1 - Math.exp(-dt * 1.4)) + 360) % 360;
      chase.x = dampFlight(chase.x, (state.bank / 28) * 0.55, dt * 0.5);
      chase.y = dampFlight(chase.y, (state.pitch / 11) * 0.6, dt * 0.5);
      plane.rotation.set(
        (state.pitch * Math.PI) / 180,
        (-deltaHeading * Math.PI) / 180,
        (-state.bank * Math.PI) / 180,
      );
      plane.position.set(chase.x, chase.y, 0);
      camera.lookAt(chase.x * 0.25, chase.y * 0.2, -0.4);
      const exhaust = flightExhaust(state.speed);
      const power = exhaust.power;
      const plumeLength = exhaust.length * (0.98 + Math.sin(state.elapsed * 4.2) * 0.02);
      const innerLength = plumeLength * 0.6;
      plume.scale.set(exhaust.width, plumeLength / 1.7, exhaust.width);
      inner.scale.set(exhaust.width, innerLength / 0.9, exhaust.width);
      // Cone bases stay attached to the nozzle as the jet length changes.
      plume.position.z = 4.08 + plumeLength / 2;
      inner.position.z = 4.08 + innerLength / 2;
      plumeMaterial.opacity = exhaust.opacity;
      innerMaterial.opacity = 0.2 + power * 0.4;
      glow.intensity = exhaust.glow;
      vaporMaterial.opacity =
        0.06 + (Math.abs(state.bank) / 28) * 0.28 + (Math.abs(state.pitch) / 11) * 0.22;
      vaporLines.forEach((line) => (line.scale.z = 0.75 + power * 0.25));
      const streakLength = 0.35 + power * 0.65;
      const streakSpeed = 3 + power * 5;
      for (let i = 0; i < STREAKS; i++) {
        const seed = streakSeed[i];
        const head = ((seed.z0 + state.elapsed * streakSpeed * seed.rate) % 8.5) - 3.5;
        streakPositions.set([seed.x, seed.y, head - streakLength, seed.x, seed.y, head], i * 6);
      }
      streakGeometry.attributes.position.needsUpdate = true;
      streakMaterial.opacity = 0.1 + power * 0.12;
      core.scale.setScalar(exhaust.coreScale * (0.98 + Math.sin(state.elapsed * 5.3) * 0.02));
      mount.dataset.jetLength = plumeLength.toFixed(4);
      mount.dataset.jetWidth = exhaust.width.toFixed(4);
      mount.dataset.jetPower = power.toFixed(4);
      mount.dataset.jetBase = (plume.position.z - 1.7 * plume.scale.y / 2).toFixed(4);
      mount.dataset.bank = state.bank.toFixed(2);
      mount.dataset.pitch = state.pitch.toFixed(2);
      mount.dataset.yaw = (-deltaHeading).toFixed(2);
      mount.dataset.offsetX = chase.x.toFixed(3);
      mount.dataset.offsetY = chase.y.toFixed(3);
      // Values come from the actual hinged group rotations used by this render.
      hinges.forEach(({ pivot, key, axis }) => {
        const signed = THREE.MathUtils.radToDeg(2 * Math.atan2(
          new THREE.Vector3(pivot.quaternion.x, pivot.quaternion.y, pivot.quaternion.z).dot(axis), pivot.quaternion.w));
        mount.dataset[key] = signed.toFixed(2);
      });
      renderer.render(scene, camera);
    };
    const resize = () => {
      const r = mount.getBoundingClientRect();
      renderer.setSize(r.width, r.height);
      camera.aspect = r.width / Math.max(1, r.height);
      camera.updateProjectionMatrix();
      draw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    resize();
    const update = (now: number) => {
      if (!previous || now - previous >= 30) {
        draw();
        previous = now;
      }
      frame = requestAnimationFrame(update);
    };
    if (running) frame = requestAnimationFrame(update);
    const onLost = (event: Event) => {
      event.preventDefault();
      mount.dataset.fallback = "true";
      cancelAnimationFrame(frame);
    };
    renderer.domElement.addEventListener("webglcontextlost", onLost);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      scene.traverse((object) => {
        if (object instanceof THREE.Sprite) object.material.dispose();
        if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((m) => m.dispose());
        }
      });
      renderer.dispose();
      skinTexture.dispose();
      emissionTexture.dispose();
      glowTexture.dispose();
      renderer.domElement.remove();
    };
  }, [running, phase, flightRef]);
  return (
    <div
      ref={mountRef}
      className={styles.chaseAircraft}
      data-ownship="F-35 Lightning II"
      aria-hidden="true"
    >
      <div className={styles.chaseFallback} />
    </div>
  );
}
