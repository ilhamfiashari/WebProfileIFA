import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DataTexture,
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
  glowFragment,
  glowVertex,
  mascotFragment,
  mascotVertex,
  trailFragment,
  trailVertex,
  wallFragment,
  wallVertex,
} from "./mascot-shaders";
import type { FrameClock, FrameInfo, RenderTier } from "./render-clock";

/**
 * The flying robot: an original IFA collectible (red paint and gold, round
 * helmet with a visor band and two round eyes, a crest fin, ear pods, a
 * hexagonal chest core, palm and sole repulsors, a small jet pack). It flies
 * in the free pegboard air between the wall map and the window, rendered by
 * its own small canvas with the desk's solved camera, on the studio clock.
 *
 * Flight is a damped spring chasing a target that runs along authored
 * Catmull-Rom routes, so it accelerates, overshoots a little and settles;
 * the body leans into its thrust, aligns with the velocity at speed and
 * banks into turns. Its projected bounds are clamped to free plate regions,
 * so it can never cover the CRT, the weather card or the window view.
 *
 * A double-click in the scene sends it there (`follow`): it flies to the
 * point with the same spring, hovers facing the viewer, follows the pointer
 * for a few seconds and goes back to its patrol after ~6 s idle (or on Esc).
 * While following it may use the whole wall above the CRT and the desk,
 * still clear of the CRT, the window and the weather card.
 */
const PLATE_W = 1774;
const PLATE_H = 887;
/**
 * Plate region of the robot canvas: the wall above the CRT, from the poster
 * to the window frame (the patrol uses its right part; following, all of it).
 */
export const ROBOT_REGION = { x: 230, y: 0, width: 1030, height: 330 } as const;
/** The pegboard plane (metres). */
const WALL_Z = -2.405;
/** Where the robot's projected bounds may be: the free column and the strip above the map. */
const FREE: [number, number, number, number][] = [
  [1026, 4, 1242, 306],
  [640, 3, 1242, 104],
];
/**
 * While following the pointer: the wall in front of the poster and the map,
 * down to the CRT's top (y 318) and left of the window frame (x 1205).
 */
const FOLLOW_AREA: [number, number, number, number] = [250, 4, 1205, 318];
const FOLLOW_FREE: [number, number, number, number][] = [...FREE, FOLLOW_AREA];
/** Follow depth: just in front of the pegboard and the map, behind everything on the desk. */
const FOLLOW_Z = -2.24;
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

const M = {
  paint: { albedo: [0.52, 0.022, 0.016], metal: 0.45, rough: 0.26, coat: 1 },
  gold: { albedo: [0.83, 0.55, 0.2], metal: 1, rough: 0.28, coat: 0 },
  gun: { albedo: [0.05, 0.05, 0.056], metal: 0.9, rough: 0.38, coat: 0 },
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

type Route = { curve: CatmullRomCurve3; start: number; dur: number; stiff: number; roll: number };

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
  private clicks = 0;
  private spin = 0;
  private boost = 0;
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
  /** Uses the wide follow area until it is back in its patrol column. */
  private wide = false;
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
    const [wx0, wy0] = plateToWorld(ROBOT_REGION.x, ROBOT_REGION.y + ROBOT_REGION.height, WALL_Z);
    const [wx1, wy1] = plateToWorld(ROBOT_REGION.x + ROBOT_REGION.width, ROBOT_REGION.y, WALL_Z);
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
    }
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
    this.wide = false;
    if (!motion) {
      this.pos.set(...HOME);
      this.exhaust.off();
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
   * Points over the CRT, the window or the weather card become the nearest
   * free spot beside them. Returns false when the robot cannot follow now.
   */
  followTo(u: number, v: number) {
    if (!this.followEnabled || !this.motion || !this.opts.clock.isRunning) return false;
    this.route = null;
    this.wide = true;
    this.follow = {
      target: new Vector3(),
      active: this.time,
      pointerUntil: this.time + FOLLOW_POINTER,
    };
    this.aim(u, v);
    this.boost = Math.max(this.boost, 0.6);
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
    this.hovered = on;
  }

  /** A click: a loop, then a barrel roll on the next click. */
  poke() {
    if (!this.motion || !this.opts.clock.isRunning) return;
    if (this.route && this.route.stiff > 20) return;
    this.follow = null;
    const p = this.pos.clone();
    const dir = p.x > HOME[0] ? -1 : 1;
    if (this.clicks++ % 2 === 0) {
      const r = 0.06;
      const c = p.clone().add(new Vector3(0, r, 0.01));
      const pts = [p.clone()];
      for (let i = 1; i <= 12; i++) {
        const a = -Math.PI / 2 + (i / 12) * Math.PI * 2;
        pts.push(new Vector3(c.x + dir * Math.cos(a) * r, c.y + Math.sin(a) * r, c.z));
      }
      pts.push(p.clone().add(new Vector3(dir * 0.02, 0, 0)), new Vector3(...HOME));
      this.startRoute(pts, 2.3, 60, 0);
    } else {
      const pts = [
        p.clone(),
        p.clone().add(new Vector3(dir * 0.07, 0.035, 0.02)),
        p.clone().add(new Vector3(dir * 0.12, 0.07, 0.03)),
        p.clone().add(new Vector3(dir * 0.05, 0.09, 0.01)),
        new Vector3(...HOME),
      ];
      this.startRoute(pts, 2.1, 34, 1);
    }
    this.boost = 1;
    this.invalidate();
  }

  dispose() {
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
    const [ax0, ay0, ax1, ay1] = FOLLOW_AREA;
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

  private startRoute(points: Vector3[], dur: number, stiff: number, roll: number) {
    this.route = {
      curve: new CatmullRomCurve3(points, false, "centripetal"),
      start: this.time,
      dur,
      stiff,
      roll,
    };
  }

  /** Authored patrols in plate pixels and depth; each starts where the robot is. */
  private patrolRoute() {
    const routes: [number, number, number][][] = [
      [
        [1196, 82, -2.28],
        [1066, 136, -2.14],
        [1086, 244, -2.0],
        [1190, 222, -2.14],
      ],
      [
        [1160, 48, -2.3],
        [930, 40, -2.32],
        [720, 44, -2.3],
        [780, 56, -2.26],
        [1060, 46, -2.3],
      ],
      [
        [1100, 206, -1.92],
        [1170, 150, -1.98],
      ],
      [
        [1070, 104, -2.22],
        [1198, 196, -2.2],
        [1198, 98, -2.26],
        [1068, 232, -2.14],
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
    this.startRoute(pts, 1.2 + length / 0.3, 11, 0);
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

  /** Keep the projected robot inside a free plate region (at its current depth). */
  private keepFree() {
    const box = this.bounds();
    const cx = (box[0] + box[2]) / 2;
    const cy = (box[1] + box[3]) / 2;
    let best: [number, number] | null = null;
    let bestCost = Infinity;
    for (const [x0, y0, x1, y1] of this.wide ? FOLLOW_FREE : FREE) {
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
      if (!this.follow && !this.route && this.wide) {
        // Home again: back to the patrol's free regions.
        const [u, v] = projectToPlate(this.pos.x, this.pos.y, this.pos.z);
        if (u > 1060 && v < 300) this.wide = false;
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
      const u = clamp((this.time - r.start) / (r.dur * 0.72), 0, 1);
      this.spin = u * u * (3 - 2 * u) * Math.PI * 2;
    } else this.spin = 0;
    if (live) this.quat.slerp(target, 1 - Math.exp(-dt * (stunt ? 18 : 8)));
    else this.quat.copy(target);
    if (!this.motion) {
      // The held pose: a slight forward lean.
      this.quat.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.12));
    }
    this.root.position.copy(this.pos);
    this.root.quaternion.copy(this.quat);
    // The barrel roll turns about the travel axis on top of the smoothed attitude.
    if (this.spin)
      this.root.quaternion.multiply(
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), this.spin),
      );

    // Limbs: hover pose (arms out, palms down; legs apart) to the flying pose.
    const t = this.time;
    const sway = live ? Math.sin(t * 2.1) * 0.05 : 0;
    this.arms.forEach((arm, i) => {
      const s = i ? 1 : -1;
      arm.rotation.set(0.15 - fly * 0.55, 0, s * (0.42 - fly * 0.3 + sway * 0.4));
    });
    this.legs.forEach((leg, i) => {
      const s = i ? 1 : -1;
      leg.rotation.set(
        0.12 + fly * 0.3 + (live ? Math.sin(t * 1.7 + i) * 0.04 : 0),
        0,
        s * (0.08 - fly * 0.06),
      );
    });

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

    // Repulsor level follows the thrust; eyes perk up on hover.
    const thrust = 0.55 + 0.45 * clamp(this.acc.length() / 1.2, 0, 1) + this.boost * 0.5;
    this.uniforms.uThrust.value = live
      ? approach(this.uniforms.uThrust.value as number, thrust, 10, dt)
      : 0.7;
    const glowBase = this.uniforms.uGlowLevel.value as number;
    const eye = glowBase * (this.hovered ? 1.3 : 1);
    const th = (this.uniforms.uThrust.value as number) * glowBase;
    // Exhaust power 0..1: a small flame hovering, a long one accelerating.
    const power = live
      ? clamp(0.1 + 0.9 * (((this.uniforms.uThrust.value as number) - 0.55) / 0.45), 0, 1)
      : 0;
    const p = new Vector3();
    const colors: Rgb[] = [
      [0.5 * eye, 0.82 * eye, 1 * eye],
      [0.45 * eye, 0.8 * eye, 1 * eye],
      [0.45 * eye, 0.8 * eye, 1 * eye],
      [0.55 * th, 0.8 * th, 1 * th],
      [0.55 * th, 0.8 * th, 1 * th],
      [0.6 * th, 0.82 * th, 1 * th],
      [0.6 * th, 0.82 * th, 1 * th],
      [0.5 * th, 0.72 * th, 1 * th],
      [0.5 * th, 0.72 * th, 1 * th],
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
    spillColor[0].set(0.4, 0.7, 1).multiplyScalar(0.5 * eye * room);
    spillColor[1].set(0.45, 0.72, 1).multiplyScalar(0.6 * th * room);
    spillColor[2]
      .set(0.5, 0.75, 1)
      .lerp(this.scratch.set(...FLAME_TINT), power)
      .multiplyScalar((0.8 * th + 1.4 * power) * room);

    this.updateTrail(live, speed);
    this.reportRect();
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
