import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Curve,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  PlaneGeometry,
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
  phoneScreenFragment,
  phoneScreenVertex,
  pulseFragment,
  pulseVertex,
} from "./desk-shaders";
import { onStudioEvent, type StudioNode } from "./studio-events";
import { getNetStats } from "./studio-net";

/**
 * The studio's network corner on the desk, left of the CRT: a Wi-Fi router
 * with three antennas, a phone, an IoT dev board and the cables to the CRT
 * and the wall. Built from simple solids in the desk renderer's solved camera
 * and lit by the same phase lights. LEDs and cable pulses are driven by studio
 * events (`packet`, `ping`, `transfer`), never by their own timers.
 */

/**
 * Router footprint centre on the desk (metres) and its turn: the right side,
 * which carries the USB, LAN and power ports, is turned toward the camera.
 */
export const ROUTER = { x: -0.535, z: -2.17, yaw: -0.22, w: 0.19, d: 0.125, h: 0.034 } as const;
/** Pi 4 sized board, shifted right of the book stack and enlarged professor figure. */
export const IOT = { x: -0.545, z: -1.755, yaw: -0.18, w: 0.085, d: 0.056, scale: 1.78 } as const;
/** Realistic flagship smartphone on a minimalist angled desk cradle, slightly angled left toward the viewer. */
export const PHONE = { x: -0.515, z: -1.465, yaw: 0.52, tilt: 0.36, w: 0.084, d: 0.168, h: 0.0086 } as const;
/**
 * The CRT as photographed (invisible depth occluders for the cables): the
 * casing, whose silhouette matches the plate's left edge (x 655), its
 * rounded lower-left corner (r ≈ 35 px) and its bottom (y 657), and the
 * recessed stand under it.
 */
const CRT_CASE = {
  x0: -0.3165,
  x1: 0.34,
  y0: 0.044,
  y1: 0.6,
  z0: -2.5,
  z1: -1.965,
  r: 0.042,
} as const;
const CRT_STAND = { x0: -0.264, x1: 0.2, y0: 0, y1: 0.044, z0: -2.5, z1: -1.943 } as const;
/** Where the desk top meets the pegboard; cables past it drop behind the desk. */
const DESK_BACK = -2.402;

/**
 * Ports, router-local (x, y, z): USB-A (to the IoT board), LAN (to the CRT)
 * and the DC power jack on the right side, WAN on the back.
 */
const PORT = {
  usb: [ROUTER.w / 2, 0.016, 0.02],
  lan: [ROUTER.w / 2, 0.016, -0.004],
  dc: [ROUTER.w / 2, 0.016, -0.03],
  wan: [-0.045, 0.016, -ROUTER.d / 2],
} as const;
/** How far each plug (body and strain-relief boot) stands out of its port. */
const PLUG_OUT = { usb: 0.0275, lan: 0.027, dc: 0.025, wan: 0.027 } as const;
/** The IoT board's USB-C port on its front edge, board-local (unscaled). */
const IOT_PORT = [0.012, 0.0062, IOT.d / 2] as const;
const IOT_PLUG_OUT = 0.0213;

export type CableId = "crt" | "iot" | "wan";
export const CABLE_IDS: readonly CableId[] = ["crt", "iot", "wan"];
const CABLE_INDEX: Record<CableId, number> = { crt: 0, iot: 1, wan: 2 };
const CABLE_RADIUS: Record<CableId, number> = { crt: 0.0028, iot: 0.0021, wan: 0.0028 };
/** The router's power lead (no pulses, not interactive). */
const POWER = { radius: 0.0022, albedo: [0.62, 0.62, 0.6] as [number, number, number] };
const CABLE_ALBEDO: Record<CableId, [number, number, number]> = {
  crt: [0.42, 0.44, 0.46],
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

/** A tapered cylinder along +x from `x0` (radius `r0`) to `x0 + len` (radius `r1`). */
function alongX(r0: number, r1: number, len: number, x0: number, y: number, z: number) {
  const geo = new CylinderGeometry(r1, r0, len, 12, 1);
  geo.applyMatrix4(new Matrix4().makeRotationZ(-Math.PI / 2));
  return at(geo, T(x0 + len / 2, y, z));
}
/** The same along -z (from `z0` backwards) or +z (`sign` = 1). */
function alongZ(r0: number, r1: number, len: number, z0: number, x: number, y: number, sign = -1) {
  const geo = new CylinderGeometry(r1, r0, len, 12, 1);
  geo.applyMatrix4(new Matrix4().makeRotationX((sign * Math.PI) / 2));
  return at(geo, T(x, y, z0 + (sign * len) / 2));
}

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
  // The ports, each with its plug seated in it: a dark jack rim around the
  // plug, the plug body and a strain-relief boot that the cable leaves from.
  const add = (geo: BufferGeometry, albedo: [number, number, number], gloss: number) =>
    parts.push({ geo, albedo, gloss, led: -1 });
  const jack: [number, number, number] = [0.012, 0.012, 0.014];
  const metal: [number, number, number] = [0.55, 0.56, 0.58];
  const clear: [number, number, number] = [0.5, 0.52, 0.54];
  const side = ROUTER.w / 2;
  {
    // LAN: an RJ45 jack and a clear plug with a latch and a grey boot.
    const [, y, z] = PORT.lan;
    add(at(new BoxGeometry(0.0016, 0.0128, 0.0158), T(side - 0.0005, y, z)), jack, 0.2);
    add(at(new BoxGeometry(0.016, 0.0084, 0.0118), T(side + 0.005, y, z)), clear, 0.9);
    add(at(new BoxGeometry(0.008, 0.0012, 0.0062), T(side + 0.008, y + 0.0047, z)), clear, 0.9);
    add(alongX(0.0052, 0.0034, 0.014, side + 0.013, y, z), CABLE_ALBEDO.crt, 0.35);
  }
  {
    // USB-A: the port surround, the plug's metal shell and its black overmould.
    const [, y, z] = PORT.usb;
    add(at(new BoxGeometry(0.0016, 0.0072, 0.0148), T(side - 0.0005, y, z)), jack, 0.2);
    add(at(new BoxGeometry(0.0045, 0.0048, 0.0122), T(side + 0.00025, y, z)), metal, 0.85);
    add(at(new BoxGeometry(0.016, 0.0078, 0.0155), T(side + 0.0105, y, z)), CABLE_ALBEDO.iot, 0.3);
    add(alongX(0.0034, 0.0025, 0.009, side + 0.0185, y, z), CABLE_ALBEDO.iot, 0.3);
  }
  {
    // DC power: a barrel jack ring and the power lead's plug.
    const [, y, z] = PORT.dc;
    add(alongX(0.0058, 0.0058, 0.0016, side - 0.0012, y, z), jack, 0.3);
    add(alongX(0.0044, 0.0042, 0.016, side, y, z), POWER.albedo, 0.3);
    add(alongX(0.0034, 0.0024, 0.009, side + 0.016, y, z), POWER.albedo, 0.3);
  }
  {
    // WAN on the back.
    const [x, y, z] = PORT.wan;
    add(at(new BoxGeometry(0.0158, 0.0128, 0.0016), T(x, y, z + 0.0005)), jack, 0.2);
    add(at(new BoxGeometry(0.0118, 0.0084, 0.016), T(x, y, z - 0.005)), clear, 0.9);
    add(alongZ(0.0052, 0.0034, 0.014, z - 0.013, x, y), CABLE_ALBEDO.wan, 0.35);
  }
  return merge(parts);
}

function buildPhoneStand() {
  const { w, d, tilt } = PHONE;
  const alu: [number, number, number] = [0.065, 0.072, 0.084];
  const aluEdge: [number, number, number] = [0.16, 0.175, 0.2];
  const pad: [number, number, number] = [0.018, 0.02, 0.024];
  const pivotZ = d * 0.44;
  // Minimalist matte-anodized desk cradle so the tilted smartphone sits solidly on the wood.
  const parts: Part[] = [
    // Weighted low-profile base plate resting flush on y = 0.
    {
      geo: at(roundedSlab(w * 0.78, d * 0.62, 0.0036, 0.009, 0.0007), T(0, 0, pivotZ - d * 0.3)),
      albedo: alu,
      gloss: 0.52,
      led: -1,
    },
    // Subtle front lip holding the phone's lower edge.
    {
      geo: at(new BoxGeometry(w * 0.56, 0.0052, 0.0042), T(0, 0.0046, pivotZ + 0.0068)),
      albedo: aluEdge,
      gloss: 0.68,
      led: -1,
    },
    // Soft silicone cushion along the cradle lip.
    {
      geo: at(new BoxGeometry(w * 0.5, 0.0012, 0.008), T(0, 0.0039, pivotZ + 0.001)),
      albedo: pad,
      gloss: 0.2,
      led: -1,
    },
    // Rear angled support arm bridging the weighted base up to the phone's back plate.
    {
      geo: at(
        new BoxGeometry(w * 0.44, 0.0036, d * 0.52),
        T(0, 0.024, pivotZ - d * 0.34).multiply(new Matrix4().makeRotationX(tilt)),
      ),
      albedo: alu,
      gloss: 0.58,
      led: -1,
    },
    // Angled rear spine strut connecting base to the back cradle.
    {
      geo: at(
        new BoxGeometry(w * 0.32, 0.028, 0.0044),
        T(0, 0.0155, pivotZ - d * 0.46).multiply(new Matrix4().makeRotationX(-0.32)),
      ),
      albedo: alu,
      gloss: 0.48,
      led: -1,
    },
  ];
  return merge(parts);
}

function buildPhone() {
  const { w, d, h } = PHONE;
  // Brushed graphite-titanium mid-frame, polished chamfer rim, ceramic black front bezel & hardware.
  const titanium: [number, number, number] = [0.26, 0.275, 0.305];
  const titaniumBright: [number, number, number] = [0.42, 0.44, 0.48];
  const band: [number, number, number] = [0.075, 0.08, 0.092];
  const black: [number, number, number] = [0.008, 0.01, 0.013];
  const glass: [number, number, number] = [0.01, 0.014, 0.02];
  const parts: Part[] = [
    // Main titanium unibody rails.
    { geo: roundedSlab(w, d, h, 0.0115, 0.00145), albedo: titanium, gloss: 0.88, led: -1 },
    // Crisp bright brushed metallic chamfer around the upper perimeter.
    {
      geo: at(roundedSlab(w - 0.0008, d - 0.0008, 0.0009, 0.011, 0.00025), T(0, h - 0.0002, 0)),
      albedo: titaniumBright,
      gloss: 0.94,
      led: -1,
    },
    // Flush black ceramic front bezel & glass surface.
    {
      geo: at(roundedSlab(w - 0.0024, d - 0.0024, 0.0011, 0.0102, 0.00022), T(0, h + 0.00015, 0)),
      albedo: black,
      gloss: 0.96,
      led: -1,
    },
    {
      geo: at(roundedSlab(w - 0.0056, d - 0.0068, 0.00045, 0.0084, 0.00012), T(0, h + 0.0009, 0)),
      albedo: glass,
      gloss: 0.98,
      led: -1,
    },
    // Micro ear-speaker slit at the very top bezel edge.
    {
      geo: at(new BoxGeometry(0.013, 0.00022, 0.0012), T(0, h + 0.00136, -d / 2 + 0.0032)),
      albedo: [0.005, 0.006, 0.008],
      gloss: 0.16,
      led: -1,
    },
    // Antenna break lines along left and right titanium rails.
    ...[-1, 1].flatMap((sx) =>
      [-d / 2 + 0.018, d / 2 - 0.018].map((z) => ({
        geo: at(new BoxGeometry(0.0005, h * 0.72, 0.0016), T(sx * (w / 2 + 0.00005), h * 0.5, z)),
        albedo: band,
        gloss: 0.35,
        led: -1,
      })),
    ),
    // Right edge: power / side button & lower camera-control button.
    {
      geo: at(new BoxGeometry(0.0015, 0.0025, 0.018), T(w / 2 + 0.0003, h * 0.54, -0.02)),
      albedo: titaniumBright,
      gloss: 0.9,
      led: -1,
    },
    {
      geo: at(new BoxGeometry(0.001, 0.0021, 0.013), T(w / 2 + 0.00015, h * 0.54, 0.024)),
      albedo: titanium,
      gloss: 0.84,
      led: -1,
    },
    // Left edge: action button + dual volume rockers.
    {
      geo: at(new BoxGeometry(0.0014, 0.0023, 0.0076), T(-w / 2 - 0.00025, h * 0.54, -0.053)),
      albedo: titaniumBright,
      gloss: 0.9,
      led: -1,
    },
    ...[-0.037, -0.018].map((z) => ({
      geo: at(new BoxGeometry(0.0015, 0.0025, 0.0135), T(-w / 2 - 0.0003, h * 0.54, z)),
      albedo: titaniumBright,
      gloss: 0.9,
      led: -1,
    })),
    // Bottom edge: metallic-rimmed USB-C port + speaker grilles on both sides.
    {
      geo: at(new BoxGeometry(0.0108, 0.0032, 0.00045), T(0, h * 0.48, d / 2 + 0.00008)),
      albedo: titaniumBright,
      gloss: 0.92,
      led: -1,
    },
    {
      geo: at(new BoxGeometry(0.009, 0.0021, 0.00055), T(0, h * 0.48, d / 2 + 0.00014)),
      albedo: black,
      gloss: 0.16,
      led: -1,
    },
    ...Array.from({ length: 5 }, (_, index) => ({
      geo: at(alongZ(0.00075, 0.00075, 0.0005, d / 2, 0.013 + index * 0.0026, h * 0.48, 1), T(0, 0, -0.0001)),
      albedo: black,
      gloss: 0.16,
      led: -1,
    })),
    ...Array.from({ length: 3 }, (_, index) => ({
      geo: at(alongZ(0.00075, 0.00075, 0.0005, d / 2, -0.018 + index * 0.0026, h * 0.48, 1), T(0, 0, -0.0001)),
      albedo: black,
      gloss: 0.16,
      led: -1,
    })),
  ];
  return merge(parts);
}

function buildIot() {
  const pcb: [number, number, number] = [0.03, 0.17, 0.09];
  const metal: [number, number, number] = [0.55, 0.56, 0.58];
  const dark: [number, number, number] = [0.025, 0.026, 0.03];
  const copper: [number, number, number] = [0.64, 0.43, 0.17];
  const solder: [number, number, number] = [0.54, 0.56, 0.53];
  const ceramic: [number, number, number] = [0.47, 0.32, 0.18];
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
    // Plated mounting holes framed by exposed copper.
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) => ({
        geo: at(new CylinderGeometry(0.003, 0.003, 0.00024, 14), T(sx * 0.037, 0.0047, sz * 0.022)),
        albedo: copper,
        gloss: 0.73,
        led: -1,
      })),
    ),
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) => ({
        geo: at(new CylinderGeometry(0.002, 0.002, 0.0004, 12), T(sx * 0.037, 0.00487, sz * 0.022)),
        albedo: dark,
        gloss: 0.15,
        led: -1,
      })),
    ),
    // SoC, RAM and shielded wireless module, separated on the board.
    {
      geo: at(new BoxGeometry(0.014, 0.0014, 0.014), T(-0.004, 0.0053, 0.004)),
      albedo: dark,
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
    // Low-profile heat sink over the SoC, with spaces between the aluminum fins.
    {
      geo: at(new BoxGeometry(0.0178, 0.0018, 0.0178), T(-0.004, 0.007, 0.004)),
      albedo: metal,
      gloss: 0.7,
      led: -1,
    },
    ...Array.from({ length: 7 }, (_, index) => ({
      geo: at(new BoxGeometry(0.0014, 0.0044, 0.017), T(-0.0115 + index * 0.0025, 0.0097, 0.004)),
      albedo: metal,
      gloss: 0.58,
      led: -1,
    })),
    // Power regulator and adjacent inductor, with ceramic capacitors between them.
    {
      geo: at(new BoxGeometry(0.005, 0.0011, 0.005), T(-0.022, 0.0052, -0.0115)),
      albedo: dark,
      gloss: 0.48,
      led: -1,
    },
    {
      geo: at(new BoxGeometry(0.0052, 0.0025, 0.0046), T(-0.03, 0.006, -0.0115)),
      albedo: [0.18, 0.17, 0.16],
      gloss: 0.22,
      led: -1,
    },
    ...Array.from({ length: 5 }, (_, index) =>
      [-0.0158, -0.0127].flatMap((z) => {
        const x = -0.015 + index * 0.0025;
        return [
          { geo: at(new BoxGeometry(0.0012, 0.00055, 0.002), T(x, 0.0049, z)), albedo: ceramic, gloss: 0.36, led: -1 },
          ...[-1, 1].map((side) => ({
            geo: at(new BoxGeometry(0.0013, 0.00022, 0.0005), T(x, 0.0048, z + side * 0.001)),
            albedo: solder,
            gloss: 0.7,
            led: -1,
          })),
        ];
      }),
    ).flat(),
    // Solder-mask openings and short traces beside the front edge.
    ...Array.from({ length: 8 }, (_, index) => ({
      geo: at(new BoxGeometry(0.004 + (index % 3) * 0.001, 0.00014, 0.00038),
        T(-0.021 + index * 0.0048, 0.00466, 0.016 + (index % 2) * 0.002)),
      albedo: copper,
      gloss: 0.44,
      led: -1,
    })),
    // Two rows of individually spaced GPIO pins on a black header.
    {
      geo: at(new BoxGeometry(0.051, 0.0026, 0.005), T(-0.004, 0.006, -0.023)),
      albedo: [0.02, 0.02, 0.02],
      gloss: 0.2,
      led: -1,
    },
    ...Array.from({ length: 20 }, (_, i) =>
      [-1, 1].map((row) => ({
        geo: at(new BoxGeometry(0.0011, 0.0038, 0.0011), T(-0.028 + i * 0.0025, 0.0091, -0.023 + row * 0.0013)),
        albedo: [0.75, 0.6, 0.25] as [number, number, number],
        gloss: 0.85,
        led: -1,
      })),
    ).flat(),
    // The Ethernet and two USB-A shells leave visible gaps along the short edge.
    {
      geo: at(new BoxGeometry(0.016, 0.0135, 0.016), T(0.035, 0.0112, 0.014)),
      albedo: metal,
      gloss: 0.8,
      led: -1,
    },
    {
      geo: at(new BoxGeometry(0.015, 0.0145, 0.011), T(0.036, 0.0117, -0.006)),
      albedo: metal,
      gloss: 0.8,
      led: -1,
    },
    {
      geo: at(new BoxGeometry(0.015, 0.0145, 0.011), T(0.036, 0.0117, -0.021)),
      albedo: metal,
      gloss: 0.8,
      led: -1,
    },
    // Dark inserts and connector contacts read as sockets inside the metal shells.
    ...[
      { z: 0.014, y: 0.011, h: 0.008, d: 0.0126 },
      { z: -0.006, y: 0.013, h: 0.0034, d: 0.008 },
      { z: -0.021, y: 0.013, h: 0.0034, d: 0.008 },
      { z: -0.006, y: 0.0075, h: 0.0034, d: 0.008 },
      { z: -0.021, y: 0.0075, h: 0.0034, d: 0.008 },
    ].map(({ z, y, h, d }) => ({
      geo: at(new BoxGeometry(0.0003, h, d), T(0.04365, y, z)),
      albedo: dark,
      gloss: 0.18,
      led: -1,
    })),
    ...Array.from({ length: 8 }, (_, index) => ({
      geo: at(new BoxGeometry(0.00042, 0.0012, 0.0005), T(0.0439, 0.0086, 0.0093 + index * 0.0013)),
      albedo: copper,
      gloss: 0.72,
      led: -1,
    })),
    // Video and audio ports on the front edge have their own gaps beside USB-C.
    ...[-0.032, -0.019].map((x) => ({
      geo: at(new BoxGeometry(0.008, 0.0038, 0.005), T(x, 0.006, 0.0275)),
      albedo: metal,
      gloss: 0.75,
      led: -1,
    })),
    {
      geo: at(new BoxGeometry(0.005, 0.0048, 0.005), T(-0.003, 0.006, 0.0275)),
      albedo: dark,
      gloss: 0.4,
      led: -1,
    },
    // USB-C receptacle and the cable's plug.
    {
      geo: at(
        new BoxGeometry(0.009, 0.0032, 0.0075),
        T(IOT_PORT[0], IOT_PORT[1], IOT_PORT[2] - 0.0025),
      ),
      albedo: metal,
      gloss: 0.8,
      led: -1,
    },
    {
      geo: at(
        new BoxGeometry(0.0098, 0.0058, 0.013),
        T(IOT_PORT[0], IOT_PORT[1], IOT_PORT[2] + 0.0078),
      ),
      albedo: CABLE_ALBEDO.iot,
      gloss: 0.3,
      led: -1,
    },
    {
      geo: alongZ(0.0026, 0.0019, 0.007, IOT_PORT[2] + 0.0143, IOT_PORT[0], IOT_PORT[1], 1),
      albedo: CABLE_ALBEDO.iot,
      gloss: 0.3,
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

/**
 * A cable centreline that never sinks into the desk: the Catmull-Rom through
 * its control points, held at least one radius above the desk top (only past
 * the back edge may it drop behind the desk).
 */
class DeskCable extends Curve<Vector3> {
  constructor(
    private base: CatmullRomCurve3,
    private radius: number,
  ) {
    super();
  }

  override getPoint(t: number, out = new Vector3()) {
    this.base.getPoint(t, out);
    if (out.z > DESK_BACK) out.y = Math.max(out.y, this.radius);
    return out;
  }
}

type CableCurves = Record<CableId | "power", DeskCable>;

/**
 * Cable centrelines (world), from the router plug (t = 0) to the far end.
 * Each leaves its plug's boot straight, sags under its own weight onto the
 * desk and lies there; the CRT and power leads run back beside the CRT and
 * then behind it, the WAN lead runs along the back edge and drops
 * behind the desk, and the USB lead loops round into the IoT board's USB-C plug.
 */
function cableCurves(): CableCurves {
  const side = new Vector3(Math.cos(ROUTER.yaw), 0, -Math.sin(ROUTER.yaw));
  const back = new Vector3(-Math.sin(ROUTER.yaw), 0, -Math.cos(ROUTER.yaw));
  const plug = (port: readonly [number, number, number], dir: Vector3, out: number) =>
    onRouter(port[0], port[1], port[2]).addScaledVector(dir, out);
  /** Out of the boot and down onto the desk over `reach` metres. */
  const sag = (end: Vector3, dir: Vector3, r: number, reach: number) =>
    [0, 0.18, 0.45, 0.78, 1].map((f) => {
      // A hanging cable's profile: level at the plug, steepest midway, level on the desk.
      const drop = f < 0.5 ? 2 * f * f : 1 - 2 * (1 - f) * (1 - f);
      return end
        .clone()
        .addScaledVector(dir, reach * f)
        .setY(end.y + (r - end.y) * drop);
    });
  const desk = (r: number, pts: [number, number][]) => pts.map(([x, z]) => new Vector3(x, r, z));
  const overEdge = (x: number) => [
    new Vector3(x, -0.008, DESK_BACK - 0.003),
    new Vector3(x, -0.03, DESK_BACK - 0.006),
    new Vector3(x, -0.07, DESK_BACK - 0.007),
  ];
  const r = CABLE_RADIUS;
  // The LAN lead stays left of the CRT until it is behind the casing (the
  // desk there is behind the CRT), then turns under it: it is never seen in
  // front of the casing's corner or the stand.
  const crt = [
    ...sag(plug(PORT.lan, side, PLUG_OUT.lan), side, r.crt, 0.036),
    ...desk(r.crt, [
      [-0.37, -2.168],
      [-0.372, -2.22],
      [-0.374, -2.28],
      [-0.37, -2.338],
      [-0.352, -2.368],
      [-0.31, -2.382],
      [-0.25, -2.391],
    ]),
  ];
  const iotEnd = onIot(IOT_PORT[0], IOT_PORT[1], IOT_PORT[2] + IOT_PLUG_OUT);
  const iotDir = new Vector3(Math.sin(IOT.yaw), 0, Math.cos(IOT.yaw));
  const iot = [
    ...sag(plug(PORT.usb, side, PLUG_OUT.usb), side, r.iot, 0.034),
    ...desk(r.iot, [
      [-0.371, -2.09],
      [-0.374, -2.02],
      [-0.388, -1.94],
      [-0.415, -1.86],
      [-0.445, -1.78],
      [-0.452, -1.7],
      [-0.478, -1.64],
      [-0.514, -1.618],
      [-0.54, -1.622],
    ]),
    ...sag(iotEnd, iotDir, r.iot, 0.03).reverse(),
  ];
  const wan = [
    ...sag(plug(PORT.wan, back, PLUG_OUT.wan), back, r.wan, 0.03),
    ...desk(r.wan, [
      [-0.566, -2.33],
      [-0.592, -2.366],
      [-0.632, -2.388],
      [-0.676, DESK_BACK + 0.005],
    ]),
    ...overEdge(-0.7),
  ];
  // The power lead runs beside the LAN cable, behind the CRT in the same way.
  const power = [
    ...sag(plug(PORT.dc, side, PLUG_OUT.dc), side, POWER.radius, 0.024),
    ...desk(POWER.radius, [
      [-0.382, -2.2],
      [-0.386, -2.25],
      [-0.388, -2.3],
      [-0.384, -2.348],
      [-0.364, -2.377],
      [-0.322, -2.391],
      [-0.26, -2.398],
    ]),
  ];
  const make = (pts: Vector3[], radius: number) =>
    new DeskCable(new CatmullRomCurve3(pts, false, "centripetal"), radius);
  return {
    crt: make(crt, r.crt),
    iot: make(iot, r.iot),
    wan: make(wan, r.wan),
    power: make(power, POWER.radius),
  };
}

/** True where the photographed CRT hides a cable point (plate silhouette of the casing). */
function behindCrt(u: number, v: number, z: number) {
  return z < CRT_CASE.z1 && u > 655 && v < 657;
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
  phone: [number, number, number, number];
  cables: Record<CableId, [number, number][]>;
};

type PhoneMode = "lock" | "monitor" | "aod";
type PhoneNotice = { title: string; body: string; accent: string; at: number };

const PHONE_NOTICES: readonly Omit<PhoneNotice, "at">[] = [
  { title: "IFA Lab Net", body: "TLS 1.3 · Verified OK", accent: "#4be3ff" },
  { title: "IoT Node", body: "Telemetry synced · 24.8°C", accent: "#52f7a8" },
  { title: "Firewall", body: "DNS & HSTS active", accent: "#7da8ff" },
];

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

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
  // Animated OLED smartphone state.
  private phoneCanvas: HTMLCanvasElement;
  private phoneCtx: CanvasRenderingContext2D | null;
  private phoneTex: CanvasTexture;
  private phoneBody: Group;
  private phoneMode: PhoneMode = "lock";
  private phoneWake = 0.96;
  private phoneTime = 0;
  private phoneLastDraw = -1e9;
  private phoneFlashUntil = 0;
  private phoneNotice: PhoneNotice = { ...PHONE_NOTICES[0], at: 0 };
  private phoneNoticeIdx = 0;
  private phoneNextNotice = 6.5;
  private phoneSamples: number[] = Array.from({ length: 18 }, (_, i) => 0.32 + 0.16 * Math.sin(i * 0.55));

  constructor(
    private uniforms: Record<string, { value: unknown }>,
    private invalidate: () => void,
    anisotropy = 8,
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

    // The photographed CRT casing and its stand hide the cables that run under
    // and behind them.
    const hidden = new ShaderMaterial({
      vertexShader: "void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
      fragmentShader: "void main(){gl_FragColor=vec4(0.0);}",
    });
    hidden.colorWrite = false;
    {
      // The casing's front profile (rounded lower-left corner), extruded back.
      const c = CRT_CASE;
      const profile = new Shape();
      profile.moveTo(c.x0 + c.r, c.y0);
      profile.lineTo(c.x1, c.y0);
      profile.lineTo(c.x1, c.y1);
      profile.lineTo(c.x0, c.y1);
      profile.lineTo(c.x0, c.y0 + c.r);
      profile.quadraticCurveTo(c.x0, c.y0, c.x0 + c.r, c.y0);
      const casing = new ExtrudeGeometry(profile, {
        depth: c.z1 - c.z0,
        bevelEnabled: false,
        curveSegments: 8,
      });
      casing.translate(0, 0, c.z0);
      const b = CRT_STAND;
      const stand = new BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0);
      stand.translate((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
      for (const geo of [casing, stand]) {
        const occluder = new Mesh(geo, hidden);
        occluder.renderOrder = -2;
        this.group.add(occluder);
      }
    }
    // The desk top itself hides the WAN lead where it drops behind the desk.
    const top = new Mesh(new BoxGeometry(1.5, 0.001, 1.2), hidden);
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
    const phoneGroup = new Group();
    phoneGroup.position.set(PHONE.x, 0, PHONE.z);
    phoneGroup.rotation.y = PHONE.yaw;
    phoneGroup.add(new Mesh(buildPhoneStand(), material(netVertex, netFragment)));

    const pivotZ = PHONE.d * 0.44;
    const phoneBody = new Group();
    phoneBody.position.set(0, 0.0042, pivotZ);
    phoneBody.rotation.x = PHONE.tilt;
    const bodyMesh = new Mesh(buildPhone(), material(netVertex, netFragment));
    bodyMesh.position.z = -pivotZ;
    phoneBody.add(bodyMesh);
    this.phoneBody = phoneBody;

    // High-DPI 512x1024 OLED display with mipmaps + anisotropy for razor-sharp readability.
    this.phoneCanvas = document.createElement("canvas");
    this.phoneCanvas.width = 512;
    this.phoneCanvas.height = 1024;
    this.phoneCtx = this.phoneCanvas.getContext("2d");
    this.phoneTex = new CanvasTexture(this.phoneCanvas);
    this.phoneTex.minFilter = LinearMipmapLinearFilter;
    this.phoneTex.magFilter = LinearFilter;
    this.phoneTex.anisotropy = anisotropy;
    uniforms.uPhoneTex = { value: this.phoneTex };
    uniforms.uPhoneWake = { value: this.phoneWake };
    uniforms.uPhoneTime = { value: 0 };

    const screenGeo = new PlaneGeometry(PHONE.w - 0.0064, PHONE.d - 0.0082);
    screenGeo.rotateX(-Math.PI / 2);
    const screenMesh = new Mesh(screenGeo, material(phoneScreenVertex, phoneScreenFragment));
    screenMesh.position.set(0, PHONE.h + 0.00142, -pivotZ);
    phoneBody.add(screenMesh);
    phoneGroup.add(phoneBody);
    phoneGroup.updateMatrixWorld(true);
    this.group.add(phoneGroup);
    this.drawPhoneScreen(0);

    const lengths = {} as Record<CableId, number>;
    const lay = (
      curve: DeskCable,
      radius: number,
      albedo: [number, number, number],
      index: number,
    ) => {
      const tube = new TubeGeometry(curve, 120, radius, 8, false);
      const count = tube.getAttribute("position").count;
      tube.setAttribute(
        "aAlbedo",
        new BufferAttribute(
          new Float32Array(Array.from({ length: count }, () => albedo).flat()),
          3,
        ),
      );
      tube.setAttribute("aCable", new BufferAttribute(new Float32Array(count).fill(index), 1));
      this.group.add(new Mesh(tube, material(cableVertex, cableFragment)));
      // A soft contact shadow ribbon under the cable, wider and fainter where it hangs.
      const shadowMat = new ShaderMaterial({
        vertexShader: cableShadowVertex,
        fragmentShader: cableShadowFragment,
        transparent: true,
        depthWrite: false,
      });
      const ribbon = new Mesh(this.ribbon(curve, radius), shadowMat);
      ribbon.renderOrder = -0.5;
      this.group.add(ribbon);
    };
    for (const id of CABLE_IDS) {
      lengths[id] = this.curves[id].getLength();
      lay(this.curves[id], CABLE_RADIUS[id], CABLE_ALBEDO[id], CABLE_INDEX[id]);
    }
    // The power lead carries no pulses (its index matches none).
    lay(this.curves.power, POWER.radius, POWER.albedo, -5);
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

  /** Wake/pulse the phone screen (called when opening the phone hologram popup). */
  pulsePhone() {
    if (this.phoneMode === "aod") this.phoneMode = "lock";
    this.phoneFlashUntil = performance.now() + 1200;
    this.phoneNoticeIdx = (this.phoneNoticeIdx + 1) % PHONE_NOTICES.length;
    this.phoneNotice = { ...PHONE_NOTICES[this.phoneNoticeIdx], at: this.phoneTime };
    this.drawPhoneScreen(this.phoneTime);
    this.invalidate();
  }

  /** Cycle phone screen mode (Lock Screen -> Live Net Monitor -> Always-On Display). */
  togglePhone() {
    this.phoneMode =
      this.phoneMode === "lock" ? "monitor" : this.phoneMode === "monitor" ? "aod" : "lock";
    this.phoneFlashUntil = performance.now() + 900;
    this.phoneNoticeIdx = (this.phoneNoticeIdx + 1) % PHONE_NOTICES.length;
    this.phoneNotice = { ...PHONE_NOTICES[this.phoneNoticeIdx], at: this.phoneTime };
    this.drawPhoneScreen(this.phoneTime);
    this.invalidate();
  }

  /** Advance pulses, LEDs and the live OLED phone display; returns true when something changed. */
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
    const phoneActive = this.updatePhone(now, dt);
    // One more frame after the last blink or pulse, to show the settled state.
    const changed = moving || blinking || phoneActive || this.wasBusy;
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
        .getSpacedPoints(48)
        .filter((v) => v.y >= 0 && v.z > DESK_BACK)
        .map((v) => [v.z, projectToPlate(v.x, v.y, v.z)] as const)
        .filter(([z, [u, v]]) => !behindCrt(u, v, z))
        .map(([, p]) => p);
    // The antennas make the router's clickable area taller.
    const router = box(onRouter, ROUTER.w, ROUTER.d, ROUTER.h);
    router[1] -= 95;
    const pivotZ = PHONE.d * 0.44;
    this.phoneBody.updateMatrixWorld(true);
    const phonePts: [number, number][] = [];
    for (const sx of [-0.5, 0.5])
      for (const sz of [-0.5, 0.5])
        for (const y of [0, PHONE.h + 0.002]) {
          const v = this.phoneBody.localToWorld(
            new Vector3(sx * PHONE.w, y, sz * PHONE.d - pivotZ),
          );
          phonePts.push(projectToPlate(v.x, v.y, v.z));
        }
    return {
      router,
      iot: box(onIot, IOT.w, IOT.d, 0.014),
      phone: bounds(phonePts),
      cables,
    };
  }

  dispose() {
    for (const dispose of this.disposers) dispose();
    this.phoneTex.dispose();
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
      this.pulsePhoneNotice();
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

  private pulsePhoneNotice() {
    this.phoneFlashUntil = Math.max(this.phoneFlashUntil, performance.now() + 2200);
    this.phoneNoticeIdx = (this.phoneNoticeIdx + 1) % PHONE_NOTICES.length;
    this.phoneNotice = { ...PHONE_NOTICES[this.phoneNoticeIdx], at: this.phoneTime };
    this.invalidate();
  }

  private updatePhone(now: number, dt: number): boolean {
    const live = this.motion && dt > 0;
    if (live) this.phoneTime += dt;
    const t = this.phoneTime;

    // Periodically cycle subtle notification toast so the screen feels alive.
    if (live && t >= this.phoneNextNotice) {
      this.phoneNoticeIdx = (this.phoneNoticeIdx + 1) % PHONE_NOTICES.length;
      this.phoneNotice = { ...PHONE_NOTICES[this.phoneNoticeIdx], at: t };
      this.phoneNextNotice = t + 8.5;
    }

    const flashing = now < this.phoneFlashUntil;
    const baseWake = this.phoneMode === "aod" ? (flashing ? 0.88 : 0.34) : 1;
    const breath = live
      ? this.phoneMode === "aod"
        ? 0.06 * Math.sin(t * 1.6)
        : 0.05 * Math.sin(t * 1.1)
      : 0;
    const targetWake = Math.max(0.22, Math.min(1.12, baseWake + breath + (flashing ? 0.1 : 0)));
    const prevWake = this.phoneWake;
    this.phoneWake += (targetWake - this.phoneWake) * (live ? Math.min(1, dt * 6.5) : 1);

    this.uniforms.uPhoneWake.value = this.phoneWake;
    this.uniforms.uPhoneTime.value = t;

    // Redraw the 2D OLED canvas at ~16 fps while animating (or immediately on state change).
    const needDraw = live ? now - this.phoneLastDraw >= 62 : this.phoneLastDraw < 0;
    if (needDraw) {
      this.phoneLastDraw = now;
      if (live) {
        const { load } = getNetStats();
        this.phoneSamples.shift();
        this.phoneSamples.push(
          Math.max(0.12, Math.min(0.95, 0.28 + load * 0.48 + 0.18 * Math.sin(t * 3.1) + 0.08 * Math.cos(t * 5.7))),
        );
      }
      this.drawPhoneScreen(t);
    }

    return live || Math.abs(this.phoneWake - prevWake) > 0.002 || flashing;
  }

  private drawPhoneScreen(t: number) {
    const ctx = this.phoneCtx;
    if (!ctx) return;
    const W = 256;
    const H = 512;
    ctx.save();
    // Canvas is 512x1024 for crisp high-DPI text/icons; scale 2x so all layout coords stay 256x512.
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const stats = getNetStats();
    const cpu = Math.round(13 + stats.load * 44);
    const rtt = stats.rtt.toFixed(1);

    ctx.clearRect(0, 0, W, H);

    if (this.phoneMode === "aod") {
      // Deep black OLED Always-On Display with a softly breathing cyan ring and minimal clock.
      ctx.fillStyle = "#04070d";
      ctx.fillRect(0, 0, W, H);
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.8);
      const rg = ctx.createRadialGradient(W * 0.5, H * 0.42, 8, W * 0.5, H * 0.42, 118);
      rg.addColorStop(0, `rgba(64, 184, 255, ${0.22 + 0.12 * pulse})`);
      rg.addColorStop(0.6, `rgba(42, 92, 220, ${0.09 + 0.06 * pulse})`);
      rg.addColorStop(1, "rgba(4, 7, 13, 0)");
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);

      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(182, 228, 255, 0.88)";
      ctx.font = '600 66px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(`${hh}:${mm}`, W / 2, 195);
      ctx.fillStyle = "rgba(128, 178, 224, 0.68)";
      ctx.font = '500 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText("ALWAYS-ON · IFA LAB", W / 2, 232);

      // Subtle breathing notification orb at bottom center.
      ctx.beginPath();
      ctx.arc(W / 2, 342, 26 + pulse * 5, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(92, 226, 255, ${0.35 + 0.35 * pulse})`;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(W / 2, 342, 7, 0, Math.PI * 2);
      ctx.fillStyle = "#7ceeff";
      ctx.fill();
    } else if (this.phoneMode === "monitor") {
      // Live security & network telemetry app screen.
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#071525");
      bg.addColorStop(0.55, "#0a1e33");
      bg.addColorStop(1, "#071220");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle glowing aurora accent behind header.
      const ag = ctx.createRadialGradient(
        W * (0.5 + 0.18 * Math.sin(t * 0.9)),
        120,
        10,
        W * 0.5,
        140,
        165,
      );
      ag.addColorStop(0, "rgba(42, 224, 198, 0.28)");
      ag.addColorStop(1, "rgba(7, 21, 37, 0)");
      ctx.fillStyle = ag;
      ctx.fillRect(0, 0, W, H);

      // Header title.
      ctx.textAlign = "left";
      ctx.fillStyle = "#7cf6df";
      ctx.font = '700 15px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText("LIVE NET MONITOR", 22, 92);
      ctx.fillStyle = "#e8f8ff";
      ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(`${rtt} ms`, 22, 128);
      ctx.fillStyle = "#6ff5b7";
      ctx.font = '600 14px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(`CPU ${cpu}% · SECURE`, 22, 152);

      // Animated real-time waveform card.
      drawRoundRect(ctx, 18, 174, W - 36, 128, 16);
      ctx.fillStyle = "rgba(12, 36, 56, 0.82)";
      ctx.fill();
      ctx.strokeStyle = "rgba(92, 234, 224, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      const gx0 = 28;
      const gw = W - 56;
      const gy0 = 286;
      const gh = 92;
      this.phoneSamples.forEach((v, idx) => {
        const px = gx0 + (idx / (this.phoneSamples.length - 1)) * gw;
        const py = gy0 - v * gh;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = "#5cf5e0";
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Pulsing radar shield at lower half.
      const cx = W / 2;
      const cy = 382;
      const wave = (t * 0.65) % 1;
      for (const r of [24, 44, 62]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(86, 224, 240, 0.22)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 16 + wave * 50, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(104, 248, 214, ${(1 - wave) * 0.85})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.fillStyle = "#5ff8cc";
      ctx.fill();

      ctx.textAlign = "center";
      ctx.fillStyle = "#b9eef4";
      ctx.font = '600 13px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText("TLS 1.3 · PACKET OK", W / 2, 468);
    } else {
      // Lock screen with animated aurora wallpaper, live clock, and sliding notification card.
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#0b1938");
      bg.addColorStop(0.45, "#153263");
      bg.addColorStop(0.8, "#0f2247");
      bg.addColorStop(1, "#091229");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Drifting luminous aurora orbs.
      const ax1 = W * (0.28 + 0.24 * Math.sin(t * 0.55));
      const ay1 = H * (0.3 + 0.1 * Math.cos(t * 0.42));
      const g1 = ctx.createRadialGradient(ax1, ay1, 8, ax1, ay1, 145);
      g1.addColorStop(0, "rgba(72, 218, 255, 0.72)");
      g1.addColorStop(0.55, "rgba(54, 130, 255, 0.28)");
      g1.addColorStop(1, "rgba(11, 25, 56, 0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, W, H);

      const ax2 = W * (0.72 + 0.2 * Math.cos(t * 0.48));
      const ay2 = H * (0.64 + 0.12 * Math.sin(t * 0.62));
      const g2 = ctx.createRadialGradient(ax2, ay2, 10, ax2, ay2, 150);
      g2.addColorStop(0, "rgba(146, 98, 255, 0.65)");
      g2.addColorStop(0.55, "rgba(42, 198, 224, 0.24)");
      g2.addColorStop(1, "rgba(9, 18, 41, 0)");
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, W, H);

      // Animated horizon ribbons.
      ctx.beginPath();
      ctx.moveTo(0, H * 0.72);
      for (let x = 0; x <= W; x += 16) {
        const y = H * 0.68 + Math.sin(x * 0.025 + t * 1.2) * 20 + Math.cos(x * 0.015 - t * 0.8) * 12;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fillStyle = "rgba(16, 46, 96, 0.45)";
      ctx.fill();

      // Big crisp lock-screen clock.
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(218, 240, 255, 0.82)";
      ctx.font = '600 16px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      const dayLabel = d.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" });
      ctx.fillText(dayLabel.toUpperCase(), W / 2, 106);

      ctx.fillStyle = "#ffffff";
      ctx.font = '700 72px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      const colonAlpha = 0.65 + 0.35 * Math.sin(t * 3.14);
      ctx.fillText(hh, W / 2 - 44, 178);
      ctx.fillText(mm, W / 2 + 44, 178);
      ctx.fillStyle = `rgba(170, 232, 255, ${colonAlpha})`;
      ctx.fillText(":", W / 2, 174);

      // Live Activity telemetry pill.
      drawRoundRect(ctx, 24, 206, W - 48, 46, 14);
      ctx.fillStyle = "rgba(10, 24, 48, 0.68)";
      ctx.fill();
      ctx.strokeStyle = "rgba(128, 224, 255, 0.38)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(44, 229, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = "#52f7b4";
      ctx.fill();
      ctx.textAlign = "left";
      ctx.fillStyle = "#e8f8ff";
      ctx.font = '600 15px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(`NET ${rtt}ms · CPU ${cpu}%`, 58, 234);

      // Animated sliding notification toast card.
      const age = Math.max(0, t - this.phoneNotice.at);
      const slideIn = Math.min(1, age / 0.45);
      const ease = 1 - (1 - slideIn) ** 3;
      const ny = 274 + (1 - ease) * 28;
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.75 * ease;
      drawRoundRect(ctx, 20, ny, W - 40, 82, 18);
      ctx.fillStyle = "rgba(12, 28, 56, 0.78)";
      ctx.fill();
      ctx.strokeStyle = "rgba(155, 220, 255, 0.35)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // App accent badge.
      drawRoundRect(ctx, 32, ny + 18, 34, 34, 10);
      ctx.fillStyle = this.phoneNotice.accent;
      ctx.fill();
      ctx.fillStyle = "#081427";
      ctx.font = '800 16px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = "center";
      ctx.fillText("IF", 49, ny + 41);

      ctx.textAlign = "left";
      ctx.fillStyle = "#ffffff";
      ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(this.phoneNotice.title, 76, ny + 33);
      ctx.fillStyle = "#b8dcf7";
      ctx.font = '500 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(this.phoneNotice.body, 76, ny + 55);
      ctx.restore();

      // Subtle bottom quick-action icons.
      for (const bx of [54, W - 54]) {
        ctx.beginPath();
        ctx.arc(bx, 434, 18, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(10, 22, 44, 0.56)";
        ctx.fill();
        ctx.strokeStyle = "rgba(170, 215, 255, 0.32)";
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
      ctx.fillStyle = "#d9f0ff";
      ctx.beginPath();
      ctx.arc(54, 434, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(W - 54, 434, 5.5, 0, Math.PI * 2);
      ctx.strokeStyle = "#d9f0ff";
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Top Dynamic Island cutout & status bar (drawn on all modes for realism).
    drawRoundRect(ctx, W / 2 - 42, 16, 84, 24, 12);
    ctx.fillStyle = "#030508";
    ctx.fill();
    // Tiny front camera lens glint + glowing status indicator inside Dynamic Island.
    ctx.beginPath();
    ctx.arc(W / 2 + 24, 28, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#162b4d";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W / 2 + 25.3, 26.8, 1.5, 0, Math.PI * 2);
    ctx.fillStyle = "#6db6ff";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W / 2 - 22, 28, 3, 0, Math.PI * 2);
    ctx.fillStyle = this.phoneMode === "aod" ? "#2d7ab8" : "#4cf59b";
    ctx.fill();

    // Signal bars & battery indicator at top right.
    if (this.phoneMode !== "aod") {
      ctx.fillStyle = "rgba(235, 246, 255, 0.9)";
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(184 + i * 5, 31 - i * 2.5, 3, 4 + i * 2.5);
      }
      drawRoundRect(ctx, 210, 22, 24, 12, 3);
      ctx.strokeStyle = "rgba(235, 246, 255, 0.85)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = "#6cf5ad";
      ctx.fillRect(212.5, 24.5, 17, 7);
    }

    // Bottom home swipe bar.
    drawRoundRect(ctx, W / 2 - 46, H - 18, 92, 5, 2.5);
    ctx.fillStyle = this.phoneMode === "aod" ? "rgba(180, 215, 255, 0.25)" : "rgba(255, 255, 255, 0.78)";
    ctx.fill();
    ctx.restore();

    this.phoneTex.needsUpdate = true;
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

  /**
   * A flat strip under a cable on the desk (uv.x strength, uv.y across 0..1):
   * tight and dark where the cable lies on the desk, wider, fainter and pushed
   * toward the front left (away from the lamp and the window) where it hangs
   * from a plug, and none past the back edge.
   */
  private ribbon(curve: DeskCable, radius: number) {
    const n = 120;
    const pos = new Float32Array((n + 1) * 2 * 3);
    const uv = new Float32Array((n + 1) * 2 * 2);
    const index: number[] = [];
    const p = new Vector3();
    const tan = new Vector3();
    const side = new Vector3();
    for (let i = 0; i <= n; i++) {
      curve.getPointAt(i / n, p);
      curve.getTangentAt(i / n, tan);
      side.set(-tan.z, 0, tan.x);
      if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
      const h = Math.max(0, p.y - radius);
      side.normalize().multiplyScalar(radius * 3.2 + h * 0.9);
      const strength = p.z > DESK_BACK ? 1 - 0.8 * Math.min(1, h / 0.014) : 0;
      for (let k = 0; k < 2; k++) {
        const s = k ? 1 : -1;
        const o = (i * 2 + k) * 3;
        pos[o] = p.x + side.x * s + 0.0006 - h * 0.35;
        pos[o + 1] = 0.00025;
        pos[o + 2] = Math.max(p.z, DESK_BACK) + side.z * s + 0.0004 + h * 0.25;
        uv[(i * 2 + k) * 2] = strength;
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
