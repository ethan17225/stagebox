import type { AudioSettings, SfxId } from '@/types/audio';

const PENTATONIC_LADDER = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0, // A5
  1046.5, // C6
  1174.66, // D6
  1318.51, // E6
] as const;

const SEMITONE_RATIO = Math.pow(2, 1 / 12);
const FIFTH_RATIO = Math.pow(2, 7 / 12);

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function getAudioContextCtor(): (new () => AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private unlocked = false;
  private listenersAttached = false;
  private settings: AudioSettings = {
    masterVolume: 0.78,
    muted: false,
  };

  private readonly handleFirstGesture = (): void => {
    this.unlock();
    if (this.unlocked) {
      this.detachUnlockListeners();
    }
  };

  /**
   * Attaches lazy first-gesture unlock listeners on window.
   * Safe to call multiple times or in SSR/jsdom environments.
   */
  public attachUnlockListeners(): void {
    if (this.listenersAttached || typeof window === 'undefined') return;
    this.listenersAttached = true;
    window.addEventListener('pointerdown', this.handleFirstGesture, { passive: true });
    window.addEventListener('keydown', this.handleFirstGesture, { passive: true });
  }

  public detachUnlockListeners(): void {
    if (!this.listenersAttached || typeof window === 'undefined') return;
    this.listenersAttached = false;
    window.removeEventListener('pointerdown', this.handleFirstGesture);
    window.removeEventListener('keydown', this.handleFirstGesture);
  }

  private ensureGraph(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;

    const ctx = new Ctor();
    const masterGain = ctx.createGain();
    const compressor = ctx.createDynamicsCompressor();

    compressor.threshold.value = -12;
    compressor.ratio.value = 8;
    compressor.knee.value = 12;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.15;

    masterGain.gain.value = this.effectiveGain();
    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.noiseBuffer = this.createNoiseBuffer(ctx);
    return ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    try {
      const length = Math.max(1, Math.floor(ctx.sampleRate * 0.5));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    } catch {
      return null;
    }
  }

  private effectiveGain(): number {
    return this.settings.muted ? 0 : clamp(this.settings.masterVolume, 0, 1);
  }

  private syncMasterGain(): void {
    if (!this.masterGain || !this.ctx) return;
    const target = this.effectiveGain();
    const now = this.ctx.currentTime;
    try {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(target, now + 0.015);
    } catch {
      this.masterGain.gain.value = target;
    }
  }

  /**
   * Lazily constructs the Web Audio graph, resumes suspended context,
   * and plays a 1-sample silent buffer to unlock iOS Safari WebAudio.
   */
  public unlock(): boolean {
    const ctx = this.ensureGraph();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      const resumeResult = ctx.resume();
      if (resumeResult && typeof resumeResult.catch === 'function') {
        resumeResult.catch(() => {
          // Ignore autoplay rejections; next user gesture will retry.
        });
      }
    }

    if (!this.unlocked) {
      try {
        const silent = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // Ignore warmup failures on partial mocks/browsers.
      }
      this.unlocked = true;
    }

    return true;
  }

  public setVolume(volume: number): void {
    this.settings.masterVolume = clamp(Number.isFinite(volume) ? volume : 0, 0, 1);
    this.syncMasterGain();
  }

  public setMuted(muted: boolean): void {
    this.settings.muted = Boolean(muted);
    this.syncMasterGain();
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public isReady(): boolean {
    return this.ctx !== null && this.unlocked;
  }

  private getOutput(): { ctx: AudioContext; out: GainNode; now: number } | null {
    if (this.settings.muted || this.settings.masterVolume <= 0) return null;
    const ctx = this.ensureGraph();
    if (!ctx || !this.masterGain) return null;
    if (ctx.state === 'suspended') {
      const p = ctx.resume();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    }
    return { ctx, out: this.masterGain, now: ctx.currentTime };
  }

  private scheduleTone(
    ctx: AudioContext,
    out: AudioNode,
    type: OscillatorType,
    startFreq: number,
    endFreq: number | null,
    startTime: number,
    duration: number,
    peakGain: number,
    attack = 0.004
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
    if (endFreq !== null && endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    const safePeak = Math.max(0.0005, peakGain);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(safePeak, startTime + Math.min(attack, duration * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(out);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private scheduleNoiseBurst(
    ctx: AudioContext,
    out: AudioNode,
    filterType: BiquadFilterType,
    filterFreq: number,
    q: number,
    startTime: number,
    duration: number,
    peakGain: number
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(40, filterFreq), startTime);
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(Math.max(0.0005, peakGain), startTime + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  public play(id: SfxId, value?: number): void {
    switch (id) {
      case 'UI_TAP':
        this.playUiTap();
        break;
      case 'HOLD_TICK':
        this.playHoldTick(value ?? 0.5);
        break;
      case 'CARD_REVEAL':
        this.playCardReveal();
        break;
      case 'CORRECT':
        this.playCorrect(value ?? 1);
        break;
      case 'PASS':
        this.playPass();
        break;
      case 'UNDO':
        this.playUndo();
        break;
      case 'TICK_URGENT':
        this.playTickUrgent(value ?? 10);
        break;
      case 'BUZZER':
        this.playBuzzer();
        break;
      case 'ALPHA_COMPLETE':
        this.playAlphaComplete();
        break;
      case 'PODIUM_STEP':
        this.playPodiumStep(value ?? 3);
        break;
      case 'DRUMROLL':
        this.playDrumroll();
        break;
      case 'VICTORY_FANFARE':
        this.playVictoryFanfare();
        break;
      case 'COUNTDOWN_TICK':
        this.playCountdownTick(value ?? 3);
        break;
      case 'COUNTDOWN_GO':
        this.playCountdownGo();
        break;
    }
  }

  /** Crisp 680 -> 420Hz sine/triangle chirp (35ms) */
  public playUiTap(): void {
    const graph = this.getOutput();
    if (!graph) return;
    const { ctx, out, now } = graph;
    this.scheduleTone(ctx, out, 'sine', 680, 420, now, 0.035, 0.22, 0.002);
    this.scheduleTone(ctx, out, 'triangle', 680, 420, now, 0.03, 0.08, 0.002);
  }

  /** Rising soft woodblock ping (440 -> 660Hz) */
  public playHoldTick(progress = 0.5): void {
    const graph = this.getOutput();
    if (!graph) return;
    const { ctx, out, now } = graph;
    const t = clamp(progress, 0, 1);
    const freq = 440 + (660 - 440) * t;
    this.scheduleTone(ctx, out, 'triangle', freq, freq * 1.06, now, 0.055, 0.16 + 0.06 * t, 0.002);
    this.scheduleTone(ctx, out, 'sine', freq * 2, freq * 1.9, now, 0.035, 0.05, 0.002);
  }

  /** Bandpass noise (1.8kHz, 90ms) + triangle snap (520 -> 780Hz) */
  public playCardReveal(): void {
    const graph = this.getOutput();
    if (!graph) return;
    const { ctx, out, now } = graph;
    this.scheduleNoiseBurst(ctx, out, 'bandpass', 1800, 1.4, now, 0.09, 0.24);
    this.scheduleTone(ctx, out, 'triangle', 520, 780, now + 0.015, 0.09, 0.22, 0.004);
  }

  /** Crisp woodblock/marimba countdown beat (3 -> 440Hz, 2 -> 523.25Hz, 1 -> 659.25Hz) */
  public playCountdownTick(step = 3): void {
    const graph = this.getOutput();
    if (!graph) return;
    const { ctx, out, now } = graph;
    const clamped = Math.max(1, Math.min(3, Math.round(step)));
    const freqMap: Record<number, number> = {
      3: 440.0,
      2: 523.25,
      1: 659.25,
    };
    const freq = freqMap[clamped] ?? 440.0;
    this.scheduleTone(ctx, out, 'triangle', freq, freq * 1.04, now, 0.14, 0.28, 0.003);
    this.scheduleTone(ctx, out, 'sine', freq * 2, freq * 1.92, now, 0.08, 0.1, 0.002);
  }

  /** Energetic start-of-round whoosh + rising octave bell snap */
  public playCountdownGo(): void {
    const graph = this.getOutput();
    if (!graph) return;
    const { ctx, out, now } = graph;
    this.scheduleNoiseBurst(ctx, out, 'bandpass', 1800, 1.3, now, 0.1, 0.24);
    this.scheduleTone(ctx, out, 'triangle', 783.99, 1046.5, now + 0.01, 0.16, 0.28, 0.004);
    this.scheduleTone(ctx, out, 'sine', 1318.51, 1318.51, now + 0.055, 0.24, 0.2, 0.004);
  }

  /**
   * Dual-oscillator marimba/bell climbing the C Major Pentatonic ladder.
   * At streak >= 3, layers a sparkling 5th (+7 semitones) 40ms later.
   * At streak >= 5, adds a high octave shimmer + warm fiery noise whoosh.
   * At streak >= 7, adds an upper fifth shimmer + richer ember whoosh.
   */
  public playCorrect(streak = 1): void {
    const graph = this.getOutput();
    if (!graph) return;
    const { ctx, out, now } = graph;
    const index = clamp(Math.floor(streak) - 1, 0, PENTATONIC_LADDER.length - 1);
    const root = PENTATONIC_LADDER[index];

    this.scheduleTone(ctx, out, 'sine', root, root, now, 0.24, 0.34, 0.004);
    this.scheduleTone(ctx, out, 'triangle', root * 2, root * 2, now, 0.18, 0.14, 0.003);

    if (streak >= 3) {
      const fifth = root * FIFTH_RATIO;
      this.scheduleTone(ctx, out, 'sine', fifth, fifth, now + 0.04, 0.26, 0.28, 0.004);
      this.scheduleTone(ctx, out, 'triangle', fifth * 2, fifth * 2, now + 0.04, 0.19, 0.12, 0.003);

      if (streak >= 5) {
        this.scheduleTone(ctx, out, 'sine', root * 2, root * 2, now + 0.075, 0.28, 0.22, 0.004);
        this.scheduleNoiseBurst(ctx, out, 'bandpass', 1900, 1.2, now + 0.02, 0.13, 0.14);
      }

      if (streak >= 7) {
        this.scheduleTone(ctx, out, 'triangle', fifth * 2, fifth * 2, now + 0.105, 0.3, 0.2, 0.004);
        this.scheduleNoiseBurst(ctx, out, 'bandpass', 2400, 1.4, now + 0.04, 0.16, 0.18);
      }
    }
  }

  /** Soft matte two-note downward slide (triangle 340 -> 230Hz, lowpass 900Hz) */
  public playPass(): void {
    const graph = this.getOutput();
    if (!graph) return;
    const { ctx, out, now } = graph;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.Q.value = 0.8;
    filter.connect(out);

    this.scheduleTone(ctx, filter, 'triangle', 340, 275, now, 0.075, 0.24, 0.006);
    this.scheduleTone(ctx, filter, 'triangle', 275, 230, now + 0.055, 0.11, 0.2, 0.006);
  }

  /** Reverse-envelope chirp (320 -> 580Hz, 80ms) */
  public playUndo(): void {
    const graph = this.getOutput();
    if (!graph) return;
    const { ctx, out, now } = graph;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.08);

    // Reverse envelope swell peaking near the tail before crisp cut
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.exponentialRampToValueAtTime(0.24, now + 0.068);
    gain.gain.linearRampToValueAtTime(0.0001, now + 0.085);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /** Highpass 2.4kHz rim-click + sub-bass heartbeat (95 -> 42Hz); +1 semitone rise on 3, 2, 1 */
  public playTickUrgent(sec = 10): void {
    const graph = this.getOutput();
    if (!graph) return;
    const { ctx, out, now } = graph;

    let pitchMult = 1;
    if (sec <= 3 && sec > 0) {
      const steps = 4 - Math.ceil(sec); // 3->1, 2->2, 1->3
      pitchMult = Math.pow(SEMITONE_RATIO, steps);
    }

    this.scheduleNoiseBurst(ctx, out, 'highpass', 2400 * pitchMult, 2.0, now, 0.025, 0.22);
    this.scheduleTone(ctx, out, 'sine', 95 * pitchMult, 42 * pitchMult, now, 0.11, 0.36, 0.004);
  }

  /** Two detuned sawtooth oscillators (146.8 + 149.2Hz) through resonant lowpass (650 -> 280Hz, 580ms) */
  public playBuzzer(): void {
    const graph = this.getOutput();
    if (!graph) return;
    const { ctx, out, now } = graph;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.58);
    filter.Q.value = 3.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.015);
    gain.gain.setValueAtTime(0.28, now + 0.42);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);

    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(146.8, now);

    const oscB = ctx.createOscillator();
    oscB.type = 'sawtooth';
    oscB.frequency.setValueAtTime(149.2, now);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + 0.6);
    oscB.stop(now + 0.6);
  }

  /** Sparkling ascending C-major arpeggio + chime shimmer for A->Z +5 bonus */
  public playAlphaComplete(): void {
    const graph = this.getOutput();
    if (!graph) return;
    const { ctx, out, now } = graph;

    const arp = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    arp.forEach((freq, i) => {
      const start = now + i * 0.055;
      this.scheduleTone(ctx, out, 'sine', freq, freq, start, 0.36, 0.24, 0.004);
      this.scheduleTone(ctx, out, 'triangle', freq * 2, freq * 2, start + 0.01, 0.24, 0.08, 0.003);
    });
  }

  /** Timpani boom (110 -> 65Hz) + ascending triad (C4-E4-G4 for 3rd, D4-F#4-A4 for 2nd) */
  public playPodiumStep(rank = 3): void {
    const graph = this.getOutput();
    if (!graph) return;
    const { ctx, out, now } = graph;

    this.scheduleTone(ctx, out, 'sine', 110, 65, now, 0.42, 0.45, 0.005);
    this.scheduleNoiseBurst(ctx, out, 'lowpass', 320, 1.0, now, 0.14, 0.16);

    const triad =
      rank === 2
        ? [293.66, 369.99, 440.0] // D4 - F#4 - A4
        : rank === 1
          ? [329.63, 415.3, 493.88] // E4 - G#4 - B4
          : [261.63, 329.63, 392.0]; // C4 - E4 - G4

    triad.forEach((freq, idx) => {
      const t = now + 0.05 + idx * 0.07;
      this.scheduleTone(ctx, out, 'triangle', freq, freq, t, 0.45, 0.22, 0.008);
      this.scheduleTone(ctx, out, 'sine', freq * 2, freq * 2, t, 0.35, 0.08, 0.008);
    });
  }

  /** 1.6s accelerating bandpass noise bursts (18 -> 32Hz rate) with rising gain envelope */
  public playDrumroll(): void {
    const graph = this.getOutput();
    if (!graph) return;
    const { ctx, out, now } = graph;

    const totalDuration = 1.6;
    let t = 0;
    let step = 0;
    while (t < totalDuration) {
      const progress = t / totalDuration;
      const rate = 18 + (32 - 18) * progress;
      const interval = 1 / rate;
      const gain = 0.06 + 0.22 * progress * progress;
      const filterFreq = 1200 + 900 * progress;
      this.scheduleNoiseBurst(ctx, out, 'bandpass', filterFreq, 1.6, now + t, 0.032, gain);
      // Subtle alternating stick tone
      if (step % 2 === 0) {
        this.scheduleTone(ctx, out, 'triangle', 165 + 40 * progress, 120, now + t, 0.025, gain * 0.28, 0.002);
      }
      t += interval;
      step += 1;
    }
  }

  /** 5-note stacked fanfare C5->G5->A5->B5->C6 over sustained Cmaj9 pad + high bell sparkles */
  public playVictoryFanfare(): void {
    const graph = this.getOutput();
    if (!graph) return;
    const { ctx, out, now } = graph;

    // Sustained Cmaj9 pad (C4, E4, G4, B4, D5)
    const padNotes = [261.63, 329.63, 392.0, 493.88, 587.33];
    padNotes.forEach((freq) => {
      this.scheduleTone(ctx, out, 'triangle', freq, freq, now, 1.55, 0.09, 0.04);
      this.scheduleTone(ctx, out, 'sine', freq, freq, now, 1.6, 0.07, 0.05);
    });

    // 5-note stacked melody: C5 -> G5 -> A5 -> B5 -> C6
    const melody = [
      { freq: 523.25, t: 0.0, dur: 0.22 },
      { freq: 783.99, t: 0.14, dur: 0.22 },
      { freq: 880.0, t: 0.28, dur: 0.22 },
      { freq: 987.77, t: 0.42, dur: 0.22 },
      { freq: 1046.5, t: 0.56, dur: 0.95 },
    ];
    melody.forEach(({ freq, t, dur }) => {
      this.scheduleTone(ctx, out, 'sawtooth', freq, freq, now + t, dur, 0.09, 0.008);
      this.scheduleTone(ctx, out, 'triangle', freq, freq, now + t, dur, 0.18, 0.006);
      this.scheduleTone(ctx, out, 'sine', freq * 2, freq * 2, now + t, dur * 0.75, 0.07, 0.004);
    });

    // High bell sparkles
    const sparkles = [1567.98, 2093.0, 1975.53, 2349.32, 2637.02];
    sparkles.forEach((freq, i) => {
      const start = now + 0.56 + i * 0.085;
      this.scheduleTone(ctx, out, 'sine', freq, freq, start, 0.45, 0.08, 0.003);
    });
  }

  /** Exposed for tests to inspect/reset cleanly. */
  public _resetForTests(): void {
    this.detachUnlockListeners();
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.unlocked = false;
    this.settings = { masterVolume: 0.78, muted: false };
  }
}

export const audioEngine = new AudioEngine();
