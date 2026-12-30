import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSeededRng, getTodayDateString, mulberry32 } from './prng';
import { createActiveTimer } from './runtime';
import { TRIVIA_BANK, TRIVIA_TOPICS } from './trivia-bank';
import {
  TRIVIA_FILTERS,
  TRIVIA_LENGTH,
  TRIVIA_LIMIT_MS,
  answerTrivia,
  createTriviaQuiz,
  nextTriviaQuestion,
  triviaView,
} from './trivia-quiz';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const expectedTopics = {
  mix: TRIVIA_TOPICS,
  'science-nature': ['science', 'nature'],
  'world-history': ['geography', 'history'],
  general: ['arts', 'everyday'],
};

for (const locale of ['en', 'vi'] as const) {
  const bank = TRIVIA_BANK[locale];
  describe(`Trivia Quiz · ${locale}`, () => {
    it('contains exactly forty different questions with four choices, one key and a concise explanation', () => {
      expect(bank).toHaveLength(40);
      expect(new Set(bank.map((q) => q.prompt)).size).toBe(40);
      for (const q of bank) {
        expect(TRIVIA_TOPICS).toContain(q.topic);
        expect(q.prompt.trim()).toMatch(/\?$/);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options.map((option) => option.trim().normalize().toLowerCase())).size).toBe(4);
        expect(q.options.every((option) => option.trim().length > 0)).toBe(true);
        expect([0, 1, 2, 3]).toContain(q.correctIndex);
        expect(q.explanation.length).toBeGreaterThan(20);
        expect(q.explanation.match(/[.!?](?=\s|$)/g)?.length).toBeOneOf([1, 2]);
      }
    });

    for (const filter of TRIVIA_FILTERS) {
      it(`selects ten distinct ${filter} questions, preserving keys when shuffling`, () => {
        const seen = new Set<string>();
        const positions = new Set<number>();
        for (let seed = 0; seed < 16; seed++) {
          const quiz = createTriviaQuiz(locale, filter, mulberry32(seed));
          expect(quiz.questions).toHaveLength(10);
          expect(new Set(quiz.questions.map((q) => q.prompt)).size).toBe(10);
          expect(new Set(quiz.questions.map((q) => q.topic))).toEqual(new Set(expectedTopics[filter]));
          for (const question of quiz.questions) {
            const original = bank.find((q) => q.prompt === question.prompt)!;
            expect([...question.options].sort()).toEqual([...original.options].sort());
            expect(question.options[question.correctIndex]).toBe(
              original.options[original.correctIndex],
            );
            seen.add(question.prompt);
            positions.add(question.correctIndex);
          }
        }
        expect(seen.size).toBe(filter === 'mix' ? 40 : filter === 'general' ? 12 : 14);
        expect(positions.size).toBe(4);
      });

      it(`repeats the full ${filter} edition until the next local date`, () => {
        const daily = (date: Date) =>
          createTriviaQuiz(
            locale,
            filter,
            createSeededRng('daily', `trivia-quiz-${locale}-${filter}`, getTodayDateString(date)),
          );
        const morning = daily(new Date(2026, 11, 31, 0, 1));
        expect(daily(new Date(2026, 11, 31, 23, 59))).toEqual(morning);
        expect(daily(new Date(2027, 0, 1))).not.toEqual(morning);
      });
    }
  });
}

it('draws new practice sets using fresh unlimited seeds', () => {
  vi.spyOn(Date, 'now').mockReturnValue(1000);
  vi.spyOn(Math, 'random').mockReturnValueOnce(0.15).mockReturnValueOnce(0.75);
  const run = () => createTriviaQuiz('en', 'mix', createSeededRng('unlimited', 'trivia-quiz-en-mix'));
  expect(run().questions.map((q) => q.prompt)).not.toEqual(run().questions.map((q) => q.prompt));
});

it('refuses premature timeouts, invalid choices, skipped questions and resubmission', () => {
  const quiz = createTriviaQuiz('vi', 'mix', mulberry32(12));
  for (const index of [null, -1, 4, 0.75, NaN, Infinity]) expect(answerTrivia(quiz, index)).toBe(quiz);
  for (const time of [-1, NaN, Infinity]) expect(answerTrivia(quiz, 0, time)).toBe(quiz);
  expect(nextTriviaQuestion(quiz)).toBe(quiz);
  expect(answerTrivia(quiz, null, 14_999)).toBe(quiz);
  const locked = answerTrivia(quiz, 0);
  expect(answerTrivia(locked, 1)).toBe(locked);
  expect(answerTrivia(locked, null, TRIVIA_LIMIT_MS)).toBe(locked);
  expect(quiz.answers).toEqual([]);
  expect(triviaView(nextTriviaQuestion(locked)).answered).toBe(false);
});

it('keeps Relaxed untimed and applies a hard 15-second boundary only in Challenge', () => {
  const quiz = createTriviaQuiz('en', 'general', mulberry32(43));
  const right = quiz.questions[0].correctIndex;
  expect(triviaView(answerTrivia(quiz, right))).toMatchObject({ correct: true, expired: false });
  expect(triviaView(answerTrivia(quiz, right, 14_999)).score).toBe(1);
  for (const elapsed of [15_000, 17_500]) {
    const timeout = answerTrivia(quiz, null, elapsed);
    expect(answerTrivia(quiz, right, elapsed)).toEqual(timeout);
    expect(triviaView(timeout)).toMatchObject({ answered: true, expired: true, score: 0 });
  }
});

it('uses active time so a hidden tab and a manual pause do not spend the countdown', () => {
  const page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.stubGlobal('document', page);
  let now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const clock = createActiveTimer();
  clock.start();
  now += 6000;
  page.visibilityState = 'hidden';
  page.dispatchEvent(new Event('visibilitychange'));
  now += 90_000;
  page.visibilityState = 'visible';
  page.dispatchEvent(new Event('visibilitychange'));
  now += 1500;
  clock.pause();
  now += 60_000;
  clock.start();
  now += 7000;
  const quiz = createTriviaQuiz('vi', 'world-history', mulberry32(5));
  const right = quiz.questions[0].correctIndex;
  expect(triviaView(answerTrivia(quiz, right, clock.getElapsedSec() * 1000)).correct).toBe(true);
  now += 500;
  expect(triviaView(answerTrivia(quiz, right, clock.getElapsedSec() * 1000)).expired).toBe(true);
  clock.pause();
});

it.each([0, 4, 10])('finishes once at %i correct, counting misses and timeouts as zero', (score) => {
  let quiz = createTriviaQuiz('en', 'science-nature', mulberry32(37));
  for (let i = 0; i < TRIVIA_LENGTH; i++) {
    const { question, finished, answered } = triviaView(quiz);
    expect({ finished, answered }).toEqual({ finished: false, answered: false });
    const choice = i < score ? question.correctIndex : (question.correctIndex + 1) % 4;
    quiz = i >= score && i % 2 ? answerTrivia(quiz, null, TRIVIA_LIMIT_MS) : answerTrivia(quiz, choice);
    expect(triviaView(quiz).question.explanation).toBe(question.explanation);
    if (i < TRIVIA_LENGTH - 1) quiz = nextTriviaQuestion(quiz);
  }
  expect(triviaView(quiz)).toMatchObject({ finished: true, score, accuracyPct: score * 10 });
  expect(answerTrivia(quiz, 0)).toBe(quiz);
  expect(nextTriviaQuestion(quiz)).toBe(quiz);
});
