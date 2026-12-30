import { siteConfig } from '../../config/site';
import type { Locale } from '../game/runtime';
export type { Locale } from '../game/runtime';

export const SITE_NAME = siteConfig.brandName;
export const SITE_URL = siteConfig.siteUrl;
export const SITE_CONFIG = {
  name: SITE_NAME,
  url: SITE_URL,
  defaultLocale: siteConfig.defaultLocale,
  locales: siteConfig.locales,
  en: { language: 'English', brandTagline: 'Free daily puzzles, crosswords and memory games' },
  vi: {
    language: 'Tiếng Việt',
    brandTagline: 'Ô chữ, câu đố và trò chơi trí nhớ miễn phí mỗi ngày',
  },
} as const;

export const NAV_LINKS = {
  en: {
    puzzles: 'Puzzles',
    crosswords: 'Crosswords',
    kids: 'Kids',
    memory: 'Memory',
    progress: 'Progress',
    daily: 'Daily Challenge',
    tests: 'Memory Tests',
    games: 'Brain Games',
    guides: 'Memory Guides',
  },
  vi: {
    puzzles: 'Câu đố',
    crosswords: 'Ô chữ',
    kids: 'Trẻ em',
    memory: 'Trí nhớ',
    progress: 'Tiến trình',
    daily: 'Thử thách Ngày',
    tests: 'Bài kiểm tra',
    games: 'Trò chơi Trí nhớ',
    guides: 'Phương pháp Nhớ',
  },
} as const;
export const BADGE_LABELS = {
  en: {
    daily: 'Daily',
    'no-time-limit': 'No Time Limit',
    'senior-friendly': 'Senior Friendly',
    'audio-cue': 'Sound Cues',
    printable: 'Printable PDF',
    'kid-friendly': 'Kid Friendly',
  },
  vi: {
    daily: 'Mỗi ngày',
    'no-time-limit': 'Không giới hạn giờ',
    'senior-friendly': 'Dễ chơi cho người lớn',
    'audio-cue': 'Có âm thanh',
    printable: 'In được PDF',
    'kid-friendly': 'Dành cho trẻ em',
  },
} as const;

export const COMMON_UI = {
  en: {
    ...SITE_CONFIG.en,
    nav: NAV_LINKS.en,
    badges: BADGE_LABELS.en,
    controls: {
      start: 'Start',
      playAgain: 'Play Again',
      dailyMode: 'Daily Challenge',
      unlimitedMode: 'Unlimited Practice',
      relaxedMode: 'Relaxed Mode (No Rush)',
      challengeMode: 'Challenge Mode',
      mute: 'Mute Sound',
      unmute: 'Unmute Sound',
      fullscreen: 'Fullscreen',
      exitFullscreen: 'Exit Fullscreen',
      seniorToggleOn: 'Large Text: ON',
      seniorToggleOff: 'Large Text',
      copyResult: 'Copy Result',
      copied: 'Copied!',
      share: 'Share',
      printDeck: 'Print This Deck',
    },
    main: 'Skip to content',
    home: 'Home',
    menu: 'Menu',
    locale: 'Language',
    streak: 'Day streak',
    progress: 'My progress',
    download: 'Download PNG',
    cardError: 'Could not create this image. Try copying your result instead.',
    minutes: 'min',
    all: 'All',
    explore: 'Explore games',
    hero: 'Three quick rounds to put your memory to the test.',
    play: 'Play now',
    how: 'How to play',
    science: 'How memory works',
    keys: 'Keyboard shortcuts',
    benchmarks: 'Understanding your score',
    questions: 'Frequently asked questions',
    related: 'Related puzzles',
    read: 'Read the guide',
    guides: 'Memory guides',
  },
  vi: {
    ...SITE_CONFIG.vi,
    nav: NAV_LINKS.vi,
    badges: BADGE_LABELS.vi,
    controls: {
      start: 'Bắt đầu',
      playAgain: 'Chơi lại',
      dailyMode: 'Đề hôm nay',
      unlimitedMode: 'Luyện không giới hạn',
      relaxedMode: 'Thư giãn (Không áp lực)',
      challengeMode: 'Thử thách',
      mute: 'Tắt âm',
      unmute: 'Bật âm',
      fullscreen: 'Toàn màn hình',
      exitFullscreen: 'Thoát toàn màn hình',
      seniorToggleOn: 'Chữ lớn: BẬT',
      seniorToggleOff: 'Chữ lớn',
      copyResult: 'Sao chép kết quả',
      copied: 'Đã chép!',
      share: 'Chia sẻ',
      printDeck: 'In bộ thẻ PDF',
    },
    main: 'Đến nội dung chính',
    home: 'Trang chủ',
    menu: 'Trình đơn',
    locale: 'Ngôn ngữ',
    streak: 'Ngày liên tiếp',
    progress: 'Tiến trình',
    download: 'Tải ảnh PNG',
    cardError: 'Không thể tạo ảnh. Hãy thử sao chép kết quả.',
    minutes: 'phút',
    all: 'Tất cả',
    explore: 'Khám phá trò chơi',
    hero: 'Thử sức trí nhớ của bạn qua ba vòng chơi ngắn.',
    play: 'Chơi ngay',
    how: 'Cách chơi',
    science: 'Cơ chế ghi nhớ',
    keys: 'Phím tắt',
    benchmarks: 'Hiểu điểm số của bạn',
    questions: 'Câu hỏi thường gặp',
    related: 'Câu đố liên quan',
    read: 'Đọc hướng dẫn',
    guides: 'Phương pháp ghi nhớ',
  },
} as const;

/** Normalize only local pathnames; preserve query and fragment for navigation. */
export function getLocalizedPath(path: string, targetLocale: Locale): string {
  const base = path.split(/[?#]/, 1)[0];
  const segments = base.split('/').filter(Boolean);
  if (segments[0] === 'vi' || segments[0] === 'en') segments.shift();
  if (targetLocale === 'vi') segments.unshift('vi');
  const normalized = segments.length ? `/${segments.join('/')}/` : '/';
  return normalized + path.slice(base.length);
}

export function getAlternateUrls(pathname: string, siteUrl = siteConfig.siteUrl) {
  const path = pathname.split(/[?#]/, 1)[0];
  const url = (locale: Locale) => new URL(getLocalizedPath(path, locale), siteUrl).href;
  return { en: url('en'), vi: url('vi'), 'x-default': url('en') };
}
