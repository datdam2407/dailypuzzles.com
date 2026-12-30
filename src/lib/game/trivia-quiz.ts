import { seededShuffle } from './prng';
import type { Locale } from './runtime';
import { TRIVIA_BANK, TRIVIA_TOPICS, type TriviaQuestion, type TriviaTopic } from './trivia-bank';

export const TRIVIA_LENGTH = 10;
export const TRIVIA_LIMIT_MS = 15_000;
export const TRIVIA_FILTERS = ['mix', 'science-nature', 'world-history', 'general'] as const;
export type TriviaFilter = (typeof TRIVIA_FILTERS)[number];
const topics: Record<TriviaFilter, readonly TriviaTopic[]> = {
  mix: TRIVIA_TOPICS,
  'science-nature': ['science', 'nature'],
  'world-history': ['geography', 'history'],
  general: ['arts', 'everyday'],
};

export interface TriviaQuiz {
  questions: readonly TriviaQuestion[];
  index: number;
  /** One locked choice per answered question; null marks an expired countdown. */
  answers: readonly (number | null)[];
}

function shuffleChoices(question: TriviaQuestion, rng: () => number): TriviaQuestion {
  const [a, b, c, d] = seededShuffle(question.options, rng);
  const options: TriviaQuestion['options'] = [a, b, c, d];
  const correctIndex = options.indexOf(question.options[question.correctIndex]);
  return { ...question, options, correctIndex };
}

/** Include each selected topic at least once, then fill from the same shuffled pool without replacement. */
export function createTriviaQuiz(locale: Locale, filter: TriviaFilter, rng: () => number): TriviaQuiz {
  const pool = seededShuffle(
    TRIVIA_BANK[locale].filter((q) => topics[filter].includes(q.topic)),
    rng,
  );
  const first = new Map<TriviaTopic, TriviaQuestion>();
  const others: TriviaQuestion[] = [];
  for (const question of pool) {
    if (first.has(question.topic)) others.push(question);
    else first.set(question.topic, question);
  }
  const selection = [...first.values(), ...others].slice(0, TRIVIA_LENGTH);
  const questions = seededShuffle(selection, rng).map((q) => shuffleChoices(q, rng));
  return { questions, index: 0, answers: [] };
}

export function triviaView({ questions, index, answers }: TriviaQuiz) {
  const question = questions[index];
  const choice = answers[index];
  const score = answers.filter((answer, i) => answer === questions[i].correctIndex).length;
  return {
    question,
    choice,
    answered: index < answers.length,
    correct: choice === question.correctIndex,
    expired: choice === null,
    finished: answers.length === questions.length,
    score,
    accuracyPct: Math.round((score * 100) / questions.length),
  };
}

/** Omit elapsed time for Relaxed. A click at the deadline is a timeout even before the next frame. */
export function answerTrivia(
  quiz: TriviaQuiz,
  choice: number | null,
  challengeElapsedMs?: number,
): TriviaQuiz {
  if (quiz.index < quiz.answers.length) return quiz;
  if (
    challengeElapsedMs !== undefined &&
    (!Number.isFinite(challengeElapsedMs) || challengeElapsedMs < 0)
  )
    return quiz;
  const expired = challengeElapsedMs !== undefined && challengeElapsedMs >= TRIVIA_LIMIT_MS;
  if (
    !expired &&
    (choice === null ||
      !Number.isInteger(choice) ||
      choice < 0 ||
      choice >= quiz.questions[quiz.index].options.length)
  )
    return quiz;
  return { ...quiz, answers: [...quiz.answers, expired ? null : choice] };
}

export function nextTriviaQuestion(quiz: TriviaQuiz): TriviaQuiz {
  if (quiz.index >= quiz.answers.length || quiz.answers.length === quiz.questions.length) return quiz;
  return { ...quiz, index: quiz.index + 1 };
}
