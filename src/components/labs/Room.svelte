<script lang="ts">
  let { index }: { index: number } = $props();
</script>

<svg
  width="64"
  height="64"
  viewBox="0 0 64 64"
  aria-hidden="true"
  stroke="#20274b"
  stroke-width="2.4"
  stroke-linecap="round"
  stroke-linejoin="round"
  fill="none"
>
  {#if index === 0}
    <rect x="13" y="6" width="38" height="52" rx="3" fill="#fbc584" /><path
      fill="#ee885c"
      d="M18 11h28v46H18z"
    /><path d="M23 16h18v14H23z" fill="#fffbe7" /><path d="M32 16v14m-9-7h18M8 58h48" /><circle
      cx="39"
      cy="39"
      r="3"
      fill="#ffe677"
    />
  {:else if index === 1}
    <path d="M27 25v-8a8 8 0 0 1 16 0v12h-6V17a2 2 0 0 0-4 0v8Z" fill="#adc7dc" /><path
      d="M7 35h50l-6 19H13Z"
      fill="#b6f1e2"
    /><rect x="4" y="29" width="56" height="8" rx="4" fill="white" /><path
      d="M14 29v-6m-5 0h10m31 6v-6m-4 0h8M30 41v6"
    />
  {:else if index === 2}
    <rect x="9" y="13" width="46" height="34" rx="9" fill="#a5b4fc" /><path
      d="M32 13v27m-21 9v6m42-6v6"
    /><rect x="13" y="33" width="38" height="10" rx="4" fill="#ede9fe" /><path
      fill="#8488ed"
      d="M16 39h32v-9c0-9 12-8 12 0v16q0 4-5 4H9q-5 0-5-4V30c0-8 12-9 12 0Z"
    />
  {:else if index === 3}
    <rect x="11" y="4" width="42" height="56" rx="21" fill="#ffcc67" /><rect
      x="16"
      y="9"
      width="32"
      height="46"
      rx="16"
      fill="#9ee0fa"
    /><path stroke="white" stroke-width="4" d="m24 31 9-12m-6 23 12-17" />
  {:else}
    <rect x="8" y="8" width="48" height="43" rx="6" fill="#ffa2a7" /><rect
      x="12"
      y="15"
      width="19"
      height="13"
      rx="4"
      fill="white"
    /><rect x="33" y="15" width="19" height="13" rx="4" fill="white" /><path
      d="m8 26-4 16h56l-4-16Z"
      fill="#fdcfce"
    /><path d="M4 42h56v10H4z" fill="#ed8d64" /><path d="M10 52v5m44-5v5" />
  {/if}
</svg>
