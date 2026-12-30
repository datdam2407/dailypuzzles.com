<script lang="ts">
  import { GRID_CELLS, type DailyPuzzle, type Shape } from '../../lib/game/daily-challenge';
  import type { Locale } from '../../lib/i18n/ui';
  let {
    puzzle,
    study,
    selected,
    pick,
    locale,
  }: {
    puzzle: DailyPuzzle;
    study: boolean;
    selected: number[];
    pick: (n: number) => void;
    locale: Locale;
  } = $props();
  const paths: Record<Shape, string> = {
    circle: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    triangle: 'M12 2 23 21H1Z',
    diamond: 'M12 1 22 12 12 23 2 12Z',
    star: 'M12 1 15.2 8 23 9 17.2 14.3 18.9 22 12 18 5.1 22 6.8 14.3 1 9 8.8 8Z',
    plus: 'M9 2H15V9H22V15H15V22H9V15H2V9H9Z',
    square: 'M4 4H20V20H4Z',
  };
  const labels = {
    circle: 'hình tròn',
    triangle: 'tam giác',
    diamond: 'hình thoi',
    star: 'ngôi sao',
    plus: 'dấu cộng',
    square: 'hình vuông',
  };
  function icon(cell: number): Shape | undefined {
    if (!study) return undefined;
    const i = puzzle.targets.indexOf(cell);
    return i === -1 ? undefined : puzzle.shapes[i];
  }
  function label(cell: number) {
    const row = Math.floor(cell / 4) + 1,
      col = (cell % 4) + 1;
    const position = locale === 'en' ? `Row ${row}, column ${col}` : `Hàng ${row}, cột ${col}`;
    const shape = icon(cell);
    return shape ? `${position}, ${locale === 'en' ? shape : labels[shape]}` : position;
  }
</script>

<div class="board" data-columns="4">
  {#each GRID_CELLS as cell}
    <button
      type="button"
      aria-label={label(cell)}
      aria-pressed={study ? !!icon(cell) : selected.includes(cell)}
      class={{ marked: !!icon(cell) || (!study && selected.includes(cell)) }}
      disabled={study}
      onclick={() => pick(cell)}
    >
      {#if icon(cell)}
        <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" fill="currentColor">
          <path d={paths[icon(cell)!]} />
        </svg>
      {:else if !study && selected.includes(cell)}
        <svg
          viewBox="0 0 24 24"
          width="27"
          height="27"
          fill="none"
          stroke="currentColor"
          stroke-width="3"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m4 12 5 5L20 6" />
        </svg>
      {/if}
    </button>
  {/each}
</div>

<style>
  .board {
    display: grid;
    grid-template-columns: repeat(4, minmax(44px, 1fr));
    gap: 9px;
    width: min(100%, 282px);
  }
  button {
    aspect-ratio: 1;
    border: 1.5px solid var(--ink-muted);
    background: var(--bg-subtle);
    border-radius: 12px;
    display: grid;
    place-items: center;
    color: var(--ink-primary);
    opacity: 1;
  }
  button:not(:disabled):not(.marked):hover {
    background: var(--accent-soft);
  }
  button.marked {
    background: var(--accent);
    border-color: var(--accent);
    color: white;
  }
  @media (forced-colors: active) {
    button.marked {
      background: Highlight;
      color: HighlightText;
    }
  }
</style>
