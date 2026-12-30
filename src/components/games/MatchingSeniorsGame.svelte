<script lang="ts">
  import { siteConfig } from '../../config/site';
  import { onMount, tick } from 'svelte';
  import PracticeShell from './PracticeShell.svelte';
  import CardIcons from './CardIcons.svelte';
  import { PracticeSession, type GameProps } from '../../lib/game/session.svelte';

  import { getTodayDateString } from '../../lib/game/prng';
  import { playTileClick, playSuccessChime, playSoftError } from '../../lib/game/audio';
  import {
    matchingId,
    themes,
    themeNames,
    catalog,
    sizes,
    columns,
    dealDeck,
    newRound,
    flip,
    conceal,
    flipDelay,
    efficiencyStars,
    stopwatch,
    type Theme,
    type PairCount,
    type Card,
  } from '../../lib/game/matching-seniors';
  let props: GameProps = $props();
  const vi = $derived(props.locale === 'vi');
  const game = new PracticeSession(matchingId, true);
  let theme = $state<Theme>('everyday');
  let pairs = $state<PairCount>(6);
  let round = $state.raw(newRound([]));
  let elapsed = $state(0);
  const difficulty = $derived(
    vi ? ['Nhẹ nhàng', 'Tiêu chuẩn', 'Cổ điển'] : ['Gentle', 'Standard', 'Classic'],
  );
  const found = $derived(round.matched.length / 2);
  const pairText = $derived(vi ? 'cặp' : 'pairs');
  const currentTheme = $derived(themeNames[theme][props.locale]);
  const stars = $derived(efficiencyStars(pairs, round.moves));
  const sample = $derived([catalog[theme][0], catalog[theme][1], catalog[theme][0]]);
  let sheet = $state.raw<readonly Card[]>([]);
  let planned: { key: string; cards: readonly Card[] } | undefined;
  function plan(date: string) {
    const key = `${theme}:${pairs}:${game.mode}:${date}`;
    if (planned?.key !== key) planned = { key, cards: dealDeck(theme, pairs, game.mode, date) };
    return planned.cards;
  }
  function start() {
    round = newRound(plan(game.date));
    planned = undefined;
    elapsed = 0;
    game.status = `${currentTheme} · 0 / ${pairs} ${pairText}`;
  }
  $effect(() => {
    if (!game.active || game.relaxed) return;
    const interval = setInterval(() => (elapsed = game.elapsedMs()), 200);
    return () => clearInterval(interval);
  });
  function pick(i: number) {
    if (!game.active) return;
    const updated = flip(round, i);
    if (updated === round) return;
    round = updated;
    if (round.turned.length === 1) {
      playTileClick(i);
      game.status = `${round.deck[i][props.locale]} · ${vi ? 'Chọn thêm một thẻ' : 'Choose a second card'}`;
      return;
    }
    if (round.turned.length === 2) {
      if (!game.relaxed) playSoftError();
      game.status = vi ? 'Hai thẻ khác nhau' : 'Different cards';
      game.after(flipDelay(game.relaxed), () => {
        round = conceal(round);
        game.status = `${found} / ${pairs} ${pairText}`;
      });
      return;
    }
    playSuccessChime();
    game.status = vi ? `Đã ghép ${found} / ${pairs} cặp` : `Matched ${found} / ${pairs} pairs`;
    if (found === pairs) {
      elapsed = game.elapsedMs();
      const label = `${pairs} ${pairText} · ${currentTheme}${game.relaxed ? '' : ` · ${'★'.repeat(stars)}`}`;
      game.finish({ score: pairs, accuracyPct: Math.round((100 * pairs) / round.moves), label });
    }
  }
  async function printDeck() {
    sheet = game.state === 'ready' ? plan(getTodayDateString()) : round.deck;
    await tick();
    if (game.active) game.pause();
    document.body.classList.add('printing-memory');
    window.print();
  }
  onMount(() => {
    const clean = () => document.body.classList.remove('printing-memory');
    window.addEventListener('afterprint', clean);
    return () => {
      clean();
      window.removeEventListener('afterprint', clean);
    };
  });
  function cardLabel(i: number, card: Card) {
    const index = `${vi ? 'Thẻ' : 'Card'} ${i + 1}`;
    if (round.matched.includes(i))
      return `${index}, ${card[props.locale]}, ${vi ? 'đã ghép' : 'matched'}`;
    return round.turned.includes(i) ? `${index}, ${card[props.locale]}` : index;
  }
</script>

<PracticeShell
  {...props}
  {game}
  {start}
  headline={vi ? 'Tìm hai thẻ giống nhau' : 'Find the matching pairs'}
  intro={vi
    ? 'Lật hai thẻ mỗi lượt. Các cặp giống nhau sẽ giữ nguyên. Chế độ Thư giãn không tính giờ hay trừ điểm.'
    : 'Turn over two cards at a time. Matching pairs stay face up. Relaxed play has no timer or penalties.'}
>
  {#snippet settings()}
    <div class="settings">
      <label>
        {vi ? 'Chủ đề' : 'Theme'}<select bind:value={theme}>
          {#each themes as key}<option value={key}>{themeNames[key][props.locale]}</option>{/each}
        </select>
      </label>
      <label>
        {vi ? 'Kích thước' : 'Deck size'}<select bind:value={pairs}>
          {#each sizes as n, i}<option value={n}>
              {columns(n)} × {(n * 2) / columns(n)} · {difficulty[i]} ({n}
              {pairText})
            </option>{/each}
        </select>
      </label>
    </div>
  {/snippet}
  {#snippet preview()}
    <div class="sample" aria-hidden="true">
      {#each sample as card}<div><CardIcons id={card.id} /><span>{card[props.locale]}</span></div>{/each}
    </div>
  {/snippet}
  {#snippet extra()}
    {#if !game.paused}<button class="text-link print" onclick={printDeck}>
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
          stroke-linejoin="round"
          fill="none"
          aria-hidden="true"
        >
          <path d="M6 8V3h12v5m0 9h3V8H3v9h3m0-4h12v8H6z" />
        </svg>{vi ? 'In bộ thẻ PDF' : 'Print This Memory Deck'}
      </button>{/if}
  {/snippet}
  {#if game.state === 'done'}
    <h2>{vi ? 'Bạn đã ghép đủ các cặp!' : 'Every pair found!'}</h2>
    {#if !game.relaxed}<strong
        class="stars"
        role="img"
        aria-label={`${stars} / 3 ${vi ? 'sao' : 'stars'}`}
      >
        {'★'.repeat(stars)}{'☆'.repeat(3 - stars)}
      </strong>{/if}
  {/if}
  <div class="summary" aria-live="polite">
    <b>{found} / {pairs} {pairText}</b>
    {#if !game.relaxed}<span>{vi ? 'Lượt' : 'Moves'}: {round.moves}</span><time aria-live="off">
        {stopwatch(elapsed)}
      </time>{/if}
  </div>
  <div class="board" style:--cols={columns(pairs)} data-columns={columns(pairs)}>
    {#each round.deck as card, i}
      <button
        class={{
          face: round.turned.includes(i) || round.matched.includes(i),
          matched: round.matched.includes(i),
        }}
        aria-label={cardLabel(i, card)}
        aria-pressed={round.turned.includes(i) || round.matched.includes(i)}
        disabled={round.matched.includes(i)}
        onclick={() => pick(i)}
      >
        {#if round.turned.includes(i) || round.matched.includes(i)}
          <div class="picture"><CardIcons id={card.id} /></div>
          <span>{card[props.locale]}</span>
          {#if round.matched.includes(i)}<b class="tick" aria-hidden="true">✓</b>{/if}
        {:else}<span class="back" aria-hidden="true">?</span>{/if}
      </button>
    {/each}
  </div>
</PracticeShell>
{#if sheet.length}
  <section class="memory-sheet" aria-hidden="true">
    <h2>{siteConfig.brandName} · {vi ? 'Lật thẻ Ghi nhớ Chữ lớn' : 'Large-Print Memory Matching'}</h2>
    <h3>{currentTheme} · {pairs} {pairText}</h3>
    <p>
      {vi
        ? 'In trên giấy dày, cắt theo đường nét đứt, úp thẻ xuống và tìm các cặp giống nhau!'
        : 'Print on heavy paper, cut along dashed lines, place face down, and match pairs!'}
    </p>
    <div class="cut-grid" style:--cols={columns(pairs)}>
      {#each sheet as card}<div>
          <CardIcons id={card.id} /><strong>{card[props.locale]}</strong>
        </div>{/each}
    </div>
  </section>
{/if}

<style>
  .settings {
    display: grid;
    gap: 11px;
    width: 100%;
    max-width: 390px;
    text-align: left;
  }
  .settings label {
    font-size: 0.93rem;
    font-weight: 700;
    color: var(--ink-secondary);
    display: grid;
    gap: 5px;
    grid-template-columns: 1fr;
    min-width: 0;
  }
  .settings select {
    min-width: 0;
    width: 100%;
    max-width: 100%;
    min-height: 47px;
    padding: 8px 11px;
    border: var(--outline);
    background: var(--bg-surface);
    border-radius: 11px;
    color: var(--ink-primary);
    font-size: 1rem;
  }
  @media (min-width: 1150px) {
    .settings {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
      max-width: 100%;
    }
    .settings select {
      font-size: 0.93rem;
      padding-inline: 8px;
    }
  }
  .sample {
    display: flex;
    justify-content: center;
    align-items: center;
    width: 100%;
    padding: 15% 0;
  }
  .sample > div {
    background: var(--bg-surface);
    border: 1px solid var(--border);
    border-radius: 13px;
    box-shadow:
      0 5px 0 #eacbbf,
      0 10px 25px #6735121c;
    flex: 0 0 40%;
    padding: 7% 3%;
    color: var(--ink-primary);
    font-size: 0.92rem;
    font-weight: 720;
    line-height: 1.2;
    transform: rotate(-13deg);
    text-align: center;
  }
  .sample :global(svg) {
    width: 82%;
    max-height: 100px;
    margin: auto auto 12px;
  }
  .sample > div:nth-child(2) {
    margin-inline: -12%;
    transform: translateY(-23%);
    z-index: 1;
  }
  .sample > div:last-child {
    transform: rotate(13deg);
  }
  .summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px 25px;
    font-size: 1.05rem;
    font-variant-numeric: tabular-nums;
  }
  .stars {
    font-size: 2rem;
    color: #995600;
    letter-spacing: 0.1em;
  }
  .board {
    width: min(100%, calc(var(--cols) * 150px));
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(44px, 1fr));
    gap: 12px;
  }
  .board button {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    position: relative;
    gap: 3px;
    min-height: 122px;
    background: var(--accent);
    color: white;
    box-shadow: 0 3px var(--accent-hover);
    border: 2px solid var(--accent-hover);
    border-radius: 14px;
    font-size: 1rem;
    font-weight: 740;
    line-height: 1.22;
    padding: 7px 4px;
    overflow-wrap: anywhere;
    opacity: 1;
  }
  .board button:not(.face):hover {
    background: var(--accent-hover);
  }
  .back {
    font-size: 2.3rem;
    line-height: 1.2;
  }
  .board button.face {
    background: var(--bg-surface);
    color: var(--ink-primary);
    box-shadow: 0 3px var(--edge);
  }
  .board button.matched {
    background: #f0fdf6;
    border-color: var(--success);
  }
  .tick {
    position: absolute;
    top: 5px;
    right: 5px;
    display: grid;
    place-items: center;
    color: white;
    background: var(--success);
    border-radius: 50%;
    width: 23px;
    height: 23px;
    font-size: 0.93rem;
  }
  .picture {
    width: min(59%, 65px);
    aspect-ratio: 1;
  }
  .picture :global(svg) {
    width: 100%;
    height: 100%;
  }
  .print {
    font-size: 1rem;
  }
  .memory-sheet {
    display: none;
  }
  @media (max-width: 660px) {
    .sample {
      max-width: 240px;
      padding: 20px 0 0;
    }
    .sample > div {
      font-size: 0.79rem;
      padding-block: 10px;
    }
    .sample :global(svg) {
      width: 45px;
      margin-bottom: 6px;
    }
    .board {
      gap: 9px;
    }
    .board button {
      min-height: 102px;
      padding: 15px 2px 5px;
      font-size: clamp(0.8rem, 3.4vw, 1rem);
      border-radius: 10px;
    }
    .tick {
      top: 1px;
      right: 1px;
      width: 16px;
      height: 16px;
      font-size: 12px;
    }
    .picture {
      width: min(82%, 51px);
    }
    .summary {
      font-size: 0.95rem;
      gap: 8px 12px;
    }
  }
  @media print {
    :global(body.printing-memory main *:not(:has(.memory-sheet), .memory-sheet, .memory-sheet *)) {
      display: none !important;
    }
    :global(body.printing-memory main :has(.memory-sheet)) {
      display: contents !important;
    }
    :global(body.printing-memory) .memory-sheet {
      display: block !important;
      text-align: center;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }
    .memory-sheet h2 {
      font-size: 19pt;
    }
    .memory-sheet h3 {
      font-size: 16pt;
      margin-top: 3mm;
    }
    .memory-sheet p {
      font-size: 12pt;
      margin: 3mm 0 5mm;
    }
    .cut-grid {
      display: grid;
      grid-template-columns: repeat(var(--cols), 1fr);
      border-top: 1pt dashed black;
      border-left: 1pt dashed black;
    }
    .cut-grid > div {
      display: flex;
      align-items: center;
      flex-direction: column;
      justify-content: center;
      break-inside: avoid;
      height: 38mm;
      padding: 1mm;
      gap: 1.5mm;
      border-right: 1pt dashed black;
      border-bottom: 1pt dashed black;
      font-size: 14pt;
      line-height: 1.1;
    }
    .cut-grid :global(svg) {
      width: 21mm;
      height: 21mm;
    }
  }
</style>
