import type { Locale } from '../i18n/ui';

export interface ScoreCardInput {
  brandName: string;
  title: string;
  scoreText: string;
  streakDays: number;
  emojiLines: readonly string[];
  locale: Locale;
}

const WIDTH = 1200;
const HEIGHT = 630;
const INSET = 68;
const CONTENT = WIDTH - INSET * 2;
const INK = '#0f172a';
const ACCENT = '#4338ca';
const TILES: Record<string, string> = {
  '🟦': '#3b82f6',
  '🟩': '#10b981',
  '🟨': '#fbbf24',
  '⬜': '#cbd5e1',
  '⬛': '#334155',
  '🟧': '#f97316',
  '🟥': '#ef4444',
  '🟪': '#8b5cf6',
  '🟫': '#92400e',
};

function box(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  ctx.fillStyle = color;
  if (!ctx.roundRect) return ctx.fillRect(x, y, width, height);
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

const font = (size: number) => `800 ${size}px "Plus Jakarta Sans", system-ui, sans-serif`;

/** Reserve two lines for longer translations instead of squeezing them into a single line. */
function headline(
  ctx: CanvasRenderingContext2D,
  text: string,
  y: number,
  [singleSize, wrappedSize]: [number, number],
  color: string,
) {
  const label = text.trim().normalize().replace(/\s+/g, ' ');
  ctx.font = font(singleSize);
  const width = (line: string) => ctx.measureText(line).width;
  let lines = [label];
  if (width(label) > CONTENT * 1.9) {
    const chars = [...label];
    const middle = Math.floor(chars.length / 2);
    const left = chars.lastIndexOf(' ', middle);
    const right = chars.indexOf(' ', middle);
    const split = right >= 0 && right - middle < middle - left ? right : left;
    const at = split < 0 ? middle : split;
    lines = [chars.slice(0, at).join(''), chars.slice(at).join('').trim()];
  }
  const maxSize = lines.length === 1 ? singleSize : wrappedSize;
  ctx.font = font(maxSize);
  const scale = CONTENT / Math.max(CONTENT, ...lines.map(width));
  const size = Math.max(1, Math.floor(maxSize * scale));
  ctx.font = font(size);
  ctx.fillStyle = color;
  lines.forEach((line, index) => {
    const offset = (index - (lines.length - 1) / 2) * size * 1.3;
    ctx.fillText(line, WIDTH / 2, y + offset, CONTENT);
  });
}

/** Paint Unicode squares as geometry, retaining gaps between rounds without an emoji font. */
function drawGrid(ctx: CanvasRenderingContext2D, lines: readonly string[]) {
  const rows = lines
    .map((line) => [...line.trim().replace(/\s+/g, ' ')].filter((c) => c === ' ' || TILES[c]))
    .filter((row) => row.some((c) => TILES[c]));
  if (!rows.length) return 0;
  const columns = Math.max(...rows.map((row) => row.length));
  const pitch = Math.floor(Math.min(80, CONTENT / columns, 150 / rows.length));
  const height = pitch * rows.length;
  const gap = Math.round(pitch / 10);
  const side = pitch - 2 * gap;
  rows.forEach((row, i) => {
    const start = (WIDTH - row.length * pitch) / 2;
    const y = HEIGHT - INSET - height + i * pitch + gap;
    row.forEach((symbol, j) => {
      if (TILES[symbol]) box(ctx, TILES[symbol], start + j * pitch + gap, y, side, side, side / 5);
    });
  });
  return height;
}

/** Offline PNG export. An unavailable canvas must never block sharing the plain text result. */
export function renderScoreCardDataUrl({
  brandName,
  title,
  scoreText,
  streakDays,
  emojiLines,
  locale,
}: ScoreCardInput): string {
  if (typeof document === 'undefined') return '';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    [ACCENT, '#a5b4fc', '#a5b4fc', ACCENT].forEach((color, i) => {
      box(ctx, color, INSET + (i % 2) * 30, 52 + Math.floor(i / 2) * 30, 25, 25, 7);
    });
    ctx.font = font(43);
    ctx.fillStyle = INK;
    ctx.fillText(brandName, INSET + 72, 78, 555);

    ctx.textAlign = 'center';
    ctx.font = font(30);
    const streak = locale === 'vi' ? `${streakDays} ngày liên tiếp` : `${streakDays}-day streak`;
    const badgeWidth = Math.min(350, Math.ceil(ctx.measureText(streak).width)) + 50;
    box(ctx, '#e0e7ff', WIDTH - INSET - badgeWidth, 48, badgeWidth, 64, 32);
    ctx.fillStyle = ACCENT;
    ctx.fillText(streak, WIDTH - INSET - badgeWidth / 2, 79, 350);
    ctx.fillStyle = '#dfe5ef';
    ctx.fillRect(INSET, 144, CONTENT, 2);

    const gridHeight = drawGrid(ctx, emojiLines);
    const center = 344 - gridHeight / 2;
    headline(ctx, title, center - 61, [50, 36], INK);
    headline(ctx, scoreText, center + 61, [110, 48], ACCENT);
    const url = canvas.toDataURL('image/png');
    return url.startsWith('data:image/png') ? url : '';
  } catch {
    // Privacy settings and constrained devices can disable canvas reads or throw on export.
    return '';
  }
}
