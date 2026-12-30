<script lang="ts">
  import ScoreCardDownload from '../ui/ScoreCardDownload.svelte';
  import { onMount, tick, type Snippet } from 'svelte';
  import type { GameProps, PracticeSession } from '../../lib/game/session.svelte';

  import { COMMON_UI } from '../../lib/i18n/ui';
  import { getDailyEditionNumber } from '../../lib/game/prng';
  type Props = GameProps & {
    game: PracticeSession;
    headline: string;
    intro: string;
    start: () => void;
    shortcut?: (key: string, event: KeyboardEvent) => boolean;
    preview: Snippet;
    settings?: Snippet;
    extra?: Snippet;
    children: Snippet;
  };
  let {
    game,
    locale,
    name,
    mode,
    url,
    headline,
    intro,
    start,
    shortcut,
    preview,
    settings,
    extra,
    children,
  }: Props = $props();
  const vi = $derived(locale === 'vi');
  const labels = $derived(COMMON_UI[locale].controls);
  let root: HTMLElement;
  let fullscreen = $state(false),
    canFullscreen = $state(false),
    notice = $state(''),
    manual = $state('');
  onMount(() => {
    const cleanup = game.mount(mode);
    canFullscreen = document.fullscreenEnabled;
    const changed = () => (fullscreen = document.fullscreenElement === root);
    document.addEventListener('fullscreenchange', changed);
    return () => {
      document.removeEventListener('fullscreenchange', changed);
      cleanup();
    };
  });
  async function toggleFullscreen() {
    if (!canFullscreen) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.requestFullscreen();
    } catch {
      notice = vi ? 'Không thể bật toàn màn hình.' : 'Fullscreen unavailable.';
    }
  }
  function reset() {
    game.reset();
    manual = notice = '';
    void tick().then(() =>
      root.querySelector<HTMLElement>('[data-start]')?.focus({ preventScroll: true }),
    );
  }
  function run() {
    game.start();
    notice = manual = '';
    start();
  }
  $effect(() => {
    const active = game.state !== 'ready';
    const paused = game.paused;
    if (!active) return;
    void tick().then(() => {
      const focus = root?.querySelector<HTMLElement>(paused ? '[data-resume]' : '[data-stage]');
      focus?.focus({ preventScroll: true });
      if (
        root &&
        !fullscreen &&
        (root.getBoundingClientRect().top < 70 || root.getBoundingClientRect().bottom > innerHeight)
      )
        root.scrollIntoView({ block: 'start' });
    });
  });
  function keydown(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.defaultPrevented) return;
    const el = e.target;
    if (
      !(el instanceof HTMLElement) ||
      (el !== document.body && !root?.contains(el)) ||
      el.isContentEditable ||
      el.closest('select,input,textarea')
    )
      return;
    if (e.key.toLowerCase() === 'f' && !e.repeat) {
      void toggleFullscreen();
      return;
    }
    if (e.key === 'Escape' && !fullscreen && game.state === 'playing' && !e.repeat) {
      if (game.paused) game.resume();
      else game.pause();
      return;
    }
    if (!game.active || el.closest('.bar')) return;
    if (shortcut?.(e.key, e)) {
      e.preventDefault();
      return;
    }
    if (!['ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    const grid =
      el.closest<HTMLElement>('[data-columns]') ?? root.querySelector<HTMLElement>('[data-columns]');
    if (!grid) return;
    const buttons = [...grid.querySelectorAll<HTMLButtonElement>('button')];
    const from = buttons.findIndex((b) => b === el);
    const jump = e.key === 'ArrowUp' || e.key === 'ArrowDown' ? Number(grid.dataset.columns) : 1;
    const dir = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 1;
    e.preventDefault();
    for (let i = 1; i <= buttons.length; i++) {
      const next = buttons[(from + dir * i * jump + buttons.length * jump) % buttons.length];
      if (!next.disabled) {
        next.focus();
        return;
      }
    }
    buttons.find((b) => !b.disabled)?.focus();
  }
  async function share(native: boolean) {
    const text = game.shareText({ mode: game.mode, name, url, locale });
    manual = notice = '';
    const web = native && typeof navigator.share === 'function';
    try {
      if (web) await navigator.share({ text });
      else await navigator.clipboard.writeText(text);
      notice = web ? (vi ? 'Đã chia sẻ!' : 'Shared!') : labels.copied;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      manual = text;
      notice = vi ? 'Chép nội dung bên dưới' : 'Copy the text below';
    }
  }
</script>

<svelte:window onkeydown={keydown} />
<section class="practice frame" aria-label={name} bind:this={root}>
  <div class="bar">
    {#if game.state === 'ready'}
      <div class="switches" role="group" aria-label={vi ? 'Chế độ chơi' : 'Play mode'}>
        <button aria-pressed={game.mode === 'daily'} onclick={() => (game.mode = 'daily')}>
          {vi ? 'Đề hôm nay' : 'Daily'}
        </button>
        <button aria-pressed={game.mode === 'unlimited'} onclick={() => (game.mode = 'unlimited')}>
          {labels.unlimitedMode}
        </button>
      </div>
    {:else}
      <div>
        <span class="eyebrow">
          {game.mode === 'daily'
            ? `${labels.dailyMode} #${getDailyEditionNumber(game.date)}`
            : labels.unlimitedMode}
        </span>
        <div class="status" aria-live="polite" aria-atomic="true">
          {game.paused ? (vi ? 'Tạm dừng' : 'Paused') : game.status}
        </div>
      </div>
    {/if}
    <div class="tools">
      {#if game.active}<button
          class="icon-control"
          aria-label={vi ? 'Tạm dừng' : 'Pause'}
          title={vi ? 'Tạm dừng' : 'Pause'}
          onclick={() => game.pause()}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" width="21" fill="currentColor">
            <rect x="5" y="4" width="5" height="16" rx="1" /><rect
              x="14"
              y="4"
              width="5"
              height="16"
              rx="1"
            />
          </svg>
        </button>{/if}
      <button
        class="icon-control"
        aria-label={game.muted ? labels.unmute : labels.mute}
        title={game.muted ? labels.unmute : labels.mute}
        onclick={() => game.toggleMute()}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="21"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M3 9h4l5-5v16l-5-5H3Z" /><path
            d={game.muted ? 'm16 9 6 6m0-6-6 6' : 'M16 8q4 4 0 8m3-11q7 7 0 14'}
          />
        </svg>
      </button>
      {#if canFullscreen}<button
          class="icon-control"
          aria-pressed={fullscreen}
          aria-label={fullscreen ? labels.exitFullscreen : labels.fullscreen}
          title={fullscreen ? labels.exitFullscreen : labels.fullscreen}
          onclick={toggleFullscreen}
        >
          <svg
            width="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path
              d={fullscreen
                ? 'M3 8h5V3m8 0v5h5m0 8h-5v5m-8 0v-5H3'
                : 'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5'}
            />
          </svg>
        </button>{/if}
    </div>
  </div>
  <div class="stage" tabindex="-1" data-stage>
    {#if game.state === 'ready'}
      <div class="welcome">
        <div class="demo" data-demo={game.id}>{@render preview()}</div>
        <div class="setup">
          <h2>{headline}</h2>
          <p>{intro}</p>
          <div class="switches" role="group" aria-label={vi ? 'Nhịp chơi' : 'Pace'}>
            <button aria-pressed={game.relaxed} onclick={() => (game.relaxed = true)}>
              {vi ? 'Thư giãn' : 'Relaxed'}
            </button>
            <button aria-pressed={!game.relaxed} onclick={() => (game.relaxed = false)}>
              {labels.challengeMode}
            </button>
          </div>
          {@render settings?.()}
          <div class="start-row">
            <button class="primary" data-start onclick={run}>
              <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path d="M4 2Q4 0 6 1L19 9Q20 10 19 11L6 19Q4 20 4 18Z" />
              </svg>{labels.start}
            </button>
            {#if game.best !== undefined}<span>{vi ? 'Kỷ lục' : 'Best'}: {game.best}</span>{/if}
          </div>
        </div>
      </div>
    {:else if game.paused}
      <h2>{vi ? 'Đang tạm dừng' : 'Game paused'}</h2>
      <button class="primary" data-resume onclick={() => game.resume()}>
        {vi ? 'Tiếp tục' : 'Resume'}
      </button><button class="text-link" onclick={reset}>
        {vi ? 'Thoát lượt chơi' : 'End this run'}
      </button>
    {:else}
      {@render children()}
      {#if game.state === 'done' && game.score}
        {#if game.score.percentile !== undefined}<p class="benchmark">
            {vi ? 'Phân vị tham khảo' : 'Estimated percentile'}: <strong>{game.score.percentile}</strong>
            · {vi
              ? 'Mốc trò chơi, không phải đánh giá y khoa.'
              : 'A game benchmark, not a clinical assessment.'}
          </p>{/if}
        <div class="results">
          <button class="primary" onclick={run}>{labels.playAgain}</button><button
            class="secondary"
            onclick={() => share(false)}
          >
            {labels.copyResult}
          </button><button class="secondary" onclick={() => share(true)}>{labels.share}</button>
          <ScoreCardDownload
            {locale}
            gameId={game.id}
            title={name}
            scoreText={game.score.label}
            emojiLines={[game.shareText({ name, locale, mode: game.mode, url }).split('\n')[2]]}
          /><button class="text-link" onclick={reset}>
            {vi ? 'Cài đặt' : 'Settings'}
          </button>
        </div>
      {/if}
    {/if}
    {#if notice}<p role="status">{notice}</p>{/if}
    {#if manual}<textarea
        aria-label={labels.copyResult}
        readonly
        value={manual}
        onfocus={(e) => e.currentTarget.select()}></textarea>{/if}
    {@render extra?.()}
  </div>
</section>

<style>
  .practice {
    min-height: 520px;
    display: flex;
    flex-direction: column;
    padding: clamp(15px, 2.1vw, 28px);
    background: var(--bg-surface);
  }
  .practice:fullscreen {
    width: 100%;
    max-width: none;
    min-height: 100%;
    border: none;
    border-radius: 0;
    overflow: auto;
    padding-inline: max(14px, calc((100vw - 1040px) / 2));
  }
  .bar,
  .switches,
  .tools,
  .results,
  .start-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
  }
  .bar {
    justify-content: space-between;
    padding-bottom: 17px;
    border-bottom: 1px solid var(--edge);
    gap: 10px 20px;
  }
  .status {
    font-weight: 730;
    font-size: 1.06rem;
    line-height: 1.45;
    margin-top: 3px;
  }
  .tools {
    margin-left: auto;
    gap: 8px;
  }
  .switches {
    border-radius: 15px;
    background: var(--bg-subtle);
    padding: 5px;
    gap: 8px;
    width: fit-content;
    max-width: 100%;
  }
  .switches button {
    color: var(--ink-muted);
    font-weight: 700;
    font-size: 0.93rem;
    padding: 7px 15px;
    border: 1px solid transparent;
    line-height: 1.35;
    border-radius: 11px;
    min-height: 44px;
    flex: auto;
  }
  .switches [aria-pressed='true'] {
    color: var(--accent);
    background: white;
    border-color: var(--edge);
    box-shadow: 0 2px 5px #1e293b12;
  }
  :global(html[data-senior-mode='true']) .switches [aria-pressed='true'] {
    background: var(--accent);
    color: white;
  }
  .stage {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex: 1;
    gap: 17px;
    padding-top: 22px;
    text-align: center;
    min-width: 0;
    outline: none;
  }
  .stage :global(h2) {
    font-size: clamp(1.38rem, 2.2vw, 1.85rem);
  }
  .welcome {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr);
    width: 100%;
    align-items: stretch;
    gap: clamp(25px, 4vw, 65px);
  }
  .demo {
    display: grid;
    place-items: center;
    min-height: 320px;
    border-radius: 19px;
    background: #f0efff;
    padding: 20px;
    overflow: hidden;
    isolation: isolate;
  }
  .demo[data-demo='word-search'] {
    background: #e7f5ff;
  }
  .demo[data-demo='wheel-words'] {
    background: #f5edff;
  }
  .demo[data-demo='code-cracker'] {
    background: #e2f6ee;
  }
  .demo[data-demo='crypto-quiz'] {
    background: #fff2db;
  }
  .demo[data-demo='chimp-test'] {
    background: #fff3df;
  }
  .demo[data-demo='sequence-memory'] {
    background: #eaf4ff;
  }
  .demo[data-demo='dual-n-back'] {
    background: #e3f6f2;
  }
  .demo[data-demo='matching-for-seniors'] {
    background: #fff1ec;
  }
  :global(html[data-senior-mode='true']) .demo {
    background: var(--bg-subtle);
    border: 1px solid var(--border);
  }
  .setup {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 19px;
    text-align: left;
    padding-block: 12px;
  }
  .setup p {
    color: var(--ink-secondary);
    max-width: 43ch;
    line-height: 1.75;
  }
  .start-row {
    gap: 18px;
    font-weight: 700;
  }
  .start-row button {
    min-width: 153px;
    min-height: 54px;
  }
  .results {
    justify-content: center;
    gap: 12px;
  }
  .benchmark {
    font-size: 0.93rem;
    color: var(--ink-muted);
  }
  textarea {
    border: var(--outline);
    border-radius: 12px;
    padding: 10px;
    width: min(420px, 100%);
    min-height: 123px;
  }
  @media (max-width: 770px) {
    .welcome {
      gap: 20px;
    }
    .demo {
      padding: 12px;
    }
    .bar {
      gap: 8px;
    }
    .switches button {
      padding-inline: 10px;
      font-size: 0.89rem;
    }
    .setup {
      gap: 14px;
    }
    .practice {
      min-height: 480px;
    }
  }
  @media (max-width: 660px) {
    .welcome {
      grid-template-columns: 1fr;
      gap: 17px;
    }
    .demo {
      min-height: 145px;
    }
    .setup {
      text-align: center;
      align-items: center;
      padding-block: 0;
    }
    .setup p {
      font-size: 0.96rem;
    }
    .bar {
      padding-bottom: 11px;
    }
    .stage {
      gap: 14px;
      padding-top: 15px;
    }
    .start-row {
      justify-content: center;
      width: 100%;
    }
    .start-row button {
      min-width: 55%;
    }
    .bar .switches {
      flex: auto;
    }
    .switches button {
      padding-inline: 8px;
    }
    .practice {
      padding: 13px;
    }
    .status {
      font-size: 0.97rem;
    }
    .results .secondary {
      font-size: 0.92rem;
      padding: 10px 14px;
    }
  }
  @media (max-width: 410px) {
    .bar .switches {
      width: 100%;
    }
    .bar .tools {
      margin-inline: auto;
    }
    .setup .switches {
      justify-content: center;
    }
    .practice {
      padding: 11px;
    }
    .bar {
      justify-content: center;
      gap: 7px 10px;
    }
    .bar .icon-control {
      min-height: 44px;
      width: 44px;
    }
  }
</style>
