/**
 * Stackfort Procedural Web Audio Synthesizer
 *
 * Studio-grade zero-asset SFX engine with:
 * - Master dynamics compressor/limiter (prevents clipping in chaotic late waves)
 * - Synthetic stereo Castle Courtyard convolution reverb bus for natural depth
 * - Pink, white, and ember/debris noise buffers generated lazily on first unlock
 * - Independent per-effect cooldown throttles so rapid volleys never starve each other
 * - Subtle pitch randomization and stereo panning for organic, lively feedback
 * - Safe graceful degradation when AudioContext is locked or unavailable
 */

const VOLUME_STORAGE_KEY = 'stackfort_sfx_volume_v1';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private reverbBus: GainNode | null = null;
  private whiteNoise: AudioBuffer | null = null;
  private pinkNoise: AudioBuffer | null = null;
  private crackleNoise: AudioBuffer | null = null;
  private muted = false;
  private volume = 0.85;
  private lastPlayed = new Map<string, number>();

  constructor() {
    this.volume = this.loadVolume();
  }

  private loadVolume(): number {
    if (typeof window === 'undefined') return 0.85;
    try {
      const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
      if (raw === null) return 0.85;
      const parsed = Number(raw);
      if (!Number.isFinite(parsed)) return 0.85;
      return Math.max(0, Math.min(1, parsed));
    } catch {
      return 0.85;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(value: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0.85));
    this.volume = clamped;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
      } catch {
        // ignore storage errors in private iframes
      }
    }
    this.applyMasterGain();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyMasterGain();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.applyMasterGain();
    return this.muted;
  }

  private applyMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this.muted ? 0 : this.volume;
    const t = this.ctx.currentTime;
    try {
      this.masterGain.gain.cancelScheduledValues(t);
      this.masterGain.gain.setTargetAtTime(target, t, 0.015);
    } catch {
      this.masterGain.gain.value = target;
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        const ctx = new AudioCtx();
        this.ctx = ctx;
        this.buildAudioGraph(ctx);
        this.buildNoiseBuffers(ctx);
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private buildAudioGraph(ctx: AudioContext): void {
    // Master glue compressor prevents distortion when 20+ towers fire simultaneously
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -13;
    compressor.knee.value = 18;
    compressor.ratio.value = 5.5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : this.volume;

    // Slight warm tilt via gentle master lowshelf + soft high-cut
    const lowWarm = ctx.createBiquadFilter();
    lowWarm.type = 'lowshelf';
    lowWarm.frequency.value = 160;
    lowWarm.gain.value = 2.2;

    const airGuard = ctx.createBiquadFilter();
    airGuard.type = 'lowpass';
    airGuard.frequency.value = 11500;
    airGuard.Q.value = 0.5;

    const dryBus = ctx.createGain();
    dryBus.gain.value = 0.92;

    const reverbBus = ctx.createGain();
    reverbBus.gain.value = 0.34;

    const convolver = ctx.createConvolver();
    convolver.buffer = this.createCourtyardImpulse(ctx, 1.35, 2.7);

    // Trim harsh low rumble inside the reverb tail so explosions stay tight
    const reverbHP = ctx.createBiquadFilter();
    reverbHP.type = 'highpass';
    reverbHP.frequency.value = 220;

    const reverbLP = ctx.createBiquadFilter();
    reverbLP.type = 'lowpass';
    reverbLP.frequency.value = 4600;

    dryBus.connect(lowWarm);
    reverbBus.connect(reverbHP);
    reverbHP.connect(convolver);
    convolver.connect(reverbLP);
    reverbLP.connect(lowWarm);

    lowWarm.connect(airGuard);
    airGuard.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.masterGain = masterGain;
    this.dryBus = dryBus;
    this.reverbBus = reverbBus;
  }

  private createCourtyardImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(rate * durationSec));
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const progress = i / length;
        const env = Math.pow(1 - progress, decay);
        // Subtle early stone-wall reflections
        let early = 0;
        if (i === Math.floor(rate * (0.017 + ch * 0.004))) early = 0.55;
        else if (i === Math.floor(rate * (0.036 + ch * 0.006))) early = 0.38;
        else if (i === Math.floor(rate * (0.068 - ch * 0.003))) early = 0.24;
        const raw = (Math.random() * 2 - 1) * env;
        lp = lp * 0.52 + raw * 0.48;
        data[i] = lp * 0.65 + early * 0.4;
      }
    }
    return impulse;
  }

  private buildNoiseBuffers(ctx: AudioContext): void {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * 0.9);

    // Crisp white noise (arrows, frost mist, lightning snap)
    const white = ctx.createBuffer(1, length, rate);
    const wd = white.getChannelData(0);
    for (let i = 0; i < length; i++) wd[i] = Math.random() * 2 - 1;
    this.whiteNoise = white;

    // Warm pink noise (Paul Kellet filter — explosions, stone thuds, wind whooshes)
    const pink = ctx.createBuffer(1, length, rate);
    const pd = pink.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    this.pinkNoise = pink;

    // Sparse impulse crackle (debris, electric sparks, ice crystals)
    const crackle = ctx.createBuffer(1, Math.floor(rate * 0.6), rate);
    const cd = crackle.getChannelData(0);
    for (let i = 0; i < cd.length; i++) {
      const r = Math.random();
      cd[i] = r > 0.975 ? (Math.random() * 2 - 1) * 0.95 : (Math.random() * 2 - 1) * 0.04;
    }
    this.crackleNoise = crackle;
  }

  private ensureReady(): AudioContext | null {
    if (this.muted || this.volume <= 0.001 || !this.ctx || this.ctx.state !== 'running') {
      return null;
    }
    if (!this.dryBus || !this.reverbBus) return null;
    return this.ctx;
  }

  private canPlay(key: string, minIntervalSec: number): boolean {
    if (!this.ctx) return false;
    const now = this.ctx.currentTime;
    const prev = this.lastPlayed.get(key) ?? -Infinity;
    if (now - prev < minIntervalSec) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  /** Routes a node to dry + optional reverb send + optional stereo pan */
  private connectOut(
    ctx: AudioContext,
    node: AudioNode,
    reverbAmt = 0.15,
    pan = 0,
  ): void {
    if (!this.dryBus || !this.reverbBus) return;
    let source: AudioNode = node;
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      source = panner;
    }
    source.connect(this.dryBus);
    if (reverbAmt > 0.005) {
      const send = ctx.createGain();
      send.gain.value = reverbAmt;
      source.connect(send);
      send.connect(this.reverbBus);
    }
  }

  private playTone(
    ctx: AudioContext,
    opts: {
      type?: OscillatorType;
      startTime: number;
      duration: number;
      freqStart: number;
      freqEnd?: number;
      gain: number;
      attack?: number;
      reverb?: number;
      pan?: number;
      detune?: number;
      filterType?: BiquadFilterType;
      filterFreqStart?: number;
      filterFreqEnd?: number;
      filterQ?: number;
    },
  ): void {
    const {
      type = 'sine',
      startTime,
      duration,
      freqStart,
      freqEnd,
      gain,
      attack = 0.005,
      reverb = 0.12,
      pan = 0,
      detune = 0,
      filterType,
      filterFreqStart,
      filterFreqEnd,
      filterQ = 1,
    } = opts;

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), startTime);
    if (detune !== 0) osc.detune.setValueAtTime(detune, startTime);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + Math.min(attack, duration * 0.45));
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    let last: AudioNode = osc;
    if (filterType && filterFreqStart !== undefined) {
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.value = filterQ;
      filter.frequency.setValueAtTime(Math.max(20, filterFreqStart), startTime);
      if (filterFreqEnd !== undefined) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(20, filterFreqEnd),
          startTime + duration,
        );
      }
      last.connect(filter);
      last = filter;
    }

    last.connect(env);
    this.connectOut(ctx, env, reverb, pan);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoise(
    ctx: AudioContext,
    buffer: AudioBuffer | null,
    opts: {
      startTime: number;
      duration: number;
      gain: number;
      attack?: number;
      reverb?: number;
      pan?: number;
      filterType?: BiquadFilterType;
      freqStart?: number;
      freqEnd?: number;
      q?: number;
      playbackRate?: number;
    },
  ): void {
    if (!buffer) return;
    const {
      startTime,
      duration,
      gain,
      attack = 0.003,
      reverb = 0.14,
      pan = 0,
      filterType = 'bandpass',
      freqStart = 1200,
      freqEnd,
      q = 1,
      playbackRate = 1,
    } = opts;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = playbackRate;
    const offset = Math.random() * Math.max(0, buffer.duration - duration - 0.05);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(25, freqStart), startTime);
    if (freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), startTime + duration);
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + Math.min(attack, duration * 0.4));
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(env);
    this.connectOut(ctx, env, reverb, pan);
    src.start(startTime, offset, duration + 0.03);
    src.stop(startTime + duration + 0.04);
  }

  /** Rich medieval brass voice (3 detuned oscillators + breathing formant filter) */
  private playBrassNote(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    gain: number,
    pan = 0,
    reverb = 0.55,
    scoop = 0.96,
  ): void {
    const detunes = [-7, 0, 7];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(Math.max(260, freq * 1.9), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 4.4), startTime + Math.min(0.16, duration * 0.35));
    filter.frequency.exponentialRampToValueAtTime(Math.max(280, freq * 2.1), startTime + duration);

    const env = ctx.createGain();
    const atk = Math.min(0.09, duration * 0.22);
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + atk);
    env.gain.setValueAtTime(gain * 0.84, startTime + Math.min(duration * 0.55, atk + 0.14));
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    filter.connect(env);
    this.connectOut(ctx, env, reverb, pan);

    detunes.forEach((dt, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 1 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq * scoop, startTime);
      osc.frequency.exponentialRampToValueAtTime(freq, startTime + Math.min(0.09, duration * 0.25));
      osc.detune.value = dt;
      osc.connect(filter);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.03);
    });
  }

  /** Metallic bell / chime partial pair (authentic coin, anvil, & crystal feel) */
  private playBell(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    gain: number,
    ratio = 2.756,
    reverb = 0.28,
    pan = 0,
  ): void {
    this.playTone(ctx, {
      type: 'sine',
      startTime,
      duration,
      freqStart: freq,
      gain,
      attack: 0.002,
      reverb,
      pan,
    });
    this.playTone(ctx, {
      type: 'sine',
      startTime,
      duration: duration * 0.65,
      freqStart: freq * ratio,
      gain: gain * 0.34,
      attack: 0.001,
      reverb: reverb * 1.15,
      pan,
    });
  }

  /* ------------------------------------------------------------------------ */
  /*  Public Gameplay & UI Sound Effects                                      */
  /* ------------------------------------------------------------------------ */

  /** Subtle wooden peg click for tower dock, speed toggles, and buttons */
  public playSelect(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('select', 0.045)) return;
    const t = ctx.currentTime;
    const pitch = 0.96 + Math.random() * 0.08;
    this.playTone(ctx, {
      type: 'triangle',
      startTime: t,
      duration: 0.045,
      freqStart: 560 * pitch,
      freqEnd: 290 * pitch,
      gain: 0.075,
      attack: 0.002,
      reverb: 0.06,
    });
    this.playNoise(ctx, this.whiteNoise, {
      startTime: t,
      duration: 0.018,
      gain: 0.035,
      filterType: 'bandpass',
      freqStart: 2200,
      q: 2.2,
      reverb: 0.04,
    });
  }

  /** Heavy carved-stone seating thud + timber latch snap when building a tower */
  public playPlace(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const t = ctx.currentTime;
    const p = 0.95 + Math.random() * 0.1;

    // Stone base impact
    this.playTone(ctx, {
      type: 'triangle',
      startTime: t,
      duration: 0.15,
      freqStart: 155 * p,
      freqEnd: 46,
      gain: 0.24,
      attack: 0.003,
      reverb: 0.22,
    });
    // Timber knock overtone
    this.playTone(ctx, {
      type: 'sine',
      startTime: t + 0.004,
      duration: 0.06,
      freqStart: 390 * p,
      freqEnd: 175 * p,
      gain: 0.12,
      attack: 0.002,
      reverb: 0.14,
    });
    // Mortar grit / stone dust puff
    this.playNoise(ctx, this.pinkNoise, {
      startTime: t,
      duration: 0.09,
      gain: 0.14,
      filterType: 'bandpass',
      freqStart: 850 * p,
      freqEnd: 280,
      q: 1.2,
      reverb: 0.2,
    });
  }

  /** Soft wooden double-thud when placement or action is blocked */
  public playInvalid(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('invalid', 0.12)) return;
    const t = ctx.currentTime;
    this.playTone(ctx, {
      type: 'triangle',
      startTime: t,
      duration: 0.075,
      freqStart: 185,
      freqEnd: 130,
      gain: 0.13,
      filterType: 'lowpass',
      filterFreqStart: 540,
      reverb: 0.08,
    });
    this.playTone(ctx, {
      type: 'triangle',
      startTime: t + 0.07,
      duration: 0.1,
      freqStart: 142,
      freqEnd: 102,
      gain: 0.11,
      filterType: 'lowpass',
      filterFreqStart: 420,
      reverb: 0.1,
    });
  }

  /** Authentic bowstring twang + crisp feathered air whoosh */
  public playArrow(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('arrow', 0.042)) return;
    const t = ctx.currentTime;
    const p = 0.9 + Math.random() * 0.2;
    const pan = (Math.random() - 0.5) * 0.3;

    // Bowstring twang
    this.playTone(ctx, {
      type: 'triangle',
      startTime: t,
      duration: 0.068,
      freqStart: 520 * p,
      freqEnd: 175 * p,
      gain: 0.07,
      attack: 0.002,
      reverb: 0.09,
      pan,
    });
    // Feathered air zip
    this.playNoise(ctx, this.whiteNoise, {
      startTime: t,
      duration: 0.055,
      gain: 0.048,
      filterType: 'bandpass',
      freqStart: 3200 * p,
      freqEnd: 1150 * p,
      q: 2.1,
      reverb: 0.08,
      pan,
    });
  }

  /** Deep black-powder cannon boom with iron barrel thump */
  public playMortarFire(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('mortar', 0.075)) return;
    const t = ctx.currentTime;
    const p = 0.92 + Math.random() * 0.16;

    // Deep sub cannon punch
    this.playTone(ctx, {
      type: 'sine',
      startTime: t,
      duration: 0.24,
      freqStart: 138 * p,
      freqEnd: 34,
      gain: 0.24,
      attack: 0.003,
      reverb: 0.32,
    });
    // Hollow iron tube resonance
    this.playTone(ctx, {
      type: 'triangle',
      startTime: t,
      duration: 0.12,
      freqStart: 250 * p,
      freqEnd: 92 * p,
      gain: 0.11,
      attack: 0.002,
      reverb: 0.24,
    });
    // Gunpowder puff blast
    this.playNoise(ctx, this.pinkNoise, {
      startTime: t,
      duration: 0.18,
      gain: 0.18,
      filterType: 'lowpass',
      freqStart: 1450 * p,
      freqEnd: 210,
      reverb: 0.3,
    });
  }

  /** Cinematic layered explosion (crack transient + roaring blast + sub boom + debris) */
  public playExplosion(heavy = false): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay(heavy ? 'exp_h' : 'exp', heavy ? 0.08 : 0.06)) return;
    const t = ctx.currentTime;
    const p = 0.92 + Math.random() * 0.16;
    const dur = heavy ? 0.56 : 0.32;

    // Sub-bass impact drop
    this.playTone(ctx, {
      type: 'sine',
      startTime: t,
      duration: heavy ? 0.38 : 0.24,
      freqStart: (heavy ? 105 : 118) * p,
      freqEnd: 26,
      gain: heavy ? 0.28 : 0.18,
      attack: 0.002,
      reverb: heavy ? 0.42 : 0.24,
    });

    // Roaring filtered pink blast body
    this.playNoise(ctx, this.pinkNoise, {
      startTime: t,
      duration: dur,
      gain: heavy ? 0.3 : 0.2,
      filterType: 'lowpass',
      freqStart: (heavy ? 1200 : 880) * p,
      freqEnd: 95,
      reverb: heavy ? 0.48 : 0.28,
    });

    // Sharp snap transient
    this.playNoise(ctx, this.whiteNoise, {
      startTime: t,
      duration: heavy ? 0.065 : 0.04,
      gain: heavy ? 0.16 : 0.1,
      filterType: 'bandpass',
      freqStart: 2100 * p,
      freqEnd: 650,
      q: 1.1,
      reverb: 0.18,
    });

    // Falling stone / ember debris crackle
    this.playNoise(ctx, this.crackleNoise, {
      startTime: t + 0.025,
      duration: heavy ? 0.42 : 0.22,
      gain: heavy ? 0.14 : 0.08,
      filterType: 'highpass',
      freqStart: 950,
      reverb: heavy ? 0.35 : 0.2,
    });
  }

  /** Crystalline frost cast (sparkling ice chime + shimmering mist) */
  public playFrost(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('frost', 0.05)) return;
    const t = ctx.currentTime;
    const p = 0.92 + Math.random() * 0.16;
    const pan = (Math.random() - 0.5) * 0.32;

    this.playBell(ctx, 1320 * p, t, 0.18, 0.048, 2.41, 0.34, pan);
    this.playTone(ctx, {
      type: 'sine',
      startTime: t,
      duration: 0.11,
      freqStart: 2140 * p,
      freqEnd: 1120 * p,
      gain: 0.032,
      attack: 0.002,
      reverb: 0.32,
      pan,
    });
    this.playNoise(ctx, this.whiteNoise, {
      startTime: t,
      duration: 0.085,
      gain: 0.04,
      filterType: 'highpass',
      freqStart: 4200 * p,
      reverb: 0.28,
      pan,
    });
  }

  /** Ferocious Tesla arc discharge (crackle snap + dual zap + electric hum) */
  public playLightning(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('lightning', 0.055)) return;
    const t = ctx.currentTime;
    const p = 0.88 + Math.random() * 0.24;
    const pan = (Math.random() - 0.5) * 0.36;

    // Electric arc snap
    this.playNoise(ctx, this.crackleNoise, {
      startTime: t,
      duration: 0.11,
      gain: 0.16,
      filterType: 'highpass',
      freqStart: 1650 * p,
      reverb: 0.26,
      pan,
    });
    // Primary tearing zap
    this.playTone(ctx, {
      type: 'sawtooth',
      startTime: t,
      duration: 0.095,
      freqStart: 1680 * p,
      freqEnd: 240 * p,
      gain: 0.068,
      filterType: 'bandpass',
      filterFreqStart: 1950 * p,
      filterFreqEnd: 720,
      filterQ: 2.2,
      reverb: 0.22,
      pan,
    });
    // Secondary harmonic zing
    this.playTone(ctx, {
      type: 'square',
      startTime: t + 0.014,
      duration: 0.065,
      freqStart: 2400 * p,
      freqEnd: 580 * p,
      gain: 0.032,
      filterType: 'bandpass',
      filterFreqStart: 2800,
      filterQ: 3.1,
      reverb: 0.18,
      pan: -pan,
    });
    // Brief coil buzz
    this.playTone(ctx, {
      type: 'triangle',
      startTime: t,
      duration: 0.08,
      freqStart: 118,
      gain: 0.075,
      reverb: 0.08,
    });
  }

  /** Crisp armored defeat pop + subtle gold bounty clink (epic gong/brass for bosses) */
  public playEnemyKill(isBoss = false): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const t = ctx.currentTime;

    if (isBoss) {
      this.playExplosion(true);
      // Resonant deep war-gong
      this.playBell(ctx, 110, t, 1.15, 0.18, 2.13, 0.68, 0);
      // Triumphant brass fifth stab
      this.playBrassNote(ctx, 196, t + 0.05, 0.58, 0.075, -0.25, 0.58);
      this.playBrassNote(ctx, 293.66, t + 0.09, 0.62, 0.07, 0.25, 0.62);
      this.playBell(ctx, 783.99, t + 0.16, 0.55, 0.075, 2.0, 0.5, 0);
      return;
    }

    if (!this.canPlay('kill', 0.038)) return;
    const p = 0.9 + Math.random() * 0.22;
    const pan = (Math.random() - 0.5) * 0.28;

    // Punchy pop defeat thump
    this.playTone(ctx, {
      type: 'triangle',
      startTime: t,
      duration: 0.07,
      freqStart: 250 * p,
      freqEnd: 88 * p,
      gain: 0.075,
      attack: 0.002,
      reverb: 0.12,
      pan,
    });
    // Light gold bounty glint
    this.playBell(ctx, 1180 * p, t + 0.012, 0.11, 0.026, 2.756, 0.22, pan);
  }

  /** Forged blacksmith anvil chime + ascending gilded triad when upgrading */
  public playUpgrade(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const t = ctx.currentTime;

    // Anvil hammer strike
    this.playBell(ctx, 987.77, t, 0.24, 0.085, 2.756, 0.34, -0.1);
    this.playNoise(ctx, this.whiteNoise, {
      startTime: t,
      duration: 0.025,
      gain: 0.055,
      filterType: 'highpass',
      freqStart: 3200,
      reverb: 0.15,
    });

    // Ascending royal triad
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((f, i) => {
      this.playTone(ctx, {
        type: 'triangle',
        startTime: t + i * 0.052,
        duration: 0.26,
        freqStart: f,
        gain: 0.085,
        attack: 0.004,
        reverb: 0.34,
        pan: -0.22 + i * 0.15,
      });
    });
  }

  /** Realistic cascading gold coin clink when selling a tower */
  public playSell(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const t = ctx.currentTime;
    const freqs = [1396.9, 1760.0, 2093.0];
    freqs.forEach((f, i) => {
      this.playBell(
        ctx,
        f * (0.98 + Math.random() * 0.04),
        t + i * 0.046,
        0.22,
        0.068 - i * 0.008,
        2.756,
        0.3,
        -0.18 + i * 0.18,
      );
    });
  }

  /** Stirring medieval brass warhorn announcing the incoming wave */
  public playWaveHorn(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('wavehorn', 0.25)) return;
    const t = ctx.currentTime;
    // Open fifth horn call echoed across stone battlements
    this.playBrassNote(ctx, 196.0, t, 0.72, 0.095, -0.2, 0.62, 0.95);
    this.playBrassNote(ctx, 293.66, t + 0.06, 0.74, 0.078, 0.2, 0.64, 0.96);
    // Subtle war-drum pulse underneath
    this.playTone(ctx, {
      type: 'sine',
      startTime: t,
      duration: 0.26,
      freqStart: 92,
      freqEnd: 40,
      gain: 0.16,
      reverb: 0.32,
    });
  }

  /** Commanding Warhorn Haste surge (volumeScale tunes background Warlord casts) */
  public playWarhorn(volumeScale = 1): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('warhorn', 0.4)) return;
    const t = ctx.currentTime;
    const s = Math.max(0.25, Math.min(1.2, volumeScale));

    // Double-beat heraldic charge brass triad
    this.playBrassNote(ctx, 146.83, t, 0.85, 0.095 * s, -0.26, 0.68, 0.93);
    this.playBrassNote(ctx, 220.0, t + 0.04, 0.88, 0.08 * s, 0, 0.68, 0.94);
    this.playBrassNote(ctx, 293.66, t + 0.1, 0.82, 0.072 * s, 0.26, 0.7, 0.96);
    this.playTone(ctx, {
      type: 'sine',
      startTime: t,
      duration: 0.32,
      freqStart: 100,
      freqEnd: 38,
      gain: 0.17 * s,
      reverb: 0.36,
    });
  }

  /** Uplifting horn & harp cadence when clearing a wave (extra bright when flawless) */
  public playWaveClear(flawless = false): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('waveclear', 0.3)) return;
    const t = ctx.currentTime;
    const chord = flawless ? [392.0, 493.88, 587.33, 783.99, 987.77] : [392.0, 493.88, 587.33];
    chord.forEach((f, i) => {
      this.playBell(
        ctx,
        f,
        t + i * 0.065,
        flawless ? 0.52 : 0.36,
        flawless ? 0.068 : 0.055,
        2.0,
        0.48,
        -0.28 + i * 0.14,
      );
    });
    if (flawless) {
      this.playBrassNote(ctx, 261.63, t + 0.04, 0.55, 0.045, 0, 0.58, 0.98);
    }
  }

  /** Staggered stereo volley of whistling flaming arrows + rolling fiery impacts */
  public playBarrage(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const t = ctx.currentTime;

    for (let i = 0; i < 5; i++) {
      const delay = i * 0.055;
      const pan = -0.6 + i * 0.3;
      // Whistling falling arrow
      this.playNoise(ctx, this.whiteNoise, {
        startTime: t + delay,
        duration: 0.16,
        gain: 0.085,
        filterType: 'bandpass',
        freqStart: 2800 - i * 160,
        freqEnd: 740,
        q: 3.4,
        reverb: 0.25,
        pan,
      });
      this.playTone(ctx, {
        type: 'triangle',
        startTime: t + delay,
        duration: 0.13,
        freqStart: 980 - i * 75,
        freqEnd: 195,
        gain: 0.068,
        reverb: 0.18,
        pan,
      });
    }
    // Staggered rolling ground detonation
    this.playExplosion(true);
    this.playNoise(ctx, this.pinkNoise, {
      startTime: t + 0.16,
      duration: 0.34,
      gain: 0.16,
      filterType: 'lowpass',
      freqStart: 920,
      freqEnd: 120,
      reverb: 0.42,
      pan: 0.25,
    });
  }

  /** Visceral keep gate slam + portcullis shudder + warning bell */
  public playBaseHit(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('basehit', 0.08)) return;
    const t = ctx.currentTime;

    // Heavy oak gate slam
    this.playTone(ctx, {
      type: 'sine',
      startTime: t,
      duration: 0.32,
      freqStart: 128,
      freqEnd: 32,
      gain: 0.28,
      reverb: 0.36,
    });
    // Timber crunch & iron rattle
    this.playNoise(ctx, this.pinkNoise, {
      startTime: t,
      duration: 0.22,
      gain: 0.22,
      filterType: 'bandpass',
      freqStart: 560,
      freqEnd: 140,
      q: 1.0,
      reverb: 0.3,
    });
    // Urgent low warning bell tone
    this.playBell(ctx, 220, t + 0.015, 0.48, 0.09, 2.41, 0.42, 0);
  }

  /** Heroic royal brass & sparkling harp victory fanfare */
  public playVictory(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const t = ctx.currentTime;

    // Bold major heraldic brass progression
    this.playBrassNote(ctx, 261.63, t, 0.32, 0.075, -0.3, 0.6);
    this.playBrassNote(ctx, 329.63, t + 0.11, 0.32, 0.072, 0, 0.6);
    this.playBrassNote(ctx, 392.0, t + 0.22, 0.35, 0.076, 0.3, 0.62);
    // Final sustained heroic chord
    this.playBrassNote(ctx, 261.63, t + 0.36, 1.05, 0.08, -0.35, 0.72);
    this.playBrassNote(ctx, 392.0, t + 0.36, 1.05, 0.072, 0, 0.72);
    this.playBrassNote(ctx, 523.25, t + 0.36, 1.08, 0.078, 0.35, 0.72);

    // Sparkling harp arpeggio overlay
    const sparkle = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    sparkle.forEach((f, i) => {
      this.playBell(ctx, f, t + 0.34 + i * 0.07, 0.72, 0.058, 2.0, 0.56, -0.4 + i * 0.2);
    });
    // Timpani roll hit
    this.playTone(ctx, {
      type: 'sine',
      startTime: t + 0.36,
      duration: 0.45,
      freqStart: 112,
      freqEnd: 46,
      gain: 0.22,
      reverb: 0.44,
    });
  }

  /** Somber descending minor brass lament + bronze funeral bell */
  public playDefeat(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const t = ctx.currentTime;

    const motif = [293.66, 261.63, 233.08, 174.61];
    motif.forEach((f, i) => {
      this.playBrassNote(
        ctx,
        f,
        t + i * 0.24,
        i === motif.length - 1 ? 0.95 : 0.38,
        0.072,
        -0.15 + i * 0.1,
        0.65,
        0.99,
      );
    });
    // Heavy tolling iron bell
    this.playBell(ctx, 146.83, t + 0.72, 1.5, 0.14, 2.41, 0.76, 0);
  }

  /** Brisk march-drum thud + faint armor clink when Attacker spawns units */
  public playSpawnUnit(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('spawn', 0.06)) return;
    const t = ctx.currentTime;
    const p = 0.92 + Math.random() * 0.16;

    this.playTone(ctx, {
      type: 'triangle',
      startTime: t,
      duration: 0.085,
      freqStart: 175 * p,
      freqEnd: 78 * p,
      gain: 0.09,
      reverb: 0.18,
    });
    this.playTone(ctx, {
      type: 'sine',
      startTime: t + 0.015,
      duration: 0.065,
      freqStart: 280 * p,
      freqEnd: 390 * p,
      gain: 0.045,
      reverb: 0.14,
    });
  }

  /** Warm wooden marimba double-pluck for quick emotes */
  public playEmote(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('emote', 0.1)) return;
    const t = ctx.currentTime;
    this.playBell(ctx, 659.25, t, 0.16, 0.065, 3.0, 0.28, -0.1);
    this.playBell(ctx, 880.0, t + 0.06, 0.22, 0.068, 3.0, 0.32, 0.1);
  }

  /** Crisp brass compass beacon ping */
  public playPing(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('ping', 0.12)) return;
    const t = ctx.currentTime;
    this.playBell(ctx, 1174.66, t, 0.34, 0.072, 2.0, 0.44, 0);
    this.playTone(ctx, {
      type: 'sine',
      startTime: t + 0.05,
      duration: 0.2,
      freqStart: 1760,
      gain: 0.025,
      reverb: 0.45,
    });
  }

  /** Dazzling crystalline ice-shatter burst (Mortar/splash hitting chilled enemies) */
  public playShatter(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('shatter', 0.07)) return;
    const t = ctx.currentTime;
    const shards = [1568, 2093, 2489, 2960, 3520];
    shards.forEach((f, i) => {
      const d = i * 0.016;
      const pan = -0.35 + i * 0.175;
      this.playTone(ctx, {
        type: 'triangle',
        startTime: t + d,
        duration: 0.16,
        freqStart: f * (0.94 + Math.random() * 0.12),
        freqEnd: f * 0.56,
        gain: 0.052,
        attack: 0.002,
        reverb: 0.34,
        pan,
      });
    });
    this.playNoise(ctx, this.crackleNoise, {
      startTime: t,
      duration: 0.15,
      gain: 0.11,
      filterType: 'highpass',
      freqStart: 2900,
      reverb: 0.32,
    });
  }

  /** Resonant steel/aegis shield crack when Bulwark armor shatters */
  public playShieldBreak(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('shieldbreak', 0.08)) return;
    const t = ctx.currentTime;
    this.playTone(ctx, {
      type: 'sine',
      startTime: t,
      duration: 0.22,
      freqStart: 140,
      freqEnd: 48,
      gain: 0.14,
      reverb: 0.28,
    });
    this.playBell(ctx, 880, t, 0.28, 0.085, 2.756, 0.4, -0.1);
    this.playTone(ctx, {
      type: 'triangle',
      startTime: t + 0.01,
      duration: 0.2,
      freqStart: 1120,
      freqEnd: 240,
      gain: 0.08,
      reverb: 0.3,
    });
    this.playNoise(ctx, this.crackleNoise, {
      startTime: t,
      duration: 0.12,
      gain: 0.1,
      filterType: 'bandpass',
      freqStart: 2600,
      q: 1.5,
      reverb: 0.28,
    });
  }

  /** Spectral wind whoosh + upward harmonic bend when Wraith phases forward */
  public playPhase(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('phase', 0.09)) return;
    const t = ctx.currentTime;
    this.playTone(ctx, {
      type: 'sine',
      startTime: t,
      duration: 0.18,
      freqStart: 360,
      freqEnd: 1140,
      gain: 0.068,
      reverb: 0.42,
    });
    this.playNoise(ctx, this.whiteNoise, {
      startTime: t,
      duration: 0.16,
      gain: 0.048,
      filterType: 'bandpass',
      freqStart: 900,
      freqEnd: 3400,
      q: 2.8,
      reverb: 0.4,
    });
  }

  /** Organic arcane pop when a Splitter / Broodmother bursts into minions */
  public playSplit(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('split', 0.07)) return;
    const t = ctx.currentTime;
    this.playTone(ctx, {
      type: 'sine',
      startTime: t,
      duration: 0.09,
      freqStart: 240,
      freqEnd: 580,
      gain: 0.09,
      reverb: 0.2,
    });
    this.playTone(ctx, {
      type: 'triangle',
      startTime: t + 0.035,
      duration: 0.09,
      freqStart: 340,
      freqEnd: 740,
      gain: 0.07,
      reverb: 0.22,
    });
    this.playNoise(ctx, this.whiteNoise, {
      startTime: t,
      duration: 0.06,
      gain: 0.05,
      filterType: 'bandpass',
      freqStart: 1600,
      q: 1.8,
      reverb: 0.18,
    });
  }

  /** Gentle restorative emerald harp chord when a Shaman heals nearby allies */
  public playHeal(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('heal', 0.65)) return;
    const t = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99];
    chord.forEach((f, i) => {
      this.playBell(ctx, f, t + i * 0.045, 0.34, 0.032, 2.0, 0.46, -0.2 + i * 0.2);
    });
  }

  /** Golden heraldic fanfare chime when unlocking a new achievement */
  public playAchievement(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.canPlay('achievement', 0.4)) return;
    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1174.66, 1567.98];
    notes.forEach((f, i) => {
      this.playBell(ctx, f, t + i * 0.06, 0.65, 0.062, 2.0, 0.56, -0.36 + i * 0.14);
    });
    this.playBrassNote(ctx, 261.63, t + 0.06, 0.6, 0.048, 0, 0.6, 0.98);
  }
}
