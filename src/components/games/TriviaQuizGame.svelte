<script lang="ts">
  import { tick } from 'svelte';
  import PracticeShell from './PracticeShell.svelte';
  import { PracticeSession, type GameProps } from '../../lib/game/session.svelte';
  import { playSuccessChime } from '../../lib/game/audio';
  import { createSeededRng } from '../../lib/game/prng';
  import type { TriviaTopic } from '../../lib/game/trivia-bank';
  import {
    TRIVIA_FILTERS,
    TRIVIA_LENGTH,
    TRIVIA_LIMIT_MS,
    answerTrivia,
    createTriviaQuiz,
    nextTriviaQuestion,
    triviaView,
    type TriviaFilter,
    type TriviaQuiz,
  } from '../../lib/game/trivia-quiz';

  let props: GameProps = $props();
  const game = new PracticeSession('trivia-quiz', true);
  const vi = $derived(props.locale === 'vi');
  const filters = $derived<Record<TriviaFilter, string>>({
    mix: vi ? 'Tổng hợp' : 'All Mix',
    'science-nature': vi ? 'Khoa học & Tự nhiên' : 'Science & Nature',
    'world-history': vi ? 'Thế giới & Lịch sử' : 'World & History',
    general: vi ? 'Kiến thức chung' : 'General',
  });
  const topics = $derived<Record<TriviaTopic, string>>({
    geography: vi ? 'Địa lý' : 'Geography',
    history: vi ? 'Lịch sử' : 'History',
    science: vi ? 'Khoa học' : 'Science',
    nature: vi ? 'Tự nhiên' : 'Nature',
    arts: vi ? 'Văn học & Nghệ thuật' : 'Literature & Arts',
    everyday: vi ? 'Đời sống' : 'Everyday life',
  });
  const intro = $derived(
    game.relaxed
      ? vi
        ? 'Chọn chủ đề và trả lời mười câu hỏi. Không giới hạn thời gian, mỗi câu đều có lời giải thích.'
        : 'Pick a topic and answer ten questions at your own pace. Get a short explanation after every answer.'
      : vi
        ? 'Bạn có 15 giây cho mỗi câu hỏi. Đồng hồ dừng khi bạn đọc lời giải thích.'
        : 'You have 15 seconds per question. The clock stops while you read each explanation.',
  );

  let filter = $state<TriviaFilter>('mix');
  let quiz = $state.raw<TriviaQuiz>();
  let seconds = $state(TRIVIA_LIMIT_MS / 1000);
  let width = $state(0);
  let startedAt = 0;
  let nextButton = $state<HTMLButtonElement>();
  let grid = $state<HTMLDivElement>();
  const view = $derived(quiz && triviaView(quiz));

  function start() {
    const rng = createSeededRng(game.mode, `${game.id}-${props.locale}-${filter}`, game.date);
    showQuestion(createTriviaQuiz(props.locale, filter, rng));
  }

  function status(index: number, score: number) {
    return `${vi ? 'Câu' : 'Question'} ${index + 1}/${TRIVIA_LENGTH} · ${vi ? 'Điểm' : 'Score'} ${score}`;
  }

  function showQuestion(current: TriviaQuiz) {
    quiz = current;
    game.status = status(current.index, triviaView(current).score);
    if (game.relaxed) return;
    startedAt = game.elapsedMs();
    seconds = TRIVIA_LIMIT_MS / 1000;
    // PracticeSession pauses this clock when the tab is hidden. A response replaces
    // the immutable question state, so its old deadline can never mark another answer.
    game.after(
      TRIVIA_LIMIT_MS,
      () => {
        if (current === quiz && !game.relaxed) choose(null);
      },
      (fraction) => {
        if (current === quiz) seconds = Math.ceil((fraction * TRIVIA_LIMIT_MS) / 1000);
      },
    );
  }

  function choose(choice: number | null) {
    if (!game.active || !quiz || view?.answered) return;
    const elapsed = game.relaxed
      ? undefined
      : choice === null
        ? TRIVIA_LIMIT_MS
        : game.elapsedMs() - startedAt;
    const next = answerTrivia(quiz, choice, elapsed);
    if (next === quiz) return;
    quiz = next;
    const result = triviaView(next);
    if (result.correct) playSuccessChime();
    if (result.finished) {
      const { score, accuracyPct } = result;
      game.finish({
        score,
        accuracyPct,
        label: vi ? `Đúng ${score}/${TRIVIA_LENGTH} câu` : `${score}/${TRIVIA_LENGTH} correct`,
      });
      return;
    }
    game.status = status(next.index, result.score);
    void tick().then(() => nextButton?.focus());
  }

  function advance() {
    if (!game.active || !quiz || !view?.answered) return;
    showQuestion(nextTriviaQuestion(quiz));
    void tick().then(() => grid?.querySelector('button')?.focus());
  }

  function shortcut(key: string, event: KeyboardEvent) {
    if (event.isComposing) return false;
    if (event.repeat && (key === 'Enter' || key === ' ')) return true;
    if (view?.answered && key === 'Enter') {
      advance();
      return true;
    }
    const digit = event.code.startsWith('Numpad') ? event.code.slice(6) : key;
    if (!/^[1-4]$/.test(digit)) return false;
    if (!event.repeat) choose(Number(digit) - 1);
    return true;
  }
</script>

<PracticeShell
  {...props}
  {game}
  {start}
  {shortcut}
  {intro}
  headline={vi ? 'Đố vui kiến thức' : 'Trivia Quiz'}
>
  {#snippet preview()}
    <svg class="illustration" viewBox="0 0 320 244" fill="none" aria-hidden="true">
      <g transform="rotate(10 160 120)">
        <rect x="81" y="24" width="171" height="195" rx="19" fill="#988cfc" />
        <rect x="82" y="18" width="171" height="195" rx="19" fill="#b8b0ff" />
      </g>
      <g transform="rotate(-8 150 120)">
        <rect x="58" y="28" width="177" height="193" rx="19" fill="#ddd9ff" />
        <rect
          x="58"
          y="21"
          width="177"
          height="193"
          rx="19"
          fill="white"
          stroke="#ddd9ff"
          stroke-width="2"
        />
        <rect x="75" y="40" width="48" height="48" rx="14" fill="var(--accent)" />
        <path
          d="M91 57c.5-9 17-10 17 0 0 7-9 6-9 13m0 7v.1"
          stroke="white"
          stroke-width="5"
          stroke-linecap="round"
        />
        <path d="M138 56h74m-74 15h46" stroke="#716aba" stroke-width="7" stroke-linecap="round" />
        <rect x="75" y="121" width="143" height="26" rx="10" fill="#cbf4e7" />
        <circle cx="91" cy="107" r="7" stroke="#bbb8de" stroke-width="3" />
        <circle cx="91" cy="134" r="9" fill="#047857" />
        <path
          d="m87 134 3 3 5-6"
          stroke="white"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <circle cx="91" cy="161" r="7" stroke="#bbb8de" stroke-width="3" />
        <circle cx="91" cy="188" r="7" stroke="#bbb8de" stroke-width="3" />
        <path
          d="M111 107h80M111 161h90M111 188h58"
          stroke="#d8d6ee"
          stroke-width="7"
          stroke-linecap="round"
        />
        <path d="M111 134h67" stroke="#047857" stroke-width="7" stroke-linecap="round" />
      </g>
      <g transform="translate(249 178) rotate(18)" stroke="#145b72" stroke-width="3.5">
        <circle r="40" fill="#8de6e7" />
        <ellipse rx="18" ry="40" />
        <path d="M-40 0h80M-34-20Q0-10 34-20M-34 20Q0 10 34 20" />
      </g>
      <path
        d="M266 33q2 17 17 19-15 2-17 19-2-17-17-19 15-2 17-19ZM33 133q2 13 13 15-11 2-13 15-2-13-13-15 11-2 13-15Z"
        fill="#f6ad26"
      />
    </svg>
  {/snippet}

  {#snippet settings()}
    <fieldset>
      <legend>{vi ? 'Chủ đề' : 'Topic'}</legend>
      <div class="filters">
        {#each TRIVIA_FILTERS as option}
          <button aria-pressed={option === filter} onclick={() => (filter = option)}>
            {filters[option]}
          </button>
        {/each}
      </div>
    </fieldset>
  {/snippet}

  {#if quiz && view}
    <div class="board" bind:clientWidth={width}>
      <div class="meta">
        <strong>{topics[view.question.topic]}</strong>
        {#if !game.relaxed && !view.answered}
          <span role="timer" class="clock">
            <svg
              aria-hidden="true"
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            >
              <circle cx="12" cy="12" r="9" /><path d="M12 6v6l4 2" />
            </svg>
            {seconds}
            {vi ? 'giây' : 's'}
          </span>
        {/if}
      </div>
      <div class="progress" aria-hidden="true">
        {#each quiz.questions as q, i}
          <span
            class={{
              current: i === quiz.index && !view.answered,
              hit: q.correctIndex === quiz.answers[i],
              miss: i < quiz.answers.length && q.correctIndex !== quiz.answers[i],
            }}
          >
            {i < quiz.answers.length ? (quiz.answers[i] === q.correctIndex ? '✓' : '–') : ''}
          </span>
        {/each}
      </div>
      <h2 id="trivia-prompt" aria-live="polite">{view.question.prompt}</h2>
      <div
        bind:this={grid}
        class="options"
        role="group"
        aria-labelledby="trivia-prompt"
        data-columns={width >= 510 ? 2 : 1}
      >
        {#each view.question.options as option, i}
          <button
            class={{
              right: view.answered && i === view.question.correctIndex,
              wrong: !view.correct && i === view.choice,
            }}
            disabled={view.answered}
            onclick={() => choose(i)}
          >
            <span class="key">{i + 1}</span>
            {option}
            {#if view.answered && i === view.question.correctIndex}
              <b aria-hidden="true">✓</b><span class="sr-only">
                {vi ? 'Đáp án đúng' : 'Correct answer'}
              </span>
            {:else if i === view.choice}
              <b aria-hidden="true">×</b><span class="sr-only">
                {vi ? 'Bạn đã chọn' : 'Your choice'}
              </span>
            {/if}
          </button>
        {/each}
      </div>
      <div role="status" class="feedback">
        {#if view.answered}
          <p class={{ success: view.correct }}>
            <strong>
              {view.correct
                ? vi
                  ? 'Đúng rồi!'
                  : 'Correct!'
                : view.expired
                  ? vi
                    ? 'Hết giờ.'
                    : 'Time’s up.'
                  : vi
                    ? 'Chưa đúng.'
                    : 'Not quite.'}
              {vi ? 'Đáp án:' : 'Answer:'}
              {view.question.options[view.question.correctIndex]}
            </strong>
            {view.question.explanation}
          </p>
        {:else}
          <p>
            {vi
              ? 'Chọn một đáp án hoặc nhấn phím từ 1 đến 4.'
              : 'Choose one answer or press a number from 1 to 4.'}
          </p>
        {/if}
      </div>
      {#if view.finished}
        <h3>{game.status} · {view.accuracyPct}%</h3>
        <details>
          <summary>{vi ? 'Xem lại mười câu hỏi' : 'Review all ten questions'}</summary>
          <ol>
            {#each quiz.questions as q, i}
              <li>
                <strong>{i + 1}. {q.prompt}</strong>
                <p>
                  {#if q.correctIndex === quiz.answers[i]}
                    <b class="correct">✓ {vi ? 'Đúng' : 'Correct'}</b>
                  {:else if quiz.answers[i] === null}
                    <b>{vi ? 'Hết giờ' : 'Time’s up'}</b>
                  {:else}
                    <b>{vi ? 'Bạn đã chọn' : 'Your choice'}: {q.options[quiz.answers[i]!]}</b>
                  {/if}
                  · {vi ? 'Đáp án' : 'Answer'}: {q.options[q.correctIndex]}
                </p>
                <p>{q.explanation}</p>
              </li>
            {/each}
          </ol>
        </details>
      {:else if view.answered}
        <button bind:this={nextButton} class="primary" onclick={advance}>
          {vi ? 'Câu tiếp theo' : 'Next question'} <span aria-hidden="true">→</span>
        </button>
      {/if}
    </div>
  {/if}
</PracticeShell>

<style>
  .illustration {
    width: min(100%, 340px);
    height: auto;
  }
  fieldset {
    width: 100%;
    min-width: 0;
    max-width: 465px;
  }
  legend {
    font-weight: 750;
    margin-bottom: 9px;
  }
  .filters,
  .options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .filters button,
  .options button {
    min-height: 48px;
    padding: 9px 12px;
    border: 1px solid var(--border);
    border-radius: 13px;
    font-weight: 700;
    line-height: 1.4;
    color: var(--ink-secondary);
    background: var(--bg-surface);
    transition:
      color 0.16s,
      background 0.16s,
      box-shadow 0.16s,
      transform 0.16s;
  }
  .filters [aria-pressed='true'] {
    color: white;
    background: var(--accent);
    border-color: var(--accent);
  }
  .filters [aria-pressed='false']:hover,
  .options button:enabled:hover {
    color: var(--accent-hover);
    border-color: var(--accent);
    background: var(--panel);
  }
  .board {
    width: min(100%, 720px);
    font-variant-numeric: tabular-nums;
    margin: 0 auto;
    container-type: inline-size;
  }
  .meta {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 8px;
    color: var(--accent);
    min-height: 32px;
    text-align: left;
  }
  .clock {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--ink-primary);
    font-weight: 750;
  }
  .progress {
    display: flex;
    gap: 5px;
    margin: 10px 0 20px;
  }
  .progress span {
    flex: 1;
    border-radius: 5px;
    color: white;
    background: var(--bg-subtle);
    height: 18px;
    line-height: 18px;
    font-weight: 800;
  }
  .progress .hit {
    background: var(--success);
  }
  .progress .miss {
    background: var(--ink-muted);
  }
  .progress .current {
    background: var(--accent);
  }
  h2 {
    line-height: 1.4;
    margin-bottom: 24px;
  }
  .options {
    gap: 14px;
  }
  .options button {
    text-align: left;
    display: flex;
    gap: 13px;
    align-items: center;
    padding: 14px;
    min-height: 66px;
    box-shadow: 0 3px 0 var(--edge);
  }
  .options button:enabled:active {
    transform: translateY(2px);
    box-shadow: none;
  }
  .options button:disabled {
    opacity: 1;
    box-shadow: none;
  }
  .key {
    background: var(--panel);
    color: var(--accent);
    font-weight: 800;
    flex: 0 0 36px;
    line-height: 36px;
    text-align: center;
    border-radius: 10px;
  }
  .options b {
    margin-left: auto;
    font-size: 1.4rem;
  }
  .options .right,
  .correct,
  .success strong {
    color: var(--success);
  }
  .options .wrong {
    color: var(--danger);
  }
  .options .right,
  .options .wrong {
    border: 2px solid currentColor;
    padding: 13px;
  }
  .right .key {
    color: white;
    background: var(--success);
  }
  .wrong .key {
    color: white;
    background: var(--danger);
  }
  .feedback {
    margin: 22px auto 15px;
    max-width: 64ch;
    color: var(--ink-secondary);
    text-wrap: pretty;
  }
  .feedback strong {
    display: block;
    margin-bottom: 5px;
    font-size: 1.1rem;
  }
  h3 {
    margin-top: 22px;
  }
  details {
    margin: 12px auto 0;
  }
  summary {
    display: inline-flex;
    align-items: center;
    min-height: 48px;
    gap: 12px;
    color: var(--accent);
    font-weight: 750;
  }
  summary::after {
    content: '+';
    font-size: 1.3rem;
  }
  details[open] summary::after {
    content: '−';
  }
  li {
    text-align: left;
    padding: 14px 0;
    border-top: 1px solid var(--edge);
    color: var(--ink-secondary);
  }
  li strong {
    color: var(--ink-primary);
  }
  li p {
    margin-top: 6px;
  }
  @container (max-width: 509px) {
    .options {
      grid-template-columns: 1fr;
      gap: 10px;
    }
    .options button {
      padding: 9px 12px;
      min-height: 54px;
    }
    .options .right,
    .options .wrong {
      padding: 8px 11px;
    }
  }
  @media (max-width: 660px) {
    .illustration {
      max-height: 158px;
    }
    legend {
      margin-inline: auto;
    }
    .filters button {
      padding-inline: 8px;
    }
  }
  :global(html[data-senior-mode='true']) .filters button,
  :global(html[data-senior-mode='true']) .options button {
    line-height: 1.6;
  }
</style>
