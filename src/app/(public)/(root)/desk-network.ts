import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Matrix4,
  Mesh,
  Points,
  Shape,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { projectToPlate } from "./desk-geometry";
import type { NetActivity } from "./desk-settings";
import {
  cableFragment,
  cableShadowFragment,
  cableShadowVertex,
  cableVertex,
  ledGlowVertex,
  netFragment,
  netVertex,
  pulseFragment,
  pulseVertex,
} from "./desk-shaders";
import { onStudioEvent, type StudioNode } from "./studio-events";

/**
 * The studio's network corner on the desk, left of the CRT: a Wi-Fi router
 * with three antennas, an IoT dev board and the cables between them, the CRT
 * and the wall. Built from simple solids in the desk renderer's solved camera
 * and lit by the same phase lights. LEDs and cable pulses are driven by studio
 * events (`packet`, `ping`, `transfer`), never by their own timers.
 */

/** Router footprint centre on the desk (metres) and its turn toward the camera. */
export const ROUTER = { x: -0.5, z: -2.17, yaw: 0.15, w: 0.19, d: 0.125, h: 0.034 } as const;
export const IOT = { x: -0.552, z: -1.915, yaw: 0.28, w: 0.085, d: 0.056, scale: 1.25 } as const;
/** The CRT casing as photographed (invisible depth occluder for the cables). */
const CRT_BOX = { x0: -0.33, x1: 0.34, z0: -2.5, z1: -1.965, h: 0.6 } as const;

export type CableId = "crt" | "iot" | "wan";
export const CABLE_IDS: readonly CableId[] = ["crt", "iot", "wan"];
const CABLE_INDEX: Record<CableId, number> = { crt: 0, iot: 1, wan: 2 };
const CABLE_RADIUS: Record<CableId, number> = { crt: 0.0028, iot: 0.0021, wan: 0.0028 };
const CABLE_ALBEDO: Record<CableId, [number, number, number]> = {
  crt: [0.56, 0.57, 0.58],
  iot: [0.03, 0.03, 0.035],
  wan: [0.06, 0.2, 0.52],
};
const PULSE_COLOR: Record<CableId, [number, number, number]> = {
  crt: [0.55, 1, 0.75],
  iot: [1, 0.72, 0.3],
  wan: [0.45, 0.75, 1],
};

/** LEDs: router PWR, WAN, WLAN, LAN; IoT board PWR, ACT. */
const LED_COLORS: [number, number, number][] = [
  [0.25, 1, 0.45],
  [0.85, 0.92, 1],
  [0.2, 0.55, 1],
  [1, 0.62, 0.15],
  [1, 0.12, 0.08],
  [0.2, 1, 0.35],
];
const LED_COUNT = LED_COLORS.length;
const MAX_PULSES = 8;

const rot = (x: number, z: number, yaw: number): [number, number] => [
  x * Math.cos(yaw) + z * Math.sin(yaw),
  -x * Math.sin(yaw) + z * Math.cos(yaw),
];
/** World point of a local router / board point. */
const onRouter = (x: number, y: number, z: number) => {
  const [rx, rz] = rot(x, z, ROUTER.yaw);
  return new Vector3(ROUTER.x + rx, y, ROUTER.z + rz);
};
const onIot = (x: number, y: number, z: number) => {
  const [rx, rz] = rot(x * IOT.scale, z * IOT.scale, IOT.yaw);
  return new Vector3(IOT.x + rx, y * IOT.scale, IOT.z + rz);
};

type Part = { geo: BufferGeometry; albedo: [number, number, number]; gloss: number; led: number };

/** Merge parts into one non-indexed geometry with per-vertex albedo, gloss and LED index. */
function merge(parts: Part[]) {
  const pos: number[] = [];
  const nor: number[] = [];
  const alb: number[] = [];
  const mat: number[] = [];
  for (const { geo, albedo, gloss, led } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.computeVertexNormals();
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      alb.push(...albedo);
      mat.push(gloss, led);
    }
    g.dispose();
    if (g !== geo) geo.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  out.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
  out.setAttribute("aAlbedo", new BufferAttribute(new Float32Array(alb), 3));
  out.setAttribute("aMat", new BufferAttribute(new Float32Array(mat), 2));
  return out;
}

const at = (geo: BufferGeometry, m: Matrix4) => geo.applyMatrix4(m);
const T = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);

function roundedSlab(w: number, d: number, h: number, r: number, bevel: number) {
  const s = new Shape();
  const x = w / 2 - bevel;
  const z = d / 2 - bevel;
  const rr = Math.max(0.001, r - bevel);
  s.moveTo(-x + rr, -z);
  s.lineTo(x - rr, -z);
  s.quadraticCurveTo(x, -z, x, -z + rr);
  s.lineTo(x, z - rr);
  s.quadraticCurveTo(x, z, x - rr, z);
  s.lineTo(-x + rr, z);
  s.quadraticCurveTo(-x, z, -x, z - rr);
  s.lineTo(-x, -z + rr);
  s.quadraticCurveTo(-x, -z, -x + rr, -z);
  const geo = new ExtrudeGeometry(s, {
    depth: h - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 6,
  });
  // Extrusion runs along +z; stand it up so it runs along +y, footprint in x/z.
  geo.applyMatrix4(new Matrix4().makeRotationX(-Math.PI / 2));
  geo.applyMatrix4(T(0, bevel, 0));
  return geo;
}

function buildRouter() {
  const white: [number, number, number] = [0.6, 0.6, 0.585];
  const black: [number, number, number] = [0.028, 0.028, 0.03];
  const parts: Part[] = [
    {
      geo: roundedSlab(ROUTER.w, ROUTER.d, ROUTER.h, 0.02, 0.005),
      albedo: white,
      gloss: 0.25,
      led: -1,
    },
    // Glossy dark band on the front face that carries the LEDs.
    {
      geo: at(new BoxGeometry(0.1, 0.009, 0.0012), T(0.02, 0.019, ROUTER.d / 2 - 0.0003)),
      albedo: [0.02, 0.022, 0.026],
      gloss: 1,
      led: -1,
    },
    // A shallow vent groove along the top.
    {
      geo: at(new BoxGeometry(ROUTER.w * 0.7, 0.0008, 0.004), T(0, ROUTER.h + 0.0001, -0.02)),
      albedo: [0.32, 0.32, 0.31],
      gloss: 0,
      led: -1,
    },
  ];
  for (let i = 0; i < 4; i++) {
    const led = new CircleGeometry(0.0017, 10);
    parts.push({
      geo: at(led, T(-0.009 + i * 0.016, 0.019, ROUTER.d / 2 + 0.0004)),
      albedo: [0.1, 0.1, 0.1],
      gloss: 1,
      led: i,
    });
  }
  // Three antennas on hinges at the back edge, leaning a little apart.
  const lean = [
    [-0.075, 0.16, -0.05],
    [0, 0, -0.1],
    [0.075, -0.16, -0.05],
  ];
  for (const [ax, tiltZ, tiltX] of lean) {
    const hinge = new CylinderGeometry(0.0072, 0.0072, 0.015, 14);
    hinge.applyMatrix4(new Matrix4().makeRotationZ(Math.PI / 2));
    parts.push({
      geo: at(hinge, T(ax, ROUTER.h - 0.006, -ROUTER.d / 2 + 0.004)),
      albedo: black,
      gloss: 0.3,
      led: -1,
    });
    const len = 0.16;
    const rod = new CylinderGeometry(0.0056, 0.0068, len, 14, 1);
    rod.translate(0, len / 2, 0);
    const tip = new SphereGeometry(0.0056, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    tip.translate(0, len, 0);
    const m = new Matrix4()
      .makeTranslation(ax, ROUTER.h - 0.006, -ROUTER.d / 2 + 0.004)
      .multiply(new Matrix4().makeRotationZ(tiltZ))
      .multiply(new Matrix4().makeRotationX(tiltX));
    parts.push({ geo: at(rod, m), albedo: black, gloss: 0.35, led: -1 });
    parts.push({ geo: at(tip, m), albedo: black, gloss: 0.35, led: -1 });
  }
  return merge(parts);
}

function buildIot() {
  const pcb: [number, number, number] = [0.03, 0.17, 0.09];
  const metal: [number, number, number] = [0.55, 0.56, 0.58];
  const parts: Part[] = [
    {
      geo: at(new BoxGeometry(IOT.w, 0.0016, IOT.d), T(0, 0.0038, 0)),
      albedo: pcb,
      gloss: 0.7,
      led: -1,
    },
    // Standoffs lift the board a little off the desk.
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) => ({
        geo: at(new CylinderGeometry(0.0022, 0.0022, 0.003, 8), T(sx * 0.037, 0.0015, sz * 0.022)),
        albedo: [0.6, 0.55, 0.4] as [number, number, number],
        gloss: 0.6,
        led: -1,
      })),
    ),
    // SoC, RAM and a Wi-Fi module.
    {
      geo: at(new BoxGeometry(0.014, 0.0014, 0.014), T(-0.004, 0.0053, 0.004)),
      albedo: [0.025, 0.025, 0.028],
      gloss: 0.5,
      led: -1,
    },
    {
      geo: at(new BoxGeometry(0.01, 0.001, 0.012), T(0.014, 0.0051, 0.005)),
      albedo: [0.03, 0.03, 0.032],
      gloss: 0.5,
      led: -1,
    },
    {
      geo: at(new BoxGeometry(0.012, 0.0018, 0.009), T(-0.022, 0.0055, 0.006)),
      albedo: metal,
      gloss: 0.8,
      led: -1,
    },
    // 2 × 20 header along the back edge.
    {
      geo: at(new BoxGeometry(0.051, 0.0026, 0.005), T(-0.004, 0.006, -0.023)),
      albedo: [0.02, 0.02, 0.02],
      gloss: 0.2,
      led: -1,
    },
    {
      geo: at(new BoxGeometry(0.05, 0.0012, 0.0034), T(-0.004, 0.0078, -0.023)),
      albedo: [0.75, 0.6, 0.25],
      gloss: 0.9,
      led: -1,
    },
    // Ethernet jack and USB ports on the short edge, USB-C on the long front edge.
    {
      geo: at(new BoxGeometry(0.016, 0.0135, 0.019), T(0.035, 0.0112, 0.012)),
      albedo: metal,
      gloss: 0.8,
      led: -1,
    },
    {
      geo: at(new BoxGeometry(0.015, 0.0145, 0.014), T(0.036, 0.0117, -0.008)),
      albedo: metal,
      gloss: 0.8,
      led: -1,
    },
    {
      geo: at(new BoxGeometry(0.009, 0.0032, 0.0075), T(-0.03, 0.0062, 0.026)),
      albedo: metal,
      gloss: 0.8,
      led: -1,
    },
    // A white temperature/humidity sensor on a short header.
    {
      geo: at(new BoxGeometry(0.015, 0.0075, 0.02), T(0.018, 0.0085, -0.006)),
      albedo: [0.78, 0.78, 0.76],
      gloss: 0.15,
      led: -1,
    },
    // PWR (red) and ACT (green) LEDs.
    {
      geo: at(new BoxGeometry(0.0022, 0.0009, 0.0014), T(-0.038, 0.005, 0.016)),
      albedo: [0.1, 0.1, 0.1],
      gloss: 1,
      led: 4,
    },
    {
      geo: at(new BoxGeometry(0.0022, 0.0009, 0.0014), T(-0.038, 0.005, 0.0125)),
      albedo: [0.1, 0.1, 0.1],
      gloss: 1,
      led: 5,
    },
  ];
  return merge(parts);
}

/** Cable centrelines (world, on the desk), from the router end (t = 0) to the far end. */
function cableCurves(): Record<CableId, CatmullRomCurve3> {
  const lie = (r: number) => (v: Vector3) => {
    v.y = Math.max(v.y, r);
    return v;
  };
  const crt = [
    onRouter(ROUTER.w / 2 + 0.002, 0.011, 0.012),
    onRouter(ROUTER.w / 2 + 0.018, 0.004, 0.02),
    new Vector3(-0.368, 0, -2.118),
    new Vector3(-0.338, 0, -2.06),
    new Vector3(-0.31, 0, -2.03),
    new Vector3(-0.27, 0, -2.03),
  ].map(lie(CABLE_RADIUS.crt));
  const iot = [
    onRouter(-0.055, 0.009, ROUTER.d / 2 + 0.002),
    onRouter(-0.06, 0.003, ROUTER.d / 2 + 0.03),
    new Vector3(-0.585, 0, -2.03),
    new Vector3(-0.588, 0, -1.975),
    onIot(-0.03, 0.006, 0.05),
    onIot(-0.03, 0.0062, 0.03),
  ].map(lie(CABLE_RADIUS.iot));
  const wan = [
    onRouter(-0.045, 0.011, -ROUTER.d / 2 - 0.002),
    onRouter(-0.05, 0.003, -ROUTER.d / 2 - 0.03),
    new Vector3(-0.59, 0, -2.32),
    new Vector3(-0.6, 0, -2.39),
    new Vector3(-0.6, 0, -2.408),
    new Vector3(-0.6, -0.03, -2.414),
  ].map((v) => (v.y < 0 ? v : lie(CABLE_RADIUS.wan)(v)));
  const make = (pts: Vector3[]) => new CatmullRomCurve3(pts, false, "catmullrom", 0.5);
  return { crt: make(crt), iot: make(iot), wan: make(wan) };
}

type Pulse = {
  cable: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  delay: number;
  strength: number;
};
type Blink = { start: number; until: number };

/** Plate-pixel outline data for the hit overlay. */
export type NetHitShapes = {
  router: [number, number, number, number];
  iot: [number, number, number, number];
  cables: Record<CableId, [number, number][]>;
};

export class NetDevices {
  readonly group = new Group();
  private ledLevels = new Float32Array(LED_COUNT);
  private blinks: Blink[] = Array.from({ length: LED_COUNT }, () => ({ start: 0, until: 0 }));
  private pulses: Pulse[] = [];
  private pulseData: Float32Array;
  private pulseGeo: BufferGeometry;
  private curves = cableCurves();
  private lengths: Record<CableId, number>;
  private disposers: (() => void)[] = [];
  private activityGain = 1;
  private motion = true;
  private wasBusy = false;

  constructor(
    private uniforms: Record<string, { value: unknown }>,
    private invalidate: () => void,
  ) {
    const material = (vertexShader: string, fragmentShader: string) =>
      new ShaderMaterial({ vertexShader, fragmentShader, uniforms });

    uniforms.uLeds = { value: Array.from({ length: LED_COUNT }, () => new Vector3()) };
    uniforms.uLedPos = {
      value: [
        ...[0, 1, 2, 3].map((i) => onRouter(-0.009 + i * 0.016, 0.019, ROUTER.d / 2 + 0.001)),
        onIot(-0.038, 0.005, 0.016),
        onIot(-0.038, 0.005, 0.0125),
      ],
    };
    uniforms.uPulses = { value: Array.from({ length: MAX_PULSES }, () => new Vector3(-1, 0, 0)) };
    uniforms.uPulseColors = {
      value: CABLE_IDS.map((id) => new Vector3(...PULSE_COLOR[id])),
    };
    uniforms.uFocalPx = { value: 1000 };

    // The photographed CRT casing hides the cable ends that run under it.
    const occluder = new Mesh(
      new BoxGeometry(CRT_BOX.x1 - CRT_BOX.x0, CRT_BOX.h, CRT_BOX.z1 - CRT_BOX.z0),
      new ShaderMaterial({
        vertexShader:
          "void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
        fragmentShader: "void main(){gl_FragColor=vec4(0.0);}",
      }),
    );
    occluder.material.colorWrite = false;
    occluder.position.set(
      (CRT_BOX.x0 + CRT_BOX.x1) / 2,
      CRT_BOX.h / 2,
      (CRT_BOX.z0 + CRT_BOX.z1) / 2,
    );
    occluder.renderOrder = -2;
    this.group.add(occluder);
    // The desk top itself hides the WAN cable where it drops behind the desk.
    const top = new Mesh(new BoxGeometry(1.5, 0.001, 1.2), occluder.material);
    top.position.set(-0.1, -0.0012, -1.86);
    top.renderOrder = -2;
    this.group.add(top);

    const router = new Mesh(buildRouter(), material(netVertex, netFragment));
    router.position.set(ROUTER.x, 0, ROUTER.z);
    router.rotation.y = ROUTER.yaw;
    this.group.add(router);
    const iot = new Mesh(buildIot(), material(netVertex, netFragment));
    iot.position.set(IOT.x, 0, IOT.z);
    iot.rotation.y = IOT.yaw;
    iot.scale.setScalar(IOT.scale);
    this.group.add(iot);

    const lengths = {} as Record<CableId, number>;
    for (const id of CABLE_IDS) {
      const curve = this.curves[id];
      lengths[id] = curve.getLength();
      const tube = new TubeGeometry(curve, 72, CABLE_RADIUS[id], 7, false);
      const count = tube.getAttribute("position").count;
      tube.setAttribute(
        "aAlbedo",
        new BufferAttribute(
          new Float32Array(Array.from({ length: count }, () => CABLE_ALBEDO[id]).flat()),
          3,
        ),
      );
      tube.setAttribute(
        "aCable",
        new BufferAttribute(new Float32Array(count).fill(CABLE_INDEX[id]), 1),
      );
      this.group.add(new Mesh(tube, material(cableVertex, cableFragment)));
      // A soft contact shadow ribbon under the cable.
      const shadow = this.ribbon(curve, CABLE_RADIUS[id] * 3.2);
      const shadowMat = new ShaderMaterial({
        vertexShader: cableShadowVertex,
        fragmentShader: cableShadowFragment,
        transparent: true,
        depthWrite: false,
      });
      const ribbon = new Mesh(shadow, shadowMat);
      ribbon.renderOrder = -0.5;
      this.group.add(ribbon);
    }
    this.lengths = lengths;

    // Glow sprites that ride on the cables with the pulses.
    this.pulseData = new Float32Array(MAX_PULSES * 3);
    this.pulseGeo = new BufferGeometry();
    this.pulseGeo.setAttribute("position", new BufferAttribute(this.pulseData, 3));
    this.pulseGeo.setAttribute(
      "aPulse",
      new BufferAttribute(
        new Float32Array(MAX_PULSES).map((_, i) => i),
        1,
      ),
    );
    const sprites = new Points(
      this.pulseGeo,
      new ShaderMaterial({
        vertexShader: pulseVertex,
        fragmentShader: pulseFragment,
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        premultipliedAlpha: true,
      }),
    );
    sprites.frustumCulled = false;
    sprites.renderOrder = 5;
    this.group.add(sprites);
    const ledGeo = new BufferGeometry();
    const ledPos = (uniforms.uLedPos.value as Vector3[]).flatMap((v, i) =>
      // Slightly in front of the LED so the casing does not clip the bloom.
      i < 4 ? [v.x + 0.002 * Math.sin(ROUTER.yaw), v.y, v.z + 0.003] : [v.x, v.y + 0.001, v.z],
    );
    ledGeo.setAttribute("position", new BufferAttribute(new Float32Array(ledPos), 3));
    ledGeo.setAttribute("aLed", new BufferAttribute(new Float32Array([0, 1, 2, 3, 4, 5]), 1));
    const glow = new Points(
      ledGeo,
      new ShaderMaterial({
        vertexShader: ledGlowVertex,
        fragmentShader: pulseFragment,
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        premultipliedAlpha: true,
      }),
    );
    glow.frustumCulled = false;
    glow.renderOrder = 5;
    this.group.add(glow);

    // Steady LEDs: power on, WAN up, WLAN with clients.
    this.ledLevels.set([0.85, 0.7, 0.75, 0.25, 0.8, 0.15]);
    this.writeLeds(performance.now());

    this.disposers.push(
      onStudioEvent("packet", (detail) => this.onPacket(detail.from, detail.to)),
      onStudioEvent("transfer", (detail) => {
        if (detail.done || detail.progress === 0) this.onPacket(detail.from, detail.to, 3);
      }),
      onStudioEvent("ping", () => {
        // The echo reply comes back along the cable a moment later.
        this.pulse("crt", 1, 0.42);
        this.blink(3, 260);
      }),
    );
  }

  /** Router activity level from "Atur studio" (scales the blink and pulse strength). */
  setActivity(level: NetActivity) {
    this.activityGain = level === "calm" ? 0.75 : level === "busy" ? 1.15 : 1;
  }

  setMotion(motion: boolean) {
    this.motion = motion;
    if (!motion) this.pulses = [];
  }

  setFocal(px: number) {
    this.uniforms.uFocalPx.value = px;
  }

  /** True while LEDs blink or pulses travel. */
  busy(now: number) {
    return this.pulses.length > 0 || this.blinks.some((b) => b.until > now);
  }

  /** Advance pulses and LEDs; returns true when something changed. */
  frame(now: number, dt: number) {
    const moving = this.pulses.length > 0;
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      if (p.delay > 0) {
        p.delay -= dt;
        continue;
      }
      p.t += p.dir * p.speed * dt;
      if (p.t < -0.05 || p.t > 1.05) this.pulses.splice(i, 1);
    }
    this.writePulses();
    const blinking = this.writeLeds(now);
    // One more frame after the last blink or pulse, to show the settled state.
    const changed = moving || blinking || this.wasBusy;
    this.wasBusy = moving || blinking;
    return changed;
  }

  hitShapes(): NetHitShapes {
    const bounds = (pts: [number, number][]) => {
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as [
        number,
        number,
        number,
        number,
      ];
    };
    const box = (
      to: (x: number, y: number, z: number) => Vector3,
      w: number,
      d: number,
      h: number,
    ) => {
      const pts: [number, number][] = [];
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          for (const y of [0, h]) {
            const v = to((sx * w) / 2, y, (sz * d) / 2);
            pts.push(projectToPlate(v.x, v.y, v.z));
          }
      return bounds(pts);
    };
    const cables = {} as Record<CableId, [number, number][]>;
    for (const id of CABLE_IDS)
      cables[id] = this.curves[id]
        .getSpacedPoints(24)
        .filter((v) => !(v.x > CRT_BOX.x0 && v.z > CRT_BOX.z0 && v.z < CRT_BOX.z1) && v.y < 0.03)
        .map((v) => projectToPlate(v.x, v.y, v.z));
    // The antennas make the router's clickable area taller.
    const router = box(onRouter, ROUTER.w, ROUTER.d, ROUTER.h);
    router[1] -= 95;
    return { router, iot: box(onIot, IOT.w, IOT.d, 0.014), cables };
  }

  dispose() {
    for (const dispose of this.disposers) dispose();
    this.group.traverse((object) => {
      if (object instanceof Mesh || object instanceof Points) {
        object.geometry.dispose();
        (object.material as ShaderMaterial).dispose();
      }
    });
  }

  // --- Events ---------------------------------------------------------------

  private onPacket(from: StudioNode, to: StudioNode, train = 1) {
    const ends = new Set([from, to]);
    if (
      !ends.has("router") &&
      !(from === "terminal" && to === "cloud") &&
      !(to === "terminal" && from === "cloud")
    )
      return;
    // Direction on each cable: t = 0 at the router, 1 at the far end.
    const lan = (cable: CableId, node: StudioNode, delay = 0) => {
      for (let k = 0; k < train; k++) this.pulse(cable, from === node ? -1 : 1, delay + k * 0.16);
    };
    if (ends.has("terminal")) lan("crt", "terminal");
    if (ends.has("iot-board")) {
      lan("iot", "iot-board");
      this.blink(5, 220);
    }
    if (ends.has("internet") || ends.has("cloud")) {
      // Out to the internet: the WAN pulse leaves after the LAN leg reached the router.
      const outward = to === "internet" || to === "cloud";
      const delay = ends.has("terminal") && outward ? 0.42 : 0;
      for (let k = 0; k < train; k++) this.pulse("wan", outward ? 1 : -1, delay + k * 0.16);
      if (ends.has("terminal") && !outward)
        for (let k = 0; k < train; k++) this.pulse("crt", 1, 0.42 + k * 0.16);
      this.blink(1, 240);
    }
    if (ends.has("camera")) this.blink(2, 300);
    else this.blink(3, 200 + 80 * train);
  }

  private pulse(cable: CableId, dir: 1 | -1, delay: number) {
    if (!this.motion) return;
    if (this.pulses.length >= MAX_PULSES) this.pulses.shift();
    const length = this.lengths[cable];
    this.pulses.push({
      cable: CABLE_INDEX[cable],
      t: dir === 1 ? 0 : 1,
      dir,
      // About 0.42 m/s: slow enough to follow on a short cable.
      speed: 0.42 / length,
      delay,
      strength: this.activityGain,
    });
    this.invalidate();
  }

  private blink(led: number, ms: number) {
    const now = performance.now();
    const b = this.blinks[led];
    if (b.until < now) b.start = now;
    b.until = Math.max(b.until, now + ms * this.activityGain);
    this.invalidate();
  }

  private writePulses() {
    const list = this.uniforms.uPulses.value as Vector3[];
    const ids = CABLE_IDS;
    for (let i = 0; i < MAX_PULSES; i++) {
      const p = this.pulses[i];
      if (!p || p.delay > 0) {
        list[i].set(-1, 0, 0);
        this.pulseData[i * 3 + 1] = -10;
        continue;
      }
      const t = Math.min(1, Math.max(0, p.t));
      // Fade in and out at the ends of the cable.
      const edge = Math.min(1, t / 0.06, (1 - t) / 0.06);
      list[i].set(p.cable, t, p.strength * edge);
      const point = this.curves[ids[p.cable]].getPointAt(t);
      this.pulseData[i * 3] = point.x;
      this.pulseData[i * 3 + 1] = point.y;
      this.pulseData[i * 3 + 2] = point.z;
    }
    (this.pulseGeo.getAttribute("position") as BufferAttribute).needsUpdate = true;
  }

  private writeLeds(now: number) {
    const leds = this.uniforms.uLeds.value as Vector3[];
    let blinking = false;
    for (let i = 0; i < LED_COUNT; i++) {
      const b = this.blinks[i];
      let level = this.ledLevels[i];
      if (b.until > now) {
        blinking = true;
        // Activity LEDs flicker at ~11 Hz while traffic passes.
        const on = Math.floor((now - b.start) / 45) % 2 === 0;
        level = on ? 1 : 0.08;
      }
      const c = LED_COLORS[i];
      leds[i].set(c[0] * level, c[1] * level, c[2] * level);
    }
    return blinking;
  }

  /** A flat strip under a curve on the desk (uv.y across, 0..1). */
  private ribbon(curve: CatmullRomCurve3, half: number) {
    const n = 72;
    const pos = new Float32Array((n + 1) * 2 * 3);
    const uv = new Float32Array((n + 1) * 2 * 2);
    const index: number[] = [];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n);
      const tan = curve.getTangentAt(i / n);
      const side = new Vector3(-tan.z, 0, tan.x).normalize().multiplyScalar(half);
      const lift = p.y > 0.008 ? 0 : 1;
      for (let k = 0; k < 2; k++) {
        const s = k ? 1 : -1;
        const o = (i * 2 + k) * 3;
        pos[o] = p.x + side.x * s + 0.0006;
        pos[o + 1] = 0.00025;
        pos[o + 2] = p.z + side.z * s + 0.0004;
        uv[(i * 2 + k) * 2] = lift;
        uv[(i * 2 + k) * 2 + 1] = k;
      }
      if (i < n) {
        const a = i * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    geo.setAttribute("uv", new BufferAttribute(uv, 2));
    geo.setIndex(index);
    return geo;
  }
}
