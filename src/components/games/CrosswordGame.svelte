<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { createActiveTimer } from '../../lib/game/runtime';
  import { getTodayDateString, localMidnightDelay } from '../../lib/game/prng';
  import {
    savePuzzleState,
    getPuzzleSave,
    clearPuzzleSave,
    getGameStats,
    recordGameScore,
    getMuted,
    setMuted,
    getSeniorMode,
    progressIsPersistent,
  } from '../../lib/game/storage';
  import { playSuccessChime, playSoftError, playTileClick } from '../../lib/game/audio';
  import {
    dailyIndex,
    prepareCrossword,
    initialPosition,
    normalizeAnswer,
    progress,
    canResume,
    selectSquare,
    toggleDirection,
    entryAt,
    jumpClue,
    erase,
    arrow,
    reveal,
    typeLetters,
    directions,
    type Entry,
    type CrosswordPuzzle,
    type Position,
  } from '../../lib/game/crossword';
  import { COMMON_UI } from '../../lib/i18n/ui';

  interface Props {
    puzzles: CrosswordPuzzle[];
    legacySlug: string;
    name: string;
  }
  let { puzzles, legacySlug, name }: Props = $props();
  const locale = $derived(puzzles[0].locale),
    style = $derived(puzzles[0].style),
    vi = $derived(locale === 'vi');
  const controls = $derived(COMMON_UI[locale].controls);
  const weekly = $derived(style === 'weekly-challenge');
  const dir = $derived(vi ? { across: 'Ngang', down: 'Dọc' } : { across: 'Across', down: 'Down' });
  const pick = $derived(weekly ? (vi ? 'Đề tuần này' : 'This week') : vi ? 'Đề hôm nay' : 'Daily pick');
  let archive = $state.raw<CrosswordPuzzle>();
  const options = $derived(archive ? [...puzzles, archive] : puzzles);
  let slot = $state(0),
    today = $state(''),
    date = $state(''),
    seed = $state(0);
  const featured = $derived(today ? dailyIndex(style, today, puzzles.length) : 0);
  const puzzle = $derived(prepareCrossword(options[slot]));
  const old = $derived(slot >= puzzles.length);
  let position = $state.raw<Position>({ cells: [], cursor: 0, direction: 'across' });
  const active = $derived(entryAt(puzzle, position.cursor, position.direction));
  const result = $derived(progress(puzzle, position.cells));
  let marked = $state.raw<number[]>([]),
    explained = $state(''),
    status = $state(''),
    checkedWords = $state.raw<string[]>([]);
  let relaxed = $state(true),
    autoCheck = $state(false),
    paused = $state(false),
    hideTimer = $state(false);
  let muted = $state(false),
    full = $state(false),
    canFull = $state(false),
    trophy = $state(false),
    persistent = $state(true);
  let offset = 0,
    seconds = $state(0);
  const timer = createActiveTimer();
  const formatted = $derived(
    `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`,
  );
  const ready = $derived(Boolean(date));
  const wrong = $derived(relaxed && autoCheck ? result.errors : marked);
  const rows = $derived(
    puzzle.grid.map((row, y) =>
      [...row].map((v, x) => ({ i: y * puzzle.width + x, blocked: v === '#' })),
    ),
  );
  const groups = $derived(
    directions.map((direction) => ({
      direction,
      entries: puzzle.entries.filter((e) => e.direction === direction),
    })),
  );
  const enumeration = (e: Entry) =>
    (e.displayAnswer ?? e.answer)
      .trim()
      .split(/\s+/)
      .map((part) => normalizeAnswer(part).length)
      .filter(Boolean)
      .join(',');
  const clueId = (e: Entry) => `${e.direction}-${e.number}`;
  const solved = (e: Entry) =>
    (result.complete || (relaxed && autoCheck) || checkedWords.includes(clueId(e))) &&
    e.cells.every((i) => position.cells[i] === puzzle.solution[i]);
  const fullLabel = $derived(full ? controls.exitFullscreen : controls.fullscreen);
  const pauseLabel = $derived(paused ? (vi ? 'Tiếp tục' : 'Resume') : vi ? 'Tạm dừng' : 'Pause');
  const timerLabel = $derived(
    hideTimer ? (vi ? 'Hiện giờ' : 'Show timer') : vi ? 'Ẩn giờ' : 'Hide timer',
  );
  const printLabel = $derived(vi ? 'In ô chữ' : 'Print Crossword');
  const clearLabel = $derived(vi ? 'Xóa bảng' : 'Clear Grid');
  let root: HTMLElement, dialog: HTMLDialogElement;
  let grid = $state<HTMLDivElement>(),
    list = $state<HTMLDivElement>(),
    mobile = $state<HTMLInputElement>();
  let outside = $state<HTMLButtonElement>();
  let shiftAlone = false;
  const label = (e: Entry) => `${e.number} ${dir[e.direction]}`;
  const cellLabel = (i: number) =>
    [
      vi
        ? `Hàng ${Math.floor(i / puzzle.width) + 1}, cột ${(i % puzzle.width) + 1}`
        : `Row ${Math.floor(i / puzzle.width) + 1}, column ${(i % puzzle.width) + 1}`,
      position.cells[i] || (vi ? 'trống' : 'blank'),
      puzzle.crossings[i].map(label).join(', '),
      wrong.includes(i) ? (vi ? 'cần sửa' : 'incorrect') : '',
    ]
      .filter(Boolean)
      .join(', ');
  function elapsed() {
    return offset + Math.floor(timer.getElapsedSec());
  }
  function save(force = false) {
    if (!ready || result.complete) return;
    seconds = elapsed();
    if (!result.filled && !seconds && !force && !getPuzzleSave(puzzle.id)) return;
    savePuzzleState(puzzle.id, {
      kind: 'crossword',
      date,
      seed,
      ...position,
      elapsedSeconds: seconds,
      savedAt: Date.now(),
      relaxed,
      autoCheck,
      hideTimer,
      paused,
    });
    persistent = progressIsPersistent();
  }
  function syncTimer() {
    if (!ready || relaxed || paused || result.complete || dialog?.open) timer.pause();
    else timer.start();
    seconds = elapsed();
  }
  function open(index: number, reset = false) {
    if (!options[index]) return;
    if (ready && !reset) save();
    timer.reset();
    slot = index;
    date = today;
    seed = slot + 1;
    const saved = getPuzzleSave(puzzle.id);
    offset = seconds = 0;
    paused = false;
    hideTimer = false;
    marked = [];
    status = explained = '';
    position = initialPosition(puzzle);
    if (saved?.kind === 'crossword' && !reset) {
      const resumed = {
        cursor: saved.cursor,
        cells: saved.cells,
        direction: saved.direction ?? 'across',
      };
      if (canResume(puzzle, resumed)) {
        position = selectSquare(puzzle, resumed, resumed.cursor);
        offset = saved.elapsedSeconds ?? 0;
        date = saved.date;
        seed = saved.seed;
        relaxed = getSeniorMode() || (saved.relaxed ?? true);
        autoCheck = relaxed && (saved.autoCheck ?? false);
        paused = saved.paused ?? false;
        hideTimer = saved.hideTimer ?? false;
        status = vi ? 'Đã mở lại ván đang chơi.' : 'Saved puzzle resumed.';
      }
    }
    if (reset) {
      clearPuzzleSave(puzzle.id);
      if (old && saved) {
        seed = saved.seed;
        date = saved.date;
        save(true);
      }
    }
    syncTimer();
    checkedWords = [];
    void tick().then(() => highlight());
  }
  function switchTo(index: number) {
    if (index === slot) return;
    open(index);
    save(true);
    // A progress deep link should not override the next explicitly chosen board on reload.
    const url = new URL(location.href);
    if (url.searchParams.has('edition')) {
      url.searchParams.delete('edition');
      history.replaceState(history.state, '', url);
    }
  }
  onMount(() => {
    let disposed = false,
      midnight: ReturnType<typeof setTimeout>;
    function localDate() {
      today = getTodayDateString();
      midnight = setTimeout(localDate, localMidnightDelay() + 100);
    }
    localDate();
    muted = getMuted();
    trophy = !!getGameStats('weekly-challenge')?.trophy;
    canFull =
      document.fullscreenEnabled &&
      typeof root.requestFullscreen === 'function' &&
      typeof document.exitFullscreen === 'function';
    async function load() {
      const legacy = getPuzzleSave(`${legacySlug}-${locale}`);
      if (legacy?.kind === 'crossword') {
        // Old saves only store a seed. Decode them on demand, never bundle that word bank with new grids.
        try {
          const { readArchive } = await import('../../lib/game/crossword-archive');
          if (disposed) return;
          const prior = readArchive(legacySlug, locale, legacy.seed, style);
          if (
            canResume(prepareCrossword(prior), {
              cells: legacy.cells,
              cursor: legacy.cursor,
              direction: legacy.direction ?? 'across',
            })
          )
            archive = prior;
        } catch {
          /* Keep incompatible saves intact; the new pack is still playable. */
        }
      }
      if (disposed) return;
      const wanted = new URLSearchParams(location.search).get('edition');
      const linked = options.findIndex(
        (_, i) => wanted === (i >= puzzles.length ? 'archive' : String(i + 1)),
      );
      const recent = options
        .map((option, index) => ({ index, saved: getPuzzleSave(option.id) }))
        .map(({ index, saved }) => ({
          index,
          stamp: saved?.kind === 'crossword' ? (saved.savedAt ?? -1) : -1,
        }))
        .filter((i) => i.stamp >= 0)
        .sort((a, b) => b.stamp - a.stamp)[0];
      open(linked >= 0 ? linked : (recent?.index ?? featured));
    }
    void load();
    const id = setInterval(() => {
      if (!ready || relaxed || paused || result.complete || document.hidden) return;
      const now = elapsed();
      if (now !== seconds) {
        seconds = now;
        if (seconds % 5 === 0) save();
      }
    }, 250);
    const fullscreen = () => {
      full = document.fullscreenElement === root;
    };
    const senior = (e: WindowEventMap['senior-mode-change']) => {
      if (e.detail.enabled) pace(true);
    };
    const hidden = () => {
      if (document.hidden) {
        shiftAlone = false;
        save();
      }
    };
    const printing = () => {
      timer.pause();
      save();
    };
    window.addEventListener('beforeprint', printing);
    window.addEventListener('afterprint', syncTimer);
    const flush = () => save();
    const audio = () => {
      muted = getMuted();
    };
    document.addEventListener('fullscreenchange', fullscreen);
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', flush);
    window.addEventListener('storage', audio);
    window.addEventListener('senior-mode-change', senior);
    return () => {
      disposed = true;
      clearInterval(id);
      clearTimeout(midnight);
      save();
      timer.pause();
      document.removeEventListener('fullscreenchange', fullscreen);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('beforeprint', printing);
      window.removeEventListener('afterprint', syncTimer);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('storage', audio);
      window.removeEventListener('senior-mode-change', senior);
    };
  });
  function pace(toRelaxed: boolean) {
    relaxed = toRelaxed;
    autoCheck = false;
    hideTimer = false;
    marked = [];
    status = '';
    syncTimer();
    save();
  }
  function pause() {
    if (result.complete) return;
    paused = !paused;
    syncTimer();
    save(true);
    if (!paused) highlight();
  }
  async function fullscreen() {
    if (!canFull) return;
    try {
      if (document.fullscreenElement === root) await document.exitFullscreen();
      else if (!document.fullscreenElement) await root.requestFullscreen();
    } catch {
      status = vi
        ? 'Trình duyệt không cho bật toàn màn hình.'
        : 'Fullscreen is unavailable in this browser.';
    }
  }
  function globalKey(e: KeyboardEvent) {
    if (
      !ready ||
      dialog.open ||
      e.defaultPrevented ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.isComposing ||
      e.repeat
    )
      return;
    const el = e.target;
    if (
      !(el instanceof HTMLElement) ||
      (el !== document.body && !root.contains(el)) ||
      el.closest('select,textarea')
    )
      return;
    if (e.key.toLowerCase() === 'f' && (!el.closest('input,[role=grid]') || e.shiftKey)) {
      e.preventDefault();
      void fullscreen();
    } else if (e.key === 'Escape' && !full && !result.complete) {
      e.preventDefault();
      pause();
    }
  }
  function highlight() {
    void tick().then(() => {
      if (!active || !list) return;
      const row = list.querySelector<HTMLButtonElement>(`[data-clue="${clueId(active)}"]`);
      const panel = row?.parentElement;
      if (!row || !panel) return;
      const y = row.getBoundingClientRect().top - panel.getBoundingClientRect().top;
      if (y < 0 || y + row.offsetHeight > panel.clientHeight)
        panel.scrollTop += y - panel.clientHeight / 3;
    });
  }
  function focus() {
    if (document.activeElement === mobile) return;
    grid
      ?.querySelector<HTMLButtonElement>(`[data-cell="${position.cursor}"]`)
      ?.focus({ preventScroll: true });
  }
  function navigate(next: Position, focusGrid = true) {
    if (!ready || paused) return;
    const last = active;
    position = next;
    status = '';
    if (last !== active) {
      explained = '';
      highlight();
    }
    if (focusGrid) focus();
    save();
  }
  let lastSwitch = { index: -1, when: -Infinity };
  function pickCell(i: number, event: MouseEvent) {
    // A double tap on an already-active crossing must switch just once.
    if (position.cursor !== i) {
      lastSwitch.index = -1;
      navigate(selectSquare(puzzle, position, i));
    } else if (!event.detail || lastSwitch.index !== i || event.timeStamp - lastSwitch.when > 340) {
      lastSwitch = { index: i, when: event.timeStamp };
      navigate(toggleDirection(puzzle, position));
    }
  }
  function pickClue(e: Entry) {
    navigate(selectSquare(puzzle, position, e.cells[0], e.direction));
  }
  function cycle(delta: number) {
    navigate(jumpClue(puzzle, position, delta));
  }
  function update(next: Position, notice = '') {
    if (paused || result.complete || next === position) return;
    const before = position;
    checkedWords = checkedWords.filter((id) =>
      puzzle.entries
        .find((e) => clueId(e) === id)
        ?.cells.every((i) => before.cells[i] === next.cells[i]),
    );
    marked = marked.filter((i) => before.cells[i] === next.cells[i]);
    position = next;
    status = notice;
    explained = '';
    if (result.complete) {
      syncTimer();
      clearPuzzleSave(puzzle.id);
      const record = recordGameScore(old ? legacySlug : style, puzzle.clues.length);
      if (record.trophy) trophy = true;
      persistent = progressIsPersistent();
      playSuccessChime();
    } else {
      if (!notice && result.filled === result.total)
        status = vi ? 'Bảng đã điền kín. Hãy kiểm tra lại.' : 'All squares filled. Check your entries.';
      playTileClick(position.cursor);
      save(true);
    }
    highlight();
    focus();
  }
  function check(word: boolean) {
    const scope = word ? active.cells : [position.cursor];
    const errors = scope.filter((i) => result.errors.includes(i));
    const blanks = scope.filter((i) => !position.cells[i]);
    marked = [...marked.filter((i) => !scope.includes(i)), ...errors];
    if (errors.length) {
      playSoftError();
      status = vi ? `Cần sửa ${errors.length} ô có dấu ×.` : `Review ${errors.length} marked ×.`;
    } else if (blanks.length)
      status = vi ? `Còn ${blanks.length} ô trống.` : `Empty squares: ${blanks.length}.`;
    else {
      status = vi ? '✓ Chính xác!' : '✓ Correct!';
      if (word) checkedWords = [...new Set([...checkedWords, clueId(active)])];
    }
    focus();
  }
  function show(word: boolean) {
    const answer = word ? (active.displayAnswer ?? active.answer) : puzzle.solution[position.cursor];
    update(reveal(puzzle, position, word), `${vi ? 'Đã mở' : 'Revealed'}: ${answer}`);
    if (word) checkedWords = [...new Set([...checkedWords, clueId(active)])];
  }
  function keydown(e: KeyboardEvent) {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || paused) return;
    const key = e.key;
    if (key === 'Shift') {
      if (!e.repeat) shiftAlone = true;
      return;
    }
    shiftAlone = false;
    if (key === 'Escape' && !full) {
      outside?.focus();
    } else if (key === 'Tab' || key === 'Enter') {
      // At the ends, allow Tab to leave the grid rather than trapping keyboard users.
      if (key === 'Tab' && active === puzzle.entries[e.shiftKey ? 0 : puzzle.entries.length - 1]) return;
      cycle(e.shiftKey ? -1 : 1);
    } else if (key === ' ') navigate(toggleDirection(puzzle, position));
    else if (key.startsWith('Arrow')) navigate(arrow(puzzle, position, key));
    else if (key === 'Backspace' || key === 'Delete')
      update(erase(puzzle, position, key === 'Backspace'));
    else if (e.shiftKey && key.toLowerCase() === 'f') return;
    else if (e.target !== mobile && key.length === 1) update(typeLetters(puzzle, position, key));
    else return;
    e.preventDefault();
  }
  function keyup(e: KeyboardEvent) {
    if (e.key === 'Shift' && shiftAlone && !e.ctrlKey && !e.altKey && !e.metaKey)
      navigate(toggleDirection(puzzle, position));
    shiftAlone = false;
  }
  function readInput(e: Event & { currentTarget: HTMLInputElement }) {
    if (e instanceof InputEvent && e.isComposing) return;
    // The native field commits text *only* on input. Unlike grid buttons, it
    // already receives a native input event after paste, autofill and IME entry.
    const field = e.currentTarget;
    const deleting = e instanceof InputEvent && e.inputType?.startsWith('delete');
    const text = e instanceof InputEvent && e.data ? e.data : field.value;
    if (deleting || text.length <= 1) field.value = '';
    else field.select(); // Let the next keystroke replace the whole committed phrase.
    update(deleting ? erase(puzzle, position) : typeLetters(puzzle, position, text));
  }
  function paste(e: ClipboardEvent) {
    const text = e.clipboardData?.getData('text');
    if (text) {
      e.preventDefault();
      update(typeLetters(puzzle, position, text));
    }
  }
</script>

<svelte:window onkeydown={globalKey} />
{#snippet icon(path: string)}<svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d={path} />
  </svg>{/snippet}
{#snippet trophyBadge()}
  <span class="trophy">
    {@render icon('M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 6 5 6M18 5h4q0 6-5 6M12 15v5m-4 1h8')}{vi
      ? 'Cúp thử thách tuần'
      : 'Weekly trophy'}
  </span>
{/snippet}
<section class="crossword frame" bind:this={root} aria-label={name} aria-busy={!ready}>
  {#if ready}
    <div class="toolbar no-print">
      <label class="picker">
        <span class="eyebrow">{vi ? 'Chọn đề' : 'Puzzle'}</span>
        <select
          aria-label={vi ? 'Chọn đề' : 'Choose puzzle'}
          value={String(slot)}
          onchange={(e) => switchTo(Number(e.currentTarget.value))}
        >
          {#each options as item, i}<option value={String(i)}>
              {i === featured ? `★ ${pick} · ` : i < puzzles.length ? `${i + 1} · ` : ''}{item.title}
            </option>{/each}
        </select>
      </label>
      <div class="switch" role="group" aria-label={vi ? 'Nhịp chơi' : 'Pace'}>
        <button aria-pressed={relaxed} onclick={() => pace(true)}>{vi ? 'Thư giãn' : 'Relaxed'}</button>
        <button aria-pressed={!relaxed} onclick={() => pace(false)}>
          {vi ? 'Thử thách' : 'Challenge'}
        </button>
      </div>
      <div class="actions">
        <button
          class="icon-control"
          aria-label={muted ? controls.unmute : controls.mute}
          title={muted ? controls.unmute : controls.mute}
          onclick={() => {
            muted = !muted;
            setMuted(muted);
            if (!muted) playTileClick(1);
          }}
        >
          {@render icon(
            muted
              ? 'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6'
              : 'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q7 7 0 14',
          )}
        </button>
        <button
          class="icon-control"
          aria-label={printLabel}
          title={printLabel}
          onclick={() => window.print()}
        >
          {@render icon('M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1')}
        </button>
        {#if canFull}<button
            class="icon-control"
            aria-keyshortcuts="F Shift+F"
            aria-label={fullLabel}
            title={`${fullLabel} (F)`}
            aria-pressed={full}
            onclick={fullscreen}
          >
            {@render icon(
              full ? 'M3 8h5V3m8 0v5h5m0 8h-5v5m-8 0v-5H3' : 'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5',
            )}
          </button>{/if}
      </div>
    </div>
    <div class="info no-print">
      <div class="counter">
        <span>{vi ? 'Đã điền' : 'Filled'} <b>{result.filled} / {result.total}</b></span><progress
          value={result.filled}
          max={result.total}
          aria-label={vi ? 'Số ô đã điền' : 'Squares filled'}
        ></progress>
      </div>
      {#if featured !== slot}<button class="text-link" onclick={() => switchTo(featured)}>
          ★ {pick}
        </button>{/if}
      {#if weekly && trophy}{@render trophyBadge()}{/if}
      {#if !result.complete}
        {#if relaxed}
          <label class="auto">
            <input
              type="checkbox"
              bind:checked={autoCheck}
              onchange={() => {
                marked = [];
                void tick().then(() => save());
              }}
            />
            {vi ? 'Tự kiểm tra' : 'Auto-check'}
          </label>
        {:else}
          {#if !hideTimer}<strong role="timer">{formatted}</strong>{/if}
          <button
            class="text-link"
            onclick={() => {
              hideTimer = !hideTimer;
              save(true);
            }}
          >
            {timerLabel}
          </button>
        {/if}
        <button class="text-link" onclick={pause}>
          {@render icon(paused ? 'M6 4l13 8-13 8Z' : 'M8 5v14m8-14v14')}{pauseLabel}
        </button>
      {:else if !relaxed && !hideTimer}<strong>{formatted}</strong>{/if}
    </div>
    {#if paused}
      <div class="paused no-print">
        <h2>{vi ? 'Đã tạm dừng' : 'Puzzle paused'}</h2>
        <button class="primary" onclick={pause}>{pauseLabel}</button>
      </div>
    {:else}
      {#if result.complete}
        <div class="win no-print" role="status">
          {@render icon('M4 12l5 5L20 6')}<strong>
            {vi ? 'Bạn đã giải đúng toàn bộ ô chữ!' : 'You solved the crossword!'}
          </strong>
          <span>{puzzle.clues.length} {vi ? 'từ chính xác' : 'words correct'}</span>
          <button class="text-link" onclick={() => switchTo((slot + 1) % puzzles.length)}>
            {vi ? 'Đề tiếp theo' : 'Next puzzle'} →
          </button>
        </div>
      {/if}
      <div class="layout no-print">
        <div class="left">
          <div class="strip">
            <button aria-label={vi ? 'Gợi ý trước' : 'Previous clue'} onclick={() => cycle(-1)}>
              {@render icon('m15 6-6 6 6 6')}
            </button>
            <div aria-live="polite" aria-atomic="true">
              <b>{label(active)}</b>
              {active.clue} <span>({enumeration(active)})</span>
            </div>
            <button aria-label={vi ? 'Gợi ý sau' : 'Next clue'} onclick={() => cycle(1)}>
              {@render icon('m9 6 6 6-6 6')}
            </button>
          </div>
          <div
            role="grid"
            aria-label={puzzle.title}
            bind:this={grid}
            class="grid"
            style:--w={puzzle.width}
            style:--h={puzzle.height}
          >
            {#each rows as row}
              <div role="row">
                {#each row as { i, blocked }}
                  {#if blocked}<div role="gridcell" aria-disabled="true" class="block"></div>
                  {:else}
                    <div role="gridcell" aria-selected={i === position.cursor}>
                      <button
                        data-cell={i}
                        aria-label={cellLabel(i)}
                        tabindex={i === position.cursor ? 0 : -1}
                        class={[
                          'square',
                          {
                            band: active.cells.includes(i),
                            chosen: i === position.cursor,
                            wrong: wrong.includes(i),
                          },
                        ]}
                        onclick={(event) => pickCell(i, event)}
                        onkeydown={keydown}
                        onkeyup={keyup}
                        onpaste={paste}
                      >
                        {#if puzzle.numbers.has(i)}<small>{puzzle.numbers.get(i)}</small>{/if}
                        {position.cells[i]}
                        {#if wrong.includes(i)}<span class="error-mark">×</span>{/if}
                      </button>
                    </div>
                  {/if}
                {/each}
              </div>
            {/each}
          </div>
          {#if !result.complete}
            <div class="mobile-entry">
              <button
                class="icon-control"
                aria-label={vi ? 'Đổi hướng' : 'Switch direction'}
                onclick={() => navigate(toggleDirection(puzzle, position), false)}
              >
                {@render icon('M3 6h16m-4-4 4 4-4 4M8 11v10m-4-4 4 4 4-4')}
              </button>
              <input
                bind:this={mobile}
                type="text"
                aria-label={vi ? 'Nhập chữ cái' : 'Type letters'}
                autocapitalize="characters"
                autocomplete="off"
                autocorrect="off"
                spellcheck={false}
                placeholder={vi ? 'Nhập chữ cái' : 'Type letters'}
                oninput={readInput}
                onkeydown={keydown}
                onkeyup={keyup}
                onblur={(event) => {
                  event.currentTarget.value = '';
                }}
              />
              <button
                class="icon-control"
                aria-label={vi ? 'Xóa chữ' : 'Backspace'}
                onclick={() => update(erase(puzzle, position))}
              >
                {@render icon('M9 5h12v14H9l-7-7zM12 9l6 6m0-6-6 6')}
              </button>
            </div>
          {/if}
          <div class="message" role="status">
            {#if solved(active)}<b>✓ {active.displayAnswer ?? active.answer}</b>{:else}{status ||
                (vi
                  ? 'Nhập không dấu, Đ → D. Chạm lại ô giao để đổi hướng.'
                  : 'Type to fill. Tap a crossing again to switch direction.')}{/if}
          </div>
          {#if active.explanation}
            {#if !solved(active)}<button
                class="text-link explain"
                aria-expanded={explained === clueId(active)}
                onclick={() => (explained = explained === clueId(active) ? '' : clueId(active))}
              >
                {vi ? 'Giải thích gợi ý' : 'Explain Clue'}
              </button>{/if}
            {#if solved(active) || explained === clueId(active)}<p class="explanation">
                <b>{active.displayAnswer ?? active.answer}</b> · {active.explanation}
              </p>{/if}
          {/if}
        </div>
        <div class="right">
          {#if puzzle.theme}<p class="theme">{vi ? 'Chủ đề' : 'Theme'}: <b>{puzzle.theme}</b></p>{/if}
          <div class="lists" bind:this={list}>
            {#each groups as group}
              <section class="group">
                <h2>{dir[group.direction]}</h2>
                <div class="scroll">
                  {#each group.entries as e}
                    <button
                      class="clue"
                      data-clue={clueId(e)}
                      aria-current={e === active ? 'true' : undefined}
                      onclick={() => pickClue(e)}
                    >
                      <b>{e.number}</b><span>
                        {e.clue} <em>({enumeration(e)})</em>
                        {#if solved(e)}<strong>
                            ✓ {e.displayAnswer ?? e.answer}
                          </strong>{#if e.explanation}<span class="breakdown">
                              {e.explanation}
                            </span>{/if}{/if}
                      </span>
                    </button>
                  {/each}
                </div>
              </section>
            {/each}
          </div>
          <div class="helpers">
            <button
              class="secondary"
              bind:this={outside}
              disabled={result.complete}
              onclick={() => check(false)}
            >
              {vi ? 'Kiểm tra chữ' : 'Check Letter'}
            </button>
            <button class="secondary" disabled={result.complete} onclick={() => check(true)}>
              {vi ? 'Kiểm tra từ' : 'Check Word'}
            </button>
            <button class="secondary" disabled={result.complete} onclick={() => show(false)}>
              {vi ? 'Mở chữ' : 'Reveal Letter'}
            </button>
            <button class="secondary" disabled={result.complete} onclick={() => show(true)}>
              {vi ? 'Mở từ' : 'Reveal Word'}
            </button>
          </div>
          <button
            class="text-link clear"
            onclick={() => {
              dialog.showModal();
              syncTimer();
            }}
          >
            {@render icon('M4 5v6h6M4 11a8 8 0 1 1 2 7')}{clearLabel}
          </button>
        </div>
      </div>
    {/if}
    {#if !persistent}<p role="alert" class="no-print">
        {vi ? 'Không thể lưu ván trong trình duyệt này.' : 'Your browser cannot save this puzzle.'}
      </p>{/if}
    <div class="print-sheet" aria-hidden="true">
      <h2>{name} · {puzzle.title}</h2>
      <div class="paper" style:--w={puzzle.width} style:--h={puzzle.height}>
        {#each rows.flat() as { i, blocked }}<span>
            {#if blocked}<svg viewBox="0 0 10 10">
                <rect width="10" height="10" fill="black" />
              </svg>{:else}{puzzle.numbers.get(i) ?? ''}{/if}
          </span>{/each}
      </div>
      <div class="paper-list">
        {#each groups as group}<h3>{dir[group.direction]}</h3>
          {#each group.entries as e}<p><b>{e.number}.</b> {e.clue} ({enumeration(e)})</p>{/each}{/each}
      </div>
    </div>
  {/if}
  <dialog aria-label={clearLabel} bind:this={dialog} onclose={syncTimer}>
    <p>
      {vi
        ? 'Xóa chữ và thời gian của riêng đề này?'
        : 'Clear the entries and timer on this puzzle only?'}
    </p>
    <div>
      <button class="secondary" onclick={() => dialog.close()}>{vi ? 'Hủy' : 'Cancel'}</button><button
        class="primary"
        onclick={() => {
          dialog.close();
          open(slot, true);
        }}
      >
        {clearLabel}
      </button>
    </div>
  </dialog>
</section>

<style>
  .crossword {
    container: crossword / inline-size;
    position: relative;
    max-width: 1000px;
    margin: auto;
    padding: clamp(12px, 2vw, 24px);
    font-variant-numeric: tabular-nums;
  }
  .crossword[aria-busy='true'] {
    min-height: 760px;
    visibility: hidden;
  }
  .crossword:fullscreen {
    background: var(--bg-surface);
    width: 100%;
    max-width: none;
    border: none;
    border-radius: 0;
    overflow: auto;
    padding-inline: max(14px, calc((100vw - 1050px) / 2));
  }
  .toolbar,
  .actions,
  .info,
  .switch,
  .counter,
  .auto,
  .win,
  dialog div,
  .mobile-entry,
  .trophy {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }
  .toolbar {
    gap: 12px;
    justify-content: space-between;
  }
  .picker {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 12px;
    min-width: 0;
    flex: 1;
  }
  select {
    min-width: 0;
    width: 100%;
    height: 48px;
    background: var(--bg-surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 0 10px;
    font-weight: 700;
    font-size: 0.94rem;
    text-overflow: ellipsis;
  }
  .switch {
    background: var(--bg-subtle);
    padding: 4px;
    border-radius: 13px;
  }
  .switch button {
    padding: 6px 13px;
    font-weight: 700;
    font-size: 0.93rem;
    border-radius: 10px;
    color: var(--ink-secondary);
    border: 1px solid transparent;
  }
  .switch [aria-pressed='true'] {
    background: var(--bg-surface);
    color: var(--accent);
    border-color: var(--edge);
    box-shadow: var(--shadow);
  }
  .info {
    margin: 12px 0;
    min-height: 46px;
    font-size: 0.91rem;
    gap: 8px 18px;
    color: var(--ink-secondary);
  }
  .counter {
    margin-right: auto;
    font-weight: 650;
    gap: 13px;
  }
  .counter b {
    color: var(--ink-primary);
  }
  progress {
    accent-color: var(--accent);
    width: 105px;
    height: 9px;
    border-radius: 9px;
    overflow: hidden;
  }
  progress::-webkit-progress-bar {
    background: var(--bg-subtle);
  }
  progress::-webkit-progress-value {
    background: var(--accent);
  }
  .auto {
    cursor: pointer;
    font-weight: 650;
    min-height: 44px;
  }
  .auto input {
    width: 20px;
    height: 20px;
    accent-color: var(--accent);
  }
  .info .text-link,
  .clear {
    min-height: 44px;
  }
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
    gap: clamp(18px, 2.5cqi, 30px);
    align-items: start;
  }
  .left,
  .right,
  .group,
  .scroll,
  .clue > span {
    min-width: 0;
  }
  .left {
    container-type: inline-size;
  }
  .strip {
    display: grid;
    grid-template-columns: 44px 1fr 44px;
    align-items: center;
    gap: 6px;
    background: var(--accent-soft);
    border-radius: 13px;
    font-weight: 650;
    min-height: 70px;
    margin-bottom: 14px;
    line-height: 1.5;
  }
  .strip b,
  .strip span {
    color: var(--accent-hover);
    white-space: nowrap;
  }
  .strip b {
    margin-right: 5px;
  }
  .strip button {
    display: grid;
    place-items: center;
    color: var(--accent);
    border-radius: 10px;
  }
  .strip button:hover {
    background: var(--bg-surface);
  }
  .grid,
  .paper {
    display: grid;
    grid-template-rows: repeat(var(--h), 1fr);
    aspect-ratio: var(--w) / var(--h);
    overflow: hidden;
    border: 2px solid var(--ink-primary);
    background: var(--ink-primary);
    gap: 1px;
  }
  .grid {
    border-radius: 6px;
    width: min(100%, calc(var(--w) * 78px));
    margin: auto;
  }
  [role='row'],
  .paper {
    display: grid;
    grid-template-columns: repeat(var(--w), minmax(0, 1fr));
    gap: 1px;
  }
  [role='gridcell'] {
    position: relative;
  }
  .square {
    position: absolute;
    inset: 0;
    height: 100%;
    width: 100%;
    min-width: 0;
    min-height: 0;
    background: var(--bg-surface);
    color: var(--ink-primary);
    font-size: clamp(13px, calc(49cqi / var(--w)), 2rem);
    line-height: 1;
    padding-top: 12%;
    font-weight: 750;
  }
  .square small,
  .error-mark {
    position: absolute;
    top: 5%;
    left: 6%;
    font-size: clamp(8px, calc(23cqi / var(--w)), 0.85rem);
    line-height: 1;
    font-weight: 750;
  }
  .error-mark {
    left: auto;
    right: 4%;
  }
  .band {
    background: #fff0ba;
  }
  .square:hover:not(.chosen) {
    background: var(--accent-soft);
  }
  .wrong:not(.chosen) {
    color: var(--danger);
    text-decoration: underline;
  }
  .chosen {
    background: var(--accent);
    color: white;
    box-shadow: inset 0 0 0 2px var(--accent-hover);
  }
  .square:focus-visible {
    outline: 2px dashed white;
    outline-offset: -4px;
    z-index: 1;
  }
  .message {
    font-size: 0.91rem;
    text-align: center;
    color: var(--ink-muted);
    padding-top: 10px;
    min-height: 2.6em;
  }
  .message b {
    color: var(--success);
  }
  .lists {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .group {
    background: var(--bg-surface);
    border: 1px solid var(--edge);
    border-radius: 13px;
    overflow: hidden;
  }
  .group h2 {
    font-size: 1.04rem;
    padding: 13px;
    background: var(--bg-subtle);
    border-bottom: 1px solid var(--edge);
  }
  .scroll {
    height: clamp(275px, 34cqi, 375px);
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }
  .clue {
    width: 100%;
    display: grid;
    grid-template-columns: 1.65em 1fr;
    text-align: left;
    align-items: start;
    line-height: 1.5;
    min-height: 46px;
    padding: 10px 8px;
    gap: 4px;
    border-bottom: 1px solid var(--edge);
    font-size: 0.91rem;
    color: var(--ink-secondary);
    overflow-wrap: anywhere;
  }
  .clue b {
    color: var(--ink-primary);
    text-align: center;
  }
  .clue:hover {
    background: var(--bg-subtle);
  }
  :global(html[data-senior-mode='true']) .clue {
    font-size: 1rem;
  }
  :global(html[data-senior-mode='true']) .switch [aria-pressed='true'] {
    color: white;
    background: var(--accent);
  }
  .clue:focus-visible {
    outline-offset: -3px;
  }
  .clue[aria-current] {
    background: #fff0ba;
    color: var(--ink-primary);
    font-weight: 700;
  }
  .clue[aria-current] b {
    text-decoration: underline;
    text-underline-offset: 0.22em;
  }
  .clue em {
    font-style: normal;
    color: var(--ink-muted);
  }
  .clue strong,
  .breakdown {
    display: block;
    margin-top: 4px;
  }
  .clue strong {
    color: var(--success);
  }
  .theme {
    font-size: 0.95rem;
    margin-bottom: 10px;
    color: var(--ink-secondary);
  }
  .helpers {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 9px;
    margin-top: 15px;
  }
  .helpers button {
    font-size: 0.94rem;
    padding: 8px;
    min-height: 46px;
  }
  .clear,
  .explain {
    margin: auto;
    display: flex;
  }
  .explanation,
  .win {
    background: var(--panel);
    border-radius: 12px;
    padding: 12px 16px;
  }
  .win {
    margin-bottom: 15px;
    color: var(--success);
    background: #e1faef;
  }
  .win button {
    margin-left: auto;
    min-height: 44px;
  }
  .trophy {
    color: #75400e;
    font-weight: 750;
    background: #ffefc3;
    border-radius: 11px;
    padding: 8px 12px;
  }
  .paused {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 20px;
    min-height: 430px;
  }
  .mobile-entry,
  .print-sheet {
    display: none;
  }
  dialog {
    background: var(--bg-surface);
    border-radius: 18px;
    padding: 24px;
    max-width: min(390px, 90vw);
    margin: auto;
    font-weight: 700;
  }
  dialog::backdrop {
    background: #0f172a77;
  }
  dialog div {
    margin-top: 18px;
    justify-content: flex-end;
  }
  @container crossword (max-width:920px) {
    .layout {
      grid-template-columns: minmax(0, 1fr);
      gap: 14px;
    }
    .layout,
    .info,
    .toolbar {
      max-width: 610px;
      margin-inline: auto;
    }
    .picker {
      flex: 1 0 100%;
    }
    .scroll {
      height: 220px;
    }
    .mobile-entry {
      display: flex;
      flex-wrap: nowrap;
      width: 100%;
      margin-top: 12px;
    }
    .mobile-entry input {
      width: 100%;
      min-width: 0;
      border: 1px solid var(--border);
      padding-inline: 12px;
      min-height: 46px;
      border-radius: 11px;
    }
    .mobile-entry button {
      width: 44px;
    }
  }
  @container crossword (max-width:455px) {
    .toolbar {
      gap: 8px;
    }
    .switch {
      flex: 1 0 100%;
    }
    .switch button {
      flex: 1;
    }
    .actions {
      margin: auto;
    }
    .info {
      gap: 0 12px;
      justify-content: space-between;
    }
    .counter {
      flex-basis: 100%;
    }
    .counter progress {
      flex: 1;
    }
    .strip {
      font-size: 0.93rem;
      gap: 2px;
    }
    .lists {
      gap: 8px;
    }
    .clue {
      font-size: 0.87rem;
      padding: 10px 5px;
      grid-template-columns: 1.3em 1fr;
    }
    .group h2 {
      font-size: 1rem;
      padding: 10px;
    }
  }
  /* Use the page gutters to fit thirteen 24px cells at a 390px viewport. */
  @media screen and (max-width: 480px) {
    .crossword:not(:fullscreen) {
      margin-inline: -10px;
    }
  }
  @media print {
    :global(body:has(.crossword) main > :not(.play-area)),
    :global(body:has(.crossword) .play-area > :not(#play)) {
      display: none !important;
    }
    .crossword {
      padding: 0;
      border: 0;
      container-type: normal;
      break-inside: auto;
    }
    .print-sheet {
      display: block;
    }
    .print-sheet h2 {
      text-align: center;
      font-size: 16pt;
    }
    .paper {
      width: min(calc(var(--w) * 11mm), 122mm);
      margin: 6mm auto;
      gap: 0;
      border: 1pt solid black;
    }
    .paper span {
      position: relative;
      border: 0.5pt solid black;
      font-size: 8pt;
      font-weight: 700;
      text-indent: 1mm;
      line-height: 1.35;
    }
    .paper svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }
    .paper-list {
      columns: 2;
      column-gap: 9mm;
      font-size: 10pt;
      line-height: 1.3;
    }
    .paper-list p {
      margin-bottom: 1.5mm;
      break-inside: avoid;
    }
    .paper-list h3 {
      font-size: 12pt;
      margin-bottom: 2mm;
    }
  }
</style>
