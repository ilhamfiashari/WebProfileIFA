import { useContext, useEffect, useRef, type RefObject } from "react";
import { ease, rest, type MoveFrame, type Pose } from "./robot-maneuvers";
import { StudioClockContext } from "./studio-scene-layers";
import { createMotionSound } from "./robot-motion-sound";

const joints = ["shoulder", "palm", "reach", "elbow", "stride", "bend", "hip", "knee",
  "wrist", "farWrist", "nearAnkle", "farAnkle"] as const;
const { sin, cos, PI, max, min, exp } = Math;
const limit = (v: number, bound: number) => max(-bound, min(bound, v));
const radians = PI / 180;

// A slow transfer of weight with independently timed gestures. Alternating
// knee flex keeps one foot bearing weight while the other lifts.
function standing(time: number): Pose {
  const shift = time * 1.8 + .36 * sin(time * .91);
  const near = max(0, sin(shift)) ** 2, far = max(0, -sin(shift)) ** 2;
  const dip = 4 + 3 * sin(2 * shift - .8);
  const reach = sin(time * 1.43) * .5 + .5;
  return [
    -9 + 16 * sin(shift + .2) + 6 * sin(time * 3.1),
    -24 * reach + 16 * sin(shift - .65),
    -9 - 32 * near + 12 * sin(time * 1.25),
    -8 - 41 * far - 21 * cos(shift - .45),
    -dip - 19 * near, dip * 1.85 + 35 * near,
    -dip - 25 * far, dip * 1.85 + 42 * far,
  ];
}

function airborne(time: number, bank: number, climb: number): Pose {
  const beat = time * 3.15 + .65 * sin(time * 1.84);
  const pull = sin(beat), sweep = sin(beat - .6);
  const reach = sin(time * 1.76 + .7);
  return [
    -6 + 22 * reach + 10 * pull - bank * .65,
    -30 - 30 * sin(time * 1.76 - .1) + 18 * sweep - climb * 14,
    -27 - 26 * cos(time * 1.76) - 13 * pull + bank * .72,
    -27 + 28 * sin(beat - .85) - 15 * reach,
    -16 - 24 * pull + bank * .88 - climb * 16,
    36 + 28 * sweep + climb * 19,
    -22 + 27 * pull + bank * .65 - climb * 13,
    42 - 32 * sweep + climb * 21,
  ];
}

// Vertical shortening of a two-link leg, measured in body heights. The
// nearer shin is longer in the photograph because of perspective.
function compression(thigh: number, knee: number, shin: number) {
  return .15 * (1 - cos(thigh * radians)) + shin * (1 - cos((thigh + knee) * radians));
}

type Flight = { x: number; y: number; bank: number; bob: number };

export function useRobotJoints(
  ref: RefObject<HTMLButtonElement | null>, pose: RefObject<Flight>, flying: boolean, enabled: boolean,
  action: RefObject<MoveFrame | null>, shadowRef: RefObject<HTMLDivElement | null>, level: number,
) {
  const clock = useContext(StudioClockContext);
  const rig = useRef({ angles: [...rest, 0, 0, 0, 0], velocity: joints.map(() => 0), torso: 0 });
  useEffect(() => {
    const robot = ref.current, shadow = shadowRef.current;
    if (!robot || !shadow || !clock) return;
    const torso = robot.querySelector<HTMLElement>("[data-robot-torso]")!;
    const head = robot.querySelector<HTMLElement>("[data-robot-head]")!;
    const cape = level === 2 ? robot.querySelector<HTMLElement>("[data-robot-cape]") : null;
    const parts = joints.map(name => robot.querySelector<HTMLElement>(`[data-joint="${name}"]`)!);
    const state = rig.current;
    const { angles, velocity } = state;
    if (!enabled) {
      angles.fill(0);
      velocity.fill(0);
      state.torso = 0;
      parts.forEach(part => part.style.removeProperty("rotate"));
      return;
    }

    const sound = createMotionSound();
    let lastX = pose.current.x, lastY = pose.current.y + pose.current.bob;
    let climb = 0, speed = 0;
    const remove = clock.add(22, ({ dt, elapsed }) => {
      if (!dt) return;
      const move = action.current;
      const { x, y, bob, bank } = pose.current;
      const dx = (x - lastX) / dt, dy = (y + bob - lastY) / dt;
      lastX = x;
      lastY = y + bob;
      const follow = 1 - exp(-9 * dt);
      climb += (limit(-dy * 2.8, 1) - climb) * follow;
      speed += (min(1, Math.hypot(dx * 1.57, dy) * 1.8) - speed) * follow;
      const airborneWeight = flying ? 1 : level === 3 ? ease(0, .12, Math.hypot(x, y)) : ease(0, .24, move?.lift ?? 0);
      const idle = standing(elapsed);
      if (level === 3 && airborneWeight > 0) {
        const flight = airborne(elapsed, bank, climb);
        idle.forEach((value, i) => { idle[i] += (flight[i] - value) * airborneWeight; });
      }
      const weight = move?.weight ?? 0;
      // Exact damped spring step. Distal joints lag their parents without
      // changing the timing of a strike on a slower screen.
      const drive = (i: number, target: number, rate: number) => {
        const offset = angles[i] - target;
        const impulse = velocity[i] + rate * offset;
        const decay = exp(-rate * dt);
        angles[i] = target + (offset + impulse * dt) * decay;
        velocity[i] = (velocity[i] - rate * impulse * dt) * decay;
        parts[i].style.rotate = angles[i].toFixed(2) + "deg";
      };
      idle.forEach((angle, i) => {
        const target = move ? angle + (move.joints[i] - angle) * weight : angle;
        const rate = i % 2 ? 12 : 17;
        drive(i, target, rate + weight * (i % 2 ? 26 : 36));
      });

      const lift = move?.lift ?? 0;
      const near = compression(angles[4], angles[5], .13);
      const far = compression(angles[6], angles[7], .10);
      const ground = 1 - airborneWeight;
      const dip = min(near, far) * ground;
      const shift = limit((near - far) * .5, .032) * ground;
      // Only the free foot points down. A full somersault has zero residual tilt.
      const roll = (move?.roll ?? 0) % 360;
      const ankle = (i: number, raised: number) => {
        const free = max(airborneWeight, ease(.01, .08, raised));
        const planted = -angles[i] - angles[i + 1] - roll;
        const toe = 11 - angles[i + 1] * .34 - velocity[i + 1] * .036;
        return limit(planted * (1 - free) + toe * free, 32);
      };
      const wave = move?.id === "salute" ? 19 * sin(move.t * PI * 7) * weight : 0;
      drive(8, limit(wave - angles[1] * .13 - velocity[1] * .052 + 6 * sin(elapsed * 3.8), 26), 22);
      drive(9, limit(-angles[3] * .16 - velocity[3] * .055 + 7 * cos(elapsed * 3.2), 25), 21);
      drive(10, ankle(4, near - far), 33);
      drive(11, ankle(6, far - near), 33);

      // Shoulders wind up against the hips. The head lags on recovery.
      const twist = limit((angles[4] - angles[6]) * .12 + (angles[0] - angles[2]) * .055
        + (velocity[2] - velocity[0]) * .009 + bank * .2, 12);
      state.torso += (twist - state.torso) * (1 - exp(-14 * dt));
      torso.style.rotate = state.torso.toFixed(2) + "deg";
      head.style.rotate = (-state.torso * .72 - bank * .46 + (flying ? -6 : 0)
        + (move?.id === "bow" ? -move.pitch * .68 : 0)).toFixed(2) + "deg";

      const tx = shift + (flying ? 0 : move?.x ?? 0);
      const ty = dip + (flying ? 0 : move?.y ?? 0);
      const travel = `translate(${tx * 125}%, ${ty * 100}%)`;
      robot.style.transform = move
        ? `${travel} rotate(${flying ? 0 : roll}deg) perspective(460px) rotateY(${move.yaw}deg) rotateX(${move.pitch}deg) scale(${move.depth})`
        : travel;
      if (!flying) {
        shadow.style.opacity = String(1 - .86 * lift);
        shadow.style.scale = String(1 - .46 * lift);
        shadow.style.translate = tx * 225 + "%";
        if (cape) cape.style.rotate = (state.torso * .65 + lift * (21 * cos((move?.t ?? 0) * 6) - 9)) + "deg";
      }
      const effort = Math.sqrt(velocity.reduce((sum, v) => sum + v * v, 0) / velocity.length);
      sound.update(move, effort, speed, flying, x, y, tx);
    }, { everyVsync: true });
    return () => {
      remove();
      sound.stop();
      robot.style.removeProperty("transform");
      torso.style.removeProperty("rotate");
      head.style.removeProperty("rotate");
      shadow.style.removeProperty("opacity");
      shadow.style.removeProperty("scale");
      shadow.style.removeProperty("translate");
      cape?.style.removeProperty("rotate");
    };
  }, [clock, enabled, flying, pose, ref, action, shadowRef, level]);
}
