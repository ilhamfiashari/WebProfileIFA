"use client";

import { useContext, useEffect, useRef } from "react";
import type { SolarPhase } from "@/lib/solar-phase";
import { layerStyle, StudioClockContext, useStudioLayer } from "./studio-scene-layers";
import { CAT_CELL as CELL, CAT_LIGHT, createCatSprites, type CatPose as Pose } from "./studio-cat-sprites";
import styles from "./StudioCat.module.css";

const ATLAS = "/images/home/panorama-cat.webp";
// The open strip of wood in front of the tray, left of the notebook.
const HOME_X = 444;
const HOME_Y = 692;
const VIEW = { x: 343, y: 543, width: 246, height: 182 };
const SIZE = .54;
const REST_VIEW = { x: HOME_X - CELL.width * SIZE / 2, y: HOME_Y - CELL.foot * SIZE, width: CELL.width * SIZE, height: CELL.height * SIZE };
const REST_TARGET = { left: `${HOME_X / 1672 * 100}%`, top: `${HOME_Y / 941 * 100}%` };

// Contact patches are registered against the belly or planted paws in each atlas cell.
type Contact = readonly [x: number, y: number, width: number, depth: number];
const CURL_CONTACT: Contact[] = [[110, 244, 80, 10], [198, 233, 38, 7]];
const STAND_CONTACT: Contact[] = [[59, 245, 23, 7], [109, 229, 20, 6], [169, 245, 31, 7]];
const CONTACTS: Record<Pose, Contact[]> = {
  asleep: CURL_CONTACT, alert: CURL_CONTACT, meow: CURL_CONTACT, doze: CURL_CONTACT,
  rise: [[106, 244, 73, 10], [196, 244, 42, 8]],
  stand: STAND_CONTACT, yawn: STAND_CONTACT,
  stepA: [[89, 245, 28, 7], [179, 244, 29, 8]],
  stepB: [[92, 239, 25, 7], [180, 233, 25, 6], [230, 245, 29, 8]],
};
type Cue = { time: number; pose: Pose };
const cue = (time: number, pose: Pose): Cue => ({ time, pose });
const MEOW = [cue(0, "alert"), cue(.2, "meow"), cue(.6, "alert"), cue(.88, "meow"), cue(1.3, "alert"), cue(2.3, "doze"), cue(3.1, "asleep")];
const PURR = [cue(0, "alert"), cue(.5, "doze"), cue(1.7, "alert"), cue(2.0, "doze"), cue(3.8, "asleep")];
const STRIDE_START = 1.94;
const STRIDE_END = 3.14;
const STRIDE_DISTANCE = 44;
const WALK = [
  cue(0, "alert"), cue(.38, "rise"), cue(.85, "stand"), cue(1.25, "yawn"),
  cue(STRIDE_START, "stand"), cue(2.14, "stepA"), cue(2.4, "stepB"),
  cue(2.64, "stepA"), cue(2.88, "stepB"), cue(STRIDE_END, "stand"),
  cue(4.3, "rise"), cue(4.7, "doze"), cue(5.4, "asleep"),
];
const IDLE = [cue(0, "asleep"), cue(12, "doze"), cue(12.25, "alert"), cue(14.6, "doze"), cue(15.3, "alert"), cue(16.6, "doze"), cue(18.5, "asleep")];
const ACTIONS = [
  { track: MEOW, still: "meow", sound: "cat-meow", caption: ["Kucing mengeong.", "The cat meows."] },
  { track: PURR, still: "doze", sound: "cat-purr", caption: ["Kucing mendengkur.", "The cat purrs."] },
  { track: WALK, still: "stand", sound: null, caption: ["Kucing berdiri dan berjalan.", "The cat stands and takes a short walk."] },
] as const;

function ease(amount: number) {
  const value = Math.max(0, Math.min(amount, 1));
  return value * value * (3 - 2 * value);
}

function frameAt(track: readonly Cue[], time: number) {
  const next = track.findIndex(mark => mark.time > time);
  const current = next < 0 ? track.length - 1 : Math.max(0, next - 1);
  const frame = track[current];
  const previous = track[current - 1]?.pose ?? frame.pose;
  const following = track[current + 1];
  const stride = previous.startsWith("step") || frame.pose.startsWith("step");
  const rise = previous === "rise" || frame.pose === "rise";
  const transition = Math.min(stride ? .26 : rise ? .38 : .22, following ? following.time - frame.time : Infinity);
  const mix = current > 0 ? ease((time - frame.time) / transition) : 1;
  return {
    pose: frame.pose,
    previous,
    mix,
  };
}

function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string, opacity: number) {
  if (opacity <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  ctx.globalAlpha = opacity;
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shade.addColorStop(0, color);
  shade.addColorStop(1, "transparent");
  ctx.fillStyle = shade;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function contactShadows(ctx: CanvasRenderingContext2D, pose: Pose, x: number, y: number, face: number, opacity: number) {
  for (const [cx, cy, rx, ry] of CONTACTS[pose]) {
    shadow(ctx, x + (cx - CELL.width / 2) * SIZE * face, y + (cy - CELL.foot) * SIZE + 1,
      rx * SIZE, ry * SIZE, "#1c120e", .74 * opacity);
  }
}

const isStanding = (pose: Pose) => pose === "stand" || pose === "yawn" || pose.startsWith("step");

export function StudioCat({ phase, locale }: { phase: SolarPhase; locale: "id" | "en" }) {
  const clock = useContext(StudioClockContext);
  const sprites = useRef<ReturnType<typeof createCatSprites>>(null);
  const hit = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const sounds = useRef<HTMLAudioElement[]>([]);
  const playing = useRef<HTMLAudioElement | null>(null);
  const state = useRef({
    next: 0, started: 0, restSince: 0, offset: 0, origin: 0, position: 0, direction: 1, face: 1,
    pose: "asleep" as Pose,
    entryPose: "asleep" as Pose,
    entryFace: 1,
    capturedEntry: false,
    staticPose: null as Pose | null,
    active: null as (typeof ACTIONS)[number] | null,
  });

  const { canvasRef, redraw } = useStudioLayer(VIEW, (ctx, elapsed, canvas) => {
    const art = sprites.current;
    if (!art) return;
    const cat = state.current;
    const time = elapsed - cat.started;
    const last = cat.active?.track.at(-1);
    if (cat.active && last && time >= last.time + .22) {
      cat.offset = cat.position;
      cat.restSince = elapsed;
      cat.active = null;
    }
    if (clock?.isRunning) cat.staticPose = null;
    const frame = cat.staticPose
      ? { pose: cat.staticPose, previous: cat.staticPose, mix: 1 }
      : cat.active
        ? frameAt(cat.active.track, time)
        : frameAt(IDLE, (elapsed - cat.restSince) % 31);
    const entry = !!cat.active && time < .18;
    const mix = entry ? ease(time / .18) : frame.mix;
    const oldPosition = cat.position;
    const oldPose = cat.pose;
    const travel = cat.active?.track === WALK
      ? STRIDE_DISTANCE * ease((time - STRIDE_START) / (STRIDE_END - STRIDE_START))
      : 0;
    cat.position = cat.active ? cat.origin + cat.direction * travel : cat.offset;
    cat.pose = frame.pose;
    const x = HOME_X + cat.position;
    const y = HOME_Y + cat.position * .07;
    const previous = entry ? cat.entryPose : frame.previous;
    const raised = isStanding(frame.pose);
    const lift = Number(isStanding(previous)) * (1 - mix) + Number(raised) * mix;
    const breath = 1 + Math.sin(elapsed * 2.3) * (.012 - lift * .007);
    const night = phase === "night";
    shadow(ctx, x + (night ? -9 : 11), y + 4 + 3 * lift, 75 - 7 * lift, 12 + 3 * lift,
      night ? "#211411" : "#4a3225", .47 - .14 * lift);
    const previousFace = entry ? cat.entryFace : cat.face;
    const changed = previous !== frame.pose || previousFace !== cat.face;
    if (changed) contactShadows(ctx, previous, x, y, previousFace, 1 - mix);
    contactShadows(ctx, frame.pose, x, y, cat.face, changed ? mix : 1);
    const fur = art.draw(phase, previous, frame.pose, cat.face, mix, entry && cat.capturedEntry);
    ctx.drawImage(fur, x - CELL.width * SIZE / 2, y - CELL.foot * SIZE * breath, CELL.width * SIZE, CELL.height * SIZE * breath);
    if (!canvas.dataset.catDrawn) canvas.dataset.catDrawn = "true";
    if (canvas.dataset.catPose !== frame.pose) canvas.dataset.catPose = frame.pose;

    const button = hit.current;
    if (button && oldPosition !== cat.position) {
      button.style.left = `${x / 1672 * 100}%`;
      button.style.top = `${y / 941 * 100}%`;
    }
    if (button && oldPose !== frame.pose) {
      button.style.setProperty("--cat-height", raised ? "14%" : frame.pose === "rise" ? "11%" : "8%");
    }
  }, phase, { maxWidth: 380, everyVsync: true });

  useEffect(() => {
    const image = new Image();
    image.onload = () => { sprites.current = createCatSprites(image); redraw.current?.(); };
    image.src = ATLAS;
    const clips = ["cat-meow", "cat-purr"].map(name => {
      const clip = new Audio(`/audio/studio/${name}.mp3`);
      clip.preload = "none";
      return clip;
    });
    sounds.current = clips;
    return () => {
      image.onload = null;
      sprites.current = null;
      clips.forEach(clip => clip.pause());
      playing.current = null;
    };
  }, [redraw]);

  const interact = () => {
    const cat = state.current;
    const next = cat.next;
    const action = ACTIONS[next];
    cat.next = (next + 1) % ACTIONS.length;
    cat.origin = cat.position;
    cat.offset = cat.position;
    cat.started = clock?.elapsed ?? 0;
    cat.entryPose = cat.pose;
    cat.entryFace = cat.face;
    cat.capturedEntry = sprites.current?.capture() ?? false;
    cat.direction = cat.origin > 21 ? -1 : 1;
    if (action.still === "stand") cat.face = cat.direction;
    if (clock?.isRunning) cat.active = action;
    else {
      cat.active = null;
      cat.staticPose = action.still;
      cat.restSince = cat.started;
    }
    if (status.current) status.current.textContent = action.caption[locale === "en" ? 1 : 0];
    playing.current?.pause();
    if (action.sound) {
      const clip = sounds.current[next];
      if (clip) {
        clip.currentTime = 0;
        clip.volume = action.still === "meow" ? .62 : .56;
        playing.current = clip;
        void clip.play().catch(() => {});
      }
    }
    if (!clock?.isRunning) redraw.current?.();
  };

  const label = locale === "en" ? "Interact with the desk cat" : "Ajak kucing di meja bermain";
  return (
    <>
      <canvas ref={canvasRef} className={styles.cat} style={layerStyle(VIEW)} data-studio-cat aria-hidden="true" />
      <span className={styles.preview} style={{ ...layerStyle(REST_VIEW), filter: CAT_LIGHT[phase] }} aria-hidden="true" />
      <button ref={hit} type="button" className={styles.hit} style={REST_TARGET} onClick={interact} aria-label={label} title={label} data-cat-interact />
      <span ref={status} className="sr-only" role="status" />
    </>
  );
}
