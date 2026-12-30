<script lang="ts">
  import { onMount, tick } from 'svelte';
  import PracticeShell from './PracticeShell.svelte';
  import { PracticeSession, type GameProps } from '../../lib/game/session.svelte';
  import { clearPuzzleSave, getPuzzleSave, savePuzzleState } from '../../lib/game/storage';
  import { playSoftError, playSuccessChime, playTileClick } from '../../lib/game/audio';
  import {
    checkGrid,
    codeSeed,
    createNumberGrid,
    moveNumberCursor,
    nextNumber,
    placeLetter,
    restoreNumberGrid,
    revealLetter,
    singleLetter,
    wordPatterns,
  } from '../../lib/game/code-cracker';

  let props: GameProps = $props();
  const game = new PracticeSession('code-cracker', true);
  const id = $derived(`code-cracker-${props.locale}`);
  const vi = $derived(props.locale === 'vi');
  const sample = $derived(
    (vi
      ? ['##B##', '##A##', 'CACAO', '##H##', '##A##']
      : ['##R##', '##I##', 'LEVEL', '##E##', '##R##']
    ).join(''),
  );
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let seed = $state(0);
  let cells = $state.raw<string[]>([]);
  let cursor = $state(0);
  let marked = $state.raw<number[]>([]);
  let note = $state('');
  let hasSave = $state(false);
  let compact = $state(false);
  let board: HTMLDivElement;
  const grid = $derived(createNumberGrid(props.locale, seed));
  const selected = $derived(grid.numbers[cursor]);
  const fixed = $derived(Boolean(grid.initial[cursor]));
  const matches = $derived(grid.numbers.filter((n) => n === selected).length);
  const progress = $derived(checkGrid(grid, cells));
  const patterns = $derived(wordPatterns(grid, cells, cursor));
  const rows = $derived(
    Array.from({ length: grid.size }, (_, r) =>
      Array.from({ length: grid.size }, (_, c) => r * grid.size + c),
    ),
  );

  function status() {
    game.status = vi
      ? `Đã điền ${progress.filled} / ${grid.total} số`
      : `${progress.filled} / ${grid.total} numbers filled`;
  }

  function save() {
    if (!game.active || progress.complete) return;
    savePuzzleState(id, { kind: 'code-cracker', date: game.date, mode: game.mode, seed, cells, cursor });
    hasSave = true;
  }

  function start() {
    seed = codeSeed(game.mode, game.date);
    cells = grid.initial;
    cursor = grid.cursor;
    marked = [];
    note = '';
    status();
    save();
  }

  function restore() {
    const saved = getPuzzleSave(id);
    if (saved?.kind !== 'code-cracker' || !restoreNumberGrid(props.locale, saved)) {
      hasSave = false;
      if (saved) clearPuzzleSave(id);
      return;
    }
    game.start();
    game.mode = saved.mode;
    game.date = saved.date;
    seed = saved.seed;
    cells = saved.cells;
    cursor = saved.cursor;
    hasSave = true;
    marked = [];
    note = vi ? 'Đã mở lại bảng đang chơi.' : 'Your saved grid is ready to continue.';
    status();
  }

  onMount(() => {
    void tick().then(restore);
  });

  function focusCell() {
    board?.querySelector<HTMLButtonElement>(`[data-index="${cursor}"]`)?.focus();
  }

  // The shared shell first focuses its stage on start and resume. Put the
  // keyboard cursor back in the actual grid once it is visible.
  $effect(() => {
    if (!game.active) return;
    const frame = requestAnimationFrame(focusCell);
    return () => cancelAnimationFrame(frame);
  });

  function select(i: number) {
    if (!game.active || !grid.numbers[i] || cursor === i) return;
    cursor = i;
    note = '';
    save();
  }

  function go(i: number) {
    select(i);
    focusCell();
  }

  function check() {
    marked = progress.wrong;
    if (marked.length) {
      go(grid.numbers.indexOf(marked[0]));
      note = vi
        ? `Xem lại các số có dấu × (${marked.length}).`
        : `Review the numbers marked × (${marked.length}).`;
      playSoftError();
    } else note = vi ? 'Các chữ đã điền đều đúng.' : 'All entered letters are correct so far.';
  }

  function edit(value: string, reveal = false) {
    if (!game.active) return;
    if (fixed) {
      note = vi ? 'Chữ cho sẵn. Hãy chọn số khác.' : 'This letter is a starter. Pick another number.';
      return;
    }
    const next = reveal ? revealLetter(grid, cells, cursor) : placeLetter(grid, cells, cursor, value);
    if (next === cells) {
      const other = cells.indexOf(value);
      if (reveal) note = vi ? 'Chữ này đã đúng.' : 'This letter is already correct.';
      else if (value && other >= 0 && grid.numbers[other] !== selected) {
        note = vi
          ? `${value} đã thuộc số ${grid.numbers[other]}. Hãy xóa ở đó trước.`
          : `${value} belongs to number ${grid.numbers[other]} for now. Erase it there first.`;
      }
      return;
    }
    cells = next;
    marked = marked.filter((n) => progress.wrong.includes(n));
    note = reveal
      ? vi
        ? `Số ${selected} là ${cells[cursor]}.`
        : `Number ${selected} is ${cells[cursor]}.`
      : '';
    if (progress.complete) {
      clearPuzzleSave(id);
      hasSave = false;
      playSuccessChime();
      game.finish({
        score: grid.total - 3,
        accuracyPct: 100,
        label: vi ? `Đã ghép đúng cả ${grid.total} số!` : `All ${grid.total} numbers matched!`,
      });
      return;
    }
    playTileClick(selected);
    status();
    if (progress.filled === grid.total) check();
    save();
  }

  function shortcut(key: string, event: KeyboardEvent): boolean {
    if (!game.active || event.isComposing || event.altKey || event.ctrlKey || event.metaKey)
      return false;
    if (key === 'Backspace' || key === 'Delete') edit('');
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key))
      go(moveNumberCursor(grid, cursor, key));
    else {
      const letter = singleLetter(key);
      if (!letter) return false;
      if (!event.repeat) edit(letter);
    }
    return true;
  }

  function gridKey(event: KeyboardEvent) {
    // The window-level shell checks defaultPrevented. A plain F within the
    // board is a real entry; Shift+F still reaches its fullscreen shortcut.
    if (event.shiftKey && event.key.toLowerCase() === 'f') return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      go(nextNumber(grid, cells, cursor));
    } else if (shortcut(event.key, event)) event.preventDefault();
  }

  function label(i: number) {
    const row = Math.floor(i / grid.size) + 1;
    const col = (i % grid.size) + 1;
    const num = grid.numbers[i];
    return [
      vi ? `Hàng ${row}, cột ${col}, số ${num}` : `Row ${row}, column ${col}, number ${num}`,
      cells[i] || (vi ? 'trống' : 'empty'),
      grid.initial[i] && (vi ? 'cho sẵn' : 'starter'),
      marked.includes(num) && (vi ? 'sai' : 'incorrect'),
    ]
      .filter(Boolean)
      .join(', ');
  }
</script>

<PracticeShell
  {...props}
  {game}
  {start}
  {shortcut}
  headline={vi ? 'Cùng số, cùng chữ' : 'One number, one letter'}
  intro={vi
    ? 'Ba chữ đã được điền sẵn. Chọn một số rồi gõ chữ để điền đồng thời vào mọi ô cùng số. Dùng chữ không dấu, Đ viết là D.'
    : 'Three letters are given. Pick a number, then type or tap a letter to fill every matching square.'}
>
  {#snippet preview()}
    <div class="sample" aria-hidden="true">
      {#each [...sample] as char}
        {#if char === '#'}<span></span>{:else}
          <span class={{ tile: true, example: char === sample[12] }}>
            <small>{(vi ? 'BACHO' : 'RIVEL').indexOf(char) + 1}</small>
            {char === sample[12] ? '?' : char}
          </span>
        {/if}
      {/each}
    </div>
  {/snippet}
  {#snippet settings()}
    {#if hasSave}
      <div>
        <button class="secondary" onclick={restore}>
          {vi ? 'Tiếp tục bảng đã lưu' : 'Resume saved grid'}
        </button>
        <p>{vi ? 'Bắt đầu lượt mới sẽ thay bảng đã lưu.' : 'Starting a new game replaces this save.'}</p>
      </div>
    {:else}
      <p>
        {game.relaxed
          ? vi
            ? 'Thư giãn: xem lại các từ đi qua ô đang chọn.'
            : 'Relaxed shows a closer view of the words at your square.'
          : vi
            ? 'Thử thách: đọc từ ngay trên bảng, không có dòng phóng to.'
            : 'Challenge leaves the reading to you, without the enlarged words.'}
      </p>
    {/if}
  {/snippet}
  <div class="layout">
    <div class="board-holder">
      <div class="viewport">
        <div class={{ board: true, compact }} role="grid" aria-label={props.name} bind:this={board}>
          {#each rows as row}
            <div role="row">
              {#each row as i}
                <div
                  role="gridcell"
                  aria-selected={cursor === i}
                  aria-readonly={!grid.numbers[i] || !!grid.initial[i] || !game.active}
                >
                  {#if grid.numbers[i]}
                    <button
                      class={{
                        tile: true,
                        match: game.active && selected === grid.numbers[i],
                        chosen: game.active && cursor === i,
                        starter: !!grid.initial[i],
                        wrong: marked.includes(grid.numbers[i]),
                      }}
                      data-index={i}
                      disabled={!game.active}
                      tabindex={cursor === i ? 0 : -1}
                      aria-label={label(i)}
                      aria-pressed={game.active && selected === grid.numbers[i]}
                      onfocus={() => select(i)}
                      onclick={() => select(i)}
                      onkeydown={gridKey}
                    >
                      <small>{grid.numbers[i]}</small>
                      {cells[i] ?? ''}
                      {#if marked.includes(grid.numbers[i])}<span class="error" aria-hidden="true">
                          ×
                        </span>{/if}
                    </button>
                  {/if}
                </div>
              {/each}
            </div>
          {/each}
        </div>
      </div>
      <button class="text-link scale" aria-pressed={compact} onclick={() => (compact = !compact)}>
        {compact ? (vi ? 'Ô lớn' : 'Large squares') : vi ? 'Xem toàn bảng' : 'Fit whole grid'}
      </button>
    </div>
    {#if game.active}
      <div class="panel">
        <div class="selection">
          <div aria-live="polite" aria-atomic="true">
            <strong>{vi ? 'Số' : 'Number'} {selected}</strong> · {matches}
            {vi ? 'ô' : matches === 1 ? 'square' : 'squares'}
            {#if game.relaxed}<div class="patterns">
                {#each patterns as pattern}<span>{pattern}</span>{/each}
              </div>{/if}
          </div>
          <button
            class="secondary next"
            onclick={() => go(nextNumber(grid, cells, cursor))}
            disabled={progress.filled === grid.total}
          >
            {vi ? 'Số trống' : 'Next blank'} <span aria-hidden="true">→</span>
          </button>
        </div>
        <p role="status">
          {note ||
            (fixed
              ? vi
                ? 'Chữ cho sẵn. Hãy chọn số khác.'
                : 'Starter letter. Pick another number.'
              : vi
                ? 'Chọn chữ chưa gạch. Chạm chữ đã dùng để tìm số tương ứng.'
                : 'Choose an unused letter. Tap a crossed-out one to find its number.')}
        </p>
        <div class="keys" role="group" aria-label={vi ? 'Bảng chữ cái' : 'Letter tracker'}>
          {#each [...alphabet] as letter}
            <button
              class={{ used: cells.includes(letter) }}
              aria-label={cells.includes(letter)
                ? `${letter}, ${vi ? 'đã dùng cho số' : 'used for number'} ${grid.numbers[cells.indexOf(letter)]}`
                : letter}
              onclick={() => (cells.includes(letter) ? go(cells.indexOf(letter)) : edit(letter))}
            >
              {letter}
            </button>
          {/each}
        </div>
        <div class="controls">
          <button class="secondary" disabled={fixed || !cells[cursor]} onclick={() => edit('')}>
            {vi ? 'Xóa' : 'Erase'}
          </button>
          <button class="secondary" disabled={fixed} onclick={() => edit('', true)}>
            {vi ? 'Mở chữ' : 'Reveal Letter'}
          </button>
          <button class="primary" onclick={check}>{vi ? 'Kiểm tra bảng' : 'Check Grid'}</button>
        </div>
      </div>
    {:else}
      <div class="solved">
        <h2>{vi ? 'Bạn đã hoàn thành ô chữ!' : 'Crossword complete!'}</h2>
        <p>
          {vi
            ? `Bạn đã ghép ${grid.total - 3} chữ ngoài 3 chữ cho sẵn.`
            : `You filled ${grid.total - 3} letters beyond the three starters.`}
        </p>
      </div>
    {/if}
  </div>
</PracticeShell>

<style>
  .sample {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    grid-template-rows: repeat(5, minmax(0, 1fr));
    width: min(250px, 94%);
    aspect-ratio: 1;
    gap: 4px;
    transform: rotate(-5deg);
  }
  .tile {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg-surface);
    color: var(--ink-primary);
    font-weight: 800;
    line-height: 1;
    padding: 15% 0 0;
  }
  .sample .tile {
    font-size: clamp(1rem, 3vw, 1.5rem);
    border: 1px solid var(--border);
    border-bottom-width: 3px;
    border-radius: 8px;
    box-shadow: var(--shadow);
  }
  small,
  .error {
    position: absolute;
    left: 6%;
    top: 5%;
    font-size: 0.48em;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .error {
    left: auto;
    right: 5%;
    font-size: 0.68em;
  }
  .layout {
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 20px clamp(22px, 3.4vw, 40px);
  }
  .board-holder {
    container-type: inline-size;
    flex: 1.15 1 408px;
    min-width: 0;
    max-width: 492px;
  }
  .viewport {
    overflow-x: auto;
    max-width: 100%;
  }
  .board {
    min-width: 408px;
    width: 100%;
    aspect-ratio: 1;
    display: grid;
    grid-template-rows: repeat(9, minmax(0, 1fr));
    border: 2px solid var(--ink-primary);
    background: var(--ink-primary);
    border-radius: 7px;
    gap: 1px;
    overflow: hidden;
  }
  [role='row'] {
    display: grid;
    grid-template-columns: repeat(9, minmax(0, 1fr));
    gap: 1px;
  }
  .board .tile {
    width: 100%;
    height: 100%;
    font-size: clamp(1.25rem, 5.5cqi, 1.6rem);
    opacity: 1;
  }
  .tile.starter {
    color: var(--accent-hover);
    background: var(--panel);
    text-decoration: underline;
    text-underline-offset: 0.11em;
  }
  .tile.match,
  .board .tile:hover:not(:disabled) {
    background: var(--accent-soft);
    color: var(--accent-hover);
    box-shadow: inset 0 0 0 2px currentColor;
  }
  .sample .example,
  .tile.chosen,
  .board .tile.chosen:hover:not(:disabled) {
    color: white;
    background: var(--accent);
    box-shadow: none;
  }
  .tile.wrong {
    color: var(--danger);
  }
  .tile.chosen.wrong,
  .board .tile.chosen.wrong:hover:not(:disabled) {
    color: white;
    background: var(--danger);
  }
  .board .tile:focus-visible,
  :global(html[data-senior-mode='true']) .board .tile:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: -4px;
  }
  .scale {
    display: none;
  }
  .panel,
  .solved {
    flex: 1 1 315px;
    max-width: 492px;
    min-width: 0;
    text-align: left;
  }
  .selection {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    padding: 10px 12px;
    border-radius: 12px;
    background: var(--panel);
    gap: 8px;
    color: var(--ink-secondary);
  }
  .selection strong {
    color: var(--accent-hover);
    font-weight: 800;
  }
  .next,
  .controls button {
    padding: 9px 12px;
    min-height: 44px;
  }
  .patterns {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    font-weight: 800;
    letter-spacing: 0.12em;
    font-size: 1.12rem;
  }
  [role='status'] {
    margin: 12px 0;
    min-height: 3em;
    line-height: 1.5;
    color: var(--ink-secondary);
  }
  .keys {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(44px, 1fr));
    gap: 8px;
  }
  .keys button {
    border: 1px solid var(--border);
    border-bottom-width: 3px;
    min-height: 44px;
    font-weight: 800;
    border-radius: 10px;
  }
  .keys button.used {
    background: var(--bg-subtle);
    color: var(--ink-muted);
    text-decoration: line-through 2px;
  }
  .keys button:hover {
    background: var(--accent-soft);
    color: var(--accent-hover);
    border-color: var(--accent);
  }
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 18px;
  }
  .controls button {
    flex: auto;
  }
  .solved h2 {
    color: var(--success);
    margin-bottom: 12px;
  }
  @container (width < 408px) {
    .scale {
      display: inline-flex;
    }
    .compact {
      min-width: 0;
    }
    .compact .tile {
      min-width: 0;
      min-height: 0;
      font-size: clamp(16px, 5.6cqi, 1.3rem);
    }
  }
  @media (max-width: 660px) {
    .sample {
      width: 155px;
      gap: 2px;
    }
    .sample .tile {
      border-radius: 5px;
      border-bottom-width: 2px;
    }
    .layout {
      row-gap: 10px;
    }
  }
  @media (forced-colors: active) {
    .board {
      forced-color-adjust: none;
      color: CanvasText;
      background: CanvasText;
      border-color: CanvasText;
    }
    .board .tile {
      color: CanvasText;
      background: Canvas;
    }
    .board .tile.match {
      color: HighlightText;
      background: Highlight;
    }
    .board .tile.chosen {
      outline: 2px solid HighlightText;
      outline-offset: -4px;
    }
  }
</style>
