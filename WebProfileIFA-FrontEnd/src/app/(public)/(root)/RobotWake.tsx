import { useRef, useState, type RefObject } from "react";
import { sceneSeed, useStudioLayer } from "./studio-scene-layers";
import styles from "./WindowStudio.module.css";

type FlightPose = { x: number; y: number; bob: number; bank: number };
const plate = { x: 0, y: 0, width: 1672, height: 941 };
const visibleWidth = plate.width - 190;

// Bake soft, irregular density into one reusable sprite. Each eddy rotates and
// expands independently, so the smoke keeps its texture as it dissipates.
function smokeTexture() {
  const size = 96;
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = size;
  const ctx = sprite.getContext("2d")!;
  const pixels = ctx.createImageData(size, size);
  const noise = Float32Array.from({ length: 1024 }, (_, i) => sceneSeed(i));
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const sample = (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const u = smooth(x - ix), v = smooth(y - iy);
    const k = ix + iy * 32;
    return (noise[k] * (1 - u) + noise[k + 1] * u) * (1 - v)
      + (noise[k + 32] * (1 - u) + noise[k + 33] * u) * v;
  };
  for (let i = 0; i < size * size; i++) {
    const x = i % size / size, y = Math.floor(i / size) / size;
    const falloff = Math.max(0, 1 - 4 * ((x - .5) ** 2 + (y - .5) ** 2));
    const n = .52 * sample(x * 4, y * 4) + .31 * sample(x * 12, y * 12) + .17 * sample(x * 29, y * 29);
    pixels.data.set([212 + n * 43, 221 + n * 34, 231 + n * 24, 255 * falloff ** 1.6 * Math.max(0, 2 * n - .43)], i * 4);
  }
  ctx.putImageData(pixels, 0, 0);
  return sprite;
}

function createWake() {
  const smoke = smokeTexture();
  const dust: { x: number; y: number; vx: number; vy: number; age: number }[] = [];
  const puffs: { x: number; y: number; vx: number; vy: number; age: number; life: number; spin: number; ground: boolean }[] = [];
  let lastTime = -1, previousX = 0, previousY = 0, carry = 0;
  let speed = 0;
  return (ctx: CanvasRenderingContext2D, time: number, pose: FlightPose, flying: boolean) => {
    // Coordinates are relative to the feet at rest on the 1672 x 941 plate.
    const x = pose.x * visibleWidth - Math.sin(pose.bank * Math.PI / 180) * 79;
    const y = (pose.y + pose.bob) * plate.height;
    const dt = lastTime < 0 ? 0 : Math.min(.1, time - lastTime);
    lastTime = time;
    const vx = dt ? (x - previousX) / dt : 0;
    const vy = dt ? (y - previousY) / dt : 0;
    const thrust = flying || Math.abs(x) + Math.abs(y) > 1;
    const ground = Math.abs(x) < 104 && Math.abs(y) < 82;
    speed += (Math.min(1, Math.hypot(vx, vy) / 430) - speed) * (1 - Math.exp(-9 * dt));
    ctx.translate(plate.width * .464, plate.height * .7);

    const sweep = Math.min(160, Math.max(-160, vx * .23));
    if (thrust) {
      // Sample along the travelled segment so fast turns still leave a continuous trail.
      carry += dt * (ground ? 54 : 30 + 60 * speed);
      while (carry >= 1) {
        const fraction = Math.random();
        const side = Math.random() < .5 ? -1 : 1;
        if (ground) {
          dust.push({ x: x + side * 16, y: 0, vx: side * (80 + Math.random() * 300), vy: -40 - Math.random() * 120, age: 0 });
        }
        puffs.push({
          x: previousX + (x - previousX) * fraction + side * (12 + Math.random() * 23),
          y: ground ? Math.random() * 9 - 4 : previousY + (y - previousY) * fraction - Math.random() * 23,
          vx: ground ? side * (110 + Math.random() * 160) : -sweep * .53 + side * (16 + Math.random() * 48),
          vy: ground ? -Math.random() * 36 : 123 + Math.random() * 95 - vy * .1,
          age: 0, life: .82 + Math.random() * .65, spin: side * (1.3 + Math.random() * 2), ground,
        });
        carry--;
      }
    }
    previousX = x;
    previousY = y;

    if (thrust && Math.abs(x) < 122 && Math.abs(y) < 190) {
      const reach = (1 - Math.abs(x) / 122) * (1 - Math.abs(y) / 190);
      ctx.save();
      ctx.translate(x, 0);
      ctx.scale(1, .18);
      const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 150);
      light.addColorStop(0, "#40190699");
      light.addColorStop(.4, "#ffb445aa");
      light.addColorStop(1, "#ff8c1900");
      ctx.globalAlpha = reach;
      ctx.fillStyle = light;
      ctx.fillRect(-150, -150, 300, 300);
      ctx.restore();
    }

    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) {
        puffs.splice(i, 1);
        continue;
      }
      const drag = Math.exp(-1.55 * dt);
      p.vx *= drag;
      p.vy = p.vy * drag - dt * (p.ground ? 24 : 65);
      p.x += (p.vx + Math.sin(t * 6 + p.spin) * 22) * dt;
      p.y += p.vy * dt;
      const radius = 19 + 82 * t;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(1.15, p.ground ? .53 : 1);
      ctx.rotate(p.spin * (1 + t));
      ctx.globalAlpha = (p.ground ? .48 : .51) * Math.min(1, t * 9) * (1 - t) ** 1.8;
      ctx.drawImage(smoke, -radius, -radius, radius * 2, radius * 2);
      ctx.restore();
    }

    // Warm flecks catch the light before settling back on the tabletop.
    for (let i = dust.length - 1; i >= 0; i--) {
      const d = dust[i];
      d.age += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 490 * dt;
      if (d.y > 0) {
        dust.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = .85 * Math.max(0, 1 - d.age * 1.8);
      ctx.fillStyle = "#ffdc8f";
      ctx.fillRect(d.x, d.y, Math.sign(d.vx) * 3.5, 1.8);
    }
    if (!thrust) return puffs.length > 0 || dust.length > 0;
    // Thin strands bend away from the direction of travel and fan out at the desk.
    ctx.translate(x, ground ? 0 : y);
    if (!ground) {
      ctx.save();
      ctx.transform(1, 0, -sweep / 140, 1, 0, 0);
      ctx.globalAlpha = .6;
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 70);
      glow.addColorStop(0, "#fff0b5");
      glow.addColorStop(.4, "#ffb64ca8");
      glow.addColorStop(1, "#ffab4000");
      ctx.fillStyle = glow;
      ctx.fillRect(-70, -58, 140, 128);
      ctx.restore();
    }
    ctx.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const phase = (time * (1.05 + sceneSeed(i) * .6) + i * .382) % 1;
      const side = i % 2 ? 1 : -1;
      const length = 70 + sceneSeed(i + 9) * 52;
      ctx.beginPath();
      for (let j = 0; j <= 10; j++) {
        const t = phase * .67 + j * .033;
        const curl = Math.sin(t * 6 + time * 3 + i);
        const sx = side * (19 + t * (ground ? 154 : 41) + curl * 8) - sweep * t * t;
        const sy = ground ? -3 - 21 * t * t + curl * 5 : -17 + length * t - Math.max(0, vy * .14) * t;
        ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = i % 3 ? "#f4faff" : "#ffdf9a";
      ctx.lineWidth = 1.1 + sceneSeed(i) * 1.3;
      ctx.globalAlpha = Math.sin(phase * Math.PI) * (.26 + speed * .29);
      ctx.stroke();
    }
    return true;
  };
}

export default function RobotWake({ pose, flying }: { pose: RefObject<FlightPose>; flying: boolean }) {
  const [settled, setSettled] = useState(false);
  if (flying && settled) setSettled(false);
  const paint = useRef<ReturnType<typeof createWake> | null>(null);
  const { canvasRef } = useStudioLayer(plate, (ctx, elapsed) => {
    if (settled) return;
    paint.current ??= createWake();
    if (!paint.current(ctx, elapsed, pose.current, flying)) setSettled(true);
  }, String(flying), { maxWidth: 1280, animated: !settled });
  return <canvas ref={canvasRef} className={styles.robotWake} aria-hidden="true" />;
}
