import type { SolarPhase } from "@/lib/solar-phase";

/** Distant envelope with curved fabric seams, suspension lines and a lit basket. */
export function drawStudioBalloon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  time: number,
  phase: SolarPhase,
) {
  const night = phase === "night" || phase === "dusk";
  const burner = Math.max(0, Math.sin(time * 0.61)) ** 7;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(Math.sin(time * 0.34) * 0.045);

  const fabric = ctx.createLinearGradient(-22, -14, 22, 19);
  fabric.addColorStop(0, night ? "#252a49" : "#50788a");
  fabric.addColorStop(.39, night ? "#58667f" : "#cad8db");
  fabric.addColorStop(.64, night ? "#374a68" : "#7ba0b0");
  fabric.addColorStop(1, night ? "#1b253e" : "#305167");
  ctx.beginPath();
  ctx.moveTo(0, -25);
  ctx.bezierCurveTo(19, -25, 25, -13, 21, 1);
  ctx.bezierCurveTo(18, 10, 9, 16, 5, 24);
  ctx.lineTo(-5, 24);
  ctx.bezierCurveTo(-9, 16, -18, 10, -21, 1);
  ctx.bezierCurveTo(-25, -13, -19, -25, 0, -25);
  ctx.closePath();
  ctx.fillStyle = fabric;
  ctx.fill();

  for (const panel of [-1, -.52, .52, 1]) {
    ctx.beginPath();
    ctx.moveTo(panel * 5, -24.4);
    ctx.bezierCurveTo(panel * 20, -14, panel * 16, 9, panel * 3, 22.6);
    ctx.lineWidth = night ? .85 : .8;
    ctx.strokeStyle = night ? "#72d8df80" : "#26485d75";
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-19, 6);
  ctx.quadraticCurveTo(1, 11, 19, 6);
  ctx.lineWidth = 1.45;
  ctx.strokeStyle = night ? "#7ddbec" : "#dfb58c";
  ctx.stroke();

  ctx.strokeStyle = night ? "#99a8b5" : "#39434a";
  ctx.lineWidth = .8;
  ctx.beginPath();
  ctx.moveTo(-5, 24); ctx.lineTo(-4, 34);
  ctx.moveTo(5, 24); ctx.lineTo(4, 34);
  ctx.stroke();
  if (burner > .05) {
    const flame = ctx.createRadialGradient(0, 29, .6, 0, 29, 6);
    flame.addColorStop(0, night ? "#ffe4a7e8" : "#ffdc9acb");
    flame.addColorStop(1, "#ef9f4800");
    ctx.save();
    ctx.globalAlpha *= burner;
    ctx.fillStyle = flame;
    ctx.fillRect(-6, 23, 12, 12);
    ctx.restore();
  }
  ctx.fillStyle = night ? "#603c30" : "#8a634c";
  ctx.beginPath();
  ctx.moveTo(-5.4, 33); ctx.lineTo(5.4, 33); ctx.lineTo(4.7, 39); ctx.lineTo(-4.7, 39);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = night ? "#d2a279" : "#c5a08a";
  ctx.fillRect(-5.4, 33, 10.8, 1.2);
  ctx.restore();
}
