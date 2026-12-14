import { useContext, useEffect, useRef, type RefObject } from "react";
import { StudioClockContext } from "./studio-scene-layers";

// Each pose rotates a pair of nested pivots per limb. Angles on the forearms
// and shins are relative to the shoulder and hip, not the studio.
const joints = ["shoulder", "palm", "reach", "elbow", "stride", "bend", "hip", "knee"] as const;
type Pose = [number, number, number, number, number, number, number, number];
const rest: Pose = [0, 0, 0, 0, 0, 0, 0, 0];
const standing: Pose[] = [
  [-16, -18, -8, 14, -3, 5, 3, -5], // lower the raised hand, shift weight
  [7, 13, -27, -19, 1, -2, -14, 24], // present with the other arm, lift one heel
  [-7, -11, 4, 13, 12, -19, -1, 2],
  [-20, -24, -17, 23, 0, 0, 0, 0],
];
const airborne: Pose[] = [
  [-14, 10, -32, -9, 6, -5, -39, 46], // launch
  [5, -17, -52, -16, -21, 32, -8, 17], // spread arms to balance
  [-21, -27, 4, 14, 8, -2, -22, 31], // streamline
  [6, 9, -18, -38, -29, 48, -32, 53], // tuck both knees
  [-12, -6, -38, 18, 10, -13, -17, 23],
];
const bankResponse: Pose = [-.5, .32, .76, -.44, .96, -.33, .8, -.38];

export function useRobotJoints(
  ref: RefObject<HTMLButtonElement | null>, pose: RefObject<{ bank: number }>, flying: boolean, enabled: boolean,
) {
  const clock = useContext(StudioClockContext);
  const angles = useRef([...rest]);
  useEffect(() => {
    const robot = ref.current;
    if (!robot || !clock) return;
    const parts = joints.map(name => robot.querySelector<HTMLElement>(`[data-joint="${name}"]`)!);
    const current = angles.current;
    if (!enabled) {
      current.fill(0);
      parts.forEach(part => part.style.removeProperty("rotate"));
      return;
    }
    const poses = flying ? airborne : standing;
    let index = flying ? 0 : -1;
    let remaining = flying ? 1.45 : 1.05;
    let returning = !flying;
    return clock.add(22, ({ dt, elapsed }) => {
      if (!dt) return;
      remaining -= dt;
      if (remaining <= 0) {
        returning = !flying && !returning;
        if (!returning) index = (index + 1) % poses.length;
        remaining = (returning ? 1.35 : flying ? 1.55 : 1) + Math.random() * 1.25;
      }
      const target = returning ? rest : poses[index];
      const bank = flying ? pose.current.bank : 0;
      parts.forEach((part, i) => {
        const sway = Math.sin(elapsed * (1.9 + i * .12) + i) * (flying ? 3.8 : i < 4 ? 1.6 : .3);
        const angle = target[i] + bank * bankResponse[i] + sway;
        // Distal joints trail the turn slightly.
        current[i] += (angle - current[i]) * (1 - Math.exp(-dt * (i % 2 ? 4 : 6)));
        part.style.rotate = current[i].toFixed(2) + "deg";
      });
    });
  }, [clock, enabled, flying, pose, ref]);
}
