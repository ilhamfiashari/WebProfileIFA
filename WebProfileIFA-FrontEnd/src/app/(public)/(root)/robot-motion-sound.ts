import type { MoveFrame } from "./robot-maneuvers";
import { studioAudio } from "./studio-audio";

// Normalized time, start/end frequency, duration, tonal level, air noise.
// The clock triggers each accent on crossing its mark, including on a slow
// frame. No timers continue playing ahead of a paused or interrupted move.
type Cue = [at: number, from: number, to: number, length: number, tone: number, air: number];
const launch: Cue = [.19, 146, 520, .27, .105, .28];
const land: Cue = [.75, 148, 47, .27, .2, .38];
const step: Cue = [.27, 270, 85, .12, .095, .16];
const charge: Cue = [.41, 275, 930, .55, .09, .19];
const accents: Record<MoveFrame["id"], Cue[]> = {
  salute: [[.27, 420, 850, .15, .07, .1], [.41, 1046, 1190, .115, .08, 0], [.65, 880, 660, .12, .06, 0]],
  balance: [[.23, 260, 570, .23, .06, .18], [.53, 685, 380, .2, .06, .12], [.87, 240, 78, .15, .12, .22]],
  dance: [step, [.46, 320, 94, .13, .12, .18], [.68, 270, 85, .12, .095, .16], [.89, 390, 103, .14, .11, .18]],
  bow: [[.22, 495, 172, .34, .075, .13], [.55, 212, 97, .1, .1, .09], [.69, 220, 525, .33, .062, .14]],
  kick: [launch, [.355, 790, 125, .33, .09, .62], [.46, 210, 62, .17, .15, .26], land],
  uppercut: [launch, [.29, 165, 942, .34, .105, .54], [.415, 342, 96, .23, .135, .35], land],
  flip: [launch, [.3, 260, 755, .48, .06, .5], [.52, 880, 145, .4, .09, .57], land],
  smash: [launch, [.45, 315, 680, .29, .085, .2], [.58, 920, 98, .38, .12, .55],
    [.75, 196, 36, .48, .27, .83], [.81, 98, 44, .3, .15, .2]],
  solar: [charge, [.58, 1200, 128, .59, .16, .53], [.62, 335, 62, .44, .18, .24]],
  vortex: [[.26, 126, 695, .55, .06, .45], [.4, 780, 171, .44, .08, .5],
    [.54, 233, 1080, .47, .075, .46], [.68, 712, 86, .61, .09, .56]],
  comet: [[.29, 165, 550, .32, .065, .37], [.44, 885, 255, .35, .09, .32],
    [.59, 1260, 154, .48, .125, .45], [.7, 941, 112, .46, .12, .42]],
  nova: [charge, [.5, 392, 1318, .36, .07, .18], [.595, 216, 33, .76, .26, .76],
    [.65, 862, 92, .54, .115, .4], [.74, 116, 45, .49, .11, .25]],
};

export function createMotionSound(audio = studioAudio) {
  let previous: MoveFrame | null = null;
  let wasFlying = false;
  return {
    update(move: MoveFrame | null, effort: number, speed: number, flying: boolean, x: number, y: number, shift: number) {
      const pan = (x + shift * .114 - .105) * 2;
      const inAir = flying || Math.hypot(x, y) > .01;
      if (audio.getRobotEnabled()) {
        if (previous && !move && previous.t < .9) audio.silenceRobot();
        audio.updateRobotMotor(effort, pan);
        if (inAir || wasFlying) {
          audio.updateRobot({ active: inAir, speed, power: .14 + speed * .34, boost: move ? move.weight * .48 : 0, panX: pan });
          if (!wasFlying && flying) audio.playRobotMotion(105, 570, .48, .09, .32, pan);
          if (!inAir) audio.playRobotMotion(188, 58, .24, .15, .26, pan);
        }
        if (move) {
          const last = previous?.id === move.id ? previous.t : 0;
          for (const [time, from, to, length, tone, air] of accents[move.id]) {
            if (last < time && move.t >= time) audio.playRobotMotion(from, to, length, tone, air, pan);
          }
        }
      }
      previous = move;
      wasFlying = inAir;
    },
    stop: () => audio.silenceRobot(),
  };
}
