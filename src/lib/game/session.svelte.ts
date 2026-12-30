import { siteConfig } from '../../config/site';
import { createActiveTimer, type GameMode, type Locale } from './runtime';
import { getTodayDateString, getDailyEditionNumber } from './prng';
import { getGameStats, getMuted, getSeniorMode, recordGameScore, setMuted } from './storage';
import { playTileClick, prepareAudio } from './audio';

export interface GameProps {
  locale: Locale;
  mode: GameMode;
  url: string;
  name: string;
}
export interface GameScore {
  score: number;
  accuracyPct: number;
  percentile?: number;
  label: string;
}

/** Single owner for active time, pause, and one pending game transition. Game rules stay in plain TS. */
export class PracticeSession {
  mode = $state<GameMode>('unlimited');
  relaxed = $state(false);
  muted = $state(false);
  senior = $state(false);
  paused = $state(false);
  state = $state<'ready' | 'playing' | 'done'>('ready');
  date = $state('');
  best = $state<number>();
  score = $state<GameScore>();
  status = $state('');
  active = $derived(this.state === 'playing' && !this.paused);
  private timer = createActiveTimer();
  private frame?: number;
  private pending?: () => void;
  private get statsId() {
    // Memory scores changed units in v3; keep their existing history separate.
    return [
      'number-memory',
      'sequence-memory',
      'chimp-test',
      'dual-n-back',
      'matching-for-seniors',
    ].includes(this.id)
      ? `${this.id}-v3`
      : this.id;
  }
  constructor(
    readonly id: string,
    readonly defaultRelaxed = false,
  ) {
    this.relaxed = defaultRelaxed;
  }
  mount(mode: GameMode) {
    this.mode = mode;
    this.muted = getMuted();
    this.senior = getSeniorMode();
    this.relaxed = this.defaultRelaxed || this.senior;
    this.best = getGameStats(this.statsId)?.bestScore;
    const change = (e: CustomEvent<{ enabled: boolean }>) => {
      this.senior = e.detail.enabled;
      if (this.senior) this.relaxed = true;
    };
    const hide = () => {
      if (document.hidden && this.active) this.pause();
    };
    const syncMute = () => {
      this.muted = getMuted();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('senior-mode-change', change);
    window.addEventListener('storage', syncMute);
    return () => {
      this.cancel();
      this.timer.pause();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('senior-mode-change', change);
      window.removeEventListener('storage', syncMute);
    };
  }
  toggleMute() {
    this.muted = !this.muted;
    setMuted(this.muted);
    if (!this.muted) playTileClick(3);
  }
  start() {
    prepareAudio();
    this.cancel();
    this.paused = false;
    this.score = undefined;
    this.status = '';
    this.date = getTodayDateString();
    this.timer.reset();
    this.timer.start();
    this.state = 'playing';
  }
  elapsedMs() {
    return this.timer.getElapsedSec() * 1000;
  }
  /** Deadlines run against the visible-time clock, not wall time. */
  after(ms: number, callback: () => void, progress?: (fraction: number) => void) {
    this.cancel();
    const end = this.elapsedMs() + ms;
    const step = () => {
      if (!this.active) return;
      const left = end - this.elapsedMs();
      progress?.(Math.max(0, Math.min(1, left / ms)));
      if (left <= 0) {
        this.frame = undefined;
        this.pending = undefined;
        callback();
      } else this.frame = requestAnimationFrame(step);
    };
    this.pending = step;
    this.frame = requestAnimationFrame(step);
  }
  private cancel() {
    if (this.frame !== undefined) cancelAnimationFrame(this.frame);
    this.frame = undefined;
    this.pending = undefined;
  }
  pause() {
    if (!this.active) return;
    this.timer.pause();
    this.paused = true;
    if (this.frame !== undefined) cancelAnimationFrame(this.frame);
  }
  resume() {
    if (!this.paused || this.state !== 'playing') return;
    this.paused = false;
    this.timer.start();
    if (this.pending) this.frame = requestAnimationFrame(this.pending);
  }
  reset() {
    this.cancel();
    this.timer.reset();
    this.paused = false;
    this.state = 'ready';
    this.status = '';
    this.score = undefined;
  }
  finish(result: GameScore) {
    if (!this.active) return;
    this.cancel();
    this.timer.pause();
    this.score = result;
    this.state = 'done';
    this.status = result.label;
    this.best = recordGameScore(this.statsId, result.score).bestScore;
  }
  shareText({ name, url }: GameProps) {
    const edition = this.mode === 'daily' ? ` #${getDailyEditionNumber(this.date)}` : '';
    const pct = this.score?.accuracyPct ?? 0;
    return `${siteConfig.brandName} · ${name}${edition}\n${this.score?.label}\n${[20, 40, 60, 80, 100].map((t) => (pct >= t ? '🟩' : '⬜')).join('')}\n${url}`;
  }
}
