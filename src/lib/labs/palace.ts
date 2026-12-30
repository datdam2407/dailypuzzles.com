import { seededShuffle } from '../game/prng';
export const stations = [
  {
    en: 'Front Door',
    vi: 'Cửa chính',
    cue: 'Make it block the door. What happens when you turn the handle?',
    hint: 'Hãy để món đồ chặn cửa. Điều gì xảy ra khi bạn vặn tay nắm?',
  },
  {
    en: 'Kitchen Sink',
    vi: 'Bồn rửa bếp',
    cue: 'Imagine it pouring out of the tap. What does it sound like?',
    hint: 'Tưởng tượng món này tuôn ra từ vòi nước. Bạn nghe thấy âm thanh gì?',
  },
  {
    en: 'Sofa',
    vi: 'Ghế sofa',
    cue: 'Make it the size of a cushion. What happens when you sit down?',
    hint: 'Phóng to món đồ bằng chiếc đệm. Chuyện gì xảy ra lúc bạn ngồi xuống?',
  },
  {
    en: 'Mirror',
    vi: 'Gương treo',
    cue: 'Let it replace your reflection and wave at you.',
    hint: 'Cho món đồ thay hình ảnh của bạn trong gương rồi vẫy tay chào.',
  },
  {
    en: 'Bed',
    vi: 'Giường ngủ',
    cue: 'Imagine it bouncing on the bed until the pillows fly off.',
    hint: 'Hãy để món đồ nhún trên giường đến khi gối bay tung lên.',
  },
] as const;
export const groceries = [
  { en: 'Honey', vi: 'Mật ong' },
  { en: 'Blue Umbrella', vi: 'Ô xanh' },
  { en: 'Batteries', vi: 'Pin AA' },
  { en: 'Oranges', vi: 'Cam vàng' },
  { en: 'Tape', vi: 'Băng dính' },
  { en: 'Lemons', vi: 'Chanh' },
  { en: 'Carrots', vi: 'Cà rốt' },
  { en: 'Toothbrush', vi: 'Bàn chải' },
  { en: 'Rice', vi: 'Gạo' },
  { en: 'Soap', vi: 'Xà phòng' },
] as const;
export const shoppingList = (rng: () => number = Math.random) =>
  seededShuffle([...groceries.keys()], rng).slice(0, 5);
export function validAssignment(list: readonly number[], assigned: readonly number[]) {
  return (
    assigned.length === 5 &&
    new Set(assigned).size === 5 &&
    assigned.every((item) => list.includes(item))
  );
}
export function palaceScore(assigned: readonly number[], recalled: readonly number[]) {
  return assigned.slice(0, 5).filter((id, i) => id >= 0 && id === recalled[i]).length;
}
