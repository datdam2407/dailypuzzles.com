<script lang="ts">
  import { siteConfig } from '../../config/site';
  import type { Snippet } from 'svelte';
  import type { Locale } from '../../lib/i18n/ui';
  let { locale, title, children }: { locale: Locale; title: string; children: Snippet } = $props();
</script>

<section class="lab frame" id="practice" aria-labelledby="lab-title">
  <div class="lab-heading">
    <span class="beaker" aria-hidden="true">
      <svg
        width="27"
        height="27"
        viewBox="0 0 24 24"
        stroke="currentColor"
        stroke-width="1.9"
        stroke-linejoin="round"
        stroke-linecap="round"
        fill="none"
      >
        <path
          d="M8 3h8m-6 0v7l-6.3 9c-.6 1 .1 2 1.2 2h14.2c1.1 0 1.8-1 1.2-2L14 10V3M7 15q3-2 5 0t5 0"
        />
      </svg>
    </span>
    <div>
      <span class="eyebrow">
        {locale === 'vi' ? `Thực hành cùng ${siteConfig.brandName}` : `${siteConfig.brandName} Practice`}
      </span>
      <h2 id="lab-title">{title}</h2>
    </div>
  </div>
  {@render children()}
</section>

<style>
  .lab {
    color: var(--ink-primary);
    background: linear-gradient(150deg, var(--panel), var(--bg-surface) 58%);
    padding: clamp(16px, 3vw, 30px);
    line-height: 1.55;
    margin: 2.6rem auto;
    box-shadow: 0 6px 24px #353a650a;
    isolation: isolate;
  }
  .lab-heading {
    display: flex;
    gap: 15px;
    align-items: center;
    margin-bottom: 22px;
  }
  .lab .eyebrow {
    font-size: 0.74rem;
    display: block;
    margin-bottom: 4px;
  }
  .lab h2#lab-title {
    margin: 0;
    font-size: clamp(1.28rem, 2.5vw, 1.65rem);
    text-align: left;
  }
  .beaker {
    color: var(--accent);
    display: grid;
    place-items: center;
    background: var(--bg-surface);
    width: 52px;
    height: 52px;
    flex-shrink: 0;
    border-radius: 15px;
    border: 1px solid var(--edge);
  }
  .lab :global(input),
  .lab :global(select) {
    font: inherit;
    min-height: 48px;
    min-width: 0;
    width: 100%;
    padding: 9px 13px;
    border-radius: 12px;
    background: var(--bg-surface);
    border: 1.5px solid var(--ink-muted);
    color: var(--ink-primary);
  }
  .lab :global(a.primary) {
    color: white;
    text-decoration: none;
  }
  .lab :global(p) {
    color: var(--ink-secondary);
    margin: 12px 0;
  }
  .lab :global(.lab-note) {
    font-size: 0.92rem;
    color: var(--ink-muted);
  }
  .lab :global(.lab-action) {
    margin-top: 20px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 12px;
  }
  .lab :global(button) {
    min-height: 46px;
  }
  .lab :global(button:disabled) {
    opacity: 1;
    background: var(--bg-subtle);
    border-color: var(--border);
    color: var(--ink-muted);
    box-shadow: none;
  }
  .lab :global(.success) {
    color: var(--success);
    font-weight: 700;
  }
  .lab :global(.mistake) {
    color: var(--danger);
    font-weight: 700;
  }
  @media (max-width: 530px) {
    .lab-heading {
      gap: 10px;
    }
    .beaker {
      width: 41px;
      height: 44px;
    }
    .lab {
      margin: 2rem -6px;
    }
    .lab :global(.lab-action .primary) {
      width: 100%;
      font-size: 0.98rem;
    }
  }
</style>
