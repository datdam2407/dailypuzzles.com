<script lang="ts">
  import ScoreCardDownload from '../ui/ScoreCardDownload.svelte';
  import { onMount, tick } from 'svelte';
  import {
    makeRounds,
    scoreRound,
    summarize,
    tiles,
    type Scores,
    type GameId,
    type Round,
  } from '../../lib/game/rounds';
  import { getTodayDateString } from '../../lib/game/prng';
  import {
    getMuted,
    setMuted,
    getSeniorMode,
    getGameStats,
    recordGameScore,
  } from '../../lib/game/storage';
  import { playSuccessChime, playSoftError, playTileClick } from '../../lib/game/audio';
  import { createActiveTimer, type Locale, type GameMode } from '../../lib/game/runtime';
  import { COMMON_UI } from '../../lib/i18n/ui';

  interface Props {
    gameId: GameId;
    name: string;
    mode: GameMode;
    locale: Locale;
    url: string;
  }
  let { gameId, name, mode, locale, url }: Props = $props();
  const vi = $derived(locale === 'vi');
  const labels = $derived(COMMON_UI[locale].controls);
  const timer = createActiveTimer();
  let stage = $state<HTMLElement>();
  let phase = $state<'ready' | 'study' | 'recall' | 'feedback' | 'done'>('ready');
  let paused = $state(false);
  let relaxed = $state(true);
  let senior = $state(false);
  let muted = $state(false);
  let fullscreen = $state(false);
  let canFullscreen = $state(false);
  let runMode = $state<GameMode>('daily');
  let rounds = $state<Round[]>([]);
  let index = $state(0);
  let date = $state('');
  let scores = $state<Scores>([0, 0, 0]);
  let selected = $state<number[]>([]);
  let digits = $state('');
  let flash = $state(-1);
  let best = $state<number | undefined>();
  let message = $state('');
  let fallback = $state('');
  const round = $derived(rounds[index]);
  const kind = $derived(round?.kind);
  const active = $derived(phase === 'study' || phase === 'recall');
  const guess = $derived(kind === 'number-memory' ? [...digits].map(Number) : selected);
  const result = $derived(summarize(scores, name, url, runMode === 'daily' ? date : undefined));
  const instructions = $derived({
    'number-memory': vi
      ? ['Ghi nhớ dãy số', 'Nhập lại dãy số']
      : ['Remember these digits', 'Enter the digits in order'],
    'visual-memory': vi
      ? ['Ghi nhớ các ô được đánh dấu', 'Chọn lại các ô đã đánh dấu']
      : ['Remember the marked tiles', 'Select the tiles you saw'],
    'sequence-memory': vi
      ? ['Theo dõi thứ tự các ô sáng', 'Lặp lại đúng thứ tự']
      : ['Watch the order of the flashes', 'Repeat the sequence'],
    'word-pairs': vi
      ? ['Ghi nhớ các cặp từ', 'Từ nào đi cùng']
      : ['Remember the word pairs', 'Which word went with'],
  });

  function preferences(event?: CustomEvent<{ enabled: boolean }>) {
    senior = event?.detail.enabled ?? getSeniorMode();
    if (senior) relaxed = true;
    muted = getMuted();
  }
  function focusStep() {
    void tick().then(() =>
      stage?.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true }),
    );
  }
  onMount(() => {
    preferences();
    runMode = mode;
    canFullscreen = document.fullscreenEnabled;
    best = getGameStats(gameId)?.bestScore;
    if (location.hash === '#play') start();
    const changed = () => (fullscreen = document.fullscreenElement === stage);
    const hide = () => {
      if (document.hidden && active && !paused) togglePause();
    };
    document.addEventListener('fullscreenchange', changed);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('senior-mode-change', preferences);
    return () => {
      document.removeEventListener('fullscreenchange', changed);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('senior-mode-change', preferences);
      timer.pause();
    };
  });
  function start() {
    date = getTodayDateString();
    rounds = makeRounds(gameId, runMode, date, locale);
    scores = [0, 0, 0];
    message = fallback = '';
    paused = false;
    timer.reset();
    beginRound(0);
  }
  function beginRound(n: number) {
    index = n;
    flash = -1;
    selected = [];
    digits = '';
    phase = 'study';
    timer.start();
    focusStep();
  }
  function recall() {
    phase = 'recall';
    focusStep();
  }
  // Each effect owns its timeout. Pausing or changing screen cancels pending flashes.
  $effect(() => {
    if (phase !== 'study' || paused) return;
    if (kind === 'sequence-memory' && flash < 2 * round.answer.length - 1) {
      const ms = flash % 2 === 0 ? 590 : 250;
      const handle = setTimeout(
        () => {
          flash++;
          if (flash % 2 === 0) playTileClick(round.answer[flash / 2] - 1);
        },
        ms * (relaxed ? 1.5 : 1),
      );
      return () => clearTimeout(handle);
    }
    if (relaxed) return;
    const handle = setTimeout(
      recall,
      kind === 'sequence-memory' ? 350 : kind === 'word-pairs' ? 9500 : 5500,
    );
    return () => clearTimeout(handle);
  });
  function isMarked(tile: number) {
    if (phase !== 'study') return selected.includes(tile);
    return kind === 'visual-memory'
      ? round.answer.includes(tile)
      : flash % 2 === 0 && round.answer[flash / 2] === tile;
  }
  function pick(n: number) {
    if (phase !== 'recall') return;
    if (kind === 'word-pairs') selected = [n];
    else if (kind === 'visual-memory' && selected.includes(n))
      selected = selected.filter((t) => t !== n);
    else if (selected.length < round.answer.length) selected.push(n);
    else return;
    playTileClick(kind === 'word-pairs' ? n : n - 1);
  }
  function submit() {
    if (paused || phase !== 'recall' || guess.length !== round.answer.length) return;
    timer.pause();
    scores[index] = scoreRound(round, guess);
    if (scores[index] === 100) playSuccessChime();
    else playSoftError();
    if (index < 2) phase = 'feedback';
    else {
      phase = 'done';
      const { score } = result;
      best = recordGameScore(gameId, score).bestScore;
    }
    focusStep();
  }
  function backToSetup() {
    paused = false;
    message = fallback = '';
    phase = 'ready';
    focusStep();
  }
  function togglePause() {
    if (!active) return;
    paused = !paused;
    if (paused) timer.pause();
    else timer.start();
    focusStep();
  }
  async function toggleFullscreen() {
    if (!canFullscreen) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await stage?.requestFullscreen();
    } catch {
      message = vi ? 'Không thể mở toàn màn hình.' : 'Fullscreen is unavailable.';
    }
  }
  function keyboard(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    if (event.target instanceof HTMLSelectElement || event.target instanceof HTMLTextAreaElement) return;
    if (event.key === 'Escape' && active && !document.fullscreenElement) togglePause();
    if (!(event.target instanceof HTMLInputElement) && event.key.toLowerCase() === 'f')
      void toggleFullscreen();
    if (!(event.target instanceof HTMLElement) || !stage?.contains(event.target)) return;
    if (event.key.startsWith('Arrow') && !(event.target instanceof HTMLInputElement)) {
      const group = event.target.closest('[data-grid]') ?? stage;
      const buttons = Array.from(group.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
      const step =
        group.hasAttribute('data-grid') && ['ArrowUp', 'ArrowDown'].includes(event.key) ? 3 : 1;
      const offset = ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -step : step;
      event.preventDefault();
      buttons[
        (buttons.findIndex((b) => b === event.target) + offset + buttons.length) % buttons.length
      ]?.focus();
    }
  }
  async function share(native: boolean) {
    fallback = message = '';
    try {
      const web = native && typeof navigator.share === 'function';
      if (web) await navigator.share({ text: result.shareText });
      else await navigator.clipboard.writeText(result.shareText);
      message = web ? (vi ? 'Đã chia sẻ' : 'Shared!') : labels.copied;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      fallback = result.shareText;
      message = vi ? 'Sao chép kết quả bên dưới:' : 'Copy the result below:';
    }
  }
</script>

<svelte:window onkeydown={keyboard} />
<section bind:this={stage} class="game frame" data-art={gameId} aria-label={name}>
  <div class="bar">
    <strong aria-live="polite">
      {active || phase === 'feedback' ? `${vi ? 'Vòng' : 'Round'} ${index + 1} / 3` : name}
    </strong>
    <div class="actions">
      {#if active && !paused}<button class="secondary" onclick={togglePause}>
          {vi ? 'Dừng' : 'Pause'}
        </button>{/if}
      <button
        class="icon-control"
        aria-label={muted ? labels.unmute : labels.mute}
        title={muted ? labels.unmute : labels.mute}
        onclick={() => {
          muted = !muted;
          setMuted(muted);
          if (!muted) playTileClick(2);
        }}
      >
        <svg
          viewBox="0 0 24 24"
          width="22"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M3 9h4l5-5v16l-5-5H3z" /><path
            d={muted ? 'm16 9 6 6m0-6-6 6' : 'M16 8q4 4 0 8m3-11q7 7 0 14'}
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
            viewBox="0 0 24 24"
            width="22"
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
  <div class="screen">
    {#if paused}
      <h2>{vi ? 'Tạm dừng' : 'Game paused'}</h2>
      <div class="actions">
        <button class="primary" data-focus onclick={togglePause}>
          {vi ? 'Tiếp tục' : 'Resume'}
        </button><button class="secondary" onclick={backToSetup}>
          {vi ? 'Thoát' : 'Quit'}
        </button>
      </div>
    {:else if phase === 'ready'}
      <img src={`/art/${gameId}.webp`} width="160" height="130" alt="" />
      <h2>{vi ? 'Sẵn sàng thử sức?' : 'Ready to play?'}</h2>
      <div class="actions">
        <select aria-label={vi ? 'Chế độ chơi' : 'Play mode'} bind:value={runMode}>
          <option value="daily">{labels.dailyMode}</option><option value="unlimited">
            {labels.unlimitedMode}
          </option>
        </select>
        <select aria-label={vi ? 'Tốc độ' : 'Pace'} bind:value={relaxed}>
          <option value={true}>{labels.relaxedMode}</option><option value={false}>
            {labels.challengeMode}
          </option>
        </select>
      </div>
      <button class="primary" data-focus onclick={start}>{labels.start}</button>
      {#if best !== undefined}<p>{vi ? 'Cao nhất' : 'Personal best'}: {best}%</p>{/if}
    {:else if phase === 'feedback'}
      <h2 aria-live="polite">{vi ? 'Kết quả vòng' : 'Round score'}: {scores[index]}%</h2>
      <button class="primary" data-focus onclick={() => beginRound(index + 1)}>
        {vi ? 'Vòng tiếp theo' : 'Next round'}
      </button>
    {:else if phase === 'done'}
      <h2 aria-live="polite">{vi ? 'Điểm của bạn' : 'Your score'}: {result.score}%</h2>
      <p>{scores.map((s, i) => `${vi ? 'Vòng' : 'Round'} ${i + 1}: ${s}%`).join(' · ')}</p>
      <div class="actions">
        <button class="primary" data-focus onclick={backToSetup}>{labels.playAgain}</button>
        <button class="secondary" onclick={() => share(false)}>{labels.copyResult}</button>
        <button class="secondary" onclick={() => share(true)}>{labels.share}</button>
        <ScoreCardDownload
          {locale}
          {gameId}
          title={name}
          scoreText={`${result.score}%`}
          emojiLines={[result.grid]}
        />
      </div>
    {:else}
      <h2 aria-live="polite" tabindex="-1" data-focus={phase === 'study' || undefined}>
        {instructions[kind][phase === 'study' ? 0 : 1]}{#if kind === 'word-pairs' && phase === 'recall'}
          “{round.pairs[round.answer[0]].cue}”?{/if}
      </h2>
      {#if kind === 'number-memory'}
        {#if phase === 'study'}<div class="number">{round.answer.join('')}</div>
        {:else}<form
            id="guess"
            onsubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <input
              data-focus
              aria-label={instructions[kind][1]}
              autocomplete="off"
              inputmode="numeric"
              maxlength={round.answer.length}
              value={digits}
              oninput={(e) => {
                digits = e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '');
              }}
            />
          </form>{/if}
      {:else if kind === 'word-pairs'}
        <div class="pairs">
          {#each round.pairs as pair, i}
            {#if phase === 'study'}<div>{pair.cue} → {pair.target}</div>
            {:else}<button
                data-focus={i === 0 || undefined}
                class="secondary"
                aria-pressed={selected.includes(i)}
                onclick={() => pick(i)}
              >
                {pair.target}
              </button>{/if}
          {/each}
        </div>
      {:else}
        <div class="board" data-grid>
          {#each tiles as tile}
            <button
              data-focus={(tile === 1 && phase === 'recall') || undefined}
              aria-pressed={isMarked(tile)}
              disabled={phase === 'study'}
              onclick={() => pick(tile)}
            >
              {tile}{#if isMarked(tile)}<span>★</span>{/if}
            </button>
          {/each}
        </div>
        {#if kind === 'sequence-memory'}<div aria-live="polite">
            {phase === 'recall' ? selected.join(' → ') : flash % 2 === 0 ? round.answer[flash / 2] : ' '}
          </div>{/if}
      {/if}
      {#if phase === 'study'}
        <div class="actions">
          {#if kind === 'sequence-memory' && flash >= round.answer.length * 2 - 1 && relaxed}<button
              class="secondary"
              onclick={() => (flash = -1)}
            >
              {vi ? 'Xem lại' : 'Replay'}
            </button>{/if}
          <button
            class="primary"
            disabled={kind === 'sequence-memory' && flash < round.answer.length * 2 - 1}
            onclick={recall}
          >
            {vi ? 'Tôi đã nhớ' : 'I’m ready'}
          </button>
        </div>
      {:else}
        <div class="actions">
          {#if kind === 'sequence-memory'}<button
              class="secondary"
              onclick={() => selected.pop()}
              disabled={!selected.length}
            >
              {vi ? 'Xóa' : 'Undo'}
            </button>{/if}
          <button class="primary" disabled={guess.length !== round.answer.length} onclick={submit}>
            {vi ? 'Xác nhận' : 'Submit'}{kind !== 'word-pairs'
              ? ` · ${guess.length}/${round.answer.length}`
              : ''}
          </button>
        </div>
      {/if}
    {/if}
    {#if message}<p role="status">{message}</p>{/if}
    {#if fallback}<textarea readonly aria-label={labels.copyResult} value={fallback}></textarea>{/if}
  </div>
</section>

<style>
  .game {
    background: var(--bg-surface);
    padding: clamp(12px, 2.5vw, 30px);
    margin-inline: auto;
    max-width: 100%;
    min-height: 520px;
    display: flex;
    flex-direction: column;
  }
  .game:fullscreen {
    width: 100%;
    max-width: none;
    overflow: auto;
    border: none;
    border-radius: 0;
    min-height: 100%;
  }
  .bar,
  .actions,
  .screen,
  .pairs {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    justify-content: center;
  }
  .bar {
    justify-content: space-between;
    font-size: 1.1rem;
    min-height: 48px;
  }
  .screen {
    flex: 1;
    flex-direction: column;
    text-align: center;
    padding: 18px 0;
    gap: 18px;
    flex-wrap: nowrap;
  }
  img {
    mix-blend-mode: multiply;
    height: 128px;
    width: auto;
    object-fit: contain;
  }
  select,
  input,
  textarea {
    background: var(--bg-surface);
    border: var(--outline);
    max-width: 100%;
    border-radius: 14px;
    padding: 10px;
    font-weight: 700;
    min-height: 48px;
  }
  input,
  .number {
    font-size: clamp(1.8rem, 6vw, 3.45rem);
    font-weight: 800;
    letter-spacing: 0.08em;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }
  input {
    width: 10ch;
  }
  .board {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    width: min(235px, 95%);
  }
  .board button {
    position: relative;
    aspect-ratio: 1;
    border: var(--outline);
    border-radius: 13px;
    background: white;
    box-shadow: var(--shadow);
    font-size: 1.4rem;
    font-weight: 750;
    opacity: 1;
  }
  .board span {
    font-size: 0.7em;
    position: absolute;
    top: 0;
    right: 4px;
    color: #ffedac;
  }
  button[aria-pressed='true'] {
    background: var(--accent);
    color: white;
    border-color: var(--accent);
  }
  .pairs {
    font-size: 1.13rem;
    font-weight: 750;
    max-width: 520px;
  }
  .pairs div {
    padding: 10px 16px;
    background: var(--bg-surface);
    border-radius: 12px;
    border: var(--outline);
  }
  h2:focus {
    outline: 0;
  }
  textarea {
    width: 100%;
    min-height: 130px;
  }
  @media (max-width: 550px) {
    .game {
      min-height: 480px;
    }
    .bar {
      font-size: 0.95rem;
    }
    .bar .secondary {
      padding: 7px 12px;
    }
    .pairs {
      font-size: 0.95rem;
    }
    .pairs div {
      padding: 6px 12px;
    }
    .screen {
      gap: 16px;
    }
    select {
      font-size: 0.94rem;
    }
  }
</style>
