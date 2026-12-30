import { type Locale } from './runtime';
import {
  getStreakState,
  nextStreakState,
  recordGameScore,
  saveDailyCompletion,
  getDailyResult,
} from './storage';
import { getDailyEditionNumber, getTodayDateString } from './prng';
import {
  DAILY_ID,
  buildDailyShareText,
  getMemoryTier,
  type ChallengeResult,
  type DailyPuzzle,
} from './daily-challenge';

export type ResultCard = Omit<ChallengeResult, 'accuracyPct'> & {
  streakDays: number;
  shareText: string;
};

/** Restore the aggregate in the current language, without storing or revealing any answers. */
export function todaysCard(dateStr: string, locale: Locale, url: string): ResultCard | null {
  const entry = getDailyResult(dateStr);
  const grid = entry?.shareText
    .split('\n')
    .find((line) => /^[🟦⬜]{3} [🟩⬜]{3} [🟩⬜]{3}$/u.test(line));
  if (!entry || !grid) return null;
  const streakDays = getStreakState().current;
  const result = {
    totalScore: entry.score,
    grid,
    rounds: entry.rounds,
    ...getMemoryTier(entry.score, locale),
  };
  return {
    ...result,
    streakDays,
    shareText: buildDailyShareText({
      locale,
      edition: getDailyEditionNumber(dateStr),
      streakDays,
      result,
      siteUrl: url,
    }),
  };
}

export function finishChallenge(
  puzzle: DailyPuzzle,
  result: ChallengeResult,
  locale: Locale,
  url: string,
  completionDate = getTodayDateString(),
): ResultCard {
  const { mode, dateStr, edition } = puzzle;
  const previous = getStreakState();
  const streakDays = nextStreakState(previous, completionDate).current;
  const shareText = buildDailyShareText({ locale, mode, edition, streakDays, result, siteUrl: url });
  const { totalScore, percentile, rounds, memoryAge } = result;
  recordGameScore(mode === 'daily' ? DAILY_ID : `${DAILY_ID}-practice`, totalScore, completionDate);
  if (mode === 'daily') {
    // Keep the puzzle under its original date, but count activity when play ends.
    saveDailyCompletion(
      dateStr,
      { score: totalScore, percentile, rounds, memoryAge, shareText },
      completionDate,
    );
  }
  return { ...result, shareText, streakDays };
}
