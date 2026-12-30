# PuzzleLab Demo

A bilingual, fully static library of free puzzles. English is at `/`; Vietnamese is under `/vi/`. The UI, artwork, fonts, sounds, clues and puzzle engines work locally. The only runtime persistence is on the player's device. There is no account system, remote storage or application server.

## Run and check

Use Node 22.23.4+ and npm. From the project root:

```sh
npm ci
npm run dev
```

The default development origin is `http://localhost:4321`. Dependencies only need to be fetched for installation. The installed Astro 7.5.3 exposes `z` from `astro/zod`. TypeScript 6 is the latest compatible stable compiler for the installed Astro integrations. The versioned lockfile avoids peer overrides.

```sh
npm run check && npm run test && npm run build
npx svelte-check --tsconfig ./tsconfig.json
npm run audit:seo
npm run preview
```

`dist/` is the entire site. It contains prerendered HTML, CSS, client-side game code, a sitemap, robots directives, and local assets. Serve the directory over HTTP with directory index support. No framework adapter, server functions or postbuild packaging are required. See [DEPLOYMENT.md](./DEPLOYMENT.md).

## Puzzle library

The common `puzzles` collection in `src/content/puzzles/{en,vi}/` is checked by `src/content.config.ts`. Each page uses the same game template and emits its own title, canonical URL, reciprocal locale links, free game schema, breadcrumbs and visible FAQ. `/puzzles/` uses fragment links and CSS for categories; `/crosswords/` offers seven styles. `/kids/` selects puzzles explicitly marked `kid-friendly`. Existing memory exercise and guide links are retained. Artwork and icons are local. The guide exercises load on demand.

### Games under `/puzzles/` and `/vi/puzzles/`

Use Daily for the device’s local edition or Unlimited for a new puzzle. Relaxed is the default. Press F outside text entry for in-place fullscreen in a supported browser. There are no embedded games. The print buttons for Word Search and Sudoku open the native print dialog, where a player can choose paper or PDF.

| Game | Controls and rules |
| --- | --- |
| `word-search` | Choose a theme and 8×8, 10×10 or 12×12. Drag or select two endpoints. Kids opens `?preset=kids` with rightward and downward paths only. |
| `trivia-quiz` | Ten questions drawn from 40 per language; four filters. Choose 1–4 and read the explanation. Challenge allows 15 seconds per question. The earlier five-question `daily-trivia` still works. |
| `wheel-words` | Build dictionary entries with the required center letter. Type or use the wheel. Shuffle, get a hint, or find an entry using all eight letters. |
| `code-cracker` | One letter fills all cells with the same number. Use the grid, A–Z tracker, Check Grid or Reveal Letter. |
| `crypto-quiz` | Fill matching tiles in a built-in proverb, check the quote and see its original spelling. Vietnamese answers ignore diacritics. |
| `sudoku` | Select Gentle (6×6, 2×3 boxes) or one of three 9×9 levels. Clues stay fixed. The original separate 4×4 Mini Sudoku remains available. |
| `killer-sudoku` | Digits in each dashed cage sum to its target without repetition. The helper filters candidate combinations by your entries. Medium and Hard start without digits. |
| `jigsaw-sudoku` | Follow outlined regions instead of boxes; letters mark the regions even in monochrome. Three layouts each for 6×6 and 9×9. |

Sudoku: select a square, then use arrows and digits, N for notes, Backspace to erase, Ctrl/Cmd+Z to undo, Ctrl/Cmd+Shift+Z to redo. Notes are saved; undo history is limited to 150 moves in this session. Both Classic and Jigsaw use `?preset=6x6` for their Kids links and keep those boards separate from 9×9 saves. Query strings do not appear in canonical links or the sitemap. Wide boards scroll inside the game on narrow screens to preserve 44px controls.

### Crosswords

- `/crosswords/{quick,cryptic,american,universal,nostalgia,coffee-break,weekly-challenge}/` and the corresponding `/vi/` paths use one Svelte player. The two local editions are authored as independent answer/clue tuples and row strings in `src/lib/game/crossword-packs/`. `crossword.ts` scans maximal runs, numbers shared starts once, validates the pack and handles moves. The build rejects broken entries before producing HTML. American grids require a word in each direction at every white square.
- Select a clue, type A–Z or use the mobile entry bar. Vietnamese input normalizes Đ and accented letters. Space, Shift or a second press on the same crossing switches direction; arrows skip blocks. Enter or Tab advances a clue; Shift+Tab goes back. Tab at a boundary leaves the board. F outside a text entry area or Shift+F on the grid toggles fullscreen if available. Cryptic offers explanations; printing uses blank numbered squares and clue text, never the solution.
- The featured edition rotates by local date, or on Mondays for Weekly. Switching editions preserves unfinished positions separately. Relaxed has optional immediate checks. Challenge tracks visible active seconds, including when the stopwatch is hidden. Pause stops the clock. Solving Weekly earns a trophy recorded in the device's existing score snapshot. No network round trip is needed.
- Former crossword URLs redirect to the seven new styles. A browser with an earlier grid can continue via Progress or the puzzle selector: `crossword-archive.ts` regenerates that specific historical seed on demand. No new puzzles use this compatibility decoder.

### Other games

- Learn the controls for the other puzzles in the instructions below each game. Large Text increases font size and contrast. Optional sound and visible cues work together. The daily edition follows the local calendar, not a single global instant.

## Your progress

`/progress/` and `/vi/progress/` are static shells marked `noindex, follow`. The calendar, scores and saved boards are populated by the browser. No local results appear in generated HTML.

| Browser key | Contents |
| --- | --- |
| `pm_v1_streak` | One credit per local calendar day after finishing any puzzle; current/longest run, total days and up to 365 active dates. The last 30 calendar days are displayed. |
| `pm_v1_stats` | Per-puzzle best score, latest score, completion date, number of plays and up to 20 recent scores. |
| `pm_v1_saves` | Validated board edition, seed, cells, cursor and, as applicable, direction, elapsed seconds, last edit time, pace, pause/display options, level and pencil notes. Crosswords and Code Cracker are saved per language. Sudoku resumes across locales; legacy grids use their original generator. |
| `pm_v1_daily_history` | Up to 180 recent results for the three-round memory challenge. |
| `pm_v1_senior_mode`, `pm_v1_muted` | Boolean display and sound preferences. |

Only the first completion of a day extends a streak. A missed day resets the next run to one. A run started just before midnight stays on its starting board; activity counts on the day it finishes. In-progress saves do not count as wins. Clearing progress removes only `pm_v1_` keys, not unrelated browser data.

Export a JSON copy before changing devices, browser profiles, origins or ports. Import validates a versioned snapshot before replacing the six managed values. Failed writes trigger rollback. Preferences and grids remain private to the current browser. If storage is blocked or full, play can continue with temporary state that may disappear on navigation. Generated score cards use local Canvas; quiz estimates are recreational, not diagnostic.
