<script lang="ts">
  import { onMount } from 'svelte';
  import { getSeniorMode, setSeniorMode } from '../../lib/game/storage';

  import { COMMON_UI, type Locale } from '../../lib/i18n/ui';
  let { locale }: { locale: Locale } = $props();
  let enabled = $state(false);
  const label = $derived(COMMON_UI[locale].controls.seniorToggleOff);

  function apply(next: boolean) {
    enabled = next;
    document.documentElement.setAttribute('data-senior-mode', String(enabled));
    window.dispatchEvent(new CustomEvent('senior-mode-change', { detail: { enabled } }));
  }
  function toggle() {
    const next = !enabled;
    setSeniorMode(next);
    apply(next);
  }
  onMount(() => {
    const sync = () => {
      const stored = getSeniorMode();
      if (enabled !== stored || document.documentElement.dataset.seniorMode !== String(stored))
        apply(stored);
    };
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener('puzzlelab:score', sync);
    window.addEventListener('pageshow', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('puzzlelab:score', sync);
      window.removeEventListener('pageshow', sync);
    };
  });
</script>

<button
  id="large-text"
  type="button"
  role="switch"
  aria-checked={enabled}
  aria-label={label}
  title={label}
  onclick={toggle}
>
  <span class="letters" aria-hidden="true">Aa</span><span class="caption">{label}</span><span
    class="track"
    aria-hidden="true"
  ></span>
</button>

<style>
  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 44px;
    min-height: 44px;
    gap: 8px;
    font-size: 0.895rem;
    font-weight: 700;
    color: var(--ink-secondary);
    white-space: nowrap;
  }
  .letters {
    font-size: 1.16rem;
    font-weight: 800;
    letter-spacing: -0.055em;
    color: var(--ink-primary);
  }
  .track {
    display: block;
    width: 37px;
    height: 22px;
    border-radius: 20px;
    background: #64748b;
    padding: 3px;
    transition: background 0.18s;
    margin-left: 2px;
  }
  .track::before {
    content: '';
    display: block;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: white;
    transition: transform 0.18s;
    box-shadow: 0 1px 3px #0f172a45;
  }
  button:hover,
  .track:hover {
    color: var(--accent);
  }
  :global(html[data-senior-mode='true']) .track {
    background: var(--accent);
  }
  :global(html[data-senior-mode='true']) .track::before {
    transform: translateX(15px);
  }
  @media (max-width: 1200px) {
    .caption {
      display: none;
    }
  }
  @media (max-width: 670px) {
    .track {
      display: none;
    }
    button {
      border-radius: 11px;
      border: 1px solid var(--border);
    }
    :global(html[data-senior-mode='true']) button {
      background: var(--accent);
    }
    :global(html[data-senior-mode='true']) .letters {
      color: white;
    }
  }
</style>
