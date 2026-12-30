<script lang="ts">
  import { tick } from 'svelte';
  import PracticeShell from './PracticeShell.svelte';
  import { PracticeSession, type GameProps } from '../../lib/game/session.svelte';
  import { numberId, numberDeck, displayMs, compareDigits } from '../../lib/game/number-memory';
  import { playTileClick, playSuccessChime, playSoftError } from '../../lib/game/audio';
  let props: GameProps = $props();
  const vi = $derived(props.locale === 'vi');
  const game = new PracticeSession(numberId);
  let level = $state(1),
    answer = $state(''),
    phase = $state<'study' | 'answer' | 'correct'>('study'),
    left = $state(1);
  let deck = $state.raw<string[]>([]);
  const number = $derived(deck[level - 1] ?? '');
  const verdict = $derived(compareDigits(number, answer));
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Backspace', '0', 'Enter'];
  let control: HTMLButtonElement | undefined = $state();
  function study() {
    phase = 'study';
    answer = '';
    left = 1;
    game.status = `${vi ? 'Cấp' : 'Level'} ${level} / 30 · ${vi ? 'Ghi nhớ' : 'Memorize'}`;
    game.after(
      displayMs(level, game.relaxed),
      () => {
        phase = 'answer';
        game.status = vi
          ? `Nhập lại ${level} chữ số`
          : `Recall ${level} ${level === 1 ? 'digit' : 'digits'}`;
      },
      (v) => (left = v),
    );
  }
  function start() {
    deck = numberDeck(game.mode, game.date);
    level = 1;
    study();
  }
  function press(key: string) {
    if (!game.active || phase !== 'answer' || !keys.includes(key)) return false;
    if (key === 'Backspace') answer = answer.slice(0, -1);
    else if (key === 'Enter') {
      if (!answer.length) return true;
      const { span, passed, ended, hits, percentile } = verdict;
      if (passed) playSuccessChime();
      else playSoftError();
      if (ended) {
        const earlier = (level * (level - 1)) / 2;
        game.finish({
          score: span,
          percentile,
          accuracyPct: Math.round((100 * (earlier + hits)) / (earlier + level)),
          label: vi ? `Nhớ đúng ${span} chữ số` : `Digit span: ${span}`,
        });
      } else {
        phase = 'correct';
        game.status = vi ? 'Chính xác!' : 'Correct!';
        void tick().then(() => control?.focus({ preventScroll: true }));
      }
    } else if (answer.length < level) {
      answer += key;
      playTileClick(Number(key));
    }
    return true;
  }
  function shortcut(key: string, e: KeyboardEvent) {
    if (e.repeat && key !== 'Backspace') return false;
    if (key === 'Enter' && e.target instanceof HTMLButtonElement && answer.length < level) return false;
    return press(key);
  }
  // This visual guide is illustrative. The displayed percentile is always the lookup table value.
  const x = (n: number) => 24 + Math.min(14, n) * 28;
  const y = (n: number) => 127 - 98 * Math.exp(-0.5 * ((n - 7) / 2.24) ** 2);
  const curve = Array.from(
    { length: 141 },
    (_, i) => `${x(i / 10).toFixed(2)},${y(i / 10).toFixed(2)}`,
  ).join(' ');
</script>

<PracticeShell
  {...props}
  {game}
  {start}
  {shortcut}
  headline={vi ? 'Bạn nhớ được bao nhiêu số?' : 'How many digits can you hold?'}
  intro={vi
    ? 'Bắt đầu từ một chữ số. Khi số biến mất, nhập lại đúng thứ tự. Mỗi lần đúng, dãy số dài thêm một chữ số.'
    : 'Start with one digit. When it disappears, type it back. Each correct answer adds one more digit, up to 30.'}
>
  {#snippet preview()}
    <div class="sample" aria-hidden="true">
      {#each [7, 2, 9] as n}<b>{n}</b>{/each}
    </div>
  {/snippet}
  {#if game.state === 'done'}
    <h2>
      {verdict.passed
        ? vi
          ? 'Đã chinh phục 30 chữ số!'
          : 'All 30 digits recalled!'
        : vi
          ? `Dãy dài nhất: ${verdict.span} chữ số`
          : `Longest span: ${verdict.span} ${verdict.span === 1 ? 'digit' : 'digits'}`}
    </h2>
    <div class="diff">
      {#each [false, true] as submitted}
        <div>
          <b>{submitted ? (vi ? 'Bạn nhập' : 'Your answer') : vi ? 'Dãy gốc' : 'Original number'}</b>
          <div class="line">
            {#each verdict.diff as item}<span class={{ miss: !item.match }}>
                {submitted ? item.response : item.digit}
              </span>{/each}
          </div>
        </div>
      {/each}
    </div>
    {#if !verdict.passed}<p>
        {vi ? 'Gạch chân đánh dấu vị trí sai.' : 'Underlined digits mark a mismatch.'}
      </p>{/if}
    <figure>
      <svg
        viewBox="0 0 440 166"
        role="img"
        aria-label={vi
          ? `Bạn: ${verdict.span}, trung bình tham khảo: 7`
          : `You: ${verdict.span}, reference average: 7`}
      >
        <polygon points={`24,127 ${curve} 416,127`} fill="var(--accent-soft)" />
        <polyline points={curve} stroke="var(--accent)" stroke-width="3" fill="none" />
        <path d="M24 127H416M220 29V127" stroke="var(--ink-muted)" stroke-dasharray="4 4" />
        {#each [0, 4, 7, 10, 14] as n}<text text-anchor="middle" x={x(n)} y="150">
            {n}{n === 14 ? '+' : ''}
          </text>{/each}
        <line
          x1={x(verdict.span)}
          x2={x(verdict.span)}
          y1={y(verdict.span)}
          y2="127"
          stroke="var(--success)"
          stroke-width="3"
        />
        <circle
          cx={x(verdict.span)}
          cy={y(verdict.span)}
          r="7"
          fill="var(--success)"
          stroke="white"
          stroke-width="2"
        />
        <text
          x={Math.max(50, Math.min(390, x(verdict.span)))}
          y={y(verdict.span) - 13}
          text-anchor="middle"
          font-weight="700"
        >
          {vi ? 'Bạn' : 'You'}: {verdict.span}
        </text>
      </svg>
      <figcaption>
        {vi
          ? 'Đường cong minh họa · Trung bình tham khảo: 7 chữ số'
          : 'Illustrative curve · Reference average: 7 digits'}
      </figcaption>
    </figure>
  {:else if phase === 'study'}
    <h2>{vi ? 'Ghi nhớ dãy số' : 'Remember the number'}</h2>
    <div class={{ digits: true, long: level > 12 }}>{number}</div>
    <progress value={left} max="1" aria-label={vi ? 'Thời gian còn lại' : 'Study time left'}></progress>
  {:else if phase === 'answer'}
    <h2>{vi ? 'Dãy số vừa rồi là gì?' : 'What was the number?'}</h2>
    <output aria-live="polite">{answer}{'·'.repeat(level - answer.length)}</output>
    <div class="pad" data-columns="3">
      {#each keys as key}
        <button
          class={{ send: key === 'Enter' }}
          aria-label={key === 'Enter'
            ? vi
              ? 'Xác nhận'
              : 'Submit'
            : key === 'Backspace'
              ? vi
                ? 'Xóa'
                : 'Backspace'
              : key}
          disabled={key.length > 1 && !answer.length}
          onclick={() => press(key)}
        >
          {key === 'Enter' ? '↵' : key === 'Backspace' ? '⌫' : key}
        </button>
      {/each}
    </div>
  {:else}
    <h2>{vi ? 'Chính xác!' : 'Exactly right!'}</h2>
    <p class="digits">{number}</p>
    <button
      class="primary"
      bind:this={control}
      onclick={() => {
        level++;
        study();
      }}
    >
      {vi ? 'Cấp tiếp theo' : 'Next level'} · {level + 1} →
    </button>
  {/if}
</PracticeShell>

<style>
  .sample,
  .line {
    display: flex;
    justify-content: center;
  }
  .sample {
    gap: 4%;
    width: 100%;
  }
  .sample b {
    display: grid;
    place-items: center;
    width: 26%;
    max-width: 94px;
    aspect-ratio: 0.8;
    border-radius: 16px;
    color: var(--accent);
    background: white;
    box-shadow:
      0 5px 0 #b4adee,
      0 12px 25px #3730a320;
    font-size: clamp(2rem, 5vw, 4rem);
    font-weight: 800;
    transform: rotate(-9deg);
  }
  .sample b:nth-child(2) {
    transform: translateY(-10%);
    color: white;
    background: var(--accent);
    box-shadow: 0 5px 0 #282378;
  }
  .sample b:last-child {
    transform: rotate(9deg);
  }
  .digits,
  output {
    font-size: clamp(2.1rem, 6vw, 4.7rem);
    line-height: 1.2;
    font-weight: 800;
    letter-spacing: 0.05em;
    color: var(--accent);
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
    max-width: 100%;
  }
  .digits.long {
    font-size: clamp(1.7rem, 3.8vw, 3rem);
  }
  output {
    font-size: 1.7rem;
    padding: 9px 14px;
    border-radius: 12px;
    min-width: min(100%, 280px);
    background: var(--panel);
    border: 1px solid var(--border);
  }
  progress {
    width: min(90%, 420px);
    height: 10px;
    accent-color: var(--accent);
  }
  .pad {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 9px;
    width: min(100%, 299px);
  }
  .pad button {
    font-weight: 750;
    font-size: 1.3rem;
    min-height: 50px;
    min-width: 48px;
    border: var(--outline);
    border-radius: 12px;
    box-shadow: 0 2px var(--edge);
  }
  .pad .send {
    background: var(--accent);
    color: white;
    border-color: var(--accent);
  }
  .pad button:not(.send):hover {
    background: var(--bg-subtle);
  }
  .diff {
    width: min(100%, 780px);
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .diff > div {
    background: var(--bg-subtle);
    border-radius: 15px;
    padding: 12px 6px;
  }
  .line {
    flex-wrap: wrap;
    margin-top: 5px;
    font-variant-numeric: tabular-nums;
    color: var(--success);
    font-size: clamp(1rem, 2vw, 1.45rem);
    font-weight: 800;
  }
  .line span {
    min-width: 1ch;
  }
  .miss {
    color: var(--danger);
    text-decoration: underline 3px;
    text-underline-offset: 4px;
  }
  figure {
    width: min(100%, 450px);
    font-size: 0.91rem;
  }
  figure svg {
    width: 100%;
    fill: var(--ink-primary);
    font-size: 16px;
  }
  @media (max-width: 660px) {
    .sample b {
      width: 61px;
    }
    .sample {
      gap: 11px;
    }
    .digits {
      font-size: 1.75rem;
    }
  }
</style>
