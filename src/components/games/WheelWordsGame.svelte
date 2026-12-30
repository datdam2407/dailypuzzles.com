<script lang="ts">
  import PracticeShell from './PracticeShell.svelte';
  import { PracticeSession, type GameProps } from '../../lib/game/session.svelte';
  import { playSoftError, playSuccessChime, playTileClick } from '../../lib/game/audio';
  import {
    checkWheelWord,
    MIN_LETTERS,
    shuffleWheel,
    startWheel,
    wheelGroups,
    wheelHint,
    wheelScore,
    WHEEL_ID,
    type WheelEntry,
    type WheelRound,
  } from '../../lib/game/wheel-words';

  let props: GameProps = $props();
  const vi = $derived(props.locale === 'vi');
  const game = new PracticeSession(WHEEL_ID, true);
  let round = $state.raw<WheelRound>();
  let hint = $state.raw<WheelEntry>();
  let draft = $state('');
  let message = $state('');
  let error = $state(false);
  let field = $state<HTMLInputElement>();
  const progress = $derived(round && wheelScore(round));
  const full = $derived(round?.found.some((entry) => entry.fullWheel));
  const center = $derived(round?.center.toUpperCase());
  const foundLabel = $derived(`${vi ? 'Đã tìm' : 'Found'} ${progress?.score}/${progress?.total}`);
  const eraseLabel = $derived(vi ? 'Xóa chữ cuối' : 'Delete last letter');
  const inputLimit = 32;

  function start() {
    round = startWheel(props.locale, game.mode, game.date, round?.center);
    hint = undefined;
    draft = message = '';
    error = false;
    game.status = foundLabel;
  }

  function resetMessage() {
    message = '';
    error = false;
  }

  function append(letter: string) {
    if (!game.active || draft.length >= inputLimit) return;
    resetMessage();
    draft += letter;
    playTileClick(draft.length - 1);
  }

  function erase(all = false) {
    if (!game.active) return;
    resetMessage();
    draft = all ? '' : draft.normalize('NFC').slice(0, -1);
  }

  function check() {
    if (!game.active || !round) return;
    const result = checkWheelWord(round, draft);
    if (result.kind === 'complete') return;
    if (result.kind !== 'found') {
      error = true;
      message = {
        short: vi ? `Cần ít nhất ${MIN_LETTERS} chữ cái.` : `Use at least ${MIN_LETTERS} letters.`,
        outside: vi ? 'Chỉ dùng chữ cái trên vòng.' : 'Use only letters on the wheel.',
        center: vi ? `Đừng quên chữ ${center} ở giữa.` : `Include the center letter ${center}.`,
        unknown: vi ? 'Từ này không có trong bộ đáp án.' : 'Not on this wheel’s word list.',
        duplicate: vi ? 'Bạn đã tìm được từ này rồi.' : 'You already found that word.',
      }[result.kind];
      if (document.activeElement === field) field.select();
      playSoftError();
      return;
    }

    round = result.round;
    draft = '';
    error = false;
    if (hint === result.entry) hint = undefined;
    const praise = result.entry.fullWheel
      ? vi
        ? 'Đủ cả vòng chữ!'
        : 'Full wheel!'
      : vi
        ? 'Đúng rồi!'
        : 'Correct!';
    message = `✓ ${result.entry.word} · ${praise}`;
    playSuccessChime();
    if (progress?.complete) {
      game.finish({ score: progress.score, accuracyPct: progress.accuracyPct, label: foundLabel });
    } else {
      game.status = foundLabel;
    }
  }

  function shuffle() {
    if (!game.active || !round) return;
    round = shuffleWheel(round);
    resetMessage();
    message = vi ? 'Đã đảo chữ ở vòng ngoài.' : 'Outer letters shuffled.';
  }

  function getHint() {
    if (!game.active || !round) return;
    resetMessage();
    hint = wheelHint(round, hint);
  }

  // PracticeShell handles F outside text controls. Inside the field all letters,
  // including F, and Vietnamese input methods are left to the native editor.
  function shortcut(key: string, event: KeyboardEvent) {
    if (event.isComposing) return false;
    if (key === 'Backspace') erase();
    else if (key === 'Enter' && !(event.target instanceof HTMLButtonElement)) check();
    else if (/^\p{L}$/u.test(key)) {
      append(key);
      field?.focus({ preventScroll: true });
    } else return false;
    return true;
  }

  function fieldKey(event: KeyboardEvent) {
    if (event.isComposing || event.repeat || document.fullscreenElement) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      game.pause();
    }
  }

  function labelLength(n: number) {
    return vi ? `${n} chữ cái` : `${n} letters`;
  }

  function positions(core: string, rim: readonly string[]) {
    return [core, ...rim].map((letter, i) => {
      const angle = ((i - 1) * Math.PI * 2) / rim.length;
      const radius = i === 0 ? 0 : 111;
      return {
        letter: letter.toUpperCase(),
        core: i === 0,
        box: i === 0 ? 96 : 80,
        x: 150 + Math.round(radius * Math.sin(angle)),
        y: 150 - Math.round(radius * Math.cos(angle)),
      };
    });
  }
</script>

{#snippet wheel(cells: ReturnType<typeof positions>, preview = false)}
  <div class={['wheel', { preview }]} data-columns={preview ? undefined : 1}>
    <svg
      viewBox="0 0 300 300"
      role="group"
      aria-hidden={preview}
      aria-label={vi ? 'Vòng chữ cái' : 'Letter wheel'}
    >
      <g aria-hidden="true">
        <circle cx="150" cy="150" r="125" fill="var(--panel)" />
        <circle
          cx="150"
          cy="150"
          r="111"
          fill="none"
          stroke="var(--accent)"
          stroke-opacity="0.28"
          stroke-width="2"
        />
        {#each cells as cell}
          <line
            x1="150"
            y1="150"
            x2={cell.x}
            y2={cell.y}
            stroke="var(--accent)"
            stroke-opacity="0.18"
            stroke-width="2"
          />
        {/each}
      </g>
      {#each cells as cell (cell.letter)}
        <foreignObject
          x={cell.x - cell.box / 2}
          y={cell.y - cell.box / 2}
          width={cell.box}
          height={cell.box}
        >
          {#if preview}
            <span class={['tile', { core: cell.core }]}>{cell.letter}</span>
          {:else}
            <button
              class={['tile', { core: cell.core }]}
              aria-label={cell.core
                ? vi
                  ? `${cell.letter}, chữ giữa bắt buộc`
                  : `${cell.letter}, required center letter`
                : cell.letter}
              onclick={() => append(cell.letter)}
            >
              {cell.letter}
            </button>
          {/if}
        </foreignObject>
      {/each}
    </svg>
  </div>
{/snippet}

<PracticeShell
  {...props}
  {game}
  {start}
  {shortcut}
  headline={vi ? 'Mỗi từ đều cần chữ ở giữa' : 'Every word needs the center'}
  intro={vi
    ? 'Tìm 20 đáp án gồm một hoặc hai tiếng, từ 3 chữ cái trở lên. Có thể lặp chữ, bỏ dấu và viết liền (Đ = D). Thử tìm một đáp án dùng cả 8 chữ!'
    : 'Find 20 words of at least 3 letters. Tap or type in any order and reuse letters as often as you like. Can you find a word that uses all 8?'}
>
  {#snippet preview()}
    {@render wheel(positions(vi ? 'A' : 'P', [...(vi ? 'HIBUNOC' : 'STIAERN')]), true)}
  {/snippet}
  {#snippet settings()}
    <p class="pace">
      {#if game.relaxed}
        {vi ? 'Gợi ý gồm chữ đầu, độ dài và lời đố.' : 'Hints give the first letter, length and a clue.'}
      {:else}
        {vi ? 'Gợi ý chỉ cho biết chữ đầu và độ dài.' : 'Hints give only the first letter and length.'}
      {/if}
    </p>
  {/snippet}

  {#if round && progress}
    {#if progress.complete}
      <h2>{vi ? 'Bạn đã tìm đủ 20 đáp án!' : 'You found all 20 words!'}</h2>
    {/if}
    <div class={['layout', { finished: progress.complete }]}>
      {#if !progress.complete}
        <div class="play">
          <p class="rules">
            <strong>{vi ? `Bắt buộc có ${center}` : `Must include ${center}`}</strong>
            · {vi ? 'Từ 3 chữ cái · Được lặp chữ' : '3+ letters · Repeats allowed'}
            {#if vi}<br />Có thể viết liền, không dấu (Đ = D).{/if}
          </p>
          <form
            onsubmit={(event) => {
              event.preventDefault();
              check();
            }}
          >
            <input
              aria-label={vi ? 'Nhập đáp án' : 'Enter a word'}
              placeholder={vi ? 'Gõ hoặc chọn chữ' : 'Type or tap letters'}
              autocomplete="off"
              autocapitalize="off"
              spellcheck={false}
              maxlength={inputLimit}
              enterkeyhint="done"
              bind:this={field}
              bind:value={draft}
              onkeydown={fieldKey}
              oninput={resetMessage}
            />
            <button
              type="button"
              class="icon-control"
              title={eraseLabel}
              aria-label={eraseLabel}
              onclick={() => erase()}
            >
              <svg
                width="23"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.9"
                stroke-linejoin="round"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <path d="M9 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9L2 12Z M12 9l6 6m0-6-6 6" />
              </svg>
            </button>
            <button class="primary" type="submit">{vi ? 'Gửi' : 'Enter'}</button>
          </form>
          <div role="status" aria-atomic="true" class={['response', { error }]}>
            {#if message}<p>{message}</p>{/if}
            {#if hint}
              <p class="clue">
                <strong>{vi ? 'Chữ đầu' : 'Starts with'} {hint.key[0].toUpperCase()}</strong>
                · {labelLength(hint.key.length)}{#if game.relaxed}
                  · {hint.clue}{/if}
              </p>
            {/if}
          </div>
          {@render wheel(positions(round.center, round.outer))}
          <div class="actions">
            <button class="secondary" onclick={shuffle}>
              <svg
                width="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path
                  d="M3 5h2c6 0 8 14 14 14h2M18 16l3 3-3 3M3 19h2c2 0 3.5-2 5-4M14 9c2-3 3-4 5-4h2M18 2l3 3-3 3"
                />
              </svg>
              {vi ? 'Đảo chữ' : 'Shuffle'}
            </button>
            <button class="secondary" onclick={getHint}>
              <svg
                width="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.9"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M9 18v-1c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8v1Zm1 4h4" />
              </svg>
              {vi ? 'Gợi ý' : 'Hint'}
            </button>
            <button class="secondary" onclick={() => erase(true)}>{vi ? 'Xóa hết' : 'Clear'}</button>
          </div>
        </div>
      {/if}
      <section class="collection">
        <header>
          <h3>{vi ? 'Từ đã tìm' : 'Your words'}</h3>
          <strong>{progress.score}/{progress.total}</strong>
        </header>
        <progress value={progress.score} max={progress.total} aria-label={foundLabel}></progress>
        <p class="goal">
          <span aria-hidden="true">{full ? '★' : '☆'}</span>
          {#if full}
            {vi ? 'Đã có đáp án dùng đủ 8 chữ!' : 'All 8 letters in one word!'}
          {:else}
            {vi ? 'Thử dùng đủ 8 chữ trong một đáp án.' : 'Try to use all 8 letters in one word.'}
          {/if}
        </p>
        {#each wheelGroups(round) as group (group.length)}
          <div class="length-group">
            <h4>
              {labelLength(group.length)}
              <span>
                {group.words.length === group.total ? '✓ ' : ''}{group.words.length}/{group.total}
              </span>
            </h4>
            {#if group.words.length}
              <ul>
                {#each group.words as entry (entry.key)}
                  <li>
                    {#if entry.fullWheel}<span aria-hidden="true">★</span><span class="sr-only">
                        {vi ? 'Đủ 8 chữ: ' : 'All 8 letters: '}
                      </span>{/if}
                    {entry.word}
                  </li>
                {/each}
              </ul>
            {/if}
          </div>
        {/each}
      </section>
    </div>
  {/if}
</PracticeShell>

<style>
  .pace {
    font-weight: 650;
  }
  .layout {
    width: min(100%, 870px);
    display: grid;
    grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr);
    align-items: start;
    gap: clamp(22px, 4vw, 52px);
  }
  .layout.finished {
    grid-template-columns: 1fr;
    max-width: 620px;
  }
  .play {
    display: flex;
    align-items: center;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }
  .rules {
    color: var(--ink-secondary);
  }
  .rules strong {
    color: var(--accent);
  }
  form {
    width: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 8px;
  }
  input {
    width: 100%;
    min-width: 0;
    border-radius: 13px;
    border: var(--outline);
    color: var(--ink-primary);
    padding-inline: 10px;
    height: 48px;
    text-align: center;
    text-transform: uppercase;
    font-size: 1.15rem;
    font-weight: 750;
    letter-spacing: 0.06em;
  }
  input::placeholder {
    font-size: 1rem;
    color: var(--ink-muted);
    font-weight: 500;
    letter-spacing: 0;
    text-transform: none;
    opacity: 1;
  }
  form button,
  .actions button {
    min-height: 46px;
    padding: 9px 13px;
    gap: 7px;
  }
  form .icon-control {
    padding: 0;
  }
  .response {
    min-height: 1.65em;
    font-weight: 700;
    color: var(--success);
  }
  .response.error {
    color: var(--danger);
  }
  .clue {
    color: var(--ink-secondary);
    font-weight: 500;
  }
  .clue strong {
    color: var(--accent);
  }
  .wheel {
    width: min(100%, 310px);
    user-select: none;
  }
  .wheel.preview {
    width: min(100%, 265px);
  }
  .wheel svg {
    width: 100%;
    display: block;
  }
  .tile {
    width: 66px;
    height: 66px;
    margin: 7px;
    background: var(--bg-surface);
    color: var(--ink-primary);
    border-radius: 50%;
    border: 1.5px solid var(--border);
    display: grid;
    place-items: center;
    font-size: 1.85rem;
    line-height: 1;
    font-weight: 800;
    box-shadow:
      0 3px 0 var(--accent-soft),
      0 4px 6px #33415519;
  }
  .tile.core {
    width: 82px;
    height: 82px;
    background: var(--accent);
    color: white;
    border: 5px double white;
    font-size: 2.2rem;
    box-shadow:
      0 0 0 2px var(--accent),
      0 4px 5px #3341551c;
  }
  button.tile:hover,
  button.tile:active {
    background: var(--accent-soft);
    color: var(--accent-hover);
  }
  button.core:hover,
  button.core:active {
    background: var(--accent-hover);
    color: white;
  }
  button.tile:active {
    box-shadow: inset 0 2px 4px #1e293b30;
  }
  .actions {
    display: flex;
    justify-content: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .collection {
    width: 100%;
    text-align: left;
    padding: 18px clamp(14px, 2vw, 24px) 10px;
    background: var(--bg-canvas);
    border: 1px solid var(--edge);
    border-radius: 18px;
    min-width: 0;
  }
  header,
  h4 {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  header strong {
    color: var(--accent);
    font-size: 1.15rem;
  }
  progress {
    display: block;
    width: 100%;
    height: 10px;
    margin-block: 13px 10px;
    accent-color: var(--accent);
    border: none;
    border-radius: 8px;
    overflow: hidden;
    background: var(--accent-soft);
  }
  progress::-webkit-progress-bar {
    background: var(--accent-soft);
  }
  progress::-webkit-progress-value {
    background: var(--accent);
  }
  progress::-moz-progress-bar {
    background: var(--accent);
  }
  .goal {
    display: flex;
    gap: 7px;
    align-items: baseline;
    margin-bottom: 14px;
    color: var(--ink-secondary);
  }
  .goal span {
    font-size: 1.2rem;
    color: var(--accent);
  }
  .length-group {
    border-top: 1px solid var(--edge);
    padding-block: 12px;
  }
  h4 {
    font-weight: 700;
    letter-spacing: 0;
    color: var(--ink-secondary);
  }
  h4 span {
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }
  ul {
    display: flex;
    gap: 5px 12px;
    flex-wrap: wrap;
    margin-top: 7px;
  }
  li {
    font-weight: 700;
    color: var(--accent);
  }
  @media (max-width: 735px) {
    .layout {
      grid-template-columns: minmax(0, 1fr);
      max-width: 445px;
    }
    .wheel {
      width: min(100%, 276px);
    }
    .wheel.preview {
      width: min(100%, 176px);
    }
  }
  @media (max-width: 410px) {
    .play {
      gap: 8px;
    }
    .actions button,
    form button {
      padding-inline: 9px;
    }
    .actions svg {
      display: none;
    }
  }
</style>
