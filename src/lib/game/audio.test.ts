import { afterEach, describe, expect, it, vi } from 'vitest';

function webAudio() {
  const created = vi.fn();
  const note = vi.fn<(hz: number, at: number) => void>();
  const ramp = vi.fn<(level: number, at: number) => void>();
  const stop = vi.fn<(at: number) => void>();
  const resume = vi.fn().mockResolvedValue(undefined);
  const waves: OscillatorType[] = [];
  const userActivation = { hasBeenActive: true };
  const prefs = new Map<string, string>();

  class TestContext {
    constructor() {
      created();
    }
    currentTime = 1;
    state = 'suspended';
    resume = resume;
    createOscillator() {
      return {
        type: 'sine' as OscillatorType,
        frequency: { setValueAtTime: note },
        connect: vi.fn(),
        start() {
          waves.push(this.type);
        },
        stop,
      };
    }
    createGain() {
      return { gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: ramp }, connect: vi.fn() };
    }
  }

  vi.stubGlobal('window', {
    AudioContext: TestContext,
    navigator: { userActivation },
    localStorage: {
      getItem: (key: string) => prefs.get(key) ?? null,
      setItem: (key: string, value: string) => prefs.set(key, value),
    },
  });
  return { created, note, ramp, stop, resume, waves, userActivation };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('game audio', () => {
  it('is silent on the server and on browsers without audio output', async () => {
    vi.stubGlobal('window', undefined);
    const { playTone, playSuccessChime, playSoftError, playTileClick } = await import('./audio');
    playTone(440);
    playSuccessChime();
    playSoftError();
    playTileClick(1);
    vi.stubGlobal('window', {});
    expect(() => playTone(440)).not.toThrow();
    vi.stubGlobal('window', {
      AudioContext: class {
        constructor() {
          throw new Error('Device unavailable');
        }
      },
    });
    expect(() => playTone(440)).not.toThrow();
  });

  it('waits for interaction, respects mute before and after initialization, and reuses one context', async () => {
    const { created, note, resume, userActivation } = webAudio();
    userActivation.hasBeenActive = false;
    const { playTone, playSuccessChime, playSoftError, playTileClick } = await import('./audio');
    const { setMuted } = await import('./storage');
    expect(created).not.toHaveBeenCalled();
    playTone(440);
    userActivation.hasBeenActive = true;
    setMuted(true);
    playSuccessChime();
    expect(created).not.toHaveBeenCalled();
    setMuted(false);
    playTone(440);
    playTileClick(0);
    expect(resume).toHaveBeenCalled();
    expect(created).toHaveBeenCalledOnce();
    setMuted(true);
    playSoftError();
    expect(note).toHaveBeenCalledTimes(2);
  });

  it('uses seconds on the audio clock, honoring tone duration, gain and waveform', async () => {
    const { waves, note, ramp, stop } = webAudio();
    const { playTone } = await import('./audio');
    playTone(330, 250, 'square', 0.2);
    expect(note).toHaveBeenCalledWith(330, 1);
    expect(waves).toEqual(['square']);
    expect(ramp.mock.calls[0][0]).toBe(0.2);
    expect(ramp.mock.calls[0][1]).toBeGreaterThan(1);
    expect(ramp).toHaveBeenLastCalledWith(0, 1.25);
    expect(stop).toHaveBeenCalledWith(1.25);
  });

  it('schedules an ascending C5–E5–G5 and a quieter descending triangle pair', async () => {
    const { note, waves, ramp } = webAudio();
    const { playSuccessChime, playSoftError } = await import('./audio');
    playSuccessChime();
    playSoftError();
    expect(note.mock.calls.map(([hz]) => hz)).toEqual([523.25, 659.25, 783.99, 220, 185]);
    expect(waves).toEqual(['sine', 'sine', 'sine', 'triangle', 'triangle']);
    expect(note.mock.calls[2][1]).toBeGreaterThan(note.mock.calls[1][1]);
    expect(note.mock.calls[4][1]).toBeGreaterThan(note.mock.calls[3][1]);
    expect(ramp.mock.calls[6][0]).toBeLessThan(ramp.mock.calls[0][0]);
  });

  it('maps the nine tiles to the pentatonic scale', async () => {
    const { note } = webAudio();
    const { playTileClick } = await import('./audio');
    for (let i = 0; i < 9; i++) playTileClick(i);
    expect(note.mock.calls.map(([hz]) => hz)).toEqual([
      261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99,
    ]);
  });
});
