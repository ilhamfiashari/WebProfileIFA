import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { SolarPhase } from "@/lib/solar-phase";

export type DronePose = {
  yaw: number;
  pitch: number;
  roll: number;
  cameraPan: number;
  cameraTilt: number;
  rotorTime: number;
  motorsRunning: boolean;
  lights: boolean;
  phase: SolarPhase;
};

const TAU = Math.PI * 2;
const ASPECT = 1.72;

function paintedTexture(size: number, paint: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  paint(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createDroneView(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const room = new THREE.HemisphereLight(0xe0e9ff, 0x544653, 1.7);
  const key = new THREE.DirectionalLight(0xffeddb, 2.8);
  key.position.set(-3, 5, 4);
  const rim = new THREE.DirectionalLight(0x91bdff, 1.55);
  rim.position.set(3, 2, -4);
  const bounce = new THREE.DirectionalLight(0xffbb78, 0.8);
  bounce.position.set(3, -2, 2);
  scene.add(room, key, rim, bounce);

  const camera = new THREE.PerspectiveCamera(13.6, ASPECT, 0.1, 30);
  camera.position.set(0, 2.53, 8.9);
  camera.lookAt(0, -0.05, 0);

  const aircraft = new THREE.Group();
  aircraft.rotation.order = "YXZ";
  scene.add(aircraft);

  const shell = new THREE.MeshPhysicalMaterial({ color: 0xe2ded2, roughness: 0.33, clearcoat: 0.41 });
  const edge = new THREE.MeshStandardMaterial({ color: 0x7d8486, roughness: 0.47, metalness: 0.23 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x20272e, roughness: 0.76 });
  const alloy = new THREE.MeshStandardMaterial({ color: 0x848687, roughness: 0.29, metalness: 0.5 });
  const bezel = new THREE.MeshPhysicalMaterial({ color: 0x162939, roughness: 0.27, clearcoat: 0.65 });
  const glass = new THREE.MeshBasicMaterial({
    map: paintedTexture(128, ctx => {
      const iris = ctx.createRadialGradient(55, 71, 3, 64, 64, 64);
      iris.addColorStop(0, "#040713");
      iris.addColorStop(.26, "#0c1730");
      iris.addColorStop(.42, "#1e3858");
      iris.addColorStop(.67, "#37617b");
      iris.addColorStop(.82, "#101f32");
      iris.addColorStop(1, "#071018");
      ctx.fillStyle = iris;
      ctx.fillRect(0, 0, 128, 128);
      const highlight = ctx.createRadialGradient(43, 36, 2, 44, 38, 33);
      highlight.addColorStop(0, "#e6f7ff");
      highlight.addColorStop(.27, "#7fcbffbb");
      highlight.addColorStop(1, "#64abff00");
      ctx.fillStyle = highlight;
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = "#99dddb91";
      ctx.beginPath();
      ctx.ellipse(84, 80, 13, 5, -.7, 0, TAU);
      ctx.fill();
    }),
  });

  function mesh(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x: number, y: number, z: number,
  ) {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    parent.add(part);
    return part;
  }

  const sphere = new THREE.SphereGeometry(1, 24, 16);
  function oval(parent: THREE.Object3D, material: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
    const part = mesh(parent, sphere, material, x, y, z);
    part.scale.set(sx, sy, sz);
    return part;
  }

  function tube(parent: THREE.Object3D, material: THREE.Material, points: THREE.Vector3[], radius: number) {
    return mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 16, radius, 9, false), material, 0, 0, 0);
  }

  // The shell meets the graphite belly along a shallow wraparound seam.
  const fuselage = new THREE.LatheGeometry([
    [0, -.20], [.26, -.20], [.39, -.16], [.46, -.075], [.475, .01],
    [.46, .10], [.41, .164], [.33, .202], [.20, .224], [0, .232],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 48);
  fuselage.scale(1, 1, 1.53);
  mesh(aircraft, fuselage, shell, 0, .035, .02);
  oval(aircraft, edge, 0, -.09, 0, .461, .105, .704);
  oval(aircraft, rubber, 0, -.163, -.05, .37, .088, .55);

  const marking = paintedTexture(128, ctx => {
    ctx.fillStyle = "#243b4f";
    ctx.font = "800 44px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("IFA", 64, 79);
  });
  const badge = mesh(aircraft, new THREE.PlaneGeometry(.36, .36), new THREE.MeshBasicMaterial({
    map: marking, transparent: true, depthWrite: false, opacity: .85,
  }), 0, .241, .39);
  badge.rotation.x = -1.24;

  const gimbal = new THREE.Group();
  gimbal.position.set(0, -.216, .49);
  gimbal.scale.setScalar(1.08);
  aircraft.add(gimbal);
  const pan = new THREE.Group();
  gimbal.add(pan);
  const tilt = new THREE.Group();
  tilt.position.set(0, -.141, .06);
  pan.add(tilt);

  for (const side of [-1, 1]) {
    // Wide-set feet keep the camera clear of the table.
    tube(aircraft, shell, [
      new THREE.Vector3(side * .36, -.07, .47), new THREE.Vector3(side * .55, -.24, .49),
      new THREE.Vector3(side * .65, -.49, .42), new THREE.Vector3(side * .69, -.57, .38),
    ], .047);
    oval(aircraft, rubber, side * .69, -.58, .39, .079, .021, .12);
    tube(pan, alloy, [
      new THREE.Vector3(side * .092, .025, -.027), new THREE.Vector3(side * .2, -.07, .014),
      new THREE.Vector3(side * .207, -.145, .072),
    ], .035);
    oval(tilt, alloy, side * .196, 0, 0, .036, .068, .068);
    for (let vent = 0; vent < 3; vent++) {
      const opening = oval(aircraft, rubber, side * (.235 + vent * .052), -.011, .647 - vent * .039, .016, .015, .006);
      opening.rotation.y = side * .53;
    }
  }
  mesh(tilt, new RoundedBoxGeometry(.378, .304, .26, 4, .075), bezel, 0, 0, .009);
  const barrel = mesh(tilt, new THREE.CylinderGeometry(.124, .138, .053, 32), rubber, 0, 0, .163);
  barrel.rotation.x = Math.PI / 2;
  const lensRing = new THREE.MeshStandardMaterial({ color: 0x286273, emissive: 0x9cf4ff, emissiveIntensity: 0 });
  mesh(tilt, new THREE.TorusGeometry(.107, .012, 8, 36), lensRing, 0, 0, .194);
  mesh(tilt, new THREE.CircleGeometry(.095, 32), glass, 0, 0, .195);

  const glow = paintedTexture(64, ctx => {
    const halo = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
    halo.addColorStop(0, "#ffffffef");
    halo.addColorStop(.18, "#dcf8ffbf");
    halo.addColorStop(.48, "#7ce6ff3d");
    halo.addColorStop(1, "#7ce6ff00");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 64, 64);
  });

  // High-intensity flashlight emitter flare + 3D volumetric cone origin attached to gimbal lens.
  const lensFlare = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glow,
      color: 0xe6fbff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  lensFlare.position.set(0, 0, 0.212);
  lensFlare.scale.setScalar(0.58);
  tilt.add(lensFlare);

  const beamGeo = new THREE.ConeGeometry(0.46, 1.45, 32, 1, true);
  beamGeo.translate(0, -0.725, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uStrength: { value: 1 },
      uColor: { value: new THREE.Color(0xcff6ff) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uStrength;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        float axial = pow(clamp(vUv.y, 0.0, 1.0), 1.45);
        float tipSoft = smoothstep(1.0, 0.9, vUv.y);
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float edge = pow(abs(dot(N, V)), 1.35);
        float alpha = axial * tipSoft * edge * 0.52 * uStrength;
        gl_FragColor = vec4(uColor * (0.9 + 0.5 * axial), alpha);
      }
    `,
  });
  const searchCone = new THREE.Mesh(beamGeo, beamMat);
  searchCone.position.set(0, 0, 0.19);
  tilt.add(searchCone);
  const rotorTexture = paintedTexture(128, ctx => {
    const disc = ctx.createRadialGradient(64, 64, 1, 64, 64, 63);
    disc.addColorStop(0, "#eee2c13b");
    disc.addColorStop(.42, "#e7d4ad38");
    disc.addColorStop(.8, "#f7e7c64f");
    disc.addColorStop(.96, "#ffeac45e");
    disc.addColorStop(1, "#dfd5c000");
    ctx.fillStyle = disc;
    ctx.fillRect(0, 0, 128, 128);
    ctx.translate(64, 64);
    for (let i = 0; i < 2; i++) {
      for (let step = 0; step < 8; step++) {
        ctx.rotate(.155);
        ctx.strokeStyle = `rgba(250,233,200,${.015 + step * .009})`;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(10, -1);
        ctx.quadraticCurveTo(30, -5, 56, -1);
        ctx.stroke();
      }
      ctx.rotate(Math.PI - 1.24);
    }
  });
  const blurMaterial = new THREE.MeshBasicMaterial({
    map: rotorTexture, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(.01, 0);
  bladeShape.bezierCurveTo(.10, -.049, .31, -.069, .391, -.025);
  bladeShape.quadraticCurveTo(.417, -.008, .388, .016);
  bladeShape.quadraticCurveTo(.27, .058, .013, .021);
  bladeShape.closePath();
  const blade = new THREE.ExtrudeGeometry(bladeShape, { depth: .013, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 1, curveSegments: 10 });
  blade.rotateX(-Math.PI / 2);
  const bladeMaterial = new THREE.MeshStandardMaterial({ color: 0x44484d, roughness: .38, metalness: .12 });
  const motorCase = new THREE.CylinderGeometry(.145, .165, .119, 24);
  const motorCap = new THREE.CylinderGeometry(.112, .131, .06, 24);
  const shaft = new THREE.CylinderGeometry(.047, .061, .038, 18);
  const ledColors = [0x41e8ff, 0xffa14c];
  const bulbs = ledColors.map(color =>
    new THREE.MeshStandardMaterial({ color: 0x344751, roughness: .29, emissive: color, emissiveIntensity: 0 }),
  );
  const halos = ledColors.map(color => new THREE.SpriteMaterial({
    map: glow, color, transparent: true, opacity: .72, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  const rotors: { hub: THREE.Group; blur: THREE.Mesh; blades: THREE.Group; aura: THREE.Sprite; side: number; front: boolean }[] = [];

  for (const front of [false, true]) {
    for (const side of [-1, 1]) {
      const x = side * (front ? .98 : .85);
      const z = front ? .64 : -.61;
      const arm = oval(aircraft, shell, side * .59, .02, z * .76, front ? .44 : .31, .092, .128);
      arm.rotation.y = side * (front ? -.31 : .47);
      mesh(aircraft, motorCase, shell, x, .04, z);
      mesh(aircraft, motorCap, alloy, x, .122, z);
      oval(aircraft, bulbs[front ? 0 : 1], x, -.028, z + .139, .101, .024, .023);
      mesh(aircraft, shaft, rubber, x, .181, z);

      const aura = new THREE.Sprite(halos[front ? 0 : 1]);
      aura.position.set(x, -.035, z + .154);
      aura.scale.setScalar(front ? .31 : .27);
      aircraft.add(aura);

      const hub = new THREE.Group();
      hub.position.set(x, .179, z);
      aircraft.add(hub);
      const blur = mesh(hub, new THREE.PlaneGeometry(.86, .86), blurMaterial, 0, 0, 0);
      blur.rotation.x = -Math.PI / 2;
      const blades = new THREE.Group();
      hub.add(blades);
      mesh(blades, blade, bladeMaterial, 0, .003, 0);
      mesh(blades, blade, bladeMaterial, 0, .003, 0).rotation.y = Math.PI;
      rotors.push({ hub, blur, blades, aura, side, front });
    }
  }

  let phase: SolarPhase | undefined;
  function render(pose: DronePose) {
    if (phase !== pose.phase) {
      phase = pose.phase;
      const night = phase === "night";
      const warm = phase === "dusk" || phase === "dawn" || phase === "afternoon";
      room.intensity = night ? 1.05 : 1.7;
      key.color.setHex(night ? 0xe8ecff : warm ? 0xffd2ad : 0xffeddb);
      key.intensity = night ? 1.35 : 2.8;
      bounce.intensity = night ? 1.45 : .8;
      rim.intensity = night ? 2.1 : 1.55;
    }
    aircraft.rotation.set(pose.pitch, pose.yaw, pose.roll);
    pan.rotation.y = pose.cameraPan;
    tilt.rotation.x = pose.cameraTilt;
    const nightBoost = pose.phase === "night" ? 1.35 : pose.phase === "dusk" || pose.phase === "dawn" ? 1.15 : 0.95;
    lensRing.emissiveIntensity = pose.lights ? 2.2 : 0;
    lensFlare.visible = pose.lights;
    searchCone.visible = pose.lights;
    beamMat.uniforms.uStrength.value = pose.lights ? nightBoost : 0;
    bulbs.forEach((bulb, index) => { bulb.emissiveIntensity = pose.lights ? (index === 0 ? 2.1 : 1.55) : 0; });
    rotors.forEach(({ hub, blur, blades, aura, side, front }, index) => {
      // The averaged disk carries the shutter blur without reverse-spin aliasing.
      const direction = front ? side : -side;
      hub.rotation.y = index * 1.4 + (pose.motorsRunning ? direction * pose.rotorTime * 29 + (pose.roll * side + pose.pitch * direction) * 1.6 : 0);
      blur.visible = pose.motorsRunning;
      blades.visible = !pose.motorsRunning;
      aura.visible = pose.lights;
    });
    renderer.render(scene, camera);
  }

  return {
    render,
    resize(width: number, height: number, pixelRatio: number) {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
    },
    dispose() {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) geometries.add(object.geometry);
        if (object instanceof THREE.Mesh || object instanceof THREE.Sprite) materials.add(object.material);
      });
      geometries.forEach(geometry => geometry.dispose());
      materials.forEach(material => material.dispose());
      [marking, glass.map, glow, rotorTexture].forEach(texture => texture?.dispose());
      renderer.dispose();
    },
  };
}
