"use client";

import { useContext, useEffect, useRef, type RefObject } from "react";
import { StudioClockContext } from "./studio-scene-layers";

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Flight coordinates are fractions of the full panorama. Translate independently
 * of the GSAP transforms on the articulated robot so waving still works. */
export function useRobotFlight(
  ref: RefObject<HTMLButtonElement | null>, enabled: boolean, flying: boolean, follow: boolean,
) {
  const clock = useContext(StudioClockContext);
  const position = useRef({ x: 0, y: 0, bank: 0 });
  useEffect(() => {
    const robot = ref.current;
    const scene = robot?.parentElement;
    const viewport = scene?.closest<HTMLElement>("[data-studio-viewport]");
    if (!robot || !scene || !viewport || !clock) return;
    const pose = position.current;
    if (!enabled) {
      pose.x = pose.y = pose.bank = 0;
      robot.style.removeProperty("translate");
      robot.style.removeProperty("rotate");
      return;
    }

    let width = 0, height = 0, homeX = 0, homeY = 0, crop = 0, padX = 0, padY = 0;
    let targetX = 0, targetY = flying ? -0.27 : 0;
    const resize = () => {
      const rect = scene.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      if (!width || !height) return;
      homeX = (robot.offsetLeft + robot.offsetWidth / 2) / width;
      homeY = (robot.offsetTop + robot.offsetHeight / 2) / height;
      crop = (viewport.getBoundingClientRect().left - rect.left) / width;
      padX = robot.offsetWidth * 0.63 / width;
      padY = robot.offsetHeight * 0.72 / height;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(viewport);
    resize();

    const point = (event: MouseEvent) => {
      if (!clock.isRunning || !width || !height || !(event.target instanceof Element)) return;
      if (event.target.closest("[data-ui], [data-studio-drone], dialog") ||
          scene.querySelector('[data-studio-drone][data-selected="true"]')) return;
      // Hold still under the pointer to make landing by click easy.
      if (robot.contains(event.target)) return;
      const rect = scene.getBoundingClientRect();
      const overControl = event.target.closest("button, a, input, select");
      targetX = (event.clientX - rect.left) / width - homeX;
      targetY = (event.clientY - rect.top) / height - homeY - (overControl ? padY : 0);
    };
    const move = (event: PointerEvent) => {
      if (follow && event.pointerType === "mouse" && event.buttons === 0) point(event);
    };
    const click = (event: MouseEvent) => {
      if (event.target instanceof Element && !event.target.closest("button, a, input, select, label")) point(event);
    };
    if (flying) {
      scene.addEventListener("pointermove", move);
      scene.addEventListener("click", click);
    }
    const remove = clock.add(21, ({ dt, elapsed }) => {
      if (!width || !height || !dt) return;
      const dx = clamp(homeX + targetX, crop + padX, 1 - padX) - homeX - pose.x;
      const bob = flying ? 0.008 * Math.sin(elapsed * 3.2) : 0;
      const dy = clamp(homeY + targetY, padY, 1 - padY) - homeY - pose.y + bob;
      const ease = 1 - Math.exp(-6.5 * dt);
      pose.x += dx * ease;
      pose.y += dy * ease;
      pose.bank += (clamp(dx * 70, -12, 12) - pose.bank) * ease;
      if (!flying && Math.abs(pose.x) + Math.abs(pose.y) < 0.0005) {
        pose.x = pose.y = pose.bank = 0;
        robot.style.removeProperty("translate");
        robot.style.removeProperty("rotate");
        remove();
        return;
      }
      robot.style.translate = (pose.x * width).toFixed(2) + "px " + (pose.y * height).toFixed(2) + "px";
      robot.style.rotate = pose.bank.toFixed(2) + "deg";
    }, { everyVsync: true });
    return () => {
      observer.disconnect();
      remove();
      scene.removeEventListener("pointermove", move);
      scene.removeEventListener("click", click);
    };
  }, [clock, enabled, flying, follow, ref]);
}
