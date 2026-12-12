import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Mesh,
  type Object3D,
  Points,
  ShaderMaterial,
  Vector3,
  Vector4,
} from "three";
import type { DeskPlate } from "./desk-renderer";
import type { Rgb } from "./mascot-parts";
import { flameFragment, flameVertex, smokeFragment, smokeVertex } from "./mascot-shaders";

/**
 * The flying robot's thruster exhaust: a short flickering flame out of each
 * sole, jet-pack nozzle and (under hard thrust) palm, and soft grey smoke
 * puffs that trail behind, expand, slow down and fade.
 *
 * The flames are six camera-facing quads placed in the vertex shader from
 * two uniform arrays; the smoke is a fixed pool of point sprites in typed
 * arrays (a ring buffer), so a frame allocates nothing. Flame length and the
 * smoke rate follow the robot's thrust: hovering gives a small flame and a
 * wisp, a loop or a roll a long flame and a plume.
 */
const FLAMES = 6;
const SMOKE_MAX = 72;
/** Smoke leaves the soles and the jet pack (sources 0–3), not the palms. */
const SMOKE_SOURCES = 4;
/** Flame scale per nozzle: soles, jet pack, palms. */
const FLAME_LEN = [1, 1, 0.8, 0.8, 0.45, 0.45];
const FLAME_WIDTH = [1, 1, 0.85, 0.85, 0.7, 0.7];

const SMOKE_COLOR: Record<DeskPlate, Rgb> = {
  sunrise: [0.46, 0.43, 0.42],
  day: [0.64, 0.64, 0.65],
  dusk: [0.4, 0.36, 0.36],
  night: [0.36, 0.38, 0.44],
};
/** The flame's light colour (on the legs, the wall and the young smoke). */
export const FLAME_TINT: Rgb = [1, 0.5, 0.18];

export class Exhaust {
  readonly flames: Mesh;
  readonly smoke: Points;
  private flameA: Vector4[];
  private flameB: Vector4[];
  private pos = new Float32Array(SMOKE_MAX * 3);
  private vel = new Float32Array(SMOKE_MAX * 3);
  private age = new Float32Array(SMOKE_MAX);
  private life = new Float32Array(SMOKE_MAX);
  private size0 = new Float32Array(SMOKE_MAX);
  private alpha0 = new Float32Array(SMOKE_MAX);
  private attr = new Float32Array(SMOKE_MAX * 4);
  private next = 0;
  private carry = 0;
  private live = 0;
  private origin = new Vector3();
  private axis = new Vector3();

  constructor(
    private uniforms: Record<string, { value: unknown }>,
    /** Sole, sole, jet, jet, palm, palm anchors; each parent's -y is its exhaust axis. */
    private nozzles: Object3D[],
    private scale: number,
    materials: ShaderMaterial[],
  ) {
    this.flameA = Array.from({ length: FLAMES }, () => new Vector4());
    this.flameB = Array.from({ length: FLAMES }, () => new Vector4(0, -1, 0, 0));
    uniforms.uFlameA = { value: this.flameA };
    uniforms.uFlameB = { value: this.flameB };
    uniforms.uFlameGain = { value: 1 };
    uniforms.uTime = { value: 0 };
    uniforms.uSmokeColor = { value: new Vector3(...SMOKE_COLOR.day) };
    uniforms.uFlameTint = { value: new Vector3(...FLAME_TINT) };
    uniforms.uFlameLight = { value: [new Vector4(), new Vector4()] };

    const corners = new Float32Array(FLAMES * 4 * 3);
    const index: number[] = [];
    for (let i = 0; i < FLAMES; i++) {
      corners.set([-1, 0, i, 1, 0, i, -1, 1, i, 1, 1, i], i * 12);
      const a = i * 4;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const flameGeo = new BufferGeometry();
    flameGeo.setAttribute("position", new BufferAttribute(new Float32Array(FLAMES * 4 * 3), 3));
    flameGeo.setAttribute("aCorner", new BufferAttribute(corners, 3));
    flameGeo.setIndex(index);
    const flameMat = new ShaderMaterial({
      vertexShader: flameVertex,
      fragmentShader: flameFragment,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      premultipliedAlpha: true,
    });
    this.flames = new Mesh(flameGeo, flameMat);
    this.flames.frustumCulled = false;
    this.flames.renderOrder = 6;

    const smokeGeo = new BufferGeometry();
    smokeGeo.setAttribute("position", new BufferAttribute(this.pos, 3));
    smokeGeo.setAttribute("aSmoke", new BufferAttribute(this.attr, 4));
    const smokeMat = new ShaderMaterial({
      vertexShader: smokeVertex,
      fragmentShader: smokeFragment,
      uniforms,
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
    });
    this.smoke = new Points(smokeGeo, smokeMat);
    this.smoke.frustumCulled = false;
    // Behind the flames and the glows, over the wall.
    this.smoke.renderOrder = 3;
    materials.push(flameMat, smokeMat);
  }

  setPlate(plate: DeskPlate) {
    (this.uniforms.uSmokeColor.value as Vector3).set(...SMOKE_COLOR[plate]);
    this.uniforms.uFlameGain.value = plate === "night" ? 1.05 : plate === "day" ? 0.9 : 1;
  }

  /** No flame and no smoke: the held pose keeps only the static repulsor glow. */
  off() {
    for (const a of this.flameA) a.w = 0;
    for (const l of this.uniforms.uFlameLight.value as Vector4[]) l.w = 0;
    this.attr.fill(0);
    this.age.fill(0);
    this.life.fill(0);
    this.live = 0;
    this.carry = 0;
    this.flag();
  }

  /** True while any puff is still fading. */
  get busy() {
    return this.live > 0;
  }

  /**
   * Advance one frame. `power` is the thrust 0..1, `drift` the robot's
   * velocity (puffs inherit some of it), `lowTier` halves the pool and the rate.
   */
  update(dt: number, time: number, power: number, drift: Vector3, lowTier: boolean) {
    this.uniforms.uTime.value = time;
    const s = this.scale;
    const o = this.origin;
    const ax = this.axis;
    for (let i = 0; i < FLAMES; i++) {
      const n = this.nozzles[i];
      const e = n.matrixWorld.elements;
      o.set(e[12], e[13], e[14]);
      ax.set(-e[4], -e[5], -e[6]).normalize();
      // Palms only fire under hard thrust.
      const gate = i < 4 ? 1 : Math.min(1, Math.max(0, (power - 0.45) / 0.3));
      const len = s * (0.004 + 0.04 * power ** 1.4) * FLAME_LEN[i] * gate;
      const width = s * 0.0055 * (0.8 + 0.3 * power) * FLAME_WIDTH[i];
      this.flameA[i].set(o.x, o.y, o.z, len);
      this.flameB[i].set(ax.x, ax.y, ax.z, width);
    }
    // Light from the flames: between the soles, and at the jet pack.
    const lights = this.uniforms.uFlameLight.value as Vector4[];
    const a = this.flameA;
    const b = this.flameB;
    for (let k = 0; k < 2; k++) {
      const i = k * 2;
      const reach = (a[i].w + a[i + 1].w) * 0.25;
      lights[k].set(
        (a[i].x + a[i + 1].x) / 2 + ((b[i].x + b[i + 1].x) / 2) * reach,
        (a[i].y + a[i + 1].y) / 2 + ((b[i].y + b[i + 1].y) / 2) * reach,
        (a[i].z + a[i + 1].z) / 2 + ((b[i].z + b[i + 1].z) / 2) * reach,
        (0.35 + 1.6 * power) * (k === 0 ? 1 : 0.7),
      );
    }

    // Emit: a wisp while hovering, a plume under thrust.
    const max = lowTier ? SMOKE_MAX / 2 : SMOKE_MAX;
    this.carry += dt * (5 + 55 * power * power) * (lowTier ? 0.45 : 1);
    let emitted = 0;
    while (this.carry >= 1 && emitted < 8) {
      this.carry -= 1;
      emitted++;
      const src = Math.floor(Math.random() * SMOKE_SOURCES);
      const p = this.next % max;
      this.next = (this.next + 1) % max;
      const f = a[src];
      const d = b[src];
      const speed = 0.05 + 0.2 * power;
      const j = 0.012;
      this.pos[p * 3] = f.x + d.x * f.w * 0.85;
      this.pos[p * 3 + 1] = f.y + d.y * f.w * 0.85;
      this.pos[p * 3 + 2] = f.z + d.z * f.w * 0.85;
      this.vel[p * 3] = d.x * speed + drift.x * 0.3 + (Math.random() - 0.5) * j;
      this.vel[p * 3 + 1] = d.y * speed + drift.y * 0.3 + (Math.random() - 0.5) * j;
      this.vel[p * 3 + 2] = d.z * speed + drift.z * 0.3 + (Math.random() - 0.5) * j;
      this.age[p] = 0;
      this.life[p] = 1.1 + Math.random() * 0.8;
      this.size0[p] = s * 0.009 * (0.8 + Math.random() * 0.45);
      this.alpha0[p] = 0.2 + 0.36 * power;
      this.attr[p * 4 + 2] = Math.random();
    }
    if (this.carry > 1) this.carry = 1;

    // Puffs slow down (drag), rise a little, grow and fade.
    const drag = Math.exp(-dt * 2.6);
    let live = 0;
    for (let p = 0; p < SMOKE_MAX; p++) {
      if (this.life[p] <= 0) continue;
      const age = this.age[p] + dt;
      const life = this.life[p];
      if (age >= life || p >= max) {
        this.life[p] = 0;
        this.attr[p * 4] = 0;
        this.attr[p * 4 + 1] = 0;
        continue;
      }
      live++;
      this.age[p] = age;
      const v = p * 3;
      this.vel[v] *= drag;
      this.vel[v + 1] = this.vel[v + 1] * drag + 0.03 * dt;
      this.vel[v + 2] *= drag;
      this.pos[v] += this.vel[v] * dt;
      this.pos[v + 1] += this.vel[v + 1] * dt;
      this.pos[v + 2] += this.vel[v + 2] * dt;
      const u = age / life;
      const fadeIn = Math.min(1, age / 0.08);
      this.attr[p * 4] = this.size0[p] * (1 + 3.6 * Math.sqrt(u));
      this.attr[p * 4 + 1] = this.alpha0[p] * fadeIn * (1 - u) ** 1.6;
      this.attr[p * 4 + 3] = Math.max(0, 1 - age / 0.2) * (0.4 + power);
    }
    this.live = live;
    this.flag();
  }

  private flag() {
    const geo = this.smoke.geometry;
    (geo.getAttribute("position") as BufferAttribute).needsUpdate = true;
    (geo.getAttribute("aSmoke") as BufferAttribute).needsUpdate = true;
  }

  dispose() {
    this.flames.geometry.dispose();
    this.smoke.geometry.dispose();
  }
}
