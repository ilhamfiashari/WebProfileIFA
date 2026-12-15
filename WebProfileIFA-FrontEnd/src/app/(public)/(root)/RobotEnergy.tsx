import type { RefObject } from "react";
import { ease, type MoveFrame } from "./robot-maneuvers";
import { sceneSeed, useStudioLayer } from "./studio-scene-layers";
import styles from "./WindowStudio.module.css";

const tau = Math.PI * 2;
const { sin, cos } = Math;
// Local units are hundredths of the robot's width, with the torso at (0,0).
function energy(ctx: CanvasRenderingContext2D, move: MoveFrame, flying: boolean) {
  const { id, t, roll } = move;
  const ink = !flying ? "#69ffd4" : id === "vortex" ? "#73eaff" : id === "nova" ? "#ff855b" : "#ffc35d";
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  const orb = (x: number, y: number, r: number) => {
    if (r <= 0) return;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, "#ffffff");
    glow.addColorStop(.21, ink);
    glow.addColorStop(1, ink + "00");
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  const arc = (radius: number, tilt: number, a: number, length: number, width: number) => {
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * tilt, 0, a, a + length);
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  const burst = (age: number, radius: number, tilt: number) => {
    if (age <= 0 || age >= 1) return;
    const r = radius * (1 - (1 - age) ** 3);
    ctx.globalAlpha = (1 - age) ** 1.6;
    arc(26 + r, tilt, 0, tau, 4 - 3 * age);
    arc(18 + r * .9, tilt, 0, tau, 1.3);
    for (let i = 0; i < 44; i++) {
      const a = i * 2.4, d = (r + 18) * (.56 + .6 * sceneSeed(i));
      const x = d * cos(a), y = d * sin(a) * tilt;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x * 1.09, y * 1.09 - 4);
      ctx.lineWidth = .8 + 2 * sceneSeed(i + 20);
      ctx.stroke();
    }
  };
  if (!flying) {
    if (t > .75) {
      ctx.rotate(-roll * tau / 360);
      ctx.translate(0, 60 - 125 * move.y);
      burst((t - .75) * 4, id === "smash" ? 158 : 83, .18);
    } else {
      ctx.globalAlpha = move.lift * .85;
      const kick = id === "kick" || id === "flip";
      ctx.translate(0, kick ? 12 : -12);
      ctx.rotate((kick ? .84 : -.5) - (t - .36) * 4);
      for (let i = 0; i < 4; i++) arc(53 + i * 4, 1, -.8, 1.36 - i * .22, 2.7 - i * .6);
    }
    return;
  }

  const charge = ease(.28, .57, t) * (1 - ease(.57, .67, t));
  const age = (t - .58) / .37;
  ctx.globalAlpha = charge;
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4 + t * 5, d = 48 + ((1 - t) * 385 + sceneSeed(i) * 92) % 92;
    orb(cos(a) * d, sin(a) * d, 2 + sceneSeed(i) * 6);
  }
  if (id === "solar") {
    // The lead arm opens out to the left. Launch along the extended palm.
    ctx.translate(-49, -13);
    orb(0, 0, 49 * charge);
    if (age > 0) {
      ctx.globalAlpha = .39 * (1 - ease(.53, 1, age));
      for (let i = 0; i < 16; i++) {
        const u = Math.max(0, age - i * .018);
        orb(-216 * u, -23 * u, (32 - i * 1.75) * ease(0, .18, age));
      }
      burst(age, 81, .86);
    }
  } else if (id === "vortex") {
    ctx.globalAlpha = ease(.24, .42, t) * (1 - ease(.7, .93, t));
    for (let i = 0; i < 8; i++) {
      const u = (i / 8 + 2 * t) % 1;
      const r = 48 + u * 65;
      ctx.save();
      ctx.translate(0, 68 - u * 136);
      arc(r, .33, 26 * t + i, Math.PI * 1.4, 1 + u * 2);
      ctx.restore();
    }
  } else if (id === "comet") {
    ctx.globalAlpha = ease(.27, .43, t) * (1 - ease(.72, .94, t));
    for (const side of [-1, 1]) {
      for (let i = 0; i < 22; i++) {
        const u = t - i * .005;
        const a = u * tau * 2.2, r = 74 + 134 * ease(.58, .9, u);
        orb(side * r * cos(a), side * .52 * r * sin(a), 22 - i * .95);
      }
    }
  } else {
    orb(0, 0, 67 * charge);
    burst(age, 198, 1);
    burst(age - .13, 118, .86);
  }
}

export default function RobotEnergy({ frame, flying }: { frame: RefObject<MoveFrame | null>; flying: boolean }) {
  const { canvasRef } = useStudioLayer({ x: -280, y: -280, width: 560, height: 560 }, ctx => {
    if (frame.current) energy(ctx, frame.current, flying);
  }, String(flying), { maxWidth: 650 });
  return <canvas ref={canvasRef} className={styles.robotEnergy} aria-hidden="true" />;
}
