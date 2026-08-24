/* Tiny WebAudio synth — crunchy Minecraft-flavoured SFX, zero assets. */

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private ambientOn = false;
  private ambientNodes: AudioNode[] = [];

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  private noise(dur: number, freq: number, gain: number, type: BiquadFilterType = "lowpass") {
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }

  private tone(
    freq0: number,
    freq1: number,
    dur: number,
    gain: number,
    type: OscillatorType = "square"
  ) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, freq1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  /** digging crunch — pitch varies with block hardness */
  dig(id: number) {
    const hardness = id === 3 || id === 8 || id === 11 ? 480 : id === 9 ? 1400 : 760;
    this.noise(0.14, hardness + Math.random() * 220, 0.55);
    this.tone(120 + Math.random() * 40, 60, 0.09, 0.18, "triangle");
    if (id === 9) this.tone(1800, 2600, 0.08, 0.08, "sine"); // glass chink
  }

  place() {
    this.noise(0.09, 620, 0.4);
    this.tone(180, 110, 0.1, 0.3, "square");
  }

  jump() {
    this.tone(260, 470, 0.11, 0.1, "sine");
  }

  land(v: number) {
    const p = Math.min(1, v / 18);
    this.noise(0.16 + p * 0.12, 300, 0.25 + p * 0.45);
    this.tone(120, 50, 0.12 + p * 0.08, 0.25 + p * 0.3, "triangle");
  }

  step() {
    this.noise(0.05, 420 + Math.random() * 160, 0.07);
  }

  select() {
    this.tone(760, 980, 0.045, 0.1, "square");
  }

  denied() {
    this.tone(220, 140, 0.12, 0.16, "square");
  }

  splash() {
    this.noise(0.3, 900, 0.3, "bandpass");
  }

  startAmbient() {
    if (!this.ctx || !this.master || this.ambientOn) return;
    this.ambientOn = true;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 190;
    const g = this.ctx.createGain();
    g.gain.value = 0.028;
    // slow wind swell
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.014;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(f).connect(g).connect(this.master);
    src.start();
    lfo.start();
    this.ambientNodes = [src, lfo];
  }

  stopAmbient() {
    this.ambientNodes.forEach((n) => {
      try {
        (n as AudioBufferSourceNode).stop();
      } catch {
        /* already stopped */
      }
    });
    this.ambientNodes = [];
    this.ambientOn = false;
  }
}

export const sfx = new Sfx();
