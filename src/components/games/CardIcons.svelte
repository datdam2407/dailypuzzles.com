<script lang="ts">
  let { id }: { id: string } = $props();
</script>

<!-- The card supplies its localized name. Keep each drawing self-contained so the
     same front can appear twice on the board and again on the print sheet. -->
<svg
  viewBox="0 0 64 64"
  width="100%"
  height="100%"
  aria-hidden="true"
  focusable="false"
  fill="none"
  stroke="#192743"
  stroke-width="2.7"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <!-- Everyday objects -->
  {#if id === 'teapot'}
    <path d="M43 26C65 14 63 46 45 46" stroke-width="8" />
    <path d="M43 26C65 14 63 46 45 46" stroke="#1fc1ab" stroke-width="3.2" />
    <path
      fill="#1fc1ab"
      d="M22 20Q17 23 16 30Q12 29 11 23H3C8 30 6 39 16 43Q18 50 24 53H41C51 46 51 28 42 20Z"
    />
    <path fill="#087e82" stroke="none" d="M41 22Q52 39 27 51.5H40.5C48 45 49 29 41 22Z" />
    <path d="M20 54H45" stroke-width="4" />
    <circle cx="32.5" cy="12" r="4.5" fill="#ffb937" />
    <path fill="#fff4d7" d="M18 21Q20 14 32.5 14T47 21Z" />
    <path
      stroke="#fff"
      stroke-width="3.5"
      d="M33 35V29M33 35L39 33M33 35L37 40M33 35L29 40M33 35L27 33"
    />
    <circle cx="33" cy="35" r="3.3" fill="#ffb937" stroke-width="1.8" />
  {:else if id === 'key'}
    <g transform="rotate(45 32 32)">
      <path
        fill="#ffbf36"
        fill-rule="evenodd"
        d="M27 28A14.5 14.5 0 1 1 37 28V40H44V46H37V51H45V58H27ZM26.5 13A5.5 5.5 0 1 0 37.5 13A5.5 5.5 0 1 0 26.5 13Z"
      />
      <path d="M20.5 15Q20.5 7 28 4.5M30.5 28V53" stroke="#fff4d7" stroke-width="3" />
      <path d="M25 32H39" stroke-width="4" />
    </g>
  {:else if id === 'lamp'}
    <path d="M46 26V42" />
    <circle cx="46" cy="42" r="3" fill="#f96854" />
    <path fill="#1fc1ab" d="M27 26C30 38 17 40 26 53H38C47 40 34 38 37 26Z" />
    <path fill="#ffbe39" d="M22 6H42Q45 6 46 9L54 30H10L18 9Q19 6 22 6Z" />
    <path fill="#fff4d7" stroke="none" d="M25 7.5H33L31 28.5H19Z" />
    <path d="M10 30H54" stroke-width="4" />
    <path stroke="#fff" d="M29 43L28 47" />
    <rect x="17" y="52" width="30" height="7" rx="3.5" fill="#5354ca" />
  {:else if id === 'watch'}
    <rect x="21" y="3" width="22" height="58" rx="4" fill="#5860d6" />
    <path d="M27 8H37M27 56H37" stroke="#b5cdff" />
    <rect x="49" y="27" width="7" height="10" rx="2" fill="#ffbc36" />
    <circle cx="32" cy="32" r="21.5" fill="#ffbc36" />
    <circle cx="32" cy="32" r="16" fill="#fff" stroke-width="2.2" />
    <path d="M32 19V21M45 32H43M32 45V43M19 32H21" />
    <path d="M26 26L32 32L40 25" stroke-width="3.4" />
    <circle cx="32" cy="32" r="2.6" fill="#f96854" stroke="none" />
  {:else if id === 'spectacles'}
    <path d="M5 30L15 16Q18 12 22 16M59 30L49 16Q46 12 42 16" stroke-width="6.5" />
    <path d="M5 30L15 16Q18 12 22 16M59 30L49 16Q46 12 42 16" stroke="#f96854" stroke-width="2.8" />
    <path d="M3 30H7M26 35Q32 29 38 35M57 30H61" stroke-width="5" />
    <path
      fill="#98def6"
      stroke-width="4"
      d="M5 30Q15 25 27 30V37C27 52 6 53 6 38ZM59 30Q49 25 37 30V37C37 52 58 53 58 38Z"
    />
    <path d="M12 38L17 33M44 38L49 33" stroke="#fff" stroke-width="3.8" />
  {:else if id === 'umbrella'}
    <g transform="rotate(16 32 32)">
      <path d="M32 4V52A7 7 0 0 1 18 52" stroke-width="4" />
      <path d="M32 46V52A7 7 0 0 1 18 52" stroke-width="7" />
      <path d="M32 46V52A7 7 0 0 1 18 52" stroke="#ffbc36" stroke-width="3" />
      <path fill="#ff6958" d="M5 33C5 19 17 8 32 8S59 19 59 33Q50 25 43 33Q32 25 21 33Q14 25 5 33Z" />
      <path fill="#fff4d7" d="M21 33C21 22 26 11 32 8C38 11 43 22 43 33Q32 25 21 33Z" />
      <path stroke="#fff" d="M12 23L15 19" />
    </g>
  {:else if id === 'bicycle'}
    <g fill="#d6f4ff" stroke-width="3.5">
      <circle cx="14.5" cy="41" r="11.5" />
      <circle cx="49.5" cy="41" r="11.5" />
    </g>
    <path d="M14.5 41L23 24H43L30 41H14.5M30 41L21 18M49.5 41L40 14H47" stroke-width="5.2" />
    <path
      d="M14.5 41L23 24H43L30 41H14.5M30 41L21 18M49.5 41L40 14H47"
      stroke="#1fc1ab"
      stroke-width="2.2"
    />
    <path fill="#ff6958" d="M15 14H26Q29 14 28 18L19 20Q15 20 15 14Z" />
    <path d="M30 41L34 46H38" />
    <circle cx="30" cy="41" r="3.8" fill="#ffbc36" stroke-width="2" />
    <circle cx="48" cy="14" r="3" fill="#ffbc36" stroke-width="2" />
  {:else if id === 'book'}
    <path fill="#4649ba" d="M10 19Q10 14 15 13L48 5L54 10V49L19 59Q10 60 10 51Z" />
    <path fill="#fff4d7" d="M54 39L17 49Q10 51 15 55Q16 56 20 55L54 46Z" />
    <path fill="#ff6958" d="M33 48L42 45.5V58L37.5 55L33 60Z" stroke-width="2" />
    <path fill="#626ae9" d="M10 51V19Q10 14 15 13L48 5Q49 5 49 7V41L17 49Q12 50 10 51Z" />
    <path d="M17 14V48" />
    <path fill="#ffbc36" d="M33 15Q34 23 42 24Q34 28 33 38Q31 30 24 29Q31 24 33 15Z" stroke-width="2" />
  {:else if id === 'bell'}
    <g transform="rotate(-13 32 32)">
      <circle cx="32" cy="10" r="5.5" fill="#ff6958" />
      <circle cx="32" cy="49" r="8.5" fill="#ff6958" />
      <path fill="#ffbc36" d="M13 45C22 35 10 13 32 13S42 35 51 45Z" />
      <path d="M23 30Q23 22 29 20" stroke="#fff4d7" stroke-width="4" />
      <rect x="10" y="42" width="44" height="8" rx="4" fill="#ffd964" />
    </g>
    <path d="M6 21Q7 13 13 9M57 25Q59 29 58 35" />
  {:else if id === 'compass'}
    <circle cx="32" cy="8.5" r="6" fill="#ffbc36" />
    <circle cx="32" cy="35" r="25.5" fill="#1fc1ab" />
    <circle cx="32" cy="35" r="20.4" fill="#fff4d7" stroke-width="2" />
    <path d="M32 18V21M49 35H46M32 52V49M15 35H18" />
    <path fill="#ff6958" d="M20 47L27 30L44 23L37 40Z" />
    <path fill="#626ae9" d="M20 47L27 30L37 40Z" stroke-width="2" />
    <circle cx="32" cy="35" r="2.7" fill="#fff" stroke-width="1.8" />

    <!-- Garden and nature -->
  {:else if id === 'oak-leaf'}
    <g transform="rotate(41 32 32)">
      <path
        fill="#27ba8d"
        d="M32 54C17 55 8 43 16 39C3 34 7 21 19 25C10 16 16 9 24 14C23-1 41-1 40 14C48 9 54 16 45 25C57 21 61 34 48 39C56 43 47 55 32 54Z"
      />
      <path
        fill="#94da7b"
        stroke="none"
        d="M32 4C28 4 25 8 25.5 16C18 11 12 17 23 28C10 22 5 35 21 39C9 44 23 53 32 52.5Z"
      />
      <path d="M32 65V14M22 19L32 27L42 19M17 30L32 40L47 30M21 44L32 49L43 44" />
    </g>
  {:else if id === 'sunflower'}
    <path d="M30 35Q29 50 34 60" stroke-width="4" />
    <path fill="#27ba8d" d="M32 55Q35 39 55 40Q50 57 32 55ZM32 57Q13 61 10 44Q26 44 32 57Z" />
    <g fill="#ffbf36" stroke-width="2.4">
      {#each [0, 36, 72, 108, 144] as angle}
        <g transform="rotate({angle} 30 24)">
          <ellipse cx="30" cy="11" rx="6" ry="8.5" />
          <ellipse cx="30" cy="37" rx="6" ry="8.5" />
        </g>
      {/each}
    </g>
    <circle cx="30" cy="24" r="11.5" fill="#9c4929" />
    <path d="M25 21H26M33 20H34M29.5 25H30.5M25 29H26M34 29H35" stroke="#ffe693" />
  {:else if id === 'butterfly'}
    {#each [1, -1] as side}
      <g transform="translate(32 0) scale({side} 1)">
        <path fill="#ff6958" d="M2 31C18 26 26 35 23 46S7 61 2 43Z" />
        <path fill="#626ae9" d="M2 31C7 19 23 5 28 11C33 20 25 41 2 36Z" />
        <ellipse
          cx="17"
          cy="24.5"
          rx="5.3"
          ry="6.5"
          fill="#9bf0e2"
          transform="rotate(38 17 24.5)"
          stroke-width="2"
        />
        <circle cx="13" cy="44" r="4.4" fill="#ffdc64" stroke-width="2" />
        <path d="M1 25Q1 15 8 11" />
      </g>
    {/each}
    <ellipse cx="32" cy="36" rx="4.3" ry="14" fill="#192743" />
    <circle cx="32" cy="25" r="4.8" fill="#ffbc36" />
  {:else if id === 'acorn'}
    <g transform="rotate(28 32 32)">
      <path d="M31 17Q30 8 37 4" stroke-width="6" />
      <path fill="#ffb437" d="M14 25Q12 50 27 55L32 60L37 55Q52 50 50 25Z" />
      <path fill="#df6c2d" stroke="none" d="M42 30Q43 50 28 54L32 58L36 54Q49 50 49 29Z" />
      <path d="M21 36Q21 42 25 45" stroke="#fff4d7" stroke-width="4" />
      <path fill="#1fc1ab" d="M10 25C14 7 50 7 54 25Q55 30 50 30H14Q9 30 10 25Z" />
      <path d="M19 23L25 17L39 29M25 29L39 17L45 23" stroke-width="2.1" />
    </g>
  {:else if id === 'pine-tree'}
    <rect x="26" y="44" width="12" height="16" rx="1.5" fill="#df8940" />
    <path fill="#088d85" d="M32 17L7 50H57Z" />
    <path fill="#20b593" d="M32 9L11 37H53Z" />
    <path fill="#74d890" d="M32 3L15 25H49Z" />
    <path
      stroke="none"
      fill="#05665d"
      opacity=".45"
      d="M32 7V23.5H46ZM32 26.5V35.5H50L43 26.5ZM32 38.5V48.5H54L46 38.5Z"
    />
    <path d="M19 60H45" />
  {:else if id === 'shell'}
    <path fill="#ffb43b" d="M18 39L15 53Q14 59 22 57L32 54L42 57Q50 59 49 53L46 39Z" />
    <path
      fill="#ff8373"
      d="M27 55L6 36Q-1 28 9 22Q8 13 19 13Q21 4 32 8Q43 4 45 13Q56 13 55 22Q65 28 58 36L37 55Z"
    />
    <path fill="#ffd297" d="M30 54L19 13Q21 4 32 8Q43 4 45 13L34 54Z" stroke-width="2.3" />
    <path d="M32 9V52M9 22L27 52M55 22L37 52" stroke-width="2.3" />
    <rect x="24" y="50" width="16" height="7" rx="3.5" fill="#fff4d7" />
  {:else if id === 'mushroom'}
    <path d="M9 56H55M15 55L10 47M16 56L19 47M49 55L54 46M48 56L45 49" />
    <path fill="#fff4d7" d="M26 30Q15 58 27 58H37Q49 58 38 30Z" />
    <path fill="#f7cd87" stroke="none" d="M24 42H40L37 33H27Z" />
    <path fill="#ff6154" d="M5 30C8 15 19 6 32 6S56 15 59 30C61 40 47 36 32 36S3 40 5 30Z" />
    <g fill="#fff4d7" stroke-width="2.2">
      <circle cx="17" cy="26" r="5" />
      <circle cx="31" cy="16" r="5.5" />
      <circle cx="45" cy="26" r="6" />
    </g>
  {:else if id === 'feather'}
    <path
      fill="#8d98f9"
      d="M14 49Q10 42 12 30L18 32L14 24Q17 17 23 14L27 20L27 11C35 6 48 3 58 6Q59 20 53 31L44 33L49 36Q45 44 37 47L28 44L31 49Q22 53 14 49Z"
    />
    <path
      fill="#5354ca"
      stroke="none"
      d="M16 48L56.5 7Q57 21 52 30L40 33L47 36Q44 42 37 45.5L25 41L29 48Q22 51 16 48Z"
    />
    <path d="M6 59Q23 39 45 20" stroke-width="3.5" />
  {:else if id === 'tulip'}
    <path d="M32 29V59" stroke-width="4.5" />
    <path fill="#70d48c" d="M32 59Q11 59 7 36Q26 39 32 59Z" />
    <path fill="#1fc1ab" d="M32 59Q32 38 56 31Q56 54 32 59Z" />
    <path fill="#ffb437" d="M21 20Q23 11 32 3Q41 11 43 20Z" />
    <path fill="#ff6958" d="M32 36C17 36 12 24 14 6Q27 9 32 19Q37 9 50 6C52 24 47 36 32 36Z" />
    <path d="M32 19Q35 24 35 29" />
    <path d="M20 16Q20 24 25 27" stroke="#ffd6aa" stroke-width="3.5" />
  {:else if id === 'cloud'}
    <path d="M44 5V9M58 11L55 14M60 25H57M29 11L32 14" stroke-width="3.5" />
    <circle cx="43" cy="24" r="11.5" fill="#ffbc36" />
    <path fill="#9fdef9" d="M16 53C1 53 -1 33 13 31C14 13 38 10 42 28Q52 25 54 35C65 39 62 53 51 53Z" />
    <path
      fill="#e6f9ff"
      stroke="none"
      d="M6 42Q5 34 14.5 32C15 15 38 12 41 30Q50 26 53 36Q43 45 26 42Q14 46 6 42Z"
    />
    <path d="M20 30Q21 24 28 23" stroke="#fff" stroke-width="4" />

    <!-- Travel and landmarks -->
  {:else if id === 'lighthouse'}
    <path fill="#ffcf50" stroke="none" d="M19 16L3 10V25L19 20ZM45 16L61 10V25L45 20Z" />
    <path fill="#ffbc36" d="M23 11H41V24H23Z" />
    <path fill="#ff6958" d="M19 12L32 3L45 12Z" />
    <path fill="#fff4d7" d="M23 24H41L46 55H18Z" />
    <path fill="#ff6958" stroke-width="2" d="M22 30L43 36L44.5 45L20.5 38Z" />
    <path d="M18 24H46" stroke-width="4" />
    <path fill="#5354ca" d="M28 55V49A4 4 0 0 1 36 49V55Z" />
    <path fill="#1fc1ab" d="M5 53Q14 48 23 53T41 53T59 53L55 60H9Z" />
  {:else if id === 'sailboat'}
    <path d="M32 5V45" stroke-width="3.5" />
    <path fill="#ff6958" d="M32 5L47 10L32 15Z" />
    <path fill="#ffbf36" d="M27 11Q22 27 6 38H27Z" />
    <path fill="#1fc1ab" d="M37 17Q50 24 57 38H37Z" />
    <path fill="#5354ca" d="M5 43H59L48 55H16Z" />
    <path d="M19 49H38" stroke="#fff4d7" />
    <path d="M6 57Q12 52 19 57T32 57T45 57T58 57" stroke-width="3.4" />
  {:else if id === 'hot-air-balloon'}
    <path d="M24 43L28 54M40 43L36 54" />
    <path fill="#ff6958" d="M24 45Q11 34 11 23C11-3 53-3 53 23Q53 34 40 45Z" />
    <path fill="#ffe380" d="M28 45C16 22 23 3.5 32 3.5S48 22 36 45Z" stroke-width="2.2" />
    <path d="M32 4V45" stroke-width="2.2" />
    <path
      fill="#fff4d7"
      d="M11 23Q16 29 21 23Q26 29 32 23Q38 29 43 23Q48 29 53 23Q53 27 51 31Q47 36 42 31Q37 36 32 31Q27 36 22 31Q17 36 13 31Q11 27 11 23Z"
      stroke-width="2"
    />
    <path fill="#1fc1ab" d="M24 51H40L38 60H26Z" />
  {:else if id === 'bridge'}
    <path d="M3 30Q11 27 17 14Q32 47 47 14Q53 27 61 30M8 28V39M24 25V39M32 31V39M40 25V39M56 28V39" />
    <path fill="#ff6958" d="M14 53V11H20V53ZM44 53V11H50V53Z" />
    <rect x="3" y="37" width="58" height="6" rx="1.5" fill="#ffbc36" />
    <path fill="#21bbaa" d="M4 52Q11 46 18 52Q25 58 32 52T46 52T60 52V58H4Z" />
  {:else if id === 'mountain'}
    <circle cx="46" cy="18" r="10.5" fill="#ffbc36" />
    <path fill="#1fc1ab" d="M21 54L44 22L61 54Z" />
    <path fill="#626ae9" d="M3 54L25 10L49 54Z" />
    <path fill="#fff" d="M15 30L25 10L36 30L29 28L25 34L21 28Z" />
    <path fill="#363f9c" stroke="none" d="M25 36L29 30L37 33L46.5 52.5H25Z" />
  {:else if id === 'windmill'}
    <path fill="#fff4d7" d="M23 23H41L47 58H17Z" />
    <path fill="#ff6958" d="M17 26Q20 18 32 11Q44 18 47 26Z" />
    <path fill="#1fc1ab" d="M27 58V48A5 5 0 0 1 37 48V58Z" />
    <path d="M8 58H56" stroke-width="3.8" />
    {#each [45, 135, 225, 315] as angle}
      <g transform="rotate({angle} 32 26)">
        <path fill="#ffbc36" d="M32 26V1H41L38 17H32Z" />
      </g>
    {/each}
    <circle cx="32" cy="26" r="5.5" fill="#ff6958" />
  {:else if id === 'train'}
    <path d="M4 56H60" stroke-width="3.5" />
    <path
      fill="#d6f4ff"
      d="M38 6C43 2 48 5 49 8C55 8 56 16 49 16H38C31 16 30 6 38 6Z"
      stroke-width="2.1"
    />
    <path fill="#ffbc36" d="M42 30L39 20H52L49 30Z" />
    <rect x="22" y="28" width="32" height="16" rx="5" fill="#5354ca" />
    <path d="M43 29V43" />
    <path fill="#ff6958" d="M9 44V16H29V44Z" />
    <rect x="14" y="21" width="10" height="11" rx="2" fill="#d6f4ff" stroke-width="2" />
    <rect x="5" y="12" width="28" height="6" rx="2" fill="#1fc1ab" />
    <path fill="#ff6958" d="M6 41H55L60 51H50L45 47H6Z" />
    <circle cx="20" cy="47" r="8" fill="#ffbc36" />
    <circle cx="42" cy="49" r="6" fill="#ffbc36" />
    <path d="M20 47L42 49" stroke-width="3.5" />
  {:else if id === 'anchor'}
    <path
      fill="#5860d6"
      d="M28 15H36V49Q45 47 49 39L43 38L57 29L60 45L55 42Q51 54 32 61Q13 54 9 42L4 45L7 29L21 38L15 39Q19 47 28 49Z"
    />
    <circle cx="32" cy="11.5" r="8.5" fill="#5860d6" />
    <circle cx="32" cy="11.5" r="3.6" fill="#fff" stroke-width="2.2" />
    <rect x="15" y="21" width="34" height="7" rx="3.5" fill="#ffbc36" />
  {:else if id === 'tent'}
    <path d="M29 9L24 17L19 9" stroke-width="4" />
    <path fill="#ff6958" d="M24 17L43 12L60 47L44 54Z" />
    <path fill="#ffbc36" d="M4 54L24 17L44 54Z" />
    <path fill="#4749a8" d="M14 54L24 32L34 54Z" />
    <path fill="#fff4d7" d="M24 32V47L14 54Z" stroke-width="2" />
  {:else if id === 'globe'}
    <path d="M32 50V57M43 4L19 51" stroke-width="4" />
    <path d="M44 6A25.5 25.5 0 0 1 20 51" stroke-width="7" />
    <path d="M44 6A25.5 25.5 0 0 1 20 51" stroke="#ffbc36" stroke-width="2.8" />
    <circle cx="31" cy="28" r="20.5" fill="#84cdfa" />
    <path
      fill="#27ba8d"
      stroke-width="2"
      d="M12 21Q16 11 26 8.5L31 14L25 19L26 24L21 23L19 28L13 27ZM20 29L31 32L33 37L25 44L20 37ZM37 9Q46 12 49 19L44 20L42 25L35 23L33 18L38 15ZM39 29L51 26Q52 38 41 46L40 39L36 35Z"
    />
    <circle cx="31" cy="28" r="20.5" />
    <path fill="#5860d6" d="M18 60Q18 55 24 55H40Q46 55 46 60Z" />
  {/if}
</svg>
