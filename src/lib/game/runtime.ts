import type { siteConfig } from '../../config/site';
export type Locale = (typeof siteConfig.locales)[number];
export type GameMode = 'daily' | 'unlimited';

/** Measure visible play without polling. Call pause() when the island unmounts. */
export function createActiveTimer() {
  const page = typeof document === 'undefined' ? undefined : document;
  let running = false;
  let activeSince: number | null = null;
  let elapsedMs = 0;

  function syncVisibility(): void {
    if (running && page?.visibilityState === 'visible') {
      activeSince ??= performance.now();
    } else if (activeSince !== null) {
      elapsedMs += performance.now() - activeSince;
      activeSince = null;
    }
  }

  function start(): void {
    if (!page || running) return;
    running = true;
    page.addEventListener('visibilitychange', syncVisibility);
    syncVisibility();
  }

  function pause(): void {
    if (!page || !running) return;
    running = false;
    page.removeEventListener('visibilitychange', syncVisibility);
    syncVisibility();
  }

  function reset(): void {
    pause();
    elapsedMs = 0;
  }

  function getElapsedSec(): number {
    const currentMs = activeSince === null ? 0 : performance.now() - activeSince;
    return (elapsedMs + currentMs) / 1000;
  }

  return { start, pause, reset, getElapsedSec };
}
