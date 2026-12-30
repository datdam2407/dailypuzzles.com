import {
  createSeededRng,
  getDailyEditionNumber,
  getTodayDateString,
  localMidnightDelay,
  seededInt,
  seededShuffle,
} from './prng';
import { DAILY_PROFILES, type Profile } from './daily-profiles';
import { getLocalizedPath, SITE_NAME, SITE_URL } from '../i18n/ui';
import type { GameMode, Locale } from './runtime';

export const DAILY_ID = 'daily-challenge';
export const GRID_CELLS = Array.from({ length: 16 }, (_, i) => i);
export const SHAPES = ['circle', 'triangle', 'diamond', 'star', 'plus', 'square'] as const;
export type Shape = (typeof SHAPES)[number];
export type RoundIndex = 0 | 1 | 2;
export type RoundScores = [number, number, number];
export const MAX_POINTS = [35, 35, 30] as const;
export const DAILY_ROUNDS = [
  { art: 'number-memory', en: 'Number Flash', vi: 'Nhớ dãy số' },
  { art: 'visual-memory', en: 'Spatial Grid', vi: 'Lưới không gian' },
  { art: 'face-name', en: 'Face & Name', vi: 'Nhớ mặt và tên' },
] as const;
const fields = ['name', 'profession', 'trait'] as const;
export interface RecallQuestion {
  field: (typeof fields)[number];
  profile: Profile;
  options: string[];
  correct: string;
}
export interface DailyPuzzle {
  mode: GameMode;
  dateStr: string;
  edition: number;
  digits: string;
  targets: number[];
  shapes: Shape[];
  profiles: Profile[];
  questions: RecallQuestion[];
  durations: readonly [number, number, number];
}
export interface ChallengeOptions {
  mode: GameMode;
  locale: Locale;
  relaxed: boolean;
  dateStr?: string;
}
export function studyDurations(relaxed: boolean) {
  return relaxed ? ([5500, 4200, 18000] as const) : ([3500, 2500, 12000] as const);
}

/** The seed never contains the locale or pacing. Both banks have aligned portrait indices. */
export function generateDailyChallenge({
  mode,
  locale,
  relaxed,
  dateStr = getTodayDateString(),
}: ChallengeOptions): DailyPuzzle {
  const rng = createSeededRng(mode, DAILY_ID, dateStr);
  let digits = String(seededInt(rng, 1, 9));
  while (digits.length < 7) {
    const next = String(seededInt(rng, 0, 9));
    if (!digits.endsWith(next + next)) digits += next;
  }
  const targets = seededShuffle(GRID_CELLS, rng).slice(0, 6);
  const shapes = seededShuffle(SHAPES, rng);
  const profiles = seededShuffle(DAILY_PROFILES[locale], rng).slice(0, 4);
  const subjects = seededShuffle(profiles, rng);
  const questions = fields.map((field, i) => ({
    field,
    profile: subjects[i],
    correct: subjects[i][field],
    options: seededShuffle(
      profiles.map((person) => person[field]),
      rng,
    ),
  }));
  return {
    mode,
    dateStr,
    edition: getDailyEditionNumber(dateStr),
    digits,
    targets,
    shapes,
    profiles,
    questions,
    durations: studyDurations(relaxed),
  };
}

function blocks(symbol: string, count: number) {
  return symbol.repeat(count) + '⬜'.repeat(3 - count);
}
export function scoreNumberFlash(expected: string, answer: string) {
  const correct = [...expected.slice(0, 7)].filter((digit, i) => digit === answer[i]).length;
  const points = correct === 7 && answer === expected ? 35 : Math.round((correct / 7) * 28);
  return { correct, points, emoji: blocks('🟦', correct >= 6 ? 3 : correct >= 4 ? 2 : 1) };
}
export function scoreSpatialGrid(targets: readonly number[], picks: readonly number[]) {
  const chosen = [...new Set(picks)].slice(0, 6);
  const correct = chosen.filter((cell) => targets.includes(cell)).length;
  const wrong = chosen.length - correct;
  return {
    correct,
    wrong,
    points: Math.max(0, Math.round((correct / 6) * 35 - wrong * 3)),
    emoji: blocks('🟩', correct === 6 ? 3 : correct >= 4 ? 2 : 1),
  };
}
export function scoreFaceRecall(questions: readonly RecallQuestion[], answers: readonly string[]) {
  const hits = [0, 1, 2].map((i) => Boolean(questions[i]) && answers[i] === questions[i].correct);
  const correct = hits.filter(Boolean).length;
  return { correct, points: correct * 10, emoji: hits.map((hit) => (hit ? '🟩' : '⬜')).join('') };
}

// These are the game's editorial bands, not measured population percentiles.
const tiers = [
  { floor: 95, percentile: 97, en: 'Peak Recall', vi: 'Trí nhớ Xuất sắc', memoryAge: '20s' },
  { floor: 85, percentile: 86, en: 'Sharp Memory', vi: 'Rất Nhạy bén', memoryAge: 'Early 30s' },
  { floor: 70, percentile: 68, en: 'Above Average', vi: 'Trên Trung bình', memoryAge: 'Late 30s' },
  { floor: 50, percentile: 45, en: 'Solid Average', vi: 'Mức Trung bình', memoryAge: '40s–50s' },
  { floor: 0, percentile: 20, en: 'Warming Up', vi: 'Đang Khởi động', memoryAge: 'Practice Mode' },
] as const;
export type MemoryAgeLabel = (typeof tiers)[number]['memoryAge'];
export function getMemoryTier(totalScore: number, locale: Locale) {
  const band = tiers.find((item) => totalScore >= item.floor) ?? tiers[4];
  return { tier: band[locale], memoryAge: band.memoryAge, percentile: band.percentile };
}
export interface ChallengeAnswers {
  digits: string;
  cells: readonly number[];
  recalls: readonly string[];
}
export function scoreChallenge(puzzle: DailyPuzzle, answers: ChallengeAnswers, locale: Locale) {
  const number = scoreNumberFlash(puzzle.digits, answers.digits);
  const spatial = scoreSpatialGrid(puzzle.targets, answers.cells);
  const face = scoreFaceRecall(puzzle.questions, answers.recalls);
  const rounds: RoundScores = [number.points, spatial.points, face.points];
  const totalScore = number.points + spatial.points + face.points;
  const grid = `${number.emoji} ${spatial.emoji} ${face.emoji}`;
  return {
    rounds,
    totalScore,
    grid,
    accuracyPct: Math.round(((number.correct + spatial.correct + face.correct) * 100) / 16),
    ...getMemoryTier(totalScore, locale),
  };
}
export type ChallengeResult = ReturnType<typeof scoreChallenge>;

interface ShareInput {
  locale: Locale;
  edition: number;
  streakDays: number;
  result: Pick<ChallengeResult, 'totalScore' | 'grid'>;
  siteUrl?: string;
  mode?: GameMode;
}
/** Only the aggregate and outcome squares cross this boundary, never a question or answer. */
export function buildDailyShareText({
  locale,
  edition,
  streakDays,
  result,
  siteUrl = SITE_URL,
  mode = 'daily',
}: ShareInput) {
  const vi = locale === 'vi';
  const { tier } = getMemoryTier(result.totalScore, locale);
  const dailyName = vi ? 'Thử thách' : 'Daily';
  const practiceName = vi ? 'Luyện tập' : 'Practice';
  const heading = mode === 'daily' ? `${dailyName} #${edition}` : practiceName;
  const url = new URL(getLocalizedPath('/daily/', locale), siteUrl).href;
  return [
    `${SITE_NAME} ${heading} 🧠`,
    `${vi ? 'Điểm' : 'Score'}: ${result.totalScore}/100 (${tier})`,
    `🔥 ${vi ? 'Chuỗi' : 'Streak'}: ${streakDays} ${vi ? 'ngày' : 'day(s)'}`,
    result.grid,
    url,
  ].join('\n');
}
export function countdownToMidnight(now: Date): string {
  const sec = Math.ceil(localMidnightDelay(now) / 1000);
  return [Math.floor(sec / 3600), Math.floor((sec % 3600) / 60), sec % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}
