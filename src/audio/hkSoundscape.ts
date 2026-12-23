/**
 * Multi-layer procedural WebAudio Hong Kong Soundscape & Interactive SFX (Tasks J09, N02, N07).
 * - Harbour surf & rain bed (attenuates softly under footbridge canopy)
 * - Authentic Hong Kong Octopus "Dood!" card reader chime
 * - 35mm Leica mechanical shutter click
 * - Phone call / chat notification chime & dialogue background ducking
 */

class HKSoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private seaGain: GainNode | null = null;
  private muted = false;
  private ducked = false;
  private started = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 1.0;
      this.ambientGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.started && this.ctx && this.ambientGain) {
      this.started = true;
      this.initAmbientNoiseLayers(this.ctx, this.ambientGain);
    }
    return this.ctx;
  }

  private initAmbientNoiseLayers(ctx: AudioContext, dest: AudioNode) {
    // 2-second seamless noise buffer shared by rain & Victoria Harbour surf
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Rain layer (bandpass-filtered hiss)
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = buf;
    rainSrc.loop = true;
    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = 'bandpass';
    this.rainFilter.frequency.value = 1800;
    this.rainFilter.Q.value = 0.6;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.0;
    rainSrc.connect(this.rainFilter).connect(this.rainGain).connect(dest);
    rainSrc.start();

    // Harbour surf & distant city hum layer (lowpass warm noise)
    const seaSrc = ctx.createBufferSource();
    seaSrc.buffer = buf;
    seaSrc.loop = true;
    const seaFilter = ctx.createBiquadFilter();
    seaFilter.type = 'lowpass';
    seaFilter.frequency.value = 260;
    this.seaGain = ctx.createGain();
    this.seaGain.gain.value = 0.0;
    seaSrc.connect(seaFilter).connect(this.seaGain).connect(dest);
    seaSrc.start();
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.72, this.ctx.currentTime, 0.08);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setDialogueDucking(ducked: boolean) {
    this.ducked = ducked;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(ducked ? 0.28 : 1.0, this.ctx.currentTime, 0.14);
    }
  }

  /** Called periodically from the 3D scene loop to modulate sea/rain & canopy attenuation. */
  public updateEnvironment(weather: string, playerZ: number, underCanopy: boolean) {
    if (!this.started || !this.ctx || !this.rainGain || !this.seaGain || !this.rainFilter) return;
    const now = this.ctx.currentTime;
    const rainTarget = weather === 'storm' ? 0.14 : weather === 'rain' ? 0.08 : 0;
    const canopyFactor = underCanopy ? 0.45 : 1.0;
    this.rainGain.gain.setTargetAtTime(rainTarget * canopyFactor, now, 0.35);
    this.rainFilter.frequency.setTargetAtTime(underCanopy ? 920 : 1850, now, 0.25);

    const harbourProximity = Math.max(0, Math.min(1, (-playerZ - 180) / 300));
    this.seaGain.gain.setTargetAtTime(0.018 + harbourProximity * 0.055, now, 0.4);
  }

  /** Classic Hong Kong Octopus Card reader "Dood!" chime (Task N02 & N07). */
  public playOctopusBeep(success = true) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    if (success) {
      osc.frequency.setValueAtTime(1046, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.14);
    } else {
      // Double error buzz for insufficient balance / mismatched card
      osc.frequency.setValueAtTime(340, now);
      g.gain.setValueAtTime(0.18, now);
      g.gain.setValueAtTime(0.001, now + 0.09);
      g.gain.setValueAtTime(0.18, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.29);
    }
  }

  /** 35mm mechanical film camera shutter click. */
  public playShutterClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.045);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Phone incoming call / chat chime. */
  public playPhoneChime(kind: 'call' | 'msg' = 'msg') {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const notes = kind === 'call' ? [659.25, 783.99, 987.77] : [880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.11;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.14, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
      osc.connect(g).connect(this.masterGain!);
      osc.start(t0);
      osc.stop(t0 + 0.19);
    });
  }
}

export const hkSoundscape = new HKSoundscapeEngine();
