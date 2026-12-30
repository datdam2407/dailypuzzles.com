<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { getLocalizedPath, type Locale } from '../../lib/i18n/ui';
  import {
    stations,
    groceries,
    shoppingList,
    validAssignment,
    palaceScore,
  } from '../../lib/labs/palace';
  import { seededShuffle } from '../../lib/game/prng';
  import LabFrame from './LabFrame.svelte';
  import Room from './Room.svelte';
  let { locale }: { locale: Locale } = $props();
  const vi = $derived(locale === 'vi');
  let phase = $state<'place' | 'walk' | 'done'>('place');
  let assigned = $state<number[]>(stations.map(() => -1));
  let recalled = $state<number[]>([]);
  let list = $state([0, 1, 2, 3, 4]);
  let options = $state<number[]>([]);
  let choice = $state(-1);
  let panel: HTMLDivElement;
  const step = $derived(recalled.length);
  const complete = $derived(validAssignment(list, assigned));
  const score = $derived(palaceScore(assigned, recalled));
  const item = (i: number) => groceries[i][locale];
  function focus() {
    void tick().then(() => {
      panel.focus({ preventScroll: true });
      panel.scrollIntoView({ block: 'nearest' });
    });
  }
  function reset() {
    phase = 'place';
    recalled = [];
    assigned = stations.map(() => -1);
    choice = -1;
    list = shoppingList();
    focus();
  }
  function walk() {
    if (!complete) return;
    phase = 'walk';
    options = seededShuffle(list, Math.random);
    focus();
  }
  function record() {
    if (phase !== 'walk') return;
    recalled.push(choice);
    choice = -1;
    if (step === stations.length) phase = 'done';
    focus();
  }
  onMount(() => {
    list = shoppingList();
  });
</script>

<LabFrame {locale} title={vi ? 'Cung điện 5 trạm' : 'Five-room memory palace'}>
  <div bind:this={panel} tabindex="-1" class="panel">
    {#if phase === 'place'}
      <div class="intro">
        <b>{vi ? 'Danh sách mua sắm' : 'Shopping list'}</b><button class="text-link" onclick={reset}>
          {vi ? 'Đổi danh sách' : 'New list'} ↻
        </button>
      </div>
      <div class="list">
        {#each list as id}<span class={{ placed: assigned.includes(id) }}>
            {item(id)}{assigned.includes(id) ? ' ✓' : ''}
          </span>{/each}
      </div>
      <p class="lab-note">
        {vi
          ? 'Chọn một món cho mỗi trạm. Hình dung một cảnh thật kỳ lạ ở đó.'
          : 'Place one item at each station. Imagine something ridiculous happening there.'}
      </p>
      {#each stations as station, i}
        <div class="location">
          <Room index={i} />
          <label for={`station-${i}`}>{i + 1}. {station[locale]}</label>
          <select id={`station-${i}`} bind:value={assigned[i]}>
            <option value={-1}>{vi ? 'Chọn món' : 'Choose item'}</option>
            {#each list as id}<option value={id} disabled={assigned.includes(id) && assigned[i] !== id}>
                {item(id)}
              </option>{/each}
          </select>
          {#if assigned[i] !== -1}<div class="prompt">{vi ? station.hint : station.cue}</div>{/if}
        </div>
      {/each}
      <div class="lab-action">
        <span role="status">{assigned.filter((n) => n >= 0).length}/5</span><button
          class="primary"
          disabled={!complete}
          onclick={walk}
        >
          {vi ? 'Ẩn danh sách và đi qua 5 trạm' : 'Hide List & Walk Palace'}
        </button>
      </div>
    {:else if phase === 'walk'}
      <div class="walk">
        <span class="eyebrow">{vi ? 'Trạm' : 'Station'} {step + 1} / 5</span>
        <Room index={step} />
        <h3 aria-live="polite">{stations[step][locale]}</h3>
        <form
          onsubmit={(e) => {
            e.preventDefault();
            record();
          }}
        >
          <label for="recall">{vi ? 'Bạn đã đặt gì ở đây?' : 'What did you leave here?'}</label>
          <select id="recall" bind:value={choice}>
            <option value={-1}>{vi ? 'Không nhớ' : 'I don’t remember'}</option>
            {#each options as id}<option value={id}>{item(id)}</option>{/each}
          </select>
          <button class="primary">
            {step === 4 ? (vi ? 'Kiểm tra' : 'Check answers') : vi ? 'Trạm tiếp theo' : 'Next station'} →
          </button>
        </form>
      </div>
    {:else}
      <h3 role="status">{vi ? 'Số trạm nhớ đúng' : 'Stations remembered'}: {score}/5</h3>
      {#each stations as station, i}
        <div class="result">
          <Room index={i} />
          <div>
            <b>{station[locale]}</b>
            <div class={assigned[i] === recalled[i] ? 'success' : 'mistake'}>
              {assigned[i] === recalled[i] ? '✓' : '×'}
              {item(assigned[i])}
            </div>
            {#if assigned[i] !== recalled[i]}<small>
                {vi ? 'Bạn chọn' : 'Your choice'}: {recalled[i] < 0 ? '—' : item(recalled[i])}
              </small>{/if}
          </div>
        </div>
      {/each}
      <div class="lab-action">
        <button class="secondary" onclick={reset}>
          {vi ? 'Thử danh sách mới' : 'Try a new list'}
        </button><a class="primary" href={getLocalizedPath('/daily/', locale)}>
          {vi ? 'Thử thách hôm nay' : 'Daily Challenge'} →
        </a>
      </div>
    {/if}
  </div>
</LabFrame>

<style>
  .panel {
    outline: none;
    scroll-margin-block: 18px;
  }
  .intro,
  .list,
  .result {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
  }
  .intro {
    justify-content: space-between;
  }
  .intro button {
    font-size: 0.9rem;
  }
  .list {
    gap: 7px;
  }
  .list span {
    font-size: 0.89rem;
    font-weight: 700;
    background: var(--bg-surface);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 6px 10px;
  }
  .list .placed {
    color: var(--success);
  }
  .location,
  .result {
    border-top: 1px solid var(--border);
    padding: 12px 0;
  }
  .location {
    display: grid;
    grid-template-columns: 54px 1fr minmax(135px, 38%);
    gap: 8px 13px;
    align-items: center;
  }
  .location :global(svg),
  .result :global(svg) {
    width: 50px;
    height: 50px;
  }
  .location label {
    font-weight: 700;
  }
  .location select {
    font-size: 0.97rem;
  }
  .prompt {
    grid-column: 2/-1;
    font-size: 0.9rem;
    background: var(--bg-subtle);
    padding: 8px 12px;
    border-radius: 9px;
    color: var(--ink-secondary);
  }
  .walk {
    text-align: center;
    padding-block: 10px;
  }
  .walk :global(svg) {
    width: 86px;
    height: 86px;
    margin: 16px auto;
  }
  .walk h3 {
    margin: 14px 0;
  }
  .walk select {
    display: block;
    max-width: 300px;
    margin: 12px auto 20px;
  }
  .result {
    gap: 17px;
  }
  .result small {
    color: var(--ink-muted);
  }
  @media (max-width: 550px) {
    .location {
      grid-template-columns: 44px 1fr;
      gap: 6px 12px;
    }
    .location :global(svg) {
      grid-row: 1/3;
      width: 44px;
    }
    .location select {
      grid-column: 2;
    }
    .location .prompt {
      grid-column: 1/-1;
    }
    .list {
      gap: 6px;
    }
    .list span {
      padding: 5px 8px;
    }
  }
</style>
