<script lang="ts">
  import ScoreCardDownload from '../ui/ScoreCardDownload.svelte';
  import type { GameMode, Locale } from '../../lib/game/runtime';

  import { DAILY_ID, DAILY_ROUNDS, MAX_POINTS } from '../../lib/game/daily-challenge';
  import type { ResultCard } from '../../lib/game/daily-session';
  import { COMMON_UI, getLocalizedPath } from '../../lib/i18n/ui';
  import { dailyUI } from '../../lib/i18n/daily';
  let {
    card,
    locale,
    edition,
    mode,
    countdown,
    newDay,
    play,
    back,
  }: {
    card: ResultCard;
    locale: Locale;
    edition: number;
    mode: GameMode;
    countdown: string;
    newDay: boolean;
    play: (mode: GameMode) => void;
    back: () => void;
  } = $props();
  const ui = $derived(dailyUI[locale]);
  const labels = $derived(COMMON_UI[locale].controls);
  const daily = $derived(mode === 'daily');
  const viAges: Record<string, string> = {
    '20s': 'Tuổi đôi mươi',
    'Early 30s': 'Đầu tuổi 30',
    'Late 30s': 'Cuối tuổi 30',
    '40s–50s': 'Độ tuổi 40–50',
    'Practice Mode': 'Chế độ luyện tập',
  };
  let status = $state('');
  let manual = $state(false);
  let sending = $state(false);
  async function share(native: boolean) {
    if (sending) return;
    sending = true;
    manual = false;
    status = '';
    const text = card.shareText;
    try {
      if (native && typeof navigator.share === 'function') {
        try {
          await navigator.share({ text });
          status = ui.shared;
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return;
        }
      }
      await navigator.clipboard.writeText(text);
      status = labels.copied;
    } catch {
      manual = true;
      status = ui.manual;
    } finally {
      sending = false;
    }
  }
</script>

<div class="results">
  <div class="receipt">
    <p class="eyebrow">{daily ? `${ui.daily} #${edition}` : labels.unlimitedMode}</p>
    <h2 data-focus tabindex="-1">{card.tier}</h2>
    <div class="score"><strong>{card.totalScore}</strong> / 100</div>
    <div class="emoji" aria-hidden="true">{card.grid}</div>
    <ol>
      {#each DAILY_ROUNDS as item, i}<li>
          <span>{item[locale]}</span><b>{card.rounds[i]} / {MAX_POINTS[i]}</b>
        </li>{/each}
    </ol>
    <ScoreCardDownload
      {locale}
      gameId={DAILY_ID}
      title={daily ? `${COMMON_UI[locale].nav.daily} #${edition}` : labels.unlimitedMode}
      scoreText={`${card.totalScore}/100 · ${card.tier}`}
      streakDays={card.streakDays}
      emojiLines={[card.grid]}
    />
  </div>
  <div class="report">
    <div class="metrics">
      <div><b>{card.percentile}</b>{ui.percentile}</div>
      <div><b>{locale === 'vi' ? viAges[card.memoryAge] : card.memoryAge}</b>{ui.age}</div>
      {#if daily}<div><b>{card.streakDays}</b>{ui.streak}</div>{/if}
    </div>
    <p class="note">{ui.disclaimer}</p>
    <div class="actions">
      <button class="primary" disabled={sending} onclick={() => share(false)}>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="19"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <rect x="8" y="8" width="13" height="13" rx="2" /><path d="M16 5V3H3v13h2" />
        </svg>{labels.copyResult}
      </button>
      <button class="secondary" disabled={sending} onclick={() => share(true)}>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="19"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M12 15V2m-5 5 5-5 5 5M4 12v9h16v-9" />
        </svg>{labels.share}
      </button>
    </div>
    <p role="status">{status}</p>
    {#if manual}<textarea
        readonly
        aria-label={labels.copyResult}
        value={card.shareText}
        onfocus={(e) => e.currentTarget.select()}></textarea>{/if}
    {#if daily}
      {#if newDay}<button class="primary" onclick={() => play('daily')}>{ui.newDay}</button>
      {:else}<p class="reset">{ui.countdown} <b>{countdown}</b></p>{/if}
    {/if}
    <button class="practice secondary" onclick={() => play('unlimited')}>
      {daily ? ui.tryPractice : ui.practiceAgain} →
    </button>
    <nav aria-label={ui.testLinks}>
      <a class="text-link" href={getLocalizedPath('/tests/number-memory/', locale)}>{ui.numberTest}</a>
      <a class="text-link" href={getLocalizedPath('/tests/chimp-test/', locale)}>{ui.chimp}</a>
      <button class="text-link" onclick={back}>{ui.back}</button>
    </nav>
  </div>
</div>

<style>
  .results {
    display: grid;
    width: 100%;
    grid-template-columns: minmax(260px, 0.82fr) 1.18fr;
    gap: clamp(18px, 3.8vw, 52px);
    align-items: center;
    padding: 12px 1.5%;
    text-align: center;
  }
  .receipt {
    border-radius: 20px;
    background: var(--panel);
    padding: 25px 21px 12px;
  }
  h2 {
    margin: 8px 0;
    font-size: 1.65rem;
  }
  .score {
    color: var(--ink-muted);
    font-size: 1.14rem;
    font-weight: 750;
  }
  .score strong {
    font-size: 3.7rem;
    letter-spacing: -0.05em;
    color: var(--accent);
    line-height: 1.13;
  }
  .emoji {
    margin: 14px auto;
    font-size: clamp(1rem, 1.45vw, 1.25rem);
    white-space: pre;
    word-spacing: 0.2em;
  }
  li {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    text-align: left;
    padding: 6px 0;
    border-top: 1px solid var(--border);
    font-size: 0.94rem;
  }
  li b {
    white-space: nowrap;
  }
  .metrics {
    display: flex;
    gap: 15px;
    align-items: baseline;
    justify-content: space-evenly;
    flex-wrap: wrap;
  }
  .metrics div {
    color: var(--ink-muted);
    font-size: 0.88rem;
  }
  .metrics b {
    display: block;
    color: var(--ink-primary);
    font-size: 1.27rem;
  }
  .note {
    color: var(--ink-muted);
    margin: 16px auto 22px;
    font-size: 0.94rem;
    max-width: 43ch;
  }
  .actions,
  nav {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .actions button {
    flex: 1;
    white-space: nowrap;
  }
  .reset {
    font-variant-numeric: tabular-nums;
    margin-block: 12px;
  }
  [role='status']:not(:empty) {
    color: var(--success);
    margin-top: 8px;
  }
  textarea {
    width: 100%;
    padding: 12px;
    min-height: 160px;
    border: var(--outline);
    border-radius: 12px;
  }
  .practice {
    width: 100%;
    color: var(--accent);
    margin-top: 8px;
  }
  nav {
    font-size: 0.86rem;
    gap: 8px 20px;
    margin-top: 7px;
  }
  @media (max-width: 760px) {
    .results {
      grid-template-columns: 1fr;
      padding: 0;
    }
    .receipt {
      padding: 17px 16px 7px;
    }
    .score strong {
      font-size: 2.7rem;
    }
    .emoji {
      font-size: 0.98rem;
    }
    .actions button {
      padding-inline: 12px;
    }
    .metrics {
      gap: 8px;
    }
    .metrics b {
      font-size: 1.125rem;
    }
  }
</style>
