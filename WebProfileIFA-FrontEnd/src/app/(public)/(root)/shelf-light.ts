import type { ShelfMode } from "./desk-settings";
import type { FrameClock, FrameInfo } from "./render-clock";
import { onStudioEvent } from "./studio-events";

/**
 * The two lights on the left shelf of the classic plates: the amber wire
 * globe and the blue neon cloud sign. Both were photographed lit, so their
 * light is estimated per pixel from the plate itself (warm or blue, bright
 * pixels, weighted by distance from each light) and then scaled:
 *  - a multiply layer removes that light (off, or below 100 %),
 *  - a screen layer adds more of it (above 100 %),
 *  - two static screen layers whose opacity alone animates: the cloud's slow
 *    breathing and the network symbol under it, which blinks with traffic,
 *  - one static multiply layer per light that removes all of its light;
 *    its opacity alone animates the Blink / Pulse / Flicker modes, so the
 *    glow and its spill on the shelf and the pegboard follow the light.
 * All are small canvases (half plate resolution) over x 0–340, y 180–520.
 */
export const SHELF_REGION = { x: 0, y: 180, w: 340, h: 340 } as const;
const SCALE = 0.5;
const W = Math.round(SHELF_REGION.w * SCALE);
const H = Math.round(SHELF_REGION.h * SCALE);
const PLATE_W = 1774;

export const AMBER = { x: 183, y: 256, r: 40 } as const;
export const CLOUD = { x0: 110, y0: 356, x1: 218, y1: 462 } as const;
/** The network symbol (hub and five nodes) under the cloud outline. */
const SYMBOL = { x0: 118, y0: 398, x1: 210, y1: 448 } as const;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (k: number) => {
  const x = Math.sin(k * 12.9898 + 4.1414) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Light level 0..1 of a mode at time `t` (s) and `speed` (0.5..1.5).
 * Photosensitivity (WCAG 2.3.1): at most 1 blink a second at full speed,
 * flicker dips at most one per 1/3 s, and every change is eased over at
 * least ~110 ms, never a hard cut; blink never drops below 28 %.
 */
export function shelfModulation(mode: ShelfMode, t: number, speed: number) {
  if (mode === "blink") {
    const period = 1.6 / speed;
    const x = (t % period) / period;
    const on = smooth(0, 0.16, x) * (1 - smooth(0.5, 0.66, x));
    return 0.28 + 0.72 * on;
  }
  if (mode === "pulse") {
    const period = 4 / speed;
    return 0.4 + 0.6 * (0.5 + 0.5 * Math.cos((t * Math.PI * 2) / period));
  }
  if (mode === "flicker") {
    // A neon tube that is mostly steady, with short soft dips at random moments.
    const slot = 0.5 / speed;
    const k = Math.floor(t / slot);
    if (hash(k) > 0.38) return 1;
    const width = 0.35 + 0.4 * hash(k + 101);
    const d = Math.abs(t / slot - k - 0.5) / (width / 2);
    if (d >= 1) return 1;
    const depth = 0.22 + 0.3 * hash(k + 57);
    return 1 - depth * (0.5 + 0.5 * Math.cos(Math.PI * d));
  }
  return 1;
}

type Canvases = {
  dim: HTMLCanvasElement;
  add: HTMLCanvasElement;
  amberMod: HTMLCanvasElement;
  cloudMod: HTMLCanvasElement;
  breath: HTMLCanvasElement;
  symbol: HTMLCanvasElement;
  hover: HTMLCanvasElement;
};

export class ShelfLight {
  private amber = { level: 1, target: 1 };
  private cloud = { level: 1, target: 1 };
  private fracA = new Float32Array(W * H);
  private fracC = new Float32Array(W * H);
  private color = new Float32Array(W * H * 3);
  private ctx: Record<keyof Canvases, CanvasRenderingContext2D | null>;
  private plate = "";
  private loaded = "";
  private decoding = "";
  private disposed = false;
  private motion = true;
  private activity = 0;
  private breathT = 0;
  private skip = 0;
  private modes = { amber: "steady" as ShelfMode, cloud: "steady" as ShelfMode, speed: 1 };
  private modT = 0;
  private mod = { amber: 1, cloud: 1 };
  private disposers: (() => void)[] = [];

  constructor(private opts: Canvases & { plates: HTMLElement; clock: FrameClock }) {
    const names: (keyof Canvases)[] = [
      "dim",
      "add",
      "amberMod",
      "cloudMod",
      "breath",
      "symbol",
      "hover",
    ];
    this.ctx = {} as Record<keyof Canvases, CanvasRenderingContext2D | null>;
    for (const name of names) {
      opts[name].width = W;
      opts[name].height = H;
      this.ctx[name] = opts[name].getContext("2d");
    }
    this.disposers.push(
      opts.clock.add(13, this.frame),
      onStudioEvent("transfer", () => this.kick(1)),
      onStudioEvent("packet", (detail) => {
        if (detail.to === "cloud" || detail.from === "cloud") this.kick(0.9);
        else if (detail.from === "internet" || detail.to === "internet") this.kick(0.35);
      }),
    );
  }

  setPlate(plate: string) {
    this.plate = plate;
    this.capture();
  }

  setMotion(motion: boolean) {
    this.motion = motion;
    this.applyOpacity();
  }

  /** Light modes from "Atur studio" (steady while reduced motion or paused). */
  setModes(amber: ShelfMode, cloud: ShelfMode, speed: number) {
    this.modes = { amber, cloud, speed };
    this.opts.clock.invalidate();
    this.modulate(0);
  }

  /** Target levels (0 = off, 1 = as photographed, up to 1.5); faded on the clock. */
  setTargets(amber: number, cloud: number) {
    this.amber.target = amber;
    this.cloud.target = cloud;
    if (!this.motion || !this.opts.clock.isRunning) {
      this.amber.level = amber;
      this.cloud.level = cloud;
      this.draw();
    } else this.opts.clock.invalidate();
  }

  dispose() {
    this.disposed = true;
    for (const dispose of this.disposers) dispose();
  }

  private kick(amount: number) {
    if (!this.motion) return;
    this.activity = Math.max(this.activity, amount);
    this.opts.clock.invalidate();
  }

  private frame = (info: FrameInfo) => {
    let changed = false;
    for (const light of [this.amber, this.cloud]) {
      if (Math.abs(light.level - light.target) < 0.002) continue;
      // A smooth, eased fade (about 0.7 s), never a flash.
      light.level =
        info.dt === 0 || !this.motion
          ? light.target
          : light.level + (light.target - light.level) * Math.min(1, info.dt * 4.5);
      if (Math.abs(light.level - light.target) < 0.002) light.level = light.target;
      changed = true;
    }
    if (changed) this.draw();
    if (info.dt > 0) {
      this.breathT += info.dt;
      this.activity *= Math.exp(-info.dt / 0.55);
    }
    this.modulate(info.dt);
    // The breathing needs no more than ~15 updates a second.
    if (changed || this.activity > 0.01 || this.skip++ % 4 === 0) this.applyOpacity();
  };

  /**
   * Advance the light modes (dt = 0: a paused clock, which holds them steady)
   * and set the per-light removal layers' opacity.
   */
  private modulate(dt: number) {
    const { amber, cloud, speed } = this.modes;
    const live = this.motion && dt > 0 && this.opts.clock.isRunning;
    if (live) this.modT += dt;
    // The cloud runs a little out of step with the globe.
    const a = live ? shelfModulation(amber, this.modT, speed) : 1;
    const c = live ? shelfModulation(cloud, this.modT + 0.37, speed) : 1;
    if (Math.abs(a - this.mod.amber) < 0.004 && Math.abs(c - this.mod.cloud) < 0.004) return;
    this.mod.amber = a;
    this.mod.cloud = c;
    const set = (el: HTMLCanvasElement, m: number, on: boolean) => {
      el.dataset.idle = String(!this.loaded || !on || m > 0.996);
      el.style.opacity = (1 - m).toFixed(3);
    };
    set(this.opts.amberMod, a, this.amber.level > 0.002);
    set(this.opts.cloudMod, c, this.cloud.level > 0.002);
    // The boost above 100 % follows the light too.
    const extraA = this.amber.level > 1;
    const extraC = this.cloud.level > 1;
    this.opts.add.style.opacity = (
      extraA && extraC ? Math.min(a, c) : extraA ? a : extraC ? c : 1
    ).toFixed(3);
    this.applyOpacity();
  }

  private applyOpacity() {
    const cloud = Math.min(1.5, this.cloud.level) * this.mod.cloud;
    // Steady keeps the neon's faint hum; the other modes carry their own rhythm.
    const hum = this.modes.cloud === "steady";
    const breath =
      this.motion && hum ? 0.5 - 0.5 * Math.cos((this.breathT * Math.PI * 2) / 5.2) : 0.5;
    this.opts.breath.style.opacity = (cloud * (0.03 + 0.07 * breath)).toFixed(3);
    const symbol = this.motion ? this.activity : 0;
    this.opts.symbol.style.opacity = (Math.min(1, cloud) * Math.min(0.9, symbol * 0.9)).toFixed(3);
  }

  private capture = () => {
    const image = this.opts.plates.querySelector<HTMLImageElement>(
      `img[data-plate-name="${this.plate}"]`,
    );
    if (!image) return;
    if (!image.complete || !image.naturalWidth) {
      image.addEventListener("load", this.capture, { once: true });
      return;
    }
    const src = image.currentSrc || image.src;
    if (this.loaded === src || this.decoding === src) return;
    this.decoding = src;
    const copy = new Image();
    copy.decoding = "async";
    copy.src = src;
    copy
      .decode()
      .then(() => {
        if (this.disposed || this.decoding !== src) return;
        const canvas = document.createElement("canvas");
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        const k = copy.naturalWidth / PLATE_W;
        const R = SHELF_REGION;
        ctx.drawImage(copy, R.x * k, R.y * k, R.w * k, R.h * k, 0, 0, W, H);
        this.estimate(ctx.getImageData(0, 0, W, H).data);
        this.loaded = src;
        this.drawStatic();
        this.draw();
      })
      .catch(() => {
        /* Without the estimate the photographed lights simply stay as they are. */
      })
      .finally(() => {
        if (this.decoding === src) this.decoding = "";
      });
  };

  private estimate(px: Uint8ClampedArray) {
    for (let j = 0; j < H; j++) {
      const y = SHELF_REGION.y + (j + 0.5) / SCALE;
      for (let i = 0; i < W; i++) {
        const x = SHELF_REGION.x + (i + 0.5) / SCALE;
        const o = j * W + i;
        const r = px[o * 4] / 255;
        const g = px[o * 4 + 1] / 255;
        const b = px[o * 4 + 2] / 255;
        this.color[o * 3] = r;
        this.color[o * 3 + 1] = g;
        this.color[o * 3 + 2] = b;
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const sum = r + g + b + 0.05;
        // Amber: warm, bright pixels on and around the globe, its brass base and the shelf below.
        const warm = smooth(0.05, 0.3, (r - b) / sum);
        const da = Math.hypot(x - AMBER.x, (y - AMBER.y) * 1.1);
        const near = Math.exp(-Math.max(0, da - AMBER.r * 0.6) / 46);
        const below = y > 300 && y < 345 && Math.abs(x - AMBER.x) < 150 ? 0.7 : 0;
        const spatialA = Math.max(near, below * Math.exp(-Math.abs(x - AMBER.x) / 90));
        let fa = spatialA * warm * smooth(0.08, 0.6, lum) ** 0.7 * 1.15;
        // On the globe itself the white-hot filament cores are light too, whatever their hue.
        if (da < AMBER.r + 4 && y < 300) fa = Math.max(fa, smooth(0.4, 0.85, lum) * 0.95);
        this.fracA[o] = Math.min(0.9, fa);
        // Cloud: blue, bright neon strokes and their spill on the shelves and the pegboard.
        const blue = smooth(0.04, 0.3, (b - r) / sum);
        const dx = Math.max(CLOUD.x0 - x, 0, x - CLOUD.x1);
        const dy = Math.max(CLOUD.y0 - y, 0, y - CLOUD.y1);
        const dc = Math.hypot(dx, dy);
        const spatialC = dc === 0 ? 1 : Math.exp(-dc / 34);
        let fc = spatialC * blue * smooth(0.06, 0.55, lum) ** 0.7 * 1.2;
        // The neon tubes' white cores inside the acrylic panel.
        if (dc === 0) fc = Math.max(fc, smooth(0.2, 0.75, lum) * 0.92);
        this.fracC[o] = Math.min(0.92, fc);
      }
    }
  }

  /** The static screen layers: cloud light (for breathing), symbol and the amber hover glow. */
  private drawStatic() {
    const make = (
      ctx: CanvasRenderingContext2D | null,
      weight: (o: number, x: number, y: number) => number,
    ) => {
      if (!ctx) return;
      const image = ctx.createImageData(W, H);
      const d = image.data;
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
          const o = j * W + i;
          const w = weight(
            o,
            SHELF_REGION.x + (i + 0.5) / SCALE,
            SHELF_REGION.y + (j + 0.5) / SCALE,
          );
          for (let c = 0; c < 3; c++)
            d[o * 4 + c] = Math.round(Math.min(1, this.color[o * 3 + c] * w) * 255);
          d[o * 4 + 3] = 255;
        }
      ctx.putImageData(image, 0, 0);
    };
    make(this.ctx.breath, (o) => this.fracC[o] * 1.4);
    make(this.ctx.symbol, (o, x, y) =>
      x > SYMBOL.x0 && x < SYMBOL.x1 && y > SYMBOL.y0 && y < SYMBOL.y1 ? this.fracC[o] * 2.2 : 0,
    );
    make(this.ctx.hover, (o) => this.fracA[o] * 1.3);
    // Removal layers for the light modes (multiply): all of each light's share.
    const removal = (ctx: CanvasRenderingContext2D | null, frac: Float32Array) => {
      if (!ctx) return;
      const image = ctx.createImageData(W, H);
      const d = image.data;
      for (let o = 0; o < W * H; o++) {
        const v = Math.round(Math.max(0, 1 - frac[o]) * 255);
        d[o * 4] = v;
        d[o * 4 + 1] = v;
        d[o * 4 + 2] = v;
        d[o * 4 + 3] = 255;
      }
      ctx.putImageData(image, 0, 0);
    };
    removal(this.ctx.amberMod, this.fracA);
    removal(this.ctx.cloudMod, this.fracC);
  }

  private draw() {
    const a = this.amber.level;
    const c = this.cloud.level;
    const idle = Math.abs(a - 1) < 0.002 && Math.abs(c - 1) < 0.002;
    this.opts.dim.dataset.idle = String(idle || !this.loaded || (a >= 1 && c >= 1));
    this.opts.add.dataset.idle = String(idle || !this.loaded || (a <= 1 && c <= 1));
    for (const name of ["breath", "symbol", "hover"] as const)
      this.opts[name].dataset.idle = String(!this.loaded);
    if (!this.loaded) return;
    const dimCtx = this.ctx.dim;
    const addCtx = this.ctx.add;
    if (!dimCtx || !addCtx) return;
    const dim = dimCtx.createImageData(W, H);
    const add = addCtx.createImageData(W, H);
    const keepA = Math.min(1, a);
    const keepC = Math.min(1, c);
    const extraA = Math.max(0, a - 1);
    const extraC = Math.max(0, c - 1);
    for (let o = 0; o < W * H; o++) {
      const fa = this.fracA[o];
      const fc = this.fracC[o];
      const factor = Math.max(0, 1 - fa * (1 - keepA) - fc * (1 - keepC));
      for (let k = 0; k < 3; k++) {
        dim.data[o * 4 + k] = Math.round(factor * 255);
        const boost = (fa * extraA + fc * extraC) * this.color[o * 3 + k] * 1.3;
        add.data[o * 4 + k] = Math.round(Math.min(1, boost) * 255);
      }
      dim.data[o * 4 + 3] = 255;
      add.data[o * 4 + 3] = 255;
    }
    dimCtx.putImageData(dim, 0, 0);
    addCtx.putImageData(add, 0, 0);
  }
}
