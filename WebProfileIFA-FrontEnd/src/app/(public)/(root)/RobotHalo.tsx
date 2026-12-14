import type { RefObject } from "react";
import { sceneSeed, useStudioLayer } from "./studio-scene-layers";
import styles from "./WindowStudio.module.css";

const turn = Math.PI * 2;
const sparks = Array.from({ length: 54 }, (_, i) => ({
  angle: i * 2.4, offset: sceneSeed(i), speed: .45 + sceneSeed(i + 87) * .85,
}));

function drawHalo(ctx: CanvasRenderingContext2D, time: number) {
  ctx.save();
  ctx.translate(50, 57);
  const glow = ctx.createRadialGradient(0, 0, 16, 0, 0, 90);
  glow.addColorStop(0, "#ffce6499");
  glow.addColorStop(.56, "#f474184a");
  glow.addColorStop(.61, "#ff982689");
  glow.addColorStop(1, "#ed480000");
  ctx.fillStyle = glow;
  ctx.fillRect(-90, -90, 180, 180);
  ctx.globalCompositeOperation = "lighter";
  const ring = (r: number, width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, turn);
    ctx.stroke();
  };
  ctx.rotate(time * .32);
  ring(61, 3, "#f4471470");
  ring(61, 1.2, "#ffe699");
  ring(51, 1, "#ffa632");
  ctx.setLineDash([1.3, 2.5]);
  ring(58, 2.8, "#ffbf5199");
  ctx.setLineDash([14, 10, 4, 6]);
  ring(65, 1.65, "#ffad48");
  ctx.setLineDash([]);
  ctx.rotate(-time * .82);
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = "#ffb545cb";
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    ctx.moveTo(0, -56);
    ctx.lineTo(39.6, -39.6);
    ctx.lineTo(39.6, 39.6);
    ctx.moveTo(-4, -63);
    ctx.lineTo(0, -70);
    ctx.lineTo(4, -63);
    ctx.rotate(turn / 8);
  }
  ctx.stroke();
  for (const spark of sparks) {
    const age = (time * spark.speed + spark.offset) % 1;
    const a = spark.angle + age * .22;
    const r = 61 + age * (15 + 19 * spark.offset);
    const x = Math.cos(a) * r, y = Math.sin(a) * r + 16 * age * age;
    ctx.globalAlpha = Math.sin(age * Math.PI);
    ctx.strokeStyle = spark.speed > .9 ? "#fff2bc" : "#ff8a24";
    ctx.lineWidth = 1 + spark.offset;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - Math.cos(a + .6) * 5, y - Math.sin(a + .6) * 5 - age * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// A fixed collar anchors the fabric. The trailing edge lags behind turns.
function drawCloak(ctx: CanvasRenderingContext2D, time: number, bank: number) {
  const drift = -bank * 2.7 + 6 * Math.sin(time * 2.6);
  const hem = 103 + 5 * Math.sin(time * 3.2);
  const silk = ctx.createLinearGradient(24, 38, 80 + drift, hem);
  silk.addColorStop(0, "#ed5053");
  silk.addColorStop(.34, "#871731");
  silk.addColorStop(.7, "#460a21");
  silk.addColorStop(1, "#b51f3a");
  ctx.fillStyle = silk;
  ctx.strokeStyle = "#f2aa53";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(31, 38);
  ctx.bezierCurveTo(13, 45, 26 + drift, 73, -9 + drift, hem);
  ctx.bezierCurveTo(20 + drift, hem - 11, 30 + drift, hem + 17, 55 + drift, hem + 6);
  ctx.bezierCurveTo(85 + drift, hem - 7, 90 + drift, hem + 4, 114 + drift, hem - 12);
  ctx.bezierCurveTo(87 + drift, 74, 94, 52, 74, 38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#41081dba";
  ctx.beginPath();
  ctx.moveTo(36, 45);
  ctx.quadraticCurveTo(38 + drift, 89, 6 + drift, hem - 5);
  ctx.quadraticCurveTo(25 + drift, 77, 36, 45);
  ctx.moveTo(71, 42);
  ctx.quadraticCurveTo(65 + drift, 82, 98 + drift, hem - 11);
  ctx.quadraticCurveTo(80 + drift, 75, 71, 42);
  ctx.fill();
}

export default function RobotHalo({ pose, flying }: { pose: RefObject<{ bank: number }>; flying: boolean }) {
  const { canvasRef } = useStudioLayer({ x: -100, y: -86.5, width: 300, height: 300 }, (ctx, time) => {
    if (flying) drawHalo(ctx, time);
    drawCloak(ctx, flying ? time : 0, pose.current.bank);
  }, String(flying), { animated: flying, maxWidth: 540 });
  return <canvas ref={canvasRef} className={styles.robotAura} aria-hidden="true" />;
}
