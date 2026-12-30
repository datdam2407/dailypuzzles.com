<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { playSuccessChime, playTileClick } from '../../lib/game/audio';
  import { createSeededRng, getTodayDateString } from '../../lib/game/prng';
  import {
    SET_SIZE,
    createQuickPuzzle,
    quickPuzzleView,
    updateQuickPuzzle,
    type QuickAction,
    type QuickGame,
    type QuickPuzzle,
  } from '../../lib/game/quick-puzzle';
  import { getMuted, recordGameScore, setMuted } from '../../lib/game/storage';
  import { COMMON_UI } from '../../lib/i18n/ui';
  import ScoreCardDownload from '../ui/ScoreCardDownload.svelte';

  let { slug, locale, name }: { slug: string; locale: 'en' | 'vi'; name: string } = $props();
  const vi = $derived(locale === 'vi');
  const labels = $derived(COMMON_UI[locale].controls);
  const word = $derived(slug === 'word-scramble');
  const kind = $derived<QuickGame>(word ? 'word-scramble' : 'daily-trivia');
  const id = $derived(`${slug}-${locale}`);
  let root: HTMLElement;
  let dialog: HTMLDialogElement;
  let daily = $state(true);
  let date = $state('');
  let session = $state.raw<QuickPuzzle>();
  let muted = $state(false);
  let fullscreen = $state(false);
  let canFullscreen = $state(false);
  let pendingDaily = $state(false);
  let notice = $state('');
  let manual = $state('');

  // Prerender the board at its normal size; use the player's calendar once mounted.
  const game = $derived(session ?? createQuickPuzzle(kind, locale, createSeededRng('daily', id, date)));
  const view = $derived(quickPuzzleView(game));
  const question = $derived(view.question);
  const tiles = $derived(
    question.choices.map((choice, i) => {
      const picked = game.picked.includes(i);
      const correct = !word && view.answered && choice === question.answer;
      return { choice, picked, correct, missed: !word && view.answered && picked && !correct };
    }),
  );
  const won = $derived(game.results[game.index]);
  const letters = $derived(view.answered ? question.answer : view.guess);
  const dailyLabel = $derived(vi ? 'Đề hôm nay' : 'Today’s set');
  const practiceLabel = $derived(vi ? 'Luyện tập bộ mới' : 'New practice set');
  const mode = $derived(daily ? (vi ? 'Hằng ngày' : 'Daily') : vi ? 'Luyện tập' : 'Practice');
  const pauseLabel = $derived(vi ? 'Tạm dừng' : 'Pause');
  const muteLabel = $derived(muted ? labels.unmute : labels.mute);
  const fullscreenLabel = $derived(fullscreen ? labels.exitFullscreen : labels.fullscreen);
  const dateLabel = $derived(
    date &&
      new Date(`${date}T12:00:00`).toLocaleDateString(vi ? 'vi-VN' : 'en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
  );
  const scoreText = $derived(`${view.score}/${SET_SIZE}`);
  const marks = $derived(game.results.map((correct) => (correct ? '🟩' : '⬜')).join(''));

  onMount(() => {
    date = getTodayDateString();
    muted = getMuted();
    canFullscreen =
      document.fullscreenEnabled &&
      typeof root.requestFullscreen === 'function' &&
      typeof document.exitFullscreen === 'function';
    const sync = () => (fullscreen = document.fullscreenElement === root);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  });

  async function toggleFullscreen() {
    if (!canFullscreen) return;
    notice = '';
    try {
      if (document.fullscreenElement === root) await document.exitFullscreen();
      else if (!document.fullscreenElement) await root.requestFullscreen();
    } catch {
      notice = vi ? 'Không thể bật toàn màn hình.' : 'Fullscreen is unavailable.';
    }
  }

  function focusPlay() {
    void tick().then(() => {
      root.querySelector<HTMLElement>('[data-choice]:enabled, [data-action]')?.focus();
    });
  }

  function start(today: boolean) {
    const last = game.questions;
    daily = today;
    date = getTodayDateString();
    session = today
      ? undefined
      : createQuickPuzzle(kind, locale, createSeededRng('unlimited', id), last);
    notice = manual = '';
    focusPlay();
  }

  function request(today: boolean) {
    if (view.finished || (!game.picked.length && !game.results.length)) return start(today);
    pendingDaily = today;
    dialog.showModal();
  }

  function act(action: QuickAction) {
    if (!date || dialog.open) return;
    const next = updateQuickPuzzle(game, action);
    if (next === game) return;
    const answered = next.results.length > game.results.length;
    session = next;
    if (answered) {
      if (view.finished) recordGameScore(slug, view.score);
      if (won) playSuccessChime();
    } else if (action.type === 'pick') playTileClick(next.picked.length - 1);
    if (action.type !== 'hint') focusPlay();
  }

  function keydown(event: KeyboardEvent) {
    const target = event.target;
    if (
      !date ||
      dialog.open ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.isComposing ||
      !(target instanceof HTMLElement) ||
      (target !== document.body && !root.contains(target)) ||
      target.isContentEditable ||
      target.closest('input, select, textarea')
    )
      return;
    const key = event.key;
    if (key.toLowerCase() === 'f' && canFullscreen && !event.repeat) {
      event.preventDefault();
      void toggleFullscreen();
    } else if (key === 'Escape' && !fullscreen && !view.finished && !event.repeat) {
      event.preventDefault();
      act({ type: game.paused ? 'resume' : 'pause' });
    } else if (word && key === 'Backspace' && !game.paused && !view.answered) {
      event.preventDefault();
      act({ type: 'undo' });
    } else if (event.repeat && (key === 'Enter' || key === ' ')) {
      event.preventDefault();
    } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) {
      const choices = [...root.querySelectorAll<HTMLButtonElement>('[data-choice]:enabled')];
      if (!choices.length) return;
      event.preventDefault();
      const from = choices.findIndex((button) => button === target);
      const vertical = key === 'ArrowUp' || key === 'ArrowDown';
      const step = !word && vertical && choices[0].offsetTop === choices[1]?.offsetTop ? 2 : 1;
      const dir = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
      choices[from < 0 ? 0 : (from + dir * step + choices.length) % choices.length].focus();
    }
  }

  async function copyResult() {
    const url =
      document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ??
      location.origin + location.pathname;
    const text = `${name} · ${mode} · ${dateLabel}\n${scoreText} ${marks}\n${url}`;
    manual = '';
    try {
      await navigator.clipboard.writeText(text);
      notice = labels.copied;
    } catch {
      manual = text;
      notice = vi ? 'Sao chép nội dung bên dưới.' : 'Copy the text below.';
    }
  }
</script>

<svelte:window onkeydown={keydown} />

<section class="frame quick" bind:this={root} aria-label={name}>
  <div class="top">
    <div class="edition">
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M7 3v4m10-4v4M3 10h18M7 15h3m4 0h3" />
      </svg>
      <strong>{mode}</strong>
      <time datetime={date}>{dateLabel}</time>
    </div>
    <div class="tools">
      {#if !view.finished && !game.paused}
        <button
          class="icon-control"
          aria-label={pauseLabel}
          title={`${pauseLabel} (Esc)`}
          onclick={() => act({ type: 'pause' })}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 5v14m8-14v14" stroke-width="4" /></svg>
        </button>
      {/if}
      <button
        class="icon-control"
        aria-label={muteLabel}
        title={muteLabel}
        onclick={() => {
          muted = !muted;
          setMuted(muted);
        }}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M3 9h4l5-5v16l-5-5H3Z" />
          <path d={muted ? 'm16 9 6 6m0-6-6 6' : 'M16 8q4 4 0 8m3-11q7 7 0 14'} />
        </svg>
      </button>
      {#if canFullscreen}
        <button
          class="icon-control"
          aria-label={fullscreenLabel}
          title={`${fullscreenLabel} (F)`}
          aria-pressed={fullscreen}
          onclick={toggleFullscreen}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path
              d={fullscreen
                ? 'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6'
                : 'M9 3H3v6m12-6h6v6M9 21H3v-6m12 6h6v-6'}
            />
          </svg>
        </button>
      {/if}
    </div>
  </div>
  <div class="play">
    <div class="progress" aria-live="polite" aria-atomic="true">
      <strong>
        {word ? (vi ? 'Từ' : 'Word') : vi ? 'Câu' : 'Question'}
        {game.index + 1} / {SET_SIZE}
      </strong>
      <div class="track" aria-hidden="true">
        {#each game.questions as _, i}
          <span
            class={{
              current: game.index === i && !view.answered,
              hit: game.results[i],
              miss: game.results[i] === false,
            }}
          >
            {game.results[i] === undefined ? '' : game.results[i] ? '✓' : '–'}
          </span>
        {/each}
      </div>
      <span>{vi ? 'Điểm' : 'Score'} <b>{view.score}</b></span>
    </div>
    {#if game.paused}
      <div class="paused">
        <h2>{vi ? 'Đã tạm dừng' : 'Paused'}</h2>
        <button class="primary" data-action onclick={() => act({ type: 'resume' })}>
          {vi ? 'Tiếp tục' : 'Resume'}
        </button>
      </div>
    {:else}
      <h2 id={`${id}-prompt`} aria-live="polite">{question.prompt}</h2>
      {#if word}
        <div class={['slots', { solved: view.answered }]} aria-hidden="true">
          {#each question.choices as _, i}
            <span class={{ cursor: i === letters.length, filled: !!letters[i] }}>
              {letters[i] ?? ''}
            </span>
          {/each}
        </div>
        <span class="sr-only" aria-live="polite">
          {vi ? 'Đã xếp' : 'Letters placed'}: {letters.split('').join(' ')} ({letters.length}/{question
            .choices.length})
        </span>
      {/if}
      <div class={word ? 'rack' : 'options'} role="group" aria-labelledby={`${id}-prompt`}>
        {#each tiles as { choice, picked, correct, missed }, i}
          <button
            class={[word ? 'tile' : 'option', { correct, missed }]}
            data-choice
            disabled={!date || view.answered || (word && picked)}
            onclick={() => act({ type: 'pick', index: i })}
          >
            {#if !word}<span class="key" aria-hidden="true">
                {correct ? '✓' : missed ? '×' : 'ABCD'[i]}
              </span>{/if}
            {choice}
            {#if word}<span class="sr-only">{vi ? 'ô' : 'tile'} {i + 1}</span>
            {:else if picked}<span class="sr-only">{vi ? 'đã chọn' : 'your choice'}</span>{/if}
          </button>
        {/each}
      </div>
      <div role="status" class="feedback">
        {#if view.answered}
          <p class={['answer', { won }]}>
            <strong>
              {won ? (vi ? '✓ Đúng rồi!' : '✓ Correct!') : vi ? 'Đáp án:' : 'Answer:'}
              {question.answer}
            </strong>
            {question.explanation}
          </p>
        {:else if game.hint}
          <p class="hint">
            {word
              ? vi
                ? `Chữ thứ ${view.hintIndex + 1} là ${question.answer[view.hintIndex]}.`
                : `Letter ${view.hintIndex + 1} is ${question.answer[view.hintIndex]}.`
              : question.hint}
          </p>
        {:else if view.retry}
          <p>
            {vi
              ? 'Chưa đúng. Hãy xóa chữ cuối hoặc xem gợi ý nhé.'
              : 'Not quite. Undo the last letter or try a hint.'}
          </p>
        {:else if word}
          <p>
            {vi
              ? 'Chạm vào từng chữ để xếp từ. Dùng mỗi ô một lần.'
              : 'Tap the letters in order. Use each tile once.'}
          </p>
        {:else}
          <p>
            {vi
              ? 'Chọn một đáp án. Mỗi câu đúng được một điểm.'
              : 'Choose one answer. Each correct answer earns one point.'}
          </p>
        {/if}
      </div>
      {#if view.finished}
        <h3 class="summary" tabindex="-1" data-action>
          {vi ? 'Đã hoàn thành' : 'Set complete'} · {scoreText}
        </h3>
        <div class="row">
          <button class="primary" onclick={() => start(false)}>{practiceLabel}</button>
          <button class="secondary" onclick={() => start(true)}>{dailyLabel}</button>
        </div>
        <div class="row share">
          <button class="text-link" onclick={copyResult}>{labels.copyResult}</button>
          <ScoreCardDownload {locale} gameId={slug} title={name} {scoreText} emojiLines={[marks]} />
        </div>
      {:else if view.answered}
        <button class="primary" data-action onclick={() => act({ type: 'next' })}>
          {word ? (vi ? 'Từ tiếp theo' : 'Next word') : vi ? 'Câu tiếp theo' : 'Next question'}
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7" /></svg>
        </button>
      {:else}
        <div class="row controls">
          {#if word}
            <button
              class="secondary"
              disabled={!game.picked.length}
              data-action
              onclick={() => act({ type: 'undo' })}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="m9 4-6 6 6 6M3 10h12a6 6 0 0 1 6 6v3" />
              </svg>
              {vi ? 'Xóa chữ cuối' : 'Undo'}
            </button>
            <button
              class="secondary"
              disabled={!game.picked.length}
              onclick={() => act({ type: 'clear' })}
            >
              {vi ? 'Xóa hết' : 'Clear'}
            </button>
          {/if}
          <button
            class="secondary hint-button"
            aria-pressed={game.hint}
            onclick={() => act({ type: 'hint' })}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9h-6Zm0 4h6" />
            </svg>
            {vi ? 'Gợi ý' : 'Hint'}
          </button>
        </div>
      {/if}
      {#if !view.finished}
        <div class="row switches">
          {#if word && !view.answered}
            <button class="text-link" onclick={() => act({ type: 'reveal' })}>
              {vi ? 'Xem đáp án' : 'Show answer'}
            </button>
          {/if}
          {#if !daily}<button class="text-link" onclick={() => request(true)}>{dailyLabel}</button>{/if}
          <button class="text-link" onclick={() => request(false)}>
            {practiceLabel}
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7" /></svg>
          </button>
        </div>
      {/if}
    {/if}
    <p role="status">{notice}</p>
    {#if manual}<textarea readonly value={manual} aria-label={labels.copyResult} rows="4"
      ></textarea>{/if}
  </div>
  <dialog bind:this={dialog} aria-label={pendingDaily ? dailyLabel : practiceLabel}>
    <p>
      {vi
        ? 'Đổi bộ câu đố? Lượt đang chơi sẽ không được tính điểm.'
        : 'Switch sets? This unfinished round won’t count toward your score.'}
    </p>
    <div class="row">
      <button class="secondary" onclick={() => dialog.close()}>{vi ? 'Hủy' : 'Cancel'}</button>
      <button
        class="primary"
        onclick={() => {
          dialog.close();
          start(pendingDaily);
        }}
      >
        {pendingDaily ? dailyLabel : practiceLabel}
      </button>
    </div>
  </dialog>
</section>

<style>
  .quick {
    width: min(100%, 1000px);
    margin-inline: auto;
    padding: clamp(14px, 3.5vw, 32px);
    color: var(--ink-primary);
    container-type: inline-size;
    font-variant-numeric: tabular-nums;
  }
  .quick:fullscreen {
    width: 100%;
    overflow: auto;
    border: 0;
    border-radius: 0;
    background: var(--bg-surface);
  }
  .quick :global(button) {
    min-width: 48px;
    min-height: 48px;
  }
  .top,
  .edition,
  .tools,
  .row,
  .progress,
  .rack,
  .slots,
  .track {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }
  .top {
    max-width: 940px;
    margin-inline: auto;
    justify-content: space-between;
    flex-wrap: wrap;
    padding-bottom: 18px;
    border-bottom: 1px solid var(--edge);
  }
  .edition,
  .progress b,
  .hint {
    color: var(--accent);
  }
  .edition {
    flex-wrap: wrap;
    justify-content: flex-start;
    gap: 2px 9px;
  }
  time,
  .feedback,
  .progress {
    color: var(--ink-muted);
  }
  svg {
    width: 1.25em;
    height: 1.25em;
    flex-shrink: 0;
    fill: none;
    stroke: currentColor;
    stroke-linejoin: round;
    stroke-linecap: round;
    stroke-width: 1.9;
  }
  .play {
    width: min(100%, 688px);
    margin: clamp(18px, 3.2cqi, 28px) auto 0;
    text-align: center;
    min-height: 390px;
  }
  .progress {
    flex-wrap: wrap;
    gap: 12px 24px;
    font-weight: 650;
    justify-content: space-between;
  }
  .progress strong {
    color: var(--ink-primary);
  }
  .track {
    flex: 1;
    gap: 6px;
  }
  .track span {
    background: var(--bg-subtle);
    flex: 1;
    height: 18px;
    line-height: 18px;
    border-radius: 6px;
    color: white;
    font-weight: 800;
  }
  .track .current {
    background: var(--accent);
  }
  .track .hit {
    background: var(--success);
  }
  .track .miss {
    background: var(--ink-muted);
  }
  h2 {
    margin: clamp(20px, 3.5cqi, 32px) auto;
    font-size: clamp(1.25rem, 3.1cqi, 1.62rem);
    line-height: 1.4;
    letter-spacing: -0.025em;
  }
  .row,
  .rack {
    flex-wrap: wrap;
  }
  .rack {
    margin-inline: auto;
  }
  .tile,
  .slots span {
    display: grid;
    place-items: center;
    width: clamp(48px, 11cqi, 66px);
    height: clamp(54px, 11cqi, 66px);
    font-size: clamp(1.45rem, 5.7cqi, 1.85rem);
    font-weight: 800;
    line-height: 1.55;
  }
  .slots {
    margin-bottom: 22px;
  }
  .slots span {
    width: auto;
    flex: 0 1 59px;
    height: clamp(48px, 11cqi, 60px);
    border-bottom: 3px solid var(--border);
    color: var(--accent);
  }
  .slots .filled,
  .slots .cursor {
    border-color: currentColor;
  }
  .slots .cursor {
    background: var(--panel);
    border-radius: 8px 8px 0 0;
  }
  .slots.solved span {
    color: var(--success);
  }
  .tile,
  .option {
    background: var(--bg-surface);
    border: var(--outline);
    border-radius: 14px;
    box-shadow: 0 3px 0 var(--edge);
    transition:
      background 0.16s,
      color 0.16s,
      transform 0.16s,
      box-shadow 0.16s;
  }
  .tile {
    color: var(--accent-hover);
    border-color: var(--accent);
    box-shadow: 0 4px 0 var(--accent-soft);
  }
  .tile:disabled {
    color: var(--ink-muted);
    background: var(--bg-subtle);
    border-color: var(--border);
    box-shadow: none;
    transform: translateY(3px);
    opacity: 1;
  }
  .options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }
  .option {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 16px;
    text-align: left;
    font-weight: 700;
    line-height: 1.45;
    border-color: var(--border);
  }
  .key {
    flex-shrink: 0;
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 10px;
    color: var(--accent);
    background: var(--panel);
    font-weight: 800;
  }
  .option:disabled {
    opacity: 1;
    box-shadow: none;
  }
  .option.correct,
  .won strong {
    color: var(--success);
  }
  .option.missed {
    color: var(--danger);
  }
  .correct,
  .missed {
    border-color: currentColor;
  }
  .correct .key,
  .missed .key {
    color: white;
    background: var(--success);
  }
  .missed .key {
    background: var(--danger);
  }
  .hint-button[aria-pressed='true'],
  .tile:hover:enabled,
  .option:hover:enabled {
    border-color: var(--accent);
    background: var(--panel);
    color: var(--accent-hover);
  }
  .tile:active:enabled,
  .option:active:enabled {
    transform: translateY(2px);
    box-shadow: none;
  }
  .feedback {
    margin: 24px auto 16px;
    text-wrap: pretty;
  }
  .answer strong {
    display: block;
    font-size: 1.15rem;
    margin-bottom: 6px;
  }
  .answer {
    color: var(--ink-secondary);
  }
  .hint {
    font-weight: 700;
  }
  .paused {
    display: grid;
    place-items: center;
    align-content: center;
    min-height: 300px;
  }
  .summary {
    margin: 20px 0;
  }
  .switches,
  .share {
    margin-top: 14px;
    gap: 8px 26px;
  }
  .switches {
    border-top: 1px solid var(--edge);
    padding-top: 9px;
  }
  textarea {
    width: 100%;
    border: var(--outline);
    padding: 12px;
    border-radius: 12px;
  }
  dialog {
    width: min(90%, 420px);
    margin: auto;
    padding: 24px;
    border-radius: 20px;
    border: var(--outline);
    color: var(--ink-primary);
    background: var(--bg-surface);
    text-align: center;
  }
  dialog p {
    margin-bottom: 20px;
  }
  dialog::backdrop {
    background: rgb(15 23 42 / 45%);
  }
  @container (max-width: 520px) {
    .edition {
      flex: 1;
    }
    time {
      flex-basis: 100%;
    }
    .options {
      grid-template-columns: 1fr;
      gap: 10px;
    }
    .option {
      padding: 9px 12px;
    }
    .track {
      order: 1;
      flex-basis: 100%;
    }
    .top {
      padding-bottom: 12px;
    }
    .controls button {
      padding-inline: 13px;
    }
  }
  @container (max-width: 328px) {
    .rack:has(button:nth-child(6)) {
      max-width: 172px;
    }
    .edition svg {
      display: none;
    }
    .switches {
      column-gap: 12px;
    }
  }
  @container (max-width: 272px) {
    .edition {
      flex-basis: 100%;
    }
    time {
      flex-basis: auto;
    }
    .rack:has(button:nth-child(5)) {
      max-width: 172px;
    }
  }
</style>
