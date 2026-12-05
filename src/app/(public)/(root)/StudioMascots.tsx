"use client";

import { Crosshair, Flame, Rocket, Volume2, VolumeX, X, Zap } from "lucide-react";
import { type RefObject, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { StudioCopy } from "@/i18n/dictionary/studio";
import type { DeskPlate } from "./desk-renderer";
import type { DeskSettings } from "./desk-settings";
import type { EvolutionLevel, RobotController, RobotManeuverId } from "./mascot-robot";
import type { FrameClock } from "./render-clock";
import { studioAudio } from "./studio-audio";
import styles from "./StudioMascots.module.css";

const PLATE_W = 1774;
const PLATE_H = 887;
const pct = (value: number, total: number) => `${((value / total) * 100).toFixed(3)}%`;

/** Level-specific signature maneuvers (kept here as pure data so Three.js stays lazy-loaded). */
const LEVEL_MANEUVERS: Record<
  EvolutionLevel,
  readonly { id: RobotManeuverId; idName: string; enName: string }[]
> = {
  0: [
    { id: "scout-loop", idName: "Looping Vertikal", enName: "Vertical Loop" },
    { id: "barrel-roll", idName: "Barrel Roll", enName: "Barrel Roll" },
    { id: "figure-eight", idName: "Angka Delapan", enName: "Figure-8" },
    { id: "hover-salute", idName: "Putar 360° Hormat", enName: "360° Salute" },
  ],
  1: [
    { id: "wing-split-s", idName: "Split-S Plasma", enName: "Plasma Split-S" },
    { id: "phoenix-vortex", idName: "Spiral Biru", enName: "Azure Helix" },
    { id: "wing-scythe", idName: "Slalom Sayap", enName: "Wing Slalom" },
    { id: "sky-dive-flare", idName: "Tukik & Bentang", enName: "Dive & Flare" },
  ],
  2: [
    { id: "strafe-barrage", idName: "Strafe + Misil", enName: "Strafe Barrage" },
    { id: "orbital-strike", idName: "Orbit 360° Strike", enName: "Orbital Strike" },
    { id: "evasive-jink", idName: "Elak High-G", enName: "High-G Jink" },
    { id: "overdrive-nova", idName: "Nova Overdrive", enName: "Overdrive Nova" },
  ],
};

/**
 * The flying IFA robot of the classic studio: its own three.js canvas
 * over the entire studio (loaded lazily once the page is idle), and a
 * focusable click target that follows it.
 *
 * Double-clicking in the scene (mouse or pen; not touch, where a double tap
 * would also fire the tap targets twice) sends the robot there; it follows
 * the pointer for a few seconds and Esc sends it back. The second click of a
 * double-click is swallowed, so toggles (lamp, shelf lights, popovers) fire
 * once, and the double-click selects no text.
 */
export function StudioMascots({
  clock,
  plates,
  plate,
  settings,
  powerOn,
  amber,
  reducedMotion,
  copy,
  locale = "id",
}: {
  clock: FrameClock;
  plates: RefObject<HTMLElement | null>;
  plate: DeskPlate;
  settings: DeskSettings;
  powerOn: boolean;
  amber: boolean;
  reducedMotion: boolean;
  copy: StudioCopy["mascots"];
  locale?: "id" | "en";
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hit = useRef<HTMLButtonElement>(null);
  const robot = useRef<RobotController | null>(null);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState(false);
  const [evoLevel, setEvoLevel] = useState<EvolutionLevel>(0);
  const [lastManeuver, setLastManeuver] = useState<RobotManeuverId | null>(null);
  const [aimingMissile, setAimingMissile] = useState(false);
  const [lockReticle, setLockReticle] = useState<{ id: number; x: string; y: string } | null>(null);
  const reticleTimer = useRef<number>(0);
  const controlsId = useId();
  const en = locale === "en";
  const robotSound = useSyncExternalStore(
    studioAudio.subscribe,
    studioAudio.getRobotEnabled,
    () => false,
  );
  const motion = settings.robotMotion && !reducedMotion;
  const latest = useRef({ plate, settings, powerOn, amber, motion, evoLevel });
  useEffect(() => {
    latest.current = { plate, settings, powerOn, amber, motion, evoLevel };
  });

  useEffect(() => {
    let cancelled = false;
    let made: RobotController | null = null;
    const start = () => {
      import("./mascot-robot")
        .then(({ RobotController: Controller }) => {
          if (cancelled || !canvas.current) return;
          try {
            made = new Controller({
              canvas: canvas.current,
              clock,
              onRect: (x0, y0, x1, y1) => {
                const el = hit.current;
                if (!el) return;
                el.style.left = pct(x0, PLATE_W);
                el.style.top = pct(y0, PLATE_H);
                el.style.width = pct(x1 - x0, PLATE_W);
                el.style.height = pct(y1 - y0, PLATE_H);
              },
              onContextLost: () => setReady(false),
            });
          } catch {
            return;
          }
          robot.current = made;
          const {
            plate: p,
            settings: s,
            powerOn: on,
            amber: a,
            motion: m,
            evoLevel: evo,
          } = latest.current;
          made.setPlate(p);
          made.setLamp(s.lampOn ? s.lampLevel : 0, s.lampTone);
          made.setCrt(on, a);
          made.setPatrol(s.robotPatrol);
          made.setFollowEnabled(s.robotFollow);
          made.setMotion(m);
          made.setEvolutionLevel(evo);
          setReady(true);
        })
        .catch(() => {});
    };
    const idle = "requestIdleCallback" in window;
    const id = idle
      ? window.requestIdleCallback(start, { timeout: 3000 })
      : window.setTimeout(start, 1200);
    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback(id);
      else window.clearTimeout(id);
      made?.dispose();
      robot.current = null;
    };
  }, [clock]);

  useEffect(() => robot.current?.setPlate(plate), [plate, ready]);
  useEffect(
    () => robot.current?.setLamp(settings.lampOn ? settings.lampLevel : 0, settings.lampTone),
    [settings.lampOn, settings.lampLevel, settings.lampTone, ready],
  );
  useEffect(() => robot.current?.setCrt(powerOn, amber), [powerOn, amber, ready]);
  useEffect(() => robot.current?.setPatrol(settings.robotPatrol), [settings.robotPatrol, ready]);
  useEffect(() => robot.current?.setMotion(motion), [motion, ready]);
  useEffect(
    () => robot.current?.setFollowEnabled(settings.robotFollow),
    [settings.robotFollow, ready],
  );
  useEffect(() => robot.current?.setEvolutionLevel(evoLevel), [evoLevel, ready]);

  useEffect(() => {
    if (!selected && !aimingMissile) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (aimingMissile) {
          setAimingMissile(false);
        } else {
          setSelected(false);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, aimingMissile]);

  // Click-to-aim missile targeting handler for the full-stage crosshair overlay.
  const onAimStageClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const u = ((event.clientX - rect.left) / rect.width) * PLATE_W;
    const v = ((event.clientY - rect.top) / rect.height) * PLATE_H;
    robot.current?.fireMissiles({ u, v });
    setLockReticle({ id: Date.now(), x: pct(u, PLATE_W), y: pct(v, PLATE_H) });
    window.clearTimeout(reticleTimer.current);
    reticleTimer.current = window.setTimeout(() => setLockReticle(null), 1050);
  };

  useEffect(() => () => window.clearTimeout(reticleTimer.current), []);

  // The robot turns its head toward a mouse or pen pointer near it.
  useEffect(() => {
    const root = plates.current;
    if (!root || !ready) return;
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = root.getBoundingClientRect();
      const u = ((event.clientX - rect.left) / rect.width) * PLATE_W;
      const v = ((event.clientY - rect.top) / rect.height) * PLATE_H;
      robot.current?.lookAt(u, v);
      robot.current?.followPointer(u, v);
    };
    const leave = () => robot.current?.lookAt(null);
    root.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", leave);
    return () => {
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
    };
  }, [plates, ready]);

  // Double-click to call the robot (see the component note above).
  const follow = settings.robotFollow && motion;
  useEffect(() => {
    const root = plates.current;
    if (!root || !ready || !follow) return;
    let touch = false;
    // Text fields, dialogs (the terminal, popovers) and the CRT's channel
    // buttons keep the browser's own double-click behaviour.
    const exempt = (target: EventTarget | null) =>
      !(target instanceof Element) ||
      !!target.closest(
        "dialog, [role=dialog], [data-studio-channels], [data-robot-controls], [data-drone-controls], input, textarea, select",
      );
    const down = (event: PointerEvent) => {
      touch = event.pointerType === "touch";
    };
    const mouseDown = (event: MouseEvent) => {
      if (event.detail > 1 && !exempt(event.target)) event.preventDefault();
    };
    const click = (event: MouseEvent) => {
      if (event.detail > 1 && !touch && !exempt(event.target)) event.stopPropagation();
    };
    const dblclick = (event: MouseEvent) => {
      if (touch || exempt(event.target)) return;
      if ((event.target as Element).closest("[data-robot]")) return;
      event.preventDefault();
      const rect = root.getBoundingClientRect();
      robot.current?.followTo(
        ((event.clientX - rect.left) / rect.width) * PLATE_W,
        ((event.clientY - rect.top) / rect.height) * PLATE_H,
      );
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && robot.current?.following) robot.current.stopFollow();
    };
    root.addEventListener("pointerdown", down, { passive: true });
    root.addEventListener("mousedown", mouseDown);
    root.addEventListener("click", click, true);
    root.addEventListener("dblclick", dblclick);
    window.addEventListener("keydown", key);
    return () => {
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("mousedown", mouseDown);
      root.removeEventListener("click", click, true);
      root.removeEventListener("dblclick", dblclick);
      window.removeEventListener("keydown", key);
    };
  }, [plates, ready, follow]);

  return (
    <>
      <canvas
        ref={canvas}
        className={styles.robot}
        data-ready={ready}
        data-robot-renderer
        aria-hidden="true"
      />
      <button
        ref={hit}
        type="button"
        className={styles.robotHit}
        data-ready={ready}
        data-robot
        aria-label={copy.robotLabel}
        aria-expanded={selected}
        aria-controls={selected ? controlsId : undefined}
        title={copy.robotTitle}
        onPointerEnter={(event) => {
          if (event.pointerType !== "touch") robot.current?.hover(true);
        }}
        onPointerLeave={() => robot.current?.hover(false)}
        onClick={() => {
          setSelected(true);
          const id = robot.current?.poke();
          if (id) setLastManeuver(id);
        }}
      />
      {selected && aimingMissile && evoLevel === 2 && ready && (
        <div
          className={styles.aimOverlay}
          data-missile-aim
          onClick={onAimStageClick}
          onContextMenu={(event) => {
            event.preventDefault();
            setAimingMissile(false);
          }}
          aria-hidden="true"
        />
      )}
      {lockReticle && (
        <span
          key={lockReticle.id}
          className={styles.targetReticle}
          style={{ left: lockReticle.x, top: lockReticle.y }}
          aria-hidden="true"
        />
      )}
      {selected && (
        <div
          id={controlsId}
          className={styles.controls}
          data-robot-controls
          data-evo-level={evoLevel}
          role="group"
          aria-label={en ? "Flying robot controls" : "Kontrol robot terbang"}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <div className={styles.actions}>
            <button
              type="button"
              aria-pressed={evoLevel === 0}
              onClick={() => {
                setAimingMissile(false);
                setEvoLevel(0);
                setLastManeuver(null);
              }}
              title={en ? "Default mode Lv.0 (Scout stunts)" : "Mode Default Lv.0 (Manuver klasik)"}
            >
              Lv.0
            </button>
            <button
              type="button"
              className={styles.evoLv1Btn}
              aria-pressed={evoLevel === 1}
              onClick={() => {
                setAimingMissile(false);
                setEvoLevel(1);
                setLastManeuver(null);
              }}
              title={en ? "Blue Evolution Lv.1 (Wings & aerial acrobatics)" : "Evolution Lv.1: Biru + Sayap"}
            >
              <Flame size={14} aria-hidden="true" />
              Lv.1
            </button>
            <button
              type="button"
              className={styles.evoLv2Btn}
              aria-pressed={evoLevel === 2}
              onClick={() => {
                setEvoLevel(2);
                setLastManeuver(null);
              }}
              title={en ? "Blue Evolution Lv.2 (Red Eyes + Combat Missiles)" : "Evolution Lv.2: Mata Merah + Misil"}
            >
              <Flame size={14} aria-hidden="true" />
              Lv.2
            </button>
            {evoLevel === 2 && (
              <>
                <button
                  type="button"
                  className={styles.aimBtn}
                  aria-pressed={aimingMissile}
                  onClick={() => setAimingMissile((on) => !on)}
                  title={
                    aimingMissile
                      ? en
                        ? "Exit missile aiming mode (or press Esc / right-click)"
                        : "Batalkan mode bidik misil (atau tekan Esc / klik kanan)"
                      : en
                        ? "Aim missiles by clicking anywhere in the studio"
                        : "Bidik arah tembakan misil dengan klik area studio"
                  }
                >
                  <Crosshair size={14} aria-hidden="true" />
                  {aimingMissile ? (en ? "Cancel" : "Batal Bidik") : en ? "Aim" : "Bidik"}
                </button>
                <button
                  type="button"
                  className={styles.missileBtn}
                  onClick={() => robot.current?.fireMissiles()}
                  title={en ? "Fire twin micro-missiles immediately" : "Tembakkan misil kembar sekarang"}
                >
                  <Rocket size={14} aria-hidden="true" />
                  {en ? "Fire" : "Tembak"}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                const id = robot.current?.performManeuver(undefined, true);
                if (id) setLastManeuver(id);
              }}
              title={en ? "Cycle unique maneuvers for this level" : "Ganti manuver unik untuk level ini"}
            >
              <Zap size={14} aria-hidden="true" />
              {en ? "Auto" : "Acak"}
            </button>
            <button
              type="button"
              aria-pressed={robotSound}
              aria-label={
                robotSound
                  ? en
                    ? "Mute robot sound"
                    : "Bisukan suara robot"
                  : en
                    ? "Enable robot sound"
                    : "Nyalakan suara robot"
              }
              title={
                robotSound
                  ? en
                    ? "Robot sound on"
                    : "Suara robot aktif"
                  : en
                    ? "Robot sound muted"
                    : "Suara robot mati"
              }
              onClick={() => studioAudio.toggleRobot()}
            >
              {robotSound ? (
                <Volume2 size={14} aria-hidden="true" />
              ) : (
                <VolumeX size={14} aria-hidden="true" />
              )}
              {en ? "Sound" : "Suara"}
            </button>
            <button
              type="button"
              className={styles.close}
              onClick={() => {
                setAimingMissile(false);
                setSelected(false);
              }}
              aria-label={en ? "Close robot controls" : "Tutup kontrol robot"}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div
            className={styles.maneuverGrid}
            role="group"
            aria-label={
              en ? `Level ${evoLevel} signature maneuvers` : `Manuver khusus Level ${evoLevel}`
            }
          >
            {LEVEL_MANEUVERS[evoLevel].map((move) => (
              <button
                key={move.id}
                type="button"
                className={styles.maneuverChip}
                aria-pressed={lastManeuver === move.id}
                onClick={() => {
                  const id = robot.current?.performManeuver(move.id, true);
                  if (id) setLastManeuver(id);
                }}
              >
                <Zap size={11} aria-hidden="true" />
                <span>{en ? move.enName : move.idName}</span>
              </button>
            ))}
          </div>
          <p role="status">
            {evoLevel === 2 && aimingMissile
              ? en
                ? "Aiming active: left-click to fire missiles; click Cancel, right-click, or press Esc to exit."
                : "Mode Bidik aktif: klik kiri untuk tembak misil; klik Batal Bidik, klik kanan, atau Esc untuk keluar."
              : evoLevel === 2
                ? en
                  ? "Lv.2 Overdrive: 4 combat maneuvers with live missile salvos + Aim/Fire."
                  : "Lv.2 Overdrive: 4 manuver tempur + salvo misil otomatis, atau klik Bidik/Tembak."
                : evoLevel === 1
                  ? en
                    ? "Lv.1 Blue Wings: 4 high-speed plasma wing acrobatics unlocked."
                    : "Lv.1 Sayap Biru: 4 manuver akrobat sayap plasma berkecepatan tinggi aktif."
                  : en
                    ? "Lv.0 Default: 4 agile scout stunts. Switch to Lv.1 or Lv.2 for new moves!"
                    : "Lv.0 Default: 4 manuver klasik aktif. Ganti ke Lv.1 / Lv.2 untuk gerakan unik lainnya!"}
          </p>
        </div>
      )}
    </>
  );
}
