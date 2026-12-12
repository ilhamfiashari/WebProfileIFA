import {
  BoxGeometry,
  CanvasTexture,
  DataTexture,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  NoBlending,
  PerspectiveCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  type Texture,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from "three";
import {
  DESK_CAMERA,
  DESK_LANDMARKS,
  DESK_PAD,
  DESK_REGION,
  plateToDesk,
  plateToWorld,
  projectToPlate,
} from "./desk-geometry";
import { IOT, NetDevices, type NetHitShapes, PHONE, ROUTER } from "./desk-network";
import type { LampTone, NetActivity, RgbMode } from "./desk-settings";
import {
  capFragment,
  capVertex,
  caseFragment,
  deskFragment,
  deskVertex,
  mouseFragment,
  plainVertex,
  plateFragment,
  switchFragment,
  switchVertex,
} from "./desk-shaders";
import {
  buildCase,
  buildKeycaps,
  buildMouse,
  CAP_LIFT,
  CASE,
  CASE_TILT,
  caseRim,
  keyCenter,
  keyTopSize,
  type LegendCell,
  MOUSE,
} from "./keyboard-geometry";
import { ENTER_KEY, KEY_FIELD, KEY_UNIT, KEYBOARD_KEYS, keysForChar } from "./keyboard-layout";
import { Professor } from "./mascot-professor";
import type { FrameClock, FrameInfo, RenderTier } from "./render-clock";
import { onStudioEvent } from "./studio-events";

export type DeskPlate = "sunrise" | "day" | "dusk" | "night";
type Rgb = [number, number, number];

const PLATE_W = 1774;
const PLATE_H = 887;
const KEY_COUNT = KEYBOARD_KEYS.length;
/** Keyboard centre on the desk (metres), centred under the CRT, a little behind the pad centre. */
const KB_X = -0.035;
const KB_Z = -1.642;
/** LED light map laid on the desk around the keyboard: 4.8 mm cells. */
const GRID_W = 98;
const GRID_H = 52;
const GRID = { x: KB_X - 0.236, z: KB_Z - 0.124, w: 0.472, h: 0.248 };

/** Room light per plate, matched by eye to the photographed CRT casing and the pad. */
const PHASES: Record<
  DeskPlate,
  { sky: Rgb; ground: Rgb; win: Rgb; fill: Rgb; crt: number; exposure: number }
> = {
  sunrise: {
    sky: [0.17, 0.145, 0.153],
    ground: [0.17, 0.093, 0.051],
    win: [0.5, 0.32, 0.2],
    fill: [0.05, 0.08, 0.2],
    crt: 0.9,
    exposure: 1,
  },
  day: {
    sky: [0.221, 0.204, 0.196],
    ground: [0.221, 0.128, 0.068],
    win: [0.42, 0.38, 0.33],
    fill: [0.012, 0.012, 0.015],
    crt: 0.25,
    exposure: 1,
  },
  dusk: {
    sky: [0.145, 0.119, 0.128],
    ground: [0.153, 0.085, 0.044],
    win: [0.36, 0.2, 0.12],
    fill: [0.05, 0.08, 0.19],
    crt: 1,
    exposure: 1,
  },
  night: {
    sky: [0.076, 0.085, 0.128],
    ground: [0.102, 0.058, 0.031],
    win: [0.04, 0.06, 0.12],
    fill: [0.07, 0.12, 0.32],
    crt: 1.15,
    exposure: 1.05,
  },
};
const LAMP_TONES: Record<LampTone, Rgb> = {
  warm: [1, 0.56, 0.26],
  neutral: [1, 0.8, 0.6],
  cool: [0.78, 0.86, 1],
};

const srgbToLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function hexToRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255) as Rgb;
}
function hsv(h: number, s: number, v: number): Rgb {
  const f = (n: number) => {
    const k = (n + h * 6) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return [f(5), f(3), f(1)];
}

/** Legends drawn once into an alpha atlas; returns the texture and each key's cell. */
function legendAtlas(anisotropy: number) {
  const canvas = document.createElement("canvas");
  const pxPerM = 6000;
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  const cells: (LegendCell | null)[] = [];
  if (!ctx) return { texture: null, cells: KEYBOARD_KEYS.map(() => null) };
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let x = 2;
  let y = 2;
  let rowH = 0;
  const font = (mm: number, weight = 600) =>
    `${weight} ${Math.round(mm * pxPerM * 0.001)}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  for (const key of KEYBOARD_KEYS) {
    if (!key.label) {
      cells.push(null);
      continue;
    }
    const [tw, td] = keyTopSize(key);
    const w = Math.ceil(tw * pxPerM);
    const h = Math.ceil(td * pxPerM);
    if (x + w + 2 > canvas.width) {
      x = 2;
      y += rowH + 4;
      rowH = 0;
    }
    const lines = key.label.split("\n");
    ctx.save();
    ctx.translate(x, y);
    if (lines.length === 2) {
      ctx.font = font(3.1);
      ctx.fillText(lines[0], w / 2, h * 0.3);
      ctx.fillText(lines[1], w / 2, h * 0.7);
    } else if (key.label.length === 1) {
      ctx.font = font(/[←↑→↓]/.test(key.label) ? 3.8 : 4.4);
      ctx.fillText(key.label, w / 2, h * 0.47);
    } else {
      ctx.font = font(key.label.length > 5 ? 2.1 : 2.5);
      ctx.fillText(key.label, w / 2, h * 0.5);
    }
    ctx.restore();
    cells.push({
      u: x / canvas.width,
      v: y / canvas.height,
      du: w / canvas.width,
      dv: h / canvas.height,
    });
    x += w + 4;
    rowH = Math.max(rowH, h);
  }
  const texture = new CanvasTexture(canvas);
  texture.flipY = false;
  texture.anisotropy = anisotropy;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  return { texture, cells };
}

/**
 * Two-channel RGB logo mask for the mouse palm shell: R = crisp IFA silhouette,
 * G = soft diffuser halo. Starts with a crisp vector IFA fallback on frame 0
 * and upgrades automatically to `/images/logo.png` once loaded.
 */
function mouseLogoTexture(anisotropy: number, onReady: () => void) {
  const W = 256;
  const H = 128;
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const outCtx = out.getContext("2d");

  const sharp = document.createElement("canvas");
  sharp.width = W;
  sharp.height = H;
  const sharpCtx = sharp.getContext("2d", { willReadFrequently: true });

  const small = document.createElement("canvas");
  small.width = 48;
  small.height = 24;
  const smallCtx = small.getContext("2d");

  const halo = document.createElement("canvas");
  halo.width = W;
  halo.height = H;
  const haloCtx = halo.getContext("2d", { willReadFrequently: true });

  const texture = new CanvasTexture(out);
  texture.flipY = false;
  texture.anisotropy = anisotropy;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;

  const bake = (drawSharp: (ctx: CanvasRenderingContext2D) => void) => {
    if (!outCtx || !sharpCtx || !smallCtx || !haloCtx) return;
    sharpCtx.clearRect(0, 0, W, H);
    drawSharp(sharpCtx);

    // Downsample and upsample twice for a browser-consistent soft halo.
    smallCtx.clearRect(0, 0, small.width, small.height);
    smallCtx.imageSmoothingEnabled = true;
    smallCtx.drawImage(sharp, 0, 0, small.width, small.height);
    haloCtx.clearRect(0, 0, W, H);
    haloCtx.imageSmoothingEnabled = true;
    haloCtx.drawImage(small, 0, 0, W, H);
    smallCtx.clearRect(0, 0, small.width, small.height);
    smallCtx.drawImage(halo, 0, 0, small.width, small.height);
    haloCtx.clearRect(0, 0, W, H);
    haloCtx.drawImage(small, 0, 0, W, H);

    const sharpData = sharpCtx.getImageData(0, 0, W, H).data;
    const haloData = haloCtx.getImageData(0, 0, W, H).data;
    const merged = outCtx.createImageData(W, H);
    for (let i = 0; i < merged.data.length; i += 4) {
      merged.data[i] = Math.min(255, Math.round(sharpData[i + 3] * 1.15));
      merged.data[i + 1] = Math.min(255, Math.round(haloData[i + 3] * 1.85));
      merged.data[i + 2] = 0;
      merged.data[i + 3] = 255;
    }
    outCtx.putImageData(merged, 0, 0);
    texture.needsUpdate = true;
  };

  // Synchronous vector fallback for frame 0.
  bake((ctx) => {
    ctx.fillStyle = "#fff";
    ctx.font = '900 94px "Helvetica Neue", Helvetica, Arial, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("IFA", W / 2, H / 2 + 2);
  });

  // Upgrade to the exact brand logo asset once loaded.
  const img = new window.Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    bake((ctx) => {
      const padX = 12;
      const padY = 10;
      const maxW = W - padX * 2;
      const maxH = H - padY * 2;
      const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    });
    onReady();
  };
  img.src = "/images/logo.png";

  return texture;
}

/** Separable box blur (in place via scratch), `passes` times, radius `r` cells. */
function boxBlur(src: Float32Array, tmp: Float32Array, r: number, passes: number) {
  const norm = 1 / (2 * r + 1);
  for (let pass = 0; pass < passes; pass++) {
    for (let y = 0; y < GRID_H; y++)
      for (let ch = 0; ch < 3; ch++) {
        let acc = 0;
        const row = y * GRID_W;
        for (let i = -r; i <= r; i++)
          acc += src[(row + Math.min(GRID_W - 1, Math.max(0, i))) * 3 + ch];
        for (let x = 0; x < GRID_W; x++) {
          tmp[(row + x) * 3 + ch] = acc * norm;
          const add = Math.min(GRID_W - 1, x + r + 1);
          const sub = Math.max(0, x - r);
          acc += src[(row + add) * 3 + ch] - src[(row + sub) * 3 + ch];
        }
      }
    for (let x = 0; x < GRID_W; x++)
      for (let ch = 0; ch < 3; ch++) {
        let acc = 0;
        for (let i = -r; i <= r; i++)
          acc += tmp[(Math.min(GRID_H - 1, Math.max(0, i)) * GRID_W + x) * 3 + ch];
        for (let y = 0; y < GRID_H; y++) {
          src[(y * GRID_W + x) * 3 + ch] = acc * norm;
          const add = Math.min(GRID_H - 1, y + r + 1);
          const sub = Math.max(0, y - r);
          acc += tmp[(add * GRID_W + x) * 3 + ch] - tmp[(sub * GRID_W + x) * 3 + ch];
        }
      }
  }
}

export type DeskControllerOptions = {
  canvas: HTMLCanvasElement;
  clock: FrameClock;
  /** The mouse moved: its bounding box in plate pixels. */
  onMouseRect?: (x: number, y: number, w: number, h: number) => void;
  /** Plate-pixel shapes of the router, IoT board and cables (for the hit overlay). */
  onNetShapes?: (shapes: NetHitShapes) => void;
  onContextLost?: () => void;
};

/**
 * The 3D desk objects of the classic studio (mechanical keyboard with per-key
 * RGB, and the mouse), rendered by one small WebGL canvas over the plate's
 * mousepad with a camera solved from the pad's corners. Runs as one stage of
 * the studio clock and draws only when something changed or animates.
 */
export class DeskController {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera: PerspectiveCamera;
  private uniforms: Record<string, { value: unknown }>;
  private keyData = new Uint8Array(KEY_COUNT * 2 * 4);
  private keyTex: DataTexture;
  private nearData = new Uint8Array(GRID_W * GRID_H * 4);
  private farData = new Uint8Array(GRID_W * GRID_H * 4);
  private nearTex: DataTexture;
  private farTex: DataTexture;
  private grid = new Float32Array(GRID_W * GRID_H * 3);
  private gridFar = new Float32Array(GRID_W * GRID_H * 3);
  private scratch = new Float32Array(GRID_W * GRID_H * 3);
  private led = new Float32Array(KEY_COUNT * 3);
  private pressAt = new Float64Array(KEY_COUNT).fill(-1e9);
  private ripples: { x: number; z: number; t: number }[] = [];
  private centers = KEYBOARD_KEYS.map((key) => keyCenter(key));
  private textures: Texture[] = [];
  private disposers: (() => void)[] = [];
  private mouse: Group;
  private net: NetDevices;
  private professor: Professor;
  private mouseState = {
    x: KB_X + CASE.width / 2 + 0.082,
    z: KB_Z + 0.012,
    yaw: 0.06,
    target: 0.06,
    vx: 0,
    lastT: 0,
  };
  private plate: DeskPlate = "day";
  private rgb = { mode: "wave" as RgbMode, color: [0.48, 0.36, 1] as Rgb, brightness: 0.8 };
  private mouseLogoOn = true;
  private lamp = { level: 1, tone: "warm" as LampTone };
  private crt = { on: true, amber: false };
  private motion = true;
  private dirty = true;
  private ledsDirty = true;
  private frameSkip = 0;
  private width = 0;
  private height = 0;
  private tier: RenderTier;
  private lost = false;
  private settleTimer = 0;
  private dragging = false;
  private grab = { dx: 0, dz: 0 };

  constructor(private opts: DeskControllerOptions) {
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
    this.renderer.autoClear = true;

    const fov = (2 * Math.atan(PLATE_H / 2 / DESK_CAMERA.focal) * 180) / Math.PI;
    this.camera = new PerspectiveCamera(fov, PLATE_W / PLATE_H, 0.05, 10);
    this.camera.position.set(0, DESK_CAMERA.height, 0);
    this.camera.rotation.x = -DESK_CAMERA.pitch;
    this.camera.setViewOffset(
      PLATE_W,
      PLATE_H,
      DESK_REGION.x - (DESK_CAMERA.cx - PLATE_W / 2),
      DESK_REGION.y - (DESK_CAMERA.cy - PLATE_H / 2),
      DESK_REGION.width,
      DESK_REGION.height,
    );
    this.camera.updateMatrixWorld();

    const data = (
      array: Uint8Array,
      w: number,
      h: number,
      filter: typeof LinearFilter | typeof NearestFilter,
    ) => {
      const tex = new DataTexture(array, w, h, RGBAFormat, UnsignedByteType);
      tex.minFilter = filter;
      tex.magFilter = filter;
      tex.needsUpdate = true;
      this.textures.push(tex);
      return tex;
    };
    this.keyTex = data(this.keyData, KEY_COUNT, 2, NearestFilter);
    this.nearTex = data(this.nearData, GRID_W, GRID_H, LinearFilter);
    this.farTex = data(this.farData, GRID_W, GRID_H, LinearFilter);
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const atlas = legendAtlas(maxAniso);
    if (atlas.texture) this.textures.push(atlas.texture);
    const mouseLogo = mouseLogoTexture(maxAniso, () => this.invalidate());
    this.textures.push(mouseLogo);

    const [lx, ly, lz] = DESK_LANDMARKS.lampBulb;
    const lampTarget = new Vector3(0.3, 0, -1.62);
    this.uniforms = {
      uSky: { value: new Vector3() },
      uGround: { value: new Vector3() },
      uLampPos: { value: new Vector3(lx, ly, lz) },
      uLampDir: { value: lampTarget.sub(new Vector3(lx, ly, lz)).normalize() },
      uLampColor: { value: new Vector3() },
      uLampCone: {
        value: new Vector2(Math.cos((44 * Math.PI) / 180), Math.cos((16 * Math.PI) / 180)),
      },
      uWinDir: { value: new Vector3(0.55, 0.62, -0.56).normalize() },
      uWinColor: { value: new Vector3() },
      uCrtPos: { value: new Vector3(...DESK_LANDMARKS.crtScreen) },
      uCrtColor: { value: new Vector3() },
      uFillPos: { value: new Vector3(...DESK_LANDMARKS.shelfNeon) },
      uFillColor: { value: new Vector3() },
      uExposure: { value: 1 },
      uLightNear: { value: this.nearTex },
      uLightFar: { value: this.farTex },
      uGrid: { value: new Vector4(GRID.x, GRID.z, GRID.w, GRID.h) },
      uLedGain: { value: 1 },
      uGlow: { value: 1 },
      uKeyTex: { value: this.keyTex },
      uKeyCount: { value: KEY_COUNT },
      uTravel: { value: 0.0028 },
      uAtlas: { value: atlas.texture },
      uLegendDark: { value: new Vector3(0.035, 0.032, 0.03) },
      uLegendLight: { value: new Vector3(0.8, 0.76, 0.68) },
      uCaseColor: { value: new Vector3(0.028, 0.029, 0.032) },
      uMouseLed: { value: new Vector3() },
      uMouseLogoLedA: { value: new Vector3() },
      uMouseLogoLedB: { value: new Vector3() },
      uMouseLogo: { value: mouseLogo },
      uMouseLogoOn: { value: 1 },
      uMouseColor: { value: new Vector3(0.035, 0.035, 0.038) },
      uKb: { value: new Vector4(KB_X, KB_Z, CASE.width / 2, CASE.depth / 2) },
      uMouse: { value: new Vector4() },
      uLampShadow: { value: new Vector3() },
      uPad: { value: new Vector4(DESK_PAD.x, DESK_PAD.z, DESK_PAD.width / 2, DESK_PAD.depth / 2) },
      uSpill: { value: 0.55 },
      uNetGain: { value: 1 },
      uRouter: { value: new Vector4(ROUTER.x, ROUTER.z, ROUTER.yaw, 0) },
      uIot: { value: new Vector4(IOT.x, IOT.z, IOT.yaw, 0) },
      uPhone: { value: new Vector4(PHONE.x, PHONE.z, PHONE.yaw, 0) },
      uPhoneSize: { value: new Vector2(PHONE.w / 2, PHONE.d / 2) },
      uNetSize: {
        value: new Vector4(
          ROUTER.w / 2,
          ROUTER.d / 2,
          (IOT.w * IOT.scale) / 2,
          (IOT.d * IOT.scale) / 2,
        ),
      },
    };
    // The network corner registers its LED and pulse uniforms before any material compiles.
    this.net = new NetDevices(
      this.uniforms,
      () => this.invalidate(),
      Math.min(16, this.renderer.capabilities.getMaxAnisotropy()),
    );
    const material = (
      vertexShader: string,
      fragmentShader: string,
      defines: Record<string, string> = {},
    ) => new ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.uniforms, defines });

    // Desk layer (shadows + spill), drawn first and unblended into the clear canvas.
    const desk = new Mesh(new PlaneGeometry(1, 1), material(deskVertex, deskFragment));
    desk.material.blending = NoBlending;
    desk.material.depthWrite = false;
    desk.rotation.x = -Math.PI / 2;
    // From the router/book corner left of the CRT (x -0.82, back to the wall at z -2.41)
    // to the front right of the mousepad.
    desk.scale.set(1.36, 1.08, 1);
    desk.position.set(-0.14, 0.0002, -1.88);
    desk.renderOrder = -1;
    this.scene.add(desk);

    const keyboard = new Group();
    keyboard.position.set(KB_X, 0, KB_Z);
    this.scene.add(keyboard);
    keyboard.add(new Mesh(buildCase(), material(plainVertex, caseFragment, { EDGE: "" })));
    const deck = new Group();
    deck.position.y = (CASE.frontHeight + CASE.backHeight) / 2 - CASE.recess;
    deck.rotation.x = CASE_TILT;
    keyboard.add(deck);
    const plate = new Mesh(
      new PlaneGeometry(KEY_FIELD.width * KEY_UNIT + 0.004, KEY_FIELD.depth * KEY_UNIT + 0.004),
      material(plainVertex, plateFragment),
    );
    plate.rotation.x = -Math.PI / 2;
    deck.add(plate);

    const housing = new BoxGeometry(0.0142, 0.0052, 0.0142);
    housing.translate(0, 0.0026, 0);
    const switches = new InstancedMesh(housing, material(switchVertex, switchFragment), KEY_COUNT);
    const m = new Matrix4();
    const keyIds = new Float32Array(KEY_COUNT);
    this.centers.forEach(([x, z], i) => {
      switches.setMatrixAt(i, m.makeTranslation(x, 0, z));
      keyIds[i] = i;
    });
    housing.setAttribute("aKey", new InstancedBufferAttribute(keyIds, 1));
    deck.add(switches);
    deck.add(new Mesh(buildKeycaps(atlas.cells), material(capVertex, capFragment)));

    this.scene.add(this.net.group);
    this.opts.onNetShapes?.(this.net.hitShapes());

    // The elastic professor figure on the desk in front of the book stack.
    this.professor = new Professor(this.uniforms, () => this.invalidate());
    this.scene.add(this.professor.group, this.professor.shadow);

    this.mouse = new Group();
    this.mouse.add(new Mesh(buildMouse(), material(plainVertex, mouseFragment, { SKIRT: "" })));
    this.scene.add(this.mouse);

    this.writeKeyBase();
    this.applyLights();
    this.placeMouse();

    this.disposers.push(
      clock.add(25, this.frame),
      clock.onTier((tier) => {
        this.tier = tier;
        this.resize(true);
      }),
      onStudioEvent("typing", (detail) => {
        if (!this.motion && detail.source === "auto") return;
        const char = detail.key ?? "";
        const keys = char ? [...char].flatMap((c) => keysForChar(c)) : [];
        if (!keys.length && detail.chars > 0) keys.push(Math.floor(Math.random() * KEY_COUNT));
        this.press(keys);
      }),
      onStudioEvent("command", () => this.press([ENTER_KEY])),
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
    this.professor.setPlate(plate);
    this.applyLights();
  }

  setRgb(mode: RgbMode, color: string, brightness: number) {
    const [r, g, b] = hexToRgb(color);
    this.rgb = { mode, color: [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)], brightness };
    this.ledsDirty = true;
    this.invalidate();
  }

  /** Effective lamp level (0 = off, 1 = as photographed) and colour temperature. */
  setLamp(level: number, tone: LampTone) {
    this.lamp = { level, tone };
    this.applyLights();
  }

  setCrt(on: boolean, amber: boolean) {
    this.crt = { on, amber };
    this.applyLights();
  }

  setNetActivity(level: NetActivity) {
    this.net.setActivity(level);
  }

  setMotion(motion: boolean) {
    this.motion = motion;
    this.net.setMotion(motion);
    this.ledsDirty = true;
    this.invalidate();
  }

  /** Whether the professor figure animates (off: one held pose). */
  setProfessorMotion(motion: boolean) {
    this.professor.setMotion(motion);
  }

  /** The pointer over the studio (plate pixels), or null when it left. */
  professorLook(u: number | null, v = 0) {
    // A point on the pointer's ray well in front of the figure, toward the visitor.
    this.professor.lookAt(u === null ? null : plateToWorld(u, v, -1.25));
  }

  professorHover() {
    this.professor.hover();
  }

  professorPoke() {
    this.professor.poke();
  }

  /** Wake/pulse the desk smartphone screen when clicked. */
  pulsePhone() {
    this.net.pulsePhone();
  }

  /** Cycle the desk smartphone's OLED screen (lock screen -> live monitor -> AOD). */
  togglePhone() {
    this.net.togglePhone();
  }

  /** Toggle the glowing RGB IFA logo on the center of the desk mouse. */
  toggleMouseLogo() {
    this.mouseLogoOn = !this.mouseLogoOn;
    this.uniforms.uMouseLogoOn.value = this.mouseLogoOn ? 1 : 0;
    this.invalidate();
  }

  /** Plate-pixel box of the professor (x0, y0, x1, y1) for its click target. */
  professorRect() {
    return this.professor.hitRect();
  }

  /** Begin dragging the mouse from a plate pixel; false when the pixel misses it. */
  beginDrag(u: number, v: number) {
    const hit = plateToDesk(u, v, MOUSE.height * 0.7);
    if (!hit) return false;
    this.dragging = true;
    this.grab = { dx: this.mouseState.x - hit[0], dz: this.mouseState.z - hit[1] };
    this.mouseState.lastT = performance.now();
    return true;
  }

  drag(u: number, v: number) {
    if (!this.dragging) return;
    const hit = plateToDesk(u, v, MOUSE.height * 0.7);
    if (!hit) return;
    const now = performance.now();
    const s = this.mouseState;
    const [x, z] = this.clampMouse(hit[0] + this.grab.dx, hit[1] + this.grab.dz);
    const dt = Math.max(0.008, (now - s.lastT) / 1000);
    const vx = (x - s.x) / dt;
    s.vx += (vx - s.vx) * 0.35;
    // A hand-held mouse turns a little toward where it is pushed.
    s.target = 0.06 + Math.max(-0.16, Math.min(0.16, -s.vx * 0.5));
    s.x = x;
    s.z = z;
    s.lastT = now;
    if (!this.opts.clock.isRunning) s.yaw = s.target;
    this.placeMouse();
    this.invalidate();
  }

  endDrag() {
    this.dragging = false;
    this.mouseState.target = 0.06;
    this.mouseState.vx = 0;
    if (!this.opts.clock.isRunning) {
      this.mouseState.yaw = 0.06;
      this.placeMouse();
    }
    this.invalidate();
  }

  dispose() {
    for (const dispose of this.disposers) dispose();
    this.net.dispose();
    this.professor.dispose();
    window.clearTimeout(this.settleTimer);
    this.opts.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.scene.traverse((object) => {
      if (object instanceof Mesh) {
        object.geometry.dispose();
        (object.material as ShaderMaterial).dispose();
      }
    });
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
    // `?deskDpr=` raises the cap for close-up inspection shots.
    const forced = Number(new URLSearchParams(window.location.search).get("deskDpr"));
    const cap = forced > 0 ? Math.min(6, forced) : this.tier === "low" ? 1.25 : 2;
    this.renderer.setPixelRatio(Math.min(device, cap));
    this.renderer.setSize(w, h, false);
    this.net.setFocal((DESK_CAMERA.focal * h * this.renderer.getPixelRatio()) / DESK_REGION.height);
    this.invalidate();
  }

  private press(keys: number[]) {
    if (!keys.length) return;
    const now = performance.now();
    for (const key of keys) {
      this.pressAt[key] = now;
      const [x, z] = this.centers[key];
      if (this.rgb.mode === "reactive" && this.ripples.length < 24)
        this.ripples.push({ x, z, t: now });
    }
    this.ledsDirty = true;
    this.invalidate();
    if (!this.opts.clock.isRunning) this.scheduleSettle();
  }

  /** While the clock is stopped, keep redrawing at 20 Hz until presses and ripples have faded. */
  private scheduleSettle() {
    if (this.settleTimer) return;
    const step = () => {
      this.settleTimer = 0;
      if (this.opts.clock.isRunning) return;
      this.ledsDirty = true;
      this.invalidate();
      if (this.activeUntil() > performance.now()) this.settleTimer = window.setTimeout(step, 50);
    };
    this.settleTimer = window.setTimeout(step, 50);
  }

  private activeUntil() {
    let last = -1e9;
    for (let i = 0; i < KEY_COUNT; i++) last = Math.max(last, this.pressAt[i]);
    for (const ripple of this.ripples) last = Math.max(last, ripple.t);
    return last + (this.rgb.mode === "reactive" ? 1400 : 200);
  }

  private writeKeyBase() {
    const colors: Record<string, Rgb> = {
      alpha: [0.6, 0.53, 0.41],
      mod: [0.34, 0.3, 0.245],
      accent: [0.05, 0.08, 0.32],
    };
    KEYBOARD_KEYS.forEach((key, i) => {
      const c = colors[key.kind];
      this.keyData[i * 4] = Math.round(c[0] * 255);
      this.keyData[i * 4 + 1] = Math.round(c[1] * 255);
      this.keyData[i * 4 + 2] = Math.round(c[2] * 255);
      this.keyData[i * 4 + 3] = key.kind === "accent" ? 255 : 0;
    });
    this.keyTex.needsUpdate = true;
  }

  private applyLights() {
    const u = this.uniforms;
    const phase = PHASES[this.plate];
    (u.uSky.value as Vector3).set(...phase.sky);
    (u.uGround.value as Vector3).set(...phase.ground);
    (u.uWinColor.value as Vector3).set(...phase.win);
    (u.uFillColor.value as Vector3).set(...phase.fill);
    u.uExposure.value = phase.exposure;
    const tone = LAMP_TONES[this.lamp.tone];
    const level = this.lamp.level * 1.25;
    (u.uLampColor.value as Vector3).set(tone[0] * level, tone[1] * level, tone[2] * level);
    // The lamp stands to the right and behind: its shadow falls left and toward the typist.
    (u.uLampShadow.value as Vector3).set(-0.016, 0.007, Math.min(1, this.lamp.level) * 0.34);
    const crt = this.crt.on ? phase.crt * 0.45 : 0;
    const tint: Rgb = this.crt.amber ? [0.9, 0.5, 0.1] : [0.12, 0.85, 0.34];
    (u.uCrtColor.value as Vector3).set(tint[0] * crt, tint[1] * crt, tint[2] * crt);
    // LEDs read stronger in a dark room.
    u.uSpill.value = this.plate === "day" ? 0.55 : this.plate === "night" ? 1.1 : 0.85;
    // The router corner sits close to the shelf neon and the CRT; keep it in the room's key.
    u.uNetGain.value = { sunrise: 0.9, day: 1, dusk: 0.82, night: 0.66 }[this.plate];
    this.invalidate();
  }

  private clampMouse(x: number, z: number): [number, number] {
    const margin = 0.012;
    const hw = MOUSE.halfWidth + 0.004;
    const hd = MOUSE.halfLength + 0.004;
    const minX = DESK_PAD.x - DESK_PAD.width / 2 + hw + margin;
    const maxX = DESK_PAD.x + DESK_PAD.width / 2 - hw - margin;
    const minZ = DESK_PAD.z - DESK_PAD.depth / 2 + hd + margin;
    const maxZ = DESK_PAD.z + DESK_PAD.depth / 2 - hd - margin;
    let cx = Math.min(maxX, Math.max(minX, x));
    let cz = Math.min(maxZ, Math.max(minZ, z));
    // Keep it off the keyboard. It cannot pass through: it stays on the side
    // it came from (beside, in front of or behind the board).
    const kx = CASE.width / 2 + hw + 0.006;
    const kz = CASE.depth / 2 + hd + 0.006;
    const px = this.mouseState.x - KB_X;
    const pz = this.mouseState.z - KB_Z;
    const besideX = Math.abs(px) >= kx - 1e-4;
    if (besideX && Math.abs(cz - KB_Z) < kz) {
      // Beside the board and still level with it: it may not cross over.
      cx = px > 0 ? Math.max(cx, KB_X + kx) : Math.min(cx, KB_X - kx);
    } else if (!besideX && Math.abs(cx - KB_X) < kx) {
      // In front of (or behind) the board: it may not move into it.
      cz = pz > 0 ? Math.max(cz, KB_Z + kz) : Math.min(cz, KB_Z - kz);
    }
    cx = Math.min(maxX, Math.max(minX, cx));
    cz = Math.min(maxZ, Math.max(minZ, cz));
    return [cx, cz];
  }

  private placeMouse() {
    const s = this.mouseState;
    this.mouse.position.set(s.x, 0, s.z);
    this.mouse.rotation.y = s.yaw;
    (this.uniforms.uMouse.value as Vector4).set(s.x, s.z, s.yaw, 0);
    if (!this.opts.onMouseRect) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [px, pz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      for (const py of [0, MOUSE.height]) {
        const c = Math.cos(s.yaw);
        const sn = Math.sin(s.yaw);
        const lx = px * MOUSE.halfWidth;
        const lz = pz * MOUSE.halfLength;
        const [u, v] = projectToPlate(s.x + c * lx + sn * lz, py, s.z - sn * lx + c * lz);
        minX = Math.min(minX, u);
        maxX = Math.max(maxX, u);
        minY = Math.min(minY, v);
        maxY = Math.max(maxY, v);
      }
    this.opts.onMouseRect(minX, minY, maxX - minX, maxY - minY);
  }

  /** Per-key LED colours (linear, 0..1) for the current mode at `t` seconds. */
  private computeLeds(t: number, now: number) {
    const { mode, color, brightness } = this.rgb;
    const led = this.led;
    const motion = this.motion;
    const breath = motion
      ? 0.12 + 0.88 * (0.5 - 0.5 * Math.cos((t * Math.PI * 2) / 4.6)) ** 1.5
      : 0.7;
    for (let i = 0; i < KEY_COUNT; i++) {
      const [x, z] = this.centers[i];
      let c: Rgb;
      if (mode === "off") c = [0, 0, 0];
      else if (mode === "static") c = color;
      else if (mode === "breathing") c = [color[0] * breath, color[1] * breath, color[2] * breath];
      else if (mode === "wave") {
        const hue = ((((x / 0.34) * 0.85 + z * 1.2 - (motion ? t * 0.18 : 0)) % 1) + 1) % 1;
        c = hsv(hue, 1, 1).map(srgbToLinear) as Rgb;
      } else {
        // Reactive: a dim base, the struck key flares, and a ring spreads out from it.
        let e = 0.05 + Math.exp(-(now - this.pressAt[i]) / 380);
        for (const r of this.ripples) {
          const age = (now - r.t) / 1000;
          const dist = Math.hypot(x - r.x, z - r.z);
          e += 0.7 * Math.exp(-(((dist - age * 0.32) / 0.014) ** 2)) * Math.exp(-age / 0.45);
        }
        e = Math.min(1, e);
        c = [color[0] * e, color[1] * e, color[2] * e];
      }
      led[i * 3] = c[0] * brightness;
      led[i * 3 + 1] = c[1] * brightness;
      led[i * 3 + 2] = c[2] * brightness;
    }
    if (this.ripples.length) this.ripples = this.ripples.filter((r) => now - r.t < 1400);
  }

  private writeLeds(now: number) {
    const data = this.keyData;
    const led = this.led;
    for (let i = 0; i < KEY_COUNT; i++) {
      const o = (KEY_COUNT + i) * 4;
      data[o] = Math.min(255, Math.round(led[i * 3] * 255));
      data[o + 1] = Math.min(255, Math.round(led[i * 3 + 1] * 255));
      data[o + 2] = Math.min(255, Math.round(led[i * 3 + 2] * 255));
      const age = now - this.pressAt[i];
      const press = !this.motion
        ? age < 160
          ? 1
          : 0
        : age < 70
          ? 1
          : Math.max(0, 1 - (age - 70) / 90);
      data[o + 3] = Math.round(press * 255);
    }
    this.keyTex.needsUpdate = true;
  }

  private writeGrid() {
    const grid = this.grid;
    grid.fill(0);
    const cell = GRID.w / GRID_W;
    KEYBOARD_KEYS.forEach((key, i) => {
      const [x, z] = this.centers[i];
      const hw = (key.w * KEY_UNIT) / 2;
      const hd = KEY_UNIT / 2;
      const x0 = Math.max(0, Math.floor((KB_X + x - hw - GRID.x) / cell));
      const x1 = Math.min(GRID_W - 1, Math.ceil((KB_X + x + hw - GRID.x) / cell));
      const z0 = Math.max(0, Math.floor((KB_Z + z - hd - GRID.z) / cell));
      const z1 = Math.min(GRID_H - 1, Math.ceil((KB_Z + z + hd - GRID.z) / cell));
      const r = this.led[i * 3];
      const g = this.led[i * 3 + 1];
      const b = this.led[i * 3 + 2];
      for (let gz = z0; gz < z1; gz++)
        for (let gx = x0; gx < x1; gx++) {
          const o = (gz * GRID_W + gx) * 3;
          grid[o] = Math.max(grid[o], r);
          grid[o + 1] = Math.max(grid[o + 1], g);
          grid[o + 2] = Math.max(grid[o + 2], b);
        }
    });
    boxBlur(grid, this.scratch, 1, 2);
    this.gridFar.set(grid);
    boxBlur(this.gridFar, this.scratch, 5, 3);
    const near = this.nearData;
    const far = this.farData;
    for (let i = 0, n = GRID_W * GRID_H; i < n; i++) {
      for (let ch = 0; ch < 3; ch++) {
        near[i * 4 + ch] = Math.min(255, Math.round(grid[i * 3 + ch] * 255));
        far[i * 4 + ch] = Math.min(255, Math.round(this.gridFar[i * 3 + ch] * 255));
      }
      near[i * 4 + 3] = 255;
      far[i * 4 + 3] = 255;
    }
    this.nearTex.needsUpdate = true;
    this.farTex.needsUpdate = true;
  }

  private mouseLed(t: number, now: number) {
    const { mode, color, brightness } = this.rgb;
    let c: Rgb = [0, 0, 0];
    let logoA: Rgb = [0, 0, 0];
    let logoB: Rgb = [0, 0, 0];
    if (mode === "static") {
      c = color;
      logoA = color;
      logoB = color;
    } else if (mode === "reactive") {
      let recent = 0;
      for (let i = 0; i < KEY_COUNT; i++) recent = Math.max(recent, Math.exp(-(now - this.pressAt[i]) / 420));
      const base = 0.25 + 0.65 * recent;
      const logoBoost = Math.min(1, 0.5 + 0.5 * recent);
      c = color.map((v) => v * base) as Rgb;
      logoA = color.map((v) => v * logoBoost) as Rgb;
      logoB = logoA;
    } else if (mode === "breathing") {
      const k = this.motion
        ? 0.16 + 0.84 * (0.5 - 0.5 * Math.cos((t * Math.PI * 2) / 4.6)) ** 1.5
        : 0.72;
      c = color.map((v) => v * k) as Rgb;
      logoA = c;
      logoB = c;
    } else if (mode === "wave") {
      const x = this.mouseState.x - KB_X;
      const baseHue = ((((x / 0.34) * 0.85 - (this.motion ? t * 0.18 : 0)) % 1) + 1) % 1;
      c = hsv(baseHue, 1, 1).map(srgbToLinear) as Rgb;
      logoA = hsv((baseHue + 0.92) % 1, 1, 1).map(srgbToLinear) as Rgb;
      logoB = hsv((baseHue + 0.18) % 1, 1, 1).map(srgbToLinear) as Rgb;
    }
    const level = Math.max(brightness, mode === "off" ? 0 : 0.45);
    (this.uniforms.uMouseLed.value as Vector3).set(
      c[0] * level,
      c[1] * level,
      c[2] * level,
    );
    (this.uniforms.uMouseLogoLedA.value as Vector3).set(
      logoA[0] * level,
      logoA[1] * level,
      logoA[2] * level,
    );
    (this.uniforms.uMouseLogoLedB.value as Vector3).set(
      logoB[0] * level,
      logoB[1] * level,
      logoB[2] * level,
    );
  }

  private frame = (info: FrameInfo) => {
    if (this.lost) return;
    const now = performance.now();
    const t = info.elapsed;
    const animated =
      this.motion && info.dt > 0 && (this.rgb.mode === "wave" || this.rgb.mode === "breathing");
    const active = this.activeUntil() > now;
    const s = this.mouseState;
    const turning = Math.abs(s.yaw - s.target) > 0.0005;
    // Router LEDs and cable pulses (pulses only move while the clock runs).
    const netChanged = this.net.frame(now, info.dt);
    // The professor: 1 = ambient idle (may run at half rate on Low), 2 = a gesture.
    const figure = this.professor.frame(info.dt);
    const ambient = animated || figure === 1;
    const gesture = figure === 2;
    if (
      !this.dirty &&
      !this.ledsDirty &&
      !ambient &&
      !active &&
      !turning &&
      !netChanged &&
      !gesture
    )
      return;
    // Low tier redraws ambient LED animation at half rate; interaction stays full rate.
    if (
      ambient &&
      !active &&
      !turning &&
      !netChanged &&
      !gesture &&
      !this.dirty &&
      !this.dragging &&
      this.tier === "low" &&
      this.frameSkip++ % 2
    )
      return;
    if (turning && info.dt > 0) {
      s.yaw += (s.target - s.yaw) * Math.min(1, info.dt * 9);
      if (!this.dragging) s.target += (0.06 - s.target) * Math.min(1, info.dt * 4);
      this.placeMouse();
    }
    if (this.ledsDirty || animated || active) {
      this.computeLeds(t, now);
      this.writeLeds(now);
      this.writeGrid();
      this.mouseLed(t, now);
      this.ledsDirty = false;
    }
    this.uniforms.uGlow.value = this.rgb.mode === "off" ? 0 : 1;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
  };
}

/** For checks and the inspection tools: where the keyboard sits on the plate. */
export function deskKeyboardPlateRect() {
  const pts = [
    [-CASE.width / 2, 0, -CASE.depth / 2],
    [CASE.width / 2, 0, -CASE.depth / 2],
    [CASE.width / 2, 0, CASE.depth / 2],
    [-CASE.width / 2, 0, CASE.depth / 2],
    [-CASE.width / 2, caseRim(-CASE.depth / 2) + CAP_LIFT + 0.012, -CASE.depth / 2],
  ].map(([x, y, z]) => projectToPlate(KB_X + x, y, KB_Z + z));
  return pts;
}
