<script lang="ts">
  import { siteConfig } from '../../config/site';
  import { type Locale } from '../../lib/game/runtime';
  import { getTodayDateString } from '../../lib/game/prng';
  import { getStreakState, displayStreak } from '../../lib/game/storage';
  import { COMMON_UI } from '../../lib/i18n/ui';
  import { renderScoreCardDataUrl } from '../../lib/game/share-card';
  let {
    locale,
    gameId,
    title,
    scoreText,
    emojiLines,
    streakDays,
  }: {
    locale: Locale;
    gameId: string;
    title: string;
    scoreText: string;
    emojiLines: readonly string[];
    streakDays?: number;
  } = $props();
  let failed = $state(false);
  function download() {
    const png = renderScoreCardDataUrl({
      brandName: siteConfig.brandName,
      title,
      scoreText,
      emojiLines,
      streakDays: streakDays ?? displayStreak(getStreakState()),
      locale,
    });
    failed = !png;
    if (!png) return;
    const link = document.createElement('a');
    link.href = png;
    link.download = `${gameId}-${getTodayDateString()}.png`;
    document.body.append(link);
    link.click();
    link.remove();
  }
</script>

<button type="button" class="text-link" onclick={download}>
  <svg
    aria-hidden="true"
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linejoin="round"
    stroke-linecap="round"
  >
    <path d="M12 3v12m-5-5 5 5 5-5M3 16v4h18v-4" />
  </svg>
  {COMMON_UI[locale].download}
</button>
{#if failed}<span role="status">{COMMON_UI[locale].cardError}</span>{/if}
