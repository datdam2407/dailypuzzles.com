<script lang="ts">
  import PracticeShell from './PracticeShell.svelte';
  import { PracticeSession, type GameProps } from '../../lib/game/session.svelte';
  import { createSeededRng } from '../../lib/game/prng';
  import { playSoftError, playSuccessChime, playTileClick } from '../../lib/game/audio';
  import {
    createCryptoQuiz,
    updateCryptoQuiz,
    type CryptoQuiz,
    type CryptoQuizMove,
  } from '../../lib/game/crypto-quiz';

  let props: GameProps = $props();
  const vi = $derived(props.locale === 'vi');
  const game = new PracticeSession('crypto-quiz', true);
  let round = $state.raw<CryptoQuiz>();
  let selected = $state('');
  let board = $state<HTMLDivElement>();
  const words = $derived.by(() => {
    const puzzle = round;
    if (!puzzle) return [];
    return puzzle.board.split(' ').map((word) =>
      (word.match(/[A-Z][^A-Z]*/g) ?? []).map((cell) => {
        const symbol = cell[0];
        return {
          symbol,
          punctuation: cell.slice(1),
          locked: puzzle.revealed.includes(symbol),
          wrong: game.relaxed && puzzle.check?.wrong.includes(symbol),
          guess: puzzle.guesses[symbol] ?? '',
        };
      }),
    );
  });
  const hint = $derived.by(() => {
    const current = round;
    if (!current || !current.revealed.includes(selected)) return selected;
    return current.counts.find(({ symbol }) => !current.revealed.includes(symbol))?.symbol;
  });

  function progress(current: CryptoQuiz) {
    const filled = `${Object.keys(current.guesses).length} / ${current.counts.length}`;
    const hints = current.revealed.length;
    game.status = vi
      ? `Đã điền ${filled} chữ · Mở ${hints}`
      : `${filled} letters filled · ${hints} revealed`;
  }

  function start() {
    round = createCryptoQuiz(
      props.locale,
      createSeededRng(game.mode, game.id, game.date),
      game.mode === 'unlimited' ? round?.proverb : undefined,
    );
    selected = round.board[0];
    progress(round);
  }

  function play(move: CryptoQuizMove) {
    if (!game.active || !round) return;
    const next = updateCryptoQuiz(round, move);
    if (next === round) return;
    round = next;
    const score = next.check?.score;
    if (score !== undefined) {
      game.finish({
        score,
        accuracyPct: score,
        label: vi ? `Tìm đúng câu tục ngữ · ${score}/100 điểm` : `Proverb solved · ${score}/100 points`,
      });
      if (!game.muted) playSuccessChime();
      return;
    }
    if (move.type === 'reveal') selected = move.symbol;
    progress(next);
    if (!game.muted) {
      if (next.check || (next.notice && move.type === 'guess')) playSoftError();
      else playTileClick(next.revealed.length);
    }
  }

  function feedback(current: CryptoQuiz): string {
    const { check, notice } = current;
    if (check) {
      const count = check.wrong.length;
      if (count && game.relaxed) {
        return vi
          ? `Còn thiếu ${check.missing} chữ. Có ${count} chữ cần sửa (×).`
          : `${check.missing} missing. ${count} to correct (×).`;
      }
      if (check.missing)
        return vi ? `Còn thiếu ${check.missing} chữ.` : `Letters still missing: ${check.missing}.`;
      return vi ? 'Câu chưa đúng. Hãy thử sửa vài chữ.' : 'Not quite. Try changing a letter.';
    }
    if (notice === 'used')
      return vi
        ? 'Chữ này đã dùng rồi. Hãy xóa ở ô cũ trước.'
        : 'Already used. Clear the other tile first.';
    if (notice === 'same')
      return vi ? 'Chữ cần điền phải khác ký hiệu trên ô.' : 'A tile cannot stand for its own letter.';
    if (notice === 'invalid')
      return vi ? 'Chỉ nhập một chữ A–Z không dấu.' : 'Enter a single letter from A to Z.';
    if (notice === 'revealed' || notice === 'displaced') {
      const symbol = current.revealed[current.revealed.length - 1];
      const pair = `✓ ${symbol} → ${current.guesses[symbol]}. `;
      if (notice === 'displaced')
        return pair + (vi ? 'Đã xóa chữ đoán trùng ở ô khác.' : 'Cleared a conflicting guess.');
      return pair + (vi ? 'Chữ đã mở được giữ cố định.' : 'Revealed letters are locked.');
    }
    if (Object.keys(current.guesses).length === current.counts.length) {
      return vi ? 'Đã điền đủ chữ. Hãy kiểm tra câu!' : 'All letters filled. Check your quote!';
    }
    return vi
      ? 'Chọn ô rồi gõ chữ. Các ô cùng ký hiệu sẽ đổi theo.'
      : 'Select a tile and type. Matching tiles change together.';
  }

  function focusTile(symbol: string) {
    board?.querySelector<HTMLInputElement>(`input[data-symbol="${symbol}"]`)?.focus();
  }

  function enter(input: HTMLInputElement, symbol: string) {
    play({ type: 'guess', symbol, letter: input.value });
    // Restore the accepted value on a rejected edit, including when the old guess did not change.
    input.value = round?.guesses[symbol] ?? '';
    input.select();
  }

  const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
  function navigate(event: KeyboardEvent, input: HTMLInputElement) {
    if (event.isComposing || event.altKey || event.metaKey || event.ctrlKey) return;
    const key = event.key;
    if (key === 'Escape' && !document.fullscreenElement) {
      event.preventDefault();
      game.pause();
      return;
    }
    // Real text fields keep F available as a guess. Outside them PracticeShell owns fullscreen.
    if (!arrows.includes(key) && key !== 'Enter' && key !== ' ') return;
    event.preventDefault();
    if (!board) return;
    const tiles = [...board.querySelectorAll('input')];
    const delta = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
    tiles[(tiles.indexOf(input) + delta + tiles.length) % tiles.length].focus();
  }

  function shortcut(key: string, event: KeyboardEvent) {
    if (event.target instanceof HTMLButtonElement || ![...arrows, 'Enter', ' '].includes(key))
      return false;
    focusTile(selected);
    return true;
  }
</script>

<PracticeShell
  {...props}
  {game}
  {start}
  {shortcut}
  headline={vi ? 'Bạn nhận ra câu tục ngữ nào?' : 'Can you name the proverb?'}
  intro={vi
    ? 'Chọn một ô để điền cùng lúc mọi ô giống nó. Gõ chữ không dấu, dùng D cho cả D và Đ. Khi bạn đoán đúng, câu tục ngữ sẽ hiện đủ dấu.'
    : 'Choose a tile and type the missing letter. Every copy fills in at once. Bring a familiar saying back to life, one letter at a time.'}
>
  {#snippet preview()}
    <div class="preview" aria-hidden="true">
      <div class="sample">
        {#each [...(vi ? 'XMX' : 'VMMQ')] as symbol, index}
          <div class={{ marked: symbol === (vi ? 'X' : 'M') }}>
            <span>{symbol}</span><strong>{(vi ? 'T_T' : 'BOO_')[index]}</strong>
          </div>
        {/each}
      </div>
      <strong>{vi ? 'X × 2 → T' : 'M × 2 → O'}</strong>
    </div>
  {/snippet}
  {#snippet settings()}
    <p class="pace">
      {game.relaxed
        ? vi
          ? 'Khi kiểm tra, chữ cần sửa có dấu ×.'
          : 'Check to mark incorrect letters with ×.'
        : vi
          ? 'Khi kiểm tra, bạn tự tìm chữ cần sửa.'
          : 'Check the whole quote without error marks.'}
    </p>
  {/snippet}
  {#if round && game.state === 'done'}
    <h2>{vi ? 'Bạn đã tìm ra câu tục ngữ!' : 'You found the saying!'}</h2>
    <figure>
      <blockquote>“{round.proverb.text}”</blockquote>
      <figcaption>{round.proverb.attribution}</figcaption>
    </figure>
    <p>
      {vi ? 'Số chữ tự điền' : 'Letters solved without reveals'}:
      <strong>{round.counts.length - round.revealed.length} / {round.counts.length}</strong>
    </p>
  {:else if round}
    <p class="guide">
      {vi ? 'Điền chữ A–Z không dấu · Đ → D, Ư → U, Ô → O' : 'Top: puzzle letter · Bottom: your guess'}
    </p>
    <div class="board" role="group" aria-label={vi ? 'Câu tục ngữ' : 'Proverb tiles'} bind:this={board}>
      {#each words as word, w}
        <div class="word">
          {#each word as { symbol, locked, wrong, guess, punctuation }, i}
            <div class={['tile', { marked: selected === symbol, wrong, locked }]}>
              <span class="symbol" aria-hidden="true">{symbol}{wrong ? ' ×' : locked ? ' ✓' : ''}</span>
              <input
                aria-label={`${vi ? 'Ô' : 'Tile'} ${symbol}${locked ? (vi ? ', đã mở' : ', revealed') : ''}`}
                aria-invalid={wrong ?? false}
                data-symbol={symbol}
                type="text"
                maxlength="1"
                autocapitalize="characters"
                autocomplete="off"
                spellcheck={false}
                placeholder="–"
                readonly={locked}
                tabindex={w === 0 && i === 0 ? 0 : -1}
                value={guess}
                onfocus={(event) => {
                  selected = symbol;
                  event.currentTarget.select();
                }}
                onclick={(event) => event.currentTarget.select()}
                oninput={(event) => enter(event.currentTarget, symbol)}
                onkeydown={(event) => navigate(event, event.currentTarget)}
              />
              {#if punctuation}<span class={['punctuation', { high: punctuation.startsWith('’') }]}>
                  {punctuation}
                </span>{/if}
            </div>
          {/each}
        </div>
      {/each}
    </div>
    <p class="feedback" role="status">{feedback(round)}</p>
    <div class="actions">
      <button
        class="secondary"
        disabled={!round.guesses[selected] || round.revealed.includes(selected)}
        onclick={() => play({ type: 'guess', symbol: selected, letter: '' })}
      >
        {vi ? 'Xóa chữ' : 'Clear letter'}
      </button>
      <button
        class="secondary"
        disabled={!hint}
        onclick={() => hint && play({ type: 'reveal', symbol: hint })}
      >
        {vi ? 'Mở 1 chữ' : 'Reveal 1 Letter'}
      </button>
      <button class="primary" onclick={() => play({ type: 'check' })}>
        {vi ? 'Kiểm tra câu' : 'Check Quote'}
      </button>
    </div>
    <div
      class="strip"
      data-columns="1"
      role="group"
      aria-label={vi ? 'Số lần xuất hiện' : 'Letter counts'}
    >
      <strong>{vi ? 'Số lần xuất hiện' : 'Letter counts'}</strong>
      {#each round.counts as { symbol, count }}
        <button
          aria-label={vi
            ? `Chọn ô ${symbol}, xuất hiện ${count} lần`
            : `Select tile ${symbol}, count ${count}`}
          aria-pressed={symbol === selected}
          tabindex={symbol === selected ? 0 : -1}
          onclick={() => focusTile(symbol)}
        >
          {symbol} <span>×{count}</span>
        </button>
      {/each}
    </div>
  {/if}
</PracticeShell>

<style>
  .preview {
    width: min(100%, 300px);
    display: grid;
    gap: 1.25rem;
    color: var(--accent);
    font-size: 1.15rem;
  }
  .sample,
  .board,
  .word,
  .actions,
  .strip {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 8px;
  }
  .sample > div {
    flex: 1 1 0;
    max-width: 70px;
    overflow: hidden;
    border-radius: 12px;
    color: var(--ink-primary);
    background: var(--bg-surface);
    border: 1px solid var(--border);
    box-shadow: 0 4px 0 var(--border);
  }
  .sample span,
  .sample strong {
    display: block;
  }
  .sample span {
    font-size: 1rem;
    padding: 0.25rem;
    font-weight: 750;
    background: var(--bg-subtle);
  }
  .sample strong {
    padding: 0.15em;
    font-size: clamp(1.45rem, 3.7vw, 2rem);
  }
  .sample .marked {
    border-color: var(--accent);
    box-shadow: 0 4px 0 var(--accent);
  }
  .marked .symbol,
  .sample .marked span,
  .strip [aria-pressed='true'] {
    background: var(--accent);
    color: white;
  }
  .pace,
  .guide,
  .feedback,
  figcaption {
    color: var(--ink-secondary);
  }
  .board {
    width: 100%;
    gap: 14px 28px;
    padding-block: 5px;
  }
  .word {
    max-width: 100%;
  }
  .tile {
    width: clamp(44px, 4.2vw, 48px);
    height: 4.1rem;
    position: relative;
  }
  .symbol {
    position: absolute;
    inset: 1px 1px auto;
    background: var(--bg-subtle);
    color: var(--ink-secondary);
    border-radius: 8px 8px 0 0;
    font-size: 0.95rem;
    line-height: 1.6;
    font-weight: 750;
    pointer-events: none;
  }
  .tile input {
    width: 100%;
    height: 100%;
    min-width: 44px;
    min-height: 44px;
    padding: 1.48rem 0 0;
    border: 1px solid var(--ink-muted);
    border-radius: 9px;
    box-shadow: 0 2px 0 var(--edge);
    text-align: center;
    font-size: 1.3rem;
    font-weight: 800;
    color: var(--ink-primary);
    cursor: pointer;
    transition: box-shadow 120ms ease;
  }
  .tile input::placeholder {
    color: var(--ink-muted);
    opacity: 1;
  }
  .tile:hover input,
  .tile.marked input {
    border-color: var(--accent);
    box-shadow:
      inset 0 0 0 1px var(--accent),
      0 2px 0 var(--accent);
  }
  .marked .symbol,
  .strip [aria-pressed='true'] {
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  .locked input {
    color: var(--success);
  }
  .wrong input {
    color: var(--danger);
    border-style: dashed;
  }
  .punctuation {
    position: absolute;
    left: 100%;
    bottom: 0;
    font-size: 1.25rem;
    font-weight: 800;
  }
  .high {
    bottom: 0.55rem;
  }
  .feedback {
    min-height: 1.6em;
    font-weight: 650;
  }
  .strip {
    border-top: 1px solid var(--edge);
    padding-top: 16px;
    width: 100%;
  }
  .strip button {
    border-radius: 9px;
    color: var(--ink-primary);
    font-weight: 800;
    background: var(--bg-subtle);
    padding-inline: 0.55rem;
  }
  .strip span {
    font-weight: 550;
  }
  .strip button:hover {
    text-decoration: underline;
  }
  blockquote {
    max-width: 28ch;
    font-size: clamp(1.5rem, 3vw, 2.15rem);
    font-weight: 750;
    text-wrap: balance;
    color: var(--accent);
    margin-bottom: 10px;
  }
  :global(html[data-senior-mode='true']) .symbol {
    font-size: 1rem;
  }
  @media (max-width: 600px) {
    .board {
      gap: 12px 21px;
    }
    .actions button {
      padding-inline: 12px;
      flex: auto;
    }
    .strip strong {
      width: 100%;
    }
    .preview {
      gap: 0.75rem;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .tile input {
      transition: none;
    }
  }
</style>
