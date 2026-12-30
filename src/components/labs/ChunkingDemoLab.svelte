<script lang="ts">
  import { tick } from 'svelte';
  import { getLocalizedPath, type Locale } from '../../lib/i18n/ui';
  import { displaySequence, leadingDigits, recallStages, studyMs } from '../../lib/labs/chunking';
  import LabFrame from './LabFrame.svelte';
  let { locale }: { locale: Locale } = $props();
  const vi = $derived(locale === 'vi');
  const names = $derived(vi ? ['Không chia nhóm', 'Chia nhóm'] : ['Ungrouped', 'Chunked']);
  let phase = $state<'intro' | 'study' | 'recall' | 'next' | 'result'>('intro');
  let round = $state<0 | 1>(0);
  let answer = $state('');
  let guesses = $state(['', '']);
  const scores = $derived(recallStages.map((s, i) => leadingDigits(s, guesses[i])));
  let left = $state(studyMs);
  let field: HTMLInputElement | undefined = $state();
  let panel: HTMLDivElement;
  function start(n: 0 | 1) {
    if (n === 0) guesses = ['', ''];
    round = n;
    answer = '';
    phase = 'study';
    left = studyMs;
    void tick().then(() => panel.scrollIntoView({ block: 'nearest' }));
  }
  $effect(() => {
    if (phase !== 'study') return;
    const end = performance.now() + studyMs;
    const animation = setInterval(() => (left = Math.max(0, end - performance.now())), 50);
    const deadline = setTimeout(() => {
      phase = 'recall';
      void tick().then(() => field?.focus({ preventScroll: true }));
    }, studyMs);
    return () => {
      clearInterval(animation);
      clearTimeout(deadline);
    };
  });
  function submit() {
    guesses[round] = answer;
    phase = round === 0 ? 'next' : 'result';
    void tick().then(() => panel.focus({ preventScroll: true }));
  }
</script>

<LabFrame {locale} title={vi ? 'So sánh trong 30 giây' : '30-second chunking demo'}>
  <div class="comparison" bind:this={panel} tabindex="-1">
    {#if phase === 'intro'}
      <div class="phases">
        {#each names as name, i}<div>
            <b>{i ? 'B' : 'A'}</b>{name}<small>12 {vi ? 'chữ số · 6 giây' : 'digits · 6 seconds'}</small>
          </div>{/each}
      </div>
      <p>
        {vi
          ? 'Nhập dãy số sau khi nó biến mất. Điểm tính từ đầu đến ngay trước chữ số sai đầu tiên.'
          : 'Enter each number once it disappears. Your score stops at the first incorrect digit.'}
      </p>
      <button class="primary" onclick={() => start(0)}>
        {vi ? 'Bắt đầu lượt A' : 'Start round A'} →
      </button>
    {:else if phase === 'study'}
      <span class="eyebrow">{round ? 'B' : 'A'} · {names[round]}</span>
      <div class="sequence" aria-live="polite">{displaySequence(round)}</div>
      <progress value={left} max={studyMs} aria-label={vi ? 'Thời gian còn lại' : 'Time left'}
      ></progress>
      <p>{Math.ceil(left / 1000)} {vi ? 'giây' : 's'}</p>
    {:else if phase === 'recall'}
      <form
        onsubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label for="lab-digits">
          {vi ? 'Nhập các chữ số bạn nhớ theo thứ tự' : 'Enter what you remember in order'}
        </label>
        <input
          id="lab-digits"
          bind:this={field}
          type="text"
          inputmode="numeric"
          autocomplete="off"
          value={answer}
          oninput={(e) =>
            (answer = e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '').slice(0, 12))}
        />
        <button class="primary">
          {!answer ? (vi ? 'Không nhớ' : 'I don’t remember') : vi ? 'Xác nhận' : 'Submit'}
        </button>
      </form>
    {:else if phase === 'next'}
      <h3 role="status">{names[0]}: {scores[0]}/12</h3>
      <p>
        {vi
          ? 'Lần này, đọc theo bốn nhóm, mỗi nhóm ba chữ số.'
          : 'This time, read the number as four groups of three.'}
      </p>
      <button class="primary" onclick={() => start(1)}>
        {vi ? 'Bắt đầu lượt B' : 'Start round B'} →
      </button>
    {:else}
      <h3 role="status">{names[0]}: {scores[0]}/12 {vi ? 'so với' : 'vs'} {names[1]}: {scores[1]}/12</h3>
      <div class="phases">
        {#each scores as score, i}
          <div>
            <div class="track" aria-hidden="true">
              <span style:height={`${(score / 12) * 100}%`}></span>
            </div>
            <strong>{names[i]} · {score}/12</strong>
            <small>
              {vi ? 'Dãy gốc' : 'Original'}: {recallStages[i]}<br />{vi ? 'Bạn nhập' : 'Your entry'}: {guesses[
                i
              ] || '—'}
            </small>
          </div>
        {/each}
      </div>
      <div class="lab-action">
        <button class="secondary" onclick={() => start(0)}>{vi ? 'Thử lại' : 'Retry'}</button>
        <a class="primary" href={getLocalizedPath('/tests/number-memory/', locale)}>
          {vi ? 'Kiểm tra trí nhớ số đầy đủ →' : 'Try Full Number Memory Test →'}
        </a>
      </div>
    {/if}
  </div>
</LabFrame>

<style>
  .comparison {
    outline: none;
    text-align: center;
    min-height: 250px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    font-variant-numeric: tabular-nums;
    scroll-margin: 20px;
  }
  .phases {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    width: 100%;
  }
  .phases > div {
    border: 1px solid var(--border);
    border-radius: 16px;
    display: grid;
    gap: 8px;
    padding: 16px 9px;
    font-weight: 700;
    background: var(--bg-surface);
  }
  .phases b {
    font-size: 1.6rem;
    color: var(--accent);
  }
  .phases small {
    font-weight: 500;
    font-size: 0.86rem;
    color: var(--ink-muted);
    overflow-wrap: anywhere;
  }
  .comparison h3 {
    margin: 0 0 10px;
  }
  .sequence {
    font-size: clamp(1.18rem, 4.5vw, 2.5rem);
    font-weight: 800;
    letter-spacing: 0.018em;
    word-spacing: 0.02em;
    white-space: pre-wrap;
    line-height: 1.5;
    margin: 20px 0;
    color: var(--accent);
  }
  progress {
    accent-color: var(--accent);
    height: 10px;
    width: 76%;
  }
  form {
    width: 100%;
  }
  form label {
    font-size: 1.1rem;
    font-weight: 700;
  }
  form input {
    display: block;
    width: min(100%, 375px);
    margin: 20px auto;
    text-align: center;
    font-weight: 700;
    font-size: 1.55rem;
    letter-spacing: 0.045em;
  }
  .phases .track {
    height: 130px;
    border-radius: 8px;
    background: var(--bg-subtle);
    width: 60px;
    justify-self: center;
    display: flex;
    align-items: end;
  }
  .track span {
    background: var(--accent);
    border-radius: 8px;
    width: 100%;
  }
  .phases > div + div .track span {
    background: var(--success);
  }
  @media (max-width: 530px) {
    .phases {
      gap: 7px;
    }
    .phases > div {
      padding: 12px 5px;
      font-size: 0.91rem;
    }
    .phases small {
      font-size: 0.78rem;
    }
    .sequence {
      font-size: clamp(0.9rem, 4.05vw, 1.3rem);
    }
  }
</style>
