"use client";

import { useEffect, useRef } from "react";
import styles from "./About.module.css";

const routes = [
  "M0 80 54 26h146l31 31",
  "M278 47h108l55 55 23 42v84",
  "M0 400l28 28v65l73 73h212l56-56",
  "M48 556h255l51-51 79-79",
];

/** Light travels along the existing perimeter, never across the profile copy. */
export function ProfileCircuit() {
  const root = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = root.current;
    if (!svg) return;
    const paths = [...svg.querySelectorAll<SVGPathElement>("[data-circuit-route]")];
    const lights = [...svg.querySelectorAll<SVGGElement>("[data-circuit-light]")];
    const lengths = paths.map((path) => path.getTotalLength());
    const hero = svg.closest("section");
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false, frame = 0, previous = 0, elapsed = 0;
    const draw = (now: number) => {
      const paused = hero?.querySelector('[data-user-paused="true"]');
      if (!paused) {
        elapsed += previous ? Math.min(0.08, (now - previous) / 1000) : 0;
        lights.forEach((light, i) => {
          const phase = (elapsed / (7 + i * 1.3) + i * 0.27) % 1;
          const distance = phase * lengths[i];
          const point = paths[i].getPointAtLength(distance);
          light.setAttribute("transform", `translate(${point.x} ${point.y})`);
          const trail = [24, 18, 12, 6, 0].map((behind, j) => {
            const tail = paths[i].getPointAtLength(Math.max(0, distance - behind));
            return `${j ? "L" : "M"}${tail.x - point.x} ${tail.y - point.y}`;
          }).join(" ");
          light.querySelector("path")?.setAttribute("d", trail);
        });
      }
      previous = now;
      frame = requestAnimationFrame(draw);
    };
    const update = () => {
      cancelAnimationFrame(frame);
      previous = 0;
      const running = visible && !document.hidden && !media.matches;
      svg.parentElement!.dataset.circuitRunning = String(running);
      if (running) frame = requestAnimationFrame(draw);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(svg);
    media.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      media.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
      delete svg.parentElement?.dataset.circuitRunning;
    };
  }, []);

  return (
    <svg ref={root} className={styles.profileStrokes} viewBox="0 0 500 600" fill="none" aria-hidden="true">
      <g className={styles.circuitTracks}>
        {routes.map((route) => <path key={route} d={route} data-circuit-route />)}
        <path d="M446 112l40 40v70M370 540l79-79M78 24 101 0M0 62l39-39" />
        <circle cx="54" cy="26" r="3" /><circle cx="278" cy="47" r="3" /><circle cx="48" cy="556" r="3" />
      </g>
      {routes.map((route, i) => (
        <g key={route} data-circuit-light className={styles.circuitLight} transform={`translate(${[0, 278, 0, 48][i]} ${[80, 47, 400, 556][i]})`}>
          <path d="M0 0" strokeWidth="2" strokeLinecap="round" opacity=".65" />
          <circle r="6" opacity=".14" /><circle r="3" opacity=".45" /><circle r="1.4" />
        </g>
      ))}
    </svg>
  );
}
