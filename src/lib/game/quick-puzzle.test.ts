import { describe, expect, it } from 'vitest';
import { createSeededRng, getTodayDateString } from './prng';
import {
  SET_SIZE,
  createQuickPuzzle,
  quickPuzzleView,
  scrambledLetters,
  updateQuickPuzzle,
  type QuickGame,
  type QuickPuzzle,
} from './quick-puzzle';

function daily(kind: QuickGame, locale: 'en' | 'vi', day = '2026-12-28') {
  return createQuickPuzzle(kind, locale, createSeededRng('daily', `${kind}-${locale}`, day));
}

function solve(game: QuickPuzzle) {
  const { question } = quickPuzzleView(game);
  const answer = game.kind === 'word-scramble' ? [...question.answer] : [question.answer];
  for (const value of answer) {
    const index = question.choices.findIndex(
      (choice, i) => value === choice && !game.picked.includes(i),
    );
    game = updateQuickPuzzle(game, { type: 'pick', index });
  }
  return game;
}

for (const kind of ['daily-trivia', 'word-scramble'] as const) {
  for (const locale of ['en', 'vi'] as const) {
    describe(`${kind} · ${locale}`, () => {
      it('reproduces the entire local edition and avoids the last set in practice', () => {
        const atNight = getTodayDateString(new Date(2026, 11, 28, 23, 59));
        const game = daily(kind, locale, atNight);
        expect(game).toEqual(daily(kind, locale));
        expect(game.questions).not.toEqual(daily(kind, locale, '2026-12-29').questions);
        const practice = createQuickPuzzle(
          kind,
          locale,
          createSeededRng('unlimited', kind),
          game.questions,
        );
        expect(practice.questions).toHaveLength(5);
        const seen = new Set(game.questions.map((q) => q.prompt));
        expect(practice.questions.every((q) => !seen.has(q.prompt))).toBe(true);
      });

      it('offers distinct, solvable questions with four unique choices or whole letter tiles', () => {
        const seen = new Set<string>();
        for (let day = 1; day <= 31; day++) {
          let game = daily(kind, locale, getTodayDateString(new Date(2026, 11, day)));
          expect(new Set(game.questions.map((q) => q.prompt)).size).toBe(5);
          for (const q of game.questions) {
            seen.add(q.prompt);
            expect(q.explanation.length).toBeGreaterThan(15);
            if (kind === 'word-scramble') {
              expect(q.choices.join('')).not.toEqual(q.answer);
              expect([...q.choices].sort()).toEqual([...q.answer].sort());
              expect(q.choices.every((c) => /^\p{Lu}$/u.test(c))).toBe(true);
            } else {
              expect(new Set(q.choices).size).toBe(4);
              expect(q.choices).toContain(q.answer);
              expect(q.hint).toBeTruthy();
            }
            game = solve(game);
            expect(quickPuzzleView(game).answered).toBe(true);
            expect(updateQuickPuzzle(game, { type: 'pick', index: 0 })).toBe(game);
            game = updateQuickPuzzle(game, { type: 'next' });
          }
          expect(quickPuzzleView(game)).toMatchObject({ score: SET_SIZE, finished: true });
          expect(updateQuickPuzzle(game, { type: 'next' })).toBe(game);
          expect(updateQuickPuzzle(game, { type: 'pause' })).toBe(game);
        }
        expect(seen.size).toBeGreaterThanOrEqual(20);
      });

      it('rejects invalid actions and leaves a paused question untouched', () => {
        const game = daily(kind, locale);
        for (const index of [-1, 0.4, NaN, game.questions[0].choices.length]) {
          expect(updateQuickPuzzle(game, { type: 'pick', index })).toBe(game);
        }
        expect(updateQuickPuzzle(game, { type: 'next' })).toBe(game);
        const hinted = updateQuickPuzzle(game, { type: 'hint' });
        const paused = updateQuickPuzzle(hinted, { type: 'pause' });
        expect(solve(paused)).toBe(paused);
        expect(updateQuickPuzzle(paused, { type: 'resume' })).toEqual(hinted);
        expect(quickPuzzleView(solve(hinted)).score).toBe(1);
      });
    });
  }
}

it('keeps Vietnamese marks on tiles and rotates a shuffle that returns the original word', () => {
  expect(scrambledLetters('ĐƯỜNG'.normalize('NFD'), () => 0.999)).toEqual(['Ư', 'Ờ', 'N', 'G', 'Đ']);
  expect(scrambledLetters('SPOON', () => 0.999)).toEqual(['P', 'O', 'O', 'N', 'S']);
});

it('allows corrections without reusing one tile or scoring a revealed word', () => {
  const start = daily('word-scramble', 'vi');
  let game = updateQuickPuzzle(start, { type: 'pick', index: 0 });
  expect(updateQuickPuzzle(game, { type: 'pick', index: 0 })).toBe(game);
  expect(updateQuickPuzzle(game, { type: 'undo' })).toEqual(start);
  for (let index = 1; index < start.questions[0].choices.length; index++) {
    game = updateQuickPuzzle(game, { type: 'pick', index });
  }
  expect(quickPuzzleView(game)).toMatchObject({ retry: true, answered: false, score: 0 });
  expect(quickPuzzleView(game).hintIndex).toBeGreaterThanOrEqual(0);
  expect(updateQuickPuzzle(game, { type: 'clear' })).toEqual(start);
  const revealed = updateQuickPuzzle(game, { type: 'reveal' });
  expect(quickPuzzleView(revealed)).toMatchObject({ answered: true, score: 0, retry: false });
  expect(updateQuickPuzzle(revealed, { type: 'undo' })).toBe(revealed);
  expect(updateQuickPuzzle(revealed, { type: 'next' }).picked).toEqual([]);
});

it('locks in a wrong quiz choice and counts completion even with no correct answers', () => {
  let game = daily('daily-trivia', 'en');
  for (const question of game.questions) {
    expect(updateQuickPuzzle(game, { type: 'reveal' })).toBe(game);
    const index = question.choices.findIndex((choice) => choice !== question.answer);
    game = updateQuickPuzzle(game, { type: 'pick', index });
    expect(updateQuickPuzzle(game, { type: 'undo' })).toBe(game);
    expect(solve(game)).toBe(game);
    game = updateQuickPuzzle(game, { type: 'next' });
  }
  expect(quickPuzzleView(game)).toMatchObject({ finished: true, score: 0 });
});
