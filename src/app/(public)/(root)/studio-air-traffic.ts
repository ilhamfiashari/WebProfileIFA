import type { WeatherScene } from "@/lib/local-weather";
import type { SolarPhase } from "@/lib/solar-phase";

const WINDOW_LEFT = 382;
const WINDOW_RIGHT = 1340;
const FRAME_CLEARANCE = 26;
const LAP_SECONDS = 54;

// Spaced departures keep at least two airliners between the window jambs.
const ROUTES = [
  { offset: .16, direction: 1, height: 47, drift: 10, size: 1.12 },
  { offset: .49, direction: -1, height: 105, drift: 15, size: .88 },
  { offset: .79, direction: 1, height: 73, drift: -12, size: .73 },
] as const;

// Side view of a twin-engine airliner with the nearer wing seen from below.
let shape: ReturnType<typeof makeAirliner> | undefined;
function makeAirliner() {
  return {
    farWing: new Path2D("M3 -1 L-8 -10 L-12 -11 L-8 -1 Z"),
    tail: new Path2D("M-10 -1 L-15 -8 L-18 -8 L-16 -1 Z M-10 0 L-17 4 L-21 4 L-17 0 Z"),
    body: new Path2D("M-19 -.7 Q-16 -2 9 -2 Q16 -2 20 0 Q20 1 15 1.8 L-9 1.7 Q-16 1.5 -19 -.7 Z"),
    nearWing: new Path2D("M5 0 L-7 9 L-14 11 L-8 4 L-4 .8 Z"),
    cockpit: new Path2D("M12 -1.65 Q16 -1.4 17 -.7 L13.5 -.6 Z"),
  };
}

function light(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, glow: string) {
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/** Paint the air traffic into the sky buffer so the roofline can occlude it. */
export function drawStudioAirTraffic(ctx: CanvasRenderingContext2D, time: number, phase: SolarPhase, weather: WeatherScene) {
  const airliner = shape ??= makeAirliner();
  const night = phase === "night" || phase === "dusk";
  const haze = weather === "fog" || weather === "storm" ? .58 : .92;
  const span = WINDOW_RIGHT - WINDOW_LEFT + 2 * FRAME_CLEARANCE;
  let visible = 0;

  for (const [index, route] of ROUTES.entries()) {
    const progress = (route.offset + time / LAP_SECONDS) % 1;
    const bend = Math.sin(progress * Math.PI * 2);
    const distance = span * progress + bend * (index + 1) * 4;
    const x = route.direction === 1 ? WINDOW_LEFT - FRAME_CLEARANCE + distance : WINDOW_RIGHT + FRAME_CLEARANCE - distance;
    const y = route.height + bend * route.drift;
    const scale = route.size * (1 + Math.sin(progress * Math.PI) * .09);
    if (x > WINDOW_LEFT + 4 && x < WINDOW_RIGHT - 4) visible++;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(route.direction * scale, scale);
    ctx.rotate(Math.cos(progress * Math.PI * 2) * .08);
    ctx.globalAlpha = haze;
    ctx.fillStyle = night ? "#70889a" : "#bdccda";
    ctx.fill(airliner.farWing);
    ctx.fillStyle = night ? "#635e78" : "#70829a";
    ctx.fill(airliner.tail);
    ctx.fillStyle = night ? "#a4b8c9" : "#f2f6fa";
    ctx.fill(airliner.body);
    ctx.strokeStyle = night ? "#45586b" : "#71869a";
    ctx.lineWidth = .65;
    ctx.stroke(airliner.body);
    ctx.fillStyle = night ? "#71879b" : "#bacbda";
    ctx.fill(airliner.nearWing);

    ctx.fillStyle = night ? "#526779" : "#909fae";
    ctx.beginPath();
    ctx.ellipse(-.3, 3.7, 3.1, 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#354c60";
    ctx.fill(airliner.cockpit);

    if (night) {
      const wing = route.direction === 1 ? ["#ffa391", "#ff53563d"] : ["#adf9db", "#57edb240"];
      light(ctx, -13, 10, 1.05, wing[0], wing[1]);
      light(ctx, 13.2, 1.1, .95, "#f4f8ff", "#c6e4ff37");
      if ((time + index * .87) % 2.7 < .15) light(ctx, -18, -.7, 1.17, "#eefaff", "#d6e8ff44");
    }
    ctx.restore();
  }
  return visible;
}
