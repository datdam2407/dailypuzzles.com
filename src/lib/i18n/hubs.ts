import type { Locale } from './ui';
import type { Hub } from '../seo/routes';
type HubCopy = { title: string; description: string; heading: string; intro: string };
export const hubs = {
  en: {
    home: {
      title: '{brand}: Free Daily Puzzles, Crosswords & Sudoku',
      description:
        'Play fresh crosswords, Sudoku, word puzzles and memory games for free. Enjoy a daily challenge for every age, save your progress and play at your own pace.',
      heading: 'A fresh puzzle for every mind.',
      intro:
        'Discover daily crosswords, Sudoku, trivia and memory games. Free to play, with no sign-up needed.',
    },
    puzzles: {
      title: 'Free Online Puzzles: Words, Numbers, Trivia & Memory',
      description:
        'Explore free online puzzles at your own pace. Choose a quick crossword, play Sudoku, unscramble words or find a new trivia and memory challenge.',
      heading: 'All puzzles',
      intro: 'Choose a favorite or try something new. Your next puzzle is just a click away.',
    },
    crosswords: {
      title: 'Free Daily Crosswords: Seven Ways to Play Online',
      description:
        'Solve seven free crossword styles, from a coffee break mini to a cryptic or a weekly challenge. Print a puzzle or return to your saved grid.',
      heading: 'Crosswords',
      intro: 'Seven ways to play with words. Pick a style and start with a clue you know.',
    },
    kids: {
      title: 'Free Puzzles for Kids: Play, Think and Learn',
      description:
        'Explore friendly word games, mini crosswords, picture matching and little Sudoku grids. Play at your own pace with big controls and no time pressure.',
      heading: 'Puzzles for kids',
      intro:
        'Big buttons, short challenges and plenty of time to think. Try a puzzle on your own or solve it together.',
    },
    memory: {
      title: 'Free Memory Puzzles and Brain Training Games',
      description:
        'Explore daily memory exercises with number recall, matching cards, patterns, sounds and names. Choose your pace and keep a personal best on your device.',
      heading: 'Memory puzzles',
      intro: 'Practice one skill at a time, or try three short rounds in the daily challenge.',
    },
    tests: {
      title: 'Online Memory Tests for Digits, Sequences and Space',
      description:
        'Explore free memory tests for numbers, sequences and spatial recall. Study the example, try a round, then compare your scores with earlier attempts.',
      heading: 'Memory tests',
      intro: 'How many digits, positions or sounds can you remember?',
    },
    games: {
      title: 'Free Brain Games and Matching Cards for All Ages',
      description:
        'Play free brain games with picture pairs, letter cues and visual patterns. Try a relaxed round or use a timed challenge to vary your practice.',
      heading: 'Brain games',
      intro: 'Match, remember and repeat. Try a short game or print a deck to share.',
    },
    guides: {
      title: 'Memory Guides: Practical Techniques and Mini Labs',
      description:
        'Explore the Major System, memory palace and chunking with step-by-step examples. Try short interactive exercises and put each method to work in a game.',
      heading: 'Memory guides',
      intro: 'Read a worked example, try it in a mini lab and apply it in your next game.',
    },
  },
  vi: {
    home: {
      title: '{brand}: Ô chữ, Sudoku và câu đố miễn phí mỗi ngày',
      description:
        'Giải ô chữ, Sudoku, đố vui và thử thách trí nhớ mới mỗi ngày. Chơi miễn phí theo nhịp của bạn, không cần đăng ký, tiến trình lưu ngay trên thiết bị.',
      heading: 'Mỗi ngày một câu đố mới.',
      intro:
        'Khám phá ô chữ, Sudoku, đố vui và trò chơi trí nhớ. Miễn phí cho mọi lứa tuổi, không cần đăng ký.',
    },
    puzzles: {
      title: 'Tổng hợp câu đố trực tuyến miễn phí cho mọi lứa tuổi',
      description:
        'Khám phá kho ô chữ, Sudoku, xếp từ, đố vui và trò chơi trí nhớ. Tìm nhanh một thử thách vừa sức và chơi miễn phí ngay trên trình duyệt của bạn.',
      heading: 'Tất cả câu đố',
      intro: 'Chọn thể loại yêu thích hoặc thử một điều mới hôm nay.',
    },
    crosswords: {
      title: 'Bảy kiểu ô chữ tiếng Việt miễn phí mỗi ngày',
      description:
        'Khám phá bảy kiểu ô chữ, từ ô chữ mini đến đố mẹo và thử thách tuần. In đề, kiểm tra từng chữ cái và tiếp tục ván đã lưu trên thiết bị.',
      heading: 'Ô chữ',
      intro: 'Bảy cách chơi cùng ngôn từ. Hãy thử bắt đầu bằng một gợi ý bạn biết.',
    },
    kids: {
      title: 'Câu đố miễn phí cho trẻ em: Vừa chơi vừa học',
      description:
        'Khám phá ô chữ mini, trò chơi ghép hình, đố vui và Sudoku đơn giản dành cho trẻ em. Nút bấm lớn và nhịp chơi thoải mái cho cả gia đình.',
      heading: 'Câu đố cho trẻ em',
      intro: 'Nút lớn, thử thách ngắn, không vội vàng. Bé có thể tự chơi hoặc giải đố cùng gia đình.',
    },
    memory: {
      title: 'Trò chơi trí nhớ và bài luyện tập miễn phí',
      description:
        'Luyện trí nhớ qua các dãy số, cặp hình, âm thanh và khuôn mặt. Thử đề mỗi ngày, chọn tốc độ phù hợp và lưu kỷ lục trên thiết bị của bạn.',
      heading: 'Trò chơi trí nhớ',
      intro: 'Luyện từng kỹ năng hoặc hoàn thành cả ba vòng trong thử thách hằng ngày.',
    },
    tests: {
      title: 'Bài kiểm tra trí nhớ số, chuỗi và không gian',
      description:
        'Thử các bài kiểm tra trí nhớ miễn phí qua dãy số, vị trí và chuỗi tín hiệu. Xem ví dụ, chơi một lượt và so với kết quả trước trên thiết bị.',
      heading: 'Bài kiểm tra trí nhớ',
      intro: 'Bạn ghi nhớ được bao nhiêu chữ số, vị trí và âm thanh?',
    },
    games: {
      title: 'Trò chơi luyện trí não và ghép thẻ miễn phí',
      description:
        'Thử ghép thẻ, nhớ chữ cái và ghi nhớ các mẫu hình trực tuyến. Chơi miễn phí theo nhịp của bạn hoặc thay đổi thời gian quan sát để tăng độ khó.',
      heading: 'Trò chơi luyện trí não',
      intro: 'Ghép cặp, ghi nhớ và thử lại. Bạn cũng có thể in thẻ để chơi cùng người thân.',
    },
    guides: {
      title: 'Hướng dẫn luyện trí nhớ qua ví dụ và thực hành',
      description:
        'Tìm hiểu hệ thống Major, cung điện ký ức và cách chia nhóm qua ví dụ cụ thể. Thực hành từng bước ngay trong bài viết và áp dụng vào trò chơi.',
      heading: 'Phương pháp ghi nhớ',
      intro: 'Đọc ví dụ, thực hành trong bài và áp dụng vào trò chơi tiếp theo.',
    },
  },
} satisfies Record<Locale, Record<Hub, HubCopy>>;
export const categories = {
  en: {
    crossword: 'Crosswords',
    sudoku: 'Sudoku',
    word: 'Word games',
    trivia: 'Trivia',
    memory: 'Memory',
    cipher: 'Codes',
  },
  vi: {
    crossword: 'Ô chữ',
    sudoku: 'Sudoku',
    word: 'Trò chơi chữ',
    trivia: 'Đố vui',
    memory: 'Trí nhớ',
    cipher: 'Mật mã',
  },
} as const;
export const homeLabels = {
  en: {
    primary: 'Play mini crossword',
    secondary: 'Browse all puzzles',
    today: 'Today’s picks',
    browse: 'Explore by category',
    all: 'View all puzzles',
    kid: 'Play',
    free: 'Always free',
    easy: 'At your own pace',
    local: 'Saved on this device',
  },
  vi: {
    primary: 'Chơi ô chữ mini',
    secondary: 'Tất cả câu đố',
    today: 'Gợi ý hôm nay',
    browse: 'Khám phá theo chủ đề',
    all: 'Xem tất cả câu đố',
    kid: 'Chơi ngay',
    free: 'Luôn miễn phí',
    easy: 'Chơi theo nhịp của bạn',
    local: 'Lưu trên thiết bị',
  },
};
