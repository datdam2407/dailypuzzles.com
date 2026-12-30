<script lang="ts">
  import { onDestroy } from 'svelte';
  import PracticeShell from './PracticeShell.svelte';
  import { PracticeSession, type GameProps } from '../../lib/game/session.svelte';
  import {
    consonants,
    dualId,
    defaultLevel,
    nLevels,
    generateBlock,
    trialTiming,
    evaluateBlock,
    type Trial,
    type NLevel,
    type ResponsePair,
    type Channel,
  } from '../../lib/game/dual-n-back';
  import { playTone } from '../../lib/game/audio';
  let props: GameProps = $props();
  const vi = $derived(props.locale === 'vi');
  const game = new PracticeSession(dualId);
  let selected = $state<NLevel>();
  const setting = $derived(selected ?? defaultLevel(game.relaxed));
  let n = $state<NLevel>(2),
    index = $state(0),
    cue = $state(false),
    progress = $state(0);
  let block = $state.raw<Trial[]>([]),
    answers = $state<ResponsePair[]>([]);
  let result = $state.raw<ReturnType<typeof evaluateBlock>>();
  let speech: SpeechSynthesisUtterance | undefined;
  let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
  const voices = $derived(vi ? 'vi-VN' : 'en-US');
  const lanes = ['position', 'letter'] as const;
  const labels = $derived(
    vi
      ? { position: 'Trùng vị trí', letter: 'Trùng chữ / âm' }
      : { position: 'Position Match', letter: 'Letter/Audio Match' },
  );
  const rowLabels = $derived(
    vi
      ? ['Trúng', 'Bỏ sót', 'Báo nhầm', 'Từ chối đúng', 'Chính xác']
      : ['Hits', 'Misses', 'False alarms', 'Correct rejections', 'Accuracy'],
  );
  const rows = ['hits', 'misses', 'falseAlarms', 'correctRejections', 'accuracyPct'] as const;
  function stopSpeech() {
    clearTimeout(fallbackTimer);
    if (speech) {
      const pending = speech;
      speech = undefined;
      pending.onerror = null;
      pending.onstart = null;
      window.speechSynthesis.cancel();
    }
  }
  function say(letter: Trial['letter']) {
    stopSpeech();
    if (game.muted) return;
    const tone = () =>
      playTone(
        [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25][consonants.indexOf(letter)],
        270,
      );
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
      tone();
      return;
    }
    try {
      const speechEngine = window.speechSynthesis;
      const voice = speechEngine
        .getVoices()
        .find((v) => v.lang.toLowerCase().startsWith(props.locale) && v.localService);
      if (!voice) {
        tone();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(letter);
      speech = utterance;
      utterance.lang = voices;
      utterance.voice = voice;
      utterance.rate = 1.1;
      const fallback = () => {
        if (speech !== utterance) return;
        stopSpeech();
        if (game.active && !game.muted && cue) tone();
      };
      utterance.onstart = () => clearTimeout(fallbackTimer);
      utterance.onend = () => {
        if (speech === utterance) {
          clearTimeout(fallbackTimer);
          speech = undefined;
        }
      };
      utterance.onerror = fallback;
      fallbackTimer = setTimeout(fallback, 300);
      speechEngine.speak(utterance);
    } catch {
      stopSpeech();
      tone();
    }
  }
  $effect(() => {
    if (game.muted || !game.active) stopSpeech();
  });
  onDestroy(stopSpeech);
  function start() {
    n = setting;
    block = generateBlock(game.mode, game.date, n);
    answers = block.map(() => ({ position: false, letter: false }));
    result = undefined;
    index = 0;
    trial();
  }
  function trial() {
    const { interval, cue: visible } = trialTiming(game.relaxed);
    const current = block[index];
    cue = true;
    progress = 1;
    game.status = `${n}-Back · ${vi ? 'Lượt' : 'Trial'} ${index + 1} / ${block.length}`;
    say(current.letter);
    game.after(
      interval,
      () => {
        cue = false;
        stopSpeech();
        if (index + 1 < block.length) {
          index++;
          trial();
          return;
        }
        result = evaluateBlock(block, answers, n);
        game.finish({
          score: result.score,
          accuracyPct: result.score,
          label: `${n}-Back · ${result.score}%`,
        });
      },
      (fraction) => {
        progress = fraction;
        if (cue && (1 - fraction) * interval >= visible) {
          cue = false;
          stopSpeech();
        }
      },
    );
  }
  function mark(lane: Channel) {
    if (game.active && index >= n && !answers[index][lane]) answers[index][lane] = true;
  }
  function shortcut(key: string, e: KeyboardEvent) {
    const k = key.toLowerCase();
    if (k !== 'a' && k !== 'l') return false;
    if (!e.repeat) mark(k === 'a' ? 'position' : 'letter');
    return true;
  }
  function recommend() {
    if (!result) return;
    selected = result.recommended;
    game.reset();
  }
</script>

{#snippet matrix(tile: number, letter: string)}
  <div class="matrix" aria-hidden="true">
    {#each Array(9) as _, i}
      <span class={{ center: i === 4, lit: tile === i }}>
        {i === 4 ? letter || '+' : tile === i ? '◆' : ''}
      </span>
    {/each}
  </div>
{/snippet}
<PracticeShell
  {...props}
  {game}
  {start}
  {shortcut}
  headline={vi ? 'Theo dõi hai tín hiệu' : 'Follow two signals'}
  intro={vi
    ? `So sánh với ${setting} lượt trước. Bấm A nếu trùng vị trí và L nếu trùng chữ. Có thể chọn cả hai. Nếu không trùng, chỉ cần đợi.`
    : `Compare each cue with ${setting} ${setting === 1 ? 'turn' : 'turns'} back. Press A for the same position, L for the same letter, or both. If neither matches, wait.`}
>
  {#snippet preview()}<div class="example">{@render matrix(2, 'K')}</div>{/snippet}
  {#snippet settings()}
    <div class="levels" role="group" aria-label={vi ? 'Mức N' : 'N level'}>
      {#each nLevels as level}<button
          aria-pressed={setting === level}
          onclick={() => (selected = level)}
        >
          {level}-Back
        </button>{/each}
    </div>
    <p class="details">
      {20 + setting}
      {vi ? 'lượt' : 'trials'} · {(trialTiming(game.relaxed).interval / 1000).toLocaleString(
        props.locale,
      )}
      {vi ? 'giây/lượt' : 's each'}
    </p>
  {/snippet}
  {#if game.state === 'done' && result}
    <h2>{vi ? 'Độ chính xác tổng hợp' : 'Combined accuracy'}: {result.score}%</h2>
    <table>
      <thead>
        <tr>
          <th scope="col">{vi ? 'Kết quả' : 'Measure'}</th><th scope="col">
            {vi ? 'Vị trí' : 'Position'}
          </th><th scope="col">{vi ? 'Chữ' : 'Letter'}</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as field, i}<tr>
            <th scope="row">{rowLabels[i]}</th>{#each lanes as lane}<td>
                {result[lane][field]}{field === 'accuracyPct' ? '%' : ''}
              </td>{/each}
          </tr>{/each}
      </tbody>
    </table>
    <button class="text-link" onclick={recommend}>
      {vi ? 'Mức đề xuất' : 'Recommended level'}: {result.recommended}-Back →
    </button>
  {:else}
    <progress max="1" value={progress} aria-label={vi ? 'Thời gian còn lại' : 'Trial time remaining'}
    ></progress>
    <p class="hint">
      {index < n
        ? vi
          ? 'Quan sát trước, chưa cần trả lời.'
          : 'Warm-up: remember both cues.'
        : vi
          ? `So sánh với ${n} lượt trước`
          : `Compare with ${n} ${n === 1 ? 'turn' : 'turns'} back`}
    </p>
    {@render matrix(cue ? block[index].position : -1, cue ? block[index].letter : '')}
    <div class="sr-only" aria-live="polite">
      {cue ? `${vi ? 'Ô' : 'Cell'} ${block[index].position + 1}, ${block[index].letter}` : ''}
    </div>
    <div class="lanes">
      {#each lanes as lane}
        <button
          disabled={index < n || answers[index][lane]}
          aria-pressed={answers[index][lane]}
          onclick={() => mark(lane)}
        >
          <kbd>{answers[index][lane] ? '✓' : lane === 'position' ? 'A' : 'L'}</kbd>{labels[lane]}
        </button>
      {/each}
    </div>
  {/if}
</PracticeShell>

<style>
  .matrix {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    width: min(100%, 255px);
    gap: 9px;
  }
  .example {
    transform: rotate(-6deg);
    width: min(100%, 224px);
  }
  .matrix span {
    aspect-ratio: 1;
    display: grid;
    place-items: center;
    background: var(--bg-surface);
    border: 1px solid var(--border);
    box-shadow: 0 3px 0 var(--edge);
    border-radius: 14px;
    font-size: 1.48rem;
    font-weight: 800;
    color: var(--ink-muted);
  }
  .matrix .lit {
    background: var(--accent);
    color: white;
    border-color: var(--accent);
  }
  .matrix .center {
    font-size: 2rem;
    color: var(--ink-primary);
    background: var(--bg-subtle);
    border-color: var(--edge);
  }
  .levels,
  .lanes {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    justify-content: center;
  }
  .levels button,
  .lanes button {
    padding: 9px 15px;
    font-weight: 700;
    border: 1.5px solid var(--border);
    border-radius: 12px;
    font-size: 0.92rem;
  }
  .levels button[aria-pressed='true'],
  .lanes button[aria-pressed='true'] {
    background: var(--accent-soft);
    color: var(--accent-hover);
    border-color: var(--accent);
    opacity: 1;
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  .lanes {
    width: min(100%, 510px);
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .lanes button {
    display: flex;
    align-items: center;
    gap: 10px;
    justify-content: center;
    text-align: center;
    min-height: 60px;
    border-color: var(--ink-muted);
    line-height: 1.4;
  }
  kbd {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    flex: none;
    border: 1px solid var(--border);
    background: white;
    color: var(--ink-primary);
    border-radius: 7px;
    font-size: 1.06rem;
  }
  progress {
    accent-color: var(--accent);
    width: min(90%, 378px);
    height: 9px;
  }
  .hint {
    font-weight: 650;
  }
  .details {
    font-size: 0.92rem;
    margin-top: -10px;
  }
  table {
    width: min(100%, 540px);
    font-variant-numeric: tabular-nums;
  }
  th,
  td {
    border-bottom: 1px solid var(--border);
    padding: 7px 5px;
  }
  th:first-child {
    text-align: left;
  }
  thead {
    background: var(--bg-subtle);
  }
  @media (max-width: 660px) {
    .example {
      width: 132px;
    }
    .example .matrix span {
      border-radius: 9px;
      font-size: 1.05rem;
    }
    .levels button {
      padding-inline: 10px;
    }
    .lanes button {
      flex-direction: column;
      gap: 4px;
      font-size: 0.88rem;
      padding: 9px 5px;
    }
    .lanes kbd {
      width: 25px;
      height: 25px;
    }
    table {
      font-size: 0.9rem;
    }
  }
</style>
