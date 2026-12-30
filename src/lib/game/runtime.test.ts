import { afterEach, describe, expect, it, vi } from 'vitest';
import { createActiveTimer } from './runtime';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function clock(initial: DocumentVisibilityState) {
  const page = Object.assign(new EventTarget(), { visibilityState: initial });
  let timeMs = 0;
  vi.stubGlobal('document', page);
  vi.stubGlobal('performance', { now: () => timeMs });
  return {
    advance(ms: number) {
      timeMs += ms;
    },
    show(state: DocumentVisibilityState) {
      page.visibilityState = state;
      page.dispatchEvent(new Event('visibilitychange'));
    },
    removed: vi.spyOn(page, 'removeEventListener'),
  };
}

describe('createActiveTimer', () => {
  it('ignores hidden intervals and keeps sub-second precision across multiple starts', () => {
    const page = clock('visible');
    const timer = createActiveTimer();
    timer.start();
    page.advance(125);
    timer.start();
    page.advance(125);
    page.show('hidden');
    page.advance(50_000);
    expect(timer.getElapsedSec()).toBe(0.25);
    page.show('visible');
    page.advance(750);
    timer.pause();
    page.advance(1_000);
    expect(timer.getElapsedSec()).toBe(1);
    timer.start();
    page.advance(500);
    expect(timer.getElapsedSec()).toBe(1.5);
    timer.reset();
    expect(page.removed).toHaveBeenCalledTimes(2);
    page.advance(1_000);
    expect(timer.getElapsedSec()).toBe(0);
  });

  it('can start hidden and will not auto-resume after a manual pause', () => {
    const page = clock('hidden');
    const timer = createActiveTimer();
    timer.start();
    page.advance(4_000);
    page.show('visible');
    page.advance(250);
    page.show('hidden');
    timer.pause();
    page.show('visible');
    page.advance(4_000);
    expect(timer.getElapsedSec()).toBe(0.25);
  });

  it('keeps the clock inert during static rendering', () => {
    vi.stubGlobal('window', undefined);
    vi.stubGlobal('document', undefined);
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const timer = createActiveTimer();
    timer.start();
    expect(timer.getElapsedSec()).toBe(0);
    timer.pause();
    timer.reset();
    expect(log).not.toHaveBeenCalled();
  });
});
