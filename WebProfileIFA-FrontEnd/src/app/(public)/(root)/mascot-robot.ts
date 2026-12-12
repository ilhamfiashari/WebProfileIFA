import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  NoBlending,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Quaternion,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from "three";
import { DESK_CAMERA, DESK_LANDMARKS, plateToWorld, projectToPlate } from "./desk-geometry";
import type { DeskPlate } from "./desk-renderer";
import type { LampTone } from "./desk-settings";
import { Exhaust, FLAME_TINT } from "./mascot-exhaust";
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
  type Rgb,
  smooth,
  TAG,
  torus,
} from "./mascot-parts";
import {
  auraFragment,
  auraVertex,
  glowFragment,
  glowVertex,
  mascotFragment,
  mascotVertex,
  trailFragment,
  trailVertex,
  vfxFragment,
  vfxVertex,
  wallFragment,
  wallVertex,
  wingEnergyFragment,
  wingEnergyVertex,
} from "./mascot-shaders";
import type { FrameClock, FrameInfo, RenderTier } from "./render-clock";
import { studioAudio } from "./studio-audio";

/**
 * The flying robot: an original IFA collectible (red paint and gold, round
 * helmet with a visor band and two round eyes, a crest fin, ear pods, a
 * hexagonal chest core, palm and sole repulsors, a small jet pack). It flies
 * throughout the studio, rendered in front of the physical objects by its
 * own canvas with the desk's solved camera, on the studio clock.
 *
 * Flight is a damped spring chasing a target that runs along authored
 * Catmull-Rom routes, so it accelerates, overshoots a little and settles;
 * the body leans into its thrust, aligns with the velocity at speed and
 * banks into turns. Its projected bounds stay inside the studio edges.
 *
 * A double-click in the scene sends it there (`follow`): it flies to the
 * point with the same spring, hovers facing the viewer, follows the pointer
 * for a few seconds and goes back to its patrol after ~6 s idle (or on Esc).
 * It can follow across the monitor, window and desk in every direction.
 */
const PLATE_W = 1774;
const PLATE_H = 887;
/** The full plate, so neither the model nor its exhaust is clipped by objects. */
export const ROBOT_REGION = { x: 0, y: 0, width: PLATE_W, height: PLATE_H } as const;
/** The pegboard plane (metres). */
const WALL_Z = -2.405;
/** Leave space for the thruster glow around the outer edge of the scene. */
const FLIGHT_AREA: [number, number, number, number] = [24, 24, PLATE_W - 24, PLATE_H - 24];
/** Following brings the robot a little closer to the viewer. */
const FOLLOW_Z = -1.8;
/** Seconds a double-click keeps steering by the pointer, and the idle time before patrol resumes. */
const FOLLOW_POINTER = 4;
const FOLLOW_IDLE = 6;
/**
 * The model is built 13 cm tall; shown at about 23 cm (1.5× the first cut),
 * near the target's flyer size.
 */
const SCALE = 1.77;
const HOME = plateToWorld(1132, 170, -2.2);

const PHASES: Record<
  DeskPlate,
  { sky: Rgb; ground: Rgb; win: Rgb; fill: Rgb; crt: number; gain: number }
> = {
  sunrise: {
    sky: [0.17, 0.145, 0.15],
    ground: [0.12, 0.07, 0.04],
    win: [0.62, 0.4, 0.26],
    fill: [0.04, 0.06, 0.15],
    crt: 0.9,
    gain: 1,
  },
  day: {
    sky: [0.23, 0.215, 0.21],
    ground: [0.14, 0.085, 0.05],
    win: [0.58, 0.55, 0.5],
    fill: [0.01, 0.01, 0.012],
    crt: 0.25,
    gain: 1,
  },
  dusk: {
    sky: [0.14, 0.115, 0.125],
    ground: [0.1, 0.058, 0.03],
    win: [0.46, 0.26, 0.15],
    fill: [0.04, 0.06, 0.15],
    crt: 1,
    gain: 0.95,
  },
  night: {
    sky: [0.065, 0.075, 0.115],
    ground: [0.06, 0.035, 0.02],
    win: [0.05, 0.07, 0.14],
    fill: [0.06, 0.1, 0.28],
    crt: 1.15,
    gain: 0.9,
  },
};
const LAMP_TONES: Record<LampTone, Rgb> = {
  warm: [1, 0.56, 0.26],
  neutral: [1, 0.8, 0.6],
  cool: [0.78, 0.86, 1],
};

export type EvolutionLevel = 0 | 1 | 2;

export type RobotManeuverId =
  | "scout-loop"
  | "barrel-roll"
  | "figure-eight"
  | "hover-salute"
  | "wing-split-s"
  | "phoenix-vortex"
  | "wing-scythe"
  | "sky-dive-flare"
  | "strafe-barrage"
  | "orbital-strike"
  | "evasive-jink"
  | "overdrive-nova";

export type RobotManeuverInfo = {
  id: RobotManeuverId;
  idName: string;
  enName: string;
};

export const ROBOT_MANEUVERS_BY_LEVEL: Record<EvolutionLevel, readonly RobotManeuverInfo[]> = {
  0: [
    { id: "scout-loop", idName: "Looping Vertikal", enName: "Vertical Loop" },
    { id: "barrel-roll", idName: "Barrel Roll", enName: "Barrel Roll" },
    { id: "figure-eight", idName: "Angka Delapan", enName: "Figure-8 Sweep" },
    { id: "hover-salute", idName: "Putar 360° & Hormat", enName: "360° Salute" },
  ],
  1: [
    { id: "wing-split-s", idName: "Split-S Sayap Plasma", enName: "Plasma Split-S" },
    { id: "phoenix-vortex", idName: "Spiral Biru Menanjak", enName: "Azure Helix" },
    { id: "wing-scythe", idName: "Slalom Bilah Sayap", enName: "Wing-Blade Slalom" },
    { id: "sky-dive-flare", idName: "Tukik & Bentang Sayap", enName: "Dive & Wing Flare" },
  ],
  2: [
    { id: "strafe-barrage", idName: "Serbuan Strafe + Misil", enName: "Strafe Barrage" },
    { id: "orbital-strike", idName: "Orbit 360° + Hantam", enName: "Orbital Strike" },
    { id: "evasive-jink", idName: "Elak High-G + Salvo", enName: "High-G Combat Jink" },
    { id: "overdrive-nova", idName: "Ledakan Nova Overdrive", enName: "Overdrive Nova" },
  ],
};

const M = {
  paint: { albedo: [0.52, 0.022, 0.016], metal: 0.45, rough: 0.26, coat: 1 },
  gold: { albedo: [0.83, 0.55, 0.2], metal: 1, rough: 0.28, coat: 0 },
  gun: { albedo: [0.05, 0.05, 0.056], metal: 0.9, rough: 0.38, coat: 0 },
  steel: { albedo: [0.72, 0.76, 0.82], metal: 0.85, rough: 0.24, coat: 0.5 },
  warhead: { albedo: [0.85, 0.08, 0.06], metal: 0.35, rough: 0.22, coat: 1 },
  visor: { albedo: [0.006, 0.008, 0.012], metal: 0, rough: 0.05, coat: 1, tag: TAG.visor },
  eye: { albedo: [1, 1, 1], metal: 0, rough: 0.2, coat: 0, tag: TAG.eye },
  core: { albedo: [1, 1, 1], metal: 0, rough: 0.2, coat: 0, tag: TAG.core },
  jet: { albedo: [1, 1, 1], metal: 0, rough: 0.2, coat: 0, tag: TAG.thruster },
} satisfies Record<string, Material>;

type V3 = [number, number, number];

function buildBody() {
  const parts: Part[] = [];
  const add = (geo: BufferGeometry, mat: Material) => parts.push({ geo, mat });
  add(ellipsoid([0.019, 0.021, 0.014], [0, 0.004, 0], 32), M.paint);
  add(ellipsoid([0.0135, 0.012, 0.0105], [0, -0.016, 0], 24), M.gun);
  add(ellipsoid([0.016, 0.0105, 0.012], [0, -0.028, 0], 24), M.paint);
  add(torus(0.0102, 0.0024, [0, 0.0232, 0]), M.gold);
  add(torus(0.0128, 0.0016, [0, -0.0205, 0]), M.gold);
  // Hexagonal chest core in a gold bezel, and an IFA chevron below it.
  add(cylinder(0.0074, 0.003, [0, 0.008, 0.0118], [Math.PI / 2, 0, Math.PI / 6], 6), M.gold);
  add(cylinder(0.0056, 0.0034, [0, 0.008, 0.0128], [Math.PI / 2, 0, Math.PI / 6], 6), M.core);
  for (const x of [-1, 1]) {
    add(capsule(0.0011, 0.009, [x * 0.0052, -0.004, 0.0122], [0.25, 0, x * 1.0]), M.gold);
    add(ellipsoid([0.0078, 0.0072, 0.0078], [x * 0.0222, 0.0122, 0], 18), M.gold);
    // Jet pack nozzles.
    add(cylinder(0.0034, 0.007, [x * 0.0072, -0.009, -0.0172], [0, 0, 0], 16, 0.0026), M.gold);
    add(cylinder(0.0026, 0.0006, [x * 0.0072, -0.0127, -0.0172], [0, 0, 0], 16), M.jet);
  }
  add(ellipsoid([0.0125, 0.0135, 0.006], [0, 0.004, -0.0135], 20), M.gun);
  return mergeParts(parts);
}

function buildHead() {
  const parts: Part[] = [];
  const add = (geo: BufferGeometry, mat: Material) => parts.push({ geo, mat });
  add(cylinder(0.005, 0.007, [0, 0.003, 0]), M.gun);
  add(ellipsoid([0.0205, 0.019, 0.0195], [0, 0.02, 0], 36), M.paint);
  // Visor: a band of smoked glass across the face.
  const visor = new CylinderGeometry(1, 1, 1, 40, 1, true, -1.25, 2.5);
  add(place(visor, [0, 0.0198, 0.0006], [0.0206, 0.0105, 0.0196]), M.visor);
  for (const x of [-1, 1]) {
    add(
      ellipsoid([0.0033, 0.0041, 0.0012], [x * 0.0071, 0.0202, 0.0188], 16, [0, x * 0.36, 0]),
      M.eye,
    );
    add(cylinder(0.0062, 0.0044, [x * 0.0203, 0.0195, 0], [0, 0, Math.PI / 2], 24), M.gold);
    add(cylinder(0.0036, 0.0048, [x * 0.0206, 0.0195, 0], [0, 0, Math.PI / 2], 16), M.gun);
  }
  // Crest fin and a small antenna on the left ear pod.
  add(ellipsoid([0.0019, 0.0062, 0.0135], [0, 0.0372, -0.0015], 20, [0.25, 0, 0]), M.gold);
  add(capsule(0.0007, 0.011, [0.0228, 0.0288, -0.0035], [-0.45, 0, -0.25]), M.gun);
  add(ellipsoid([0.0014, 0.0014, 0.0014], [0.0252, 0.0345, -0.0065], 10), M.eye);
  return mergeParts(parts);
}

function buildArm(side: number) {
  return mergeParts([
    { geo: capsule(0.0048, 0.011, [0, -0.0088, 0]), mat: M.paint },
    { geo: ellipsoid([0.0046, 0.0046, 0.0046], [0, -0.0178, 0], 14), mat: M.gun },
    { geo: capsule(0.0058, 0.01, [0, -0.0272, 0.0004]), mat: M.paint },
    { geo: torus(0.0057, 0.0013, [0, -0.0222, 0.0004]), mat: M.gold },
    { geo: ellipsoid([0.0056, 0.0058, 0.005], [side * 0.0004, -0.0374, 0.0004], 16), mat: M.gold },
    { geo: cylinder(0.0031, 0.001, [side * 0.0004, -0.0428, 0.0004], [0, 0, 0], 16), mat: M.jet },
  ]);
}

function buildLeg() {
  return mergeParts([
    { geo: capsule(0.0062, 0.009, [0, -0.0095, 0]), mat: M.paint },
    { geo: ellipsoid([0.0054, 0.0054, 0.0054], [0, -0.0192, 0.0006], 14), mat: M.gold },
    { geo: capsule(0.0068, 0.011, [0, -0.0292, 0]), mat: M.paint },
    { geo: ellipsoid([0.0074, 0.0052, 0.0096], [0, -0.0402, 0.0022], 18), mat: M.gold },
    { geo: cylinder(0.0038, 0.0008, [0, -0.0455, 0.0012], [0, 0, 0], 16), mat: M.jet },
  ]);
}

/** Articulated mecha wing frame mounted behind the jet-pack (deploys in Evolution mode). */
function buildWingFrame(side: number) {
  const s = side;
  return mergeParts([
    // Shoulder hinge knuckle
    { geo: ellipsoid([0.0052, 0.0052, 0.0046], [0, 0, 0], 14), mat: M.gold },
    // Primary upper swept wing spar
    { geo: capsule(0.0024, 0.048, [s * 0.025, 0.015, -0.005], [0.1, -s * 0.14, -s * 1.05]), mat: M.gold },
    { geo: capsule(0.0019, 0.036, [s * 0.056, 0.031, -0.010], [0.06, -s * 0.18, -s * 1.18]), mat: M.paint },
    // Mid & lower wing ribs
    { geo: capsule(0.0018, 0.036, [s * 0.022, 0.003, -0.004], [0.08, -s * 0.12, -s * 1.38]), mat: M.gold },
    { geo: capsule(0.0015, 0.026, [s * 0.016, -0.008, -0.003], [0.06, -s * 0.1, -s * 1.72]), mat: M.paint },
    // Glowing wing-root core vent
    { geo: ellipsoid([0.0034, 0.0024, 0.0024], [s * 0.009, 0.004, -0.002], 12), mat: M.core },
  ]);
}

/** Multi-feathered swept fiery energy blades fanning out from each mecha wing. */
function buildWingEnergy(side: number) {
  const s = side;
  const blades = [
    // [rootX, rootY, tipX, tipY, rootHalfH, tipHalfH, zBack]
    [0.006, 0.008, 0.086, 0.045, 0.0075, 0.0025, -0.011],
    [0.008, 0.002, 0.078, 0.022, 0.007, 0.0022, -0.010],
    [0.006, -0.004, 0.064, 0.001, 0.0065, 0.002, -0.009],
    [0.004, -0.009, 0.048, -0.017, 0.0055, 0.0018, -0.008],
  ] as const;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const segs = 6;
  let baseVertex = 0;

  for (const [rx, ry, tx, ty, rh, th, zb] of blades) {
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      // Gentle arched feather curve
      const cx = (rx + (tx - rx) * u) * s;
      const cy = ry + (ty - ry) * u + Math.sin(u * Math.PI) * 0.0045;
      const cz = -0.003 + zb * u;
      const halfH = rh + (th - rh) * u;
      positions.push(cx, cy + halfH, cz, cx, cy - halfH, cz);
      uvs.push(u, 0, u, 1);
    }
    for (let i = 0; i < segs; i++) {
      const a = baseVertex + i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    baseVertex += (segs + 1) * 2;
  }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  return geo;
}

/** Deployable armored twin-tube shoulder missile pod (opens in Evolution Lv.2). */
function buildMissilePod(side: number) {
  const s = side;
  return mergeParts([
    // Articulated mounting arm from back pack to above shoulder
    { geo: capsule(0.0022, 0.012, [-s * 0.004, -0.004, -0.005], [0.25, 0, s * 0.55]), mat: M.gun },
    // Armored pod casing
    { geo: ellipsoid([0.0072, 0.0064, 0.0125], [0, 0.002, 0], 18), mat: M.gun },
    { geo: ellipsoid([0.0062, 0.0032, 0.0105], [0, 0.0068, -0.0005], 14), mat: M.paint },
    // Twin forward launch barrels
    { geo: cylinder(0.0026, 0.013, [-0.0028, 0.0012, 0.005], [Math.PI / 2, 0, 0], 14), mat: M.gun },
    { geo: cylinder(0.0026, 0.013, [0.0028, 0.0012, 0.005], [Math.PI / 2, 0, 0], 14), mat: M.gun },
    // Red-tipped micro-missile warheads peeking out of the open tubes
    { geo: cylinder(0.0019, 0.0036, [-0.0028, 0.0012, 0.0122], [Math.PI / 2, 0, 0], 12, 0.0004), mat: M.warhead },
    { geo: cylinder(0.0019, 0.0036, [0.0028, 0.0012, 0.0122], [Math.PI / 2, 0, 0], 12, 0.0004), mat: M.warhead },
    // Crimson laser targeting sensor (glows bright red via TAG.eye in Lv.2)
    { geo: ellipsoid([0.0015, 0.0015, 0.0015], [s * 0.0045, 0.006, 0.009], 10), mat: M.eye },
  ]);
}

/** Realistic 3D micro-missile (nose points along +Z, exhaust at -Z). */
function buildMissileMesh() {
  return mergeParts([
    // Metallic cylindrical fuselage
    { geo: cylinder(0.0022, 0.022, [0, 0, 0], [Math.PI / 2, 0, 0], 14), mat: M.steel },
    // Crimson tapered warhead nose cone pointing +Z
    { geo: cylinder(0.0003, 0.009, [0, 0, 0.0155], [Math.PI / 2, 0, 0], 14, 0.0022), mat: M.warhead },
    // Guidance band ring
    { geo: cylinder(0.00235, 0.0024, [0, 0, 0.007], [Math.PI / 2, 0, 0], 14), mat: M.gun },
    // 4 cruciform rear stabilizing fins
    { geo: ellipsoid([0.0055, 0.0007, 0.0036], [0, 0, -0.0085], 10), mat: M.gun },
    { geo: ellipsoid([0.0007, 0.0055, 0.0036], [0, 0, -0.0085], 10), mat: M.gun },
    // Hot rocket thruster nozzle at rear (-Z)
    { geo: cylinder(0.0018, 0.0022, [0, 0, -0.0118], [Math.PI / 2, 0, 0], 12), mat: M.jet },
  ]);
}

type ActiveMissile = {
  mesh: Mesh;
  active: boolean;
  t: number;
  dur: number;
  p0: Vector3;
  p1: Vector3;
  p2: Vector3;
  p3: Vector3;
  pos: Vector3;
  prevPos: Vector3;
  roll: number;
  smokeCarry: number;
};

const MAX_MISSILES = 6;
const VFX_MAX = 200;
const Z_FORWARD = new Vector3(0, 0, 1);

type ManeuverPoseStyle = "normal" | "salute" | "wings-swept" | "flare" | "combat";
type AutoSalvo = { at: number; fired: boolean; count: number; target?: { u: number; v: number } };
type Route = {
  id?: RobotManeuverId;
  curve: CatmullRomCurve3;
  start: number;
  dur: number;
  stiff: number;
  roll: number;
  yawSpins?: number;
  flipSpins?: number;
  poseStyle?: ManeuverPoseStyle;
  vfxMode?: "none" | "blue" | "overdrive";
  autoSalvos?: AutoSalvo[];
};

export type RobotControllerOptions = {
  canvas: HTMLCanvasElement;
  clock: FrameClock;
  /** The robot moved: its bounding box in plate pixels (x0, y0, x1, y1). */
  onRect?: (x0: number, y0: number, x1: number, y1: number) => void;
  onContextLost?: () => void;
};

export class RobotController {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera: PerspectiveCamera;
  private uniforms: Record<string, { value: unknown }>;
  private root = new Group();
  private head = new Group();
  private arms: Group[] = [];
  private legs: Group[] = [];
  private wings: Group[] = [];
  private pods: Group[] = [];
  private podMuzzles: Object3D[] = [];
  private podRecoil = [0, 0];
  private missiles: ActiveMissile[] = [];
  private salvoQueue: { delay: number; sideIndex: number; target?: { u: number; v: number } }[] = [];
  private vfxGeo = new BufferGeometry();
  private vfxPos = new Float32Array(VFX_MAX * 3);
  private vfxVel = new Float32Array(VFX_MAX * 3);
  private vfxColor = new Float32Array(VFX_MAX * 3);
  private vfxAttr = new Float32Array(VFX_MAX * 3);
  private vfxAge = new Float32Array(VFX_MAX);
  private vfxLife = new Float32Array(VFX_MAX);
  private vfxSize0 = new Float32Array(VFX_MAX);
  private vfxGrow = new Float32Array(VFX_MAX);
  private vfxAlpha0 = new Float32Array(VFX_MAX);
  private vfxKind = new Float32Array(VFX_MAX);
  private vfxDrag = new Float32Array(VFX_MAX);
  private vfxNext = 0;
  private auraMesh: Mesh;
  private anchors: Object3D[] = [];
  private glowGeo = new BufferGeometry();
  private glowColor = new Float32Array(9 * 3);
  private glowPos = new Float32Array(9 * 3);
  private trailGeo = new BufferGeometry();
  private trail: { p: Vector3; t: number; k: number }[] = [];
  private trailPos = new Float32Array(32 * 2 * 3);
  private trailFade = new Float32Array(32 * 2);
  private disposers: (() => void)[] = [];
  private materials: ShaderMaterial[] = [];
  private textures: DataTexture[] = [];
  // Flight state (metres, seconds).
  private pos = new Vector3(...HOME);
  private vel = new Vector3();
  private acc = new Vector3();
  private route: Route | null = null;
  private time = 0;
  private nextPatrol = 6;
  private lastRoute = -1;
  private maneuverIdx: Record<EvolutionLevel, number> = { 0: 0, 1: 0, 2: 0 };
  private vfxTrailCarry = 0;
  private spin = 0;
  private yawSpin = 0;
  private flipSpin = 0;
  private boost = 0;
  private evolutionLevel: EvolutionLevel = 0;
  private evo = 0;
  private evo2 = 0;
  private quat = new Quaternion();
  private look = { yaw: 0, pitch: 0 };
  private pointer: Vector3 | null = null;
  private pointerPlate = new Vector2();
  private hovered = false;
  private plate: DeskPlate = "day";
  private motion = true;
  private patrol = true;
  private dirty = true;
  private tier: RenderTier;
  private width = 0;
  private height = 0;
  private lost = false;
  private lastRect = [0, 0, 0, 0];
  private exhaust: Exhaust;
  /** Double-click follow: the target, when it was set, and until when the pointer steers. */
  private follow: { target: Vector3; active: number; pointerUntil: number } | null = null;
  private followEnabled = true;
  private scratch = new Vector3();

  constructor(private opts: RobotControllerOptions) {
    const { canvas, clock } = opts;
    this.tier = clock.tier;
    this.renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: "low-power",
    });
    this.renderer.setClearColor(0x000000, 0);

    const fov = (2 * Math.atan(PLATE_H / 2 / DESK_CAMERA.focal) * 180) / Math.PI;
    this.camera = new PerspectiveCamera(fov, PLATE_W / PLATE_H, 0.05, 10);
    this.camera.position.set(0, DESK_CAMERA.height, 0);
    this.camera.rotation.x = -DESK_CAMERA.pitch;
    this.camera.setViewOffset(
      PLATE_W,
      PLATE_H,
      ROBOT_REGION.x - (DESK_CAMERA.cx - PLATE_W / 2),
      ROBOT_REGION.y - (DESK_CAMERA.cy - PLATE_H / 2),
      ROBOT_REGION.width,
      ROBOT_REGION.height,
    );
    this.camera.updateMatrixWorld();

    const blank = new DataTexture(new Uint8Array(4), 1, 1, RGBAFormat);
    blank.needsUpdate = true;
    this.textures.push(blank);
    const [lx, ly, lz] = DESK_LANDMARKS.lampBulb;
    this.uniforms = {
      uSky: { value: new Vector3() },
      uGround: { value: new Vector3() },
      uLampPos: { value: new Vector3(lx, ly, lz) },
      uLampDir: { value: new Vector3(0.3 - lx, -ly, -1.62 - lz).normalize() },
      uLampColor: { value: new Vector3() },
      uLampCone: {
        value: new Vector2(Math.cos((44 * Math.PI) / 180), Math.cos((16 * Math.PI) / 180)),
      },
      // The window is right beside the robot, a little behind it.
      uWinDir: { value: new Vector3(0.9, 0.22, -0.36).normalize() },
      uWinColor: { value: new Vector3() },
      uCrtPos: { value: new Vector3(...DESK_LANDMARKS.crtScreen) },
      uCrtColor: { value: new Vector3() },
      uFillPos: { value: new Vector3(...DESK_LANDMARKS.shelfNeon) },
      uFillColor: { value: new Vector3() },
      uExposure: { value: 1 },
      uLightNear: { value: blank },
      uLightFar: { value: blank },
      uGrid: { value: new Vector4(0, 0, 1, 1) },
      uLedGain: { value: 0 },
      uMascotGain: { value: 1 },
      uGlowColor: { value: new Vector3(0.55, 0.86, 1) },
      uGlowLevel: { value: 1 },
      uThrustColor: { value: new Vector3(0.62, 0.86, 1) },
      uThrust: { value: 0.7 },
      uFocalPx: { value: 1 },
      uTrailColor: { value: new Vector3(0.34, 0.6, 0.9) },
      uShadow: { value: new Vector4() },
      uSpillPos: { value: [new Vector3(), new Vector3(), new Vector3()] },
      uSpillColor: { value: [new Vector3(), new Vector3(), new Vector3()] },
      uEvo: { value: 0 },
      uEvo2: { value: 0 },
      uEvoTime: { value: 0 },
      uAuraPos: { value: new Vector3(...HOME) },
      uAuraSize: { value: new Vector2(0.16 * SCALE, 0.21 * SCALE) },
    };
    const material = (
      vertexShader: string,
      fragmentShader: string,
      extra: Partial<ShaderMaterial> = {},
    ) => {
      const made = new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: this.uniforms,
        defines: { ROBOT: "" },
      });
      Object.assign(made, extra);
      this.materials.push(made);
      return made;
    };

    // The pegboard behind: shadow and repulsor spill, drawn first, unblended.
    const [wx0, wy0] = plateToWorld(230, 318, WALL_Z);
    const [wx1, wy1] = plateToWorld(1242, 0, WALL_Z);
    const wall = new Mesh(
      new PlaneGeometry(wx1 - wx0, wy1 - wy0),
      material(wallVertex, wallFragment, { blending: NoBlending, depthWrite: false }),
    );
    wall.position.set((wx0 + wx1) / 2, (wy0 + wy1) / 2, WALL_Z);
    wall.renderOrder = -1;
    this.scene.add(wall);

    const shaded = material(mascotVertex, mascotFragment);
    this.root.scale.setScalar(SCALE);
    this.scene.add(this.root);
    this.root.add(new Mesh(buildBody(), shaded));
    this.head.position.set(0, 0.0262, 0);
    this.head.add(new Mesh(buildHead(), shaded));
    this.root.add(this.head);
    const wingEnergyMat = material(wingEnergyVertex, wingEnergyFragment, {
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      premultipliedAlpha: true,
    });
    for (const side of [-1, 1]) {
      const arm = new Group();
      arm.position.set(side * 0.0228, 0.0118, 0);
      arm.add(new Mesh(buildArm(side), shaded));
      this.root.add(arm);
      this.arms.push(arm);
      const leg = new Group();
      leg.position.set(side * 0.0085, -0.0305, 0);
      leg.add(new Mesh(buildLeg(), shaded));
      this.root.add(leg);
      this.legs.push(leg);
      // Deployable Evolution mecha + fiery energy wings behind the shoulders.
      const wing = new Group();
      wing.position.set(side * 0.011, 0.012, -0.0145);
      wing.add(new Mesh(buildWingFrame(side), shaded));
      const energy = new Mesh(buildWingEnergy(side), wingEnergyMat);
      energy.renderOrder = 5;
      wing.add(energy);
      wing.visible = false;
      wing.scale.setScalar(0.001);
      this.root.add(wing);
      this.wings.push(wing);
      // Deployable Lv.2 shoulder missile launcher pod.
      const pod = new Group();
      pod.position.set(side * 0.0245, 0.024, -0.004);
      pod.add(new Mesh(buildMissilePod(side), shaded));
      const muzzle = new Object3D();
      muzzle.position.set(0, 0.0012, 0.014);
      pod.add(muzzle);
      pod.visible = false;
      pod.scale.setScalar(0.001);
      this.root.add(pod);
      this.pods.push(pod);
      this.podMuzzles.push(muzzle);
    }
    // Reusable 3D micro-missile pool (zero per-shot allocation).
    const missileGeo = buildMissileMesh();
    for (let i = 0; i < MAX_MISSILES; i++) {
      const m = new Mesh(missileGeo, shaded);
      m.scale.setScalar(SCALE * 1.15);
      m.visible = false;
      m.renderOrder = 6;
      this.scene.add(m);
      this.missiles.push({
        mesh: m,
        active: false,
        t: 0,
        dur: 0.9,
        p0: new Vector3(),
        p1: new Vector3(),
        p2: new Vector3(),
        p3: new Vector3(),
        pos: new Vector3(),
        prevPos: new Vector3(),
        roll: 0,
        smokeCarry: 0,
      });
    }
    // Unified missile smoke trail, muzzle flash, shockwave & explosion spark particle pool.
    this.vfxGeo.setAttribute("position", new BufferAttribute(this.vfxPos, 3));
    this.vfxGeo.setAttribute("aColor", new BufferAttribute(this.vfxColor, 3));
    this.vfxGeo.setAttribute("aVfx", new BufferAttribute(this.vfxAttr, 3));
    const vfxPoints = new Points(
      this.vfxGeo,
      material(vfxVertex, vfxFragment, {
        transparent: true,
        depthWrite: false,
        premultipliedAlpha: true,
      }),
    );
    vfxPoints.frustumCulled = false;
    vfxPoints.renderOrder = 7;
    this.scene.add(vfxPoints);
    // Blazing camera-facing Super Saiyan fire + lightning aura enveloping the robot.
    this.auraMesh = new Mesh(
      new PlaneGeometry(1, 1),
      material(auraVertex, auraFragment, {
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        premultipliedAlpha: true,
      }),
    );
    this.auraMesh.frustumCulled = false;
    this.auraMesh.renderOrder = 3;
    this.auraMesh.visible = false;
    this.scene.add(this.auraMesh);
    // Glow anchors: chest, eyes, palms, soles, jets.
    const anchor = (parent: Object3D, p: V3) => {
      const o = new Object3D();
      o.position.set(...p);
      parent.add(o);
      this.anchors.push(o);
    };
    anchor(this.root, [0, 0.008, 0.016]);
    anchor(this.head, [-0.0071, 0.0202, 0.0205]);
    anchor(this.head, [0.0071, 0.0202, 0.0205]);
    anchor(this.arms[0], [-0.0004, -0.046, 0.0004]);
    anchor(this.arms[1], [0.0004, -0.046, 0.0004]);
    anchor(this.legs[0], [0, -0.049, 0.0012]);
    anchor(this.legs[1], [0, -0.049, 0.0012]);
    anchor(this.root, [-0.0072, -0.0165, -0.0172]);
    anchor(this.root, [0.0072, -0.0165, -0.0172]);
    this.glowGeo.setAttribute("position", new BufferAttribute(this.glowPos, 3));
    this.glowGeo.setAttribute("aColor", new BufferAttribute(this.glowColor, 3));
    this.glowGeo.setAttribute(
      "aSize",
      new BufferAttribute(
        new Float32Array([0.016, 0.0065, 0.0065, 0.014, 0.014, 0.019, 0.019, 0.013, 0.013]).map(
          (size) => size * SCALE,
        ),
        1,
      ),
    );
    const glow = new Points(
      this.glowGeo,
      material(glowVertex, glowFragment, {
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        premultipliedAlpha: true,
      }),
    );
    glow.frustumCulled = false;
    glow.renderOrder = 5;
    this.scene.add(glow);

    this.trailGeo.setAttribute("position", new BufferAttribute(this.trailPos, 3));
    this.trailGeo.setAttribute("aFade", new BufferAttribute(this.trailFade, 1));
    this.trailGeo.setAttribute(
      "aSide",
      new BufferAttribute(
        new Float32Array(64).map((_, i) => (i % 2 ? 1 : -1)),
        1,
      ),
    );
    const index: number[] = [];
    for (let i = 0; i < 31; i++)
      index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    this.trailGeo.setIndex(index);
    this.trailGeo.setDrawRange(0, 0);
    const trail = new Mesh(
      this.trailGeo,
      material(trailVertex, trailFragment, {
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        premultipliedAlpha: true,
      }),
    );
    trail.frustumCulled = false;
    trail.renderOrder = 4;
    this.scene.add(trail);

    // Thruster flames and smoke from the soles, the jet pack and the palms.
    this.exhaust = new Exhaust(
      this.uniforms,
      [5, 6, 7, 8, 3, 4].map((i) => this.anchors[i]),
      SCALE,
      this.materials,
    );
    this.scene.add(this.exhaust.smoke, this.exhaust.flames);

    this.applyLights();
    this.place(1 / 60);
    this.disposers.push(
      clock.add(26, this.frame),
      clock.onTier((tier) => {
        this.tier = tier;
        this.resize(true);
      }),
    );
    canvas.addEventListener("webglcontextlost", this.onLost);
    const observer = new ResizeObserver(() => this.resize());
    observer.observe(canvas);
    this.disposers.push(() => observer.disconnect());
    this.resize();
  }

  // --- Public state --------------------------------------------------------

  setPlate(plate: DeskPlate) {
    if (plate === this.plate) return;
    this.plate = plate;
    this.exhaust.setPlate(plate);
    this.applyLights();
  }

  private lampLevel = 1;
  private lampTone: LampTone = "warm";
  private crt = { on: true, amber: false };

  setLamp(level: number, tone: LampTone) {
    this.lampLevel = level;
    this.lampTone = tone;
    this.applyLights();
  }

  setCrt(on: boolean, amber: boolean) {
    this.crt = { on, amber };
    this.applyLights();
  }

  /** Animated flight, or one held hover pose (reduced motion, setting off). */
  setMotion(motion: boolean) {
    if (motion === this.motion) return;
    this.motion = motion;
    this.route = null;
    this.vel.set(0, 0, 0);
    this.acc.set(0, 0, 0);
    this.spin = 0;
    this.trail.length = 0;
    this.follow = null;
    if (!motion) {
      this.pos.set(...HOME);
      this.exhaust.off();
      studioAudio.silenceRobot();
      this.place(0);
    }
    this.invalidate();
  }

  /** Whether a double-click may send the robot to a point ("Atur studio"). */
  setFollowEnabled(enabled: boolean) {
    this.followEnabled = enabled;
    if (!enabled) this.stopFollow();
  }

  /**
   * A double-click at a plate point: fly there and hover facing the viewer.
   * Any point in the studio is reachable, including in front of the CRT,
   * window and desk. Returns false when the robot cannot follow now.
   */
  followTo(u: number, v: number) {
    if (!this.followEnabled || !this.motion || !this.opts.clock.isRunning) return false;
    this.route = null;
    this.follow = {
      target: new Vector3(),
      active: this.time,
      pointerUntil: this.time + FOLLOW_POINTER,
    };
    this.aim(u, v);
    this.boost = Math.max(this.boost, 0.6);
    studioAudio.unlock();
    studioAudio.playRobotTakeoff((u / PLATE_W) * 2 - 1);
    this.invalidate();
    return true;
  }

  /** The pointer moved: while a double-click is fresh, the robot follows it. */
  followPointer(u: number, v: number) {
    const f = this.follow;
    if (!f || this.time > f.pointerUntil) return;
    this.aim(u, v);
    f.active = this.time;
  }

  /** Esc, or the setting turned off: back to the patrol. */
  stopFollow() {
    if (!this.follow) return;
    this.follow = null;
    this.goHome();
  }

  get following() {
    return this.follow !== null;
  }

  setPatrol(patrol: boolean) {
    this.patrol = patrol;
    if (patrol) this.nextPatrol = this.time + 4;
  }

  /** Set Evolution level: 0 = Normal, 1 = Blue + Wings, 2 = Overdrive Blue + Red Eyes + Missiles. */
  setEvolutionLevel(level: EvolutionLevel) {
    if (this.evolutionLevel === level) return;
    const prev = this.evolutionLevel;
    this.evolutionLevel = level;
    const [u] = projectToPlate(this.pos.x, this.pos.y, this.pos.z);
    const panX = (u / PLATE_W) * 2 - 1;
    if (level > prev) {
      this.boost = Math.max(this.boost, level === 2 ? 1.35 : 1.0);
    }
    studioAudio.playRobotEvolution(level, panX);
    if (!this.motion) {
      this.evo = level >= 1 ? 1 : 0;
      this.evo2 = level >= 2 ? 1 : 0;
      this.place(0);
    }
    this.invalidate();
  }

  /** Launch a realistic twin micro-missile salvo from the Lv.2 shoulder pods, optionally aimed at plate (u, v). */
  fireMissiles(target?: { u: number; v: number }) {
    if (!this.motion || !this.opts.clock.isRunning) return;
    if (this.evolutionLevel < 2) this.setEvolutionLevel(2);
    if (target) {
      this.lookAt(target.u, target.v);
    }
    this.salvoQueue.push(
      { delay: 0, sideIndex: 0, target },
      { delay: 0.16, sideIndex: 1, target },
    );
    this.boost = Math.max(this.boost, 0.55);
    this.invalidate();
  }

  /** The pointer over the studio (plate pixels), or null when it left. */
  lookAt(u: number | null, v = 0) {
    if (u === null) {
      this.pointer = null;
      return;
    }
    this.pointerPlate.set(u, v);
    // A point on the pointer's ray in front of the robot, toward the visitor.
    (this.pointer ??= new Vector3()).set(...plateToWorld(u, v, this.pos.z + 0.55));
  }

  hover(on: boolean) {
    if (on && !this.hovered && this.motion) {
      const [u] = projectToPlate(this.pos.x, this.pos.y, this.pos.z);
      studioAudio.playRobotGreet((u / PLATE_W) * 2 - 1);
    }
    this.hovered = on;
  }

  /** A click cycles through the active Evolution level's signature maneuvers. */
  poke(): RobotManeuverId | null {
    return this.performManeuver(undefined, false);
  }

  /** Execute a specific (or next level-appropriate) 3D aerobatic / combat maneuver. */
  performManeuver(requestedId?: RobotManeuverId, allowInterrupt = true): RobotManeuverId | null {
    if (!this.motion || !this.opts.clock.isRunning) return null;
    if (!allowInterrupt && this.route && this.route.stiff > 20) return this.route.id ?? null;

    const pool = ROBOT_MANEUVERS_BY_LEVEL[this.evolutionLevel];
    let id: RobotManeuverId;
    if (requestedId) {
      id = requestedId;
    } else {
      const idx = this.maneuverIdx[this.evolutionLevel] % pool.length;
      this.maneuverIdx[this.evolutionLevel] = idx + 1;
      id = pool[idx].id;
    }

    this.follow = null;
    const p = this.pos.clone();
    const home = new Vector3(...HOME);
    const dir = p.x > HOME[0] ? -1 : 1;
    const wp = (u: number, v: number, z: number) =>
      new Vector3(...plateToWorld(clamp(u, 140, PLATE_W - 140), clamp(v, 95, PLATE_H - 130), z));
    const [curU, curV] = projectToPlate(p.x, p.y, p.z);

    switch (id) {
      // --- LEVEL 0 (Default Agile Scout) ---
      case "scout-loop": {
        const r = 0.068;
        const c = p.clone().add(new Vector3(0, r, 0.012));
        const pts = [p.clone()];
        for (let i = 1; i <= 12; i++) {
          const a = -Math.PI / 2 + (i / 12) * Math.PI * 2;
          pts.push(new Vector3(c.x + dir * Math.cos(a) * r, c.y + Math.sin(a) * r, c.z));
        }
        pts.push(p.clone().add(new Vector3(dir * 0.025, 0, 0)), home);
        this.startRoute(pts, 2.25, 62, 0, { id, poseStyle: "normal" });
        this.boost = 1.0;
        break;
      }
      case "barrel-roll": {
        const pts = [
          p.clone(),
          wp(curU + dir * 240, curV - 90, -2.02),
          wp(curU + dir * 460, curV - 150, -1.86),
          wp(curU + dir * 220, curV + 70, -1.96),
          home,
        ];
        this.startRoute(pts, 2.15, 38, 1.2, { id, poseStyle: "normal" });
        this.boost = 1.0;
        break;
      }
      case "figure-eight": {
        const pts = [
          p.clone(),
          wp(1380, 180, -2.02),
          wp(1520, 390, -1.88),
          wp(1180, 440, -1.94),
          wp(820, 220, -2.06),
          wp(560, 390, -1.9),
          wp(880, 520, -1.96),
          home,
        ];
        this.startRoute(pts, 3.1, 34, 0, { id, poseStyle: "normal" });
        this.boost = 0.95;
        break;
      }
      case "hover-salute": {
        const stage = wp(clamp(curU + dir * 90, 420, 1340), clamp(curV + 40, 210, 430), -1.74);
        const pts = [
          p.clone(),
          stage.clone().add(new Vector3(0, 0.022, 0.04)),
          stage.clone(),
          stage.clone().add(new Vector3(0, 0.012, 0.01)),
          home,
        ];
        this.startRoute(pts, 2.45, 28, 0, { id, yawSpins: 2, poseStyle: "salute" });
        this.boost = 0.85;
        break;
      }

      // --- LEVEL 1 (Blue Evolution + Plasma Wings) ---
      case "wing-split-s": {
        const pts = [
          p.clone(),
          wp(1180, 120, -2.14),
          wp(900, 110, -2.05),
          wp(620, 420, -1.78),
          wp(1040, 620, -1.82),
          wp(1460, 420, -1.92),
          home,
        ];
        this.startRoute(pts, 2.55, 56, 1.5, { id, poseStyle: "wings-swept", vfxMode: "blue" });
        this.boost = 1.25;
        this.spawnVfx(p, [0, 0, 0], [0.35, 0.88, 1.0], 0.04 * SCALE, 4.4, 0.95, 0.34, 2, 1.2);
        break;
      }
      case "phoenix-vortex": {
        const cx = clamp(curU - 80, 520, 1260);
        const pts = [
          p.clone(),
          wp(cx + 220, 640, -1.86),
          wp(cx - 210, 530, -1.78),
          wp(cx + 210, 390, -1.88),
          wp(cx - 190, 250, -1.82),
          wp(cx + 150, 135, -1.96),
          home,
        ];
        this.startRoute(pts, 2.85, 58, 2.2, { id, poseStyle: "wings-swept", vfxMode: "blue" });
        this.boost = 1.3;
        this.spawnVfx(p, [0, 0, 0], [0.28, 0.78, 1.0], 0.045 * SCALE, 5.0, 1.0, 0.38, 2, 1.1);
        break;
      }
      case "wing-scythe": {
        const pts = [
          p.clone(),
          wp(1560, 210, -1.94),
          wp(320, 310, -1.82),
          wp(1520, 520, -1.84),
          wp(460, 620, -1.88),
          wp(1140, 340, -2.02),
          home,
        ];
        this.startRoute(pts, 2.7, 64, 1.0, { id, poseStyle: "wings-swept", vfxMode: "blue" });
        this.boost = 1.3;
        break;
      }
      case "sky-dive-flare": {
        const apex = wp(940, 110, -2.14);
        const flarePt = wp(920, 620, -1.72);
        const pts = [
          p.clone(),
          apex,
          wp(930, 360, -1.9),
          flarePt,
          flarePt.clone().add(new Vector3(0, 0.045, 0.03)),
          home,
        ];
        this.startRoute(pts, 2.6, 54, 0, {
          id,
          flipSpins: 1,
          poseStyle: "flare",
          vfxMode: "blue",
        });
        this.boost = 1.35;
        this.spawnVfx(flarePt, [0, 0, 0], [0.38, 0.92, 1.0], 0.05 * SCALE, 5.6, 1.0, 0.42, 2, 1.0);
        break;
      }

      // --- LEVEL 2 (Overdrive Blue + Red Eyes + Tactical Missiles) ---
      case "strafe-barrage": {
        const pts = [
          p.clone(),
          wp(1560, 240, -1.86),
          wp(1120, 330, -1.74),
          wp(660, 350, -1.74),
          wp(240, 260, -1.88),
          wp(740, 150, -2.06),
          home,
        ];
        this.startRoute(pts, 2.75, 64, 0.5, {
          id,
          poseStyle: "combat",
          vfxMode: "overdrive",
          autoSalvos: [
            { at: 0.28, fired: false, count: 2, target: { u: 680, v: 460 } },
            { at: 0.54, fired: false, count: 2, target: { u: 1120, v: 420 } },
          ],
        });
        this.boost = 1.45;
        break;
      }
      case "orbital-strike": {
        const pts = [
          p.clone(),
          wp(1380, 180, -1.94),
          wp(1520, 540, -1.78),
          wp(880, 680, -1.72),
          wp(280, 500, -1.8),
          wp(440, 175, -1.96),
          wp(960, 155, -2.04),
          home,
        ];
        this.startRoute(pts, 3.05, 60, 0, {
          id,
          yawSpins: 1,
          poseStyle: "combat",
          vfxMode: "overdrive",
          autoSalvos: [
            { at: 0.34, fired: false, count: 2, target: { u: 880, v: 410 } },
            { at: 0.68, fired: false, count: 2, target: { u: 880, v: 410 } },
          ],
        });
        this.boost = 1.45;
        break;
      }
      case "evasive-jink": {
        const pts = [
          p.clone(),
          wp(1480, 145, -1.96),
          wp(520, 590, -1.76),
          wp(1420, 620, -1.8),
          wp(380, 210, -1.88),
          wp(1020, 280, -1.92),
          home,
        ];
        this.startRoute(pts, 2.5, 76, 3.0, {
          id,
          poseStyle: "combat",
          vfxMode: "overdrive",
          autoSalvos: [{ at: 0.48, fired: false, count: 2, target: { u: 900, v: 360 } }],
        });
        this.boost = 1.5;
        this.spawnVfx(p, [0, 0, 0], [1.0, 0.25, 0.22], 0.045 * SCALE, 4.8, 0.95, 0.32, 2, 1.1);
        break;
      }
      case "overdrive-nova": {
        const center = wp(890, 340, -1.7);
        const pts = [
          p.clone(),
          wp(1120, 160, -1.95),
          center,
          center.clone().add(new Vector3(0, 0.035, 0.04)),
          center.clone().add(new Vector3(0, -0.02, -0.01)),
          home,
        ];
        this.startRoute(pts, 2.85, 62, 0, {
          id,
          yawSpins: 3,
          flipSpins: 1,
          poseStyle: "flare",
          vfxMode: "overdrive",
          autoSalvos: [
            { at: 0.42, fired: false, count: 2, target: { u: 440, v: 340 } },
            { at: 0.56, fired: false, count: 2, target: { u: 1340, v: 340 } },
          ],
        });
        this.boost = 1.6;
        this.spawnVfx(center, [0, 0, 0], [0.32, 0.85, 1.0], 0.055 * SCALE, 6.2, 1.0, 0.45, 2, 0.9);
        this.spawnVfx(center, [0, 0, 0], [1.0, 0.22, 0.24], 0.04 * SCALE, 5.2, 0.95, 0.36, 2, 1.0);
        break;
      }
    }

    const [u] = projectToPlate(this.pos.x, this.pos.y, this.pos.z);
    studioAudio.playRobotManeuver(id, (u / PLATE_W) * 2 - 1);
    this.invalidate();
    return id;
  }

  dispose() {
    studioAudio.silenceRobot();
    for (const dispose of this.disposers) dispose();
    this.opts.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.scene.traverse((object) => {
      if (object instanceof Mesh || object instanceof Points) object.geometry.dispose();
    });
    for (const material of this.materials) material.dispose();
    for (const texture of this.textures) texture.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  // --- Internals -------------------------------------------------------------

  private onLost = (event: Event) => {
    event.preventDefault();
    this.lost = true;
    this.opts.onContextLost?.();
  };

  private invalidate() {
    this.dirty = true;
    this.opts.clock.invalidate();
  }

  private resize(force = false) {
    const canvas = this.opts.canvas;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    if (!force && w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    const device = window.devicePixelRatio || 1;
    const forced = Number(new URLSearchParams(window.location.search).get("deskDpr"));
    const cap =
      forced > 0 ? Math.min(6, forced) : this.tier === "high" ? 2 : this.tier === "low" ? 1 : 1.5;
    this.renderer.setPixelRatio(Math.min(device, cap));
    this.renderer.setSize(w, h, false);
    this.uniforms.uFocalPx.value =
      (DESK_CAMERA.focal * h * this.renderer.getPixelRatio()) / ROBOT_REGION.height;
    this.invalidate();
  }

  private applyLights() {
    const u = this.uniforms;
    const phase = PHASES[this.plate];
    (u.uSky.value as Vector3).set(...phase.sky);
    (u.uGround.value as Vector3).set(...phase.ground);
    (u.uWinColor.value as Vector3).set(...phase.win);
    (u.uFillColor.value as Vector3).set(...phase.fill);
    u.uMascotGain.value = phase.gain;
    const tone = LAMP_TONES[this.lampTone];
    const level = this.lampLevel * 1.25;
    (u.uLampColor.value as Vector3).set(tone[0] * level, tone[1] * level, tone[2] * level);
    const crt = this.crt.on ? phase.crt * 0.45 : 0;
    const tint: Rgb = this.crt.amber ? [0.9, 0.5, 0.1] : [0.12, 0.85, 0.34];
    (u.uCrtColor.value as Vector3).set(tint[0] * crt, tint[1] * crt, tint[2] * crt);
    // Eyes and repulsors read brighter in a dark room.
    const dark = this.plate === "night" ? 1.15 : this.plate === "day" ? 0.85 : 1;
    u.uGlowLevel.value = dark;
    this.invalidate();
  }

  /** Set the follow target from a plate point, kept inside the follow area. */
  private aim(u: number, v: number) {
    const f = this.follow;
    if (!f) return;
    // The robot's projected box around its root, so the whole robot stays clear.
    const [x0, y0, x1, y1] = this.bounds();
    const [ru, rv] = projectToPlate(this.pos.x, this.pos.y, this.pos.z);
    // At the follow depth it is a little smaller or larger than where it is now.
    const k = this.pos.z / FOLLOW_Z;
    const [ax0, ay0, ax1, ay1] = FLIGHT_AREA;
    // Centre the box on the point, then keep the box inside the area.
    const cu = clamp(u + (ru - (x0 + x1) / 2) * k, ax0 + (ru - x0) * k, ax1 - (x1 - ru) * k);
    const cv = clamp(v + (rv - (y0 + y1) / 2) * k, ay0 + (rv - y0) * k, ay1 - (y1 - rv) * k);
    f.target.set(...plateToWorld(cu, cv, FOLLOW_Z));
  }

  /** Back to the hover spot in the patrol column, along a gentle route. */
  private goHome() {
    const home = new Vector3(...HOME);
    this.startRoute(
      [
        this.pos.clone(),
        this.pos
          .clone()
          .lerp(home, 0.5)
          .add(new Vector3(0, 0.02, 0)),
        home,
      ],
      1.2 + this.pos.distanceTo(home) / 0.3,
      11,
      0,
    );
    this.nextPatrol = this.time + 8;
  }

  private startRoute(
    points: Vector3[],
    dur: number,
    stiff: number,
    roll: number,
    extra: Partial<Omit<Route, "curve" | "start" | "dur" | "stiff" | "roll">> = {},
  ) {
    this.route = {
      curve: new CatmullRomCurve3(points, false, "centripetal"),
      start: this.time,
      dur,
      stiff,
      roll,
      ...extra,
    };
    if (stiff <= 20) {
      const [u] = projectToPlate(this.pos.x, this.pos.y, this.pos.z);
      studioAudio.playRobotTakeoff((u / PLATE_W) * 2 - 1);
    }
  }

  /** Authored patrols in plate pixels and depth; each starts where the robot is. */
  private patrolRoute() {
    const routes: [number, number, number][][] = [
      [
        [1470, 180, -2.15],
        [1620, 410, -1.95],
        [1410, 690, -1.8],
        [1080, 530, -2.05],
      ],
      [
        [900, 130, -2.2],
        [430, 200, -2.12],
        [180, 430, -1.95],
        [440, 670, -1.85],
        [900, 560, -1.95],
      ],
      [
        [1220, 420, -1.95],
        [1120, 730, -1.8],
        [660, 740, -1.85],
        [720, 440, -2.05],
      ],
      [
        [1450, 110, -2.2],
        [1630, 290, -2.05],
        [1300, 540, -1.85],
        [820, 280, -2.15],
        [520, 120, -2.25],
      ],
    ];
    let pick = Math.floor(Math.random() * routes.length);
    if (pick === this.lastRoute) pick = (pick + 1) % routes.length;
    this.lastRoute = pick;
    const pts = [
      this.pos.clone(),
      ...routes[pick].map(([u, v, z]) => new Vector3(...plateToWorld(u, v, z))),
    ];
    pts.push(new Vector3(...HOME));
    let length = 0;
    for (let i = 1; i < pts.length; i++) length += pts[i].distanceTo(pts[i - 1]);
    this.startRoute(pts, 1.2 + length / 0.65, 11, 0);
  }

  private target(out: Vector3) {
    const f = this.follow;
    if (f) {
      // Hover at the target with a slight bob; a soft spring for a smooth arrival.
      const t = this.time;
      out.copy(f.target);
      out.y += Math.sin(t * 1.3) * 0.006;
      out.x += Math.sin(t * 0.9) * 0.004;
      return 7;
    }
    const r = this.route;
    if (r) {
      const u = clamp((this.time - r.start) / r.dur, 0, 1);
      // Ease out of the hover and back into it; constant speed in between.
      const s = u < 0.12 ? (u * u) / 0.24 : u > 0.88 ? 1 - ((1 - u) * (1 - u)) / 0.24 : u - 0.06;
      r.curve.getPointAt(clamp(s / 0.88, 0, 1), out);
      if (u >= 1) this.route = null;
      return r.stiff;
    }
    const t = this.time;
    out.set(
      HOME[0] + Math.sin(t * 0.9) * 0.006,
      HOME[1] + Math.sin(t * 1.3) * 0.008,
      HOME[2] + Math.sin(t * 0.7) * 0.004,
    );
    return 9;
  }

  /** Keep the whole projected model inside the outer studio edges. */
  private keepFree() {
    const box = this.bounds();
    const cx = (box[0] + box[2]) / 2;
    const cy = (box[1] + box[3]) / 2;
    let best: [number, number] | null = null;
    let bestCost = Infinity;
    for (const [x0, y0, x1, y1] of [FLIGHT_AREA]) {
      const w = box[2] - box[0];
      const h = box[3] - box[1];
      let du = 0;
      let dv = 0;
      if (w > x1 - x0) du = (x0 + x1) / 2 - cx;
      else if (box[0] < x0) du = x0 - box[0];
      else if (box[2] > x1) du = x1 - box[2];
      if (h > y1 - y0) dv = (y0 + y1) / 2 - cy;
      else if (box[1] < y0) dv = y0 - box[1];
      else if (box[3] > y1) dv = y1 - box[3];
      const cost = du * du + dv * dv;
      if (cost < bestCost) {
        bestCost = cost;
        best = [du, dv];
      }
    }
    if (!best || bestCost < 0.01) return;
    const [u, v] = projectToPlate(this.pos.x, this.pos.y, this.pos.z);
    const moved = new Vector3(...plateToWorld(u + best[0], v + best[1], this.pos.z));
    const push = moved.clone().sub(this.pos);
    this.pos.copy(moved);
    const n = push.length();
    if (n > 1e-6) {
      push.divideScalar(n);
      const into = this.vel.dot(push);
      if (into < 0) this.vel.addScaledVector(push, -into);
    }
  }

  /** Plate-pixel bounds from the glow anchors and the head and body extents. */
  private bounds(): [number, number, number, number] {
    this.root.updateMatrixWorld(true);
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    const p = new Vector3();
    const pts: V3[] = [
      [0, 0.066, 0],
      [-0.022, 0.044, 0],
      [0.022, 0.044, 0],
      [-0.026, 0.012, 0],
      [0.026, 0.012, 0],
      [0, 0.004, -0.02],
    ];
    const add = (q: Vector3) => {
      const [u, v] = projectToPlate(q.x, q.y, q.z);
      x0 = Math.min(x0, u);
      x1 = Math.max(x1, u);
      y0 = Math.min(y0, v);
      y1 = Math.max(y1, v);
    };
    for (const q of pts) add(this.root.localToWorld(p.set(...q)));
    for (const a of this.anchors) add(a.getWorldPosition(p));
    const pad = 3;
    return [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
  }

  /** Integrate the flight (dt > 0) and pose the rig. */
  private place(dt: number) {
    const live = this.motion && dt > 0;
    if (live) {
      this.time += dt;
      const f = this.follow;
      if (f && this.time - f.active > FOLLOW_IDLE) {
        this.follow = null;
        this.goHome();
      }
      if (!this.follow && !this.route && this.patrol && this.time > this.nextPatrol)
        this.patrolRoute();
      const goal = new Vector3();
      const k = this.target(goal);
      if (!this.route && !this.follow && this.nextPatrol < this.time)
        this.nextPatrol = this.time + 7 + Math.random() * 6;
      const c = 2 * 0.78 * Math.sqrt(k);
      const steps = Math.ceil(dt / (1 / 120));
      const h = dt / steps;
      const a = new Vector3();
      const limit = k > 20 ? 3.2 : 1.4;
      for (let i = 0; i < steps; i++) {
        a.copy(goal).sub(this.pos).multiplyScalar(k).addScaledVector(this.vel, -c);
        if (a.length() > limit) a.setLength(limit);
        this.vel.addScaledVector(a, h);
        this.pos.addScaledVector(this.vel, h);
      }
      this.acc.lerp(a, 1 - Math.exp(-dt * 10));
      this.boost = Math.max(0, this.boost - dt * 0.8);
    }

    // Orientation: lean into the thrust, align with the velocity at speed,
    // chest toward the room; bank by the sideways acceleration.
    const speed = this.vel.length();
    const r = this.route;
    // In a manoeuvre the body follows the velocity fully (a real loop / roll axis).
    const stunt = live && r !== null && r.stiff > 20;
    const fly = this.motion
      ? Math.max(smooth(0.08, 0.34, speed), stunt ? 0.95 * smooth(0.02, 0.1, speed) : 0)
      : 0;
    const vDir = speed > 1e-4 ? this.vel.clone().divideScalar(speed) : new Vector3(0, 1, 0);
    const up = new Vector3(0, 1, 0)
      .addScaledVector(this.acc, 0.09)
      .addScaledVector(this.vel, 0.9)
      .normalize()
      .lerp(vDir, fly * (stunt ? 0.96 : 0.78))
      .normalize();
    const toCam = new Vector3(0, DESK_CAMERA.height, 0).sub(this.pos).normalize();
    // At rest it turns a little toward the room (and toward a hovering pointer).
    // Following, it hovers facing the viewer.
    const turn = this.follow ? 0 : this.motion ? -0.42 : -0.5;
    const hint = toCam.clone().applyAxisAngle(new Vector3(0, 1, 0), turn);
    if (this.pointer && this.motion && !this.route && !this.follow) {
      const toPtr = this.pointer.clone().sub(this.pos).normalize();
      hint.lerp(toPtr, this.hovered ? 0.5 : 0.22);
    }
    hint.lerp(new Vector3(0, -0.8, 0).add(toCam), fly).normalize();
    const z = hint.clone().addScaledVector(up, -hint.dot(up)).normalize();
    const x = new Vector3().crossVectors(up, z);
    const basis = new Matrix4().makeBasis(x, up, z);
    const target = new Quaternion().setFromRotationMatrix(basis);
    const bank = clamp(-this.acc.dot(x) * 0.32, -0.6, 0.6) * (live ? 1 : 0);
    target.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), bank));
    if (r?.roll && live) {
      const u = clamp((this.time - r.start) / (r.dur * 0.78), 0, 1);
      this.spin = u * u * (3 - 2 * u) * Math.PI * 2 * r.roll;
    } else this.spin = 0;
    if (r?.yawSpins && live) {
      const u = clamp((this.time - r.start) / (r.dur * 0.76), 0, 1);
      this.yawSpin = u * u * (3 - 2 * u) * Math.PI * 2 * r.yawSpins;
    } else this.yawSpin = 0;
    if (r?.flipSpins && live) {
      const u = clamp((this.time - r.start) / (r.dur * 0.76), 0, 1);
      this.flipSpin = u * u * (3 - 2 * u) * Math.PI * 2 * r.flipSpins;
    } else this.flipSpin = 0;
    if (live) this.quat.slerp(target, 1 - Math.exp(-dt * (stunt ? 18 : 8)));
    else this.quat.copy(target);
    if (!this.motion) {
      // The held pose: a slight forward lean.
      this.quat.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.12));
    }
    this.root.position.copy(this.pos);
    this.root.quaternion.copy(this.quat);
    // Apply choreographed maneuver rotations (axial barrel roll, yaw pirouette, somersault flip).
    if (this.spin)
      this.root.quaternion.multiply(
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), this.spin),
      );
    if (this.yawSpin)
      this.root.quaternion.premultiply(
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), this.yawSpin),
      );
    if (this.flipSpin)
      this.root.quaternion.multiply(
        new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), this.flipSpin),
      );

    // Fire choreographed Lv.2 mid-maneuver salvos & emit level-distinct maneuver spark trails.
    if (live && r) {
      const routeU = clamp((this.time - r.start) / r.dur, 0, 1);
      if (r.autoSalvos && this.evolutionLevel >= 2) {
        for (const salvo of r.autoSalvos) {
          if (!salvo.fired && routeU >= salvo.at) {
            salvo.fired = true;
            for (let sIdx = 0; sIdx < salvo.count; sIdx++) {
              this.salvoQueue.push({
                delay: sIdx * 0.13,
                sideIndex: sIdx % 2,
                target: salvo.target,
              });
            }
          }
        }
      }
      if (r.vfxMode && r.vfxMode !== "none" && routeU < 0.92) {
        this.vfxTrailCarry += dt * (this.tier === "low" ? 14 : 32);
        while (this.vfxTrailCarry >= 1) {
          this.vfxTrailCarry -= 1;
          const crimson = r.vfxMode === "overdrive" && Math.random() < 0.34;
          const jitter = new Vector3(
            (Math.random() - 0.5) * 0.045,
            (Math.random() - 0.5) * 0.045,
            (Math.random() - 0.5) * 0.02,
          );
          this.spawnVfx(
            this.pos.clone().add(jitter),
            [-this.vel.x * 0.18, -this.vel.y * 0.18, -this.vel.z * 0.12],
            crimson ? [1.0, 0.24, 0.24] : [0.28, 0.84, 1.0],
            (0.012 + Math.random() * 0.012) * SCALE,
            0.65,
            0.9,
            0.28 + Math.random() * 0.18,
            0,
            3.0,
          );
        }
      }
    }

    // Limbs: hover pose (arms out, palms down; legs apart) to the flying pose + maneuver choreography.
    const t = this.time;
    const evoGoal = this.evolutionLevel >= 1 ? 1 : 0;
    const evo2Goal = this.evolutionLevel >= 2 ? 1 : 0;
    this.evo = live ? approach(this.evo, evoGoal, 5.5, dt) : evoGoal;
    this.evo2 = live ? approach(this.evo2, evo2Goal, 5.2, dt) : evo2Goal;
    if (Math.abs(this.evo - evoGoal) < 0.002) this.evo = evoGoal;
    if (Math.abs(this.evo2 - evo2Goal) < 0.002) this.evo2 = evo2Goal;
    const evo = this.evo;
    const evo2 = this.evo2;
    this.uniforms.uEvo.value = evo;
    this.uniforms.uEvo2.value = evo2;
    this.uniforms.uEvoTime.value = t;

    const sway = live ? Math.sin(t * 2.1) * 0.05 : 0;
    const poseStyle: ManeuverPoseStyle = live && r?.poseStyle ? r.poseStyle : "normal";
    this.arms.forEach((arm, i) => {
      const s = i ? 1 : -1;
      if (poseStyle === "salute" && i === 1) {
        arm.rotation.set(-1.35, -0.2, 0.55 + Math.sin(t * 10) * 0.08);
      } else if (poseStyle === "wings-swept") {
        arm.rotation.set(-0.55 - fly * 0.35, 0, s * 0.16);
      } else if (poseStyle === "flare") {
        arm.rotation.set(0.18, 0, s * 1.15);
      } else if (poseStyle === "combat") {
        arm.rotation.set(-1.1 + Math.sin(t * 14 + i) * 0.12, s * 0.18, s * 0.42);
      } else {
        arm.rotation.set(0.15 - fly * 0.55 - evo * 0.08, 0, s * (0.42 - fly * 0.3 + evo * 0.14 + sway * 0.4));
      }
    });
    this.legs.forEach((leg, i) => {
      const s = i ? 1 : -1;
      const spread = poseStyle === "flare" ? 0.28 : poseStyle === "combat" ? 0.18 : 0.08 - fly * 0.06 + evo * 0.04;
      leg.rotation.set(
        0.12 + fly * 0.3 + (live ? Math.sin(t * 1.7 + i) * 0.04 : 0),
        0,
        s * spread,
      );
    });
    // Deployable articulated Evolution wings (Lv.1 & Lv.2): unfurl wide & adapt to maneuver style.
    this.wings.forEach((wing, i) => {
      const s = i ? 1 : -1;
      wing.visible = evo > 0.01;
      if (!wing.visible) return;
      const unfold = 1 - (1 - evo) ** 3;
      const beatSpeed = poseStyle === "flare" ? 13 : poseStyle === "wings-swept" ? 4.5 : 7.2 + fly * 4.5 + evo2 * 2.2;
      const beatAmp = poseStyle === "flare" ? 0.26 : poseStyle === "wings-swept" ? 0.04 : 0.14 - fly * 0.05;
      const flap = live ? Math.sin(t * beatSpeed) * beatAmp : 0;
      const spanScale = (1 + evo2 * 0.12) * (poseStyle === "flare" ? 1.14 : 1);
      const sweepOffset = poseStyle === "wings-swept" ? -0.46 : poseStyle === "flare" ? 0.22 : 0;
      wing.scale.set(unfold * spanScale, unfold * (0.86 + 0.14 * unfold) * spanScale, unfold);
      wing.rotation.set(
        -0.12 - fly * 0.25 + (poseStyle === "wings-swept" ? -0.18 : 0),
        s * (-1.15 * (1 - unfold) - 0.24 - fly * 0.35 + sweepOffset + flap),
        s * (0.12 * unfold + flap * 0.65),
      );
    });
    // Deployable Lv.2 shoulder missile pods: pop up, angle forward & kick back on firing recoil.
    this.pods.forEach((pod, i) => {
      const s = i ? 1 : -1;
      this.podRecoil[i] = live ? Math.max(0, this.podRecoil[i] - dt * 5.5) : 0;
      pod.visible = evo2 > 0.01;
      if (!pod.visible) return;
      const open = 1 - (1 - evo2) ** 3;
      pod.scale.setScalar(open);
      pod.position.set(
        s * (0.022 + 0.004 * open),
        0.018 + 0.007 * open,
        -0.009 + 0.006 * open - this.podRecoil[i] * 0.006,
      );
      pod.rotation.set(-0.08 - this.podRecoil[i] * 0.22, s * (0.12 - 0.08 * open), 0);
    });
    // Position blazing electric-blue aura around the robot body.
    this.auraMesh.visible = evo > 0.01;
    if (this.auraMesh.visible) {
      const pulse = live ? 1 + Math.sin(t * (17 + evo2 * 8)) * (0.045 + evo2 * 0.02) : 1;
      const lvBoost = 1 + evo2 * 0.16;
      (this.uniforms.uAuraPos.value as Vector3).set(
        this.pos.x,
        this.pos.y + 0.008 * SCALE,
        this.pos.z - 0.008,
      );
      (this.uniforms.uAuraSize.value as Vector2).set(
        0.165 * SCALE * (0.65 + 0.45 * evo) * lvBoost * pulse,
        0.225 * SCALE * (0.65 + 0.45 * evo) * lvBoost * pulse,
      );
    }

    // Head: toward the pointer while hovering near it, ahead in flight.
    let yaw = live ? Math.sin(t * 0.5) * 0.18 : -0.18;
    let pitch = live ? Math.sin(t * 0.4) * 0.06 : 0.08;
    if (this.pointer && this.motion) {
      const [u, v] = projectToPlate(this.pos.x, this.pos.y, this.pos.z);
      const near = Math.hypot(this.pointerPlate.x - u, this.pointerPlate.y - v) < 560;
      if (near || this.hovered) {
        this.root.updateMatrixWorld(true);
        const d = this.root.worldToLocal(this.pointer.clone()).sub(this.head.position);
        yaw = clamp(Math.atan2(d.x, d.z), -0.85, 0.85);
        pitch = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.45, 0.45);
      }
    }
    yaw *= 1 - fly;
    pitch = pitch * (1 - fly) + fly * 0.9;
    this.look.yaw = live ? approach(this.look.yaw, yaw, 8, dt) : yaw;
    this.look.pitch = live ? approach(this.look.pitch, pitch, 8, dt) : pitch;
    this.head.rotation.set(-this.look.pitch, this.look.yaw, 0, "YXZ");

    if (live) this.keepFree();
    this.root.position.copy(this.pos);
    this.root.updateMatrixWorld(true);

    // Repulsor level follows the thrust; Evolution supercharges blue plasma; Lv.2 ignites red eyes.
    const thrust =
      0.55 + 0.45 * clamp(this.acc.length() / 1.2, 0, 1) + this.boost * 0.5 + evo * 0.25 + evo2 * 0.15;
    this.uniforms.uThrust.value = live
      ? approach(this.uniforms.uThrust.value as number, thrust, 10, dt)
      : 0.7 + evo * 0.3;
    const glowBase = this.uniforms.uGlowLevel.value as number;
    const eye = glowBase * (this.hovered ? 1.3 : 1) * (1 + evo * 0.3 + evo2 * 0.45);
    const th = (this.uniforms.uThrust.value as number) * glowBase;
    const power = live
      ? clamp(
          0.1 + 0.9 * (((this.uniforms.uThrust.value as number) - 0.55) / 0.45) + evo * 0.28 + evo2 * 0.12,
          0,
          1,
        )
      : 0;
    // Trail ribbon shifts to blazing electric sapphire-cyan in Evolution.
    (this.uniforms.uTrailColor.value as Vector3).set(
      0.34 - 0.2 * evo,
      0.6 + 0.22 * evo,
      0.9 + 0.1 * evo,
    );
    const p = new Vector3();
    const coreColor: Rgb = [
      (0.5 - 0.28 * evo) * eye,
      (0.82 + 0.06 * evo) * eye,
      1.0 * eye,
    ];
    // Lv.1 eyes: electric ice-blue; Lv.2 eyes: fierce glowing crimson RED!
    const eyeCol: Rgb = [
      (0.45 - 0.15 * evo + 0.7 * evo2) * eye,
      (0.8 + 0.1 * evo - 0.82 * evo2) * eye,
      (1.0 - 0.93 * evo2) * eye,
    ];
    const thrCol: Rgb = [
      (0.55 - 0.33 * evo) * th,
      (0.8 + 0.04 * evo) * th,
      1.0 * th,
    ];
    const colors: Rgb[] = [
      coreColor,
      eyeCol,
      eyeCol,
      thrCol,
      thrCol,
      thrCol,
      thrCol,
      thrCol,
      thrCol,
    ];
    this.anchors.forEach((a, i) => {
      a.getWorldPosition(p);
      this.glowPos.set([p.x, p.y, p.z], i * 3);
      const k = i === 0 ? 0.5 : i < 3 ? 0.55 : 0.42;
      this.glowColor.set(colors[i].map((c) => c * k) as Rgb, i * 3);
    });
    // The sole and jet-pack glows warm toward the flame colour under thrust.
    for (let i = 5; i < 9; i++)
      for (let c = 0; c < 3; c++)
        this.glowColor[i * 3 + c] +=
          (FLAME_TINT[c] * th * 0.42 - this.glowColor[i * 3 + c]) * power * 0.7;
    this.glowGeo.attributes.position.needsUpdate = true;
    this.glowGeo.attributes.aColor.needsUpdate = true;
    if (live) this.exhaust.update(dt, this.time, power, this.vel, this.tier === "low");
    else if (!this.motion) this.exhaust.off();
    if (live) this.updateMissiles(dt);
    const [plateU] = projectToPlate(this.pos.x, this.pos.y, this.pos.z);
    studioAudio.updateRobot({
      active: live && this.opts.clock.isRunning,
      speed,
      power,
      panX: (plateU / PLATE_W) * 2 - 1,
      boost: this.boost,
      evolution: evo + evo2,
    });

    // Wall: an occlusion shadow that tightens near the board, and the spill.
    const gap = Math.max(0.02, this.pos.z - WALL_Z);
    (this.uniforms.uShadow.value as Vector4).set(
      this.pos.x - 0.012 - gap * 0.08,
      this.pos.y - 0.012 - gap * 0.05,
      0.045 + gap * 0.22,
      0.3 * Math.exp(-gap / 0.35),
    );
    const spill = this.uniforms.uSpillPos.value as Vector3[];
    const spillColor = this.uniforms.uSpillColor.value as Vector3[];
    this.anchors[0].getWorldPosition(spill[0]);
    this.anchors[3].getWorldPosition(spill[1]).lerp(this.anchors[4].getWorldPosition(p), 0.5);
    this.anchors[5].getWorldPosition(spill[2]).lerp(this.anchors[6].getWorldPosition(p), 0.5);
    const room = this.plate === "night" ? 1.4 : this.plate === "day" ? 0.35 : 0.8;
    spillColor[0].set(0.4 - 0.28 * evo, 0.7 + 0.06 * evo, 1.0).multiplyScalar((0.5 + 1.05 * evo + 0.35 * evo2) * eye * room);
    spillColor[1].set(0.45 - 0.3 * evo, 0.72 + 0.08 * evo, 1.0).multiplyScalar((0.6 + 0.85 * evo) * th * room);
    spillColor[2]
      .set(0.5 - 0.32 * evo, 0.75 + 0.05 * evo, 1.0)
      .lerp(this.scratch.set(...FLAME_TINT), power * (1 - evo * 0.55))
      .multiplyScalar((0.8 * th + 1.4 * power + 0.9 * evo) * room);

    this.updateTrail(live, speed);
    this.reportRect();
  }

  private spawnVfx(
    pos: Vector3,
    vel: V3,
    color: Rgb,
    size0: number,
    grow: number,
    alpha0: number,
    life: number,
    kind: 0 | 1 | 2,
    drag = 2.4,
  ) {
    const i = this.vfxNext % VFX_MAX;
    this.vfxNext = (this.vfxNext + 1) % VFX_MAX;
    this.vfxPos.set([pos.x, pos.y, pos.z], i * 3);
    this.vfxVel.set(vel, i * 3);
    this.vfxColor.set(color, i * 3);
    this.vfxAge[i] = 0;
    this.vfxLife[i] = life;
    this.vfxSize0[i] = size0;
    this.vfxGrow[i] = grow;
    this.vfxAlpha0[i] = alpha0;
    this.vfxKind[i] = kind;
    this.vfxDrag[i] = drag;
    this.vfxAttr.set([size0, alpha0, kind], i * 3);
  }

  private launchOneMissile(sideIndex: number, aimedTarget?: { u: number; v: number }) {
    const slot = this.missiles.find((m) => !m.active);
    if (!slot) return;
    const s = sideIndex ? 1 : -1;
    const origin = this.podMuzzles[sideIndex].getWorldPosition(new Vector3());
    this.podRecoil[sideIndex] = 1;

    // Lock onto the user's aimed point if provided; otherwise aim near pointer or sweep across the studio.
    let targetU = 420 + Math.random() * 920;
    let targetV = 150 + Math.random() * 440;
    if (aimedTarget) {
      targetU = clamp(aimedTarget.u + s * 14 + (Math.random() - 0.5) * 14, 60, PLATE_W - 60);
      targetV = clamp(aimedTarget.v + (Math.random() - 0.5) * 14, 50, PLATE_H - 60);
    } else if (this.pointer && this.pointerPlate.x > 80 && this.pointerPlate.x < PLATE_W - 80) {
      targetU = clamp(this.pointerPlate.x + (Math.random() - 0.5) * 90, 140, PLATE_W - 140);
      targetV = clamp(this.pointerPlate.y + (Math.random() - 0.5) * 70, 90, PLATE_H - 160);
    } else {
      const [ru] = projectToPlate(origin.x, origin.y, origin.z);
      targetU = ru > PLATE_W * 0.5 ? 280 + Math.random() * 520 : 980 + Math.random() * 520;
    }
    const target = new Vector3(...plateToWorld(targetU, targetV, -1.85 - Math.random() * 0.18));

    // Cubic Bezier homing flight arc: crisp outward-upward tube ejection -> sweeping dive to target.
    const sideFlare = new Vector3(s * (0.14 + Math.random() * 0.08), 0.08 + Math.random() * 0.06, 0.14);
    slot.p0.copy(origin);
    slot.p1.copy(origin).add(sideFlare);
    slot.p2.copy(origin).lerp(target, 0.65).add(new Vector3(-s * 0.08, 0.07, 0.12));
    slot.p3.copy(target);
    slot.pos.copy(origin);
    slot.prevPos.copy(origin);
    slot.t = 0;
    slot.dur = 0.86 + Math.random() * 0.18;
    slot.roll = Math.random() * Math.PI * 2;
    slot.smokeCarry = 0;
    slot.active = true;
    slot.mesh.position.copy(origin);
    slot.mesh.visible = true;

    const [u] = projectToPlate(origin.x, origin.y, origin.z);
    studioAudio.playMissileLaunch((u / PLATE_W) * 2 - 1, (targetU / PLATE_W) * 2 - 1, slot.dur);

    // Muzzle ignition flash + launch smoke burst.
    this.spawnVfx(origin, [0, 0, 0], [1.0, 0.78, 0.35], 0.055 * SCALE, 1.4, 1.0, 0.14, 0, 4);
    for (let k = 0; k < 4; k++) {
      this.spawnVfx(
        origin,
        [(Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12, -0.08],
        [0.72, 0.76, 0.82],
        0.02 * SCALE,
        2.6,
        0.5,
        0.45,
        1,
        3.2,
      );
    }
  }

  private detonateMissile(pos: Vector3) {
    const [u] = projectToPlate(pos.x, pos.y, pos.z);
    studioAudio.playMissileExplosion((u / PLATE_W) * 2 - 1);
    // Crisp expanding blue-white + golden shockwave rings.
    this.spawnVfx(pos, [0, 0, 0], [0.45, 0.9, 1.0], 0.04 * SCALE, 5.2, 1.0, 0.36, 2, 1);
    this.spawnVfx(pos, [0, 0, 0], [1.0, 0.72, 0.24], 0.03 * SCALE, 3.8, 0.95, 0.28, 2, 1);
    // Blazing core flash.
    this.spawnVfx(pos, [0, 0, 0], [1.0, 0.94, 0.76], 0.095 * SCALE, 1.9, 1.2, 0.22, 0, 2);
    // 18 scattering glowing sparks.
    for (let i = 0; i < 18; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI;
      const spd = 0.28 + Math.random() * 0.52;
      const vx = Math.cos(theta) * Math.cos(phi) * spd;
      const vy = Math.sin(phi) * spd;
      const vz = Math.sin(theta) * Math.cos(phi) * spd * 0.5;
      const blueSpark = i % 4 === 0;
      this.spawnVfx(
        pos,
        [vx, vy, vz],
        blueSpark ? [0.35, 0.88, 1.0] : [1.0, 0.55 + Math.random() * 0.35, 0.12],
        (0.014 + Math.random() * 0.012) * SCALE,
        0.2,
        1.0,
        0.34 + Math.random() * 0.28,
        0,
        3.4,
      );
    }
    // 6 warm expanding smoke puffs.
    for (let i = 0; i < 6; i++) {
      this.spawnVfx(
        pos,
        [(Math.random() - 0.5) * 0.18, 0.04 + Math.random() * 0.12, (Math.random() - 0.5) * 0.1],
        [0.52, 0.52, 0.56],
        0.032 * SCALE,
        2.8,
        0.48,
        0.65 + Math.random() * 0.35,
        1,
        2.6,
      );
    }
  }

  private updateMissiles(dt: number) {
    // Process staggered salvo launch queue.
    for (let i = this.salvoQueue.length - 1; i >= 0; i--) {
      this.salvoQueue[i].delay -= dt;
      if (this.salvoQueue[i].delay <= 0) {
        const job = this.salvoQueue.splice(i, 1)[0];
        this.launchOneMissile(job.sideIndex, job.target);
      }
    }

    // Advance active 3D micro-missiles along their homing Bezier curves.
    const dir = new Vector3();
    const qAlign = new Quaternion();
    const qSpin = new Quaternion();
    for (const m of this.missiles) {
      if (!m.active) continue;
      m.t += dt / m.dur;
      if (m.t >= 1) {
        m.active = false;
        m.mesh.visible = false;
        this.detonateMissile(m.p3);
        continue;
      }
      // Smooth acceleration (boost phase speeds up cleanly after tube ejection).
      const u = m.t * m.t * (2.2 - 1.2 * m.t);
      const inv = 1 - u;
      m.prevPos.copy(m.pos);
      m.pos
        .copy(m.p0)
        .multiplyScalar(inv * inv * inv)
        .addScaledVector(m.p1, 3 * inv * inv * u)
        .addScaledVector(m.p2, 3 * inv * u * u)
        .addScaledVector(m.p3, u * u * u);
      m.mesh.position.copy(m.pos);

      dir.copy(m.pos).sub(m.prevPos);
      if (dir.lengthSq() > 1e-9) {
        dir.normalize();
        qAlign.setFromUnitVectors(Z_FORWARD, dir);
        m.roll += dt * 16;
        qSpin.setFromAxisAngle(Z_FORWARD, m.roll);
        m.mesh.quaternion.copy(qAlign).multiply(qSpin);
      }

      // Emit continuous fiery rocket exhaust + swirling white-grey contrail smoke.
      m.smokeCarry += dt * (this.tier === "low" ? 45 : 95);
      while (m.smokeCarry >= 1) {
        m.smokeCarry -= 1;
        const tail = m.pos.clone().addScaledVector(dir, -0.014 * SCALE);
        this.spawnVfx(
          tail,
          [-dir.x * 0.08, -dir.y * 0.08, -dir.z * 0.08],
          [1.0, 0.72, 0.22],
          0.022 * SCALE,
          0.35,
          0.95,
          0.11,
          0,
          4.0,
        );
        this.spawnVfx(
          tail,
          [(Math.random() - 0.5) * 0.04, 0.025 + Math.random() * 0.03, (Math.random() - 0.5) * 0.04],
          [0.78, 0.82, 0.88],
          0.015 * SCALE,
          3.2,
          0.38,
          0.55 + Math.random() * 0.25,
          1,
          2.2,
        );
      }
    }

    // Update all missile trail & explosion particles.
    let anyVfx = false;
    for (let i = 0; i < VFX_MAX; i++) {
      const life = this.vfxLife[i];
      if (life <= 0) continue;
      const age = this.vfxAge[i] + dt;
      if (age >= life) {
        this.vfxLife[i] = 0;
        this.vfxAttr[i * 3] = 0;
        this.vfxAttr[i * 3 + 1] = 0;
        continue;
      }
      anyVfx = true;
      this.vfxAge[i] = age;
      const drag = Math.exp(-dt * this.vfxDrag[i]);
      const o = i * 3;
      this.vfxVel[o] *= drag;
      this.vfxVel[o + 1] = this.vfxVel[o + 1] * drag - (this.vfxKind[i] === 0 ? 0.12 * dt : 0);
      this.vfxVel[o + 2] *= drag;
      this.vfxPos[o] += this.vfxVel[o] * dt;
      this.vfxPos[o + 1] += this.vfxVel[o + 1] * dt;
      this.vfxPos[o + 2] += this.vfxVel[o + 2] * dt;

      const prog = age / life;
      const size = this.vfxSize0[i] * (1 + this.vfxGrow[i] * Math.sqrt(prog));
      const fade = (1 - prog) ** (this.vfxKind[i] === 2 ? 1.4 : 1.7);
      this.vfxAttr[o] = size;
      this.vfxAttr[o + 1] = this.vfxAlpha0[i] * fade;
      this.vfxAttr[o + 2] = this.vfxKind[i];
    }
    if (anyVfx || this.vfxNext > 0) {
      (this.vfxGeo.getAttribute("position") as BufferAttribute).needsUpdate = true;
      (this.vfxGeo.getAttribute("aColor") as BufferAttribute).needsUpdate = true;
      (this.vfxGeo.getAttribute("aVfx") as BufferAttribute).needsUpdate = true;
    }
  }

  private updateTrail(live: boolean, speed: number) {
    const now = this.time;
    if (live) {
      const p = this.anchors[5].getWorldPosition(new Vector3());
      p.lerp(this.anchors[6].getWorldPosition(new Vector3()), 0.5);
      const last = this.trail[0];
      if (!last || last.p.distanceTo(p) > 0.0025) {
        this.trail.unshift({ p, t: now, k: smooth(0.12, 0.45, speed) });
        if (this.trail.length > (this.tier === "low" ? 16 : 32)) this.trail.pop();
      } else last.p.copy(p);
    }
    const life = 0.45;
    while (this.trail.length && now - this.trail[this.trail.length - 1].t > life) this.trail.pop();
    const n = this.trail.length;
    if (!this.motion || n < 2) {
      this.trailGeo.setDrawRange(0, 0);
      return;
    }
    const cam = new Vector3(0, DESK_CAMERA.height, 0);
    const dir = new Vector3();
    const side = new Vector3();
    const view = new Vector3();
    for (let i = 0; i < n; i++) {
      const a = this.trail[Math.max(0, i - 1)].p;
      const b = this.trail[Math.min(n - 1, i + 1)].p;
      dir.copy(b).sub(a).normalize();
      view.copy(cam).sub(this.trail[i].p).normalize();
      side.crossVectors(dir, view).normalize();
      const age = (now - this.trail[i].t) / life;
      const w = 0.0016 * SCALE * (1 - age * 0.6);
      const q = this.trail[i].p;
      this.trailPos.set([q.x + side.x * w, q.y + side.y * w, q.z + side.z * w], i * 6);
      this.trailPos.set([q.x - side.x * w, q.y - side.y * w, q.z - side.z * w], i * 6 + 3);
      const fade = (1 - age) * (1 - age) * this.trail[i].k * 0.55 * (i === 0 ? 0 : 1);
      this.trailFade[i * 2] = fade;
      this.trailFade[i * 2 + 1] = fade;
    }
    this.trailGeo.attributes.position.needsUpdate = true;
    this.trailGeo.attributes.aFade.needsUpdate = true;
    this.trailGeo.setDrawRange(0, (n - 1) * 6);
  }

  private reportRect() {
    if (!this.opts.onRect) return;
    const [x0, y0, x1, y1] = this.bounds();
    const l = this.lastRect;
    if (
      Math.abs(l[0] - x0) < 1 &&
      Math.abs(l[1] - y0) < 1 &&
      Math.abs(l[2] - x1) < 1 &&
      Math.abs(l[3] - y1) < 1
    )
      return;
    this.lastRect = [x0, y0, x1, y1];
    this.opts.onRect(x0, y0, x1, y1);
  }

  private frame = (info: FrameInfo) => {
    if (this.lost) return;
    const animated = this.motion && info.dt > 0;
    if (!animated && !this.dirty) return;
    // A paused clock redraws the current pose as it is.
    if (animated) this.place(info.dt);
    else if (!this.motion) this.place(0);
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
  };
}
