<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { createActiveTimer, type Locale, type GameMode } from '../../lib/game/runtime';
  import { COMMON_UI } from '../../lib/i18n/ui';
  import { dailyUI, portraitLabel } from '../../lib/i18n/daily';
  import { playSuccessChime, playSoftError, playTileClick } from '../../lib/game/audio';
  import { getDailyEditionNumber, getTodayDateString } from '../../lib/game/prng';
  import { getMuted, setMuted, getSeniorMode } from '../../lib/game/storage';
  import {
    DAILY_ROUNDS,
    MAX_POINTS,
    generateDailyChallenge,
    scoreChallenge,
    studyDurations,
    countdownToMidnight,
    type DailyPuzzle,
    type RoundIndex,
  } from '../../lib/game/daily-challenge';
  import { finishChallenge, todaysCard, type ResultCard } from '../../lib/game/daily-session';
  import AvatarSvg from './AvatarSvg.svelte';
  import DailyResults from './DailyResults.svelte';
  import SpatialGrid from './SpatialGrid.svelte';

  interface Props {
    locale: Locale;
    url: string;
    mode?: GameMode;
    relaxed?: boolean;
  }
  let { locale, url, mode = 'daily', relaxed = false }: Props = $props();
  const ui = $derived(dailyUI[locale]);
  const controls = $derived(COMMON_UI[locale].controls);
  const timer = createActiveTimer();
  const pad = [1, 2, 3, 4, 5, 6, 7, 8, 9, 'delete', 0, 'enter'] as const;
  const modes = ['daily', 'unlimited'] as const;
  let stage: HTMLElement;
  let phase = $state<'ready' | 'study' | 'recall' | 'feedback' | 'done'>('ready');
  let gameMode = $state<GameMode>('daily');
  let gentle = $state(false);
  let senior = $state(false);
  let paused = $state(false);
  let muted = $state(false);
  let fullscreen = $state(false);
  let canFullscreen = $state(false);
  let fullscreenError = $state(false);
  let today = $state(getTodayDateString());
  let countdown = $state('');
  let runDate = $state('');
  let puzzle = $state.raw<DailyPuzzle>();
  let card = $state.raw<ResultCard | null>(null);
  let saved = $state.raw<ResultCard | null>(null);
  let round = $state<RoundIndex>(0);
  let question = $state(0);
  let digits = $state('');
  let cells = $state<number[]>([]);
  let recalls = $state<string[]>([]);
  let roundPoints = $state(0);
  let elapsedAtStudy = $state(0);
  let remaining = $state(0);
  const active = $derived(phase === 'study' || phase === 'recall');
  const durations = $derived(studyDurations(gentle));
  const edition = $derived(getDailyEditionNumber(phase === 'ready' ? today : runDate || today));
  const current = $derived(puzzle?.questions[question]);
  const daily = $derived(gameMode === 'daily');
  const complete = $derived(
    round === 0 ? digits.length === 7 : round === 1 ? cells.length === 6 : Boolean(recalls[question]),
  );
  const readyLabel = $derived(daily ? ui.start : ui.practice);
  const announcement = $derived(
    paused
      ? ui.paused
      : phase === 'ready'
        ? readyLabel
        : phase === 'done' && card
          ? `${card.tier}, ${card.totalScore}/100`
          : phase === 'feedback'
            ? `${ui.round} ${round + 1}: ${roundPoints}/${MAX_POINTS[round]}`
            : `${ui.round} ${round + 1}. ${phase === 'study' ? ui.study[round] : round === 2 ? ui.questions[question] : ui.recall[round]}`,
  );

  function restore() {
    saved = todaysCard(today, locale, url);
  }
  function syncClock() {
    const now = new Date();
    const date = getTodayDateString(now);
    if (today !== date) {
      today = date;
      restore();
    }
    countdown = countdownToMidnight(now);
  }
  onMount(() => {
    gameMode = mode;
    muted = getMuted();
    canFullscreen = document.fullscreenEnabled;
    senior = getSeniorMode();
    gentle = senior || relaxed;
    const change = (e: CustomEvent<{ enabled: boolean }>) => {
      senior = e.detail.enabled;
      gentle = senior || relaxed;
    };
    function visibility() {
      if (document.hidden && active && !paused) togglePause();
      if (!document.hidden) syncClock();
    }
    const syncFullscreen = () => (fullscreen = document.fullscreenElement === stage);
    window.addEventListener('senior-mode-change', change);
    window.addEventListener('storage', restore);
    window.addEventListener('pageshow', restore);
    document.addEventListener('visibilitychange', visibility);
    document.addEventListener('fullscreenchange', syncFullscreen);
    syncClock();
    restore();
    const clock = setInterval(syncClock, 1000);
    return () => {
      clearInterval(clock);
      timer.pause();
      window.removeEventListener('senior-mode-change', change);
      window.removeEventListener('storage', restore);
      window.removeEventListener('pageshow', restore);
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('fullscreenchange', syncFullscreen);
    };
  });

  async function focusStep() {
    await tick();
    stage?.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true });
    if (!stage) return;
    if (fullscreen) stage.scrollTop = 0;
    else if (
      stage.getBoundingClientRect().top < 75 ||
      stage.getBoundingClientRect().bottom > window.innerHeight
    )
      stage.scrollIntoView({ block: 'start' });
  }
  function setup() {
    timer.reset();
    paused = false;
    phase = 'ready';
    puzzle = undefined;
    card = null;
    syncClock();
    restore();
    void focusStep();
  }
  function start(selected: GameMode) {
    gameMode = selected;
    syncClock();
    runDate = today;
    puzzle = generateDailyChallenge({ dateStr: runDate, locale, mode: selected, relaxed: gentle });
    question = 0;
    digits = '';
    cells = [];
    recalls = [];
    card = null;
    paused = false;
    timer.reset();
    study(0);
  }
  function study(index: RoundIndex) {
    round = index;
    phase = 'study';
    remaining = durations[index];
    timer.start();
    elapsedAtStudy = timer.getElapsedSec();
    void focusStep();
  }
  function recall() {
    if (phase !== 'study' || paused) return;
    phase = 'recall';
    void focusStep();
  }
  // Use the active clock for the study deadline. Pausing never restarts the flash.
  $effect(() => {
    if (phase !== 'study' || paused) return;
    const duration = durations[round];
    let frame: number;
    function update() {
      if (phase !== 'study' || paused) return;
      remaining = Math.max(0, duration - 1000 * (timer.getElapsedSec() - elapsedAtStudy));
      if (remaining === 0) recall();
      else frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  });
  function togglePause() {
    if (!active) return;
    paused = !paused;
    if (paused) timer.pause();
    else timer.start();
    void focusStep();
  }
  function press(key: (typeof pad)[number]) {
    if (phase !== 'recall' || round !== 0 || paused) return;
    if (key === 'enter') {
      submit();
      return;
    }
    if (key === 'delete') digits = digits.slice(0, -1);
    else if (digits.length < 7) {
      digits += key;
      playTileClick(key);
    }
  }
  function pick(tile: number) {
    if (cells.includes(tile)) cells = cells.filter((n) => n !== tile);
    else if (cells.length < 6) {
      cells.push(tile);
      playTileClick(tile);
    }
  }
  function submit() {
    if (!puzzle || phase !== 'recall' || paused || !complete) return;
    if (round === 2 && question < 2) {
      question++;
      void focusStep();
      return;
    }
    timer.pause();
    const result = scoreChallenge(puzzle, { digits, cells, recalls }, locale);
    roundPoints = result.rounds[round];
    if (roundPoints === MAX_POINTS[round]) playSuccessChime();
    else playSoftError();
    if (round === 2) {
      phase = 'done';
      card = finishChallenge(puzzle, result, locale, url);
      if (daily && today === runDate) saved = card;
    } else phase = 'feedback';
    void focusStep();
  }
  function viewSaved() {
    if (!saved) return;
    runDate = today;
    card = saved;
    phase = 'done';
    void focusStep();
  }
  function mute() {
    muted = !muted;
    setMuted(muted);
    if (!muted) playTileClick(2);
  }
  async function toggleFullscreen() {
    if (!canFullscreen) return;
    fullscreenError = false;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await stage.requestFullscreen();
    } catch {
      fullscreenError = true;
    }
  }
  function keydown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    const el = event.target;
    if (!(el instanceof HTMLElement) || (!stage?.contains(el) && el !== document.body)) return;
    if (event.key.toLowerCase() === 'f' && !event.repeat) {
      void toggleFullscreen();
      return;
    }
    if (event.key === 'Escape' && active && !document.fullscreenElement && !event.repeat) {
      togglePause();
      return;
    }
    if (paused || phase !== 'recall') return;
    if (round === 0) {
      if (/^\d$/.test(event.key)) {
        event.preventDefault();
        press(Number(event.key) as (typeof pad)[number]);
        return;
      }
      if (event.key === 'Backspace') {
        event.preventDefault();
        press('delete');
        return;
      }
    }
    if (
      event.key === 'Enter' &&
      complete &&
      !el.closest('.toolbar') &&
      !(el instanceof HTMLAnchorElement)
    ) {
      event.preventDefault();
      if (!event.repeat) submit();
      return;
    }
    const group = el.closest<HTMLElement>('[data-columns]');
    if (!group || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    const buttons = Array.from(group.querySelectorAll('button'));
    const index = buttons.findIndex((b) => b === el);
    if (index < 0) return;
    event.preventDefault();
    const amount = ['ArrowUp', 'ArrowDown'].includes(event.key) ? Number(group.dataset.columns) : 1;
    const offset = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -amount : amount;
    for (let step = 1; step <= buttons.length; step++) {
      const target = buttons[(index + offset * step + buttons.length * amount) % buttons.length];
      if (!target.disabled) {
        target.focus();
        break;
      }
    }
  }
</script>

<svelte:window onkeydown={keydown} />
<section class="arena frame" bind:this={stage} aria-label={COMMON_UI[locale].nav.daily}>
  <div class="sr-only" aria-live="polite" aria-atomic="true">{announcement}</div>
  <div class="toolbar">
    {#if phase === 'ready'}
      <div class="switch" role="group" aria-label={ui.mode}>
        {#each modes as option}
          <button
            data-focus={gameMode === option || undefined}
            aria-pressed={gameMode === option}
            onclick={() => (gameMode = option)}
          >
            <svg
              aria-hidden="true"
              width="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              {#if option === 'daily'}<rect x="3" y="5" width="18" height="16" rx="3" /><path
                  d="M3 10h18M8 3v4m8-4v4m-7 8 2 2 4-4"
                />
              {:else}<path d="M12 12C1-5-3 29 12 12S24 27 12 12Z" />{/if}
            </svg>
            {option === 'daily' ? `${ui.daily} #${edition}` : controls.unlimitedMode}
          </button>
        {/each}
      </div>
    {:else}
      <div class="run-label">
        <span class="eyebrow">{daily ? `${ui.daily} #${edition}` : controls.unlimitedMode}</span>
        {#if phase !== 'done'}<strong>
            {ui.round}
            {round + 1} / 3 · {DAILY_ROUNDS[round][locale]}
          </strong>{:else}<strong>{ui.result}</strong>{/if}
      </div>
    {/if}
    <div class="tools">
      {#if active && !paused}<button
          class="icon-control"
          title={ui.pause}
          aria-label={ui.pause}
          onclick={togglePause}
        >
          <svg width="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <rect x="5" y="4" width="5" height="16" rx="1" /><rect
              x="14"
              y="4"
              width="5"
              height="16"
              rx="1"
            />
          </svg>
        </button>{/if}
      <button
        class="icon-control"
        title={muted ? controls.unmute : controls.mute}
        aria-label={muted ? controls.unmute : controls.mute}
        onclick={mute}
      >
        <svg
          width="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linejoin="round"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M3 9h4l5-5v16l-5-5H3Z" /><path
            d={muted ? 'm16 9 6 6m0-6-6 6' : 'M16 8q4 4 0 8m3-11q7 7 0 14'}
          />
        </svg>
      </button>
      {#if canFullscreen}<button
          class="icon-control"
          title={fullscreen ? controls.exitFullscreen : controls.fullscreen}
          aria-pressed={fullscreen}
          aria-label={fullscreen ? controls.exitFullscreen : controls.fullscreen}
          onclick={toggleFullscreen}
        >
          <svg
            width="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path
              d={fullscreen
                ? 'M3 8h5V3m8 0v5h5m0 8h-5v5m-8 0v-5H3'
                : 'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5'}
            />
          </svg>
        </button>{/if}
    </div>
  </div>
  {#if fullscreenError}<p role="alert">{ui.fullError}</p>{/if}
  <div class="screen">
    {#if phase === 'ready'}
      <ol class="intro">
        {#each DAILY_ROUNDS as item, i}
          <li>
            <div class="row">
              <span class="eyebrow">{ui.round} {i + 1}</span><span class="points">
                {MAX_POINTS[i]}
                {ui.points}
              </span>
            </div>
            <img src={`/art/${item.art}.webp`} width="92" height="92" alt="" />
            <div>
              <h3>{item[locale]}</h3>
              <p>{ui.content[i]} · {(durations[i] / 1000).toLocaleString(locale)}{ui.seconds}</p>
            </div>
          </li>
        {/each}
      </ol>
      <div class="start-row">
        <div class="switch" role="group" aria-label={ui.pace}>
          <button aria-pressed={!gentle} onclick={() => (gentle = false)}>
            <svg
              aria-hidden="true"
              width="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-linejoin="round"
              stroke-width="2"
            >
              <path d="M14 2 4 14h7l-1 8 10-12h-7Z" />
            </svg>{ui.challenge}
          </button>
          <button aria-pressed={gentle} onclick={() => (gentle = true)}>
            <svg
              aria-hidden="true"
              width="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-linejoin="round"
              stroke-linecap="round"
              stroke-width="2"
            >
              <path d="M21 3C15 6 3 4 4 14a7 7 0 0 0 8 6Q22 18 21 3ZM3 22l11-11" />
            </svg>{ui.relaxed}
          </button>
        </div>
        <button class="primary start" onclick={() => start(gameMode)}>
          <svg width="17" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path d="M4 2Q4 0 6 1L19 9Q20 10 19 11L6 19Q4 20 4 18Z" />
          </svg>{readyLabel}
        </button>
      </div>
      {#if daily && saved}<button class="text-link" onclick={viewSaved}>
          {ui.reveal} · {saved.totalScore}/100 →
        </button>{/if}
    {:else if paused}
      <h2>{ui.paused}</h2>
      <button class="primary" data-focus onclick={togglePause}>{ui.resume}</button>
      <button class="text-link" onclick={setup}>{ui.quit}</button>
    {:else if phase === 'done' && card}
      <DailyResults
        {card}
        {locale}
        {edition}
        {countdown}
        mode={gameMode}
        newDay={today !== runDate}
        play={start}
        back={setup}
      />
    {:else if phase === 'feedback'}
      <div class="feedback">
        <h2 data-focus tabindex="-1">{ui.titles[roundPoints === MAX_POINTS[round] ? 0 : 1]}</h2>
        <p><strong>+{roundPoints}</strong> / {MAX_POINTS[round]} {ui.points}</p>
        <button class="primary" onclick={() => study(round === 0 ? 1 : 2)}>
          {ui.next} · {DAILY_ROUNDS[round + 1][locale]} →
        </button>
      </div>
    {:else if puzzle}
      {#if phase === 'study'}
        <h2 data-focus tabindex="-1">{ui.study[round]}</h2>
        <div class="limit">
          <progress aria-label={ui.studyTime} value={remaining} max={durations[round]}></progress><span>
            {(Math.ceil(remaining / 100) / 10).toFixed(1)}{ui.seconds}
          </span>
        </div>
        {#if round === 0}
          <div class="digits" aria-label={puzzle.digits.split('').join(' ')} role="img">
            {#each [...puzzle.digits] as digit}<span>{digit}</span>{/each}
          </div>
        {:else if round === 1}
          <SpatialGrid {puzzle} {locale} study={true} selected={cells} {pick} />
        {:else}
          <div class="profiles">
            {#each puzzle.profiles as person, i}<div class="profile">
                <AvatarSvg
                  avatar={person.avatar}
                  size={96}
                  label={portraitLabel(person.avatar, i, locale)}
                />
                <strong>{person.name}</strong><span>{person.profession}</span><small>
                  {person.trait}
                </small>
              </div>{/each}
          </div>
          <button class="secondary" onclick={recall}>{ui.early} →</button>
        {/if}
      {:else if phase === 'recall'}
        {#if round === 0}
          <h2 data-focus tabindex="-1">{ui.recall[0]}</h2>
          <div class="digits answer" role="status" aria-label={digits.split('').join(' ')}>
            {#each Array(7) as _, i}<span class={{ cursor: i === digits.length }}>
                {digits[i] ?? ''}
              </span>{/each}
          </div>
          <div class="keypad" data-columns="3">
            {#each pad as key}
              <button
                class={{ send: key === 'enter' }}
                disabled={(key === 'enter' && !complete) || (key === 'delete' && !digits.length)}
                onclick={() => press(key)}
                aria-label={key === 'delete' ? ui.clear : key === 'enter' ? ui.submit : String(key)}
              >
                {#if key === 'delete'}<svg
                    width="26"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M9 5h13v14H9l-7-7zm3 4 6 6m0-6-6 6" />
                  </svg>
                {:else if key === 'enter'}<svg
                    width="26"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m5 12 5 5L20 7" />
                  </svg>
                {:else}{key}{/if}
              </button>
            {/each}
          </div>
        {:else if round === 1}
          <h2 data-focus tabindex="-1">{ui.recall[1]}</h2>
          <SpatialGrid {puzzle} {locale} study={false} selected={cells} {pick} />
          <div class="grid-confirm">
            <span role="status">{cells.length} / 6 {ui.selected}</span><button
              class="primary"
              disabled={!complete}
              onclick={submit}
            >
              {ui.submit}
            </button>
          </div>
        {:else if current}
          <span class="eyebrow">{ui.question} {question + 1} / 3</span>
          <h2 data-focus tabindex="-1">{ui.questions[question]}</h2>
          <div class="subject">
            {#if question !== 1}<AvatarSvg
                avatar={current.profile.avatar}
                size={98}
                label={portraitLabel(
                  current.profile.avatar,
                  puzzle.profiles.indexOf(current.profile),
                  locale,
                )}
              />{/if}
            {#if question === 0}<strong>
                {current.profile.profession}
              </strong>{:else if question === 1}<strong>{current.profile.name}</strong>{/if}
          </div>
          <div class="options" data-columns="2">
            {#each current.options as choice, i}<button
                aria-pressed={recalls[question] === choice}
                onclick={() => {
                  recalls[question] = choice;
                  playTileClick(i);
                }}
              >
                {choice}
              </button>{/each}
          </div>
          <button class="primary" disabled={!complete} onclick={submit}>
            {question === 2 ? ui.finish : ui.nextQuestion} →
          </button>
        {/if}
      {/if}
    {/if}
  </div>
</section>

<style>
  .arena {
    background: var(--bg-surface);
    display: flex;
    flex-direction: column;
    min-height: 520px;
    padding: clamp(17px, 2.3vw, 30px);
    font-variant-numeric: tabular-nums;
    isolation: isolate;
  }
  .arena:fullscreen {
    overflow: auto;
    border: 0;
    border-radius: 0;
    min-height: 100%;
    padding-inline: max(14px, calc((100vw - 1020px) / 2));
  }
  .toolbar,
  .switch,
  .tools,
  .row,
  .start-row,
  .grid-confirm,
  .limit,
  .subject {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .toolbar,
  .start-row,
  .row,
  .grid-confirm {
    justify-content: space-between;
    flex-wrap: wrap;
  }
  .toolbar {
    border-bottom: 1px solid var(--edge);
    padding-bottom: 18px;
  }
  .run-label {
    display: grid;
    gap: 3px;
  }
  .run-label strong {
    line-height: 1.3;
    font-size: 1.04rem;
  }
  .tools {
    gap: 9px;
    margin-left: auto;
  }
  .switch {
    background: var(--bg-subtle);
    padding: 5px;
    border-radius: 15px;
    gap: 8px;
    max-width: 100%;
  }
  .switch button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 44px;
    font-size: 0.94rem;
    line-height: 1.4;
    color: var(--ink-muted);
    padding: 6px 16px;
    border-radius: 11px;
    font-weight: 700;
    letter-spacing: -0.018em;
    border: 1px solid transparent;
  }
  .switch button:hover {
    color: var(--accent);
  }
  .switch [aria-pressed='true'] {
    background: var(--bg-surface);
    border-color: var(--edge);
    box-shadow: 0 2px 5px #1e293b10;
    color: var(--accent);
  }
  :global(html[data-senior-mode='true']) .switch [aria-pressed='true'] {
    background: var(--accent);
    color: white;
  }
  .switch svg {
    flex: none;
  }
  .screen {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    flex-direction: column;
    padding-top: 21px;
    text-align: center;
    gap: 18px;
  }
  h2 {
    font-size: clamp(1.25rem, 2vw, 1.68rem);
  }
  .intro,
  .profiles,
  .options,
  .keypad,
  .digits {
    display: grid;
    gap: 16px;
    width: 100%;
  }
  .intro {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    padding: 0;
    list-style: none;
  }
  .intro li {
    padding: 18px 20px 24px;
    border-radius: 19px;
    background: #f2efff;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .intro li:nth-child(2) {
    background: #e8f8f5;
  }
  .intro li:nth-child(3) {
    background: #fff2e9;
  }
  :global(html[data-senior-mode='true']) .intro li {
    background: var(--bg-subtle);
    border: 1px solid var(--border);
  }
  .row {
    width: 100%;
    gap: 4px 9px;
  }
  .row .eyebrow {
    font-size: 0.73rem;
    color: var(--ink-secondary);
  }
  .points {
    padding: 4px 9px;
    line-height: 1.35;
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--ink-secondary);
    border-radius: 8px;
    background: var(--bg-surface);
  }
  .intro img {
    width: 97px;
    height: 97px;
    object-fit: contain;
    mix-blend-mode: multiply;
  }
  .intro h3 {
    font-size: 1.22rem;
  }
  .intro p {
    font-size: 0.92rem;
    color: var(--ink-muted);
    margin-top: 5px;
  }
  .start-row {
    width: 100%;
    padding-top: 8px;
    gap: 14px;
  }
  .start {
    min-height: 56px;
    padding-inline: 34px;
    font-size: 1.05rem;
  }
  .limit {
    max-width: 430px;
    width: 90%;
    color: var(--ink-muted);
    font-weight: 700;
    font-size: 0.9rem;
  }
  .limit span {
    min-width: 5em;
    text-align: end;
  }
  progress {
    display: block;
    flex: 1;
    min-width: 0;
    height: 8px;
    border-radius: 8px;
    overflow: hidden;
    border: 0;
    background: var(--bg-subtle);
    color: var(--accent);
    accent-color: var(--accent);
  }
  progress::-webkit-progress-bar {
    background: var(--bg-subtle);
  }
  progress::-webkit-progress-value {
    background: var(--accent);
    border-radius: 8px;
  }
  progress::-moz-progress-bar {
    background: var(--accent);
  }
  .digits {
    grid-template-columns: repeat(7, minmax(0, 1fr));
    width: min(100%, 628px);
    gap: clamp(4px, 1vw, 12px);
  }
  .digits span {
    min-width: 0;
    display: grid;
    place-items: center;
    aspect-ratio: 0.78;
    font-size: clamp(1.65rem, 5.6vw, 3.6rem);
    color: var(--accent);
    font-weight: 800;
    border-radius: 14px;
    background: var(--panel);
    border: 1px solid var(--border);
  }
  .digits.answer {
    width: min(100%, 408px);
    gap: 8px;
  }
  .answer span {
    font-size: 1.72rem;
    border-radius: 10px;
    background: var(--bg-subtle);
    aspect-ratio: 0.9;
  }
  .answer .cursor {
    background: var(--bg-surface);
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  .keypad {
    width: min(100%, 308px);
    grid-template-columns: repeat(3, minmax(48px, 1fr));
    gap: 9px;
  }
  .keypad button,
  .options button {
    border: var(--outline);
    min-height: 50px;
    font-size: 1.24rem;
    font-weight: 700;
    display: grid;
    place-items: center;
    border-radius: 12px;
    box-shadow: 0 2px 0 var(--edge);
    background: var(--bg-surface);
  }
  .keypad button {
    min-width: 48px;
  }
  .keypad button:active,
  .options button:active {
    transform: translateY(1px);
  }
  .keypad button:not(.send):not(:disabled):hover,
  .options button[aria-pressed='false']:hover {
    background: var(--accent-soft);
  }
  .keypad button.send,
  .options button[aria-pressed='true'] {
    color: white;
    border-color: var(--accent);
    background: var(--accent);
  }
  .grid-confirm {
    gap: 20px;
    font-weight: 700;
    justify-content: center;
  }
  .profiles {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
  }
  .profile {
    border-radius: 17px;
    display: flex;
    align-items: center;
    flex-direction: column;
    background: var(--bg-subtle);
    padding: 15px 8px;
    border: 1px solid var(--edge);
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .profile strong {
    margin: 12px 0 5px;
    letter-spacing: -0.022em;
  }
  .profile span {
    color: var(--accent);
    font-weight: 700;
    font-size: 0.92rem;
  }
  .profile small {
    color: var(--ink-secondary);
    font-size: 0.89rem;
    margin-top: 6px;
  }
  .subject {
    justify-content: center;
    font-size: 1.18rem;
    flex-wrap: wrap;
  }
  .options {
    width: min(100%, 560px);
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .options button {
    padding: 10px 12px;
    font-size: 1rem;
    line-height: 1.42;
    overflow-wrap: anywhere;
  }
  .options button[aria-pressed='true']::before {
    content: '✓';
    font-weight: 800;
    display: inline-block;
    margin-right: 6px;
  }
  .options button {
    display: block;
  }
  .feedback p {
    margin: 20px 0 26px;
    font-weight: 600;
    color: var(--ink-muted);
  }
  .feedback strong {
    font-size: 3.35rem;
    line-height: 1;
    color: var(--accent);
    letter-spacing: -0.05em;
  }
  @media (max-width: 780px) {
    .profiles {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .profile {
      padding: 12px 7px;
    }
    .profile :global(svg) {
      width: 72px;
      height: 72px;
    }
    .intro {
      gap: 10px;
    }
    .intro li {
      padding: 14px 10px 20px;
    }
    .intro h3 {
      font-size: 1rem;
    }
    .arena {
      min-height: 480px;
    }
    .screen {
      gap: 16px;
    }
    .switch button {
      padding: 6px 10px;
    }
    .start {
      padding-inline: 22px;
    }
  }
  @media (max-width: 635px) {
    .intro {
      grid-template-columns: 1fr;
    }
    .intro li {
      display: grid;
      grid-template-columns: 62px minmax(0, 1fr);
      grid-template-rows: auto auto;
      padding: 12px 16px;
      gap: 4px 15px;
      text-align: left;
    }
    .intro img {
      width: 62px;
      height: 62px;
      grid-column: 1;
      grid-row: 1/3;
    }
    .intro h3 {
      font-size: 1.1rem;
    }
    .intro p {
      font-size: 0.86rem;
      margin: 2px 0 0;
    }
    .row .eyebrow {
      font-size: 0.7rem;
    }
    .points {
      font-size: 0.75rem;
    }
    .toolbar {
      gap: 10px;
      padding-bottom: 12px;
    }
    .toolbar .switch {
      flex: 1;
    }
    .switch button {
      font-size: 0.87rem;
      flex: auto;
    }
    .switch {
      gap: 8px;
    }
    .switch svg {
      display: none;
    }
    .start-row {
      flex-direction: column;
      gap: 15px;
      padding-top: 0;
    }
    .start-row > * {
      width: 100%;
    }
    .run-label {
      max-width: calc(100% - 165px);
    }
    .run-label strong {
      font-size: 0.9rem;
    }
    .arena {
      padding: 14px;
    }
    .screen {
      padding-top: 16px;
    }
    .profile :global(svg) {
      width: 58px;
      height: 58px;
    }
    .profile {
      padding-block: 8px;
    }
    .profile strong {
      font-size: 0.95rem;
      margin: 7px 0 3px;
    }
    .profile span,
    .profile small {
      font-size: 0.86rem;
    }
    .profiles {
      gap: 8px;
    }
    .subject :global(svg) {
      width: 70px;
      height: 70px;
    }
    .options {
      gap: 10px;
    }
    .options button {
      font-size: 0.95rem;
      padding-inline: 6px;
    }
    .digits span,
    .answer span {
      border-radius: 8px;
    }
    .digits.answer {
      gap: 4px;
    }
    .limit {
      width: 100%;
    }
  }
  @media (max-width: 480px) {
    .toolbar .switch {
      flex-basis: 100%;
    }
    .toolbar:has(.switch) .tools {
      display: none;
    }
    .arena:has(.intro) {
      padding-bottom: 72px;
      position: relative;
    }
    .arena:has(.intro) .toolbar .tools {
      position: absolute;
      display: flex;
      justify-content: center;
      inset: auto 14px 13px;
    }
    .intro li {
      padding: 10px 11px;
      gap: 3px 12px;
    }
    .run-label {
      font-size: 0.85rem;
    }
    .run-label .eyebrow {
      font-size: 0.68rem;
    }
    .tools .icon-control {
      width: 44px;
      min-height: 44px;
    }
    .screen {
      gap: 13px;
    }
    .switch {
      width: 100%;
    }
  }
  @media (max-width: 360px) {
    .arena {
      padding-inline: 10px;
    }
    .run-label {
      max-width: 100%;
    }
    .switch button {
      padding: 6px;
    }
    .intro li {
      grid-template-columns: 46px minmax(0, 1fr);
    }
    .intro img {
      width: 46px;
      height: 46px;
    }
    .options {
      grid-template-columns: 1fr;
    }
  }
  @media (max-height: 705px) {
    .screen {
      gap: 12px;
      padding-top: 12px;
    }
    .toolbar {
      padding-bottom: 10px;
    }
    .arena {
      padding-block: 14px;
    }
    .profile :global(svg) {
      width: 56px;
      height: 56px;
    }
  }
</style>
