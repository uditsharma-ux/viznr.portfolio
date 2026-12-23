import { engine, ORDER } from "./engine";
import { clamp, damp } from "./math";

/**
 * Everything audible is synthesised here; no recordings are shipped. The
 * context is only created after someone presses the sound button.
 */
type Scene = "page" | "void" | "tunnel" | "corridor" | "finale";
const CHORDS: Record<Scene, number[]> = {
  page: [146.83, 220, 277.18, 329.63],
  void: [73.42, 110, 164.81, 246.94],
  tunnel: [65.41, 98, 130.81, 196],
  corridor: [98, 146.83, 220, 293.66],
  finale: [130.81, 196, 246.94, 329.63],
};

class Sound {
  on = false;
  level = 0;
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private wind!: GainNode;
  private windTone!: BiquadFilterNode;
  private rumble!: GainNode;
  private voices: OscillatorNode[] = [];
  private noise!: AudioBuffer;
  private scene: Scene = "page";
  private ready = false;

  init() {
    if (this.ready) return;
    this.ready = true;
    engine.add((f) => {
      const v = clamp(Math.abs(engine.scroll.vSmooth) / 5200);
      this.level = damp(this.level, this.on ? 1 : 0, 5, f.dt);
      if (!this.ctx || !this.on) return;
      const now = this.ctx.currentTime;
      this.wind.gain.setTargetAtTime(v * v * 0.16, now, 0.08);
      this.windTone.frequency.setTargetAtTime(260 + v * 2600, now, 0.1);
      this.rumble.gain.setTargetAtTime(this.scene === "tunnel" ? 0.05 + v * 0.1 : this.scene === "void" ? 0.03 : 0, now, 0.4);
    }, ORDER.dom);
    engine.on("visibility", (seen) => {
      if (this.on) void (seen ? this.ctx?.resume() : this.ctx?.suspend());
    });
    // A saved preference still needs a gesture before a browser allows audio.
    if (localStorage.getItem("vz:sound") === "on") {
      const wake = () => {
        removeEventListener("pointerdown", wake);
        removeEventListener("keydown", wake);
        if (localStorage.getItem("vz:sound") === "on") void this.toggle(true);
      };
      addEventListener("pointerdown", wake);
      addEventListener("keydown", wake);
    }
  }

  private build() {
    const ctx = (this.ctx = new AudioContext());
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    this.master.connect(limiter).connect(ctx.destination);

    const n = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < n; i++) {
      b = b * 0.92 + (Math.random() * 2 - 1) * 0.08;
      d[i] = b * 3;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    this.windTone = ctx.createBiquadFilter();
    this.windTone.type = "bandpass";
    this.windTone.Q.value = 0.7;
    this.wind = ctx.createGain();
    this.wind.gain.value = 0;
    src.connect(this.windTone).connect(this.wind).connect(this.master);
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 90;
    this.rumble = ctx.createGain();
    this.rumble.gain.value = 0;
    src.connect(low).connect(this.rumble).connect(this.master);
    src.start();

    const soft = ctx.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 720;
    const sweep = ctx.createOscillator();
    const depth = ctx.createGain();
    sweep.frequency.value = 0.05;
    depth.gain.value = 260;
    sweep.connect(depth).connect(soft.frequency);
    sweep.start();
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.41;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.42;
    soft.connect(this.master);
    soft.connect(delay).connect(feedback).connect(delay);
    delay.connect(this.master);
    CHORDS.page.forEach((f, i) => {
      for (const detune of [-4, 5]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = i === 0 ? "triangle" : "sine";
        o.frequency.value = f;
        o.detune.value = detune;
        g.gain.value = 0.028 / (1 + i * 0.35);
        o.connect(g).connect(soft);
        o.start();
        this.voices.push(o);
      }
    });
  }

  async toggle(on = !this.on) {
    if (on && !this.ctx) this.build();
    this.on = on;
    localStorage.setItem("vz:sound", on ? "on" : "off");
    engine.emit("sound", on);
    if (!this.ctx) return;
    if (on) await this.ctx.resume();
    this.master.gain.setTargetAtTime(on ? 0.85 : 0, this.ctx.currentTime, 0.25);
  }

  setScene(scene: Scene) {
    if (scene === this.scene) return;
    this.scene = scene;
    if (!this.ctx) return;
    CHORDS[scene].forEach((f, i) => {
      for (const k of [0, 1]) this.voices[i * 2 + k].frequency.setTargetAtTime(f, this.ctx!.currentTime, 0.9);
    });
  }

  tick(f = 1400, gain = 0.035) {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.06);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.1);
  }

  glass() {
    if (!this.on || !this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 2400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    s.connect(hp).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + 0.75);
    for (let i = 0; i < 12; i++) setTimeout(() => this.tick(2600 + Math.random() * 4200, 0.03), 40 + Math.random() * 620);
  }
}

export const sound = new Sound();
