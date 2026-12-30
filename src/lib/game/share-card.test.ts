import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderScoreCardDataUrl, type ScoreCardInput } from './share-card';

const card = {
  brandName: 'PuzzleLab',
  title: 'Daily Challenge #28',
  scoreText: '95 / 100',
  streakDays: 7,
  emojiLines: ['🟦🟦⬜️ 🟩🟩🟩', '🟩⬜🟩'],
  locale: 'en',
} as const satisfies ScoreCardInput;

function mockCanvas(available = true) {
  const boxes: { color: string; x: number; y: number; w: number; h: number }[] = [];
  const labels: { text: string; y: number; width: number; limit: number }[] = [];
  function box(this: { fillStyle: string }, x: number, y: number, w: number, h: number) {
    boxes.push({ color: this.fillStyle, x, y, w, h });
  }
  const ctx = {
    fillStyle: '',
    font: '',
    beginPath: vi.fn(),
    roundRect: box,
    fillRect: box,
    fill: vi.fn(),
    measureText(text: string) {
      return { width: Number(this.font.match(/(\d+)px/)?.[1]) * [...text].length * 0.6 };
    },
    fillText(text: string, _x: number, y: number, limit: number) {
      labels.push({ text, y, width: this.measureText(text).width, limit });
    },
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => (available ? ctx : null)),
    toDataURL: vi.fn(() => 'data:image/png;base64,iVBORw0KGgo='),
  };
  vi.stubGlobal('document', { createElement: vi.fn(() => canvas) });
  return { canvas, boxes, labels };
}

afterEach(() => vi.unstubAllGlobals());

describe('renderScoreCardDataUrl', () => {
  it('returns an empty string on the server and when the browser has no 2D context', () => {
    vi.stubGlobal('document', undefined);
    expect(renderScoreCardDataUrl(card)).toBe('');
    const { canvas } = mockCanvas(false);
    expect(renderScoreCardDataUrl(card)).toBe('');
    expect(canvas.toDataURL).not.toHaveBeenCalled();
  });

  it('handles blocked exports and the empty-canvas sentinel without breaking text sharing', () => {
    const { canvas } = mockCanvas();
    canvas.toDataURL.mockReturnValueOnce('data:,').mockImplementationOnce(() => {
      throw new DOMException('Canvas read blocked', 'SecurityError');
    });
    expect(renderScoreCardDataUrl(card)).toBe('');
    expect(renderScoreCardDataUrl(card)).toBe('');
  });

  it('encodes the English result locally at 1200 × 630 with the supplied branding', () => {
    const { canvas, labels } = mockCanvas();
    const result = renderScoreCardDataUrl({ ...card, brandName: 'Memory', emojiLines: [] });
    expect(result).toBe('data:image/png;base64,iVBORw0KGgo=');
    expect(document.createElement).toHaveBeenCalledWith('canvas');
    expect(canvas).toMatchObject({ width: 1200, height: 630 });
    expect(canvas.getContext).toHaveBeenCalledWith('2d');
    expect(canvas.toDataURL).toHaveBeenCalledWith('image/png');
    expect(labels.map((l) => l.text)).toEqual(['Memory', '7-day streak', card.title, card.scoreText]);
  });

  it('draws actual colored squares, preserving round separators, rows and variation selectors', () => {
    const { boxes, labels } = mockCanvas();
    renderScoreCardDataUrl(card);
    const cells = boxes.filter((b) => b.y > 400 && b.w === b.h);
    expect(cells).toHaveLength(9);
    const [blue, , white, green] = cells;
    expect(new Set([blue.color, white.color, green.color]).size).toBe(3);
    expect(green.x - white.x).toBeGreaterThan(cells[1].x - blue.x);
    expect(cells[6].y).toBeGreaterThan(blue.y);
    expect(cells[7].color).toBe(white.color);
    expect(labels.map((l) => l.text).join('')).not.toMatch(/[🟦🟩⬜]/u);
  });

  it('keeps long Vietnamese titles and scores inside the card without dropping words', () => {
    const { labels } = mockCanvas();
    const title =
      'Thử thách luyện trí nhớ mỗi ngày dành cho người lớn tuổi ở chế độ không giới hạn thời gian';
    const scoreText = 'Bạn đã nhớ đúng 15 chữ số liên tiếp trong vòng thử thách này';
    renderScoreCardDataUrl({ ...card, locale: 'vi', title, scoreText });
    expect(labels[1].text).toBe('7 ngày liên tiếp');
    const lines = labels.slice(2);
    expect(lines.map((l) => l.text).join(' ')).toBe(`${title} ${scoreText}`);
    expect(lines).toHaveLength(4);
    expect(lines.every((l) => l.width <= l.limit && l.y > 145 && l.y < 400)).toBe(true);
  });
});
