<script lang="ts">
  import type { Avatar } from '../../lib/game/daily-profiles';

  let { avatar, size = 88, label }: { avatar: Avatar; size?: number; label?: string } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 100 100"
  role={label ? 'img' : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : true}
  fill="none"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <circle cx="50" cy="50" r="50" fill={avatar.bg} />

  {#if avatar.hairStyle === 'bob'}
    <path
      fill={avatar.hair}
      d="M50 12C16 12 26 54 18 68Q25 75 40 74H60Q75 75 82 68C73 52 84 12 50 12Z"
    />
    <path fill="#170f24" opacity=".25" d="M24 71Q31 63 29 44H71Q69 63 76 71Q50 79 24 71Z" />
  {:else if avatar.hairStyle === 'bun'}
    <ellipse cx="54" cy="15" rx="15" ry="12" fill={avatar.hair} />
    <path d="M44 13Q47 6 56 6" stroke="white" stroke-width="2.2" opacity=".2" />
    <path d="M42 20Q51 15 64 19" stroke={avatar.shirt} stroke-width="4" />
  {:else if avatar.hairStyle === 'curly'}
    <path
      fill={avatar.hair}
      d="M27 53Q16 49 21 39Q15 29 25 24Q25 14 36 15Q42 5 51 11Q61 5 67 16Q77 15 77 26Q86 31 80 41Q83 49 73 53Z"
    />
  {/if}

  <!-- Shoulders and crew neck -->
  <path fill={avatar.shirt} d="M10 100Q13 80 38 75H62Q87 80 90 100Z" />
  <path fill="white" opacity=".16" d="M12 100Q15 82 35 77Q20 85 19 100Z" />
  <path fill="#130f28" opacity=".14" d="M69 78Q87 84 90 100H79Q78 87 69 78Z" />
  <path d="M35 77C38 92 62 92 65 77" stroke="#171529" stroke-width="2.5" opacity=".24" />
  <path fill={avatar.skin} d="M40 62H60V73Q60 75 63 76C60 88 40 88 37 76Q40 75 40 73Z" />
  <path fill="#612721" opacity=".22" d="M40 65H60V73Q54 77 40 74Z" />

  <!-- Ears and face -->
  <g fill={avatar.skin}>
    <ellipse cx="28.5" cy="48" rx="6" ry="7.5" />
    <ellipse cx="71.5" cy="48" rx="6" ry="7.5" />
    <path d="M28 40C28 25 37 17 50 17S72 25 72 40V48C72 63 60 72 50 72S28 63 28 48Z" />
  </g>
  <path d="M25.5 46Q28 44 29 50M74.5 46Q72 44 71 50" stroke="#782e22" opacity=".34" stroke-width="2" />
  <path
    fill="#64261f"
    opacity=".1"
    d="M61 21Q72 27 72 40V48C72 63 60 72 50 72Q43 72 37 67C55 74 69 59 68 42Q68 28 61 21Z"
  />

  <g fill={avatar.hair}>
    {#if avatar.hairStyle === 'short'}
      <path
        d="M28 45Q22 32 27 24Q30 17 37 17C44 11 58 16 64 9Q68 13 65 19C75 22 77 35 71 45L68 34Q64 33 62 27C54 34 41 28 33 34L30 45Z"
      />
      <path d="M34 25C41 19 49 24 57 20" stroke="white" stroke-width="2.5" opacity=".18" />
    {:else if avatar.hairStyle === 'bun'}
      <path d="M28 46C20 33 28 17 46 16C66 13 80 28 72 46Q69 33 55 26Q43 34 32 34Z" />
      <path d="M31 29Q36 22 46 21M65 25L69 31" stroke="white" stroke-width="2" opacity=".18" />
    {:else if avatar.hairStyle === 'curly'}
      <path
        d="M26 41Q21 34 25 28L34 19L48 14L64 18L74 26Q80 35 71 42Q66 40 67 32Q61 35 57 29Q51 36 44 30Q39 35 33 32Q34 40 26 41Z"
      />
      <path
        d="M27 29Q28 23 34 23M39 20Q43 15 49 18M58 19Q63 18 65 23"
        stroke="white"
        stroke-width="2.3"
        opacity=".18"
      />
    {:else if avatar.hairStyle === 'bob'}
      <path d="M25 38C26 12 53 7 62 17Q76 22 75 43L70 56Q72 34 57 25Q52 34 32 36Q29 44 30 56Z" />
      <path d="M31 29Q37 19 49 19M64 23Q69 26 70 32" stroke="white" stroke-width="2.4" opacity=".18" />
    {:else}
      <path d="M35 31Q38 24 47 23" stroke="white" stroke-width="3.5" opacity=".26" />
    {/if}
  </g>

  <!-- Expression -->
  <path d="M35 39Q39 36 44 38M56 38Q61 36 65 39" stroke="#332129" stroke-width="2.3" />
  {#each [40, 60] as x (x)}
    <ellipse cx={x} cy="46.5" rx="4.3" ry="3.7" fill="#fffaf4" />
    <ellipse cx={x} cy="46" rx="2.8" ry="3.3" fill="#24202c" />
    <circle cx={x - 0.8} cy="44.8" r=".9" fill="white" />
  {/each}
  <g fill="#d84443" opacity=".22">
    <ellipse cx="36" cy="54" rx="4.4" ry="2.5" />
    <ellipse cx="64" cy="54" rx="4.4" ry="2.5" />
  </g>
  <path d="M50 48L48 54Q49 55.5 52 54.5" stroke="#762f27" stroke-width="1.8" opacity=".55" />
  <path d="M42 59Q50 61 58 59C56 67 44 67 42 59Z" fill="#622637" />
  <path d="M43.5 59.3Q50 60.7 56.5 59.3Q55 62.1 50 62.1T43.5 59.3Z" fill="#fffaf4" />

  {#if avatar.glasses}
    <g stroke="#202035" stroke-width="2.4">
      <rect x="31.5" y="40.5" width="16.5" height="13" rx="5.5" />
      <rect x="52" y="40.5" width="16.5" height="13" rx="5.5" />
      <path d="M48 45.5Q50 44 52 45.5M28 43L31.5 44M68.5 44L72 43" />
    </g>
    <path d="M34 46L36 43.5M54.5 46L56.5 43.5" stroke="white" stroke-width="1.6" opacity=".75" />
  {/if}
</svg>

<style>
  svg {
    display: block;
    max-width: 100%;
    height: auto;
    aspect-ratio: 1;
    border-radius: 50%;
    overflow: hidden;
  }
</style>
