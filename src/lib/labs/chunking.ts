export const recallStages = ['492817503624', '835194620715'] as const;
export const studyMs = 6000;
export function displaySequence(index: 0 | 1) {
  const digits = recallStages[index];
  return index === 0 ? digits : digits.match(/.{3}/g)!.join(' — ');
}
export function leadingDigits(target: string, answer: string) {
  let i = 0;
  while (i < target.length && target[i] === answer[i]) i++;
  return i;
}
