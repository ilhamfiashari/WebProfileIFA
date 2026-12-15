import { DECK, DECK_HALF, RAMP, STREET } from "./city-bridges";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { patchAtmosphereFog, type AtmosphereUniforms } from "./atmosphere-shaders";
import { BLOCK_DEPTH, BLOCKS, DISTRICT, DISTRICT_BEHIND } from "./city-facades";
import { DETAIL_LAYER, TRAFFIC_LAYER } from "./city-district";

/**
 * Traffic of the cyberpunk district, in 3D: cars, buses and light-trail bikes
 * on the avenues and across the canal bridges; hover cars and freighters in
 * sky lanes between the towers; cargo drones; tilt-rotor transports; and slow
 * advertising airships over the water.
 *
 * Every kind is one instanced body plus one instanced set of lights, so the
 * whole module adds sixteen draw calls. Positions are pure functions of time
 * and of how far the district has scrolled, so pausing freezes them and nothing
 * is stored between frames. Everything in the air keeps at least 90 m to the
 * side of the flight line or stays below the lowest flight altitude, so
 * nothing ever passes through the camera or the jet.
 */
const seed = (n: number) => { const value = Math.sin(n * 127.1 + 311.7) * 43758.5453; return value - Math.floor(value); };
const wrap = (value: number, size: number) => ((value % size) + size) % size;
/** Where a block's cross street sits in view, exactly as the district's vertex shader wraps it. */
const blockZ = (block: number, travel: number) => -wrap(block * BLOCK_DEPTH - travel + DISTRICT_BEHIND, DISTRICT) + DISTRICT_BEHIND;

// Envelope profile: radius and height (m) from the mouth to the crown, and where the neon rings sit on it.
const PROFILE: [number, number][] = [[1.8, 0], [3.2, 2.5], [6.2, 6], [8.6, 10], [9.9, 14], [10.3, 17], [9.9, 20.5], [8.4, 23.5], [5.6, 26], [2.4, 27.6], [0.05, 28]];
const ENVELOPE_RINGS: [number, number][] = [[1.8, 0.05], [8.6, 10], [10.3, 17], [8.4, 23.5]];
/** The envelope as a lathe of twelve gores, alternately charcoal and deep magenta. */
function envelope() {
  const geometry = new THREE.LatheGeometry(PROFILE.map(([radius, y]) => new THREE.Vector2(radius, y)), 24), position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3), dark = new THREE.Color(0x1d1f26), panel = new THREE.Color(0x5b1846);
  for (let i = 0; i < position.count; i++) {
    const gore = Math.floor(((Math.atan2(position.getX(i), position.getZ(i)) + Math.PI) / (Math.PI * 2)) * 12 + 0.5) % 2;
    (gore ? panel : dark).toArray(colors, i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

type Part = [width: number, height: number, length: number, x: number, y: number, z: number, color: number];
/** Boxes merged into one geometry with vertex colours; forward is -z. */
function build(parts: Part[], extra: THREE.BufferGeometry[] = []) {
  const pieces = parts.map(([width, height, length, x, y, z, color]) => tint(new THREE.BoxGeometry(width, height, length).translate(x, y, z), color));
  const merged = mergeGeometries([...pieces, ...extra])!;
  for (const piece of [...pieces, ...extra]) piece.dispose();
  return merged;
}
function tint(geometry: THREE.BufferGeometry, color: number) {
  const value = new THREE.Color(color), count = geometry.getAttribute("position").count, colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) value.toArray(colors, i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}
const GLASS = 0x0b1620, DARK = 0x15191e, WHITE = 0xffffff, TAIL = 0xff3a2e;

// Body and lights of each kind. Light colours are multiplied by the instance's own neon tint.
const KINDS = {
  car: {
    body: () => build([[1.95, 0.7, 4.5, 0, 0.6, 0, WHITE], [1.7, 0.55, 2.3, 0, 1.2, 0.2, GLASS], [2.05, 0.35, 0.9, 0, 0.35, -1.5, DARK], [2.05, 0.35, 0.9, 0, 0.35, 1.5, DARK]]),
    lights: () => build([[1.7, 0.16, 0.12, 0, 0.72, -2.27, WHITE], [1.7, 0.14, 0.12, 0, 0.74, 2.27, TAIL], [1.8, 0.06, 4.1, 0, 0.14, 0, 0x8a8a8a]]),
  },
  bus: {
    body: () => build([[2.6, 2.5, 11.6, 0, 1.75, 0, WHITE], [2.66, 0.95, 10.6, 0, 2.2, 0, GLASS], [2.7, 0.45, 1.3, 0, 0.42, -3.6, DARK], [2.7, 0.45, 1.3, 0, 0.42, 3.6, DARK]]),
    lights: () => build([[2.2, 0.2, 0.12, 0, 0.9, -5.82, WHITE], [2.2, 0.18, 0.12, 0, 0.9, 5.82, TAIL], [1.9, 0.34, 0.12, 0, 2.75, -5.82, 0xc0c0c0], [0.18, 0.1, 10.8, 1.24, 3.02, 0, 0xa0a0a0], [0.18, 0.1, 10.8, -1.24, 3.02, 0, 0xa0a0a0]]),
  },
  // A low light-cycle: glowing wheels and a ribbon of light behind it.
  bike: {
    body: () => build([[0.55, 0.55, 2.3, 0, 0.75, 0, DARK], [0.5, 0.5, 0.7, 0, 1.25, 0.2, 0x2a3038], [0.42, 0.35, 0.8, 0, 1.0, -0.9, WHITE]]),
    lights: () => build([[0.14, 0.72, 0.72, 0, 0.42, -0.95, WHITE], [0.14, 0.72, 0.72, 0, 0.42, 0.95, WHITE], [0.3, 0.07, 5.2, 0, 0.3, 3.9, 0x9a9a9a]]),
  },
  hover: {
    body: () => build([[2.3, 0.75, 5.6, 0, 0, 0, WHITE], [1.8, 0.6, 2.6, 0, 0.62, -0.2, GLASS], [0.7, 0.5, 2.2, 1.5, -0.1, 0.9, DARK], [0.7, 0.5, 2.2, -1.5, -0.1, 0.9, DARK], [2.6, 0.12, 1.1, 0, 0.5, 2.6, DARK]]),
    lights: () => build([[1.9, 0.14, 0.14, 0, 0.05, -2.84, WHITE], [2.3, 0.16, 0.14, 0, 0.1, 2.86, TAIL], [0.5, 0.1, 1.9, 1.5, -0.4, 0.9, 0xb0b0b0], [0.5, 0.1, 1.9, -1.5, -0.4, 0.9, 0xb0b0b0]]),
  },
  freighter: {
    body: () => build([[4.4, 3.4, 15, 0, 0, 1, WHITE], [4, 1.5, 3.2, 0, 0.6, -8.2, GLASS], [1.3, 1.1, 4, 2.9, -1.4, -3, DARK], [1.3, 1.1, 4, -2.9, -1.4, -3, DARK], [1.3, 1.1, 4, 2.9, -1.4, 5, DARK], [1.3, 1.1, 4, -2.9, -1.4, 5, DARK]]),
    lights: () => build([[3.4, 0.2, 0.14, 0, -0.4, -9.82, WHITE], [4.2, 0.24, 0.14, 0, -0.2, 8.54, TAIL], [0.14, 2.2, 12, 2.22, 0.2, 1, 0x707070], [0.14, 2.2, 12, -2.22, 0.2, 1, 0x707070],
      [1, 0.14, 3.4, 2.9, -2.02, -3, 0xb0b0b0], [1, 0.14, 3.4, -2.9, -2.02, -3, 0xb0b0b0], [1, 0.14, 3.4, 2.9, -2.02, 5, 0xb0b0b0], [1, 0.14, 3.4, -2.9, -2.02, 5, 0xb0b0b0]]),
  },
  // A cargo drone: four rotors on an X frame, a parcel slung below, and a strobe.
  drone: {
    body: () => build([[4.6, 0.16, 0.3, 0, 0, 0, DARK], [0.3, 0.16, 4.6, 0, 0, 0, DARK], [1.1, 0.6, 1.1, 0, -0.1, 0, 0x30363d], [0.9, 0.8, 0.9, 0, -0.9, 0, 0xc98a3a]],
      [[2.1, 2.1], [2.1, -2.1], [-2.1, 2.1], [-2.1, -2.1]].map(([x, z]) => tint(new THREE.CylinderGeometry(1.05, 1.05, 0.06, 10).translate(x * 0.74, 0.16, z * 0.74), 0x3b424a))),
    lights: () => build([[0.5, 0.3, 0.5, 0, 0.5, 0, WHITE], [0.3, 0.22, 0.3, 1.5, -0.05, -1.5, 0x60ff90], [0.3, 0.22, 0.3, -1.5, -0.05, -1.5, TAIL]]),
  },
  vtol: {
    body: () => build([[3.6, 3.2, 24, 0, 0, 0, WHITE], [3.2, 1.2, 4.2, 0, 0.9, -10.6, GLASS], [26, 0.5, 4.6, 0, 1.5, -1, 0xcfd6dc], [9, 0.4, 3, 0, 2.6, 10.6, 0xcfd6dc], [0.4, 3.4, 3.2, 0, 3.1, 10.2, 0xcfd6dc],
      [2, 2, 5, 12.6, 1.5, -1, DARK], [2, 2, 5, -12.6, 1.5, -1, DARK]]),
    lights: () => build([[2.6, 0.26, 0.2, 0, -0.6, -12.02, WHITE], [0.5, 0.5, 0.5, 13.3, 1.5, -1, 0x60ff90], [0.5, 0.5, 0.5, -13.3, 1.5, -1, TAIL], [0.5, 0.5, 0.5, 0, 5, 10.4, WHITE], [1.5, 1.5, 0.2, 12.6, 1.5, 1.6, 0x9ad8ff], [1.5, 1.5, 0.2, -12.6, 1.5, 1.6, 0x9ad8ff]]),
  },
  // An advertising airship: slow, large, and the brightest sign on the canal.
  airship: {
    body: () => build([[7, 4, 16, 0, -12.5, 2, 0x3a4048], [0.6, 9, 12, 0, 6, 34, 0xb8bec4], [18, 0.6, 12, 0, 0, 34, 0xb8bec4]],
      [tint(new THREE.SphereGeometry(1, 20, 14).scale(11, 11, 45), 0xc9cfd4)]),
    lights: () => build([[0.2, 9, 40, 11.1, 0, -2, WHITE], [0.2, 9, 40, -11.1, 0, -2, WHITE], [6.6, 1, 12, 0, -12.2, 2, 0x8fb8ff], [0.8, 0.8, 0.8, 0, 11.4, 0, TAIL], [0.8, 0.8, 0.8, 0, -1, -45.2, WHITE]]),
  },
  // A cyberpunk hot-air balloon: dark gores with neon seams, a burner that flares now and then, a wicker basket.
  balloon: {
    body: () => build([[2.4, 1.3, 2.4, 0, -5.4, 0, 0x5a4330], [1.7, 0.22, 1.7, 0, -2.2, 0, DARK],
      [0.07, 4.6, 0.07, 1.15, -2.5, 1.15, DARK], [0.07, 4.6, 0.07, -1.15, -2.5, 1.15, DARK], [0.07, 4.6, 0.07, 1.15, -2.5, -1.15, DARK], [0.07, 4.6, 0.07, -1.15, -2.5, -1.15, DARK]], [envelope()]),
    lights: () => build([[2.5, 0.12, 0.12, 0, -4.72, 1.24, WHITE], [2.5, 0.12, 0.12, 0, -4.72, -1.24, WHITE], [0.12, 0.12, 2.5, 1.24, -4.72, 0, WHITE], [0.12, 0.12, 2.5, -1.24, -4.72, 0, WHITE]],
      [...ENVELOPE_RINGS.map(([radius, y]) => tint(new THREE.TorusGeometry(radius + 0.18, 0.13, 5, 40).rotateX(Math.PI / 2).translate(0, y, 0), WHITE)),
        // Neon seams down six of the twelve gores, from the crown to the mouth.
        ...Array.from({ length: 6 }, (_, k) => { const angle = (k / 6) * Math.PI * 2 + Math.PI / 12;
          const seam = new THREE.CatmullRomCurve3(PROFILE.map(([radius, y]) => new THREE.Vector3((radius + 0.16) * Math.sin(angle), y, (radius + 0.16) * Math.cos(angle))));
          return tint(new THREE.TubeGeometry(seam, 28, 0.09, 4), WHITE); }),
        tint(new THREE.SphereGeometry(0.55, 10, 8).translate(0, -1.5, 0), 0xffc890)]),
  },
};
type Kind = keyof typeof KINDS;
// Kept modest on purpose: enough to read as a living city, light enough for an ordinary laptop.
const COUNTS: Record<Kind, number> = { car: 130, bus: 28, bike: 44, hover: 64, freighter: 6, drone: 30, vtol: 4, airship: 2, balloon: 5 };
// The district is drawn at river scale and seen from some 450 m up, so traffic is
// enlarged as a fleet, like the canal's ships, to read as vehicles rather than specks.
const SCALE: Record<Kind, number> = { car: 1.5, bus: 1.5, bike: 1.7, hover: 1.9, freighter: 1.6, drone: 1.7, vtol: 1.4, airship: 1, balloon: 1.4 };
/** Which kind drives in a slot: mostly cars, now and then a bus, bikes in between. */
const roadKind = (n: number): Kind => { const pick = seed(n * 9.1 + 4); return pick < 0.13 ? "bus" : pick < 0.33 ? "bike" : "car"; };
type Slot = { at: number; kind: Kind };
type Lane = { x: number; direction: 1 | -1; speed: number; window: number; slots: Slot[] };
/**
 * Vehicles in one lane keep its pace, so they never run into one another, but
 * the gaps between them are irregular: bunches, long empty stretches, and some
 * lanes nearly empty. Each lane also has its own length before it repeats, so
 * no two lanes line up and no rhythm shows.
 */
function platoon(key: number, window: number, fewest: number, most: number): Slot[] {
  const count = fewest + Math.floor(seed(key * 1.37) * (most - fewest + 1));
  const gaps = Array.from({ length: count }, (_, k) => 0.25 + seed(key * 7.1 + k * 3.3) ** 2 * 3);
  const total = gaps.reduce((sum, gap) => sum + gap, 0);
  let at = seed(key * 2.9) * window;
  return gaps.map((gap, k) => { const slot = { at, kind: roadKind(key * 31 + k) }; at += (gap / total) * window; return slot; });
}
// Two lanes each way on the two avenues nearest each bank.
const AVENUES: Lane[] = [-727.5, -352.5, 352.5, 727.5].flatMap((avenue, a) => [-5, -2, 2, 5].map((offset, l): Lane => {
  const key = a * 4 + l + 1, direction = offset > 0 ? 1 : -1, window = 4400 + seed(key * 5.7) * 2200;
  return { x: avenue + offset, direction, speed: (Math.abs(offset) > 3 ? 11 + seed(key) * 4 : 16 + seed(key) * 6) * direction, window, slots: platoon(key, window, 3, 9) };
}));
// Every third cross street crosses the canal on a high bridge; each lane carries a few vehicles or none.
const BRIDGE_SPAN = (DECK_HALF + RAMP) * 2;
const BRIDGES = Array.from({ length: Math.ceil(BLOCKS / 3) }, (_, b) => [-6.5, -2.5, 2.5, 6.5].map((offset, l): Lane => {
  const key = 300 + b * 4 + l, direction = offset > 0 ? 1 : -1;
  return { x: offset, direction, speed: (11 + seed(key) * 4) * direction, window: BRIDGE_SPAN, slots: platoon(key, BRIDGE_SPAN, 0, 2) };
}));
const NEON = [[0.55, 1, 1], [1, 0.55, 0.95], [1, 0.82, 0.55], [1, 1, 1], [0.6, 0.75, 1], [0.7, 1, 0.65]];
const BALLOON_NEON = [[1, 0.35, 0.85], [0.35, 1, 1], [1, 0.7, 0.3], [0.65, 0.5, 1], [0.4, 1, 0.7]];
const PAINT = [0xdfe3e6, 0x15181c, 0x8a2a24, 0x1f3f66, 0x8b9299, 0xd8a13a, 0x2c6e62, 0x6d4a8a];

export function createCityTraffic(atmosphere: AtmosphereUniforms) {
  const group = new THREE.Group();
  group.name = "city-traffic";
  const bodyMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.34 });
  // Lamps are unlit colour, brightest at night; a strobe is an instance scaled to nothing between flashes.
  const lightMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  // Balloon fabric is matte, and at night it glows faintly from the burner inside.
  const fabricMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.02, roughness: 0.82, emissive: 0x7a2c12, emissiveIntensity: 0 });
  patchAtmosphereFog(bodyMaterial, atmosphere); patchAtmosphereFog(lightMaterial, atmosphere); patchAtmosphereFog(fabricMaterial, atmosphere);
  const tintColor = new THREE.Color();
  type Fleet = { body: THREE.InstancedMesh; lights: THREE.InstancedMesh; used: number };
  const fleets = {} as Record<Kind, Fleet>;
  for (const kind of Object.keys(KINDS) as Kind[]) {
    const road = kind === "car" || kind === "bus";
    const count = COUNTS[kind], scale = SCALE[kind];
    const body = new THREE.InstancedMesh(KINDS[kind].body().scale(scale, scale, scale), kind === "balloon" ? fabricMaterial : bodyMaterial, count), lights = new THREE.InstancedMesh(KINDS[kind].lights().scale(scale, scale, scale), lightMaterial, count);
    for (let i = 0; i < count; i++) {
      const key = seed(i * 3.7 + kind.length * 11);
      // Paint: mixed colours on the road, white or yellow buses, pale hulls in the air.
      body.setColorAt(i, tintColor.setHex(kind === "bus" ? (key < 0.5 ? 0xe9e6dc : 0xd2a12e) : road || kind === "hover" ? PAINT[Math.floor(key * PAINT.length)] : kind === "airship" || kind === "balloon" ? 0xffffff : 0xc4ccd3));
      const neon = kind === "balloon" ? BALLOON_NEON[i % BALLOON_NEON.length] : NEON[Math.floor(seed(i * 5.3 + 2) * NEON.length)];
      lights.setColorAt(i, tintColor.setRGB(neon[0], neon[1], neon[2]));
    }
    for (const mesh of [body, lights]) {
      mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // Main camera only: no shadow pass and no canal reflection for traffic.
      mesh.layers.set(road || kind === "bike" ? DETAIL_LAYER : TRAFFIC_LAYER);
      group.add(mesh);
    }
    fleets[kind] = { body, lights, used: 0 };
  }

  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), quaternion = new THREE.Quaternion(), tilt = new THREE.Quaternion();
  const size = new THREE.Vector3(1, 1, 1), hidden = new THREE.Vector3(0, 0, 0);
  const yAxis = new THREE.Vector3(0, 1, 0), xAxis = new THREE.Vector3(1, 0, 0);
  /**
   * Place the next instance of a kind. `lit` 0 hides its lights (a strobe between
   * flashes). An instance that is out of range is still placed, at zero size, so
   * every vehicle keeps its slot and with it its paint and neon colour.
   */
  const put = (kind: Kind, x: number, y: number, z: number, yaw: number, pitch = 0, lit = 1, shown = 1) => {
    const fleet = fleets[kind];
    if (fleet.used >= COUNTS[kind]) return;
    quaternion.setFromAxisAngle(yAxis, yaw);
    if (pitch) quaternion.multiply(tilt.setFromAxisAngle(xAxis, pitch));
    // A vehicle at the end of its run shrinks away rather than vanishing in one frame.
    matrix.compose(position.set(x, y, z), quaternion, shown >= 1 ? size : hidden.setScalar(Math.max(0, shown)));
    fleet.body.setMatrixAt(fleet.used, matrix);
    if (!lit) matrix.compose(position, quaternion, hidden.setScalar(0));
    fleet.lights.setMatrixAt(fleet.used, matrix);
    fleet.used++;
  };
  /** Fade near both ends of a run of length `window`, given how far along it `local` is. */
  const ends = (local: number, window: number, margin: number) => Math.max(0, Math.min(1, local / margin, (window - local) / margin));
  const balloonTint = new THREE.Color();

  /** `travel` scrolls the district past the camera; `elapsed` moves each vehicle along its lane. */
  const update = (elapsed: number, travel: number, night: number) => {
    for (const fleet of Object.values(fleets)) fleet.used = 0;
    // Neon and running lights stay on by day, as on a real street, and carry the scene at night.
    lightMaterial.color.setScalar(0.95 + night * 1.5);
    // Only a faint warmth from the burner, so the gores still read against the night sky.
    fabricMaterial.emissiveIntensity = night * 0.1;
    for (const lane of AVENUES) for (const slot of lane.slots) {
      const local = wrap(slot.at - travel + lane.speed * elapsed, lane.window);
      put(slot.kind, lane.x + (slot.kind === "bike" ? lane.direction * 1.2 : 0), STREET, lane.window * 0.45 - local, lane.direction > 0 ? 0 : Math.PI, 0, 1, ends(local, lane.window, 500));
    }
    // Bridges: up a ramp, across the canal on the high deck, and down again on the far side.
    BRIDGES.forEach((lanes, b) => {
      const z = blockZ(b * 3, travel) - 285, near = Math.abs(z) < 7000 ? 1 : 0;
      for (const lane of lanes) for (const slot of lane.slots) {
        const x = wrap(slot.at + lane.speed * elapsed, BRIDGE_SPAN) - BRIDGE_SPAN / 2, over = Math.abs(x) - DECK_HALF;
        const y = over > 0 ? DECK - (over / RAMP) * (DECK - STREET) : DECK, slope = over > 0 ? (-Math.sign(x) * (DECK - STREET)) / RAMP : 0;
        put(slot.kind, x, y, z + lane.x, lane.direction > 0 ? -Math.PI / 2 : Math.PI / 2, Math.atan(slope * lane.direction), 1, near * ends(x + BRIDGE_SPAN / 2, BRIDGE_SPAN, 60));
      }
    });
    // Hover cars cross the canal above some cross streets, one lane each way, far under the aircraft.
    let hovers = 0;
    for (let block = 0; block < BLOCKS; block++) {
      const z = blockZ(block, travel) + 95, near = Math.abs(z) < 6400 ? 1 : 0;
      for (const direction of [-1, 1]) {
        const key = 500 + block * 2 + (direction > 0 ? 1 : 0);
        if (seed(key) < 0.45) continue;
        const speed = (30 + seed(key + 17) * 22) * direction, local = wrap(seed(key + 3) * 1500 + speed * elapsed, 1500);
        put("hover", local - 750, (direction > 0 ? 104 : 122) + Math.sin(elapsed * 0.7 + key) * 1.5, z + direction * 6, direction > 0 ? -Math.PI / 2 : Math.PI / 2, 0, 1, near * ends(local, 1500, 120));
        hovers++;
      }
    }
    // Sky lanes between the towers, well to the side of the flight line; every vehicle has its own run length.
    for (let i = 0; i < COUNTS.hover - hovers + COUNTS.freighter; i++) {
      const kind: Kind = i < COUNTS.hover - hovers ? "hover" : "freighter", side = seed(i + 41) < 0.5 ? 1 : -1, level = Math.floor(seed(i + 61) * 4);
      const speed = (kind === "hover" ? 40 + seed(i + 9) * 48 : 20 + seed(i + 9) * 8) * side, window = 6000 + seed(i + 27) * 4000;
      const local = wrap(seed(i + 3) * window - travel + speed * elapsed, window);
      put(kind, side * (100 + seed(i + 8) * 140), 95 + level * 62 + Math.sin(elapsed * 0.6 + i) * 2.2, window * 0.45 - local, side > 0 ? 0 : Math.PI, 0, 1, ends(local, window, 600));
    }
    // Drones: couriers along the banks, crossers over the water, a few hovering on station.
    for (let i = 0; i < COUNTS.drone; i++) {
      const strobe = Math.floor(elapsed * 1.6 + seed(i + 70) * 5) % 3 === 0 ? 1 : 0, bob = Math.sin(elapsed * 1.7 + i * 2.3) * 1.4, role = seed(i + 77);
      if (role < 0.4) {
        const side = seed(i + 1) < 0.5 ? 1 : -1, speed = (14 + seed(i + 21) * 18) * (seed(i + 5) < 0.5 ? 1 : -1), window = 3000 + seed(i + 29) * 2400;
        const local = wrap(seed(i) * window - travel + speed * elapsed, window);
        put("drone", side * (95 + seed(i + 12) * 150), 42 + seed(i + 30) * 170 + bob, window * 0.45 - local, speed > 0 ? 0 : Math.PI, 0, strobe, ends(local, window, 200));
      } else if (role < 0.75) {
        const z = blockZ(Math.floor(seed(i + 15) * BLOCKS), travel) + 95 + seed(i + 44) * 40;
        const direction = seed(i + 6) < 0.5 ? 1 : -1, speed = (16 + seed(i + 23) * 14) * direction, local = wrap(seed(i + 2) * 700 + speed * elapsed, 700);
        put("drone", local - 350, 100 + seed(i + 31) * 38 + bob, z, direction > 0 ? -Math.PI / 2 : Math.PI / 2, 0, strobe, (Math.abs(z) < 6000 ? 1 : 0) * ends(local, 700, 60));
      } else {
        const z = blockZ(Math.floor(seed(i + 16) * BLOCKS), travel) - 120 - seed(i + 45) * 400;
        put("drone", (seed(i + 3) < 0.5 ? 1 : -1) * (268 + seed(i + 13) * 60), 70 + seed(i + 32) * 200 + bob * 1.6, z, elapsed * 0.35 + i, 0, strobe, Math.abs(z) < 6000 ? 1 : 0);
      }
    }
    // Tilt-rotor transports high above the sky lanes, and advertising airships drifting down the canal.
    for (let i = 0; i < COUNTS.vtol; i++) {
      const side = i % 2 ? 1 : -1, speed = (52 + seed(i + 83) * 24) * (seed(i + 84) < 0.4 ? -1 : 1), window = 10000 + seed(i + 85) * 4000;
      const local = wrap(seed(i + 82) * window - travel + speed * elapsed, window);
      put("vtol", side * (150 + seed(i + 80) * 90) + Math.sin(elapsed * 0.11 + i) * 14, 540 + seed(i + 81) * 160, window * 0.45 - local, speed > 0 ? 0 : Math.PI, 0, 1, ends(local, window, 800));
    }
    for (let i = 0; i < COUNTS.airship; i++) {
      const side = i % 2 ? 1 : -1, window = 12000 + seed(i + 91) * 3000, local = wrap(seed(i + 90) * window - travel + 13 * elapsed, window);
      put("airship", side * (172 + i * 6), 250 + i * 46 + Math.sin(elapsed * 0.2 + i) * 3, window * 0.45 - local, 0, 0, 1, ends(local, window, 900));
    }
    // Hot-air balloons over the canal: carried by the wind, rising and sinking slowly as the burner fires, turning gently.
    for (let i = 0; i < COUNTS.balloon; i++) {
      const side = i % 2 ? 1 : -1, window = 9000 + seed(i + 101) * 4000, drift = (1.6 + seed(i + 102) * 2.2) * (seed(i + 103) < 0.5 ? 1 : -1);
      const local = wrap(seed(i + 104) * window - travel + drift * elapsed, window);
      // The burner fires in irregular bursts; the balloon lifts a little after each one.
      const beat = Math.floor((elapsed + i * 7.3) / 6.5), within = (elapsed + i * 7.3) / 6.5 - beat, firing = seed(beat * 3.1 + i) > 0.45 && within < 0.22 ? 1 : 0;
      const lift = Math.sin(elapsed * (0.09 + seed(i + 105) * 0.05) + i * 2) * 16;
      put("balloon", side * (122 + i * 19) + Math.sin(elapsed * 0.05 + i) * 3, 340 + seed(i + 106) * 80 + lift, window * 0.45 - local, elapsed * (0.015 + seed(i + 107) * 0.02) + i, 0, 1, ends(local, window, 900));
      const neon = BALLOON_NEON[i % BALLOON_NEON.length], glow = (0.8 + 0.2 * Math.sin(elapsed * 9 + i * 4)) * (1 + firing * 0.7);
      fleets.balloon.lights.setColorAt(i, balloonTint.setRGB(neon[0] * glow, neon[1] * glow, neon[2] * glow));
    }
    if (fleets.balloon.lights.instanceColor) fleets.balloon.lights.instanceColor.needsUpdate = true;
    for (const fleet of Object.values(fleets)) {
      fleet.body.count = fleet.lights.count = fleet.used;
      fleet.body.instanceMatrix.needsUpdate = fleet.lights.instanceMatrix.needsUpdate = true;
    }
  };
  const dispose = () => {
    for (const fleet of Object.values(fleets)) { fleet.body.geometry.dispose(); fleet.lights.geometry.dispose(); fleet.body.dispose(); fleet.lights.dispose(); }
    bodyMaterial.dispose(); lightMaterial.dispose(); fabricMaterial.dispose();
  };
  /** Vehicles placed in the last frame, per kind (for diagnostics). */
  const tally = () => (Object.keys(fleets) as Kind[]).map(kind => `${kind}:${fleets[kind].used}`).join(" ");
  return { group, update, dispose, tally };
}
