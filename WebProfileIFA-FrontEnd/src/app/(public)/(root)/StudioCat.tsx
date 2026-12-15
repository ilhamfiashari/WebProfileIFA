"use client";

import { useContext, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { SolarPhase } from "@/lib/solar-phase";
import { tierPixelRatio } from "./render-clock";
import { layerStyle, StudioClockContext } from "./studio-scene-layers";
import { createCat3DRig, updateCat3D, type CatClipName } from "./studio-cat-3d";
import styles from "./StudioCat.module.css";

// Plate coordinates. The IoT board ends at x=344, the notebook edge slopes
// in from the right, and the plant sits behind the walking lane (y < 647).
const HOME_X = 454;
const HOME_Y = 684;
const VIEW = { x: HOME_X - 160, y: HOME_Y - 178, width: 320, height: 240 };
const LANE_END = 0.36;
const REST_TARGET = { left: `${((HOME_X + LANE_END * 100) / 1672) * 100}%`, top: `${(HOME_Y / 941) * 100}%` };
const YAW_FRONT = -Math.PI / 2;
const YAW_FRONT_RIGHT = YAW_FRONT + 0.38;
const YAW_FRONT_LEFT = YAW_FRONT - 0.38;

// Keep room for the nose, tail and outer paw as the cat turns at either end.
// The desk and cat share the same projection at every viewport width.
function headingLimit(posX: number) {
  const x = HOME_X + 100 * posX;
  const clearance = Math.min(x - 350, 548 - x);
  return Math.asin(THREE.MathUtils.clamp((clearance - 18) / 88, 0, 1));
}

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

// The planted paw moves back about 1.5 model units per half cycle.
// Project that stride along the lane at the walk's typical three-quarter angle.
const STRIDE_LENGTH = 3 * 0.29 * 0.83;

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
    posX: LANE_END,
    originX: LANE_END,
    direction: -1 as 1 | -1,
    yaw: YAW_FRONT,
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
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
    } catch {
      setWebglFailed(true);
      return;
    }

    const rig = createCat3DRig();
    let alive = true;
    let lastRenderAt = -1;

    const stepAndRender = (elapsed: number, force = false) => {
      const cat = state.current;
      // Gentle sitting/idle animations stay smooth at ~30 fps; walking, meowing, and grooming run full speed.
      const highMotion =
        force ||
        cat.active === "walk" ||
        cat.active === "meow" ||
        cat.active === "groom" ||
        lastRenderAt < 0;
      if (!highMotion && elapsed - lastRenderAt < 0.032) return;
      lastRenderAt = elapsed;
      const dt = Math.max(0, Math.min(0.1, elapsed - cat.lastElapsed));
      cat.lastElapsed = elapsed;

      let clip: CatClipName = "Sit-loop";
      let loopOnce = false;
      let timeScale = 1;
      let stride: number | undefined;
      if (!cat.active && elapsed - cat.restSince >= 34) {
        cat.active = "walk";
        cat.started = elapsed;
        cat.originX = cat.posX;
        cat.direction = cat.posX > 0 ? -1 : 1;
      }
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
          cat.yaw = cat.posX > 0 ? YAW_FRONT_LEFT : YAW_FRONT_RIGHT;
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
          cat.yaw = cat.posX > 0 ? YAW_FRONT_LEFT : YAW_FRONT_RIGHT;
        } else {
          cat.active = null;
          cat.restSince = elapsed;
          clip = "Sit-loop";
        }
      } else if (cat.active === "walk") {
        const t = elapsed - cat.started;
        const end = cat.direction * LANE_END;
        const distance = Math.abs(end - cat.originX);
        const walkTime = 0.52 + distance / 0.53;
        const progress = THREE.MathUtils.smoothstep(t, 2.6, 2.6 + walkTime);
        cat.posX = THREE.MathUtils.lerp(cat.originX, end, progress);
        const turn = 1 - THREE.MathUtils.smoothstep(progress, 0.75, 1);
        cat.yaw = YAW_FRONT + cat.direction * turn * (0.7 + Math.sin(progress * Math.PI) * 0.58);

        if (t < 0.65) {
          clip = "Idle-loop";
          fadeDuration = 0.48;
        } else if (t < 2.48) {
          clip = "Stretch";
          loopOnce = true;
        } else if (t < 2.6 + walkTime) {
          clip = "Walk-loop";
          // Use travelled distance as the animation clock, including the slow
          // start and stop. The crossfade still runs in real seconds.
          stride = progress * distance / STRIDE_LENGTH;
          fadeDuration = 0.28;
        } else if (t < 3.16 + walkTime) {
          clip = "Idle-loop";
          fadeDuration = 0.28;
        } else {
          clip = "Sit-loop";
          fadeDuration = 0.55;
          cat.active = null;
          cat.restSince = elapsed;
        }
      } else {
        const idleT = elapsed - cat.restSince;
        if (idleT < 10) {
          clip = "Sit-loop";
          cat.yaw = YAW_FRONT;
        } else if (idleT < 17) {
          clip = "Idle-loop";
          cat.yaw = cat.posX > 0 ? YAW_FRONT_LEFT : YAW_FRONT_RIGHT;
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
        const limit = headingLimit(cat.posX);
        updateCat3D(rig, {
          clip,
          loopOnce,
          elapsed,
          dt,
          posX: cat.posX,
          targetYaw: cat.yaw,
          headingLimit: limit,
          stride,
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
        const screenX = HOME_X + cat.posX * 100;
        const screenY = HOME_Y + 12;
        button.style.left = `${(screenX / 1672) * 100}%`;
        button.style.top = `${(screenY / 941) * 100}%`;
        const tall =
          clip === "Walk-loop" || clip === "Idle-loop" || clip === "Sit-loop" || clip === "Stretch";
        button.style.setProperty("--cat-height", tall ? "15%" : "11%");
      }
    };

    const resize = () => {
      const ratio = tierPixelRatio(clock?.tier ?? "medium");
      const w = Math.max(1, Math.min(640, Math.round(canvas.clientWidth * ratio)));
      const h = Math.max(1, Math.round((w * VIEW.height) / VIEW.width));
      renderer.setSize(w, h, false);
      stepAndRender(clock?.elapsed ?? 0, true);
    };

    const cancelLoad = rig.load(() => {
      if (alive) {
        stepAndRender(clock?.elapsed ?? 0, true);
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
    cat.direction = cat.posX > 0 ? -1 : 1;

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
