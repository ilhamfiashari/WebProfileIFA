type Point = readonly [x: number, y: number];
type TrackedPose = "alert" | "rise" | "stand" | "stepA" | "stepB" | "doze";

// Landmarks in the 280×260 cells. Rows follow the back, shoulder and paws;
// the outside edges stay fixed. Registering both poses to the same mesh
// before fading keeps the head and planted paws from appearing twice.
const LANDMARKS: Record<TrackedPose, readonly Point[]> = {
  alert: [
    [0, 0], [65, 0], [145, 0], [208, 0], [280, 0],
    [0, 110], [63, 151], [138, 150], [207, 174], [280, 110],
    [0, 183], [57, 193], [139, 194], [198, 202], [280, 183],
    [0, 239], [57, 240], [126, 240], [175, 241], [280, 239],
    [0, 260], [65, 260], [145, 260], [208, 260], [280, 260],
  ],
  rise: [
    [0, 0], [65, 0], [145, 0], [208, 0], [280, 0],
    [0, 110], [63, 139], [138, 131], [208, 126], [280, 110],
    [0, 183], [57, 189], [139, 184], [198, 174], [280, 183],
    [0, 239], [57, 240], [126, 240], [184, 241], [280, 239],
    [0, 260], [65, 260], [145, 260], [208, 260], [280, 260],
  ],
  stand: [
    [0, 0], [65, 0], [145, 0], [208, 0], [280, 0],
    [0, 110], [63, 97], [138, 104], [208, 103], [280, 110],
    [0, 183], [57, 180], [139, 178], [198, 174], [280, 183],
    [0, 239], [57, 240], [126, 240], [175, 241], [280, 239],
    [0, 260], [65, 260], [145, 260], [208, 260], [280, 260],
  ],
  stepA: [
    [0, 0], [65, 0], [145, 0], [208, 0], [280, 0],
    [0, 110], [60, 99], [137, 111], [214, 126], [280, 110],
    [0, 183], [61, 181], [138, 185], [203, 183], [280, 183],
    [0, 239], [70, 242], [125, 240], [169, 211], [280, 239],
    [0, 260], [65, 260], [145, 260], [208, 260], [280, 260],
  ],
  stepB: [
    [0, 0], [65, 0], [145, 0], [208, 0], [280, 0],
    [0, 110], [63, 97], [139, 113], [223, 126], [280, 110],
    [0, 183], [63, 182], [138, 189], [224, 190], [280, 183],
    [0, 239], [78, 242], [130, 242], [229, 240], [280, 239],
    [0, 260], [65, 260], [145, 260], [208, 260], [280, 260],
  ],
  doze: [
    [0, 0], [65, 0], [145, 0], [208, 0], [280, 0],
    [0, 110], [63, 152], [138, 156], [208, 182], [280, 110],
    [0, 183], [57, 193], [139, 194], [198, 210], [280, 183],
    [0, 239], [57, 240], [126, 240], [175, 241], [280, 239],
    [0, 260], [65, 260], [145, 260], [208, 260], [280, 260],
  ],
};

const TRIANGLES = Array.from({ length: 16 }, (_, index) => {
  const corner = Math.floor(index / 4) * 5 + index % 4;
  return [[corner, corner + 1, corner + 6], [corner, corner + 6, corner + 5]] as const;
}).flat();

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
const isTrackedPose = (pose: string): pose is TrackedPose => Object.hasOwn(LANDMARKS, pose);
export const canMorphCatPose = (from: string, to: string) =>
  isTrackedPose(from) && isTrackedPose(to) &&
  (from === "rise" || to === "rise" || from.startsWith("step") || to.startsWith("step"));

/** Resample one sprite triangle into an interpolated triangle using an affine transform. */
function drawTriangle(
  ctx: CanvasRenderingContext2D,
  paint: () => void,
  a: Point, b: Point, c: Point,
  p: Point, q: Point, r: Point,
) {
  const bx = b[0] - a[0], by = b[1] - a[1], cx = c[0] - a[0], cy = c[1] - a[1];
  const qx = q[0] - p[0], qy = q[1] - p[1], rx = r[0] - p[0], ry = r[1] - p[1];
  const area = bx * cy - by * cx;
  const m11 = (qx * cy - rx * by) / area;
  const m12 = (qy * cy - ry * by) / area;
  const m21 = (rx * bx - qx * cx) / area;
  const m22 = (ry * bx - qy * cx) / area;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...p); ctx.lineTo(...q); ctx.lineTo(...r); ctx.closePath();
  ctx.clip();
  ctx.transform(m11, m12, m21, m22, p[0] - m11 * a[0] - m21 * a[1], p[1] - m12 * a[0] - m22 * a[1]);
  paint();
  ctx.restore();
}

export function morphCatPose(
  ctx: CanvasRenderingContext2D,
  from: string,
  to: string,
  mix: number,
  paint: (target: boolean, opacity: number) => void,
) {
  if (!isTrackedPose(from) || !isTrackedPose(to)) return;
  const before = LANDMARKS[from];
  const after = LANDMARKS[to];
  const shape = before.map(([x, y], i): Point => [lerp(x, after[i][0], mix), lerp(y, after[i][1], mix)]);
  const paintBefore = () => paint(false, 1 - mix);
  const paintAfter = () => paint(true, mix);
  for (const [a, b, c] of TRIANGLES) {
    drawTriangle(ctx, paintBefore, before[a], before[b], before[c], shape[a], shape[b], shape[c]);
    drawTriangle(ctx, paintAfter, after[a], after[b], after[c], shape[a], shape[b], shape[c]);
  }
}
