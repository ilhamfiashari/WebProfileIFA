"use client";

import { useContext, useEffect, useRef, type RefObject } from "react";
import { StudioClockContext } from "./studio-scene-layers";

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
// Window waypoints in visible viewport fractions, above the desk controls.
const patrol = [[.28, .24], [.43, .46], [.74, .47], [.79, .24], [.72, .48], [.42, .45], [.41, .21]];

export function useRobotFlight(
  ref: RefObject<HTMLButtonElement | null>, enabled: boolean, flying: boolean, automatic: boolean,
) {
  const clock = useContext(StudioClockContext);
  const position = useRef({ x: 0, y: 0, bank: 0, bob: 0 });
  useEffect(() => {
    const robot = ref.current;
    const scene = robot?.parentElement;
    const viewport = scene?.closest<HTMLElement>("[data-studio-viewport]");
    if (!robot || !scene || !viewport || !clock) return;
    const pose = position.current;
    const reset = () => {
      pose.x = pose.y = pose.bank = pose.bob = 0;
      robot.style.removeProperty("translate");
      robot.style.removeProperty("rotate");
      robot.style.removeProperty("--bank");
    };
    if (!enabled) {
      reset();
      return;
    }

    let width = 0, height = 0, homeX = 0, homeY = 0, padX = 0, padY = 0;
    const resize = () => {
      const rect = viewport.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      if (!width || !height) return;
      homeX = (scene.getBoundingClientRect().left - rect.left + robot.offsetLeft + robot.offsetWidth / 2) / width;
      homeY = (robot.offsetTop + robot.offsetHeight / 2) / height;
      padX = robot.offsetWidth * .72 / width;
      padY = robot.offsetHeight * .72 / height;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(viewport);
    resize();

    // Each leg starts from the current position, including when a click redirects it.
    let startX = pose.x, startY = pose.y, endX = 0, endY = flying ? -.28 : 0;
    let time = 0, duration = 1.05, dwell = .9, arc = 0, waypoint = 0;
    const aim = (x: number, y: number, directed: boolean) => {
      startX = pose.x;
      startY = pose.y;
      endX = clamp(x, padX, 1 - padX) - homeX;
      endY = clamp(y, padY, 1 - padY) - homeY;
      const distance = Math.hypot(endX - startX, (endY - startY) * height / width);
      duration = directed ? Math.min(1.35, .55 + distance * 1.15) : 1.65 + distance * 3;
      dwell = directed ? 4 : 1.1 + Math.random() * 1.3;
      arc = Math.min(.085, distance * .32, Math.max(0, homeY + Math.min(startY, endY) - padY));
      // Sample the drone once per leg. Bend the route without moving the requested endpoint.
      const drone = scene.querySelector("[data-studio-drone] button[aria-expanded]")?.getBoundingClientRect();
      if (drone && Math.abs(endX - startX) > .1) {
        const frame = viewport.getBoundingClientRect();
        const droneX = (drone.left + drone.width / 2 - frame.left) / width;
        const crossing = (droneX - homeX - startX) / (endX - startX);
        if (crossing > 0 && crossing < 1) {
          const bend = Math.sin(Math.PI * crossing);
          const lineY = homeY + startY + (endY - startY) * crossing;
          const above = (drone.top - frame.top) / height - padY;
          const below = (drone.bottom - frame.top) / height + padY + .035;
          const routeY = lineY - arc * bend;
          if (routeY > above && routeY < below) {
            const room = 1 - padY - homeY - Math.max(startY, endY);
            arc = Math.max(-room, -.26, (lineY - below) / bend);
          }
        }
      }
      time = 0;
    };
    const click = (event: MouseEvent) => {
      if (!clock.isRunning || !width || !height || event.defaultPrevented || !(event.target instanceof Element)) return;
      if (event.target.closest("button, a, input, select, label, [data-ui], [data-studio-drone], dialog") ||
          scene.querySelector('[data-studio-drone][data-selected="true"]')) return;
      const rect = viewport.getBoundingClientRect();
      aim((event.clientX - rect.left) / width, (event.clientY - rect.top) / height, true);
    };
    if (flying) scene.addEventListener("click", click);
    const remove = clock.add(21, ({ dt, elapsed }) => {
      if (!width || !height || !dt) return;
      time += dt;
      if (automatic && flying && time >= duration + dwell) {
        const [x, y] = patrol[waypoint];
        waypoint = (waypoint + 1) % patrol.length;
        aim(x, y, false);
      }
      const t = Math.min(1, time / duration);
      if (!flying && t === 1) {
        reset();
        remove();
        return;
      }
      const ease = t * t * (3 - 2 * t);
      const velocity = (endX - startX) * 6 * t * (1 - t) / duration;
      pose.bob = flying ? .011 * Math.sin(elapsed * 2.65) * Math.min(1, time * 2 + Math.hypot(startX, startY) * 6) : 0;
      pose.x = startX + (endX - startX) * ease;
      pose.y = startY + (endY - startY) * ease - arc * Math.sin(Math.PI * ease);
      const tilt = clamp(velocity * 47, -14, 14) + (flying ? 1.6 * Math.sin(elapsed * 1.7) : 0);
      pose.bank += (tilt - pose.bank) * (1 - Math.exp(-6 * dt));
      robot.style.translate = (pose.x * width).toFixed(2) + "px " + ((pose.y + pose.bob) * height).toFixed(2) + "px";
      robot.style.rotate = pose.bank.toFixed(2) + "deg";
      robot.style.setProperty("--bank", pose.bank.toFixed(2) + "deg");
    }, { everyVsync: true });
    return () => {
      observer.disconnect();
      remove();
      scene.removeEventListener("click", click);
    };
  }, [clock, enabled, flying, automatic, ref]);
  return position;
}
