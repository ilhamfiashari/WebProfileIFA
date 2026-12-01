/**
 * One requestAnimationFrame loop per scene. Stages run in a fixed order with a
 * single real, clamped dt, so every layer of a scene presents the same instant.
 * Cadence is counted in vsyncs and quality tiers adapt to measured frame pacing.
 * An inexpensive stage can opt into the intervening animation frames.
 */
export type RenderTier = "low" | "medium" | "high";
/**
 * The visitor's quality choice ("Atur studio"): High and Low pin a tier,
 * Balanced adapts between Low and Medium. Off is handled by the scene (the
 * clock simply stops).
 */
export type RenderQuality = "high" | "balanced" | "low";
export type FrameInfo = {
  /** Seconds since the previous rendered frame, clamped; 0 for a static redraw. */
  dt: number;
  /** Accumulated running time of this clock in seconds. */
  elapsed: number;
  tier: RenderTier;
  /** True at most four times per second, and on every static redraw. */
  report: boolean;
};
type Stage = { order: number; run: (frame: FrameInfo) => void; everyVsync: boolean };
type ClockOptions = {
  /** Vsyncs per rendered frame for each tier, e.g. { low: 2 } = exact 30 fps at 60 Hz. */
  cadence?: Partial<Record<RenderTier, number>>;
  adaptive?: boolean;
};

const TIERS: RenderTier[] = ["low", "medium", "high"];
const WINDOW = 128;
const REPORT_MS = 250;

/** Coarse pointers, few cores or little memory start at Low; everyone else at Medium. */
export function initialRenderTier(): RenderTier {
  if (typeof window === "undefined") return "medium";
  const forced = pinnedRenderTier();
  if (forced) return forced;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const weak =
    matchMedia("(pointer: coarse)").matches ||
    (navigator.hardwareConcurrency || 8) <= 4 ||
    (memory !== undefined && memory <= 4);
  return weak ? "low" : "medium";
}

/** `?renderTier=low|medium|high` pins a tier for visual checks and disables adaptation. */
function pinnedRenderTier(): RenderTier | null {
  if (typeof window === "undefined") return null;
  const value = new URLSearchParams(window.location.search).get("renderTier");
  return TIERS.includes(value as RenderTier) ? (value as RenderTier) : null;
}

/** Device-pixel-ratio cap per tier (High 1.5 / Medium 1.25 / Low 0.75-1.0). */
export function tierPixelRatio(tier: RenderTier) {
  const device = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const coarse = typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const cap = tier === "high" ? 1.5 : tier === "medium" ? 1.25 : coarse ? 0.75 : 1;
  return Math.min(device, cap);
}

export class FrameClock {
  tier: RenderTier;
  elapsed = 0;
  private stages: Stage[] = [];
  private tierListeners = new Set<(tier: RenderTier) => void>();
  private cadence: Record<RenderTier, number>;
  private adaptive: boolean;
  private canAdapt: boolean;
  private ceiling: RenderTier = "high";
  private handle = 0;
  private staticHandle = 0;
  private running = false;
  private previous = 0;
  private vsync = 0;
  private pending = 0;
  private lastReport = 0;
  private info: FrameInfo;
  // Ring buffer of recent rAF intervals (about 2 s at 60 Hz) and an EMA of the
  // main-thread cost of one rendered frame.
  private deltas = new Float32Array(WINDOW);
  private sorted = new Float32Array(WINDOW);
  private count = 0;
  private cursor = 0;
  private work = 0;
  private goodSince = 0;
  private blockedUntil: Record<RenderTier, number> = { low: 0, medium: 0, high: 0 };
  private backoff = 20000;

  constructor(options: ClockOptions = {}) {
    this.tier = initialRenderTier();
    this.cadence = { low: 2, medium: 1, high: 1, ...options.cadence };
    this.canAdapt = (options.adaptive ?? true) && !pinnedRenderTier();
    this.adaptive = this.canAdapt;
    this.info = { dt: 0, elapsed: 0, tier: this.tier, report: true };
  }

  /** Register a stage; lower `order` runs first. Returns the unsubscribe function. */
  add(order: number, run: (frame: FrameInfo) => void, { everyVsync = false } = {}) {
    const stage = { order, run, everyVsync };
    this.stages.push(stage);
    this.stages.sort((a, b) => a.order - b.order);
    return () => {
      this.stages = this.stages.filter((item) => item !== stage);
    };
  }

  onTier(listener: (tier: RenderTier) => void) {
    this.tierListeners.add(listener);
    return () => {
      this.tierListeners.delete(listener);
    };
  }

  /** Apply the visitor's quality choice; `?renderTier=` still wins. */
  setQuality(quality: RenderQuality) {
    if (pinnedRenderTier()) return;
    if (quality === "balanced") {
      this.adaptive = this.canAdapt;
      this.ceiling = "medium";
      this.setTier(initialRenderTier());
    } else {
      this.adaptive = false;
      this.ceiling = quality === "high" ? "high" : "low";
      this.setTier(quality === "high" ? "high" : "low");
    }
  }

  get isRunning() {
    return this.running;
  }

  setRunning(running: boolean) {
    if (running === this.running) return;
    this.running = running;
    cancelAnimationFrame(this.handle);
    this.handle = 0;
    this.previous = 0;
    this.pending = 0;
    this.count = 0;
    this.cursor = 0;
    this.goodSince = 0;
    if (running) {
      cancelAnimationFrame(this.staticHandle);
      this.staticHandle = 0;
      this.handle = requestAnimationFrame(this.tick);
    } else this.invalidate();
  }

  /** While paused, draw one coalesced static frame (dt = 0) on the next vsync. */
  invalidate() {
    if (this.running || this.staticHandle || typeof window === "undefined") return;
    this.staticHandle = requestAnimationFrame(() => {
      this.staticHandle = 0;
      if (!this.running) this.runStages(0, true);
    });
  }

  /** Discard startup/transition frame timings so adaptive quality only judges live frames. */
  resetPacing() {
    this.count = 0;
    this.cursor = 0;
    this.work = 0;
    this.goodSince = 0;
    this.previous = 0;
  }

  dispose() {
    this.running = false;
    cancelAnimationFrame(this.handle);
    cancelAnimationFrame(this.staticHandle);
    this.handle = this.staticHandle = 0;
  }

  private runStages(dt: number, report: boolean, regularFrame = true, vsyncDt = dt) {
    const info = this.info;
    info.elapsed = this.elapsed;
    info.tier = this.tier;
    info.report = report;
    for (const stage of this.stages) {
      if (!regularFrame && !stage.everyVsync) continue;
      info.dt = stage.everyVsync ? vsyncDt : dt;
      stage.run(info);
    }
  }

  private tick = (now: number) => {
    if (!this.running) return;
    this.handle = requestAnimationFrame(this.tick);
    const delta = this.previous ? now - this.previous : 0;
    this.previous = now;
    if (delta > 0) this.sample(delta);
    const vsyncDt = Math.min(delta / 1000, Math.max(0, .1 - this.pending));
    this.pending += vsyncDt;
    this.elapsed += vsyncDt;
    this.vsync++;
    if (this.vsync % this.cadence[this.tier]) {
      this.runStages(0, false, false, vsyncDt);
      return;
    }
    const dt = this.pending;
    this.pending = 0;
    const report = now - this.lastReport >= REPORT_MS;
    if (report) this.lastReport = now;
    const start = performance.now();
    this.runStages(dt, report, true, vsyncDt);
    const cost = performance.now() - start;
    this.work = this.work ? this.work + (cost - this.work) * 0.05 : cost;
    if (this.adaptive && this.vsync % 30 === 0) this.adapt(now);
  };

  private sample(delta: number) {
    this.deltas[this.cursor] = delta;
    this.cursor = (this.cursor + 1) % WINDOW;
    this.count = Math.min(WINDOW, this.count + 1);
  }

  private adapt(now: number) {
    if (this.count < 60) return;
    this.sorted.set(this.deltas);
    const recent = this.sorted.subarray(0, this.count).sort();
    const p90 = recent[Math.floor(this.count * 0.9)];
    const index = TIERS.indexOf(this.tier);
    if (p90 > 18 && index > 0) {
      // Missed vsyncs: step down and keep the failed tier out for a while,
      // doubling the wait each time so the tier cannot oscillate.
      this.blockedUntil[this.tier] = now + this.backoff;
      this.backoff = Math.min(160000, this.backoff * 2);
      this.setTier(TIERS[index - 1]);
      return;
    }
    if (p90 <= 18 && this.work < 11) {
      if (!this.goodSince) this.goodSince = now;
      const next = TIERS[index + 1];
      if (
        next &&
        TIERS.indexOf(next) <= TIERS.indexOf(this.ceiling) &&
        now - this.goodSince >= 5000 &&
        now >= this.blockedUntil[next]
      )
        this.setTier(next);
    } else this.goodSince = 0;
  }

  private setTier(tier: RenderTier) {
    if (tier === this.tier) return;
    this.tier = tier;
    this.count = 0;
    this.cursor = 0;
    this.goodSince = 0;
    for (const listener of this.tierListeners) listener(tier);
  }
}

/**
 * Runs a scene build written as a generator in short frame-paced slices of at
 * most ~`budget` ms (default 6 ms, leaving ample headroom in a 16.6 ms vsync
 * for smooth 60 fps loading animations and input), so building a scene never
 * freezes the main thread yet finishes promptly without waiting on idle
 * callback timeouts. A yielded promise (e.g. `renderer.compileAsync`) is
 * awaited before the next slice. Returns a cancel function.
 */
export function runIdleSteps(steps: Generator<unknown, void, unknown>, budget = 6) {
  let cancelled = false;
  let rafHandle = 0;
  let timerHandle = 0;
  const schedule = () => {
    if (cancelled) return;
    if (typeof window !== "undefined" && typeof requestAnimationFrame === "function" && !document.hidden) {
      rafHandle = window.requestAnimationFrame(slice);
    } else {
      timerHandle = window.setTimeout(slice, 16);
    }
  };
  const slice = () => {
    rafHandle = 0;
    timerHandle = 0;
    if (cancelled) return;
    const start = performance.now();
    for (;;) {
      const step = steps.next();
      if (step.done || cancelled) return;
      if (step.value instanceof Promise) {
        step.value.then(schedule, schedule);
        return;
      }
      if (performance.now() - start >= budget) break;
    }
    schedule();
  };
  schedule();
  return () => {
    cancelled = true;
    if (rafHandle) window.cancelAnimationFrame(rafHandle);
    if (timerHandle) window.clearTimeout(timerHandle);
  };
}
