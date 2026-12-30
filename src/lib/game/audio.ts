import { getMuted, isBrowser } from './storage';

const TILE_HZ = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99] as const;
let context: AudioContext | undefined;

/** Call from a user gesture to enable delayed cues on browsers with autoplay restrictions. */
export function prepareAudio(): AudioContext | undefined {
  if (!isBrowser() || getMuted() || typeof window.AudioContext !== 'function') return;
  try {
    if (!context || context.state === 'closed') {
      if (window.navigator?.userActivation?.hasBeenActive === false) return;
      context = new window.AudioContext();
    }
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    return context;
  } catch {
    return undefined;
  }
}

function playNotes(
  notes: readonly number[],
  durationMs: number,
  type: OscillatorType,
  volume: number,
): void {
  if (!Number.isFinite(durationMs) || durationMs <= 0 || !Number.isFinite(volume) || volume <= 0) return;
  const ctx = prepareAudio();
  if (!ctx) return;
  try {
    // Schedule the whole phrase against one audio clock, not drifting JS timers.
    const duration = durationMs / 1000;
    let start = ctx.currentTime;
    for (const frequency of notes) {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(Math.min(volume, 1), start + Math.min(0.008, duration / 2));
      gain.gain.linearRampToValueAtTime(0, start + duration);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + duration);
      start += duration;
    }
  } catch {
    // Audio is optional; a browser or device refusing output must not stop play.
  }
}

export function playTone(
  freqHz: number,
  durationMs = 150,
  type: OscillatorType = 'sine',
  volume = 0.08,
): void {
  if (Number.isFinite(freqHz) && freqHz > 0) playNotes([freqHz], durationMs, type, volume);
}

export function playSuccessChime(): void {
  playNotes([523.25, 659.25, 783.99], 130, 'sine', 0.08);
}

export function playSoftError(): void {
  playNotes([220, 185], 160, 'triangle', 0.035);
}

export function playTileClick(index: number): void {
  const frequency = TILE_HZ[index % TILE_HZ.length];
  if (frequency !== undefined) playTone(frequency, 100);
}
