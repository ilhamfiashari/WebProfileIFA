"use client";

import { layerStyle, sceneSeed, useStudioLayer, type LayerProps } from "./studio-scene-layers";
import { panoramaEnv } from "./panorama-store";
import styles from "./WindowStudio.module.css";

const TRAFFIC_VIEW = { x: 382, y: 290, width: 958, height: 260 };
// Road centre lines measured on the plate: [x, y, size of one world unit there].
// `hidden` lists the x ranges where a building or sign stands in front of the road.
type Road = { points: [number, number, number][]; hidden: [number, number][]; speed: number; perLane: number; lanes: number };
const ROADS: Road[] = [
  // Arched bridge and the elevated highway it becomes, far left to near right.
  { points: [[440, 305, .42], [560, 306, .45], [650, 307.5, .5], [742, 311, .56], [794, 321.5, .62], [852, 330, .7], [910, 338.5, .78], [940, 341, .82], [970, 344.5, .86], [1028, 352, .95], [1100, 360, 1.08], [1200, 378, 1.3], [1340, 406, 1.62]], hidden: [[515, 534], [583, 628], [938, 970], [1030, 1099]], speed: 13, perLane: 17, lanes: 2 },
  // Avenue at the lower left, leaving behind the plant.
  { points: [[382, 415, 1.5], [425, 423, 1.6], [465, 431, 1.7], [500, 447, 1.9]], hidden: [], speed: 9, perLane: 4, lanes: 2 },
  // Riverside road on the near bank.
  { points: [[806, 478, 1.9], [850, 505, 2.1], [900, 520, 2.4], [985, 541, 2.8]], hidden: [], speed: 8, perLane: 3, lanes: 1 },
];
type Path = Road & { reach: number[]; total: number };
const PATHS: Path[] = ROADS.map(road => {
  const reach = [0];
  for (let i = 1; i < road.points.length; i++) {
    const [x0, y0, s0] = road.points[i - 1], [x1, y1, s1] = road.points[i];
    reach.push(reach[i - 1] + Math.hypot(x1 - x0, y1 - y0) / ((s0 + s1) / 2));
  }
  return { ...road, reach, total: reach[reach.length - 1] };
});
const PAINT = ["#e9ebee", "#c3c8ce", "#3a3f47", "#20242b", "#8b929b", "#9a2f2a", "#27456b"];
// The girder bridge has no road traffic in any plate: it carries the railway.
const TRACK = { from: 629, to: 903, y: (x: number) => 341.4 - (x - 627) * .0085 };
const CAR = 12.5, COUPLING = 1, CARS = 6, TRAIN_SPEED = 17, TRAIN_CYCLE = 66;

let glows: Record<"head" | "tail" | "cabin", HTMLCanvasElement> | null = null;
function glowSprites() {
  const make = (inner: string, outer: string) => {
    const sprite = document.createElement("canvas"); sprite.width = sprite.height = 32;
    const ctx = sprite.getContext("2d")!, gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, inner); gradient.addColorStop(.22, outer); gradient.addColorStop(1, `${outer.slice(0, 7)}00`);
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 32, 32); return sprite;
  };
  return glows ??= { head: make("#fff6e0", "#ffd9a070"), tail: make("#ff6a55", "#e0281e70"), cabin: make("#ffe0b0", "#ffb96450") };
}

/** Cars on the photographed roads and a train on the rail bridge, in the plate's own perspective. */
export function StudioTraffic({ phase, scene }: LayerProps) {
  const { canvasRef } = useStudioLayer(TRAFFIC_VIEW, (ctx, time, canvas, report) => {
    const lamps = Math.max(0, Math.min(1, (panoramaEnv.darkness - .2) / .45)), wet = panoramaEnv.wet, sprites = glowSprites();
    let drawn = 0;
    PATHS.forEach((road, roadIndex) => {
      for (let lane = 0; lane < road.lanes * 2; lane++) {
        // Left-hand traffic seen from the near side: the far lanes come toward the window.
        const toward = lane < road.lanes, direction = toward ? 1 : -1, slot = toward ? lane : lane - road.lanes;
        for (let car = 0; car < road.perLane; car++) {
          const id = roadIndex * 1000 + lane * 100 + car, pace = road.speed * (.86 + sceneSeed(id + 5) * .3);
          // Uneven gaps: cars bunch and leave stretches of empty road.
          const start = (car + sceneSeed(id) * 1.7) / road.perLane * road.total;
          const travelled = (((start + direction * pace * time) % road.total) + road.total) % road.total;
          let segment = 1;
          while (segment < road.reach.length - 1 && road.reach[segment] < travelled) segment++;
          const [x0, y0, s0] = road.points[segment - 1], [x1, y1, s1] = road.points[segment];
          const t = (travelled - road.reach[segment - 1]) / (road.reach[segment] - road.reach[segment - 1]);
          const size = s0 + (s1 - s0) * t, length = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / length, uy = (y1 - y0) / length;
          const side = -direction * (.95 + slot * 1.35) * size, x = x0 + (x1 - x0) * t - uy * side, y = y0 + (y1 - y0) * t + ux * side;
          if (road.hidden.some(([from, to]) => x > from && x < to)) continue;
          drawn++;
          if (lamps < 1) {
            ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = (1 - lamps * .75) * .9;
            ctx.strokeStyle = PAINT[Math.floor(sceneSeed(id + 9) * PAINT.length)]; ctx.lineWidth = 1.25 * size;
            ctx.beginPath(); ctx.moveTo(x - ux * 1.3 * size, y - uy * 1.3 * size); ctx.lineTo(x + ux * 1.3 * size, y + uy * 1.3 * size); ctx.stroke();
          }
          if (lamps > 0) {
            ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = lamps * (.55 + sceneSeed(id + 3) * .45);
            const halo = (toward ? 6.4 : 5) * size * (1 + wet * .7), lx = x + ux * direction * 1.3 * size, ly = y + uy * direction * 1.3 * size;
            ctx.drawImage(toward ? sprites.head : sprites.tail, lx - halo / 2, ly - halo / 2, halo, halo);
            if (wet) {
              // A wet deck returns each lamp as a short streak straight below it.
              ctx.globalAlpha *= wet * .45; ctx.drawImage(toward ? sprites.head : sprites.tail, lx - halo * .3, ly, halo * .6, halo * 1.9);
            }
          }
        }
      }
    });
    // The train crosses left to right, then returns; between passes the bridge is empty.
    const phaseTime = time % TRAIN_CYCLE, forward = phaseTime < TRAIN_CYCLE / 2, run = forward ? phaseTime : phaseTime - TRAIN_CYCLE / 2;
    const head = forward ? TRACK.from - 20 + run * TRAIN_SPEED : TRACK.to + 20 - run * TRAIN_SPEED, heading = forward ? 1 : -1;
    const tail = head - heading * (CARS * (CAR + COUPLING));
    if (Math.max(head, tail) > TRACK.from && Math.min(head, tail) < TRACK.to) {
      ctx.save(); ctx.beginPath(); ctx.rect(TRACK.from, 328, TRACK.to - TRACK.from, 30); ctx.clip();
      for (let car = 0; car < CARS; car++) {
        const front = head - heading * car * (CAR + COUPLING), left = Math.min(front, front - heading * CAR), y = TRACK.y(left + CAR / 2);
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
        ctx.fillStyle = lamps > .5 ? "#161b26" : "#c5ccd3"; ctx.fillRect(left, y - 4, CAR, 4);
        ctx.fillStyle = lamps > .5 ? "#2b3444" : "#eef1f3"; ctx.fillRect(left, y - 4, CAR, .7);
        // Six windows a car; a few seats are dark, so the strip is not one solid bar.
        for (let pane = 0; pane < 6; pane++) {
          const bright = sceneSeed(car * 17 + pane * 5 + 2);
          ctx.fillStyle = lamps > .5 ? "#ffdcae" : "#2f3d4b"; ctx.globalAlpha = lamps > .5 ? (bright > .82 ? .25 : .65 + bright * .3) : .8;
          ctx.fillRect(left + 1 + pane * 1.8, y - 2.9, 1.25, 1.15);
        }
        if (lamps > 0) {
          ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = lamps * .3;
          ctx.drawImage(sprites.cabin, left - 2, y - 6.8, CAR + 4, 9);
          // The lit cars brush the river under the bridge with a faint moving glow.
          ctx.globalAlpha = lamps * .13; ctx.drawImage(sprites.cabin, left - 3, y + 3, CAR + 6, 13);
        }
      }
      if (lamps > 0) {
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = lamps;
        ctx.drawImage(sprites.head, head - 4.5, TRACK.y(head) - 6.4, 9, 9);
        ctx.globalAlpha = lamps * .8; ctx.drawImage(sprites.tail, tail - 2.5, TRACK.y(tail) - 4.6, 5, 5);
      }
      ctx.restore();
    }
    if (report) { canvas.dataset.vehicles = String(drawn); canvas.dataset.trainHead = head.toFixed(1); canvas.dataset.trainDirection = forward ? "east" : "west"; }
  }, `${phase}|${scene}`, { maxWidth: 1440 });
  return <canvas ref={canvasRef} className={styles.outdoorObject} style={layerStyle(TRAFFIC_VIEW)} data-scene-object="traffic" aria-hidden="true" />;
}
