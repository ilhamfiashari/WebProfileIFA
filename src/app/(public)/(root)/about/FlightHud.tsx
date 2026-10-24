import type { RefObject } from "react";
import { createPilotState } from "./cockpit-flight";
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
export function FlightValue({ name }: { name: string }) {
  return <output data-flight-value={name}>{initial[name] ?? "—"}</output>;
}
function HudValue({ name }: { name: string }) {
  return <tspan data-flight-value={name}>{initial[name] ?? "—"}</tspan>;
}

/** All scales and labels share ONE coordinate system. Side-tape paths explicitly
 * stop around the selected values; the moving ladder is clipped to the center. */
export function FlightHud({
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
        </defs>
        <text className={styles.hudText} x="180" y="12" textAnchor="middle">
          HDG <HudValue name="heading" />°
        </text>
        <path data-hud-scale d="M108 24h144M180 20v9" />
        {Array.from({ length: 9 }, (_, i) => (
          <path data-hud-scale key={i} d={`M${108 + i * 18} 24v${i % 2 === 0 ? 6 : 3}`} />
        ))}
        <path data-hud-scale d="M70 42v34m0 26v43M290 42v34m0 26v43" />
        {[44, 58, 72, 108, 122, 136].map((y) => (
          <g key={y}>
            <path data-hud-scale d={`M62 ${y}h8M290 ${y}h8`} />
          </g>
        ))}
        <rect data-hud-scale x="6" y="77" width="57" height="24" rx="1" />
        <rect data-hud-scale x="297" y="77" width="61" height="24" rx="1" />
        <text
          className={styles.hudSelected}
          x="34"
          y="93"
          textAnchor="middle"
          data-hud-value="speed"
        >
          <HudValue name="speed" />
        </text>
        <text
          className={styles.hudSelected}
          x="327"
          y="93"
          textAnchor="middle"
          data-hud-value="altitude"
        >
          <HudValue name="altitude" />
        </text>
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
}
