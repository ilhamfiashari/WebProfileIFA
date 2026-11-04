import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import { plateToWorld, projectToPlate } from "./desk-geometry";
import type { DeskPlate } from "./desk-renderer";
import {
  approach,
  capsule,
  clamp,
  cylinder,
  ellipsoid,
  type Material,
  mergeParts,
  type Part,
  place,
  smooth,
  TAG,
  torus,
} from "./mascot-parts";
import { footFragment, footVertex, mascotFragment, mascotVertex } from "./mascot-shaders";
import { onStudioEvent } from "./studio-events";

/**
 * The elastic professor: an original IFA collectible figure (blue suit,
 * glasses, an IFA lapel pin) on a round display base labelled "IFA LAB",
 * standing on the desk in front of the book stack. It lives in the desk
 * renderer's scene, so the solved camera, the room lights and the desk
 * shadows are shared.
 *
 * The arms are a spring rig: each hand is a damped spring chasing a gesture
 * target, and the arm is a tube swept along a cubic Bézier from the shoulder
 * to the wrist whose inner control points trail the hand's velocity. The hand
 * is placed on the curve's end, so it can never come off the arm; the sleeve
 * thins as it stretches, keeping roughly its volume.
 */
export const PROFESSOR = { x: -0.68, z: -1.7, yaw: 0.34, height: 0.145, scale: 1.83 } as const;
/** The long stretch keeps about the reach it had at the earlier 1.22 scale, inside the desk canvas. */
const REACH = 1.22 / PROFESSOR.scale;

const M = {
  base: { albedo: [0.018, 0.018, 0.02], metal: 0.15, rough: 0.36, coat: 0.6 },
  label: { albedo: [0.018, 0.018, 0.02], metal: 0.15, rough: 0.36, coat: 0.6, tag: TAG.label },
  gold: { albedo: [0.8, 0.56, 0.24], metal: 1, rough: 0.26, coat: 0 },
  shoe: { albedo: [0.045, 0.022, 0.01], metal: 0, rough: 0.3, coat: 0.5 },
  trousers: { albedo: [0.011, 0.014, 0.032], metal: 0, rough: 0.82, coat: -0.25 },
  jacket: { albedo: [0.02, 0.072, 0.3], metal: 0, rough: 0.74, coat: -0.35, tag: TAG.jacket },
  sleeve: { albedo: [0.02, 0.072, 0.3], metal: 0, rough: 0.74, coat: -0.35 },
  skin: { albedo: [0.44, 0.235, 0.14], metal: 0, rough: 0.55, coat: 0, tag: TAG.skin },
  hair: { albedo: [0.02, 0.012, 0.008], metal: 0, rough: 0.48, coat: -0.3 },
  frame: { albedo: [0.02, 0.02, 0.022], metal: 0.85, rough: 0.24, coat: 0 },
  eye: { albedo: [0.008, 0.006, 0.005], metal: 0, rough: 0.06, coat: 1 },
  cuff: { albedo: [0.62, 0.64, 0.66], metal: 0, rough: 0.7, coat: -0.15 },
  mouth: { albedo: [0.17, 0.045, 0.04], metal: 0, rough: 0.5, coat: 0 },
  badge: { albedo: [0.8, 0.56, 0.24], metal: 1, rough: 0.3, coat: 0, tag: TAG.badge },
} satisfies Record<string, Material>;

/** Light gain per plate: the corner sits close to the blue shelf neon. */
const GAIN: Record<DeskPlate, number> = { sunrise: 0.95, day: 1, dusk: 0.86, night: 0.72 };

/** Hips (torso pivot), neck (head pivot) and shoulders, in figure space. */
const HIPS = 0.048;
const NECK = new Vector3(0, 0.108, 0);
const SHOULDER_Y = 0.0965;
const SHOULDER_X = 0.0166;
const REST_ARM = 0.034;

const RINGS = 26;
const RADIAL = 10;

type GestureKind = "wave" | "hello" | "stretch" | "point" | "reach";
type Gesture = { kind: GestureKind; start: number; dur: number };
type Arm = {
  side: -1 | 1;
  hand: Vector3;
  vel: Vector3;
  mesh: Mesh;
  handMesh: Mesh;
  geo: BufferGeometry;
};

function labelTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 34px "Helvetica Neue", Helvetica, Arial, sans-serif';
    ctx.letterSpacing = "9px";
    ctx.fillText("IFA LAB", 256, 34);
  }
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

function buildBody() {
  const parts: Part[] = [];
  const add = (geo: BufferGeometry, mat: Material) => parts.push({ geo, mat });
  // Display base: an open side band carries the label; caps and a gold rim.
  const side = new CylinderGeometry(0.033, 0.0335, 0.0078, 64, 1, true, Math.PI, Math.PI * 2);
  add(place(side, [0, 0.0039, 0]), M.label);
  add(
    place(new CircleGeometry(0.033, 64), [0, 0.0078, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]),
    M.base,
  );
  add(torus(0.0331, 0.0007, [0, 0.0076, 0]), M.gold);
  for (const x of [-1, 1]) {
    add(ellipsoid([0.0062, 0.004, 0.0105], [x * 0.0078, 0.0118, 0.0035], 18), M.shoe);
    add(capsule(0.0058, 0.026, [x * 0.0075, 0.032, 0]), M.trousers);
  }
  return mergeParts(parts);
}

function buildTorso() {
  const parts: Part[] = [];
  const add = (geo: BufferGeometry, mat: Material) => parts.push({ geo, mat });
  const profile = [
    [0.0001, 0.046],
    [0.016, 0.047],
    [0.0168, 0.054],
    [0.0158, 0.068],
    [0.017, 0.085],
    [0.0172, 0.094],
    [0.015, 0.1],
    [0.0095, 0.104],
    [0.0001, 0.105],
  ].map(([r, y]) => new Vector2(r, y));
  add(place(new LatheGeometry(profile, 40), [0, 0, 0], [1, 1, 0.72]), M.jacket);
  for (const x of [-1, 1])
    add(ellipsoid([0.0058, 0.0056, 0.0058], [x * 0.0158, 0.0958, 0], 18), M.sleeve);
  add(cylinder(0.0042, 0.008, [0, 0.106, 0]), M.skin);
  add(cylinder(0.0026, 0.0008, [0.0088, 0.088, 0.0109], [Math.PI / 2, 0, -0.45], 20), M.badge);
  return mergeParts(parts);
}

function buildHead() {
  const parts: Part[] = [];
  const add = (geo: BufferGeometry, mat: Material) => parts.push({ geo, mat });
  add(ellipsoid([0.0142, 0.0158, 0.014], [0, 0.0155, 0.0005], 32), M.skin);
  for (const x of [-1, 1]) {
    add(ellipsoid([0.0025, 0.0042, 0.0022], [x * 0.014, 0.0145, -0.0005], 12), M.skin);
    // Glasses: round rims, temples running back to the ears.
    add(torus(0.004, 0.00055, [x * 0.0052, 0.0165, 0.0142], [0, x * 0.14, 0]), M.frame);
    add(capsule(0.0005, 0.011, [x * 0.0096, 0.0168, 0.0078], [Math.PI / 2, 0, 0]), M.frame);
    add(
      capsule(0.0006, 0.0034, [x * 0.0052, 0.0219, 0.0136], [0, 0, Math.PI / 2 - x * 0.16]),
      M.hair,
    );
  }
  add(capsule(0.0005, 0.0015, [0, 0.0171, 0.0149], [0, 0, Math.PI / 2]), M.frame);
  const cap = new SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
  add(place(cap, [0, 0.0162, -0.0008], [0.015, 0.0166, 0.0149], [-0.42, 0, 0]), M.hair);
  add(ellipsoid([0.0088, 0.0042, 0.0062], [0.0018, 0.0296, 0.0052], 18, [0.25, 0, 0.18]), M.hair);
  add(ellipsoid([0.0016, 0.0019, 0.0015], [0, 0.0128, 0.0147], 12), M.skin);
  add(
    torus(0.003, 0.00055, [0, 0.0094, 0.0129], [-0.3, 0, Math.PI * 1.125], Math.PI * 0.75),
    M.mouth,
  );
  return mergeParts(parts);
}

function buildEyes() {
  return mergeParts(
    [-1, 1].map((x) => ({
      geo: ellipsoid([0.0017, 0.0021, 0.0011], [x * 0.005, 0, 0], 12),
      mat: M.eye,
    })),
  );
}

/** A hand: shirt cuff at the wrist (origin), palm and thumb along -y. */
function buildHand(side: -1 | 1) {
  return mergeParts([
    { geo: cylinder(0.0042, 0.0024, [0, -0.0004, 0], [0, 0, 0], 18), mat: M.cuff },
    { geo: ellipsoid([0.0036, 0.005, 0.0026], [0, -0.0054, 0], 16), mat: M.skin },
    {
      geo: ellipsoid([0.0013, 0.0027, 0.0013], [-side * 0.0032, -0.004, 0.001], 10, [
        0,
        0,
        side * 0.5,
      ]),
      mat: M.skin,
    },
  ]);
}

function tubeGeometry() {
  const geo = new BufferGeometry();
  const verts = RINGS * (RADIAL + 1);
  geo.setAttribute("position", new BufferAttribute(new Float32Array(verts * 3), 3));
  geo.setAttribute("normal", new BufferAttribute(new Float32Array(verts * 3), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(verts * 2), 2));
  const m = M.sleeve;
  geo.setAttribute(
    "aAlbedo",
    new BufferAttribute(new Float32Array(Array.from({ length: verts }, () => m.albedo).flat()), 3),
  );
  geo.setAttribute(
    "aMat",
    new BufferAttribute(
      new Float32Array(Array.from({ length: verts }, () => [m.metal, m.rough, m.coat, 0]).flat()),
      4,
    ),
  );
  const index: number[] = [];
  for (let i = 0; i < RINGS - 1; i++)
    for (let j = 0; j < RADIAL; j++) {
      const a = i * (RADIAL + 1) + j;
      const b = a + RADIAL + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  geo.setIndex(index);
  return geo;
}

const bezier = (p0: Vector3, p1: Vector3, p2: Vector3, p3: Vector3, t: number, out: Vector3) => {
  const u = 1 - t;
  return out
    .copy(p0)
    .multiplyScalar(u * u * u)
    .addScaledVector(p1, 3 * u * u * t)
    .addScaledVector(p2, 3 * u * t * t)
    .addScaledVector(p3, t * t * t);
};
const bezierTangent = (
  p0: Vector3,
  p1: Vector3,
  p2: Vector3,
  p3: Vector3,
  t: number,
  out: Vector3,
) => {
  const u = 1 - t;
  return out
    .copy(p1)
    .sub(p0)
    .multiplyScalar(3 * u * u)
    .addScaledVector(p2.clone().sub(p1), 6 * u * t)
    .addScaledVector(p3.clone().sub(p2), 3 * t * t)
    .normalize();
};

export class Professor {
  readonly group = new Group();
  private torso = new Group();
  private head = new Group();
  private eyes: Mesh;
  private arms: Arm[];
  private material: ShaderMaterial;
  private foot: ShaderMaterial;
  private label: CanvasTexture;
  private disposers: (() => void)[] = [];
  private time = 0;
  private motion = true;
  private gesture: Gesture | null = null;
  private nextIdle = 9;
  private nextBlink = 2.5;
  private blink = -1;
  private clicks = 0;
  private lastPoint = -1e9;
  private lastHello = -1e9;
  private lookTarget: Vector3 | null = null;
  private crtTarget = new Vector3();
  private look = { yaw: 0, pitch: 0 };
  private dirty = true;
  // Scratch vectors (the rig runs every frame without allocating).
  private p0 = new Vector3();
  private p1 = new Vector3();
  private p2 = new Vector3();
  private c = new Vector3();
  private t = new Vector3();
  private n = new Vector3();
  private b = new Vector3();
  private tmp = new Vector3();

  constructor(
    private uniforms: Record<string, { value: unknown }>,
    private invalidate: () => void,
  ) {
    this.label = labelTexture();
    uniforms.uMascotGain = { value: 1 };
    uniforms.uLabel = { value: this.label };
    uniforms.uFoot = { value: new Vector4(PROFESSOR.x, PROFESSOR.z, 0.0333 * PROFESSOR.scale, 0) };
    uniforms.uFootCast = { value: 0.3 };
    this.material = new ShaderMaterial({
      vertexShader: mascotVertex,
      fragmentShader: mascotFragment,
      uniforms,
      defines: { PROFESSOR: "" },
    });
    const g = this.group;
    g.position.set(PROFESSOR.x, 0, PROFESSOR.z);
    g.rotation.y = PROFESSOR.yaw;
    // Modelled 14.5 cm tall; shown at about 26.5 cm, taller than the book stack (as in the target).
    g.scale.setScalar(PROFESSOR.scale);
    g.add(new Mesh(buildBody(), this.material));
    this.torso.position.y = HIPS;
    g.add(this.torso);
    const torsoMesh = new Mesh(buildTorso(), this.material);
    torsoMesh.position.y = -HIPS;
    this.torso.add(torsoMesh);
    this.head.position.set(NECK.x, NECK.y - HIPS, NECK.z);
    this.torso.add(this.head);
    this.head.add(new Mesh(buildHead(), this.material));
    this.eyes = new Mesh(buildEyes(), this.material);
    this.eyes.position.set(0, 0.0165, 0.0133);
    this.head.add(this.eyes);
    this.arms = ([-1, 1] as const).map((side) => {
      const geo = tubeGeometry();
      const mesh = new Mesh(geo, this.material);
      mesh.frustumCulled = false;
      g.add(mesh);
      const handMesh = new Mesh(buildHand(side), this.material);
      handMesh.matrixAutoUpdate = false;
      g.add(handMesh);
      const hand = this.restHand(side, new Vector3());
      return { side, hand, vel: new Vector3(), mesh, handMesh, geo };
    });

    // Soft contact shadow and a short cast shadow toward the front left.
    this.foot = new ShaderMaterial({
      vertexShader: footVertex,
      fragmentShader: footFragment,
      uniforms,
      transparent: true,
      depthWrite: false,
    });
    const foot = new Mesh(new PlaneGeometry(0.2, 0.2), this.foot);
    foot.rotation.x = -Math.PI / 2;
    foot.position.set(PROFESSOR.x - 0.01, 0.0003, PROFESSOR.z + 0.01);
    foot.renderOrder = -0.5;
    this.disposers.push(() => foot.geometry.dispose());
    // Added beside the figure (desk space), not inside its turned group.
    this.shadow = foot;

    g.updateMatrixWorld(true);
    // The CRT casing's left edge, above the router antennas.
    this.crtTarget.set(...plateToWorld(572, 488, -1.84));

    this.disposers.push(
      onStudioEvent("command", (detail) => {
        if (!this.motion) return;
        const gap = detail.source === "user" ? 4 : 14;
        if (this.time - this.lastPoint < gap || this.gesture) return;
        this.lastPoint = this.time;
        this.start("point", 2.4);
      }),
    );
    this.pose(0);
  }

  /** The figure's contact shadow (a desk-space mesh for the caller's scene). */
  readonly shadow: Mesh;

  setPlate(plate: DeskPlate) {
    this.uniforms.uMascotGain.value = GAIN[plate];
    this.uniforms.uFootCast.value = plate === "night" ? 0.22 : 0.3;
  }

  setMotion(motion: boolean) {
    if (motion === this.motion) return;
    this.motion = motion;
    this.gesture = null;
    this.lookTarget = null;
    this.dirty = true;
    if (!motion) this.pose(0);
    this.invalidate();
  }

  /** Where the visitor's pointer is (a world point in front of the camera), or null. */
  lookAt(point: [number, number, number] | null) {
    if (!this.motion) return;
    if (!point) this.lookTarget = null;
    else (this.lookTarget ??= new Vector3()).set(...point);
  }

  /** The pointer came onto the figure: a small greeting, at most every few seconds. */
  hover() {
    if (!this.motion || this.gesture || this.time - this.lastHello < 5) return;
    this.lastHello = this.time;
    this.start("hello", 1.8);
  }

  /** A click: alternately a wave and a long elastic stretch. */
  poke() {
    if (!this.motion) return;
    this.start(this.clicks++ % 2 ? "stretch" : "wave", this.clicks % 2 ? 2.4 : 2.8);
  }

  /** Plate-pixel box of the figure at rest (for the click target). */
  hitRect(): [number, number, number, number] {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const [x, y, z] of [
      [-0.034, 0, 0.034],
      [0.034, 0, 0.034],
      [-0.03, PROFESSOR.height, 0],
      [0.03, PROFESSOR.height, 0],
      [-0.034, 0, -0.034],
      [0.034, 0, -0.034],
    ]) {
      const p = this.group.localToWorld(new Vector3(x, y, z));
      const [u, v] = projectToPlate(p.x, p.y, p.z);
      x0 = Math.min(x0, u);
      x1 = Math.max(x1, u);
      y0 = Math.min(y0, v);
      y1 = Math.max(y1, v);
    }
    return [x0, y0, x1, y1];
  }

  /**
   * Advance the rig. Returns 0 when nothing moved, 1 for the ambient idle
   * (breathing, blinking, head drift) and 2 while a gesture plays.
   */
  frame(dt: number): number {
    if (!this.motion) {
      if (!this.dirty) return 0;
      this.dirty = false;
      return 2;
    }
    if (dt <= 0) {
      if (!this.dirty) return 0;
      this.dirty = false;
      return 2;
    }
    this.time += dt;
    const now = this.time;
    if (this.gesture && now - this.gesture.start > this.gesture.dur) this.gesture = null;
    if (!this.gesture && now > this.nextIdle) {
      this.start(Math.random() < 0.55 ? "reach" : "hello", 1.9);
      this.nextIdle = now + 13 + Math.random() * 9;
    }
    if (now > this.nextBlink) {
      this.blink = now;
      this.nextBlink = now + 2.4 + Math.random() * 3.6;
    }
    this.pose(dt);
    const springing = this.arms.some((arm) => arm.vel.lengthSq() > 1e-6);
    return this.gesture || springing ? 2 : 1;
  }

  dispose() {
    for (const dispose of this.disposers) dispose();
    this.group.traverse((object) => {
      if (object instanceof Mesh) object.geometry.dispose();
    });
    this.material.dispose();
    this.foot.dispose();
    this.label.dispose();
  }

  // --- Internals -------------------------------------------------------------

  private start(kind: GestureKind, dur: number) {
    this.gesture = { kind, start: this.time, dur };
    this.nextIdle = Math.max(this.nextIdle, this.time + dur + 8);
    this.invalidate();
  }

  private shoulder(side: number, out: Vector3) {
    return this.torso.localToWorld(out.set(side * SHOULDER_X, SHOULDER_Y - HIPS, 0.0005));
  }

  /** Rest hand position (figure space): beside the hip, slightly forward. */
  private restHand(side: number, out: Vector3) {
    return out.set(side * (SHOULDER_X + 0.0045), SHOULDER_Y - REST_ARM, 0.0065);
  }

  /** Gesture target for one hand (figure space) and the arc that bends the arm. */
  private target(arm: Arm, out: Vector3, arc: Vector3) {
    const side = arm.side;
    this.restHand(side, out);
    arc.set(0, 0, 0);
    const g = this.gesture;
    // Without motion the figure holds one friendly pose: the right-hand side waving.
    if (!this.motion) {
      if (side === 1) out.set(0.042, SHOULDER_Y + 0.03, 0.014);
      return;
    }
    if (!g) return;
    const u = (this.time - g.start) / g.dur;
    const e = smooth(0, 0.16, u) * (1 - smooth(0.78, 1, u));
    const t = this.time - g.start;
    const s = this.tmp;
    if (g.kind === "wave" && side === 1) {
      s.set(0.042 + 0.012 * Math.sin(t * 15), SHOULDER_Y + 0.034 + 0.004 * Math.cos(t * 30), 0.014);
    } else if (g.kind === "hello" && side === 1) {
      s.set(0.036 + 0.007 * Math.sin(t * 14), SHOULDER_Y + 0.016, 0.018);
    } else if (g.kind === "stretch" && side === -1) {
      // The long elastic reach up and out over the books, waving at the far end.
      s.set(
        (-0.105 + 0.018 * Math.sin(t * 11)) * REACH * 0.8,
        SHOULDER_Y + (0.07 + 0.01 * Math.cos(t * 11)) * REACH,
        0.03 * REACH,
      );
      arc.set(0, 0.55, 0.25).multiplyScalar(e);
    } else if (g.kind === "point" && side === 1) {
      // Point at the CRT: the arm arcs up over the router.
      this.group.worldToLocal(s.copy(this.crtTarget));
      s.y += 0.004 * Math.sin(t * 9) * smooth(0.3, 0.5, u);
      arc.set(0, 1, 0.1).multiplyScalar(e);
    } else if (g.kind === "reach") {
      s.set(side * 0.012, SHOULDER_Y + 0.072, -0.002);
      arc.set(side * 0.3, 0, 0).multiplyScalar(e);
    } else return;
    out.lerp(s, e);
  }

  private pose(dt: number) {
    const now = this.time;
    const live = this.motion && dt > 0;
    // Breathing and a slow weight shift.
    const breath = live ? Math.sin(now * 1.7) : 0;
    this.torso.scale.set(1 + breath * 0.004, 1 + breath * 0.006, 1 + breath * 0.004);
    this.torso.rotation.z = live ? Math.sin(now * 0.43) * 0.018 : 0;
    this.torso.rotation.x = live ? Math.sin(now * 0.31) * 0.01 : 0;

    // Head: toward the pointer, the CRT while pointing at it, or an idle drift.
    let yaw = live ? Math.sin(now * 0.37) * 0.16 : -0.12;
    let pitch = live ? Math.sin(now * 0.29) * 0.05 + 0.05 : 0.1;
    let tilt = live ? Math.sin(now * 0.23) * 0.05 : 0.08;
    const focus =
      this.gesture?.kind === "point"
        ? this.crtTarget
        : this.gesture?.kind === "stretch"
          ? null
          : this.lookTarget;
    if (this.gesture?.kind === "stretch") {
      yaw = 0.55;
      pitch = 0.32;
      tilt = -0.08;
    } else if (focus) {
      const d = this.group.worldToLocal(this.tmp.copy(focus)).sub(NECK);
      yaw = clamp(Math.atan2(d.x, d.z), -0.75, 0.75);
      pitch = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.3, 0.35);
      tilt = -yaw * 0.12;
    }
    const rate = 7;
    this.look.yaw = live ? approach(this.look.yaw, yaw, rate, dt) : yaw;
    this.look.pitch = live ? approach(this.look.pitch, pitch, rate, dt) : pitch;
    this.head.rotation.set(-this.look.pitch, this.look.yaw, tilt, "YXZ");
    // Blink: 140 ms.
    const b = this.blink >= 0 ? (now - this.blink) / 0.14 : 2;
    this.eyes.scale.y = b < 1 ? 0.12 + 0.88 * Math.abs(b * 2 - 1) : 1;
    this.group.updateMatrixWorld(true);

    const target = new Vector3();
    const arc = new Vector3();
    for (const arm of this.arms) {
      this.target(arm, target, arc);
      if (!live) {
        arm.hand.copy(target);
        arm.vel.set(0, 0, 0);
      } else {
        // Under-damped spring (ζ ≈ 0.33), sub-stepped for stability at 30 fps.
        const k = this.gesture ? 150 : 95;
        const c = 2 * 0.33 * Math.sqrt(k);
        const steps = Math.ceil(dt / (1 / 120));
        const h = dt / steps;
        for (let i = 0; i < steps; i++) {
          this.tmp.copy(target).sub(arm.hand).multiplyScalar(k).addScaledVector(arm.vel, -c);
          arm.vel.addScaledVector(this.tmp, h);
          arm.hand.addScaledVector(arm.vel, h);
        }
        if (arm.vel.lengthSq() < 1e-6 && arm.hand.distanceToSquared(target) < 1e-9)
          arm.vel.set(0, 0, 0);
      }
      this.sweep(arm, arc);
    }
  }

  /** Rebuild one sleeve along its Bézier and place the hand on its end. */
  private sweep(arm: Arm, arc: Vector3) {
    const S = this.group.worldToLocal(this.shoulder(arm.side, this.p0));
    const H = arm.hand;
    const D = this.c.copy(H).sub(S);
    const len = Math.max(0.001, D.length());
    D.divideScalar(len);
    const stretch = smooth(0.04, 0.1, len);
    const rest = this.n.set(arm.side * 0.25, -1, 0.15).normalize();
    const out = this.b.copy(rest).lerp(D, stretch).normalize();
    const p1 = this.p1
      .copy(S)
      .addScaledVector(out, len * 0.36)
      .addScaledVector(arc, len * 0.35)
      .addScaledVector(arm.vel, -0.008);
    const p2 = this.p2
      .copy(H)
      .addScaledVector(out, -len * 0.3)
      .addScaledVector(arc, len * 0.2)
      .addScaledVector(arm.vel, -0.018);
    // It thins as it stretches, but never below 90 % (at full stretch it must still read as an arm).
    const thin = clamp(Math.sqrt(REST_ARM / len), 0.9, 1.04);
    const pos = arm.geo.getAttribute("position") as BufferAttribute;
    const nor = arm.geo.getAttribute("normal") as BufferAttribute;
    const P = pos.array as Float32Array;
    const Nn = nor.array as Float32Array;
    const C = new Vector3();
    const T = this.t;
    const ref = new Vector3(0, 0, 1);
    const normal = new Vector3();
    const binormal = new Vector3();
    for (let i = 0; i < RINGS; i++) {
      const t = i / (RINGS - 1);
      bezier(S, p1, p2, H, t, C);
      bezierTangent(S, p1, p2, H, Math.min(0.999, Math.max(0.001, t)), T);
      if (i === 0) {
        normal.crossVectors(T, ref);
        if (normal.lengthSq() < 1e-6) normal.set(1, 0, 0);
        normal.normalize();
      } else normal.addScaledVector(T, -normal.dot(T)).normalize();
      binormal.crossVectors(T, normal);
      // A gentle elbow bulge at rest; thinner as the arm stretches.
      const r = (0.0052 - 0.0009 * t) * thin * (1 + 0.06 * Math.sin(t * Math.PI));
      for (let j = 0; j <= RADIAL; j++) {
        const a = (j / RADIAL) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const o = (i * (RADIAL + 1) + j) * 3;
        const nx = normal.x * ca + binormal.x * sa;
        const ny = normal.y * ca + binormal.y * sa;
        const nz = normal.z * ca + binormal.z * sa;
        P[o] = C.x + nx * r;
        P[o + 1] = C.y + ny * r;
        P[o + 2] = C.z + nz * r;
        Nn[o] = nx;
        Nn[o + 1] = ny;
        Nn[o + 2] = nz;
      }
    }
    pos.needsUpdate = true;
    nor.needsUpdate = true;
    // The hand continues the sleeve's end tangent, palm toward the camera.
    const y = T.clone().negate();
    const z = new Vector3(0, 0.2, 1).addScaledVector(y, -new Vector3(0, 0.2, 1).dot(y)).normalize();
    const x = new Vector3().crossVectors(y, z);
    const m = new Matrix4().makeBasis(x, y, z);
    m.setPosition(H);
    arm.handMesh.matrix.copy(m);
    arm.handMesh.matrixWorldNeedsUpdate = true;
  }
}
