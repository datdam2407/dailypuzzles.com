<script lang="ts">
  import { getLocalizedPath, type Locale } from '../../lib/i18n/ui';
  import StreakDisplay from '../ui/StreakDisplay.svelte';
  let { locale }: { locale: Locale } = $props();
</script>

<a
  href={getLocalizedPath('/progress/', locale)}
  title={locale === 'vi' ? 'Chuỗi ngày luyện tập' : 'Your practice streak'}
>
  <StreakDisplay {locale} compact />
</a>

<style>
  a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 3px 12px;
    background: #fff4e8;
    border: 1px solid #ffe0bd;
    min-width: 58px;
    min-height: 44px;
    border-radius: 22px;
    font-weight: 750;
  }
  a:hover {
    background: #ffe8cf;
  }
  a :global(.streak) {
    font-size: 0.97rem;
    color: #802e0d;
    gap: 5px;
  }
  :global(html[data-senior-mode='true']) a {
    border-color: var(--border);
  }
  @media (max-width: 650px) {
    a {
      padding-inline: 6px;
      min-width: 44px;
      background: none;
      border: none;
    }
    a :global(.streak) {
      gap: 3px;
    }
  }
</style>
