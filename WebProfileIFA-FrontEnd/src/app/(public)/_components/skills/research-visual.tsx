import { useEffect, useRef } from "react";
import { useTheme } from "../common/theme-provider";
import { drawResearchArt, type Scene } from "./research-art";

export default function ResearchVisual({ scene, animate = false, paused }: {
  scene: Scene;
  animate?: boolean;
  paused: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const view = useRef({ x: 0, y: 0 });
  const { resolvedTheme } = useTheme();
  const dark = scene !== "wave" || ["dark", "cyberpunk", "aurora", "synthwave"].includes(resolvedTheme);

  useEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext("2d");
    if (!element || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const target = element.closest<HTMLElement>("article, header") ?? element;
    let visible = false;
    let frame = 0;
    let last = 0;
    const orbit = view.current;
    let aimX = 0, aimY = 0;
    let active = animate;

    const render = () => drawResearchArt(ctx, scene, elapsed.current, dark, orbit.x, orbit.y);
    const tick = (now: number) => {
      // Keep an ambient cadence in the grid. Only the inspected scene needs
      // full motion, and no scene advances while hidden or paused.
      if (now - last >= (active ? 32 : 70)) {
        const dt = Math.min(now - last, 120) / 1000;
        elapsed.current += dt * (active ? 1 : 0.68);
        const follow = 1 - Math.exp(-dt * 7);
        orbit.x += (aimX - orbit.x) * follow;
        orbit.y += (aimY - orbit.y) * follow;
        last = now;
        render();
      }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      if (!visible || document.hidden) return;
      const width = Math.min(1600, Math.round(element.clientWidth * Math.min(devicePixelRatio, 2)));
      if (width && element.width !== width) {
        element.width = width;
        element.height = Math.round(width / 2);
      }
      ctx.setTransform(element.width / 600, 0, 0, element.height / 300, element.width / 2, element.height / 2);
      render();
      if (!paused && !reduced.matches) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    const move = (event: PointerEvent) => {
      if (paused || reduced.matches || (event.pointerType === "touch" && !animate)) return;
      const bounds = element.getBoundingClientRect();
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      aimX = clamp((event.clientX - bounds.left) / bounds.width * 2 - 1);
      aimY = clamp((event.clientY - bounds.top) / bounds.height * 2 - 1);
      active = true;
    };
    const rest = () => { aimX = aimY = 0; active = animate; };
    const focus = () => { active = true; };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    const size = new ResizeObserver(sync);
    observer.observe(element);
    size.observe(element);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerleave", rest);
    target.addEventListener("focusin", focus);
    target.addEventListener("focusout", rest);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      size.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerleave", rest);
      target.removeEventListener("focusin", focus);
      target.removeEventListener("focusout", rest);
    };
  }, [animate, scene, dark, paused]);

  return <canvas aria-hidden="true" ref={canvas} width="600" height="300" data-art={scene} />;
}
