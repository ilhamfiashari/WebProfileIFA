import type { LampTone } from "./desk-settings";
import type { FrameClock, FrameInfo } from "./render-clock";
import { WINDOW_LAMP, WINDOW_PANES } from "./window-geometry";

function inside(poly: readonly number[], x: number, y: number) {
  let hit = false;
  for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const xi = poly[i];
    const yi = poly[i + 1];
    const xj = poly[j];
    const yj = poly[j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
/** Glass (the view outside) is never lit by the lamp; the lamp itself, in front of it, is. */
const onGlass = (x: number, y: number) =>
  WINDOW_PANES.some((pane) => inside(pane, x, y)) && !inside(WINDOW_LAMP, x, y);

/**
 * The brass desk lamp's light on the photographed room. Every plate was shot
 * with the lamp on, so its light is estimated per pixel from the plate itself
 * (warm, bright pixels inside the lamp's cone and its pool on the desk, plus
 * the glowing opening of the shade) and then scaled:
 *  - a multiply layer removes or tints that light (lamp off, dimmer, cooler);
 *  - a screen layer adds more of it (above 100 %).
 * Both layers are small canvases (one third of plate resolution) stretched
 * over x 940–1774, y 230–887 (above the window canvas, which repaints the
 * lamp) and redrawn only while the lamp changes.
 */
const REGION = { x: 940, y: 230, w: 834, h: 657 };
const SCALE = 1 / 3;
const W = Math.round(REGION.w * SCALE);
const H = Math.round(REGION.h * SCALE);
const PLATE_W = 1774;
const BULB = { x: 1492, y: 404, rx: 70, ry: 20, angle: (14 * Math.PI) / 180 };

/** Per-channel factor applied to the lamp's light for each colour temperature. */
const TONE: Record<LampTone, { keep: [number, number, number]; add: [number, number, number] }> = {
  warm: { keep: [1, 1, 1], add: [0, 0, 0] },
  neutral: { keep: [0.93, 0.97, 1], add: [0, 0.012, 0.05] },
  cool: { keep: [0.8, 0.9, 1], add: [0, 0.03, 0.12] },
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class LampLight {
  /** Current (faded) lamp level: 0 off, 1 as photographed, up to 1.5. */
  level = 1;
  private target = 1;
  private tone: LampTone = "warm";
  private shownTone: LampTone = "warm";
  private animate = true;
  private onLevel: ((level: number) => void) | null = null;
  private frac = new Float32Array(W * H);
  private glass = new Uint8Array(W * H);
  private color = new Float32Array(W * H * 3);
  private plate = "";
  private loaded = "";
  private dimCtx: CanvasRenderingContext2D | null;
  private addCtx: CanvasRenderingContext2D | null;
  private dimImage: ImageData | null = null;
  private addImage: ImageData | null = null;
  private remove: () => void;
  private pendingImage: HTMLImageElement | null = null;
  private decoding = "";
  private disposed = false;

  constructor(
    private opts: {
      dim: HTMLCanvasElement;
      add: HTMLCanvasElement;
      plates: HTMLElement;
      clock: FrameClock;
    },
  ) {
    for (const canvas of [opts.dim, opts.add]) {
      canvas.width = W;
      canvas.height = H;
    }
    this.dimCtx = opts.dim.getContext("2d");
    this.addCtx = opts.add.getContext("2d");
    if (this.dimCtx) this.dimImage = this.dimCtx.createImageData(W, H);
    if (this.addCtx) this.addImage = this.addCtx.createImageData(W, H);
    this.remove = opts.clock.add(12, this.frame);
  }

  setPlate(plate: string) {
    this.plate = plate;
    this.capture();
  }

  /** Fade toward a level and tone; `onLevel` receives every faded level (for the 3D desk). */
  setTarget(level: number, tone: LampTone, animate: boolean, onLevel: (level: number) => void) {
    this.target = level;
    this.tone = tone;
    this.onLevel = onLevel;
    this.animate = animate && this.opts.clock.isRunning;
    if (!this.animate) {
      this.level = level;
      this.draw();
    } else this.opts.clock.invalidate();
    onLevel(this.level);
  }

  dispose() {
    this.disposed = true;
    this.remove();
    if (this.pendingImage) this.pendingImage.removeEventListener("load", this.capture);
  }

  private frame = (info: FrameInfo) => {
    const done = Math.abs(this.level - this.target) < 0.002 && this.shownTone === this.tone;
    if (done) return;
    if (info.dt === 0 || !this.animate) this.level = this.target;
    else this.level += (this.target - this.level) * Math.min(1, info.dt * 6.5);
    if (Math.abs(this.level - this.target) < 0.002) this.level = this.target;
    this.onLevel?.(this.level);
    this.draw();
  };

  private capture = () => {
    const image = this.opts.plates.querySelector<HTMLImageElement>(
      `img[data-plate-name="${this.plate}"]`,
    );
    if (!image) return;
    if (!image.complete || !image.naturalWidth) {
      if (this.pendingImage !== image) {
        this.pendingImage?.removeEventListener("load", this.capture);
        this.pendingImage = image;
        image.addEventListener("load", this.capture, { once: true });
      }
      return;
    }
    const src = image.currentSrc || image.src;
    if (this.loaded === src || this.decoding === src) return;
    // The plate <img> reports a density-corrected size (srcset), so decode the
    // same, already cached, file once more for its real pixel size.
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
        ctx.drawImage(copy, REGION.x * k, REGION.y * k, REGION.w * k, REGION.h * k, 0, 0, W, H);
        this.estimate(ctx.getImageData(0, 0, W, H).data);
        this.loaded = src;
        this.draw();
      })
      .catch(() => {
        /* Without the estimate the photographed lamp simply stays as it is. */
      })
      .finally(() => {
        if (this.decoding === src) this.decoding = "";
      });
  };

  /** How much of each pixel's light comes from the lamp (0..0.9). */
  private estimate(pixels: Uint8ClampedArray) {
    const cos = Math.cos(BULB.angle);
    const sin = Math.sin(BULB.angle);
    for (let j = 0; j < H; j++) {
      const y = REGION.y + (j + 0.5) / SCALE;
      for (let i = 0; i < W; i++) {
        const x = REGION.x + (i + 0.5) / SCALE;
        const o = j * W + i;
        const r = pixels[o * 4] / 255;
        const g = pixels[o * 4 + 1] / 255;
        const b = pixels[o * 4 + 2] / 255;
        this.color[o * 3] = r;
        this.color[o * 3 + 1] = g;
        this.color[o * 3 + 2] = b;
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const warm = Math.min(1, Math.max(0, ((r - b) / (r + g + b + 0.05) - 0.08) / 0.3));
        // The shade throws light down and to the left; the pool lies on the desk right of the pad.
        const d = Math.hypot((x - 1492) * 0.8, (y - 412) * 1.3);
        const cone = Math.exp(-d / 360) * Math.min(1, Math.max(0, (y - 385) / 40));
        const pool = Math.exp(-(((x - 1330) / 430) ** 2 + ((y - 770) / 150) ** 2));
        let spatial = Math.min(1, Math.max(cone * 1.15, pool * 0.9));
        spatial *= Math.min(1, Math.max(0, (x - 930) / 160));
        // The CRT (and its amber LED) is lit by itself, not by the lamp.
        spatial *= 1 - smooth(1245, 1205, x) * smooth(712, 690, y);
        const pix = warm * Math.min(1, lum / 0.45) ** 0.6;
        let frac = Math.min(0.85, spatial * (0.35 + 0.65 * pix));
        const ex = x - BULB.x;
        const ey = y - BULB.y;
        const u = ex * cos + ey * sin;
        const v = -ex * sin + ey * cos;
        const inside = Math.min(1, Math.max(0, 1.3 - Math.hypot(u / BULB.rx, v / BULB.ry)) * 3);
        frac = Math.max(frac, inside * smooth(0.35, 0.75, lum) * 0.8);
        const glass = y < 430 && onGlass(x, y);
        this.glass[o] = glass ? 1 : 0;
        this.frac[o] = glass ? 0 : frac;
      }
    }
    // Two 3 × 3 box passes keep the stretched low-resolution mask free of steps.
    const tmp = new Float32Array(W * H);
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
          let sum = 0;
          let n = 0;
          for (let dj = -1; dj <= 1; dj++)
            for (let di = -1; di <= 1; di++) {
              const ii = i + di;
              const jj = j + dj;
              if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue;
              sum += this.frac[jj * W + ii];
              n++;
            }
          tmp[j * W + i] = sum / n;
        }
      this.frac.set(tmp);
    }
    for (let o = 0; o < W * H; o++) if (this.glass[o]) this.frac[o] = 0;
  }

  private draw() {
    this.shownTone = this.tone;
    const idle = this.level === 1 && this.tone === "warm";
    this.opts.dim.dataset.idle = String(idle || !this.loaded);
    this.opts.add.dataset.idle = String(
      idle || !this.loaded || (this.level <= 1 && this.tone === "warm"),
    );
    if (idle || !this.loaded || !this.dimImage || !this.addImage) return;
    const keep = Math.min(1, this.level);
    const extra = Math.max(0, this.level - 1);
    const tone = TONE[this.tone];
    const dim = this.dimImage.data;
    const add = this.addImage.data;
    for (let o = 0; o < W * H; o++) {
      const f = this.frac[o];
      for (let c = 0; c < 3; c++) {
        const factor = 1 - f * (1 - keep * tone.keep[c]);
        dim[o * 4 + c] = Math.round(Math.min(1, factor) * 255);
        const boost = f * (extra * this.color[o * 3 + c] * 1.25 + keep * tone.add[c]);
        add[o * 4 + c] = Math.round(Math.min(1, boost) * 255);
      }
      dim[o * 4 + 3] = 255;
      add[o * 4 + 3] = 255;
    }
    this.dimCtx?.putImageData(this.dimImage, 0, 0);
    this.addCtx?.putImageData(this.addImage, 0, 0);
  }
}
