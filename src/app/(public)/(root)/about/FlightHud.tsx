import { memo, type RefObject } from "react";
import { createPilotState } from "./cockpit-flight";
import {
  ALTITUDE_TAPE,
  HEADING_TAPE,
  SPEED_TAPE,
  tapeLayout,
  type TapeSpec,
} from "./hud-instruments";
import styles from "./AboutCockpit.module.css";

const initialPilot = createPilotState(-5.36, 105.31);
const initial: Record<string, string> = {
  speed: initialPilot.speed.toFixed(0),
  altitude: initialPilot.altitude.toLocaleString("en-US"),
  heading: initialPilot.heading.toFixed(1),
  mach: initialPilot.mach.toFixed(2),
  g: "1.00",
  bank: "0.0",
  pitch: "0.0",
  aoa: "2.1",
  latitude: "-5.36000",
  longitude: "105.31000",
  verticalSpeed: "+0",
  fuel: "62.0",
  targetSpeed: initialPilot.speed.toFixed(0),
  targetAltitude: initialPilot.altitude.toLocaleString("en-US"),
};
const initialSpeed = initial.speed.padStart(4, " ");
const initialAltitude = initial.altitude.padStart(6, " ");
const initialHeading = Math.floor(initialPilot.heading).toString().padStart(3, "0");
export function FlightValue({ name }: { name: string }) {
  return <output data-flight-value={name}>{initial[name] ?? "—"}</output>;
}
function HudValue({ name }: { name: string }) {
  return <tspan data-flight-value={name}>{initial[name] ?? "—"}</tspan>;
}

/** Odometer readout: one clipped drum column per character (hud-instruments.ts). */
function Roller({
  name,
  text,
  x,
  y,
  pitch,
  line,
  clip,
  className,
}: {
  name: string;
  text: string;
  x: number;
  y: number;
  pitch: number;
  line: number;
  clip: string;
  className?: string;
}) {
  const start = x - ((text.length - 1) * pitch) / 2;
  return (
    <g clipPath={`url(#${clip})`} data-hud-roller={name} className={className}>
      {[...text].map((char, i) => (
        <g key={i}>
          <text x={start + i * pitch} y={y} textAnchor="middle">
            {char}
          </text>
          <text x={start + i * pitch} y={y - line} textAnchor="middle">
            {char}
          </text>
        </g>
      ))}
    </g>
  );
}

/** Moving scale: ticks and labels around a reference mark (hud-instruments.ts). */
function TapeTicks({
  name,
  spec,
  at,
  tick,
  label,
}: {
  name: string;
  spec: TapeSpec;
  /** Reference mark position along the tape axis. */
  at: number;
  /** Tick path at a position along the axis, minor or major. */
  tick: (p: number, major: boolean) => string;
  /** Label anchor at a position along the axis. */
  label: (p: number) => { x: number; y: number; anchor: "start" | "middle" | "end" };
}) {
  const ticks = tapeLayout(spec);
  const along = (offset: number) => (spec.axis === "y" ? at - offset : at + offset);
  return (
    <g data-hud-tape={name}>
      <path data-hud-scale d={ticks.map((t) => tick(along(t.offset), t.major)).join("")} />
      {ticks
        .filter((t) => t.major)
        .map((t) => {
          const l = label(along(t.offset));
          return (
            <text key={t.k} className={styles.hudTick} x={l.x} y={l.y} textAnchor={l.anchor} />
          );
        })}
    </g>
  );
}

/** All scales and labels share ONE coordinate system. Side-tape paths explicitly
 * stop around the selected values; the moving ladder is clipped to the center. */
/** Static markup; the frame loop (use-pilot-flight) moves it, so it never re-renders. */
export const FlightHud = memo(function FlightHud({
  ladderRef,
  bankRef,
  visible,
}: { ladderRef: RefObject<SVGGElement | null>; bankRef: RefObject<SVGGElement | null>; visible: boolean }) {
  return (
    <div id="about-flight-hud" className={styles.hud} data-ui aria-hidden="true" hidden={!visible}>
      <svg viewBox="0 0 360 230" className={styles.flightLadder} fill="none" data-flight-hud>
        <defs>
          <clipPath id="ifa-pitch-clip">
            <rect x="96" y="55" width="168" height="95" />
          </clipPath>
          {/* Tapes are hidden behind their readout boxes and end at the scale. */}
          <clipPath id="ifa-speed-tape">
            <rect x="38" y="40" width="34" height="36" />
            <rect x="38" y="102" width="34" height="45" />
          </clipPath>
          <clipPath id="ifa-altitude-tape">
            <rect x="288" y="40" width="34" height="36" />
            <rect x="288" y="102" width="34" height="45" />
          </clipPath>
          <clipPath id="ifa-heading-tape">
            <rect x="108" y="14.5" width="144" height="16" />
          </clipPath>
          <clipPath id="ifa-speed-box">
            <rect x="7" y="80" width="55" height="19" />
          </clipPath>
          <clipPath id="ifa-altitude-box">
            <rect x="298" y="80" width="59" height="19" />
          </clipPath>
          <clipPath id="ifa-heading-box">
            <rect x="167.5" y="3.5" width="25" height="10.5" />
          </clipPath>
        </defs>
        <rect data-hud-scale x="167" y="3" width="26" height="11.5" rx="1" />
        <Roller name="heading" text={initialHeading} x={180} y={12} pitch={5.6} line={11}
          clip="ifa-heading-box" className={styles.hudText} />
        <text className={styles.hudUnit} x="164" y="11.5" textAnchor="end">HDG</text>
        <path data-hud-scale d="M108 24h144M177.6 33l2.4-3.5 2.4 3.5" />
        <g clipPath="url(#ifa-heading-tape)">
          <TapeTicks name="heading" spec={HEADING_TAPE} at={180}
            tick={(p, major) => `M${p.toFixed(1)} 24v${major ? 5 : 3}`}
            label={(p) => ({ x: p, y: 21, anchor: "middle" })} />
        </g>
        <path data-hud-scale d="M70 42v34m0 26v43M290 42v34m0 26v43" />
        <g clipPath="url(#ifa-speed-tape)">
          <TapeTicks name="speed" spec={SPEED_TAPE} at={89}
            tick={(p, major) => `M${major ? 63 : 66} ${p.toFixed(1)}H70`}
            label={(p) => ({ x: 61, y: p + 2, anchor: "end" })} />
        </g>
        <g clipPath="url(#ifa-altitude-tape)">
          <TapeTicks name="altitude" spec={ALTITUDE_TAPE} at={89}
            tick={(p, major) => `M290 ${p.toFixed(1)}H${major ? 297 : 294}`}
            label={(p) => ({ x: 299, y: p + 2, anchor: "start" })} />
        </g>
        <rect data-hud-scale x="6" y="77" width="57" height="24" rx="1" />
        <rect data-hud-scale x="297" y="77" width="61" height="24" rx="1" />
        <Roller name="speed" text={initialSpeed} x={34.5} y={94} pitch={7.8} line={18}
          clip="ifa-speed-box" className={styles.hudSelected} />
        <Roller name="altitude" text={initialAltitude} x={327.5} y={94} pitch={7.8} line={18}
          clip="ifa-altitude-box" className={styles.hudSelected} />
        <text className={styles.hudUnit} x="34" y="115" textAnchor="middle">
          KTS
        </text>
        <text className={styles.hudUnit} x="327" y="115" textAnchor="middle">
          FT
        </text>
        <path
          data-hud-scale
          d="M145 47q35-20 70 0M146 47l-3-4m19-2-1-4m19 2v-5m19 7 1-4m16 10 3-4"
        />
        <g ref={bankRef}>
          <path d="m180 44-3 6h6z" />
        </g>
        <g clipPath="url(#ifa-pitch-clip)">
          <g ref={ladderRef}>
            {[-20, -10, -5, 0, 5, 10, 20].map((angle) => (
              <g key={angle} opacity={angle === 0 ? 1 : 0.8}>
                <path
                  data-hud-scale
                  d={`M${angle === 0 ? 113 : 128} ${102 - angle * 2}h${angle === 0 ? 49 : 34}m36 0h${angle === 0 ? 49 : 34}`}
                  strokeDasharray={angle < 0 ? "4 3" : undefined}
                />
                {angle !== 0 && (
                  <>
                    <text className={styles.hudTick} x="100" y={105 - angle * 2}>
                      {angle}
                    </text>
                    <text className={styles.hudTick} x="249" y={105 - angle * 2}>
                      {angle}
                    </text>
                  </>
                )}
              </g>
            ))}
          </g>
        </g>
        <path data-hud-scale d="M165 102h9m12 0h9M180 95v-6" />
        <circle cx="180" cy="102" r="6" />
        <g className={styles.hudText}>
          <text x="27" y="164">
            M <HudValue name="mach" />
          </text>
          <text x="27" y="181">
            G <HudValue name="g" />
          </text>
          <text x="27" y="198">
            α <HudValue name="aoa" />°
          </text>
          <text x="261" y="164">
            BANK <HudValue name="bank" />°
          </text>
          <text x="261" y="181">
            PITCH <HudValue name="pitch" />°
          </text>
          <text x="261" y="198">
            V/S <HudValue name="verticalSpeed" />
          </text>
        </g>
        <g className={styles.hudCoordinates}>
          <text x="180" y="216" textAnchor="middle">
            SIM LAT <HudValue name="latitude" />
          </text>
          <text x="180" y="228" textAnchor="middle">
            SIM LON <HudValue name="longitude" />
          </text>
        </g>
      </svg>
    </div>
  );
});
