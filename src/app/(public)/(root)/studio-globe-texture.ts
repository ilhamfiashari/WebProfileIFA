export type GlobePolygon = number[][];
/** [colour index 1–7, polygons], each ring a flat [lon, lat, lon, lat, …] list. */
export type GlobeCountry = [number, GlobePolygon[]];

const LAND = ["#b98242", "#a5603a", "#c9ad74", "#7d8250", "#6a8883", "#a87564", "#d1b98f"];

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Paints an antique varnished-paper political map onto an equirectangular canvas (2:1). */
export function drawGlobeTexture(context: CanvasRenderingContext2D, countries: GlobeCountry[]) {
  const { width, height } = context.canvas;
  const random = seeded(7);
  const x = (longitude: number) => (longitude + 180) * width / 360;
  const y = (latitude: number) => (90 - latitude) * height / 180;

  const ocean = context.createLinearGradient(0, 0, 0, height);
  ocean.addColorStop(0, "#0f2f4c");
  ocean.addColorStop(0.5, "#1b4a70");
  ocean.addColorStop(1, "#0f2f4c");
  context.fillStyle = ocean;
  context.fillRect(0, 0, width, height);

  // Uneven ink density, as on a hand-tinted print.
  for (let i = 0; i < 220; i += 1) {
    const cx = random() * width;
    const cy = random() * height;
    const radius = 40 + random() * 160;
    const blot = context.createRadialGradient(cx, cy, 0, cx, cy, radius);
    const dark = random() > 0.5;
    blot.addColorStop(0, dark ? "rgba(6, 20, 38, 0.1)" : "rgba(120, 170, 200, 0.07)");
    blot.addColorStop(1, "rgba(0, 0, 0, 0)");
    context.fillStyle = blot;
    context.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  }

  context.lineJoin = "round";
  for (const [colour, polygons] of countries) {
    context.fillStyle = LAND[(colour - 1) % LAND.length];
    context.strokeStyle = "rgba(58, 34, 16, 0.6)";
    context.lineWidth = 1.3;
    for (const polygon of polygons) {
      context.beginPath();
      for (const ring of polygon) {
        for (let i = 0; i < ring.length; i += 2) {
          if (i === 0) context.moveTo(x(ring[i]), y(ring[i + 1]));
          else context.lineTo(x(ring[i]), y(ring[i + 1]));
        }
        context.closePath();
      }
      context.fill("evenodd");
      context.stroke();
    }
  }

  for (let degrees = -180; degrees <= 180; degrees += 15) {
    context.strokeStyle = degrees === 0 ? "rgba(236, 200, 128, 0.55)" : "rgba(236, 200, 128, 0.26)";
    context.lineWidth = degrees === 0 ? 2 : 1.1;
    context.beginPath();
    context.moveTo(x(degrees), 0);
    context.lineTo(x(degrees), height);
    context.stroke();
  }
  for (let degrees = -75; degrees <= 75; degrees += 15) {
    context.strokeStyle = degrees === 0 ? "rgba(236, 200, 128, 0.55)" : "rgba(236, 200, 128, 0.26)";
    context.lineWidth = degrees === 0 ? 2 : 1.1;
    context.beginPath();
    context.moveTo(0, y(degrees));
    context.lineTo(width, y(degrees));
    context.stroke();
  }

  for (let i = 0; i < 9000; i += 1) {
    context.fillStyle = random() > 0.5 ? "rgba(52, 30, 12, 0.07)" : "rgba(255, 235, 190, 0.05)";
    context.fillRect(random() * width, random() * height, 1 + random() * 2, 1 + random() * 2);
  }
}
