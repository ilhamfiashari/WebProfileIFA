"use client";

import { useContext, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { SolarPhase } from "@/lib/solar-phase";
import { layerStyle, StudioClockContext } from "./studio-scene-layers";
import { createCat3DRig, updateCat3D, type CatClipName } from "./studio-cat-3d";
import styles from "./StudioCat.module.css";

// Positioned cleanly to the right of the IoT node (which ends at x ≈ 344px) so both
// the IoT node and the larger fluffy 3D cat sit unobstructed on the wooden desk.
const VIEW = { x: 344, y: 462, width: 396, height: 278 };
const HOME_X = 542;
const HOME_Y = 696;
const REST_TARGET = { left: `${(HOME_X / 1672) * 100}%`, top: `${(HOME_Y / 941) * 100}%` };

// Heading conventions (R_y(yaw) maps nose +X -> (cos yaw, 0, -sin yaw)):
// -Math.PI / 2 (-1.57) = FULL FRONT looking directly at the viewer (+Z)!
const YAW_FRONT = -1.52;
const YAW_FRONT_RIGHT = -1.16;
const YAW_FRONT_LEFT = -1.94;
const YAW_WALK_RIGHT = -0.34;
const YAW_WALK_LEFT = -Math.PI + 0.34;

/** Smooth 2-syllable "Meee-aow!" mouth-opening envelope synchronized with cat-meow.mp3. */
function computeMeowEnvelope(t: number): number {
  if (t < 0.05 || t > 1.38) return 0;
  // First syllable: "Meee-" (0.06 .. 0.50)
  const s1 =
    t >= 0.06 && t <= 0.52 ? Math.sin(((t - 0.06) / 0.46) * Math.PI) * 0.92 : 0;
  // Second expressive syllable: "-aaow!" (0.44 .. 1.32)
  const s2 =
    t >= 0.44 && t <= 1.32 ? Math.sin(((t - 0.44) / 0.88) * Math.PI) ** 0.85 : 0;
  return Math.min(1, Math.max(s1, s2));
}

type ActionKind = "meow" | "purr" | "walk" | "groom";
const ACTIONS: ReadonlyArray<{
  kind: ActionKind;
  sound: "cat-meow" | "cat-purr" | null;
  caption: readonly [string, string];
}> = [
  { kind: "meow", sound: "cat-meow", caption: ["Kucing menoleh ke depan dan mengeong.", "The cat faces you and meows."] },
  { kind: "purr", sound: "cat-purr", caption: ["Kucing mendengkur santai.", "The cat purrs happily."] },
  {
    kind: "walk",
    sound: null,
    caption: ["Kucing meregangkan badan dan berjalan di meja.", "The cat stretches and walks across the desk."],
  },
  {
    kind: "groom",
    sound: "cat-purr",
    caption: ["Kucing menjilat bulunya.", "The cat grooms itself."],
  },
];

const WALK_STRIDE_SPEED = 0.22;

export function StudioCat({ phase, locale }: { phase: SolarPhase; locale: "id" | "en" }) {
  const clock = useContext(StudioClockContext);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hit = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const sounds = useRef<HTMLAudioElement[]>([]);
  const playing = useRef<HTMLAudioElement | null>(null);
  const phaseRef = useRef(phase);
  const [webglFailed, setWebglFailed] = useState(false);

  const state = useRef({
    nextAction: 0,
    active: null as ActionKind | null,
    started: 0,
    restSince: 0,
    posX: -0.12,
    originX: -0.12,
    direction: 1 as 1 | -1,
    // Start in an inviting 3/4-front angle so face, eyes, ears, whiskers, and side stripes are all visible!
    yaw: YAW_FRONT_RIGHT,
    lastElapsed: 0,
  });

  useEffect(() => {
    phaseRef.current = phase;
    clock?.invalidate();
  }, [phase, clock]);

  useEffect(() => {
    const clips = ["cat-meow", "cat-purr"].map((name) => {
      const clip = new Audio(`/audio/studio/${name}.mp3`);
      clip.preload = "none";
      return clip;
    });
    sounds.current = clips;
    return () => {
      for (const clip of clips) clip.pause();
      playing.current = null;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || webglFailed) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
    } catch {
      setWebglFailed(true);
      return;
    }

    const rig = createCat3DRig();
    let alive = true;

    const stepAndRender = (elapsed: number) => {
      const cat = state.current;
      const dt = cat.lastElapsed > 0 ? Math.max(0, Math.min(0.1, elapsed - cat.lastElapsed)) : 1 / 60;
      cat.lastElapsed = elapsed;

      let clip: CatClipName = "Sit-loop";
      let loopOnce = false;
      let timeScale = 1;
      let fadeDuration = 0.34;
      let mouthOpen = 0;
      let happySquint = false;

      if (cat.active === "meow") {
        const t = elapsed - cat.started;
        if (t < 2.6) {
          // Sit upright facing the viewer with paws planted cleanly on the desk and open mouth in sync with meow!
          clip = "Sit-loop";
          cat.yaw = YAW_FRONT;
          mouthOpen = computeMeowEnvelope(t);
        } else if (t < 4.0) {
          clip = "Idle-loop";
          cat.yaw = cat.direction > 0 ? YAW_FRONT_RIGHT : YAW_FRONT_LEFT;
        } else {
          cat.active = null;
          cat.restSince = elapsed;
          clip = "Sit-loop";
        }
      } else if (cat.active === "purr") {
        const t = elapsed - cat.started;
        if (t < 4.0) {
          // Sit upright with paws firmly planted on the desk and happy purring eyes
          clip = "Sit-loop";
          timeScale = 0.9;
          happySquint = true;
          cat.yaw = YAW_FRONT_RIGHT;
        } else {
          cat.active = null;
          cat.restSince = elapsed;
          clip = "Sit-loop";
        }
      } else if (cat.active === "groom") {
        const t = elapsed - cat.started;
        if (t < 4.2) {
          clip = "Groom-loop";
          cat.yaw = YAW_FRONT;
        } else if (t < 5.4) {
          clip = "Sit-loop";
          cat.yaw = YAW_FRONT_RIGHT;
        } else {
          cat.active = null;
          cat.restSince = elapsed;
          clip = "Sit-loop";
        }
      } else if (cat.active === "walk") {
        // Stand -> Stretch -> Pivot turn -> Speed-matched Walk -> Turn to face viewer -> Sit cleanly on desk
        const t = elapsed - cat.started;
        const walkYaw = cat.direction > 0 ? YAW_WALK_RIGHT : YAW_WALK_LEFT;

        if (t < 0.55) {
          clip = "Idle-loop";
          fadeDuration = 0.32;
          cat.yaw = walkYaw;
        } else if (t < 2.35) {
          clip = "Stretch";
          loopOnce = true;
          fadeDuration = 0.28;
          cat.yaw = walkYaw;
        } else if (t < 2.85) {
          clip = "Walk-loop";
          timeScale = 0.55;
          fadeDuration = 0.26;
          cat.yaw = walkYaw;
        } else if (t < 6.05) {
          clip = "Walk-loop";
          fadeDuration = 0.24;
          const walkDuration = 3.2;
          const progress = Math.max(0, Math.min(1, (t - 2.85) / walkDuration));
          const velocityFactor = Math.sin(progress * Math.PI);
          const targetTravel = 0.52;
          const prevX = cat.posX;
          const smoothP = 0.5 - 0.5 * Math.cos(progress * Math.PI);
          cat.posX = cat.originX + cat.direction * targetTravel * smoothP;
          const actualSpeed = dt > 0.0005 ? Math.abs(cat.posX - prevX) / dt : WALK_STRIDE_SPEED;
          timeScale = Math.max(
            0.45,
            Math.min(1.25, (actualSpeed / WALK_STRIDE_SPEED) * 0.92 + velocityFactor * 0.12),
          );
          cat.yaw = walkYaw;
        } else if (t < 6.75) {
          // Turn cleanly toward the viewer (front view!) before sitting
          clip = "Idle-loop";
          fadeDuration = 0.28;
          cat.yaw = YAW_FRONT;
        } else if (t < 9.0) {
          clip = "Sit-loop";
          fadeDuration = 0.36;
          cat.yaw = YAW_FRONT;
        } else {
          cat.active = null;
          cat.restSince = elapsed;
          clip = "Sit-loop";
        }
      } else {
        // Autonomous routine keeps paws visibly planted flat on the wooden desk (no tucked-limb Loaf sinking!)
        const idleT = (elapsed - cat.restSince) % 34;
        if (idleT < 10) {
          clip = "Sit-loop";
          cat.yaw = YAW_FRONT;
        } else if (idleT < 17) {
          clip = "Idle-loop";
          cat.yaw = YAW_FRONT_RIGHT;
        } else if (idleT < 24) {
          clip = "Groom-loop";
          cat.yaw = YAW_FRONT;
        } else {
          clip = "Sit-loop";
          happySquint = true;
          cat.yaw = YAW_FRONT_LEFT;
        }
      }

      if (rig.ready) {
        updateCat3D(rig, {
          clip,
          loopOnce,
          elapsed,
          dt,
          posX: cat.posX,
          targetYaw: cat.yaw,
          mouthOpen,
          happySquint,
          timeScale,
          fadeDuration,
          phase: phaseRef.current,
        });
        renderer.render(rig.scene, rig.camera);
        if (!canvas.dataset.catDrawn) canvas.dataset.catDrawn = "true";
        if (canvas.dataset.catPose !== clip) canvas.dataset.catPose = clip;
      }

      const button = hit.current;
      if (button) {
        const screenX = HOME_X + cat.posX * 92;
        const screenY = HOME_Y + cat.posX * 7;
        button.style.left = `${(screenX / 1672) * 100}%`;
        button.style.top = `${(screenY / 941) * 100}%`;
        const tall =
          clip === "Walk-loop" || clip === "Idle-loop" || clip === "Sit-loop" || clip === "Stretch";
        button.style.setProperty("--cat-height", tall ? "15%" : "11%");
      }
    };

    const resize = () => {
      const ratio = Math.min(devicePixelRatio || 1, clock?.tier === "low" ? 1 : 2);
      const w = Math.max(1, Math.min(792, Math.round(canvas.clientWidth * ratio)));
      const h = Math.max(1, Math.round((w * VIEW.height) / VIEW.width));
      renderer.setSize(w, h, false);
      rig.camera.aspect = VIEW.width / VIEW.height;
      rig.camera.updateProjectionMatrix();
      stepAndRender(clock?.elapsed ?? 0);
    };

    const cancelLoad = rig.load(() => {
      if (alive) {
        stepAndRender(clock?.elapsed ?? 0);
        clock?.invalidate();
      }
    });

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const removeTier = clock?.onTier(resize);
    const removeStage = clock?.add(0, (frame) => stepAndRender(frame.elapsed));
    const onLost = (event: Event) => {
      event.preventDefault();
      if (alive) setWebglFailed(true);
    };
    canvas.addEventListener("webglcontextlost", onLost);

    return () => {
      alive = false;
      cancelLoad();
      observer.disconnect();
      removeTier?.();
      removeStage?.();
      canvas.removeEventListener("webglcontextlost", onLost);
      rig.dispose();
      renderer.dispose();
    };
  }, [clock, webglFailed]);

  const interact = () => {
    const cat = state.current;
    const idx = cat.nextAction;
    const action = ACTIONS[idx];
    cat.nextAction = (idx + 1) % ACTIONS.length;
    cat.active = action.kind;
    cat.started = clock?.elapsed ?? 0;
    cat.originX = cat.posX;
    cat.direction = cat.posX > 0.08 ? -1 : 1;

    if (status.current) {
      status.current.textContent = action.caption[locale === "en" ? 1 : 0];
    }
    playing.current?.pause();
    if (action.sound) {
      const clip = sounds.current[action.sound === "cat-meow" ? 0 : 1];
      if (clip) {
        clip.currentTime = 0;
        clip.volume = action.sound === "cat-meow" ? 0.62 : 0.56;
        playing.current = clip;
        void clip.play().catch(() => {});
      }
    }
    clock?.invalidate();
  };

  if (webglFailed) return null;

  const label = locale === "en" ? "Interact with the 3D desk cat" : "Ajak kucing 3D di meja bermain";
  return (
    <>
      <canvas
        ref={canvasRef}
        className={styles.cat}
        style={layerStyle(VIEW)}
        data-studio-cat
        data-cat-renderer="three-gltf"
      />
      <button
        ref={hit}
        type="button"
        className={styles.hit}
        style={REST_TARGET}
        onClick={interact}
        aria-label={label}
        title={label}
        data-cat-interact
      />
      <span ref={status} className="sr-only" role="status" />
    </>
  );
}
