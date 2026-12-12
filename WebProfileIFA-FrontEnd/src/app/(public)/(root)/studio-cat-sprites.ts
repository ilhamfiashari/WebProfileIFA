import type { SolarPhase } from "@/lib/solar-phase";
import { canMorphCatPose, morphCatPose } from "./studio-cat-morph";

export const CAT_CELL = { width: 280, height: 260, foot: 247 };
const POSES = ["asleep", "alert", "meow", "rise", "stand", "yawn", "stepA", "stepB", "doze"] as const;
export type CatPose = (typeof POSES)[number];

// The cutout is lit more evenly than the room. Bring its fur into the plate's
// ambient light without filtering the separate contact shadows.
export const CAT_LIGHT: Record<SolarPhase, string> = {
  dawn: "brightness(.75) saturate(.65)",
  morning: "brightness(.86) saturate(.72)",
  day: "brightness(.88) saturate(.73)",
  afternoon: "brightness(.82) saturate(.70)",
  dusk: "brightness(.74) saturate(.65)",
  night: "brightness(.65) saturate(.64)",
};

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  return ctx ? { canvas, ctx } : null;
}

export function createCatSprites(atlas: HTMLImageElement) {
  const { width, height } = CAT_CELL;
  const lit = surface(atlas.naturalWidth, atlas.naturalHeight);
  const poseBuffer = surface(width, height);
  const entryBuffer = surface(width, height);
  if (!lit || !poseBuffer || !entryBuffer) return null;
  const { canvas, ctx } = poseBuffer;
  let light: SolarPhase | undefined;
  let painted = false;

  const paint = (pose: CatPose, weight: number) => {
    if (weight <= 0) return;
    const index = POSES.indexOf(pose);
    ctx.globalAlpha = weight;
    ctx.drawImage(lit.canvas, index % 3 * width, Math.floor(index / 3) * height, width, height, 0, 0, width, height);
  };

  return {
    capture() {
      if (!painted) return false;
      entryBuffer.ctx.clearRect(0, 0, width, height);
      entryBuffer.ctx.drawImage(canvas, 0, 0);
      return true;
    },
    draw(phase: SolarPhase, previous: CatPose, next: CatPose, side: number, blend: number, fromCapture: boolean) {
      if (light !== phase) {
        light = phase;
        lit.ctx.clearRect(0, 0, lit.canvas.width, lit.canvas.height);
        lit.ctx.filter = CAT_LIGHT[phase];
        lit.ctx.drawImage(atlas, 0, 0);
      }

      ctx.clearRect(0, 0, width, height);
      ctx.save();
      // Add premultiplied pixels in isolation. Two source-over fades make the
      // shared silhouette only 75% opaque halfway through the transition.
      ctx.globalCompositeOperation = "lighter";
      if (fromCapture) {
        ctx.globalAlpha = 1 - blend;
        ctx.drawImage(entryBuffer.canvas, 0, 0);
        ctx.globalAlpha = 1;
      }
      if (side < 0) {
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
      }
      if (!fromCapture && previous === next) {
        paint(next, 1);
      } else if (!fromCapture && blend > 0 && blend < 1 && canMorphCatPose(previous, next)) {
        morphCatPose(ctx, previous, next, blend, (target, opacity) => paint(target ? next : previous, opacity));
      } else {
        if (!fromCapture) paint(previous, 1 - blend);
        paint(next, blend);
      }
      ctx.restore();
      painted = true;
      return canvas;
    },
  };
}
