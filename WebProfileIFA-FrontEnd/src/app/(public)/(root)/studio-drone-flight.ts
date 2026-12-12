const clamp = (value: number, lower: number, upper: number) => Math.max(lower, Math.min(upper, value));

export type FlightPoint = { x: number; y: number };
export type FlightBounds = { left: number; right: number; top: number; bottom: number };

function confineFlight(point: FlightPoint, { left, right, top, bottom }: FlightBounds): FlightPoint {
  return { x: clamp(point.x, left, right), y: clamp(point.y, top, bottom) };
}

/** Translation is critically damped so a fresh waypoint preserves momentum and brakes smoothly. */
function approach(position: number, velocity: number, target: number, dt: number) {
  const response = 4.1;
  const offset = position - target;
  const drift = (velocity + response * offset) * dt;
  const decay = Math.exp(-response * dt);
  return {
    position: target + (offset + drift) * decay,
    velocity: (velocity - response * drift) * decay,
  };
}

export function createDroneFlight(home: FlightPoint) {
  const flight = {
    point: { ...home },
    target: { ...home },
    look: { pan: 0, tilt: 0 },
    pan: 0,
    tilt: 0,
    yaw: -.18,
    pitch: 0,
    roll: 0,
  };
  let vx = 0, vy = 0;
  let cameraManual = false;
  let rotorTime = 0;

  function flyTo(point: FlightPoint, bounds: FlightBounds, instant: boolean) {
    flight.target = confineFlight(point, bounds);
    if (instant) {
      flight.point = { ...flight.target };
      flight.roll = flight.pitch = vx = vy = 0;
      flight.yaw = -.18;
    }
  }

  return {
    flyTo,
    nudge(x: number, y: number, bounds: FlightBounds, instant: boolean) {
      flyTo({ x: flight.target.x + x * .055, y: flight.target.y + y * .09 }, bounds, instant);
    },
    resize(bounds: FlightBounds) {
      flight.target = confineFlight(flight.target, bounds);
      flight.point = confineFlight(flight.point, bounds);
    },
    aim(point: FlightPoint) {
      cameraManual = true;
      flight.look.pan = clamp((point.x - flight.point.x) * 2.8, -.85, .85);
      flight.look.tilt = clamp((point.y - flight.point.y) * 2.3, -.51, .6);
    },
    nudgeCamera(x: number, y: number) {
      cameraManual = true;
      flight.look.pan = clamp(flight.look.pan + x * .14, -.85, .85);
      flight.look.tilt = clamp(flight.look.tilt + y * .12, -.51, .6);
    },
    releaseCamera() {
      cameraManual = false;
    },
    stop() {
      flight.target = { ...flight.point };
      vx = 0;
      vy = 0;
    },
    step(dt: number, bounds: FlightBounds, aiming: boolean) {
      let accel = 0;
      if (dt > 0) {
        const x = approach(flight.point.x, vx, flight.target.x, dt);
        const y = approach(flight.point.y, vy, flight.target.y, dt);
        const ax = (x.velocity - vx) / dt;
        const ay = (y.velocity - vy) / dt;
        accel = Math.hypot(ax, ay);
        flight.point = confineFlight({ x: x.position, y: y.position }, bounds);
        vx = flight.point.x === x.position ? x.velocity : 0;
        vy = flight.point.y === y.position ? y.velocity : 0;

        rotorTime += dt * (1 + Math.min(.25, Math.abs(vx) * .11 + Math.abs(vy) * .08));
        const bank = 1 - Math.exp(-8 * dt);
        flight.roll += (clamp(-vx * .33 - ax * .021, -.33, .33) - flight.roll) * bank;
        flight.pitch += (clamp(vy * .24 + ay * .017, -.24, .24) - flight.pitch) * bank;
        flight.yaw += (clamp(-.18 + vx * .55, -.7, .5) - flight.yaw) * bank;
      }

      const manual = aiming && cameraManual;
      const scanTime = rotorTime * .82;
      const pan = manual ? flight.look.pan : aiming || !dt ? 0 : Math.sin(scanTime) * .23 - (flight.yaw + .18) * .46;
      const tilt = manual ? flight.look.tilt : aiming || !dt ? 0 : Math.sin(scanTime * .67 + .7) * .095 - flight.pitch * .67;
      const gimbal = dt ? 1 - Math.exp(-10 * dt) : 1;
      flight.pan += (pan - flight.pan) * gimbal;
      flight.tilt += (tilt - flight.tilt) * gimbal;

      return {
        point: flight.point,
        rotorTime,
        speed: Math.hypot(vx, vy),
        accel,
        yaw: flight.yaw + (dt ? Math.sin(rotorTime * 1.15) * .045 : 0),
        pitch: flight.pitch + (dt ? Math.sin(rotorTime * 2.12) * .019 : 0),
        roll: flight.roll + (dt ? Math.sin(rotorTime * 1.81 + 1) * .023 : 0),
        cameraPan: flight.pan,
        cameraTilt: flight.tilt,
        hoverX: dt ? Math.sin(rotorTime * 1.57) * 1.5 : 0,
        hoverY: dt ? Math.sin(rotorTime * 2.32) * 1.8 + Math.sin(rotorTime * 3.7) * .45 : 0,
      };
    },
  };
}
