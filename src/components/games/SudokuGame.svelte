<script lang="ts">
  import { onMount } from 'svelte';
  import { createSeededRng, getDailySeed, getTodayDateString, seededInt } from '../../lib/game/prng';
  import {
    clearPuzzleSave,
    getPuzzleSave,
    recordGameScore,
    savePuzzleState,
    getMuted,
    setMuted,
    progressIsPersistent,
  } from '../../lib/game/storage';
  import {
    createSudoku,
    restoreSudoku,
    sudokuHint,
    sudokuMistakes,
    sudokuSolved,
    type SudokuSize,
    type SudokuPuzzle,
    type Difficulty,
  } from '../../lib/game/sudoku';
  import {
    createKillerSudoku,
    cageCombinations,
    killerSolved,
    type Cage,
  } from '../../lib/game/killer-sudoku';
  import { createJigsawSudoku } from '../../lib/game/jigsaw-sudoku';
  import { newBoard, place, travel, type History } from '../../lib/game/sudoku-editor';
  import { playSoftError, playSuccessChime, playTileClick } from '../../lib/game/audio';
  import { createActiveTimer, type GameMode, type Locale } from '../../lib/game/runtime';
  import { COMMON_UI } from '../../lib/i18n/ui';
  import SudokuBoard from './SudokuBoard.svelte';

  let { slug, locale, name }: { slug: string; locale: Locale; name: string } = $props();
  const vi = $derived(locale === 'vi');
  const ui = $derived(COMMON_UI[locale].controls);
  const mini = $derived(slug === 'mini-sudoku'),
    killer = $derived(slug === 'killer-sudoku'),
    jigsaw = $derived(slug === 'jigsaw-sudoku');
  type Board = SudokuPuzzle & { cages: Cage[] };
  type Level = { size: SudokuSize; difficulty: Difficulty };
  type Request = { mode: GameMode; level: Level; reset?: boolean };
  const levels = $derived<Level[]>(
    mini
      ? [{ size: 4, difficulty: 'easy' }]
      : [
          ...(!killer ? [{ size: 6, difficulty: 'easy' } as const] : []),
          { size: 9, difficulty: 'easy' },
          { size: 9, difficulty: 'medium' },
          { size: 9, difficulty: 'hard' },
        ],
  );
  const levelName = $derived(
    vi ? { easy: 'Dễ', medium: 'Vừa', hard: 'Khó' } : { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
  );
  let date = $state(''),
    seed = $state(0),
    mode = $state<GameMode>('daily'),
    legacy = $state(false);
  let difficulty = $state<Difficulty>('easy'),
    gentle = $state(false);
  const size = $derived<SudokuSize>(mini ? 4 : gentle ? 6 : 9);
  const level = $derived({ size, difficulty });
  const key = $derived(gentle ? `${slug}-6x6` : slug);
  const puzzle = $derived.by<Board>(() => {
    if (killer) return createKillerSudoku(seed, difficulty);
    const data = jigsaw
      ? createJigsawSudoku(size === 6 ? 6 : 9, seed, difficulty)
      : createSudoku(size, seed, legacy || mini ? undefined : difficulty);
    return { ...data, cages: [] };
  });
  let moves = $state.raw<History>(newBoard([]));
  const cells = $derived(moves.present.cells),
    notes = $derived(moves.present.notes);
  let cursor = $state(0),
    marked = $state.raw<number[]>([]),
    message = $state('');
  let relaxed = $state(true),
    muted = $state(false),
    autoCheck = $state(false),
    pencil = $state(false),
    paused = $state(false);
  let persistent = $state(true),
    fullscreen = $state(false),
    canFullscreen = $state(false);
  let pending = $state<Request>();
  let root: HTMLElement;
  let dialog = $state<HTMLDialogElement>();
  let board = $state.raw<SudokuBoard>();
  const ready = $derived(Boolean(date));
  const complete = $derived(
    ready && (killer ? killerSolved(puzzle, cells) : sudokuSolved(puzzle, cells)),
  );
  let clock = $state.raw(createActiveTimer());
  let seconds = $state(0);
  const clockText = $derived(
    `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`,
  );
  // This is session time, not a deadline. Never run a background countdown.
  $effect(() => {
    if (!ready || paused || complete || relaxed || mini) return;
    const timer = clock;
    timer.start();
    const id = window.setInterval(() => {
      seconds = Math.floor(timer.getElapsedSec());
    }, 250);
    return () => {
      window.clearInterval(id);
      timer.pause();
    };
  });
  $effect(() => {
    if (mini || killer) return;
    const preset = gentle ? '?preset=6x6' : '';
    for (const a of document.querySelectorAll<HTMLAnchorElement>('header a[lang]')) {
      a.href = a.pathname + preset;
    }
  });
  const target = $derived(puzzle.givens.filter((v) => !v).length);
  const filled = $derived(cells.filter((v, i) => v && !puzzle.givens[i]).length);
  const dirty = $derived(Boolean(filled || notes.some(Boolean)));
  const errors = $derived(autoCheck && !complete ? sudokuMistakes(puzzle, cells) : marked);
  const cage = $derived(puzzle.cages.find((c) => c.cells.includes(cursor)));
  const combos = $derived(cage ? cageCombinations(cage.sum, cage.cells.length) : []);
  const entered = $derived(
    cage?.cells
      .map((i) => cells[i])
      .filter(Boolean)
      .map(Number) ?? [],
  );
  const compatible = $derived(
    combos.filter(
      (combo) => entered.every((n) => combo.includes(n)) && new Set(entered).size === entered.length,
    ),
  );
  const prompt = $derived(
    puzzle.givens[cursor]
      ? vi
        ? 'Số cho sẵn. Chọn một ô trống.'
        : 'This is a clue. Pick an empty cell.'
      : pencil
        ? vi
          ? 'Chọn các số có thể điền vào ô.'
          : 'Choose possible digits for this square.'
        : vi
          ? `Chọn ô rồi điền số từ 1 đến ${size}.`
          : `Pick a cell, then a number from 1 to ${size}.`,
  );
  const dateLabel = $derived(
    date &&
      new Date(`${date}T12:00:00`).toLocaleDateString(vi ? 'vi-VN' : 'en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
  );
  const fullscreenLabel = $derived(fullscreen ? ui.exitFullscreen : ui.fullscreen);
  function pace(value: boolean) {
    relaxed = value;
    autoCheck = !value;
    marked = [];
  }
  function save() {
    if (!ready || complete) return;
    if (!dirty && mode === 'daily' && difficulty === 'easy' && !legacy) clearPuzzleSave(key);
    else
      savePuzzleState(key, {
        kind: 'sudoku',
        date,
        seed,
        cursor,
        cells: [...cells],
        notes: [...notes],
        mode,
        ...(!legacy && !mini && { difficulty }),
      });
    persistent = progressIsPersistent();
  }
  function initialize(history: History) {
    clock = createActiveTimer();
    seconds = 0;
    moves = history;
    cursor = history.present.cursor;
    pencil = false;
    marked = [];
    paused = false;
    message = '';
  }
  function open(request: Request, resume = false) {
    gentle = request.level.size === 6;
    if (resume) {
      const saved = getPuzzleSave(key);
      if (saved?.kind === 'sudoku' && saved.cells.length === size * size) {
        seed = saved.seed;
        date = saved.date;
        difficulty = saved.difficulty ?? 'easy';
        legacy = !saved.difficulty && !jigsaw && !killer && size !== 6;
        mode = saved.mode ?? (seed === getDailySeed(date, slug) ? 'daily' : 'unlimited');
        const restored = restoreSudoku(puzzle, saved.cells);
        if (restored && !(killer && killerSolved(puzzle, restored))) {
          initialize(newBoard(restored, saved.cursor, saved.notes));
          message = vi ? 'Đã mở lại đề đang chơi.' : 'Your saved puzzle is ready to continue.';
          return;
        }
      }
    }
    if (!request.reset) {
      mode = request.mode;
      difficulty = request.level.difficulty;
      legacy = false;
      date = getTodayDateString();
      seed = seededInt(createSeededRng(mode, `${key}-${difficulty}`, date), 0, 0xffffffff);
    }
    initialize(newBoard(puzzle.givens));
    if (!resume) save();
  }
  function request(next: Request) {
    if (
      !next.reset &&
      next.level.size === size &&
      next.level.difficulty === difficulty &&
      next.mode === 'daily' &&
      mode === 'daily' &&
      date === getTodayDateString() &&
      !legacy &&
      !complete
    )
      return;
    if (next.level.size !== size) {
      // A kid's board never replaces an unfinished adult grid (or vice versa).
      const url = new URL(location.href);
      if (next.level.size === 6) url.searchParams.set('preset', '6x6');
      else url.searchParams.delete('preset');
      history.replaceState(history.state, '', url);
      open(next, true);
    } else if (!dirty || complete) open(next);
    else {
      pending = next;
      dialog?.showModal();
    }
  }
  function changeLevel(select: HTMLSelectElement) {
    const chosen = levels.find((l) => `${l.size}-${l.difficulty}` === select.value);
    if (chosen) request({ mode, level: chosen });
    // A confirmation or a resumed edition can keep a different level than the requested one.
    select.value = `${size}-${difficulty}`;
  }
  onMount(() => {
    const six = !mini && !killer && new URLSearchParams(location.search).get('preset') === '6x6';
    open({ mode: 'daily', level: { size: mini ? 4 : six ? 6 : 9, difficulty: 'easy' } }, true);
    const syncMute = () => {
      muted = getMuted();
    };
    syncMute();
    canFullscreen = Boolean(
      document.fullscreenEnabled &&
      typeof root.requestFullscreen === 'function' &&
      typeof document.exitFullscreen === 'function',
    );
    const sync = () => {
      fullscreen = document.fullscreenElement === root;
    };
    const senior = (e: WindowEventMap['senior-mode-change']) => {
      if (e.detail.enabled) pace(true);
    };
    document.addEventListener('fullscreenchange', sync);
    window.addEventListener('senior-mode-change', senior);
    window.addEventListener('storage', syncMute);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      window.removeEventListener('senior-mode-change', senior);
      window.removeEventListener('storage', syncMute);
    };
  });
  async function toggleFullscreen() {
    if (!canFullscreen) return;
    try {
      if (document.fullscreenElement === root) await document.exitFullscreen();
      else if (!document.fullscreenElement) await root.requestFullscreen();
    } catch {
      message = vi ? 'Không thể bật toàn màn hình.' : 'Fullscreen unavailable.';
    }
  }
  function select(i: number) {
    if (i === cursor) return;
    cursor = i;
    message = '';
    if (dirty) save();
  }
  function check() {
    marked = sudokuMistakes(puzzle, cells);
    if (marked.length) {
      cursor = marked[0];
      board?.focusCell(cursor);
      playSoftError();
      message = vi ? 'Xem lại các ô có dấu ×.' : 'Check the cells marked ×.';
      save();
    } else
      message = filled
        ? vi
          ? 'Các số đã điền đều đúng!'
          : 'Your entries are correct so far!'
        : vi
          ? 'Hãy điền số trước khi kiểm tra.'
          : 'Enter a number before checking.';
  }
  function enter(digit: string, i = cursor, hint = false) {
    if (!ready || paused || complete) return;
    const next = place(puzzle, moves, i, digit, pencil && !hint);
    if (next === moves) return;
    cursor = i;
    moves = next;
    marked = [];
    message = hint ? (vi ? `Gợi ý: điền số ${digit}.` : `Hint: this cell takes ${digit}.`) : '';
    if (complete) {
      clearPuzzleSave(key);
      recordGameScore(slug, target);
      playSuccessChime();
    } else {
      save();
      if (filled === target) check();
      else playTileClick(Math.max(0, Number(digit) - 1));
    }
  }
  function reveal() {
    const i = sudokuHint(puzzle, cells, cursor);
    if (i >= 0) {
      enter(puzzle.solution[i], i, true);
      board?.focusCell(i);
    }
  }
  function step(direction: 'undo' | 'redo') {
    if (complete || paused) return;
    moves = travel(moves, direction);
    cursor = moves.present.cursor;
    message = '';
    marked = [];
    save();
    board?.focusCell(cursor);
  }
  function keydown(e: KeyboardEvent) {
    const el = e.target;
    if (
      !ready ||
      e.altKey ||
      e.isComposing ||
      e.defaultPrevented ||
      dialog?.open ||
      !(el instanceof HTMLElement) ||
      (el !== document.body && !root.contains(el)) ||
      el.isContentEditable ||
      el.closest('input,textarea,select')
    )
      return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if ((k !== 'z' && k !== 'y') || el === document.body || paused || complete) return;
      step(k === 'y' || e.shiftKey ? 'redo' : 'undo');
    } else if (k === 'f' && !e.repeat) {
      void toggleFullscreen();
    } else if (k === 'escape' && !e.repeat && !fullscreen && !complete) {
      paused = !paused;
    } else if (paused || complete) return;
    else if (k === 'n' && !e.repeat) pencil = !pencil;
    else if (puzzle.digits.includes(k) && !e.repeat) enter(k);
    else if (['0', 'backspace', 'delete'].includes(k)) enter('');
    else return;
    e.preventDefault();
  }
</script>

<svelte:window onkeydown={keydown} />
<section class="sudoku frame" aria-label={name} aria-busy={!ready} bind:this={root}>
  <!-- A static page cannot know the local edition, saved grid or Kids URL preset. -->
  {#if ready}
    <div class="toolbar no-print">
      <div class="choices" role="group" aria-label={vi ? 'Chế độ chơi' : 'Play mode'}>
        <button aria-pressed={mode === 'daily'} onclick={() => request({ mode: 'daily', level })}>
          {vi ? 'Hằng ngày' : 'Daily'}
        </button>
        <button
          aria-pressed={mode === 'unlimited'}
          onclick={() => request({ mode: 'unlimited', level })}
        >
          {vi ? 'Tự do' : 'Unlimited'}
        </button>
      </div>
      {#if !mini}
        <select
          aria-label={vi ? 'Kích thước và độ khó' : 'Size and difficulty'}
          value={`${size}-${difficulty}`}
          onchange={(e) => changeLevel(e.currentTarget)}
        >
          {#each levels as l}<option value={`${l.size}-${l.difficulty}`}>
              {l.size}×{l.size} · {l.size === 6
                ? vi
                  ? 'Nhẹ nhàng'
                  : 'Gentle'
                : levelName[l.difficulty]}
            </option>{/each}
        </select>
      {/if}
      <div class="actions">
        <button
          class="icon-control"
          aria-label={muted ? ui.unmute : ui.mute}
          title={muted ? ui.unmute : ui.mute}
          onclick={() => {
            muted = !muted;
            setMuted(muted);
            if (!muted) playTileClick(3);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 9h4l5-5v16l-5-5H3Z" /><path
              d={muted ? 'm16 9 6 6m0-6-6 6' : 'M16 8q4 4 0 8m3-11q7 7 0 14'}
            />
          </svg>
        </button>
        {#if canFullscreen}<button
            class="icon-control"
            aria-label={fullscreenLabel}
            aria-pressed={fullscreen}
            aria-keyshortcuts="F"
            title={`${fullscreenLabel} (F)`}
            onclick={toggleFullscreen}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d={fullscreen
                  ? 'M3 8h5V3m8 0v5h5m0 8h-5v5m-8 0v-5H3'
                  : 'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5'}
              />
            </svg>
          </button>{/if}
        <button
          class="icon-control"
          aria-label={vi ? 'In đề' : 'Print puzzle'}
          title={vi ? 'In đề' : 'Print puzzle'}
          onclick={() => window.print()}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1" />
          </svg>
        </button>
      </div>
    </div>
    <div class="paper-title">
      <h2>{name} · {size}×{size}</h2>
      {dateLabel} · {levelName[difficulty]}
    </div>
    {#if paused}
      <div class="paused">
        <h2>{vi ? 'Đã tạm dừng' : 'Game paused'}</h2>
        <button class="primary" onclick={() => (paused = false)}>{vi ? 'Tiếp tục' : 'Resume'}</button>
      </div>
    {/if}
    <div class={['play', { pausedBoard: paused }]}>
      <div class="grid-area">
        <div class="caption no-print">
          <span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="5" width="18" height="16" rx="3" /><path
                d="M7 3v4m10-4v4M3 10h18M7 15h3m4 0h3"
              />
            </svg><time datetime={date}>{dateLabel}</time>
          </span>
          {#if !relaxed && !mini}<b
              role="timer"
              aria-label={vi ? 'Thời gian lượt chơi' : 'Session time'}
            >
              {clockText}
            </b>{/if}
          <span>{vi ? 'Đã điền' : 'Filled'} <b>{filled} / {target}</b></span>
        </div>
        <SudokuBoard
          bind:this={board}
          {name}
          {vi}
          {jigsaw}
          {ready}
          {complete}
          {puzzle}
          cages={puzzle.cages}
          {cursor}
          {cells}
          {notes}
          {errors}
          {select}
        />
        {#if size === 9}<p class="scroll-hint no-print">
            {vi ? 'Vuốt ngang để xem toàn bộ bảng.' : 'Swipe sideways to see the whole grid.'}
          </p>{/if}
        {#if cage}
          <details class="helper no-print">
            <summary>
              <span>{vi ? 'Gợi ý tổng nhóm' : 'Cage Sum Helper'}</span>
              <strong>Σ {cage.sum} · {cage.cells.length} {vi ? 'ô' : 'cells'}</strong>
            </summary>
            <p>
              {vi
                ? 'Các tổ hợp phù hợp với số đã điền trong nhóm:'
                : 'Combinations that fit the digits in this cage:'}
            </p>
            <div class="combos">
              {#each compatible as combo}<b>{combo.join(' + ')} = {cage.sum}</b>{:else}<span>
                  {vi ? 'Hãy xem lại số đã điền.' : 'Check the digits in this cage.'}
                </span>{/each}
            </div>
          </details>
        {/if}
      </div>
      <div class="panel no-print">
        <div class="choices" role="group" aria-label={vi ? 'Nhịp chơi' : 'Pace'}>
          <button aria-pressed={relaxed} onclick={() => pace(true)}>
            {vi ? 'Thư giãn' : 'Relaxed'}
          </button>
          <button aria-pressed={!relaxed} onclick={() => pace(false)}>
            {vi ? 'Thử thách' : 'Challenge'}
          </button>
        </div>
        <p role="status" aria-live="polite" class={{ complete }}>
          {#if complete}{vi
              ? `✓ Đã giải đúng cả bảng! ${target} điểm.`
              : `✓ Puzzle complete! ${target} points.`}{:else}{message || prompt}{/if}
        </p>
        {#if complete}
          <button class="primary" onclick={() => request({ mode: 'unlimited', level })}>
            {vi ? 'Chơi đề mới' : 'Play another puzzle'} →
          </button>
        {:else}
          <div class={['pad', { mini }]}>
            {#each puzzle.digits as digit}
              <button
                class="number"
                disabled={!ready || !!puzzle.givens[cursor] || (pencil && !!cells[cursor])}
                aria-pressed={pencil ? notes[cursor]?.includes(digit) : undefined}
                onclick={() => enter(digit)}
              >
                {digit}
              </button>
            {/each}
          </div>
          <div class="tools">
            <button
              class="secondary"
              aria-keyshortcuts="N"
              aria-pressed={pencil}
              onclick={() => {
                pencil = !pencil;
                message = '';
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4" />
              </svg>{vi ? 'Ghi chú' : 'Notes'}{pencil ? ' ✓' : ''}
            </button>
            <button class="secondary" disabled={!moves.past.length} onclick={() => step('undo')}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 5 3 11l6 6M3 11h11a7 7 0 0 1 7 7" />
              </svg>{vi ? 'Hoàn tác' : 'Undo'}
            </button>
            <button class="secondary" disabled={!moves.future.length} onclick={() => step('redo')}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m15 5 6 6-6 6m6-6H10a7 7 0 0 0-7 7" />
              </svg>{vi ? 'Làm lại' : 'Redo'}
            </button>
            <button
              class="secondary"
              disabled={!!puzzle.givens[cursor] || (!cells[cursor] && !notes[cursor])}
              onclick={() => enter('')}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 5h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-7-7zM12 9l6 6m0-6-6 6" />
              </svg>{vi ? 'Xóa' : 'Erase'}
            </button>
            <button class="secondary" disabled={!ready} onclick={reveal}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 17c0-3-4-3-4-8a7 7 0 0 1 14 0c0 5-4 5-4 8zm1 4h4" />
              </svg>{vi ? 'Gợi ý' : 'Hint'}
            </button>
            <button class="primary" disabled={!ready} onclick={check}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" />
              </svg>{vi ? 'Kiểm tra' : 'Check'}
            </button>
          </div>
          <label>
            <input type="checkbox" bind:checked={autoCheck} onchange={() => (marked = [])} />{vi
              ? 'Tự đánh dấu lỗi'
              : 'Highlight mistakes'}
          </label>
        {/if}
        {#if !persistent}<small role="alert">
            {vi ? 'Trình duyệt không lưu được ván này.' : 'This browser cannot save the board.'}
          </small>{/if}
      </div>
    </div>
    <div class="footer no-print">
      <button class="text-link" onclick={() => request({ mode, level, reset: true })}>
        {vi ? 'Chơi lại từ đầu' : 'Reset'}
      </button>
      {#if !complete}<button class="text-link" onclick={() => (paused = !paused)}>
          {paused ? (vi ? 'Tiếp tục' : 'Resume') : vi ? 'Tạm dừng' : 'Pause'}
        </button>{/if}
      <button class="text-link" onclick={() => request({ mode: 'unlimited', level })}>
        {vi ? 'Đề khác' : 'Another puzzle'} →
      </button>
    </div>
    <dialog bind:this={dialog} aria-label={vi ? 'Đổi đề' : 'Change puzzle'}>
      <p>
        {vi
          ? 'Bạn muốn bỏ các số và ghi chú của ván này?'
          : 'Discard your entries and notes on this board?'}
      </p>
      <div>
        <button class="secondary" onclick={() => dialog?.close()}>{vi ? 'Hủy' : 'Cancel'}</button><button
          class="primary"
          onclick={() => {
            dialog?.close();
            if (pending) open(pending);
          }}
        >
          {vi ? 'Tiếp tục' : 'Continue'}
        </button>
      </div>
    </dialog>
  {/if}
</section>

<style>
  .sudoku {
    container-type: inline-size;
    width: min(100%, 964px);
    margin: auto;
    padding: clamp(12px, 2.5vw, 28px);
    font-variant-numeric: tabular-nums;
  }
  .sudoku[aria-busy='true'] {
    visibility: hidden;
    min-height: clamp(570px, calc(54vw + 202px), 786px);
  }
  @media (max-width: 880px) {
    .sudoku[aria-busy='true'] {
      min-height: calc(620px + min(100vw, 525px));
    }
  }
  .sudoku:fullscreen {
    background: var(--bg-surface);
    width: 100%;
    border: none;
    border-radius: 0;
    overflow: auto;
    padding-inline: max(12px, calc((100vw - 930px) / 2));
  }
  .toolbar,
  .actions,
  .choices,
  .caption,
  .caption span,
  .footer,
  dialog div,
  .combos,
  summary,
  label {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .toolbar {
    padding-bottom: 18px;
    border-bottom: 1px solid var(--edge);
    gap: 10px 16px;
  }
  .actions {
    margin-inline-start: auto;
  }
  .choices {
    background: var(--bg-subtle);
    padding: 4px;
    border-radius: 14px;
  }
  .choices button,
  select {
    flex: 1 0 auto;
    font-size: 0.95rem;
    color: var(--ink-muted);
    font-weight: 700;
    border: 1px solid transparent;
    border-radius: 11px;
    padding: 7px 14px;
  }
  select {
    flex: 0 1 auto;
    color: var(--ink-primary);
    border-color: var(--border);
    background: var(--bg-surface);
    min-height: 46px;
  }
  .choices [aria-pressed='true'] {
    color: var(--accent);
    box-shadow: var(--shadow);
    background: var(--bg-surface);
    border-color: var(--edge);
  }
  :global(html[data-senior-mode='true']) .choices [aria-pressed='true'],
  button.secondary[aria-pressed='true'],
  .pad [aria-pressed='true'] {
    background: var(--accent);
    color: white;
  }
  svg {
    width: 21px;
    height: 21px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.9;
    stroke-linecap: round;
    stroke-linejoin: round;
    flex: none;
  }
  .play {
    display: grid;
    grid-template-columns: minmax(454px, 1.38fr) minmax(260px, 1fr);
    gap: clamp(24px, 5cqi, 52px);
    align-items: start;
    margin: 20px auto;
  }
  .grid-area {
    min-width: 0;
  }
  .caption,
  .footer,
  summary {
    justify-content: space-between;
  }
  .caption {
    font-size: 0.93rem;
    color: var(--ink-muted);
    font-weight: 650;
    margin-bottom: 12px;
  }
  .caption svg,
  .caption b {
    color: var(--accent);
  }
  .panel,
  .paused {
    display: grid;
    gap: 12px;
    min-width: 0;
  }
  .paused {
    min-height: 428px;
    place-content: center;
  }
  .panel [role='status'] {
    min-height: 3em;
    display: grid;
    align-content: center;
    color: var(--ink-secondary);
    font-weight: 650;
    line-height: 1.5;
    text-align: center;
  }
  .panel [role='status'].complete {
    color: var(--success);
    font-size: 1.3rem;
  }
  .pad,
  .tools {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 9px;
  }
  .mini {
    grid-template-columns: repeat(2, 1fr);
  }
  .number {
    min-height: 54px;
    background: var(--accent-soft);
    color: var(--accent-hover);
    font-size: 1.45rem;
    font-weight: 750;
    box-shadow: 0 2px 0 var(--border);
    border-radius: 12px;
  }
  .number:hover:not(:disabled) {
    background: var(--accent);
    color: white;
  }
  .number:active:not(:disabled) {
    box-shadow: none;
    transform: translateY(2px);
  }
  .mini .number {
    min-height: 68px;
    font-size: 1.7rem;
  }
  .tools button {
    flex-direction: column;
    gap: 4px;
    font-size: 0.91rem;
    padding: 8px 1px;
  }
  label {
    min-height: 44px;
    cursor: pointer;
    color: var(--ink-secondary);
    font-size: 0.94rem;
    font-weight: 640;
  }
  input {
    accent-color: var(--accent);
    width: 21px;
    height: 21px;
  }
  .footer {
    border-top: 1px solid var(--edge);
    padding-top: 12px;
    font-size: 0.95rem;
  }
  .footer button:first-child {
    color: var(--ink-muted);
  }
  .helper {
    margin-top: 15px;
  }
  summary {
    padding: 8px 13px;
    color: var(--accent);
    font-weight: 700;
    border-radius: 11px;
    background: var(--panel);
  }
  summary span::before {
    content: '+ ';
  }
  details[open] summary span::before {
    content: '− ';
  }
  .helper p {
    font-size: 0.9rem;
    margin: 10px 0;
  }
  .combos b {
    border: 1px solid var(--edge);
    padding: 4px 10px;
    border-radius: 9px;
    font-size: 0.86rem;
  }
  dialog {
    width: min(90vw, 395px);
    margin: auto;
    padding: 24px;
    border-radius: 18px;
    background: var(--bg-surface);
    color: var(--ink-primary);
    font-weight: 700;
  }
  dialog::backdrop {
    background: #0f172a85;
  }
  dialog div {
    justify-content: flex-end;
    margin-top: 20px;
  }
  .scroll-hint,
  .paper-title,
  .pausedBoard {
    display: none;
  }
  @container (max-width:765px) {
    .play,
    .toolbar,
    .footer {
      max-width: 525px;
    }
    .play {
      grid-template-columns: minmax(0, 1fr);
      gap: 16px;
      margin-block: 14px;
    }
    .toolbar,
    .footer {
      margin-inline: auto;
      justify-content: space-between;
      gap: 8px;
    }
    .toolbar .choices {
      flex: 1 0 100%;
    }
    .toolbar select {
      flex: auto;
      font-size: 0.88rem;
      padding-inline: 5px;
    }
    .actions {
      gap: 8px;
    }
    .panel {
      gap: 9px;
    }
    .panel [role='status'] {
      min-height: 1.5em;
    }
    .number {
      min-height: 48px;
    }
    .mini {
      grid-template-columns: repeat(4, 1fr);
    }
    .footer {
      justify-content: space-evenly;
      font-size: 0.88rem;
    }
  }
  @container (max-width:453px) {
    .scroll-hint {
      display: block;
      text-align: center;
      font-size: 0.8rem;
      color: var(--ink-muted);
      margin-top: 5px;
    }
  }
  @container (max-width:300px) {
    .toolbar select {
      flex-basis: 100%;
    }
    .actions {
      margin: auto;
    }
    .tools {
      grid-template-columns: 1fr 1fr;
    }
    .choices button {
      padding-inline: 6px;
    }
  }
  @media print {
    :global(body:has(.sudoku) main > :not(.play-area)),
    :global(body:has(.sudoku) .play-area > :not(#play)),
    .paused {
      display: none !important;
    }
    .sudoku {
      border: none;
      container-type: normal;
      padding: 0;
    }
    .paper-title {
      display: block;
      text-align: center;
    }
    .play {
      display: block;
      max-width: none;
    }
  }
</style>
