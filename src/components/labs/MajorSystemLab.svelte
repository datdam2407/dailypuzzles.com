<script lang="ts">
  import { tick } from 'svelte';
  import type { Locale } from '../../lib/i18n/ui';
  import { convertMajor, majorQuiz, pegEntries, type QuizCard } from '../../lib/labs/major-system';
  import LabFrame from './LabFrame.svelte';
  let { locale }: { locale: Locale } = $props();
  const vi = $derived(locale === 'vi');
  let value = $state('021323');
  let mode = $state<'convert' | 'quiz'>('convert');
  const output = $derived(convertMajor(value, locale));
  let cards = $state.raw<QuizCard[]>([]);
  let index = $state(0),
    answer = $state(''),
    points = $state(0);
  const current = $derived(cards[index]);
  let nextButton: HTMLButtonElement | undefined = $state();
  let panel: HTMLDivElement | undefined = $state();
  function focus() {
    void tick().then(() => panel?.focus({ preventScroll: true }));
  }
  function quiz() {
    mode = 'quiz';
    index = 0;
    answer = '';
    points = 0;
    cards = majorQuiz(locale);
    focus();
  }
  function choose(choice: string) {
    if (answer || !current) return;
    answer = choice;
    if (choice === current.correct) points++;
    void tick().then(() => nextButton?.focus({ preventScroll: true }));
  }
  function next() {
    index++;
    answer = '';
    focus();
  }
</script>

<LabFrame {locale} title={vi ? 'Phụ âm và hình ảnh' : 'Major System lab'}>
  <div class="modes" role="group" aria-label={vi ? 'Chọn bài tập' : 'Exercise'}>
    <button aria-pressed={mode === 'convert'} onclick={() => (mode = 'convert')}>
      {vi ? 'Đổi chữ số' : 'Converter'}
    </button>
    <button
      aria-pressed={mode === 'quiz'}
      onclick={() => {
        if (mode !== 'quiz') quiz();
      }}
    >
      {vi ? 'Đố vui 5 thẻ' : '5-Card Flash Quiz'}
    </button>
  </div>
  {#if mode === 'convert'}
    <div class="convert">
      <label for="major-input">{vi ? 'Nhập từ 2 đến 6 chữ số' : 'Enter 2–6 digits'}</label>
      <div class="field">
        <input
          id="major-input"
          type="text"
          autocomplete="off"
          inputmode="numeric"
          {value}
          oninput={(e) =>
            (value = e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '').slice(0, 6))}
          aria-describedby="code-note"
        />
        <button
          class="secondary"
          onclick={() => {
            value = '';
            document.getElementById('major-input')?.focus();
          }}
        >
          {vi ? 'Xóa' : 'Clear'}
        </button>
      </div>
      <div aria-live="polite" aria-atomic="true">
        {#if output}
          <div class="digits">
            {#each output.digits as digit}<div>
                <b>{digit.digit}</b><span>{digit.sound}</span>
              </div>{/each}
          </div>
          <div class="pairs">
            {#each output.pairs as pair}
              <div>
                <small>{pair.code} → {pair.sounds}</small>
                <strong>
                  {pair.word ??
                    (pair.code.length === 1
                      ? vi
                        ? 'Âm lẻ'
                        : 'Single sound'
                      : vi
                        ? 'Tự đặt từ'
                        : 'Make a peg')}
                </strong>
              </div>
            {/each}
          </div>
        {:else}
          <p>
            {vi
              ? 'Hãy thử 02 hoặc 0213. Số 0 đầu dãy được giữ nguyên.'
              : 'Try 02 or 0213. Leading zeros are preserved.'}
          </p>
        {/if}
      </div>
      <p class="lab-note" id="code-note">
        {vi
          ? 'Các từ dưới đây chỉ là ví dụ gợi âm ban đầu. Một số từ gợi hình ảnh chứ không khớp hoàn toàn với cả hai phụ âm. Nếu chưa có từ mẫu, hãy tự chọn một hình ảnh dễ nhớ.'
          : 'These starter pegs are examples, not the only possible words. For a pair outside 00–24, make a word from the suggested sounds.'}
      </p>
      <details>
        <summary>{vi ? 'Xem bảng từ gợi nhớ mẫu' : 'View the 25 starter pegs'}</summary>
        <div class="dictionary">
          {#each pegEntries(locale) as [code, word]}<span><b>{code}</b> {word}</span>{/each}
        </div>
      </details>
    </div>
  {:else}
    <div class="quiz" bind:this={panel} tabindex="-1">
      {#if current}
        <div class="tracker">
          {vi ? 'Thẻ' : 'Card'}
          {index + 1}/5 <span>{vi ? 'Điểm' : 'Score'}: {points}/5</span>
        </div>
        <p>
          {current.kind === 'word'
            ? vi
              ? 'Từ gợi nhớ này ứng với cặp số nào?'
              : 'Which pair does this peg represent?'
            : vi
              ? 'Chữ số này ứng với âm nào?'
              : 'Which consonant sound matches this digit?'}
        </p>
        <div class="prompt">{current.prompt}</div>
        <div class="choices">
          {#each current.choices as choice}
            <button
              class={[
                'secondary',
                {
                  correct: answer && choice === current.correct,
                  wrong: answer === choice && choice !== current.correct,
                },
              ]}
              disabled={!!answer}
              onclick={() => choose(choice)}
            >
              {choice}{answer && choice === current.correct ? ' ✓' : answer === choice ? ' ×' : ''}
            </button>
          {/each}
        </div>
        <div aria-live="polite">
          {#if answer}
            <p class={answer === current.correct ? 'success' : 'mistake'}>
              {answer === current.correct
                ? vi
                  ? 'Chính xác!'
                  : 'Correct!'
                : (vi ? 'Đáp án đúng: ' : 'Correct answer: ') + current.correct}
            </p>
            <button class="primary" onclick={next} bind:this={nextButton}>
              {index === 4 ? (vi ? 'Xem điểm' : 'See score') : vi ? 'Thẻ tiếp theo' : 'Next card'} →
            </button>
          {/if}
        </div>
      {:else}
        <h3>{vi ? 'Kết quả' : 'Quiz complete'}</h3>
        <div class="prompt" role="status">{points} / 5</div>
        <div class="lab-action">
          <button class="primary" onclick={quiz}>{vi ? 'Thử 5 thẻ mới' : 'Try 5 more'}</button><button
            class="secondary"
            onclick={() => (mode = 'convert')}
          >
            {vi ? 'Đổi chữ số' : 'Back to converter'}
          </button>
        </div>
      {/if}
    </div>
  {/if}
</LabFrame>

<style>
  .modes,
  .field,
  .tracker {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .modes {
    padding: 5px;
    background: var(--bg-subtle);
    border-radius: 14px;
    margin-bottom: 21px;
    border: 1px solid var(--edge);
  }
  .modes button {
    flex: 1;
    display: grid;
    place-items: center;
    font-size: 0.95rem;
    font-weight: 700;
    border-radius: 10px;
    color: var(--ink-secondary);
    padding: 8px 12px;
    line-height: 1.36;
  }
  .modes [aria-pressed='true'] {
    background: var(--accent);
    color: white;
    box-shadow: var(--shadow);
  }
  label,
  .tracker {
    font-weight: 700;
    font-size: 0.96rem;
  }
  .field {
    margin: 8px 0 16px;
  }
  .field input {
    font-size: 1.26rem;
    letter-spacing: 0.12em;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    min-width: 0;
  }
  .field button {
    flex-shrink: 0;
  }
  .digits,
  .pairs,
  .choices,
  .dictionary {
    display: grid;
    gap: 10px;
  }
  .digits {
    grid-template-columns: repeat(auto-fit, minmax(48px, 1fr));
    margin: 10px 0;
  }
  .digits div {
    display: grid;
    text-align: center;
    gap: 5px;
    padding: 7px 2px 9px;
    border-radius: 12px;
    background: var(--bg-surface);
    border: 1px solid var(--border);
  }
  .digits b {
    font-size: 1.53rem;
    line-height: 1.3;
    color: var(--accent);
  }
  .digits span {
    font-weight: 700;
    font-size: 0.92rem;
  }
  .pairs {
    grid-template-columns: repeat(auto-fit, minmax(114px, 1fr));
  }
  .pairs div {
    display: grid;
    align-content: center;
    text-align: center;
    background: var(--panel);
    border-radius: 12px;
    gap: 4px;
    padding: 12px 4px;
  }
  .pairs small {
    color: var(--ink-secondary);
    font-size: 0.81rem;
  }
  .pairs strong {
    font-size: 1.14rem;
  }
  .dictionary {
    grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
    font-size: 0.93rem;
    padding: 6px 0 18px;
  }
  .dictionary b {
    color: var(--accent);
    margin-right: 5px;
  }
  .quiz {
    text-align: center;
    outline: none;
  }
  .tracker {
    justify-content: space-between;
    color: var(--ink-muted);
  }
  .prompt {
    font-weight: 800;
    font-size: 2.5rem;
    margin: 12px 0 20px;
    letter-spacing: -0.03em;
    color: var(--accent);
  }
  .choices {
    grid-template-columns: 1fr 1fr;
    margin: 10px auto 22px;
    max-width: 418px;
  }
  .choices button {
    font-size: 1.2rem;
    font-weight: 750;
  }
  .choices .secondary.correct {
    background: var(--success);
    color: white;
  }
  .choices .secondary.wrong {
    color: var(--danger);
    border-color: var(--danger);
    text-decoration: line-through;
  }
  @media (max-width: 540px) {
    .digits {
      gap: 6px;
      grid-template-columns: repeat(auto-fit, minmax(39px, 1fr));
    }
    .digits span {
      font-size: 0.78rem;
    }
    .modes button {
      font-size: 0.84rem;
      padding-inline: 6px;
    }
    .field button {
      padding-inline: 13px;
    }
    .pairs {
      gap: 6px;
      grid-template-columns: repeat(auto-fit, minmax(90px, 1fr));
    }
    .pairs small {
      font-size: 0.76rem;
    }
    .pairs strong {
      font-size: 1rem;
    }
  }
</style>
