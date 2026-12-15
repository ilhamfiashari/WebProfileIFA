// Parent joint angles, then the angle of its child, in degrees.
// Near arm, far arm, near leg and far leg, in that order.
export type Pose = [number, number, number, number, number, number, number, number];
export const rest: Pose = [0, 0, 0, 0, 0, 0, 0, 0];
const ready: Pose = [-18, -10, -24, -64, -13, 23, -18, 30];
const coil: Pose = [-35, -22, 14, 18, -38, 65, -33, 58];
const tuck: Pose = [-29, -6, -15, -55, -53, 88, -61, 94];
const spread: Pose = [23, -99, -58, -14, 15, 8, -32, 43];
const glide: Pose = [-34, -38, 18, 7, 9, 15, -14, 36];
const cast: Pose = [15, -84, -52, -27, 16, -8, -47, 69];
const guard: Pose = [-11, 9, -41, -83, -6, 10, -31, 52];

export const maneuvers = {
  1: [
    { id: "salute", idName: "Hormat", enName: "Salute", seconds: 2.2 },
    { id: "balance", idName: "Satu kaki", enName: "Balance", seconds: 2.6 },
    { id: "dance", idName: "Langkah silang", enName: "Cross step", seconds: 2.7 },
    { id: "bow", idName: "Membungkuk", enName: "Bow", seconds: 2.3 },
  ],
  2: [
    { id: "kick", idName: "Tendangan loncat", enName: "Jump kick", seconds: 1.85 },
    { id: "uppercut", idName: "Pukulan naik", enName: "Rising fist", seconds: 1.7 },
    { id: "flip", idName: "Tendangan salto", enName: "Flip kick", seconds: 2.1 },
    { id: "smash", idName: "Hantaman bumi", enName: "Ground smash", seconds: 1.95 },
  ],
  3: [
    { id: "solar", idName: "Telapak surya", enName: "Solar palm", seconds: 3.3 },
    { id: "vortex", idName: "Pusaran angin", enName: "Sky vortex", seconds: 3.7 },
    { id: "comet", idName: "Komet kembar", enName: "Twin comets", seconds: 3.4 },
    { id: "nova", idName: "Ledakan nova", enName: "Nova burst", seconds: 3.6 },
  ],
} as const;
export type RobotLevel = keyof typeof maneuvers;
export type Move = typeof maneuvers[RobotLevel][number];

const clamp = (x: number) => Math.max(0, Math.min(1, x));
export function ease(from: number, to: number, t: number) {
  const x = clamp((t - from) / (to - from));
  return x * x * (3 - 2 * x);
}
const tau = Math.PI * 2;
const { sin, cos } = Math;

// Shape-preserving cubic interpolation. Only joints changing direction slow
// to a stop. Shoulders and knees can pass through the same key at different speeds.
type Key = [time: number, pose: Pose];
function slope(a: number, b: number) {
  return a * b > 0 ? 2 * a * b / (a + b) : 0;
}

function sequence(t: number, ...keys: Key[]): Pose {
  const first: Key = [0, rest];
  if (t >= keys[keys.length - 1][0]) return keys[keys.length - 1][1];
  const k = keys.findIndex(([at]) => at >= t);
  const [a, from] = keys[k - 1] ?? first;
  const [b, to] = keys[k];
  const [prev, before] = keys[k - 2] ?? first;
  const [next, after] = keys[k + 1] ?? keys[k];
  const span = b - a, u = (t - a) / span;
  return from.map((v, i) => {
    const delta = to[i] - v;
    const m0 = a > prev ? slope((v - before[i]) * span / (a - prev), delta) : 0;
    const m1 = next > b ? slope(delta, (after[i] - to[i]) * span / (next - b)) : 0;
    return v + u * (1 - u) * ((1 - u) * m0 - u * m1) + delta * u * u * (3 - 2 * u);
  }) as Pose;
}

export function sampleMove(move: Move, t: number) {
  const id = move.id;
  const weight = ease(0, .105, t) * (1 - ease(.89, 1, t));
  const beat = (center: number, width: number) => 1 - ease(0, width, Math.abs(t - center));
  // Ground travel is in body heights, flight travel in viewport fractions.
  let x = 0, y = 0, roll = 0, pitch = 0, yaw = 0, depth = 1, lift = 0;
  let joints: Pose;
  const jump = (height: number, distance: number) => {
    const u = clamp((t - .2) / .55);
    lift = 4 * u * (1 - u);
    x = distance * sin(Math.PI * u) ** 2;
    y = -height * lift; // Knee compression supplies the dip on the ground.
    depth += .09 * lift;
    yaw = distance * 55 * lift;
  };
  const air = ease(.22, .86, t);
  const phase = tau * air;
  const release = beat(.63, .15);
  switch (id) {
    case "salute":
      joints = sequence(t, [.13, [-27,-36,-24,-48,-19,33,-11,19]],
        [.29, [17,-30,-51,-45,-4,8,-35,63]], [.41, [48,7,5,-21,3,-4,-7,13]],
        [.54, [34,15,-18,-51,-15,26,-12,23]], [.65, [43,-12,-39,-16,-6,11,-20,32]],
        [.78, [13,9,-53,-34,-27,48,-3,6]], [.91, [-18,-21,-10,-17,-7,13,-15,26]], [1, rest]);
      pitch = -11 * beat(.53, .17);
      roll = 4 * beat(.31, .2) - 4 * beat(.76, .18);
      break;
    case "balance":
      joints = sequence(t, [.13, coil], [.28, [29,-78,-34,-56,-6,12,-51,85]],
        [.42, [12,-109,-69,3,-16,30,-86,59]], [.55, [32,-70,-36,-27,-8,16,-48,99]],
        [.69, [3,-100,-76,-4,-19,34,-70,34]], [.82, [-18,-31,-23,-58,-10,17,-43,74]],
        [.92, ready], [1, rest]);
      roll = -8 * beat(.51, .44) + 3 * beat(.57, .12);
      x = -.045 * beat(.51, .44);
      break;
    case "dance":
      joints = sequence(t, [.08, ready], [.17, [-31,-45,-64,-37,-49,73,-3,6]],
        [.26, [-12,-5,-17,-54,-12,22,-17,31]], [.37, [26,-47,11,3,5,-7,-54,81]],
        [.46, ready], [.58, [-27,-66,-74,-23,-58,86,-2,4]],
        [.68, [-3,6,-29,-65,-18,33,-9,15]], [.79, [28,-63,10,-14,4,-5,-48,72]],
        [.9, ready], [1, rest]);
      roll = 6 * sin(t * tau * 2.4) * weight;
      x = roll * .008;
      yaw = roll * 2;
      break;
    case "bow":
      joints = sequence(t, [.13, [11,-18,-57,-12,-9,16,-35,63]],
        [.26, [-28,-62,-17,-43,-4,8,-8,16]], [.4, [-54,-78,18,8,-27,48,-19,34]],
        [.54, [-37,-109,-6,23,-39,69,-33,61]], [.67, [-16,-78,-33,-42,-18,32,-28,51]],
        [.81, [9,-42,-62,-8,-3,7,-44,76]], [.93, ready], [1, rest]);
      pitch = -24 * beat(.54, .35);
      roll = 7 * beat(.54, .4);
      break;
    case "kick":
      jump(1.12, .46);
      joints = sequence(t, [.135, coil], [.22, [12,-19,-68,-36,9,8,-29,57]],
        [.34, [-13,5,-23,-94,-32,74,-74,103]], [.45, [24,-83,-44,-69,21,25,-95,1]],
        [.53, [3,-51,-15,-96,7,54,-80,15]], [.63, [-28,-7,-57,-41,-41,85,-57,99]],
        [.725, spread], [.79, coil], [.89, guard], [1, rest]);
      roll = -21 * lift;
      break;
    case "uppercut":
      jump(1.36, .24);
      joints = sequence(t, [.135, coil], [.235, [17,-30,12,-76,-11,16,-34,67]],
        [.32, [4,12,-72,-81,-38,76,-59,92]], [.415, [-35,-66,-146,-18,11,24,-81,105]],
        [.54, [-9,-34,-115,-45,-17,61,-50,62]], [.635, [19,-62,-44,-93,-48,89,-8,29]],
        [.73, ready], [.795, coil], [.89, [-3,5,-58,-37,-6,11,-29,53]], [1, rest]);
      roll = 8 * beat(.17, .14) - 14 * lift;
      break;
    case "flip":
      jump(1.7, -.25);
      joints = sequence(t, [.14, coil], [.245, spread], [.335, tuck],
        [.43, [-46,-36,-48,-83,-75,108,-31,82]], [.52, [6,-16,-17,-48,-23,71,-70,97]],
        [.595, [27,-102,-66,-9,68,8,-47,76]], [.67, [4,-43,-26,-51,14,45,-31,63]],
        [.73, ready], [.795, coil], [.91, [-8,7,-46,-26,-8,15,-16,30]], [1, rest]);
      roll = -360 * ease(.22, .715, t);
      break;
    case "smash":
      jump(1.55, .11);
      joints = sequence(t, [.14, coil], [.24, spread], [.36, tuck],
        [.47, [42,-19,-133,-28,-68,96,-23,48]], [.56, [29,13,-94,-69,-29,58,-64,93]],
        [.655, [-17,-41,-24,-51,8,24,-24,44]], [.735, [-25,-123,6,17,-8,14,-14,24]],
        [.81, [-44,-101,-21,-12,-47,82,-40,72]], [.905, guard], [1, rest]);
      roll = -15 * lift + 9 * beat(.76, .14);
      pitch = -16 * beat(.78, .15);
      break;
    case "solar":
      joints = sequence(t, [.11, coil], [.22, spread], [.34, glide],
        [.43, [-32,-39,-55,-65,-53,81,-6,32]], [.515, [6,17,-19,-95,-13,47,-69,102]],
        [.59, cast], [.655, [31,-105,-23,-51,-4,43,-67,88]],
        [.74, [4,-64,-74,6,22,9,-17,53]], [.83, tuck], [.93, spread], [1, glide]);
      x = .14 * sin(phase) + .055 * release;
      y = -.14 * sin(phase * .5) ** 2;
      roll = 16 * sin(phase);
      yaw = -24 * release;
      depth += .22 * release;
      break;
    case "vortex":
      joints = sequence(t, [.105, ready], [.215, spread], [.315, [8,-24,-94,-24,-53,78,14,21]],
        [.415, tuck], [.505, [-41,-48,-49,-71,-78,109,-23,65]],
        [.595, [12,-60,-12,-51,-23,48,-73,106]], [.68, spread],
        [.765, [-17,-41,-85,6,-51,83,11,22]], [.86, guard], [.945, glide], [1, spread]);
      x = .18 * sin(phase);
      y = .11 * (cos(phase * 2) - 1);
      roll = 360 * ease(.32, .64, t);
      depth += .16 * sin(phase);
      break;
    case "comet":
      joints = sequence(t, [.105, tuck], [.2, glide], [.295, spread],
        [.385, [-22,4,-85,-9,-71,91,14,27]], [.465, guard], [.54, glide],
        [.62, [38,-61,-37,-71,16,8,-64,93]], [.705, [-13,-77,-86,-6,-62,87,5,33]],
        [.78, cast], [.885, tuck], [1, glide]);
      x = .235 * sin(phase);
      y = -.14 * sin(phase) + .055 * sin(2 * phase);
      roll = 36 * cos(phase) * sin(.5 * phase);
      pitch = 20 * sin(phase);
      depth -= .18 * sin(phase);
      break;
    case "nova":
      joints = sequence(t, [.11, ready], [.205, spread], [.305, glide],
        [.395, [-21,12,-56,-47,-68,96,-14,44]], [.485, tuck], [.56, [-41,-19,-26,-91,-37,78,-77,106]],
        [.625, [31,-111,-77,8,35,5,-54,26]], [.71, [-3,-69,-47,-22,-29,68,-6,44]],
        [.805, [29,-89,-71,-6,-61,85,18,16]], [.91, guard], [1, glide]);
      x = .12 * sin(2 * phase) * sin(.5 * phase);
      y = -.17 * sin(phase * .5) ** 2;
      depth += .35 * release - .19 * beat(.45, .2);
      roll = 21 * sin(phase * 2);
      break;
  }
  return { id, t, weight, x, y, roll, pitch, yaw, depth, lift, joints };
}
export type MoveFrame = ReturnType<typeof sampleMove>;
