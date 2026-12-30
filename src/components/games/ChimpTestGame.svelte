<script lang="ts">
  import { tick } from 'svelte';
  import PracticeShell from './PracticeShell.svelte';
  import { PracticeSession, type GameProps } from '../../lib/game/session.svelte';
  import {
    chimpId,
    layouts,
    chimpLayouts,
    chooseChimp,
    startChimp,
    advanceChimp,
    chimpPercentile,
    EXTRA_PREVIEW_MS,
    type ChimpRun,
  } from '../../lib/game/chimp-test';
  import { playSoftError, playSuccessChime, playTileClick } from '../../lib/game/audio';
  let props: GameProps = $props();
  const vi = $derived(props.locale === 'vi');
  const game = new PracticeSession(chimpId);
  let deal: ReturnType<typeof chimpLayouts>;
  let run = $state.raw<ChimpRun>();
  let previewing = $state(false);
  let nextButton = $state<HTMLButtonElement>();
  const layout = $derived(layouts[run?.size ?? 'desktop']);
  const board = $derived(
    Array.from({ length: layout.cells }, (_, i) => (run?.positions.indexOf(i) ?? -1) + 1),
  );
  function prepare(state: ChimpRun) {
    run = state;
    previewing = false;
    game.status = vi
      ? `Cấp ${state.level} · Ghi nhớ, rồi chọn 1`
      : `Level ${state.level} · Study, then select 1`;
  }
  function start() {
    // Lock the layout until the run ends. Rotating a device must not move the hidden tiles.
    const size = window.matchMedia('(max-width: 639.98px)').matches ? 'mobile' : 'desktop';
    deal = chimpLayouts(game.mode, game.date, size);
    prepare(startChimp(size, deal));
  }
  function next() {
    if (run) prepare(advanceChimp(run, deal));
  }
  function pick(cell: number) {
    if (!run || !game.active) return;
    const last = run;
    run = chooseChimp(run, cell);
    if (last === run) return;
    if (last.next === 1 && run.phase === 'masked' && game.relaxed) {
      previewing = true;
      const boardId = run.positions;
      game.after(EXTRA_PREVIEW_MS, () => {
        if (run?.positions === boardId) previewing = false;
      });
    }
    if (run.phase === 'masked') {
      game.status = vi
        ? `Cấp ${run.level} · Chọn số ${run.next}`
        : `Level ${run.level} · Find ${run.next}`;
      playTileClick((run.next - 2) % 9);
      return;
    }
    if (run.strikes < last.strikes) playSoftError();
    else playSuccessChime();
    if (run.phase === 'done') {
      game.finish({
        score: run.cleared,
        accuracyPct: Math.round((100 * run.hits) / (run.hits + run.misses)),
        percentile: chimpPercentile(run.cleared),
        label: vi ? `Cấp cao nhất vượt qua: ${run.cleared}` : `Highest level cleared: ${run.cleared}`,
      });
    } else {
      game.status =
        run.phase === 'retry' ? (vi ? 'Sai thứ tự' : 'Out of order') : vi ? 'Chính xác!' : 'Correct!';
      void tick().then(() => nextButton?.focus({ preventScroll: true }));
    }
  }
  function cellName(i: number, n: number) {
    const row = Math.floor(i / layout.columns) + 1,
      col = (i % layout.columns) + 1;
    const where = vi ? `Hàng ${row}, cột ${col}` : `Row ${row}, column ${col}`;
    if (n === 0 || n < (run?.next ?? 1)) return where;
    return `${where}: ${run?.phase === 'study' || previewing ? n : '?'}`;
  }
</script>

<PracticeShell
  {...props}
  {game}
  {start}
  headline={vi ? 'Nhớ vị trí từng số' : 'Remember the path'}
  intro={vi
    ? 'Quan sát các số tùy ý. Bấm số 1 để ẩn các số còn lại, rồi chọn theo thứ tự tăng dần. Bạn có ba lượt sai cho cả bài.'
    : 'Study the numbers, then select 1 to hide the others. Find them in ascending order. You have three strikes for the entire test.'}
>
  {#snippet preview()}
    <div class="diagram" aria-hidden="true">
      {#each [0, 2, 0, 0, 0, 0, 0, 4, 1, 0, 3, 0] as n}<span class={{ filled: !!n }}>
          {n || ''}
        </span>{/each}
    </div>
  {/snippet}
  {#if run}
    <div class="strikes" role="status">
      <span>{vi ? 'Lượt sai còn lại' : 'Strikes left'}: {run.strikes}/3</span>
      {#each [1, 2, 3] as i}<svg
          width="23"
          height="23"
          viewBox="0 0 24 24"
          fill={i <= run.strikes ? 'currentColor' : 'none'}
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path d="M12 21 4 13C-3 5 7 0 12 7c5-7 15-2 8 6Z" />
        </svg>{/each}
    </div>
    {#if game.state === 'done'}
      <h2>
        {run.strikes === 0
          ? vi
            ? 'Đã hết lượt sai'
            : 'No strikes left'
          : vi
            ? 'Hoàn thành mọi cấp!'
            : 'Every level cleared!'}
      </h2>
      <p>
        {vi ? 'Cấp cao nhất đã vượt qua' : 'Highest level cleared'}: <strong>{run.cleared}</strong> · {layout.columns}
        × {layout.rows}
      </p>
    {:else if run.phase === 'retry' || run.phase === 'cleared'}
      <h2>
        {run.phase === 'retry'
          ? vi
            ? `Thử lại với ${run.level} số`
            : `Try ${run.level} numbers again`
          : vi
            ? `Vượt qua cấp ${run.level}!`
            : `Level ${run.level} cleared!`}
      </h2>
      <button class="primary" onclick={next} bind:this={nextButton}>
        {run.phase === 'retry' ? (vi ? 'Thử lại' : 'Retry') : vi ? 'Cấp tiếp theo' : 'Next level'} →
      </button>
    {:else}
      <div class="board-wrap">
        <div class="board" style:--cols={layout.columns} data-columns={layout.columns}>
          {#each board as n, i}
            <button
              onclick={() => pick(i)}
              aria-label={cellName(i, n)}
              disabled={n < run.next}
              class={{
                active: n >= run.next,
                masked: n >= run.next && run.phase === 'masked',
                peek: n >= run.next && previewing,
              }}
            >
              {#if n >= run.next}{run.phase === 'study' || previewing ? n : '?'}{/if}
            </button>
          {/each}
        </div>
      </div>
    {/if}
  {/if}
</PracticeShell>

<style>
  .diagram,
  .board {
    display: grid;
    grid-template-columns: repeat(var(--cols, 4), minmax(44px, 1fr));
    gap: 9px;
  }
  .diagram {
    width: min(100%, 254px);
    transform: rotate(-6deg);
  }
  .diagram span,
  .board button {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    min-height: 44px;
    font-size: clamp(1.15rem, 2.2vw, 1.55rem);
    font-weight: 800;
    border-radius: 13px;
    line-height: 1;
    opacity: 1;
    background: var(--bg-subtle);
    border: 1px solid var(--edge);
  }
  .diagram span {
    background: white;
    border-color: #ecdabf;
    box-shadow: 0 3px 0 #ebd8b9;
  }
  .diagram .filled,
  .board button.active {
    background: var(--accent);
    color: white;
    border-color: var(--accent-hover);
  }
  .board-wrap {
    max-width: 100%;
    width: 100%;
    overflow: auto;
    padding: 6px;
  }
  .board {
    max-width: calc(77px * var(--cols));
    margin-inline: auto;
    min-width: calc(53px * var(--cols) - 9px);
  }
  .board button.masked {
    background: var(--ink-primary);
    color: #cbd5e1;
    border-color: var(--ink-primary);
  }
  .board button.peek {
    color: transparent;
    -webkit-text-stroke: 1px #dbeafe;
  }
  .board button.active:hover {
    box-shadow: 0 0 0 3px var(--border);
  }
  .strikes {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    color: var(--danger);
    font-weight: 700;
  }
  .strikes span {
    color: var(--ink-primary);
    margin-right: 7px;
  }
  @media (max-width: 660px) {
    .diagram {
      max-width: 177px;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
    }
    .diagram span {
      min-height: 0;
      border-radius: 9px;
      font-size: 1rem;
    }
    .board button {
      border-radius: 9px;
    }
    .board-wrap {
      padding: 4px;
    }
  }
</style>
