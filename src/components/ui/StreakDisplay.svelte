<script lang="ts">
  import { onMount } from 'svelte';
  import { displayStreak, getStreakState } from '../../lib/game/storage';
  import { getTodayDateString, localMidnightDelay } from '../../lib/game/prng';
  import type { Locale } from '../../lib/i18n/ui';
  let { locale, compact = false }: { locale: Locale; compact?: boolean } = $props();
  let count = $state(0);
  let complete = $state(false);
  let loaded = $state(false);
  const description = $derived(locale === 'vi' ? 'ngày liên tiếp' : 'day streak');
  const todayLabel = $derived(locale === 'vi' ? 'Đã hoàn thành hôm nay' : 'Completed today');
  onMount(() => {
    let rollover: ReturnType<typeof setTimeout>;
    function sync() {
      const state = getStreakState();
      const today = getTodayDateString();
      count = displayStreak(state, today);
      complete = state.lastCompletedDate === today;
      loaded = true;
      clearTimeout(rollover);
      rollover = setTimeout(sync, localMidnightDelay() + 50);
    }
    sync();
    window.addEventListener('pageshow', sync);
    window.addEventListener('puzzlelab:score', sync);
    window.addEventListener('storage', sync);
    return () => {
      clearTimeout(rollover);
      window.removeEventListener('pageshow', sync);
      window.removeEventListener('puzzlelab:score', sync);
      window.removeEventListener('storage', sync);
    };
  });
</script>

<span
  class="streak"
  aria-busy={!loaded}
  role="status"
  aria-live="polite"
  title={complete ? todayLabel : undefined}
>
  <svg width="21" height="23" viewBox="0 0 24 26" aria-hidden="true">
    <path
      fill="#f97316"
      d="M12 25c-6.2 0-10-4.6-10-10C2 11 4.2 8 6 6c0 3 1 4.5 2.2 5.3C9 7 14 6.4 12.6 1c4.2 1.4 7.2 5.8 6.3 10 1.3-.5 1.9-1.5 2-2.4 3.6 8.4-1.3 16.4-8.9 16.4Z"
    /><path fill="#ffda6b" d="M7.8 19c0-2.4 3-4.7 4.2-7.7.5 2.6 4.6 4.6 4.6 7.8 0 6.1-8.8 6.1-8.8-.1Z" />
  </svg>
  <span>{count}<span class={compact ? 'sr-only' : undefined}> {description}</span></span>
  {#if !compact}<span
      class="tick"
      aria-hidden={!complete}
      aria-label={complete ? todayLabel : undefined}
      role="img"
    >
      {complete ? '✓' : ''}
    </span>{/if}
</span>

<style>
  .streak {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    font-variant-numeric: tabular-nums;
    font-size: 0.9rem;
    line-height: 1.4;
    font-weight: 700;
    color: var(--ink-secondary);
    white-space: nowrap;
  }
  @media (scripting: enabled) {
    .streak[aria-busy='true'] {
      visibility: hidden;
    }
  }
  .tick {
    width: 0.8em;
    color: var(--success);
    font-weight: 800;
  }
</style>
