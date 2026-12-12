/**
 * Rolling HUD instruments: odometer readouts and moving scale tapes.
 *
 * The SVG for both is static markup (FlightHud.tsx); this module only moves
 * it. Every frame it sets one transform per drum column and per tape, and it
 * touches text only when a digit or a tape label actually changes, so a
 * steady flight costs a handful of attribute writes and no allocations.
 *
 * Odometer: each column shows the current digit and, above it, the next one.
 * A column whose digit changes on the next step rolls during the last 30% of
 * the step (eased), the way a mechanical drum does, so digits never jump and
 * a held value rests on a whole number.
 */

const SPACE = 32,
  COMMA = 44,
  ZERO = 48;
/** One-character strings by char code, so text updates never allocate. */
const CHARS = Array.from({ length: 64 }, (_, i) => String.fromCharCode(i));

/** Right-aligned digits of a non-negative integer, with optional thousands commas. */
function fill(out: Uint8Array, value: number, zeroPad: boolean, comma: boolean) {
  out.fill(zeroPad ? ZERO : SPACE);
  let v = Math.max(0, Math.floor(value)),
    i = out.length - 1,
    digits = 0;
  do {
    if (comma && digits > 0 && digits % 3 === 0) {
      if (i < 0) return;
      out[i--] = COMMA;
    }
    if (i < 0) return;
    out[i--] = ZERO + (v % 10);
    v = Math.floor(v / 10);
    digits++;
  } while (v > 0);
}

const smooth = (t: number) => t * t * (3 - 2 * t);

export type OdometerSpec = {
  /** Value per drum step (1 kt, 20 ft, 1°). */
  step: number;
  /** Wrap-around (360 for heading). */
  wrap?: number;
  zeroPad?: boolean;
  comma?: boolean;
  /** Distance between the current and the next digit (SVG units). */
  line: number;
};

/** Drives `[data-hud-roller]` columns: each a <g> holding [current, next] <text>. */
export class Odometer {
  private current: Uint8Array;
  private next: Uint8Array;
  private shownCurrent: Uint8Array;
  private shownNext: Uint8Array;
  private roll: Float32Array;
  constructor(
    private columns: SVGGElement[],
    private spec: OdometerSpec,
  ) {
    const n = columns.length;
    this.current = new Uint8Array(n);
    this.next = new Uint8Array(n);
    this.shownCurrent = new Uint8Array(n);
    this.shownNext = new Uint8Array(n);
    this.roll = new Float32Array(n).fill(-1);
  }
  update(value: number) {
    const { step, wrap, zeroPad = false, comma = false, line } = this.spec;
    const scaled = Math.max(0, value) / step;
    const c = Math.floor(scaled);
    const f = scaled - c;
    let a = c * step,
      b = (c + 1) * step;
    if (wrap) {
      a %= wrap;
      b %= wrap;
    }
    fill(this.current, a, zeroPad, comma);
    fill(this.next, b, zeroPad, comma);
    const r = smooth(Math.min(1, Math.max(0, (f - 0.7) / 0.3)));
    for (let i = 0; i < this.columns.length; i++) {
      const column = this.columns[i];
      const texts = column.children;
      if (this.current[i] !== this.shownCurrent[i]) {
        this.shownCurrent[i] = this.current[i];
        texts[0].textContent = CHARS[this.current[i]];
      }
      if (this.next[i] !== this.shownNext[i]) {
        this.shownNext[i] = this.next[i];
        texts[1].textContent = CHARS[this.next[i]];
      }
      const roll = this.current[i] === this.next[i] ? 0 : Math.round(r * 100) / 100;
      if (roll !== this.roll[i]) {
        this.roll[i] = roll;
        column.setAttribute("transform", `translate(0 ${(roll * line).toFixed(2)})`);
      }
    }
  }
}

export type TapeSpec = {
  /** Value per tick (10 kt, 100 ft, 5°). */
  minor: number;
  /** Ticks per labelled major tick. */
  major: number;
  /** SVG units per value unit. */
  scale: number;
  /** Ticks drawn each side of the reference mark (static markup). */
  reach: number;
  axis: "x" | "y";
  /** Heading tapes wrap at 360 and label in tens of degrees. */
  wrap?: number;
  divide?: number;
};

/** Static layout of a tape: tick offsets, majors and label slots (for the JSX). */
export function tapeLayout(spec: TapeSpec) {
  const ticks: { k: number; offset: number; major: boolean }[] = [];
  for (let k = -spec.reach; k <= spec.reach; k++)
    ticks.push({ k, offset: k * spec.minor * spec.scale, major: k % spec.major === 0 });
  return ticks;
}

/**
 * Drives one `[data-hud-tape]` group. Its ticks are laid out around the value
 * `base` (a multiple of minor x major); the group slides by (value - base) and
 * relabels only when `base` changes. Higher values lie up (y) or right (x).
 */
export class Tape {
  private base = Number.NaN;
  private shift = Number.NaN;
  constructor(
    private group: SVGGElement,
    private labels: SVGTextElement[],
    private spec: TapeSpec,
  ) {}
  update(value: number) {
    const { minor, major, scale, reach, axis, wrap, divide = 1 } = this.spec;
    const period = minor * major;
    const base = Math.floor(value / period) * period;
    if (base !== this.base) {
      this.base = base;
      // Labels sit on the major ticks from -reach to +reach.
      for (let i = 0; i < this.labels.length; i++) {
        const k = -Math.floor(reach / major) * major + i * major;
        let v = base + k * minor;
        if (wrap) v = ((v % wrap) + wrap) % wrap;
        const text = v < 0 ? "" : String(Math.round(v / divide)).padStart(wrap ? 2 : 1, "0");
        if (this.labels[i].textContent !== text) this.labels[i].textContent = text;
      }
    }
    const shift = Math.round((value - base) * scale * 100) / 100;
    if (shift !== this.shift) {
      this.shift = shift;
      this.group.setAttribute(
        "transform",
        axis === "y" ? `translate(0 ${shift})` : `translate(${-shift} 0)`,
      );
    }
  }
}

export const SPEED_TAPE: TapeSpec = { minor: 10, major: 5, scale: 0.7, reach: 15, axis: "y" };
export const ALTITUDE_TAPE: TapeSpec = { minor: 100, major: 5, scale: 0.07, reach: 15, axis: "y" };
export const HEADING_TAPE: TapeSpec = {
  minor: 5,
  major: 2,
  scale: 3.6,
  reach: 12,
  axis: "x",
  wrap: 360,
  divide: 10,
};
export const SPEED_ROLLER: OdometerSpec = { step: 1, line: 18 };
export const ALTITUDE_ROLLER: OdometerSpec = { step: 20, comma: true, line: 18 };
export const HEADING_ROLLER: OdometerSpec = { step: 1, wrap: 360, zeroPad: true, line: 11 };

/** Finds the instruments under a HUD root and returns one per-frame updater. */
export function bindHudInstruments(root: ParentNode) {
  const tape = (name: string, spec: TapeSpec) => {
    const group = root.querySelector<SVGGElement>(`[data-hud-tape="${name}"]`);
    if (!group) return null;
    return new Tape(group, [...group.querySelectorAll<SVGTextElement>("text")], spec);
  };
  const roller = (name: string, spec: OdometerSpec) => {
    const columns = [...root.querySelectorAll<SVGGElement>(`[data-hud-roller="${name}"] > g`)];
    return columns.length ? new Odometer(columns, spec) : null;
  };
  const speedTape = tape("speed", SPEED_TAPE),
    altitudeTape = tape("altitude", ALTITUDE_TAPE),
    headingTape = tape("heading", HEADING_TAPE),
    speed = roller("speed", SPEED_ROLLER),
    altitude = roller("altitude", ALTITUDE_ROLLER),
    heading = roller("heading", HEADING_ROLLER);
  return (knots: number, feet: number, degrees: number) => {
    speedTape?.update(knots);
    altitudeTape?.update(feet);
    headingTape?.update(degrees);
    speed?.update(knots);
    altitude?.update(feet);
    heading?.update(degrees);
  };
}
