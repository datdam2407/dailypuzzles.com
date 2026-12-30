import type { Locale } from '../i18n/ui';
import { seededShuffle } from '../game/prng';

export const consonants: Record<Locale, readonly string[]> = {
  en: ['s/z', 't/d', 'n', 'm', 'r', 'l', 'sh/ch/j', 'k/g', 'f/v', 'p/b'],
  vi: ['x/s', 't/đ', 'n', 'm', 'r', 'l', 'ch/tr', 'c/k', 'v/ph', 'b/p'],
};
const words = [
  'Sauce',
  'Seat',
  'Sun',
  'Sum',
  'Sore',
  'Sail',
  'Sash',
  'Sock',
  'Safe',
  'Soap',
  'Toes',
  'Tot',
  'Tin',
  'Time',
  'Tire',
  'Tail',
  'Dish',
  'Tack',
  'Dove',
  'Tub',
  'Nose',
  'Net',
  'Nun',
  'Name',
  'Nero',
];
export const pegs: Record<Locale, Record<string, string>> = {
  en: Object.fromEntries(words.map((word, i) => [String(i).padStart(2, '0'), word])),
  vi: {
    '01': 'Sắt',
    '02': 'Sơn',
    '03': 'Sâm',
    '04': 'Sơ',
    '05': 'Sâu/Salo',
    '10': 'Tất/Tô',
    '11': 'Tết',
    '12': 'Tên',
    '13': 'Tim',
    '14': 'Tờ',
    '15': 'Tàu',
    '20': 'Nơ/Nước',
    '21': 'Nét',
    '22': 'Nón',
    '23': 'Năm',
    '24': 'Nơ-ron',
    '25': 'Nồi',
    '30': 'Mũ',
    '31': 'Mắt',
    '32': 'Men',
    '33': 'Mẹ/Mắm',
    '34': 'Mơ',
    '35': 'Mây',
  },
};
export function pegEntries(locale: Locale) {
  return Object.entries(pegs[locale]).sort(([a], [b]) => a.localeCompare(b));
}
export function convertMajor(input: string, locale: Locale) {
  if (!/^\d{2,6}$/.test(input)) return null;
  const sounds = consonants[locale];
  return {
    digits: [...input].map((digit) => ({ digit, sound: sounds[Number(digit)] })),
    pairs: (input.match(/\d{1,2}/g) ?? []).map((code) => ({
      code,
      word: pegs[locale][code] ?? null,
      sounds: [...code].map((d) => sounds[Number(d)]).join(' + '),
    })),
  };
}
export interface QuizCard {
  kind: 'word' | 'digit';
  prompt: string;
  correct: string;
  choices: string[];
}
export function majorQuiz(locale: Locale, random: () => number = Math.random): QuizCard[] {
  const entries = seededShuffle(pegEntries(locale), random);
  const digits = seededShuffle([...consonants[locale].keys()], random);
  const variants = (correct: string, pool: string[]) =>
    seededShuffle(
      [
        correct,
        ...seededShuffle(
          pool.filter((x) => x !== correct),
          random,
        ).slice(0, 3),
      ],
      random,
    );
  return Array.from({ length: 5 }, (_, i) => {
    if (i % 2 === 0) {
      const [correct, word] = entries[i / 2];
      return {
        kind: 'word',
        prompt: word,
        correct,
        choices: variants(
          correct,
          entries.map(([code]) => code),
        ),
      };
    }
    const digit = digits[(i - 1) / 2];
    const correct = consonants[locale][digit];
    return {
      kind: 'digit',
      prompt: String(digit),
      correct,
      choices: variants(correct, [...consonants[locale]]),
    };
  });
}
