<script lang="ts">
  import { onMount } from 'svelte';
  import { type Locale } from '../../lib/game/runtime';
  import { localMidnightDelay, getTodayDateString } from '../../lib/game/prng';
  import {
    clearAllLocalProgress,
    displayStreak,
    exportLocalProgressJson,
    getAllGameStats,
    getAllPuzzleSaves,
    getStreakState,
    importLocalProgressJson,
    MAX_BACKUP_BYTES,
    progressIsPersistent,
    recentActivity,
    type GameStats,
  } from '../../lib/game/storage';
  import { getLocalizedPath } from '../../lib/i18n/ui';
  interface Props {
    locale: Locale;
    games: Record<string, { label: string; path: string }>;
  }
  let { locale, games }: Props = $props();
  const vi = $derived(locale === 'vi');
  let totals = $state({ current: 0, longest: 0, active: 0 });
  let days = $state.raw<ReturnType<typeof recentActivity>>([]);
  let scores = $state.raw<Record<string, GameStats>>({});
  let error = $state(''),
    message = $state(''),
    loaded = $state(false),
    persisted = $state(true);
  let picker: HTMLInputElement;
  let dialog: HTMLDialogElement;
  let action = $state<'import' | 'clear'>('import');
  let backup = '';
  const summary = $derived([
    {
      label: vi ? 'Chuỗi hiện tại' : 'Current streak',
      value: totals.current,
      icon: 'M12 2c1 5-4 6-4 10-2-1-2-3-2-4-6 8-1 14 6 14s11-7 6-13c0 2-1 3-2 3 1-5-1-8-4-10Z',
    },
    {
      label: vi ? 'Chuỗi dài nhất' : 'Longest streak',
      value: totals.longest,
      icon: 'M6 3h12v6a6 6 0 0 1-12 0Zm0 2H2c0 5 1 7 5 7m11-7h4c0 5-1 7-5 7M12 15v5m-5 1h10',
    },
    {
      label: vi ? 'Số ngày đã chơi' : 'Total active days',
      value: totals.active,
      icon: 'M4 5h16v16H4zM8 2v5m8-5v5M4 10h16M9 15l2 2 4-4',
    },
  ]);
  let unfinished = $state.raw<string[]>([]);
  const stats = $derived(
    Object.entries(scores).sort((a, b) => b[1].lastPlayedDate.localeCompare(a[1].lastPlayedDate)),
  );
  const fmt = $derived(
    new Intl.DateTimeFormat(vi ? 'vi-VN' : 'en-US', { month: 'short', day: 'numeric' }),
  );
  const shortDate = (date: string) => fmt.format(new Date(`${date}T12:00:00`));
  function gameLabel(id: string) {
    const slug = id.replace(/-v3$/, '').replace(/^(daily|daily-challenge-practice)$/, 'daily-challenge');
    const game = Object.hasOwn(games, slug) ? games[slug] : undefined;
    const practice = id === 'daily-challenge-practice' ? (vi ? ' · Luyện tập' : ' · Practice') : '';
    // Older games used different score units. Keep the records separate and label them clearly.
    const legacy = ['daily', 'number-memory', 'sequence-memory', 'chimp-test'].includes(id);
    const suffix = legacy ? (vi ? ' · Bản cũ' : ' · Earlier version') : practice;
    return { label: (game?.label ?? id) + suffix, path: game?.path };
  }
  function reload() {
    const state = getStreakState();
    totals = { current: displayStreak(state), longest: state.longest, active: state.totalDaysActive };
    days = recentActivity();
    scores = getAllGameStats();
    unfinished = Object.entries(getAllPuzzleSaves())
      .filter(([id, save]) => save.kind === 'sudoku' || id.endsWith(`-${locale}`))
      .map(([id]) => id.replace(/-(en|vi)$/, ''))
      .filter((id) => Object.hasOwn(games, id));
    persisted = progressIsPersistent();
    loaded = true;
  }
  onMount(() => {
    let handle: ReturnType<typeof setTimeout>;
    const sync = () => {
      reload();
      clearTimeout(handle);
      handle = setTimeout(sync, localMidnightDelay() + 100);
    };
    sync();
    window.addEventListener('pageshow', sync);
    window.addEventListener('storage', sync);
    window.addEventListener('puzzlelab:score', sync);
    return () => {
      clearTimeout(handle);
      window.removeEventListener('pageshow', sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('puzzlelab:score', sync);
    };
  });
  function download() {
    error = message = '';
    try {
      const file = new Blob([exportLocalProgressJson()], { type: 'application/json' });
      const href = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.download = `puzzle-progress-${getTodayDateString()}.json`;
      link.href = href;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
      message = vi
        ? 'Đã tạo bản sao JSON trên thiết bị.'
        : 'Your JSON backup was created on this device.';
    } catch {
      error = vi ? 'Không thể tạo tệp.' : 'Could not create a backup file.';
    }
  }
  async function readBackup() {
    const file = picker.files?.[0];
    picker.value = '';
    if (!file) return;
    error = message = '';
    if (!file.size || file.size > MAX_BACKUP_BYTES) {
      error = vi ? 'Chọn tệp JSON khác, không quá 2 MB.' : 'Choose a non-empty JSON file up to 2 MB.';
      return;
    }
    try {
      backup = await file.text();
      action = 'import';
      dialog.showModal();
    } catch {
      error = vi ? 'Không đọc được tệp.' : 'Could not read this file.';
    }
  }
  function confirmChange() {
    error = message = '';
    if (action === 'clear') {
      clearAllLocalProgress();
      reload();
      if (totals.active || stats.length || !persisted)
        error = vi
          ? 'Không thể xác nhận việc xóa. Hãy kiểm tra quyền lưu trữ của trình duyệt.'
          : 'Could not verify deletion. Check your browser storage settings.';
      else
        message = vi
          ? 'Đã xóa tiến trình và tùy chọn trên trình duyệt này.'
          : 'Local progress and settings have been cleared.';
    } else {
      const result = importLocalProgressJson(backup);
      if (result.ok) {
        reload();
        message = vi
          ? 'Đã khôi phục tiến trình và tùy chọn từ tệp.'
          : 'Progress and preferences restored from your file.';
      } else
        error = vi
          ? 'Không thể khôi phục. Kiểm tra định dạng tệp, phiên bản và dung lượng trình duyệt.'
          : result.error;
    }
    backup = '';
    dialog.close();
  }
  function line(values: number[]) {
    const min = Math.min(...values),
      max = Math.max(...values);
    return values
      .map(
        (v, i) =>
          `${2 + (i * 116) / (values.length - 1)},${max === min ? 16 : 29 - ((v - min) / (max - min)) * 26}`,
      )
      .join(' ');
  }
</script>

<div class="local-progress" aria-busy={!loaded}>
  {#if !persisted}<p class="warning" role="alert">
      {vi
        ? 'Trình duyệt đang chặn lưu trữ hoặc hết dung lượng. Hãy sao lưu trước khi rời trang.'
        : 'Browser storage is blocked or full. Save a backup before leaving this page.'}
    </p>{/if}
  <div class="stats">
    {#each summary as stat}
      <div class="frame stat">
        <svg
          width="26"
          height="26"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d={stat.icon} />
        </svg>
        <div>
          <span>{stat.label}</span><strong>
            {stat.value} <small>{vi ? 'ngày' : stat.value === 1 ? 'day' : 'days'}</small>
          </strong>
        </div>
      </div>
    {/each}
  </div>
  <section class="frame calendar" aria-labelledby="calendar-title">
    <div class="summary">
      <h2 id="calendar-title">{vi ? '30 ngày gần đây' : 'Last 30 days'}</h2>
      <b>{days.filter((day) => day.active).length} / 30 {vi ? 'ngày' : 'days'}</b>
    </div>
    <ol>
      {#each days as { day, active }}
        <li class={{ active }} title={shortDate(day)}>
          <time datetime={day}>
            <span class="sr-only">
              {shortDate(day)}: {active ? (vi ? 'Đã chơi' : 'Played') : vi ? 'Chưa chơi' : 'No activity'}
            </span><span aria-hidden="true">{active ? '✓' : Number(day.slice(-2))}</span>
          </time>
        </li>
      {/each}
    </ol>
    <div class="ends">
      {#if days.length}<span>{shortDate(days[0].day)}</span><span>
          {vi ? 'Hôm nay' : 'Today'} · {shortDate(days[29].day)}
        </span>{/if}
    </div>
    <p>
      {vi
        ? 'Hoàn thành bất kỳ câu đố hoặc bài kiểm tra nào để tính một ngày. Mốc đổi ngày là nửa đêm trên thiết bị.'
        : 'Finish any puzzle or test to count the day. A new day starts at midnight on your device.'}
    </p>
  </section>
  {#if unfinished.length}
    <section class="frame resumes">
      <h2>{vi ? 'Tiếp tục giải' : 'Continue playing'}</h2>
      <div class="actions">
        {#each unfinished as id}<a href={games[id].path} class="secondary">{games[id].label} →</a>{/each}
      </div>
    </section>
  {/if}
  <section class="frame records">
    <h2>{vi ? 'Điểm theo câu đố' : 'Puzzle scores'}</h2>
    {#if stats.length}
      <p>
        {vi
          ? 'Biểu đồ theo thứ tự chơi, tối đa 20 kết quả gần nhất.'
          : 'Charts show your last 20 results, oldest to newest.'}
      </p>
      {#each stats as [id, entry]}
        <div class="record">
          <div>
            {#if gameLabel(id).path}<a class="text-link" href={gameLabel(id).path}>
                {gameLabel(id).label} ↗
              </a>{:else}<strong>{gameLabel(id).label}</strong>{/if}<small>
              {vi ? 'Số lượt' : 'Plays'}: {entry.totalPlays} · {shortDate(entry.lastPlayedDate)}
            </small>
            {#if entry.trophy === 'weekly-challenge'}<strong class="award">
                {vi ? '🏆 Cúp thử thách tuần' : '🏆 Weekly trophy'}
              </strong>{/if}
          </div>
          <div><small>{vi ? 'Gần nhất' : 'Last'}</small><b>{entry.lastScore}</b></div>
          <div><small>{vi ? 'Cao nhất' : 'Best'}</small><b>{entry.bestScore}</b></div>
          <svg
            viewBox="0 0 120 32"
            width="120"
            height="32"
            role="img"
            aria-label={`${vi ? 'Điểm gần đây' : 'Recent scores'}: ${entry.recentScores.join(', ')}`}
          >
            {#if entry.recentScores.length === 1}<circle
                cx="60"
                cy="16"
                r="4"
                fill="currentColor"
              />{:else}<polyline
                points={line(entry.recentScores)}
                fill="none"
                stroke-width="2.5"
                stroke-linejoin="round"
                stroke="currentColor"
              />{/if}
          </svg>
        </div>
      {/each}
    {:else if loaded}
      <p>
        {vi
          ? 'Chưa có điểm nào. Kết quả đầu tiên sẽ hiện ở đây khi bạn chơi xong.'
          : 'No results yet. Finish your first puzzle to see a score here.'}
      </p>
      <a class="text-link" href={getLocalizedPath('/daily/', locale)}>
        {vi ? 'Chơi thử thách hôm nay' : 'Play today’s challenge'} →
      </a>
    {/if}
  </section>
  <section class="frame manage">
    <h2>{vi ? 'Sao lưu và khôi phục' : 'Backup and restore'}</h2>
    <p>
      {vi
        ? 'Chỉ trình duyệt này lưu tiến trình. Tải một tệp JSON để chuyển sang thiết bị khác hoặc trước khi xóa dữ liệu. Tệp được đọc ngay trên thiết bị, không tải lên máy chủ.'
        : 'Only this browser stores your progress. Save a JSON file before changing browsers or clearing site data. Restoring reads the file on this device without uploading it.'}
    </p>
    <div class="actions">
      <button class="primary" onclick={download}>{vi ? 'Tải bản sao JSON' : 'Download backup'}</button>
      <button class="secondary" onclick={() => picker.click()}>
        {vi ? 'Khôi phục từ tệp' : 'Restore from file'}
      </button>
      <input
        type="file"
        accept=".json,application/json"
        bind:this={picker}
        onchange={readBackup}
        hidden
        aria-label={vi ? 'Chọn tệp JSON' : 'Select JSON backup'}
      />
      <button
        class="remove"
        onclick={() => {
          action = 'clear';
          dialog.showModal();
        }}
      >
        {vi ? 'Xóa tiến trình' : 'Clear progress'}
      </button>
    </div>
    {#if error}<p class="warning" role="alert">{error}</p>{/if}
    {#if message}<p class="success" role="status">{message}</p>{/if}
  </section>
</div>
<dialog
  bind:this={dialog}
  aria-labelledby="confirm-title"
  aria-describedby="confirm-copy"
  onclose={() => (backup = '')}
>
  <h2 id="confirm-title">
    {action === 'clear'
      ? vi
        ? 'Xóa dữ liệu trên thiết bị?'
        : 'Clear local data?'
      : vi
        ? 'Thay thế tiến trình?'
        : 'Replace your progress?'}
  </h2>
  <p id="confirm-copy">
    {action === 'clear'
      ? vi
        ? 'Thao tác này sẽ xóa điểm, chuỗi ngày, lịch sử và tùy chọn. Bạn chỉ có thể khôi phục bằng tệp đã sao lưu.'
        : 'All scores, streaks, history and settings will be deleted. Only a saved backup can restore them.'
      : vi
        ? 'Nếu tệp hợp lệ, mọi điểm và tùy chọn hiện tại sẽ được thay thế bằng nội dung tệp.'
        : 'A valid backup will replace the current scores, activity history and preferences. It will not add to your play count.'}
  </p>
  <div class="actions">
    <button class="secondary" onclick={() => dialog.close()}>{vi ? 'Hủy' : 'Cancel'}</button><button
      class="primary"
      onclick={confirmChange}
    >
      {action === 'clear' ? (vi ? 'Xác nhận xóa' : 'Confirm deletion') : vi ? 'Khôi phục' : 'Restore'}
    </button>
  </div>
</dialog>

<style>
  .award {
    display: block;
    color: #75400e;
    font-size: 0.93rem;
    margin-top: 4px;
  }
  .local-progress {
    display: grid;
    gap: 23px;
    min-width: 0;
    padding-top: 24px;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 20px;
  }
  .stat {
    display: flex;
    align-items: center;
    gap: 15px;
    padding: 24px 20px;
  }
  .stat svg {
    color: var(--accent);
    flex-shrink: 0;
  }
  .stat span,
  .ends,
  small {
    display: block;
    font-size: 0.92rem;
    font-weight: 600;
    color: var(--ink-muted);
  }
  strong {
    display: block;
    font-size: 1.72rem;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .stat small {
    display: inline;
    font-size: 1rem;
  }
  .frame:not(.stat),
  dialog {
    padding: clamp(20px, 3vw, 32px);
    min-width: 0;
  }
  h2 {
    font-size: 1.38rem;
    letter-spacing: -0.025em;
  }
  .summary,
  .ends,
  .actions {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }
  .summary b {
    color: var(--accent);
  }
  ol {
    display: grid;
    grid-template-columns: repeat(15, minmax(0, 1fr));
    list-style: none;
    gap: 8px;
    margin: 22px 0 9px;
  }
  li {
    border-radius: 10px;
    aspect-ratio: 1;
    display: grid;
    place-items: center;
    background: var(--bg-subtle);
    color: var(--ink-muted);
    border: 1px solid var(--edge);
    font-size: 0.92rem;
    font-weight: 700;
  }
  li.active {
    background: var(--accent);
    color: white;
  }
  p {
    font-size: 1rem;
    color: var(--ink-secondary);
    margin: 13px 0 0;
    max-width: 72ch;
  }
  .record {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 95px 95px 120px;
    align-items: center;
    gap: 10px;
    padding: 13px 0;
    border-top: 1px solid var(--border);
    margin-top: 14px;
  }
  .record strong {
    font-size: 1rem;
  }
  .record b {
    font-size: 1.24rem;
  }
  .record svg {
    color: var(--accent);
    max-width: 100%;
  }
  .actions {
    justify-content: flex-start;
    margin-top: 20px;
  }
  .remove,
  .warning {
    font-weight: 700;
    color: var(--danger);
  }
  .remove {
    padding: 8px 10px;
  }
  .success {
    color: var(--success);
  }
  dialog {
    margin: auto;
    background: var(--bg-surface);
    color: var(--ink-primary);
    width: min(490px, 90%);
    border-radius: 20px;
    border: 1px solid var(--edge);
  }
  dialog::backdrop {
    background: #0f172a73;
  }
  @media (max-width: 770px) {
    .stats {
      gap: 9px;
    }
    .stat {
      flex-direction: column;
      gap: 6px;
      align-items: start;
      padding: 16px 12px;
    }
    .stat span {
      font-size: 0.86rem;
      min-height: 3em;
    }
    .stat small {
      font-size: 0.83rem;
    }
    .stat strong {
      font-size: 1.35rem;
    }
    .stat svg {
      width: 22px;
    }
    ol {
      grid-template-columns: repeat(10, minmax(0, 1fr));
      gap: 6px;
    }
    .record {
      grid-template-columns: 1fr 1fr 1.5fr;
    }
    .record div:first-child {
      grid-column: 1/-1;
    }
    .local-progress {
      gap: 16px;
    }
  }
  @media (max-width: 530px) {
    .actions button {
      width: 100%;
    }
    ol {
      grid-template-columns: repeat(6, minmax(0, 1fr));
    }
    li {
      border-radius: 8px;
    }
    .stat {
      border-radius: 14px;
    }
    .record {
      gap: 5px;
    }
    .stat span {
      overflow-wrap: anywhere;
    }
  }
</style>
