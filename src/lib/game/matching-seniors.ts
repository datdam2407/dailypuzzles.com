import type { GameMode } from './runtime';
import { createSeededRng, seededShuffle } from './prng';
export const matchingId = 'matching-for-seniors';
export const sizes = [6, 8, 10] as const;
export type PairCount = (typeof sizes)[number];
export const themes = ['everyday', 'garden', 'travel'] as const;
export type Theme = (typeof themes)[number];
export interface Card {
  id: string;
  en: string;
  vi: string;
}
export const themeNames = {
  everyday: { en: 'Everyday Objects', vi: 'Đồ vật hằng ngày' },
  garden: { en: 'Garden & Nature', vi: 'Vườn và thiên nhiên' },
  travel: { en: 'Travel & Landmarks', vi: 'Du lịch và danh thắng' },
};
function card(id: string, en: string, vi: string): Card {
  return { id, en, vi };
}
export const catalog: Record<Theme, readonly Card[]> = {
  everyday: [
    card('teapot', 'Teapot', 'Ấm trà'),
    card('key', 'Key', 'Chìa khóa'),
    card('lamp', 'Lamp', 'Đèn bàn'),
    card('watch', 'Watch', 'Đồng hồ'),
    card('spectacles', 'Spectacles', 'Kính mắt'),
    card('umbrella', 'Umbrella', 'Chiếc ô'),
    card('bicycle', 'Bicycle', 'Xe đạp'),
    card('book', 'Book', 'Cuốn sách'),
    card('bell', 'Bell', 'Chuông'),
    card('compass', 'Compass', 'La bàn'),
  ],
  garden: [
    card('oak-leaf', 'Oak Leaf', 'Lá sồi'),
    card('sunflower', 'Sunflower', 'Hoa hướng dương'),
    card('butterfly', 'Butterfly', 'Bướm'),
    card('acorn', 'Acorn', 'Hạt dẻ'),
    card('pine-tree', 'Pine Tree', 'Cây thông'),
    card('shell', 'Shell', 'Vỏ sò'),
    card('mushroom', 'Mushroom', 'Nấm'),
    card('feather', 'Feather', 'Lông vũ'),
    card('tulip', 'Tulip', 'Hoa tulip'),
    card('cloud', 'Cloud', 'Đám mây'),
  ],
  travel: [
    card('lighthouse', 'Lighthouse', 'Hải đăng'),
    card('sailboat', 'Sailboat', 'Thuyền buồm'),
    card('hot-air-balloon', 'Hot Air Balloon', 'Khinh khí cầu'),
    card('bridge', 'Bridge', 'Cầu'),
    card('mountain', 'Mountain', 'Ngọn núi'),
    card('windmill', 'Windmill', 'Cối xay gió'),
    card('train', 'Train', 'Tàu hỏa'),
    card('anchor', 'Anchor', 'Mỏ neo'),
    card('tent', 'Tent', 'Lều cắm trại'),
    card('globe', 'Globe', 'Quả địa cầu'),
  ],
};
export const columns = (pairs: PairCount) => (pairs === 6 ? 3 : 4);
export const flipDelay = (relaxed: boolean) => (relaxed ? 1800 : 1000);
export const efficiencyStars = (pairs: PairCount, moves: number) =>
  moves <= pairs * 1.6 ? 3 : moves <= pairs * 2.3 ? 2 : 1;
export function dealDeck(theme: Theme, pairs: PairCount, mode: GameMode, date: string) {
  const rng = createSeededRng(mode, `${matchingId}:${theme}:${pairs}`, date);
  const faces = seededShuffle(catalog[theme], rng).slice(0, pairs);
  return seededShuffle([...faces, ...faces], rng);
}
export interface MatchingRound {
  deck: readonly Card[];
  matched: number[];
  turned: number[];
  moves: number;
}
export function newRound(deck: readonly Card[]): MatchingRound {
  return { deck, matched: [], turned: [], moves: 0 };
}
export function flip(round: MatchingRound, index: number): MatchingRound {
  if (
    !round.deck[index] ||
    round.turned.length === 2 ||
    round.matched.includes(index) ||
    round.turned.includes(index)
  )
    return round;
  if (!round.turned.length) return { ...round, turned: [index] };
  const first = round.turned[0],
    moves = round.moves + 1;
  if (round.deck[first].id === round.deck[index].id)
    return { ...round, moves, matched: [...round.matched, first, index], turned: [] };
  return { ...round, moves, turned: [first, index] };
}
export function conceal(round: MatchingRound): MatchingRound {
  return round.turned.length === 2 ? { ...round, turned: [] } : round;
}
export function stopwatch(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':');
}
