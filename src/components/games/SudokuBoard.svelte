<script lang="ts">
  import type { SudokuPuzzle } from '../../lib/game/sudoku';
  import type { Cage } from '../../lib/game/killer-sudoku';
  import { cageOutline, regionLines } from '../../lib/game/sudoku-editor';

  interface Props {
    name: string;
    vi: boolean;
    jigsaw: boolean;
    ready: boolean;
    complete: boolean;
    puzzle: SudokuPuzzle;
    cages: Cage[];
    cursor: number;
    cells: readonly string[];
    notes: readonly string[];
    errors: number[];
    select: (i: number) => void;
  }
  let { name, vi, jigsaw, ready, complete, puzzle, cages, cursor, cells, notes, errors, select }: Props =
    $props();
  let grid: HTMLDivElement;
  const size = $derived(puzzle.size);
  const lines = $derived(regionLines(puzzle));
  const outlines = $derived(cages.map((c) => cageOutline(c.cells, size)));
  const map = $derived(puzzle.regions.map((_, i) => cages.findIndex((c) => c.cells.includes(i))));
  const rows = $derived(
    puzzle.digits.map((_, row) =>
      puzzle.digits.map((__, col) => {
        const i = row * size + col;
        const cage = cages[map[i]];
        return {
          i,
          region: puzzle.regions[i],
          clue: puzzle.givens[i],
          sum: cage?.cells[0] === i ? cage.sum : undefined,
        };
      }),
    ),
  );

  export function focusCell(i: number) {
    grid.querySelectorAll('button')[i]?.focus();
  }
  function move(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const col = cursor % size;
    const steps: Record<string, number> = {
      ArrowLeft: col ? -1 : 0,
      ArrowRight: col < size - 1 ? 1 : 0,
      ArrowUp: cursor >= size ? -size : 0,
      ArrowDown: cursor < cells.length - size ? size : 0,
      Home: -col,
      End: size - 1 - col,
    };
    if (!Object.hasOwn(steps, e.key)) return;
    e.preventDefault();
    focusCell(cursor + steps[e.key]);
  }
  function label(i: number) {
    const r = Math.floor(i / size) + 1,
      c = (i % size) + 1;
    const cage = cages[map[i]];
    const cell = cells[i];
    return [
      vi ? `Hàng ${r}, cột ${c}` : `Row ${r}, column ${c}`,
      cell || (vi ? 'ô trống' : 'empty'),
      puzzle.givens[i] ? (vi ? 'cho sẵn' : 'clue') : cell ? (vi ? 'đã điền' : 'your entry') : '',
      notes[i] && (vi ? 'ghi chú ' : 'notes ') + [...notes[i]].join(', '),
      jigsaw && (vi ? 'vùng ' : 'region ') + String.fromCharCode(65 + puzzle.regions[i]),
      cage &&
        (vi
          ? `tổng ${cage.sum} trong ${cage.cells.length} ô`
          : `sum ${cage.sum} in ${cage.cells.length} cells`),
      errors.includes(i) && (vi ? 'cần sửa' : 'incorrect'),
    ]
      .filter(Boolean)
      .join(', ');
  }
</script>

<div class="viewport" style:--size={size}>
  <div
    class={['board', { jigsaw, killer: cages.length, mini: size === 4 }]}
    role="grid"
    aria-label={name}
    bind:this={grid}
  >
    {#each rows as row}
      <div role="row">
        {#each row as { i, region, clue, sum }}
          <div
            role="gridcell"
            aria-selected={i === cursor}
            aria-readonly={Boolean(clue) || complete}
            style:--tint={jigsaw ? `hsl(${(region * 139 + 165) % 360} 72% 95%)` : 'white'}
          >
            <button
              class={{
                clue,
                peer: puzzle.peers[cursor].includes(i),
                matching: cells[i] && cells[i] === cells[cursor],
                selected: i === cursor,
                wrong: errors.includes(i),
                grouped: cages.length && map[i] === map[cursor],
              }}
              aria-label={label(i)}
              tabindex={i === cursor ? 0 : -1}
              disabled={!ready}
              onfocus={() => select(i)}
              onclick={() => select(i)}
              onkeydown={move}
            >
              {#if cells[i]}
                <span class="digit">{cells[i]}</span>
              {:else if notes[i]}
                <span class="marks">
                  {#each puzzle.digits as d}<span>{notes[i].includes(d) ? d : ''}</span>{/each}
                </span>
              {/if}
              {#if errors.includes(i)}<span class="wrong-mark">×</span>{/if}
            </button>
            {#if sum || jigsaw}<span class="corner" aria-hidden="true">
                {sum ?? String.fromCharCode(65 + region)}
              </span>{/if}
            <span class="paper" aria-hidden="true">{clue}</span>
          </div>
        {/each}
      </div>
    {/each}
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${size * 100} ${size * 100}`}
      fill="none"
      stroke="currentColor"
    >
      <path d={lines} stroke-width={jigsaw ? 7 : 5} />
      {#each outlines as outline, k}
        <path
          d={outline}
          class={{ active: k === map[cursor] }}
          stroke-width="2.4"
          stroke-dasharray="7 5"
          stroke-linecap="round"
        />
      {/each}
    </svg>
  </div>
</div>

<style>
  .viewport {
    overflow-x: auto;
    max-width: 100%;
    overscroll-behavior-x: contain;
    scroll-padding: 10px;
  }
  .board {
    position: relative;
    display: grid;
    grid-template-rows: repeat(var(--size), 1fr);
    aspect-ratio: 1;
    min-width: calc(46px * var(--size) + 4px);
    border: 2px solid var(--ink-primary);
    border-radius: 10px;
    overflow: hidden;
    isolation: isolate;
  }
  .board.killer {
    min-width: calc(50px * var(--size) + 4px);
  }
  :global(html[data-senior-mode='true']) .board {
    min-width: calc(54px * var(--size) + 4px);
  }
  [role='row'] {
    display: grid;
    grid-template-columns: repeat(var(--size), 1fr);
  }
  [role='gridcell'] {
    position: relative;
    display: grid;
    background: var(--tint);
  }
  [role='gridcell']::before {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    border-right: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
    z-index: 1;
  }
  button {
    display: grid;
    place-items: center;
    line-height: 1;
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    font-size: clamp(1.3rem, 5cqi, 1.65rem);
    font-weight: 700;
    color: var(--accent);
  }
  button:not(.clue) .digit {
    text-decoration: underline;
    text-underline-offset: 0.1em;
    text-decoration-thickness: 0.055em;
  }
  .mini button {
    font-size: clamp(1.8rem, 10cqi, 2.7rem);
  }
  .clue {
    color: var(--ink-primary);
    font-weight: 800;
  }
  .peer {
    background: color-mix(in srgb, var(--accent-soft) 53%, transparent);
  }
  .grouped,
  .matching,
  button:not(.selected):hover {
    background: var(--accent-soft);
  }
  .matching:not(.selected) .digit {
    border-bottom: 3px solid currentColor;
  }
  .selected {
    background: var(--accent);
    color: white;
    outline: 2px solid white;
    outline-offset: -4px;
  }
  button.selected:focus-visible {
    outline: 3px dashed white;
    outline-offset: -5px;
  }
  .wrong:not(.selected) {
    color: var(--danger);
  }
  .wrong-mark,
  .corner {
    position: absolute;
    top: 3px;
    right: 4px;
    font-size: 0.8rem;
    line-height: 1;
    font-weight: 800;
  }
  .corner {
    inset: 3px auto auto 4px;
    pointer-events: none;
    font-size: 0.61rem;
    z-index: 2;
    color: var(--ink-secondary);
  }
  .killer .corner {
    top: 10%;
    left: 11%;
    font-size: 0.68rem;
  }
  .selected + .corner {
    color: white;
  }
  .marks {
    position: absolute;
    inset: 6%;
    display: grid;
    align-items: center;
    grid-template-columns: repeat(3, 1fr);
    font-size: 0.72rem;
    line-height: 1;
    color: inherit;
  }
  .jigsaw .marks,
  .killer .marks {
    inset: 32% 9% 6%;
    font-size: 0.625rem;
  }
  .killer .digit {
    padding-top: 18%;
    font-size: 0.86em;
  }
  .jigsaw .digit {
    padding-top: 8%;
  }
  svg {
    pointer-events: none;
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: 1;
  }
  .killer .selected {
    background: color-mix(in srgb, var(--accent) 24%, white);
    color: var(--ink-primary);
    box-shadow: inset 0 0 0 3px var(--accent);
    outline: none;
  }
  .killer .selected:focus-visible {
    outline: 3px dashed var(--ink-primary);
    outline-offset: -4px;
  }
  .killer .selected + .corner {
    color: var(--ink-primary);
  }
  .active {
    stroke-width: 3.5;
  }
  .paper {
    display: none;
  }
  @media print {
    .viewport {
      overflow: visible;
    }
    .board {
      width: 154mm !important;
      min-width: 0 !important;
      margin: 0 auto;
      border-radius: 0;
    }
    .paper {
      display: grid;
      place-items: center;
      font-size: 20pt;
      font-weight: bold;
    }
    .killer .paper {
      padding-top: 15%;
    }
    .corner {
      font-size: 10pt !important;
    }
    .active {
      stroke-width: 2.4;
    }
  }
</style>
