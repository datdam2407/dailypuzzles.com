<script lang="ts">
  import { tick } from 'svelte';
  import PracticeShell from './PracticeShell.svelte';
  import { PracticeSession, type GameProps } from '../../lib/game/session.svelte';
  import {
    sequenceId,
    sequenceTiles,
    sequenceTiming,
    sequenceStream,
    sequencePercentile,
    checkStep,
  } from '../../lib/game/sequence-memory';
  import { playSoftError, playTone } from '../../lib/game/audio';
  let props: GameProps = $props();
  const vi = $derived(props.locale === 'vi');
  const game = new PracticeSession(sequenceId);
  let append: ReturnType<typeof sequenceStream>;
  let pattern = $state.raw<number[]>([]);
  let input = $state<number[]>([]);
  let lit = $state(0),
    phase = $state<'watch' | 'repeat' | 'cleared'>('watch'),
    hits = 0;
  let nextButton = $state<HTMLButtonElement>();
  const level = $derived(pattern.length);
  const label = $derived(`${vi ? 'Cấp' : 'Level'} ${level}`);
  function start() {
    append = sequenceStream(game.mode, game.date);
    pattern = [];
    hits = 0;
    next();
  }
  function next() {
    input = [];
    lit = 0;
    pattern = append(pattern);
    phase = 'watch';
    game.status = `${label} · ${vi ? 'Quan sát' : 'Watch the pattern'}`;
    game.after(500, () => show(0));
  }
  function show(i: number) {
    if (i === level) {
      phase = 'repeat';
      lit = 0;
      game.status = `${label} · ${vi ? 'Đến lượt bạn' : 'Your turn'}`;
      return;
    }
    const tile = sequenceTiles[pattern[i] - 1];
    const { on, gap } = sequenceTiming(game.relaxed);
    lit = tile.id;
    playTone(tile.hz, on);
    game.status = `${label} · ${tile.id} ${vi ? tile.vi : tile.symbol}`;
    game.after(on, () => {
      lit = 0;
      game.status = `${label} · ${vi ? 'Quan sát' : 'Watch'}`;
      game.after(gap, () => show(i + 1));
    });
  }
  function press(n: number) {
    if (phase !== 'repeat' || !game.active) return;
    const result = checkStep(pattern, input.length, n);
    input.push(n);
    lit = n;
    playTone(sequenceTiles[n - 1].hz, 180);
    if (result === 'miss') {
      playSoftError();
      game.finish({
        score: level,
        percentile: sequencePercentile(level),
        accuracyPct: Math.round((100 * hits) / (hits + 1)),
        label: vi ? `Đạt cấp ${level}` : `Level reached: ${level}`,
      });
      return;
    }
    hits++;
    game.after(150, () => (lit = 0));
    if (result === 'cleared') {
      phase = 'cleared';
      game.status = vi ? `Đúng cả ${level} ô!` : `All ${level} correct!`;
      void tick().then(() => nextButton?.focus({ preventScroll: true }));
    }
  }
  function shortcut(key: string, e: KeyboardEvent) {
    const digit = e.code.startsWith('Numpad') ? e.code.slice(6) : key;
    if (!/^[1-9]$/.test(digit)) return false;
    if (!e.repeat) press(Number(digit));
    return true;
  }
</script>

{#snippet glyph(tile: (typeof sequenceTiles)[number])}
  <svg aria-hidden="true" viewBox="0 0 24 24" width="32" height="32">
    <path fill="currentColor" fill-rule="evenodd" d={tile.path} />
  </svg>
{/snippet}
<PracticeShell
  {...props}
  {game}
  {start}
  {shortcut}
  headline={vi ? 'Theo nhịp, nhớ đường đi' : 'Follow the lights and sounds'}
  intro={vi
    ? 'Quan sát thứ tự các ô sáng rồi bấm lại đúng chuỗi. Mỗi cấp thêm một ô. Dùng các phím 1–9 hoặc chạm vào ô.'
    : 'Watch the tiles light up, then repeat the whole pattern. Each level adds one step. Tap a tile or press 1–9.'}
>
  {#snippet preview()}
    <div class="sample" aria-hidden="true">
      {#each sequenceTiles as tile}<span style:background={tile.color}>
          {@render glyph(tile)}
        </span>{/each}
    </div>
  {/snippet}
  {#if game.state === 'done'}
    <h2>{game.status}</h2>
    <div class="comparison">
      <p>{vi ? 'Chuỗi đã chiếu' : 'Sequence'}</p>
      <strong>{pattern.join(' · ')}</strong>
      <p>{vi ? 'Bạn đã chọn' : 'Your input'}</p>
      <strong>{input.slice(0, -1).join(' · ')} <u>{input.at(-1)}</u></strong>
    </div>
  {:else}
    <div class="tiles" data-columns="3">
      {#each sequenceTiles as tile}
        <button
          style:--tone={tile.color}
          aria-label={`${tile.id} · ${vi ? tile.vi : tile.symbol}`}
          class={{ lit: lit === tile.id }}
          disabled={phase !== 'repeat'}
          onclick={() => press(tile.id)}
        >
          {@render glyph(tile)}<b>{tile.id}</b>
        </button>
      {/each}
    </div>
    <div class="progress">
      {#if phase === 'cleared'}<button bind:this={nextButton} class="primary" onclick={next}>
          {vi ? 'Cấp tiếp theo' : 'Next level'} →
        </button>
      {:else if phase === 'watch'}{vi ? 'Quan sát và lắng nghe' : 'Watch and listen'}
      {:else}<span aria-live="polite">
          {input.length} / {level} · {vi ? 'Lặp lại chuỗi' : 'Repeat the pattern'}
        </span>{/if}
    </div>
  {/if}
</PracticeShell>

<style>
  .sample,
  .tiles {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
  }
  .sample {
    width: min(235px, 100%);
    transform: rotate(-5deg);
  }
  .sample span,
  .tiles button {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    aspect-ratio: 1;
    border-radius: 16px;
  }
  .sample span {
    color: white;
    box-shadow: 0 4px 0 #0f172a23;
  }
  .tiles {
    width: min(100%, 340px);
    grid-template-columns: repeat(3, minmax(96px, 1fr));
  }
  .tiles button {
    min-width: 96px;
    min-height: 96px;
    gap: 4px;
    background: var(--bg-surface);
    border: 2px solid var(--tone);
    color: var(--tone);
    box-shadow: 0 4px var(--tone);
    opacity: 1;
  }
  .tiles b {
    font-size: 1.08rem;
    font-weight: 800;
    line-height: 1.15;
    color: var(--ink-primary);
  }
  .tiles button.lit {
    background: var(--tone);
    color: white;
    box-shadow: 0 1px var(--tone);
    transform: translateY(3px);
  }
  .tiles button.lit b {
    color: white;
  }
  .tiles button.lit svg {
    transform: scale(1.2);
  }
  :global(html[data-senior-mode='true']) .tiles button.lit b {
    background: var(--ink-primary);
    padding: 1px 6px;
    border-radius: 5px;
  }
  .progress {
    min-height: 52px;
    display: grid;
    place-items: center;
    font-weight: 700;
  }
  .comparison {
    width: min(100%, 530px);
    padding: 20px;
    overflow-wrap: anywhere;
    background: var(--bg-subtle);
    border-radius: 15px;
  }
  .comparison strong {
    font-size: 1.5rem;
  }
  .comparison p:not(:first-child) {
    margin-top: 10px;
  }
  .comparison u {
    color: var(--danger);
  }
  @media (max-width: 660px) {
    .sample {
      width: 134px;
      gap: 6px;
    }
    .sample span {
      border-radius: 9px;
    }
    .sample svg {
      width: 21px;
    }
  }
  @media (max-width: 639px) {
    .tiles {
      width: min(100%, 294px);
      grid-template-columns: repeat(3, minmax(72px, 1fr));
      gap: 9px;
    }
    .tiles button {
      min-width: 72px;
      min-height: 72px;
      border-radius: 13px;
    }
    .tiles svg {
      width: 26px;
      height: 26px;
    }
  }
</style>
