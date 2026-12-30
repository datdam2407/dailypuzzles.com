<script lang="ts">
  import { flushSync, onMount, untrack } from 'svelte';
  import PracticeShell from './PracticeShell.svelte';
  import { siteConfig } from '../../config/site';
  import { PracticeSession, type GameProps } from '../../lib/game/session.svelte';
  import { playSuccessChime, playTileClick } from '../../lib/game/audio';
  import { getTodayDateString } from '../../lib/game/prng';
  import {
    createWordSearch,
    findWord,
    normalizeWord,
    selectionPath,
    sizes,
    themeNames,
    themes,
    wordBanks,
    type FoundWord,
    type Size,
    type Theme,
    type WordSearch,
  } from '../../lib/game/word-search';

  let props: GameProps = $props();
  const vi = $derived(props.locale === 'vi');
  const game = new PracticeSession('word-search', true);
  let theme = $state<Theme>('animals');
  let size = $state<Size>(10);
  let presetReady = $state(false);
  $effect(() => {
    // Carry only the recognized Kids preset through the language toggle.
    for (const link of document.querySelectorAll<HTMLAnchorElement>('header a[lang]'))
      link.href = link.pathname + (size === 8 ? '?preset=kids' : '');
  });
  const themeName = $derived(themeNames[theme][props.locale]);
  const levels = $derived(vi ? ['Trẻ em', 'Vừa', 'Khó'] : ['Kids / Gentle', 'Standard', 'Challenge']);
  const directions = $derived(
    size === 8
      ? vi
        ? 'Sang phải hoặc xuống dưới.'
        : 'Look right or down.'
      : size === 10
        ? vi
          ? 'Sang phải, xuống dưới hoặc chéo xuống.'
          : 'Look right, down or diagonally down.'
        : vi
          ? 'Cả tám hướng, kể cả chiều ngược.'
          : 'All eight directions, including backwards.',
  );
  const instructions = $derived(
    vi ? 'Kéo hoặc chạm chữ đầu rồi chữ cuối.' : 'Drag or tap the first and last letters.',
  );
  const accentNote = 'Trong bảng, các chữ viết liền, không dấu. Đ thành D, ví dụ: Đu đủ → DUDU.';
  const sample = $derived.by(() => {
    const [across, down] = wordBanks[theme][props.locale].map(normalizeWord);
    const letters = [...'RKTAYNEMOIDGSUHLQPCAMVNDBTEOIS'];
    letters.splice(6, across.length, ...across);
    for (let i = 0; i < down.length; i++) letters[5 + i * 6] = down[i];
    return { letters, across, down };
  });

  let puzzle = $state.raw<WordSearch>({ size: 10, grid: [], words: [] });
  let found = $state.raw<FoundWord[]>([]);
  const list = $derived(
    puzzle.words.map((word) => ({
      label: word.label,
      checked: found.some((match) => match.label === word.label),
    })),
  );
  const paths = $derived(found.map(({ path }) => ({ path, last: path[path.length - 1] })));
  const marked = $derived(new Set(found.flatMap(({ path }) => path)));
  let focusIndex = $state(0);
  let first = $state<number>();
  let seconds = $state(0);
  const time = $derived(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
  let sheet = $state.raw<WordSearch>();
  let planned: { key: string; puzzle: WordSearch } | undefined;

  // Printing from setup and then starting should yield the same board, even in Unlimited.
  function plan(date: string) {
    const key = `${props.locale}:${theme}:${size}:${game.mode}:${date}`;
    if (planned?.key !== key) {
      planned = { key, puzzle: createWordSearch(props.locale, theme, size, game.mode, date) };
    }
    return planned.puzzle;
  }
  function preparePrint() {
    flushSync(() => {
      sheet = game.state === 'ready' ? plan(getTodayDateString()) : puzzle;
      if (game.active) game.pause();
    });
  }
  onMount(() => {
    if (new URLSearchParams(window.location.search).get('preset') === 'kids') size = 8;
    presetReady = true;
    window.addEventListener('beforeprint', preparePrint);
    return () => window.removeEventListener('beforeprint', preparePrint);
  });

  function start() {
    puzzle = plan(game.date);
    planned = undefined;
    found = [];
    first = undefined;
    focusIndex = seconds = offset = 0;
    if (viewport) viewport.scrollLeft = 0;
    game.status = instructions;
  }
  $effect(() => {
    if (!game.active || game.relaxed) return;
    const timer = setInterval(() => (seconds = Math.floor(game.elapsedMs() / 1000)), 250);
    return () => clearInterval(timer);
  });
  function submit(start: number, end: number) {
    if (!game.active) return;
    first = undefined;
    const match = findWord(puzzle, found, start, end);
    if (!match) {
      game.status = vi ? 'Thử lại với một từ chưa tìm thấy.' : 'Try again with an unchecked word.';
      return;
    }
    found = [...found, match];
    const count = found.length;
    if (count === puzzle.words.length) {
      if (!game.muted) playSuccessChime();
      seconds = Math.floor(game.elapsedMs() / 1000);
      const label = `${themeName} · ${count}/${count} ${vi ? 'từ' : 'words'}${game.relaxed ? '' : ` · ${time}`}`;
      game.finish({ score: count, accuracyPct: 100, label });
    } else {
      if (!game.muted) playTileClick(count);
      game.status = `✓ ${match.label} · ${count}/${puzzle.words.length}`;
    }
  }
  function pick(index: number) {
    if (!game.active) return;
    focusIndex = index;
    if (first === undefined) {
      first = index;
      game.status = `${puzzle.grid[index]} · ${vi ? 'Chọn chữ cuối' : 'Choose the last letter'}`;
    } else if (first === index) {
      first = undefined;
      game.status = instructions;
    } else submit(first, index);
  }
  function shortcut(key: string) {
    if (key !== 'Backspace' || first === undefined) return false;
    first = undefined;
    game.status = instructions;
    return true;
  }

  // A 44px letter with an 8px gutter. Keep the whole board inside its own scrollport.
  const pitch = 52;
  let viewport: HTMLDivElement;
  let board: HTMLDivElement;
  let width = $state(0);
  let offset = $state(0);
  const overflow = $derived(width > 0 && width < size * pitch);
  const range = $derived(
    `${Math.floor(offset / pitch) + 1}–${Math.min(size, Math.ceil((offset + width) / pitch))}`,
  );
  // PracticeShell unmounts the board while paused. Restore the same columns on resume.
  function restoreOffset(node: HTMLDivElement) {
    node.scrollLeft = untrack(() => offset);
  }
  function pan(direction: number) {
    viewport.scrollLeft += direction * pitch * Math.max(1, Math.floor(width / pitch) - 1);
  }
  let drag = $state<{ id: number; start: number; end: number }>();
  let dragged = false;
  let pointerX = 0;
  let pointerY = 0;
  const selected = $derived.by(() => {
    const start = drag && drag.start !== drag.end ? drag.start : (first ?? drag?.start);
    if (start === undefined) return [];
    const path = selectionPath(size, start, drag?.end ?? focusIndex);
    return path.length ? path : [start];
  });
  function cellAtPointer() {
    const rect = board.getBoundingClientRect();
    const x = Math.floor(((pointerX - rect.left) * size) / rect.width);
    const y = Math.floor(((pointerY - rect.top) * size) / rect.height);
    return x < 0 || x >= size || y < 0 || y >= size ? -1 : y * size + x;
  }
  function press(event: PointerEvent & { currentTarget: HTMLButtonElement }, index: number) {
    if (!game.active || !event.isPrimary || event.button !== 0) return;
    dragged = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, start: index, end: index };
  }
  function move(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    drag.end = cellAtPointer();
    if (drag.end !== drag.start) dragged = true;
  }
  function release(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return;
    move(event);
    const { start, end } = drag;
    drag = undefined;
    if (dragged && end >= 0 && end !== start) submit(start, end);
  }
  // Continue scrolling while a captured pointer is held at the edge of a narrow screen.
  $effect(() => {
    if (!game.active) {
      drag = undefined;
      return;
    }
    if (!drag || !overflow) return;
    const timer = setInterval(() => {
      if (!dragged || !drag) return;
      const rect = viewport.getBoundingClientRect();
      const step = pointerX < rect.left + 20 ? -1 : pointerX > rect.right - 20 ? 1 : 0;
      if (!step) return;
      viewport.scrollLeft += (step * pitch) / 2;
      drag.end = cellAtPointer();
    }, 100);
    return () => clearInterval(timer);
  });
  function cellName(i: number, letter: string) {
    const row = Math.floor(i / size) + 1;
    const col = (i % size) + 1;
    const position = vi ? `hàng ${row}, cột ${col}` : `row ${row}, column ${col}`;
    return `${letter}, ${position}${marked.has(i) ? (vi ? ', đã tìm thấy' : ', found') : ''}`;
  }
</script>

<PracticeShell
  {...props}
  {game}
  {start}
  {shortcut}
  headline={vi ? 'Tìm từ ẩn trong bảng chữ' : 'Find the hidden words'}
  intro={vi
    ? 'Kéo từ chữ đầu đến chữ cuối hoặc chạm lần lượt vào hai chữ đó.'
    : 'Drag from the first letter to the last, or tap the two letters one at a time.'}
>
  {#snippet preview()}
    <div class="sample" aria-hidden="true">
      <svg viewBox="0 0 6 5">
        <line x1="0.5" y1="1.5" x2={sample.across.length - 0.5} y2="1.5" stroke="#8aedd1" />
        <line x1="5.5" y1="0.5" x2="5.5" y2={sample.down.length - 0.5} stroke="#ffda83" />
      </svg>
      {#each sample.letters as letter}<span>{letter}</span>{/each}
    </div>
  {/snippet}
  {#snippet settings()}
    <div class="settings" aria-busy={!presetReady}>
      <label>
        {vi ? 'Chủ đề' : 'Theme'}
        <select bind:value={theme}>
          {#each themes as key}<option value={key}>{themeNames[key][props.locale]}</option>{/each}
        </select>
      </label>
      <label>
        {vi ? 'Cỡ bảng' : 'Grid size'}
        <select bind:value={size}>
          {#each sizes as n, i}<option value={n}>{n}×{n} · {levels[i]}</option>{/each}
        </select>
      </label>
      <div class="note" aria-live="polite">
        {size - 2}
        {vi ? 'từ' : 'words'} · {directions}
        {vi ? accentNote : ''}
      </div>
    </div>
  {/snippet}
  {#snippet extra()}
    {#if !game.paused}
      <button
        class="text-link"
        onclick={() => {
          preparePrint();
          window.print();
        }}
      >
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M6 8V3h12v5m0 9h3V8H3v9h3m0-4h12v8H6zm10-3h1" />
        </svg>
        {vi ? 'In bảng tìm từ' : 'Print puzzle'}
      </button>
    {/if}
  {/snippet}

  {#if game.state === 'done'}<h2>{vi ? 'Đã tìm đủ các từ!' : 'All words found!'}</h2>{/if}
  <div class="search" style:--size={size} style:--pitch="{pitch}px">
    <div class="play">
      <div class="list">
        <div class="count">
          <h3>{themeName}</h3>
          <b>{found.length} / {puzzle.words.length}</b>
          {#if !game.relaxed}<time>{time}</time>{/if}
        </div>
        <ul aria-label={vi ? 'Các từ cần tìm' : 'Words to find'}>
          {#each list as { label, checked }}
            <li class={{ checked }}>
              <span aria-hidden="true">{checked ? '✓' : ''}</span>
              <strong>{label}</strong>
              {#if checked}<span class="sr-only">{vi ? 'Đã tìm thấy' : 'Found'}</span>{/if}
            </li>
          {/each}
        </ul>
        <p class="note">{directions} {vi ? accentNote : ''}</p>
      </div>
      <div class="field">
        {#if overflow}
          <div class="pan">
            <button
              class="icon-control"
              disabled={offset <= 0}
              onclick={() => pan(-1)}
              aria-label={vi ? 'Cuộn sang trái' : 'Scroll left'}
            >
              ←
            </button>
            <span>{vi ? 'Cột' : 'Columns'} {range} / {size}</span>
            <button
              class="icon-control"
              disabled={offset + width >= size * pitch - 1}
              onclick={() => pan(1)}
              aria-label={vi ? 'Cuộn sang phải' : 'Scroll right'}
            >
              →
            </button>
          </div>
        {/if}
        <div
          class="viewport"
          bind:this={viewport}
          bind:clientWidth={width}
          {@attach restoreOffset}
          onscroll={(event) => (offset = event.currentTarget.scrollLeft)}
        >
          <div
            class="letters"
            bind:this={board}
            role="group"
            aria-label={vi ? 'Bảng tìm từ' : 'Letter grid'}
            data-columns={size}
          >
            <svg viewBox="0 0 {size} {size}" aria-hidden="true">
              {#each paths as { path, last }}
                <line
                  x1={(path[0] % size) + 0.5}
                  y1={Math.floor(path[0] / size) + 0.5}
                  x2={(last % size) + 0.5}
                  y2={Math.floor(last / size) + 0.5}
                />
              {/each}
            </svg>
            {#each puzzle.grid as letter, i}
              <button
                class={{ marked: marked.has(i) }}
                aria-label={cellName(i, letter)}
                aria-pressed={selected.includes(i)}
                tabindex={i === focusIndex ? 0 : -1}
                disabled={!game.active}
                onfocus={() => (focusIndex = i)}
                onpointerdown={(event) => press(event, i)}
                onpointermove={move}
                onpointerup={release}
                onpointercancel={() => (drag = undefined)}
                onlostpointercapture={() => (drag = undefined)}
                onclick={(event) => {
                  // Pointer capture also clicks the start button after a drag. Keyboard clicks have detail 0.
                  if (!dragged || event.detail === 0) pick(i);
                }}
              >
                {letter}
              </button>
            {/each}
          </div>
        </div>
      </div>
    </div>
  </div>
</PracticeShell>

{#if sheet}
  <section class="word-search-sheet" aria-hidden="true" style:--size={sheet.size}>
    <h2>{siteConfig.brandName} · {props.name}</h2>
    <h3>{themeName} · {sheet.size}×{sheet.size}</h3>
    <p>{directions} {vi ? accentNote : ''}</p>
    <div class="print-grid">
      {#each sheet.grid as letter}<span>{letter}</span>{/each}
    </div>
    <ul>
      {#each sheet.words as word}<li>□ {word.label}</li>{/each}
    </ul>
  </section>
{/if}

<style>
  .settings[aria-busy='true'] {
    visibility: hidden;
  }
  .settings {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
    gap: 12px;
    width: 100%;
    max-width: 420px;
    text-align: left;
  }
  .settings label {
    display: grid;
    min-width: 0;
    gap: 5px;
    font-weight: 700;
    color: var(--ink-secondary);
  }
  .settings select {
    min-width: 44px;
    width: 100%;
    min-height: 48px;
    padding: 8px 10px;
    border: var(--outline);
    background: var(--bg-surface);
    border-radius: 11px;
    color: var(--ink-primary);
  }
  .note {
    grid-column: 1 / -1;
    color: var(--ink-muted);
    line-height: 1.6;
  }
  .sample {
    display: grid;
    position: relative;
    grid-template-columns: repeat(6, 1fr);
    align-items: center;
    width: min(84%, 270px);
    aspect-ratio: 6 / 5;
    background: var(--bg-surface);
    color: var(--ink-primary);
    box-shadow:
      0 0 0 11px var(--bg-surface),
      0 17px 0 6px #d6d2fa,
      0 28px 35px #38307829;
    border-radius: 9px;
    transform: rotate(-5deg);
    font-size: clamp(1.05rem, 1.8vw, 1.5rem);
    font-weight: 800;
    line-height: 1;
  }
  .sample span {
    position: relative;
  }
  .letters svg,
  .sample svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    stroke-linecap: round;
    stroke-width: 0.78;
    pointer-events: none;
  }
  .search {
    width: 100%;
    min-width: 0;
    container-type: inline-size;
    font-variant-numeric: tabular-nums;
  }
  .play {
    display: flex;
    align-items: start;
    justify-content: center;
    flex-direction: row-reverse;
    gap: clamp(16px, 3cqi, 32px);
  }
  .list {
    text-align: left;
    flex: 1;
    max-width: 284px;
    min-width: 205px;
    overflow-wrap: anywhere;
  }
  .count,
  .pan {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .count b {
    color: var(--accent);
  }
  .list ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(114px, 100%), 1fr));
    gap: 10px 8px;
    margin-block: 15px;
    padding-block: 15px;
    border-block: 1px solid var(--edge);
  }
  .list li {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .list li span:first-child {
    display: grid;
    place-items: center;
    flex: none;
    width: 1.1em;
    height: 1.1em;
    border: 1.5px solid var(--border);
    border-radius: 50%;
    line-height: 1;
    font-weight: 800;
  }
  .list .checked span:first-child {
    background: var(--success);
    color: white;
    border-color: var(--success);
  }
  .checked strong {
    color: var(--ink-muted);
    text-decoration: line-through;
  }
  .field {
    width: calc(var(--size) * var(--pitch) + 2px);
    max-width: 100%;
    min-width: 0;
  }
  .pan {
    margin-bottom: 10px;
    color: var(--ink-secondary);
    font-weight: 700;
  }
  .pan button {
    font-size: 1.4rem;
  }
  .viewport {
    max-width: 100%;
    overflow-x: auto;
    overscroll-behavior-inline: contain;
    border-radius: 14px;
    border: 1px solid var(--border);
    background: var(--bg-surface);
    scrollbar-color: var(--ink-muted) var(--bg-subtle);
  }
  .letters {
    display: grid;
    grid-template-columns: repeat(var(--size), 44px);
    gap: 8px;
    padding: 4px;
    width: max-content;
    position: relative;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .letters svg {
    stroke: #b9efdf;
  }
  .letters button {
    position: relative;
    cursor: crosshair;
    touch-action: none;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    opacity: 1;
    font-size: 1.27rem;
    font-weight: 700;
    line-height: 1;
  }
  .letters button:disabled {
    cursor: default;
    touch-action: auto;
  }
  .letters button.marked {
    font-weight: 800;
    text-decoration: underline;
    text-underline-offset: 0.16em;
  }
  @media (hover: hover) {
    .letters button:hover:not(:disabled) {
      background: var(--accent-soft);
    }
  }
  .letters button[aria-pressed='true']:not(:disabled) {
    background: var(--accent);
    color: white;
    border: 3px double currentColor;
  }
  .letters button:focus-visible,
  :global(html[data-senior-mode='true']) .letters button:focus-visible {
    outline-offset: -3px;
    outline-color: currentColor;
  }
  @container (max-width: 815px) {
    .play {
      flex-direction: column;
      align-items: center;
    }
    .list {
      width: 100%;
      min-width: 0;
      max-width: 630px;
    }
    .list ul {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 16px;
      margin-block: 9px;
      padding-block: 9px;
    }
  }
  @media (max-width: 660px) {
    .sample {
      width: 130px;
      font-size: 0.95rem;
      transform: rotate(-3deg);
      box-shadow:
        0 0 0 7px var(--bg-surface),
        0 11px 0 1px #d6d2fa;
    }
  }
  .word-search-sheet {
    display: none;
  }
  @media print {
    :global(
      main:has(.word-search-sheet)
        *:not(:has(.word-search-sheet), .word-search-sheet, .word-search-sheet *)
    ) {
      display: none !important;
    }
    :global(main :has(.word-search-sheet)) {
      display: contents !important;
    }
    .word-search-sheet {
      display: block !important;
      text-align: center;
      break-inside: avoid;
      font-size: 12pt;
      line-height: 1.35;
    }
    .word-search-sheet h2 {
      font-size: 18pt;
    }
    .word-search-sheet h3 {
      font-size: 14pt;
      margin-block: 2mm;
    }
    .print-grid {
      display: grid;
      grid-template-columns: repeat(var(--size), 1fr);
      align-items: center;
      border: 1pt solid black;
      width: min(100%, 146mm);
      aspect-ratio: 1;
      margin: 5mm auto;
      font-size: 16pt;
      font-weight: 700;
    }
    .word-search-sheet ul {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 2mm;
      width: min(100%, 146mm);
      margin-inline: auto;
      text-align: left;
    }
  }
</style>
