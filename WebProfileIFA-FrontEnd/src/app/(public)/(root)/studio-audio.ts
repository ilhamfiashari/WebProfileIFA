/**
 * Procedural Web Audio synthesizer for the studio's flying drone, IFA robot,
 * weather ambience, and F-35 aircraft.
 *
 * Zero external audio assets (CSP-safe, instant startup). All voices start
 * muted by default across every object and theme and only activate once the
 * visitor explicitly clicks a sound toggle.
 */

import type { WeatherScene } from "@/lib/local-weather";

type Listener = () => void;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function createNoiseBuffer(ctx: AudioContext, seconds = 2.4): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Pink-weighted noise (Paul Kellet's filter) for realistic air wash & jet thrust.
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
    // Cross-fade loop ends softly so looping is completely seamless.
    const fade = Math.min(1, i / 400, (length - 1 - i) / 400);
    data[i] = clamp(pink, -1, 1) * fade;
  }
  return buffer;
}

/** Short, scattered impacts on glass over the continuous wash of rain. */
function createRainPatter(ctx: AudioContext) {
  const buffer = ctx.createBuffer(2, ctx.sampleRate * 9, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let drop = 0; drop < 1250; drop++) {
      const start = Math.floor(Math.random() * samples.length);
      const pitch = 2 * Math.PI * (650 + Math.random() * 2600) / ctx.sampleRate;
      const decay = ctx.sampleRate * (0.003 + Math.random() * 0.009);
      const amplitude = 0.04 + Math.random() ** 5 * 0.32;
      for (let i = 0; i < decay * 5; i++) {
        const t = i / decay;
        const tap = Math.sin(pitch * i * (1 + 0.04 * t)) + Math.random() - 0.5;
        samples[(start + i) % samples.length] += tap * amplitude * Math.exp(-t);
      }
    }
  }
  return buffer;
}

type DroneVoice = {
  motors: OscillatorNode[];
  motorBase: number[];
  motorFilter: BiquadFilterNode;
  motorGain: GainNode;
  escOsc: OscillatorNode;
  escGain: GainNode;
  washFilter: BiquadFilterNode;
  washGain: GainNode;
  outGain: GainNode;
  panner: StereoPannerNode | null;
};

type RobotVoice = {
  subOsc: OscillatorNode;
  coreOsc: OscillatorNode;
  shimmerOsc: OscillatorNode;
  coreFilter: BiquadFilterNode;
  coreGain: GainNode;
  shimmerGain: GainNode;
  jetFilter: BiquadFilterNode;
  jetGain: GainNode;
  outGain: GainNode;
  panner: StereoPannerNode | null;
};

type WeatherVoice = {
  patter: GainNode;
  thunder: GainNode;
  rainHighFilter: BiquadFilterNode;
  rainHighGain: GainNode;
  rainLowFilter: BiquadFilterNode;
  rainLowGain: GainNode;
  windFilter: BiquadFilterNode;
  windGain: GainNode;
  outGain: GainNode;
};

type JetVoice = {
  roarFilter: BiquadFilterNode;
  roarGain: GainNode;
  burnerFilter: BiquadFilterNode;
  burnerGain: GainNode;
  buffetFilter: BiquadFilterNode;
  buffetGain: GainNode;
  shearFilter: BiquadFilterNode;
  shearGain: GainNode;
  turbineOsc1: OscillatorNode;
  turbineOsc2: OscillatorNode;
  turbineFilter: BiquadFilterNode;
  turbineGain: GainNode;
  outGain: GainNode;
  panner: StereoPannerNode | null;
};

class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private drone: DroneVoice | null = null;
  private robot: RobotVoice | null = null;
  private motion: { bus: GainNode; motor: OscillatorNode; volume: GainNode; pan: StereoPannerNode | null } | null = null;
  private lastMotionUpdate = 0;
  private weather: WeatherVoice | null = null;
  private jet: JetVoice | null = null;
  private droneEnabled = false;
  private robotEnabled = false;
  private weatherEnabled = false;
  private jetEnabled = false;
  private mascotEnabled = false;
  private unlocked = false;
  private listeners = new Set<Listener>();
  private lastDroneUpdate = 0;
  private lastRobotUpdate = 0;
  private lastJetUpdate = 0;
  private lastServoAt = 0;
  private lastGreetAt = 0;
  private weatherState: { active: boolean; scene: WeatherScene; windSpeed: number } = {
    active: false,
    scene: "clear",
    windSpeed: 10,
  };
  private weatherTimer: number | null = null;
  private nextThunderAt = 0;

  constructor() {
    if (typeof window !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) this.silenceAll();
      });
    }
  }

  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit() {
    for (const listener of this.listeners) listener();
  }

  getEnabled = () =>
    this.droneEnabled ||
    this.robotEnabled ||
    this.weatherEnabled ||
    this.jetEnabled ||
    this.mascotEnabled;
  getDroneEnabled = () => this.droneEnabled;
  getRobotEnabled = () => this.robotEnabled;
  getWeatherEnabled = () => this.weatherEnabled;
  getJetEnabled = () => this.jetEnabled;
  getMascotEnabled = () => this.mascotEnabled;
  getUnlocked = () => this.unlocked;

  /**
   * Kept as a no-op by default so random clicks never auto-enable sound:
   * audio only unlocks when the user explicitly clicks a sound button.
   */
  ensureGestureUnlock() {
    if (this.getEnabled()) this.unlock();
  }

  setEnabled(next: boolean) {
    if (next) {
      this.droneEnabled = true;
      this.robotEnabled = true;
      this.weatherEnabled = true;
      this.mascotEnabled = true;
      this.unlock();
      this.applyWeatherVoice();
    } else {
      this.droneEnabled = false;
      this.robotEnabled = false;
      this.weatherEnabled = false;
      this.jetEnabled = false;
      this.mascotEnabled = false;
      if (typeof window !== "undefined") {
        window.speechSynthesis?.cancel();
      }
      this.silenceDrone();
      this.silenceRobot();
      this.muteWeather();
      this.silenceJet();
    }
    this.emit();
  }

  toggle() {
    this.setEnabled(!this.getEnabled());
  }

  setDroneEnabled(next: boolean) {
    if (this.droneEnabled === next) return;
    this.droneEnabled = next;
    if (next) this.unlock();
    else this.silenceDrone();
    this.emit();
  }

  toggleDrone() {
    this.setDroneEnabled(!this.droneEnabled);
  }

  setRobotEnabled(next: boolean) {
    if (this.robotEnabled === next) return;
    this.robotEnabled = next;
    if (next) this.unlock();
    else this.silenceRobot();
    this.emit();
  }

  toggleRobot() {
    this.setRobotEnabled(!this.robotEnabled);
  }

  setWeatherEnabled(next: boolean) {
    if (this.weatherEnabled === next) return;
    this.weatherEnabled = next;
    if (next) {
      this.unlock();
      this.applyWeatherVoice();
    } else {
      this.muteWeather();
    }
    this.emit();
  }

  toggleWeather() {
    this.setWeatherEnabled(!this.weatherEnabled);
  }

  setJetEnabled(next: boolean) {
    if (this.jetEnabled === next) return;
    this.jetEnabled = next;
    if (next) this.unlock();
    else this.silenceJet();
    this.emit();
  }

  toggleJet() {
    this.setJetEnabled(!this.jetEnabled);
  }

  setMascotEnabled(next: boolean) {
    if (this.mascotEnabled === next) return;
    this.mascotEnabled = next;
    if (!next && typeof window !== "undefined") {
      window.speechSynthesis?.cancel();
    }
    this.emit();
  }

  toggleMascot() {
    this.setMascotEnabled(!this.mascotEnabled);
  }

  /** Must be called inside (or after) an explicit user sound toggle to start/resume AudioContext. */
  unlock() {
    if (typeof window === "undefined" || !this.getEnabled()) return false;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return false;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtor();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.85;
        this.master.connect(this.ctx.destination);
        this.noiseBuffer = createNoiseBuffer(this.ctx);
      } catch {
        return false;
      }
    }
    if (this.ctx.state === "suspended") {
      void this.ctx
        .resume()
        .then(() => {
          if (this.ctx?.state === "running") {
            this.unlocked = true;
            this.applyWeatherVoice();
            this.emit();
          }
        })
        .catch(() => {});
    }
    if (this.ctx.state === "running" && !this.unlocked) {
      this.unlocked = true;
      this.applyWeatherVoice();
      this.emit();
    }
    return this.ctx.state === "running";
  }

  private ready(): AudioContext | null {
    if (!this.getEnabled() || typeof document === "undefined" || document.hidden) return null;
    if (!this.ctx || !this.master || this.ctx.state !== "running") return null;
    return this.ctx;
  }

  private createPanner(ctx: AudioContext): StereoPannerNode | null {
    if (typeof ctx.createStereoPanner === "function") return ctx.createStereoPanner();
    return null;
  }

  private ensureDrone(ctx: AudioContext): DroneVoice {
    if (this.drone) return this.drone;
    const outGain = ctx.createGain();
    outGain.gain.value = 0;
    const panner = this.createPanner(ctx);
    if (panner) {
      outGain.connect(panner);
      panner.connect(this.master!);
    } else {
      outGain.connect(this.master!);
    }

    // 4 slightly detuned brushless motors create realistic quadcopter propeller beating.
    const motorFilter = ctx.createBiquadFilter();
    motorFilter.type = "lowpass";
    motorFilter.frequency.value = 980;
    motorFilter.Q.value = 1.5;

    const motorGain = ctx.createGain();
    motorGain.gain.value = 0.055;
    motorFilter.connect(motorGain);
    motorGain.connect(outGain);

    const motorBase = [166, 173, 180, 187];
    const motors = motorBase.map((freq, index) => {
      const osc = ctx.createOscillator();
      osc.type = index % 2 === 0 ? "triangle" : "sawtooth";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = index % 2 === 0 ? 0.34 : 0.16;
      osc.connect(g);
      g.connect(motorFilter);
      osc.start();
      return osc;
    });

    // Subtle high-frequency brushless ESC whine.
    const escOsc = ctx.createOscillator();
    escOsc.type = "sine";
    escOsc.frequency.value = 1120;
    const escGain = ctx.createGain();
    escGain.gain.value = 0.008;
    escOsc.connect(escGain);
    escGain.connect(outGain);
    escOsc.start();

    // Rotor air-wash noise.
    const washSource = ctx.createBufferSource();
    washSource.buffer = this.noiseBuffer;
    washSource.loop = true;
    const washFilter = ctx.createBiquadFilter();
    washFilter.type = "bandpass";
    washFilter.frequency.value = 720;
    washFilter.Q.value = 0.85;
    const washGain = ctx.createGain();
    washGain.gain.value = 0.065;
    washSource.connect(washFilter);
    washFilter.connect(washGain);
    washGain.connect(outGain);
    washSource.start();

    this.drone = {
      motors,
      motorBase,
      motorFilter,
      motorGain,
      escOsc,
      escGain,
      washFilter,
      washGain,
      outGain,
      panner,
    };
    return this.drone;
  }

  private ensureRobot(ctx: AudioContext): RobotVoice {
    if (this.robot) return this.robot;
    const outGain = ctx.createGain();
    outGain.gain.value = 0;
    const panner = this.createPanner(ctx);
    if (panner) {
      outGain.connect(panner);
      panner.connect(this.master!);
    } else {
      outGain.connect(this.master!);
    }

    // Warm anti-grav repulsor core + plasma harmonic.
    const coreFilter = ctx.createBiquadFilter();
    coreFilter.type = "lowpass";
    coreFilter.frequency.value = 680;
    coreFilter.Q.value = 2.1;

    const coreGain = ctx.createGain();
    coreGain.gain.value = 0.065;
    coreFilter.connect(coreGain);
    coreGain.connect(outGain);

    const subOsc = ctx.createOscillator();
    subOsc.type = "sine";
    subOsc.frequency.value = 96;
    const subMix = ctx.createGain();
    subMix.gain.value = 0.65;
    subOsc.connect(subMix);
    subMix.connect(coreFilter);
    subOsc.start();

    const coreOsc = ctx.createOscillator();
    coreOsc.type = "triangle";
    coreOsc.frequency.value = 192;
    const coreMix = ctx.createGain();
    coreMix.gain.value = 0.35;
    coreOsc.connect(coreMix);
    coreMix.connect(coreFilter);
    coreOsc.start();

    // Crystalline ion-thruster shimmer.
    const shimmerOsc = ctx.createOscillator();
    shimmerOsc.type = "sine";
    shimmerOsc.frequency.value = 576;
    const shimmerGain = ctx.createGain();
    shimmerGain.gain.value = 0.008;
    shimmerOsc.connect(shimmerGain);
    shimmerGain.connect(outGain);
    shimmerOsc.start();

    // Jet-pack afterburner exhaust whoosh.
    const jetSource = ctx.createBufferSource();
    jetSource.buffer = this.noiseBuffer;
    jetSource.loop = true;
    const jetFilter = ctx.createBiquadFilter();
    jetFilter.type = "bandpass";
    jetFilter.frequency.value = 520;
    jetFilter.Q.value = 1.05;
    const jetGain = ctx.createGain();
    jetGain.gain.value = 0.04;
    jetSource.connect(jetFilter);
    jetFilter.connect(jetGain);
    jetGain.connect(outGain);
    jetSource.start();

    this.robot = {
      subOsc,
      coreOsc,
      shimmerOsc,
      coreFilter,
      coreGain,
      shimmerGain,
      jetFilter,
      jetGain,
      outGain,
      panner,
    };
    return this.robot;
  }

  /** Update continuous quadcopter drone hum & air-wash from live flight physics. */
  updateDrone(params: { active: boolean; speed: number; accel: number; panX: number; selected: boolean }) {
    const ctx = this.droneEnabled ? this.ready() : null;
    if (!ctx) {
      if (this.drone && this.ctx) {
        this.drone.outGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }
    const now = ctx.currentTime;
    if (now - this.lastDroneUpdate < 0.032) return;
    this.lastDroneUpdate = now;

    const voice = this.ensureDrone(ctx);
    if (!params.active) {
      voice.outGain.gain.setTargetAtTime(0, now, 0.09);
      return;
    }

    const throttle = clamp(params.speed * 1.45 + params.accel * 0.35, 0, 1);
    const rpmScale = 1 + throttle * 0.44 + (params.selected ? 0.04 : 0);
    voice.motors.forEach((osc, index) => {
      // Tiny per-rotor flutter for organic quadcopter timbre.
      const flutter = Math.sin(now * (7.2 + index * 1.9)) * 1.4;
      osc.frequency.setTargetAtTime(voice.motorBase[index] * rpmScale + flutter, now, 0.06);
    });
    voice.motorFilter.frequency.setTargetAtTime(860 + throttle * 1550, now, 0.07);
    voice.motorGain.gain.setTargetAtTime(0.055 + throttle * 0.075, now, 0.07);

    voice.escOsc.frequency.setTargetAtTime(1080 + throttle * 680, now, 0.06);
    voice.escGain.gain.setTargetAtTime(0.006 + throttle * 0.026, now, 0.07);

    voice.washFilter.frequency.setTargetAtTime(640 + throttle * 920, now, 0.08);
    voice.washGain.gain.setTargetAtTime(0.055 + throttle * 0.14, now, 0.07);

    const presence = params.selected ? 0.92 : 0.46;
    voice.outGain.gain.setTargetAtTime(presence * (0.42 + throttle * 0.58), now, 0.09);
    if (voice.panner) {
      voice.panner.pan.setTargetAtTime(clamp(params.panX, -0.82, 0.82), now, 0.08);
    }
  }

  /** Update continuous flying IFA robot repulsor, jet-pack & blue evolution aura sound. */
  updateRobot(params: {
    active: boolean;
    speed: number;
    power: number;
    panX: number;
    boost: number;
    evolution?: number;
  }) {
    const ctx = this.robotEnabled ? this.ready() : null;
    if (!ctx) {
      if (this.robot && this.ctx) {
        this.robot.outGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }
    const now = ctx.currentTime;
    // Landing may be the final update. Never discard that fade-out.
    if (params.active && now - this.lastRobotUpdate < 0.032) return;
    this.lastRobotUpdate = now;

    const voice = this.ensureRobot(ctx);
    if (!params.active) {
      voice.outGain.gain.setTargetAtTime(0, now, 0.1);
      return;
    }

    // evolution is 0 (normal), 1 (Lv.1 wings), or 2 (Lv.2 overdrive + missiles).
    const evo = clamp(params.evolution ?? 0, 0, 2);
    const evoNorm = evo * 0.5;
    const thrust = clamp(
      params.power * 0.72 + params.speed * 0.55 + params.boost * 0.45 + evoNorm * 0.34,
      0,
      1,
    );
    const baseFreq = 94 + thrust * 68 + evo * 18;
    // Crackling blue plasma ki vibrato scales up from Lv.1 to Lv.2.
    const pulse = Math.sin(now * (5.8 + evo * 14)) * (1.8 + evo * 3.4);
    voice.subOsc.frequency.setTargetAtTime(baseFreq + pulse, now, 0.06);
    voice.coreOsc.frequency.setTargetAtTime(baseFreq * (2.01 + evoNorm * 0.52) + pulse * 1.6, now, 0.06);
    voice.shimmerOsc.frequency.setTargetAtTime(baseFreq * (6.02 + evoNorm * 1.6), now, 0.07);

    voice.coreFilter.frequency.setTargetAtTime(520 + thrust * 1180 + evo * 520, now, 0.07);
    voice.coreGain.gain.setTargetAtTime(0.042 + thrust * 0.085 + evoNorm * 0.036, now, 0.07);
    voice.shimmerGain.gain.setTargetAtTime(0.005 + thrust * 0.028 + evoNorm * 0.026, now, 0.07);

    voice.jetFilter.frequency.setTargetAtTime(420 + thrust * 1150 + evo * 380, now, 0.06);
    voice.jetGain.gain.setTargetAtTime(0.03 + thrust * 0.17 + evoNorm * 0.09, now, 0.06);

    // Subtle ambient hover hum that swells noticeably during fast flight, stunts & evolution.
    const targetLevel = 0.24 + thrust * 0.76;
    voice.outGain.gain.setTargetAtTime(targetLevel, now, 0.08);
    if (voice.panner) {
      voice.panner.pan.setTargetAtTime(clamp(params.panX, -0.82, 0.82), now, 0.08);
    }
  }

  silenceDrone() {
    if (this.drone && this.ctx) {
      this.drone.outGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
    }
  }

  // The panorama has a dedicated effects bus so pausing or changing a
  // maneuver fades even the tail of a one-shot without muting narration.
  updateRobotMotor(effort: number, panX: number) {
    const ctx = this.robotEnabled ? this.ready() : null;
    if (!ctx || (this.motion && ctx.currentTime - this.lastMotionUpdate < .025)) return;
    const now = ctx.currentTime;
    this.lastMotionUpdate = now;
    if (!this.motion) {
      const bus = ctx.createGain();
      const motor = ctx.createOscillator();
      const volume = ctx.createGain();
      const pan = this.createPanner(ctx);
      motor.type = "triangle";
      volume.gain.value = 0;
      motor.connect(volume);
      if (pan) {
        volume.connect(pan);
        pan.connect(bus);
      } else volume.connect(bus);
      bus.connect(this.master!);
      motor.start();
      this.motion = { bus, motor, volume, pan };
    }
    const { motor, volume, pan } = this.motion;
    const speed = clamp((effort - 12) / 200, 0, 1);
    motor.frequency.setTargetAtTime(185 + speed * 515, now, .034);
    volume.gain.setTargetAtTime(.038 * Math.sqrt(speed), now, .035);
    pan?.pan.setTargetAtTime(clamp(panX, -.8, .8), now, .04);
  }

  playRobotMotion(from: number, to: number, length: number, gain: number, wash: number, panX: number) {
    const ctx = this.robotEnabled ? this.ready() : null;
    if (!ctx || !this.motion) return;
    const { bus } = this.motion;
    this.toneBurst(ctx, from, to, ctx.currentTime, length, gain, "triangle", panX, bus);
    if (wash) this.noiseSweep(ctx, ctx.currentTime, length, from * 4, to * 3, wash,
      1.15, "bandpass", panX, panX + (to > from ? .16 : -.16), bus);
  }

  silenceRobot() {
    if (this.motion && this.ctx) {
      const now = this.ctx.currentTime;
      this.motion.bus.gain.setTargetAtTime(0, now, .009);
      this.motion.motor.stop(now + .06);
      this.motion = null;
      this.lastMotionUpdate = -1;
    }
    if (this.robot && this.ctx) {
      this.robot.outGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
    }
  }

  silenceAll() {
    this.silenceDrone();
    this.silenceRobot();
    this.silenceWeather();
    this.silenceJet();
  }

  // --- Realistic Weather Ambience (Rain, Drizzle, Storm Thunder, Wind) -----

  private ensureWeather(ctx: AudioContext): WeatherVoice {
    if (this.weather) return this.weather;
    const outGain = ctx.createGain();
    outGain.gain.value = 0;
    outGain.connect(this.master!);

    const drops = ctx.createBufferSource();
    drops.buffer = createRainPatter(ctx);
    drops.loop = true;
    const patter = ctx.createGain();
    patter.gain.value = 0;
    drops.connect(patter).connect(outGain);
    drops.start();
    const thunder = ctx.createGain();
    thunder.connect(outGain);

    // High rain patter on window glass & leaves.
    const rainHighSrc = ctx.createBufferSource();
    rainHighSrc.buffer = this.noiseBuffer;
    rainHighSrc.loop = true;
    const rainHighFilter = ctx.createBiquadFilter();
    rainHighFilter.type = "bandpass";
    rainHighFilter.frequency.value = 2100;
    rainHighFilter.Q.value = 0.65;
    const rainHighGain = ctx.createGain();
    rainHighGain.gain.value = 0;
    rainHighSrc.connect(rainHighFilter);
    rainHighFilter.connect(rainHighGain);
    rainHighGain.connect(outGain);
    rainHighSrc.start();

    // Warm low rain rumble against window/roof.
    const rainLowSrc = ctx.createBufferSource();
    rainLowSrc.buffer = this.noiseBuffer;
    rainLowSrc.loop = true;
    const rainLowFilter = ctx.createBiquadFilter();
    rainLowFilter.type = "lowpass";
    rainLowFilter.frequency.value = 460;
    rainLowFilter.Q.value = 0.7;
    const rainLowGain = ctx.createGain();
    rainLowGain.gain.value = 0;
    rainLowSrc.connect(rainLowFilter);
    rainLowFilter.connect(rainLowGain);
    rainLowGain.connect(outGain);
    rainLowSrc.start(0, 0.7);

    // Outdoor wind gusts.
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 340;
    windFilter.Q.value = 2.6;
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(outGain);
    windSrc.start(0, 1.3);

    this.weather = {
      patter,
      thunder,
      rainHighFilter,
      rainHighGain,
      rainLowFilter,
      rainLowGain,
      windFilter,
      windGain,
      outGain,
    };
    return this.weather;
  }

  private applyWeatherVoice() {
    const ctx = this.weatherEnabled ? this.ready() : null;
    if (!ctx) {
      if (this.weather && this.ctx) {
        this.weather.outGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      }
      return;
    }
    const { active, scene, windSpeed } = this.weatherState;
    const now = ctx.currentTime;
    if (!active) return;
    const voice = this.ensureWeather(ctx);
    if (this.weatherTimer === null) {
      this.weatherTimer = window.setInterval(() => this.applyWeatherVoice(), 550);
    }

    const gust = 0.78 + 0.28 * Math.sin(now * 0.65) * Math.cos(now * 0.27);
    const windFactor = clamp((windSpeed ?? 10) / 35, 0.15, 1);

    let highGain = 0;
    let highFreq = 2200;
    let lowGain = 0;
    let lowFreq = 440;
    let windG = 0;
    let windFreq = 320;

    if (scene === "storm") {
      highGain = 0.22 * gust;
      highFreq = 1950;
      lowGain = 0.26;
      lowFreq = 520;
      windG = 0.16 * gust;
      windFreq = 380 + 180 * gust;
    } else if (scene === "rain") {
      highGain = 0.15 * gust;
      highFreq = 2250;
      lowGain = 0.17;
      lowFreq = 460;
      windG = 0.08 * gust;
      windFreq = 320 + 90 * gust;
    } else if (scene === "drizzle") {
      highGain = 0.095;
      highFreq = 2650;
      lowGain = 0.07;
      lowFreq = 390;
      windG = 0.04 * gust;
      windFreq = 280;
    } else if (scene === "fog" || scene === "overcast" || scene === "snow" || scene === "dew") {
      windG = 0.045 * windFactor * gust;
      windFreq = 250 + 80 * gust;
    } else if (windSpeed > 18) {
      windG = 0.03 * windFactor * gust;
      windFreq = 290 + 70 * gust;
    }

    voice.patter.gain.setTargetAtTime(highGain * 1.25, now, 0.2);
    voice.thunder.gain.setTargetAtTime(scene === "rain" || scene === "storm" ? 1 : 0, now, 0.08);
    voice.rainHighFilter.frequency.setTargetAtTime(highFreq, now, 0.25);
    voice.rainHighGain.gain.setTargetAtTime(highGain, now, 0.25);
    voice.rainLowFilter.frequency.setTargetAtTime(lowFreq, now, 0.25);
    voice.rainLowGain.gain.setTargetAtTime(lowGain, now, 0.25);
    voice.windFilter.frequency.setTargetAtTime(windFreq, now, 0.35);
    voice.windGain.gain.setTargetAtTime(windG, now, 0.35);
    voice.outGain.gain.setTargetAtTime(1, now, 0.22);

    // Distant rumbles in rain. Window flashes reset the storm timer so a
    // double flash produces one clap. Other scenes can run without a window.
    if (scene === "storm" || scene === "rain") {
      const storm = scene === "storm";
      if (!this.nextThunderAt) {
        this.nextThunderAt = now + (storm ? 2 : 6 + Math.random() * 6);
      } else if (now >= this.nextThunderAt) {
        this.playThunder(storm ? 0.8 + Math.random() * 0.35 : 0.32);
        this.nextThunderAt = now + (storm ? 14 : 24 + Math.random() * 30);
      }
    }
  }

  lightning() {
    if (this.weatherEnabled && this.weatherState.active && this.weatherState.scene === "storm" && this.ctx) {
      this.nextThunderAt = this.ctx.currentTime + 0.45 + Math.random() * 0.7;
    }
  }

  setWeatherAmbience(active: boolean, scene: WeatherScene, windSpeed = 12) {
    if (this.weatherState.scene !== scene) this.nextThunderAt = 0;
    this.weatherState = { active, scene, windSpeed };
    if (active) this.applyWeatherVoice();
    else this.muteWeather();
  }

  silenceWeather() {
    this.weatherState.active = false;
    this.muteWeather();
  }

  // Muting a channel preserves the mounted scene for the next sound toggle.
  private muteWeather() {
    if (this.weatherTimer !== null && typeof window !== "undefined") {
      window.clearInterval(this.weatherTimer);
      this.weatherTimer = null;
    }
    this.nextThunderAt = 0;
    if (this.weather && this.ctx) {
      this.weather.outGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
    }
  }

  /** Realistic rolling thunderclap with initial crack + booming stereo low-frequency rumble tail. */
  playThunder(intensity = 1) {
    if (!this.weatherEnabled) return;
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const t = ctx.currentTime;
    const panX = (Math.random() - 0.5) * 1.4;
    const panner = this.createPanner(ctx);
    const thunder = this.ensureWeather(ctx).thunder;
    const dest: AudioNode = panner ?? thunder;
    if (panner) {
      panner.pan.value = clamp(panX, -0.8, 0.8);
      panner.connect(thunder);
    }

    // Initial high-altitude lightning crack.
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = "bandpass";
    crackFilter.frequency.setValueAtTime(1100, t);
    crackFilter.frequency.exponentialRampToValueAtTime(280, t + 0.35);
    crackFilter.Q.value = 0.9;
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.0001, t);
    crackGain.gain.linearRampToValueAtTime(0.24 * intensity, t + 0.025);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(dest);
    crack.start(t);
    crack.stop(t + 0.46);

    // Deep rolling sub-bass thunder rumble with secondary echo swell.
    const rumble = ctx.createBufferSource();
    rumble.buffer = this.noiseBuffer;
    rumble.loop = true;
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = "lowpass";
    rumbleFilter.frequency.setValueAtTime(185, t + 0.08);
    rumbleFilter.frequency.exponentialRampToValueAtTime(58, t + 3.4);
    rumbleFilter.Q.value = 1.6;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.0001, t + 0.06);
    rumbleGain.gain.linearRampToValueAtTime(0.38 * intensity, t + 0.24);
    rumbleGain.gain.linearRampToValueAtTime(0.18 * intensity, t + 0.95);
    rumbleGain.gain.linearRampToValueAtTime(0.26 * intensity, t + 1.45);
    rumbleGain.gain.exponentialRampToValueAtTime(0.0001, t + 3.6);
    rumble.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(dest);
    rumble.start(t + 0.06);
    rumble.stop(t + 3.7);
  }

  // --- Realistic F-35 Fighter Jet Flight Engine (About Page) ---------------

  private ensureJet(ctx: AudioContext): JetVoice {
    if (this.jet) return this.jet;
    const outGain = ctx.createGain();
    outGain.gain.value = 0;
    const panner = this.createPanner(ctx);
    if (panner) {
      outGain.connect(panner);
      panner.connect(this.master!);
    } else {
      outGain.connect(this.master!);
    }

    // Deep turbofan exhaust roar.
    const roarSrc = ctx.createBufferSource();
    roarSrc.buffer = this.noiseBuffer;
    roarSrc.loop = true;
    const roarFilter = ctx.createBiquadFilter();
    roarFilter.type = "lowpass";
    roarFilter.frequency.value = 420;
    roarFilter.Q.value = 1.1;
    const roarGain = ctx.createGain();
    roarGain.gain.value = 0.16;
    roarSrc.connect(roarFilter);
    roarFilter.connect(roarGain);
    roarGain.connect(outGain);
    roarSrc.start();

    // High-thrust afterburner crackle & supersonic jet wash.
    const burnerSrc = ctx.createBufferSource();
    burnerSrc.buffer = this.noiseBuffer;
    burnerSrc.loop = true;
    const burnerFilter = ctx.createBiquadFilter();
    burnerFilter.type = "bandpass";
    burnerFilter.frequency.value = 1350;
    burnerFilter.Q.value = 0.75;
    const burnerGain = ctx.createGain();
    burnerGain.gain.value = 0.04;
    burnerSrc.connect(burnerFilter);
    burnerFilter.connect(burnerGain);
    burnerGain.connect(outGain);
    burnerSrc.start(0, 0.9);

    // High-G & High-AoA airframe aerodynamic buffet rumble.
    const buffetSrc = ctx.createBufferSource();
    buffetSrc.buffer = this.noiseBuffer;
    buffetSrc.loop = true;
    const buffetFilter = ctx.createBiquadFilter();
    buffetFilter.type = "lowpass";
    buffetFilter.frequency.value = 150;
    buffetFilter.Q.value = 2.6;
    const buffetGain = ctx.createGain();
    buffetGain.gain.value = 0.0001;
    buffetSrc.connect(buffetFilter);
    buffetFilter.connect(buffetGain);
    buffetGain.connect(outGain);
    buffetSrc.start(0, 1.5);

    // Wing-vortex & roll/dive airflow wind-shear whistle.
    const shearSrc = ctx.createBufferSource();
    shearSrc.buffer = this.noiseBuffer;
    shearSrc.loop = true;
    const shearFilter = ctx.createBiquadFilter();
    shearFilter.type = "bandpass";
    shearFilter.frequency.value = 1100;
    shearFilter.Q.value = 2.1;
    const shearGain = ctx.createGain();
    shearGain.gain.value = 0.0001;
    shearSrc.connect(shearFilter);
    shearFilter.connect(shearGain);
    shearGain.connect(outGain);
    shearSrc.start(0, 0.35);

    // Pratt & Whitney F135 compressor turbine whine.
    const turbineFilter = ctx.createBiquadFilter();
    turbineFilter.type = "bandpass";
    turbineFilter.frequency.value = 740;
    turbineFilter.Q.value = 2.4;
    const turbineGain = ctx.createGain();
    turbineGain.gain.value = 0.022;
    turbineFilter.connect(turbineGain);
    turbineGain.connect(outGain);

    const turbineOsc1 = ctx.createOscillator();
    turbineOsc1.type = "sawtooth";
    turbineOsc1.frequency.value = 290;
    const tMix1 = ctx.createGain();
    tMix1.gain.value = 0.55;
    turbineOsc1.connect(tMix1);
    tMix1.connect(turbineFilter);
    turbineOsc1.start();

    const turbineOsc2 = ctx.createOscillator();
    turbineOsc2.type = "sine";
    turbineOsc2.frequency.value = 870;
    const tMix2 = ctx.createGain();
    tMix2.gain.value = 0.35;
    turbineOsc2.connect(tMix2);
    tMix2.connect(turbineFilter);
    turbineOsc2.start();

    this.jet = {
      roarFilter,
      roarGain,
      burnerFilter,
      burnerGain,
      buffetFilter,
      buffetGain,
      shearFilter,
      shearGain,
      turbineOsc1,
      turbineOsc2,
      turbineFilter,
      turbineGain,
      outGain,
      panner,
    };
    return this.jet;
  }

  /** Update continuous F-35 fighter jet sound from live throttle, attitude, G-load, AoA & maneuvers. */
  updateJet(params: {
    active: boolean;
    speedNorm: number;
    burner: number;
    view: "fps" | "tps";
    maneuvering: boolean;
    bank?: number;
    pitch?: number;
    g?: number;
    aoa?: number;
    rollRate?: number;
    pitchRate?: number;
  }) {
    const ctx = this.jetEnabled ? this.ready() : null;
    if (!ctx) {
      if (this.jet && this.ctx) {
        this.jet.outGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
      }
      return;
    }
    const now = ctx.currentTime;
    if (now - this.lastJetUpdate < 0.04) return;
    this.lastJetUpdate = now;

    const voice = this.ensureJet(ctx);
    if (!params.active) {
      voice.outGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }

    const spd = clamp(params.speedNorm, 0, 1);
    const bank = params.bank ?? 0;
    const pitch = params.pitch ?? 0;
    const gForce = Math.max(1, params.g ?? 1);
    const aoa = Math.max(0, params.aoa ?? 2);
    const rollVel = Math.abs(params.rollRate ?? 0);
    const pitchVel = Math.abs(params.pitchRate ?? 0);

    const gLoad = clamp((gForce - 1.05) / 3.2, 0, 1);
    const aoaLoad = clamp((aoa - 4.5) / 14, 0, 1);
    const rollEnergy = clamp((Math.abs(bank) / 36) * 0.55 + (rollVel / 65) * 0.7, 0, 1);
    const diveEnergy = clamp(-pitch / 16, 0, 1);
    const climbEnergy = clamp(pitch / 16, 0, 1);
    const ab = clamp(
      params.burner + (params.maneuvering ? 0.3 : 0) + climbEnergy * 0.2 + gLoad * 0.22,
      0,
      1,
    );
    const cockpitMuffle = params.view === "fps" ? 0.65 : 1;
    const flutter = 1 + Math.sin(now * (11.5 + gLoad * 10)) * (0.03 + gLoad * 0.045) * (0.4 + ab);

    voice.roarFilter.frequency.setTargetAtTime(
      (280 + spd * 540 + ab * 520 + gLoad * 240) * cockpitMuffle,
      now,
      0.08,
    );
    voice.roarGain.gain.setTargetAtTime(
      (0.12 + spd * 0.14 + ab * 0.12 + gLoad * 0.06) * flutter,
      now,
      0.08,
    );

    voice.burnerFilter.frequency.setTargetAtTime(
      (920 + spd * 780 + ab * 950 + diveEnergy * 420) * cockpitMuffle,
      now,
      0.08,
    );
    voice.burnerGain.gain.setTargetAtTime(
      (0.025 + spd * 0.06 + ab * 0.16) * cockpitMuffle,
      now,
      0.08,
    );

    // Aerodynamic airframe buffet when pulling G-force or high AoA.
    const buffetIntensity = clamp(gLoad * 0.78 + aoaLoad * 0.65 + (pitchVel / 45) * 0.25, 0, 1);
    const buffetPulse = 0.8 + 0.2 * Math.sin(now * (21 + buffetIntensity * 14));
    voice.buffetFilter.frequency.setTargetAtTime(110 + buffetIntensity * 175, now, 0.07);
    voice.buffetGain.gain.setTargetAtTime(
      (0.0001 + buffetIntensity * 0.22) * buffetPulse,
      now,
      0.07,
    );

    // Wing-vortex wind shear sweeping with bank, roll rate, and dives.
    const shearIntensity = clamp(rollEnergy * 0.75 + diveEnergy * 0.8 + (params.maneuvering ? 0.22 : 0), 0, 1);
    voice.shearFilter.frequency.setTargetAtTime(
      (680 + spd * 520 + rollEnergy * 720 + diveEnergy * 980) * cockpitMuffle,
      now,
      0.07,
    );
    voice.shearGain.gain.setTargetAtTime(
      (0.0001 + shearIntensity * 0.11) * cockpitMuffle,
      now,
      0.07,
    );

    const turbineBase = 240 + spd * 240 + ab * 95 + climbEnergy * 42 - diveEnergy * 18;
    voice.turbineOsc1.frequency.setTargetAtTime(turbineBase, now, 0.08);
    voice.turbineOsc2.frequency.setTargetAtTime(turbineBase * 3.01, now, 0.08);
    voice.turbineFilter.frequency.setTargetAtTime(turbineBase * 2.4 * cockpitMuffle, now, 0.08);
    voice.turbineGain.gain.setTargetAtTime(0.014 + spd * 0.022 + ab * 0.014, now, 0.08);

    if (voice.panner) {
      voice.panner.pan.setTargetAtTime(clamp(bank / 65, -0.45, 0.45), now, 0.1);
    }
    voice.outGain.gain.setTargetAtTime(params.view === "fps" ? 0.7 : 0.9, now, 0.1);
  }

  /** Choreographed F-35 maneuver SFX matched to each aerobatic figure (respects jetEnabled). */
  playJetManeuver(kind: string, view: "fps" | "tps" = "tps") {
    if (!this.jetEnabled || !this.unlock()) return;
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const m = view === "fps" ? 0.76 : 1;

    switch (kind) {
      case "climb":
        // Deep afterburner punch + ascending turbine surge.
        this.toneBurst(ctx, 115, 290, t, 1.3, 0.085 * m, "sawtooth", 0);
        this.noiseSweep(ctx, t, 1.6, 260, 1450 * m, 0.22 * m, 1.1, "bandpass", 0, 0);
        break;
      case "dive":
        // High-speed plunging wind whistle + pressure rush.
        this.noiseSweep(ctx, t, 1.8, 620, 2400 * m, 0.2 * m, 2.2, "bandpass", 0, 0);
        this.toneBurst(ctx, 420, 185, t + 0.1, 1.5, 0.055 * m, "triangle", 0);
        break;
      case "roll-left":
      case "roll-right": {
        const s = kind === "roll-left" ? -1 : 1;
        // 360° wing-slice Doppler whoosh panning across stereo.
        this.noiseSweep(ctx, t, 1.45, 420, 1850 * m, 0.22 * m, 1.8, "bandpass", -s * 0.65, s * 0.65);
        this.toneBurst(ctx, 260, 520, t + 0.1, 0.6, 0.055 * m, "sine", s * 0.4);
        this.toneBurst(ctx, 520, 240, t + 0.7, 0.65, 0.05 * m, "sine", -s * 0.4);
        break;
      }
      case "yaw-left":
      case "yaw-right": {
        const s = kind === "yaw-left" ? -1 : 1;
        // Lateral rudder side-slip air-buffet sweep.
        this.noiseSweep(ctx, t, 1.35, 340, 1120 * m, 0.18 * m, 1.5, "bandpass", 0, s * 0.75);
        this.toneBurst(ctx, 220, 310, t + 0.05, 0.45, 0.042 * m, "triangle", s * 0.5);
        break;
      }
      case "high-g":
        // Heavy G-load airframe buffet rumble + roaring afterburner crackle.
        this.noiseSweep(ctx, t, 2.2, 160, 420, 0.28 * m, 2.4, "lowpass", -0.35, 0.55);
        this.noiseSweep(ctx, t + 0.15, 2.0, 780, 2150 * m, 0.22 * m, 1.2, "bandpass", 0.35, -0.35);
        this.toneBurst(ctx, 95, 210, t + 0.1, 1.8, 0.08 * m, "sawtooth", 0.25);
        break;
      case "barrel":
        // Helical stereo-sweeping Doppler corkscrew whoosh.
        this.noiseSweep(ctx, t, 1.25, 460, 1950 * m, 0.21 * m, 1.9, "bandpass", -0.7, 0.7);
        this.noiseSweep(ctx, t + 1.15, 1.35, 1750 * m, 440, 0.19 * m, 1.7, "bandpass", 0.7, -0.5);
        this.toneBurst(ctx, 220, 560, t + 0.15, 1.1, 0.055 * m, "triangle", 0);
        break;
      case "split-s":
        // Snappy roll slice -> screaming inverted dive -> thunderous pull-out burner.
        this.noiseSweep(ctx, t, 0.85, 520, 1700 * m, 0.18 * m, 2.0, "bandpass", -0.6, 0.6);
        this.noiseSweep(ctx, t + 0.9, 1.5, 650, 2600 * m, 0.24 * m, 2.1, "bandpass", 0, 0);
        this.noiseSweep(ctx, t + 2.1, 1.4, 210, 1300 * m, 0.28 * m, 1.1, "bandpass", 0, 0);
        this.toneBurst(ctx, 110, 320, t + 2.05, 1.25, 0.095 * m, "sawtooth", 0);
        break;
      case "scissors":
      case "rolling-scissors":
        // Rhythmic alternating left-right stereo air-slice bursts.
        for (let i = 0; i < 4; i++) {
          const s = i % 2 === 0 ? -1 : 1;
          const start = t + i * 0.78;
          this.noiseSweep(
            ctx,
            start,
            0.72,
            420,
            (kind === "rolling-scissors" ? 2150 : 1550) * m,
            0.2 * m,
            1.8,
            "bandpass",
            -s * 0.75,
            s * 0.75,
          );
          this.toneBurst(ctx, 210 + i * 25, 480 + i * 35, start, 0.42, 0.045 * m, "triangle", s * 0.5);
        }
        break;
      case "spiral":
        // Descending helical vortex dive whistle + pulsing engine thrust.
        this.noiseSweep(ctx, t, 2.4, 520, 2350 * m, 0.22 * m, 2.4, "bandpass", -0.65, 0.65);
        this.noiseSweep(ctx, t + 1.2, 2.0, 2200 * m, 460, 0.2 * m, 1.8, "bandpass", 0.65, -0.65);
        this.toneBurst(ctx, 480, 150, t + 0.1, 2.3, 0.065 * m, "sawtooth", 0);
        break;
      case "cobra":
        // Massive high-AoA airbrake stall buffet -> deep shudder -> twin-stage afterburner blast!
        this.noiseSweep(ctx, t, 1.55, 150, 520, 0.34 * m, 2.0, "lowpass", 0, 0);
        this.noiseSweep(ctx, t + 0.25, 1.35, 900, 320, 0.24 * m, 1.4, "bandpass", -0.3, 0.3);
        this.toneBurst(ctx, 280, 92, t + 0.1, 1.3, 0.08 * m, "sawtooth", 0);
        // Recovery afterburner slam.
        this.toneBurst(ctx, 88, 360, t + 1.65, 1.4, 0.11 * m, "sawtooth", 0);
        this.noiseSweep(ctx, t + 1.6, 1.7, 320, 2100 * m, 0.3 * m, 1.0, "bandpass", 0, 0);
        break;
      default:
        this.noiseSweep(ctx, t, 1.2, 380, 1450 * m, 0.18 * m, 1.4, "bandpass", -0.35, 0.35);
        break;
    }
  }

  silenceJet() {
    if (this.jet && this.ctx) {
      this.jet.outGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    }
  }

  // --- Discrete Realistic One-Shot SFX ------------------------------------

  private toneBurst(
    ctx: AudioContext,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    type: OscillatorType = "sine",
    panX = 0,
    output: AudioNode = this.master!,
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    const panner = this.createPanner(ctx);
    osc.connect(gain);
    if (panner) {
      panner.pan.value = clamp(panX, -0.85, 0.85);
      gain.connect(panner);
      panner.connect(output);
    } else {
      gain.connect(output);
    }
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  /** Stereo-panned filtered noise sweep for aerodynamic whooshes, plasma slashes & rocket trails. */
  private noiseSweep(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    startFreq: number,
    endFreq: number,
    peakGain: number,
    q = 1.4,
    filterType: BiquadFilterType = "bandpass",
    panStart = 0,
    panEnd = panStart,
    output: AudioNode = this.master!,
  ) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(30, startFreq), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), startTime + duration * 0.88);
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.14, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    src.connect(filter);
    filter.connect(gain);
    const panner = this.createPanner(ctx);
    if (panner) {
      panner.pan.setValueAtTime(clamp(panStart, -0.85, 0.85), startTime);
      if (panEnd !== panStart) {
        panner.pan.linearRampToValueAtTime(clamp(panEnd, -0.85, 0.85), startTime + duration);
      }
      gain.connect(panner);
      panner.connect(output);
    } else {
      gain.connect(output);
    }
    src.start(startTime, Math.random() * 1.2);
    src.stop(startTime + duration + 0.05);
  }

  /** Tactical flashlight click + relay chirp when toggling drone searchlight. */
  playDroneLight(on: boolean, panX = 0) {
    if (!this.droneEnabled || !this.unlock()) return;
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Crisp switch click transient.
    this.toneBurst(ctx, on ? 1400 : 950, on ? 2200 : 520, t, 0.032, 0.06, "triangle", panX);
    // Soft electronic confirm tone.
    this.toneBurst(ctx, on ? 880 : 660, on ? 1320 : 440, t + 0.028, 0.085, 0.055, "sine", panX);
  }

  /** Authentic ESC startup / disarm chime when piloting the drone. */
  playDroneSelect(selected: boolean, panX = 0) {
    if (!this.droneEnabled || !this.unlock()) return;
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = selected ? [1046, 1318, 1568] : [1318, 988];
    notes.forEach((freq, i) => {
      this.toneBurst(ctx, freq, freq * 1.01, t + i * 0.055, 0.075, 0.045, "sine", panX);
    });
  }

  /** Subtle gimbal stepper servo tick when aiming the drone camera. */
  playDroneServo(panX = 0) {
    if (!this.droneEnabled) return;
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    if (t - this.lastServoAt < 0.09) return;
    this.lastServoAt = t;
    this.toneBurst(ctx, 420, 560, t, 0.045, 0.024, "triangle", panX);
  }

  /** Repulsor turbine spool-up when the IFA robot launches on a flight path. */
  playRobotTakeoff(panX = 0) {
    if (!this.robotEnabled) return;
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.toneBurst(ctx, 180, 520, t, 0.28, 0.055, "sine", panX);
    this.toneBurst(ctx, 360, 1080, t + 0.02, 0.24, 0.03, "triangle", panX);
  }

  /** Turbo-jet flyby + playful harmonic chirp (fallback stunt sound). */
  playRobotStunt(panX = 0) {
    this.playRobotManeuver("scout-loop", panX);
  }

  /**
   * Choreographed sound effects matched to each of the 12 flying robot maneuvers
   * across Level 0 (Scout), Level 1 (Blue Wings), and Level 2 (Overdrive Combat).
   */
  playRobotManeuver(id: string, panX = 0) {
    if (!this.robotEnabled || !this.unlock()) return;
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const p = clamp(panX, -0.75, 0.75);

    switch (id) {
      // --- LEVEL 0 (Default Scout) ---
      case "scout-loop":
        this.toneBurst(ctx, 210, 740, t, 0.72, 0.07, "triangle", p);
        this.toneBurst(ctx, 740, 260, t + 0.72, 0.75, 0.06, "triangle", -p * 0.4);
        this.noiseSweep(ctx, t + 0.05, 1.35, 380, 1420, 0.14, 1.5, "bandpass", p, -p * 0.3);
        break;
      case "barrel-roll":
        this.toneBurst(ctx, 520, 1180, t, 0.12, 0.05, "sine", p);
        this.noiseSweep(ctx, t + 0.04, 1.2, 420, 1950, 0.16, 2.2, "bandpass", p, -p);
        this.toneBurst(ctx, 180, 620, t + 0.08, 0.9, 0.065, "triangle", 0);
        break;
      case "figure-eight":
        this.noiseSweep(ctx, t, 1.1, 360, 1280, 0.14, 1.6, "bandpass", 0.55, -0.55);
        this.noiseSweep(ctx, t + 1.05, 1.15, 360, 1280, 0.14, 1.6, "bandpass", -0.55, 0.55);
        this.toneBurst(ctx, 260, 480, t + 0.1, 0.85, 0.045, "sine", 0.35);
        this.toneBurst(ctx, 280, 520, t + 1.1, 0.85, 0.045, "sine", -0.35);
        break;
      case "hover-salute":
        // Twin gyro-pirouette whirls + upbeat 3-note scout salute chime!
        this.toneBurst(ctx, 320, 780, t, 0.38, 0.055, "sine", p);
        this.toneBurst(ctx, 360, 860, t + 0.42, 0.38, 0.055, "sine", p);
        this.toneBurst(ctx, 880, 890, t + 0.86, 0.09, 0.055, "sine", p);
        this.toneBurst(ctx, 1174, 1185, t + 0.96, 0.09, 0.058, "sine", p);
        this.toneBurst(ctx, 1568, 1580, t + 1.06, 0.16, 0.062, "sine", p);
        break;

      // --- LEVEL 1 (Blue Evolution + Plasma Wings) ---
      case "wing-split-s":
        // Supersonic wing-fold snap -> screaming sapphire dive -> air-brake flare.
        this.toneBurst(ctx, 420, 1240, t, 0.22, 0.065, "sawtooth", p);
        this.noiseSweep(ctx, t + 0.18, 1.15, 680, 2800, 0.2, 2.0, "bandpass", 0.4, -0.5);
        this.noiseSweep(ctx, t + 1.25, 0.85, 1900, 420, 0.18, 1.3, "bandpass", -0.4, 0.3);
        break;
      case "phoenix-vortex":
        // Ascending blue plasma helix with shimmering harmonic sweeps.
        this.toneBurst(ctx, 160, 980, t, 1.65, 0.075, "sawtooth", 0);
        this.toneBurst(ctx, 640, 2150, t + 0.15, 1.4, 0.042, "sine", 0);
        this.noiseSweep(ctx, t, 1.75, 420, 2600, 0.2, 2.4, "bandpass", -0.55, 0.55);
        break;
      case "wing-scythe":
        // Quad razor-sharp alternating plasma wing slashes across stereo!
        for (let i = 0; i < 4; i++) {
          const s = i % 2 === 0 ? 1 : -1;
          const start = t + i * 0.48;
          this.noiseSweep(ctx, start, 0.44, 780, 3100, 0.2, 2.3, "bandpass", s * 0.72, -s * 0.72);
          this.toneBurst(ctx, 420 + i * 90, 1480 + i * 110, start, 0.22, 0.048, "triangle", -s * 0.4);
        }
        break;
      case "sky-dive-flare":
        // Plunging supersonic dive whistle -> dramatic mid-air plasma wing-flare shockwave!
        this.noiseSweep(ctx, t, 1.05, 520, 2900, 0.19, 2.2, "bandpass", 0, 0);
        this.toneBurst(ctx, 820, 190, t + 0.05, 0.95, 0.06, "triangle", 0);
        // Flare shockwave boom.
        this.toneBurst(ctx, 145, 42, t + 1.12, 0.36, 0.11, "sine", 0);
        this.noiseSweep(ctx, t + 1.1, 0.72, 2400, 320, 0.24, 1.2, "bandpass", -0.4, 0.4);
        break;

      // --- LEVEL 2 (Overdrive Blue + Red Eyes + Combat Missiles) ---
      case "strafe-barrage":
        // Gunship overdrive growl + crimson radar lock triple-beep.
        this.toneBurst(ctx, 110, 280, t, 1.45, 0.09, "sawtooth", 0.65);
        this.noiseSweep(ctx, t, 1.65, 360, 2200, 0.22, 1.5, "bandpass", 0.7, -0.7);
        for (let i = 0; i < 3; i++) {
          this.toneBurst(ctx, 1620, 1660, t + 0.18 + i * 0.11, 0.06, 0.046, "sine", 0.3 - i * 0.25);
        }
        break;
      case "orbital-strike":
        // 360° orbiting ion roar + dual tactical target-lock pings.
        this.noiseSweep(ctx, t, 1.2, 420, 1950, 0.2, 1.8, "bandpass", 0.75, -0.75);
        this.noiseSweep(ctx, t + 1.15, 1.35, 1850, 480, 0.2, 1.8, "bandpass", -0.75, 0.75);
        this.toneBurst(ctx, 1440, 1920, t + 0.65, 0.09, 0.048, "sine", 0);
        this.toneBurst(ctx, 1680, 2240, t + 1.45, 0.09, 0.048, "sine", 0);
        break;
      case "evasive-jink":
        // Triple rapid high-G snap-dodge thruster bursts + barrel whine!
        for (let i = 0; i < 3; i++) {
          const s = i % 2 === 0 ? -1 : 1;
          const start = t + i * 0.42;
          this.toneBurst(ctx, 190, 62, start, 0.12, 0.095, "triangle", s * 0.65);
          this.noiseSweep(ctx, start + 0.02, 0.36, 900, 2700, 0.2, 1.9, "bandpass", s * 0.7, -s * 0.7);
        }
        this.toneBurst(ctx, 320, 1340, t + 0.1, 1.1, 0.055, "sawtooth", 0);
        break;
      case "overdrive-nova":
        // Deep charging bass buildup -> massive radial nova shockwave + electric resonance!
        this.toneBurst(ctx, 75, 680, t, 0.82, 0.095, "sawtooth", 0);
        this.toneBurst(ctx, 220, 1760, t + 0.1, 0.72, 0.055, "triangle", 0);
        this.noiseSweep(ctx, t, 0.8, 280, 2600, 0.18, 1.5, "bandpass", 0, 0);
        // Nova blast detonation at apex.
        this.toneBurst(ctx, 130, 30, t + 0.84, 0.52, 0.15, "sine", 0);
        this.noiseSweep(ctx, t + 0.82, 0.95, 2900, 220, 0.28, 1.1, "lowpass", -0.5, 0.5);
        this.toneBurst(ctx, 1520, 2480, t + 0.92, 0.24, 0.05, "sine", 0);
        break;
      default:
        this.toneBurst(ctx, 640, 1120, t, 0.09, 0.055, "sine", p);
        this.toneBurst(ctx, 160, 680, t + 0.04, 0.42, 0.065, "triangle", p);
        break;
    }
  }

  /** Friendly soft harmonic beep when hovering over the robot. */
  playRobotGreet(panX = 0) {
    if (!this.robotEnabled) return;
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    if (t - this.lastGreetAt < 1.2) return;
    this.lastGreetAt = t;
    this.toneBurst(ctx, 740, 960, t, 0.065, 0.03, "sine", panX);
    this.toneBurst(ctx, 960, 1220, t + 0.065, 0.075, 0.026, "sine", panX);
  }

  /** Dramatic blue Evolution power-up (Lv.1 wings, Lv.2 overdrive + weapon bay lock) or power-down. */
  playRobotEvolution(level: 0 | 1 | 2, panX = 0) {
    if (!this.robotEnabled || !this.unlock()) return;
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const emitNoiseBurst = (
      startFreq: number,
      endFreq: number,
      dur: number,
      peak: number,
      q = 1.4,
      delay = 0,
    ) => {
      if (!this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(startFreq, t + delay);
      filter.frequency.exponentialRampToValueAtTime(endFreq, t + delay + dur * 0.8);
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t + delay);
      gain.gain.linearRampToValueAtTime(peak, t + delay + Math.min(0.12, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
      src.connect(filter);
      filter.connect(gain);
      const panner = this.createPanner(ctx);
      if (panner) {
        panner.pan.value = clamp(panX, -0.85, 0.85);
        gain.connect(panner);
        panner.connect(this.master!);
      } else {
        gain.connect(this.master!);
      }
      src.start(t + delay);
      src.stop(t + delay + dur + 0.04);
    };

    if (level === 1) {
      // Lv.1 Super Blue: crystalline rising ki surge + wing unfurl sweep.
      this.toneBurst(ctx, 130, 520, t, 0.5, 0.075, "sawtooth", panX);
      this.toneBurst(ctx, 260, 1040, t + 0.04, 0.48, 0.055, "triangle", panX);
      this.toneBurst(ctx, 780, 1860, t + 0.1, 0.32, 0.036, "sine", panX);
      emitNoiseBurst(380, 1900, 0.62, 0.14, 1.3);
    } else if (level === 2) {
      // Lv.2 Overdrive: deep heavy power surge + twin mechanical missile-bay lock + red targeting lock.
      this.toneBurst(ctx, 88, 620, t, 0.62, 0.095, "sawtooth", panX);
      this.toneBurst(ctx, 176, 1240, t + 0.04, 0.58, 0.068, "triangle", panX);
      this.toneBurst(ctx, 920, 2480, t + 0.14, 0.34, 0.042, "sine", panX);
      emitNoiseBurst(260, 2400, 0.78, 0.19, 1.2);
      // Mechanical shoulder pod open clack + crimson target-lock double-beep.
      this.toneBurst(ctx, 320, 180, t + 0.24, 0.055, 0.065, "square", panX);
      this.toneBurst(ctx, 1480, 1520, t + 0.34, 0.065, 0.042, "sine", panX);
      this.toneBurst(ctx, 1880, 1920, t + 0.42, 0.085, 0.046, "sine", panX);
    } else {
      // Smooth descending power-down whoosh back to normal.
      this.toneBurst(ctx, 540, 140, t, 0.34, 0.055, "triangle", panX);
      this.toneBurst(ctx, 980, 320, t + 0.03, 0.26, 0.03, "sine", panX);
    }
  }

  /** Realistic micro-missile tube ejection + stereo-tracked Doppler rocket flight shriek. */
  playMissileLaunch(panX = 0, targetPanX = panX, flightDur = 0.85) {
    if (!this.robotEnabled || !this.unlock()) return;
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const dur = clamp(flightDur, 0.45, 1.4);
    // Crisp target-lock chirp + pneumatic pod ejection thump.
    this.toneBurst(ctx, 1720, 2180, t, 0.055, 0.04, "sine", panX);
    this.toneBurst(ctx, 220, 58, t + 0.01, 0.1, 0.105, "triangle", panX);
    // Solid rocket motor ignition shriek with Doppler pitch bend.
    this.toneBurst(ctx, 480, 1920, t + 0.045, 0.28, 0.05, "sawtooth", panX);
    this.toneBurst(ctx, 1650, 520, t + 0.3, Math.max(0.25, dur - 0.32), 0.036, "sawtooth", targetPanX);
    // Continuous stereo-panned rocket exhaust roar & whistling trail to impact point.
    this.noiseSweep(ctx, t + 0.03, dur * 0.92, 920, 2900, 0.21, 1.5, "bandpass", panX, targetPanX);
    this.noiseSweep(ctx, t + 0.12, dur * 0.82, 2400, 760, 0.14, 2.6, "bandpass", panX, targetPanX);
  }

  /** Punchy mid-air micro-missile shockwave detonation boom + resonant crunch + spark crackle. */
  playMissileExplosion(panX = 0) {
    if (!this.robotEnabled) return;
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Deep sub-bass punch + mid-chest blast thump.
    this.toneBurst(ctx, 128, 26, t, 0.4, 0.16, "sine", panX);
    this.toneBurst(ctx, 210, 44, t, 0.26, 0.095, "triangle", panX);
    // Broadband shockwave explosion + high-frequency spark crackle tail.
    this.noiseSweep(ctx, t, 0.58, 2800, 190, 0.26, 1.1, "lowpass", panX, panX);
    this.noiseSweep(ctx, t + 0.04, 0.42, 3600, 1200, 0.11, 2.4, "bandpass", panX, clamp(panX + 0.15, -0.85, 0.85));
  }
}

export const studioAudio = new StudioAudioEngine();
