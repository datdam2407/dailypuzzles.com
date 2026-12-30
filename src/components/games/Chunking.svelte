<script lang="ts">
  import { seededInt } from '../../lib/game/prng';
  import type { Locale } from '../../lib/i18n/ui';
  let { locale }: { locale: Locale } = $props();
  const vi = $derived(locale === 'vi');
  let digits = $state('');
  let phase = $state<'ready' | 'study' | 'recall' | 'done'>('ready');
  let guess = $state('');
  let grouped = $state(true);
  function start() {
    digits = Array.from({ length: 8 }, () => seededInt(Math.random, 0, 9)).join('');
    guess = '';
    phase = 'study';
  }
</script>

<section class="frame" aria-live="polite">
  <h3>{vi ? 'Thử chia nhóm 8 chữ số' : 'Try grouping eight digits'}</h3>
  {#if phase === 'ready' || phase === 'done'}
    {#if phase === 'done'}
      <p>
        {digits === guess
          ? vi
            ? 'Chính xác!'
            : 'Exactly right!'
          : vi
            ? `Bạn nhập ${guess}. Đáp án: ${digits}.`
            : `You typed ${guess}. The number was ${digits}.`}
      </p>
    {/if}
    <button class="primary" onclick={start}>{vi ? 'Tạo dãy số mới' : 'Generate a new number'}</button>
  {:else if phase === 'study'}
    <p class="digits">{grouped ? digits.match(/../g)?.join(' ') : digits}</p>
    <button class="secondary" onclick={() => (grouped = !grouped)}>
      {grouped ? (vi ? 'Bỏ nhóm' : 'Ungroup') : vi ? 'Chia nhóm' : 'Group digits'}
    </button>
    <button class="primary" onclick={() => (phase = 'recall')}>
      {vi ? 'Ẩn dãy số' : 'Hide number'}
    </button>
  {:else}
    <form
      onsubmit={(event) => {
        event.preventDefault();
        phase = 'done';
      }}
    >
      <label>
        {vi ? 'Nhập 8 chữ số' : 'Type all eight digits'}<input
          bind:value={guess}
          inputmode="numeric"
          minlength="8"
          maxlength="8"
          pattern="[0-9]+"
          required
        />
      </label>
      <button class="primary">{vi ? 'Kiểm tra' : 'Check'}</button>
    </form>
  {/if}
</section>

<style>
  section {
    background: var(--panel);
    text-align: center;
    margin-block: 2rem;
    padding: 22px 12px;
  }
  h3 {
    margin-bottom: 1rem;
  }
  button {
    margin: 5px;
  }
  input {
    display: block;
    margin: 10px auto;
    background: var(--bg-surface);
    padding: 8px;
    width: 13ch;
    border: var(--outline);
    border-radius: 12px;
    text-align: center;
    font-size: 1.4rem;
  }
  .digits {
    font-size: 1.8rem;
    letter-spacing: 0.08em;
    font-weight: 800;
  }
</style>
