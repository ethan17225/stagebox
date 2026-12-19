import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { audioEngine } from '@/engine/audioEngine';

interface MockParam {
  value: number;
  setValueAtTime: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime: ReturnType<typeof vi.fn>;
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  cancelScheduledValues: ReturnType<typeof vi.fn>;
}

function createMockParam(initial = 0): MockParam {
  return {
    value: initial,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  };
}

class MockAudioContext {
  public state: AudioContextState = 'suspended';
  public currentTime = 1.0;
  public sampleRate = 44100;
  public destination = { kind: 'destination' };

  public createdGains: Array<{ gain: MockParam; connect: ReturnType<typeof vi.fn> }> = [];
  public createdCompressors: Array<{
    threshold: MockParam;
    ratio: MockParam;
    knee: MockParam;
    attack: MockParam;
    release: MockParam;
    connect: ReturnType<typeof vi.fn>;
  }> = [];
  public createdOscillators: Array<{
    type: OscillatorType;
    frequency: MockParam;
    connect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }> = [];
  public createdBufferSources: Array<{
    buffer: AudioBuffer | null;
    connect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }> = [];
  public createdFilters: Array<{
    type: BiquadFilterType;
    frequency: MockParam;
    Q: MockParam;
    connect: ReturnType<typeof vi.fn>;
  }> = [];
  public createdBuffers: Array<{ channels: number; length: number; sampleRate: number }> = [];
  public resume = vi.fn(async () => {
    this.state = 'running';
  });

  createGain() {
    const node = {
      gain: createMockParam(1),
      connect: vi.fn(),
    };
    this.createdGains.push(node);
    return node as unknown as GainNode;
  }

  createDynamicsCompressor() {
    const node = {
      threshold: createMockParam(0),
      ratio: createMockParam(1),
      knee: createMockParam(0),
      attack: createMockParam(0),
      release: createMockParam(0),
      connect: vi.fn(),
    };
    this.createdCompressors.push(node);
    return node as unknown as DynamicsCompressorNode;
  }

  createOscillator() {
    const node = {
      type: 'sine' as OscillatorType,
      frequency: createMockParam(440),
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
    this.createdOscillators.push(node);
    return node as unknown as OscillatorNode;
  }

  createBiquadFilter() {
    const node = {
      type: 'lowpass' as BiquadFilterType,
      frequency: createMockParam(1000),
      Q: createMockParam(1),
      connect: vi.fn(),
    };
    this.createdFilters.push(node);
    return node as unknown as BiquadFilterNode;
  }

  createBuffer(channels: number, length: number, sampleRate: number) {
    this.createdBuffers.push({ channels, length, sampleRate });
    const data = new Float32Array(length);
    return {
      numberOfChannels: channels,
      length,
      sampleRate,
      getChannelData: () => data,
    } as unknown as AudioBuffer;
  }

  createBufferSource() {
    const node = {
      buffer: null as AudioBuffer | null,
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
    this.createdBufferSources.push(node);
    return node as unknown as AudioBufferSourceNode;
  }
}

describe('audioEngine', () => {
  let activeMockCtx: MockAudioContext | null = null;
  const origAudioContext = (window as unknown as { AudioContext?: unknown }).AudioContext;

  beforeEach(() => {
    audioEngine._resetForTests();
    activeMockCtx = null;
    (window as unknown as { AudioContext?: unknown }).AudioContext = class extends MockAudioContext {
      constructor() {
        super();
        activeMockCtx = this;
      }
    };
  });

  afterEach(() => {
    audioEngine._resetForTests();
    (window as unknown as { AudioContext?: unknown }).AudioContext = origAudioContext;
  });

  it('safely no-ops when AudioContext is unavailable', () => {
    (window as unknown as { AudioContext?: unknown }).AudioContext = undefined;
    expect(audioEngine.unlock()).toBe(false);
    expect(() => {
      audioEngine.playUiTap();
      audioEngine.playCorrect(4);
      audioEngine.playBuzzer();
      audioEngine.playVictoryFanfare();
    }).not.toThrow();
  });

  it('creates master gain -> DynamicsCompressor limiter -> destination chain and warms up iOS buffer', () => {
    expect(audioEngine.unlock()).toBe(true);
    expect(activeMockCtx).not.toBeNull();
    const ctx = activeMockCtx!;

    expect(ctx.resume).toHaveBeenCalledTimes(1);
    expect(ctx.createdCompressors).toHaveLength(1);
    const comp = ctx.createdCompressors[0];
    expect(comp.threshold.value).toBe(-12);
    expect(comp.ratio.value).toBe(8);
    expect(comp.knee.value).toBe(12);
    expect(comp.attack.value).toBe(0.003);
    expect(comp.release.value).toBe(0.15);

    const masterGain = ctx.createdGains[0];
    expect(masterGain.connect).toHaveBeenCalledWith(comp);
    expect(comp.connect).toHaveBeenCalledWith(ctx.destination);

    // 1-sample silent buffer warmup for iOS Safari
    const silentBuffer = ctx.createdBuffers.find((b) => b.length === 1);
    expect(silentBuffer).toBeDefined();
    expect(ctx.createdBufferSources[0].start).toHaveBeenCalledWith(0);
    expect(ctx.createdBufferSources[0].connect).toHaveBeenCalledWith(ctx.destination);
    expect(audioEngine.isReady()).toBe(true);
  });

  it('supports volume clamping and mute gain control', () => {
    audioEngine.unlock();
    const masterGain = activeMockCtx!.createdGains[0];

    audioEngine.setVolume(0.42);
    expect(audioEngine.getSettings().masterVolume).toBeCloseTo(0.42);
    expect(masterGain.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0.42, expect.any(Number));

    audioEngine.setVolume(2.5);
    expect(audioEngine.getSettings().masterVolume).toBe(1);

    audioEngine.setMuted(true);
    expect(audioEngine.getSettings().muted).toBe(true);
    expect(masterGain.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, expect.any(Number));

    const oscBefore = activeMockCtx!.createdOscillators.length;
    audioEngine.playCorrect(3);
    expect(activeMockCtx!.createdOscillators.length).toBe(oscBefore);

    audioEngine.setMuted(false);
    audioEngine.playCorrect(3);
    expect(activeMockCtx!.createdOscillators.length).toBeGreaterThan(oscBefore);
  });

  it('scales playCorrect pitch up the C Major Pentatonic ladder and adds a 5th harmony at streak >= 3', () => {
    audioEngine.unlock();
    const ctx = activeMockCtx!;

    audioEngine.playCorrect(1);
    expect(ctx.createdOscillators).toHaveLength(2);
    expect(ctx.createdOscillators[0].frequency.setValueAtTime).toHaveBeenCalledWith(
      523.25,
      expect.any(Number)
    );

    const start3 = ctx.createdOscillators.length;
    audioEngine.playCorrect(3);
    const oscs3 = ctx.createdOscillators.slice(start3);
    // Streak 3: root pair (E5 = 659.25) + sparkling fifth pair (+7 semitones)
    expect(oscs3).toHaveLength(4);
    expect(oscs3[0].frequency.setValueAtTime).toHaveBeenCalledWith(659.25, expect.any(Number));
    const fifthFreq = oscs3[2].frequency.setValueAtTime.mock.calls[0][0] as number;
    expect(fifthFreq).toBeCloseTo(659.25 * Math.pow(2, 7 / 12), 2);
    const fifthStart = oscs3[2].start.mock.calls[0][0] as number;
    const rootStart = oscs3[0].start.mock.calls[0][0] as number;
    expect(fifthStart - rootStart).toBeCloseTo(0.04, 3);

    const start6 = ctx.createdOscillators.length;
    audioEngine.playCorrect(6);
    const oscs6 = ctx.createdOscillators.slice(start6);
    expect(oscs6[0].frequency.setValueAtTime).toHaveBeenCalledWith(1046.5, expect.any(Number));
    // Streak >= 5 adds an extra high octave sparkle oscillator (5 total)
    expect(oscs6.length).toBe(5);
  });

  it('plays countdown ticks, countdown go, and high-streak shimmer/whoosh layers', () => {
    audioEngine.unlock();
    const ctx = activeMockCtx!;

    const oscBeforeTick = ctx.createdOscillators.length;
    audioEngine.playCountdownTick(3);
    audioEngine.playCountdownTick(2);
    audioEngine.playCountdownTick(1);
    audioEngine.play('COUNTDOWN_TICK', 3);
    expect(ctx.createdOscillators.length).toBeGreaterThan(oscBeforeTick + 4);

    const oscBeforeGo = ctx.createdOscillators.length;
    const noiseBeforeGo = ctx.createdBufferSources.length;
    audioEngine.playCountdownGo();
    audioEngine.play('COUNTDOWN_GO');
    expect(ctx.createdOscillators.length).toBeGreaterThan(oscBeforeGo);
    expect(ctx.createdBufferSources.length).toBeGreaterThan(noiseBeforeGo);

    const oscBefore5 = ctx.createdOscillators.length;
    const noiseBefore5 = ctx.createdBufferSources.length;
    audioEngine.playCorrect(5);
    expect(ctx.createdOscillators.length - oscBefore5).toBe(5);
    expect(ctx.createdBufferSources.length - noiseBefore5).toBe(1);

    const oscBefore7 = ctx.createdOscillators.length;
    const noiseBefore7 = ctx.createdBufferSources.length;
    audioEngine.playCorrect(7);
    expect(ctx.createdOscillators.length - oscBefore7).toBe(6);
    expect(ctx.createdBufferSources.length - noiseBefore7).toBe(2);
  });

  it('executes every procedural SFX method cleanly without throwing', () => {
    audioEngine.unlock();
    const ctx = activeMockCtx!;

    expect(() => {
      audioEngine.playUiTap();
      audioEngine.playHoldTick(0.2);
      audioEngine.playHoldTick(0.9);
      audioEngine.playCardReveal();
      audioEngine.playCorrect(1);
      audioEngine.playCorrect(5);
      audioEngine.playPass();
      audioEngine.playUndo();
      audioEngine.playTickUrgent(10);
      audioEngine.playTickUrgent(3);
      audioEngine.playTickUrgent(1);
      audioEngine.playBuzzer();
      audioEngine.playAlphaComplete();
      audioEngine.playPodiumStep(3);
      audioEngine.playPodiumStep(2);
      audioEngine.playPodiumStep(1);
      audioEngine.playDrumroll();
      audioEngine.playVictoryFanfare();
      audioEngine.play('UI_TAP');
      audioEngine.play('ALPHA_COMPLETE');
    }).not.toThrow();

    expect(ctx.createdOscillators.length).toBeGreaterThan(25);
    expect(ctx.createdBufferSources.length).toBeGreaterThan(20);
  });

  it('unlocks lazily via window pointerdown listener', () => {
    audioEngine.attachUnlockListeners();
    expect(audioEngine.isReady()).toBe(false);
    window.dispatchEvent(new Event('pointerdown'));
    expect(audioEngine.isReady()).toBe(true);
    audioEngine.detachUnlockListeners();
  });
});
