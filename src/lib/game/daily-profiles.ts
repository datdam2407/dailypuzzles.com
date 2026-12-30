import type { Locale } from './runtime';

export interface Avatar {
  bg: string;
  skin: string;
  hair: string;
  hairStyle: 'short' | 'bun' | 'curly' | 'bob' | 'bald';
  glasses: boolean;
  shirt: string;
}
export interface Profile {
  id: string;
  name: string;
  profession: string;
  trait: string;
  avatar: Avatar;
}

// The same visual identity occupies the same index in both locales. No random
// portrait attributes are generated during render, study or questioning.
function portrait(
  bg: string,
  skin: string,
  hair: string,
  hairStyle: Avatar['hairStyle'],
  glasses: boolean,
  shirt: string,
): Avatar {
  return { bg, skin, hair, hairStyle, glasses, shirt };
}
const portraits = [
  portrait('#ffebcd', '#f3b48b', '#9f462b', 'bun', true, '#346b9e'),
  portrait('#d2f2e6', '#985839', '#261e29', 'short', false, '#11716b'),
  portrait('#eee4ff', '#f5bc93', '#242235', 'bob', false, '#974358'),
  portrait('#ffe2d4', '#ce8157', '#4a2d2b', 'curly', false, '#465cc0'),
  portrait('#d6eaff', '#af6340', '#352036', 'bun', false, '#cc5d37'),
  portrait('#f7e5ee', '#f1bd9a', '#745f54', 'bald', true, '#6d537f'),
  portrait('#d2f5ef', '#ffceab', '#ab5d30', 'curly', true, '#29478c'),
  portrait('#f6eccc', '#e8a87d', '#252031', 'short', true, '#ab495b'),
  portrait('#eaddfc', '#e6a484', '#693728', 'bob', true, '#136f61'),
  portrait('#e5e9fc', '#8e5037', '#25222b', 'bald', false, '#9353ac'),
  portrait('#ffecc8', '#b9704e', '#2b1c31', 'curly', false, '#23747a'),
  portrait('#daf2fc', '#ffd1ad', '#af522b', 'short', false, '#376149'),
  portrait('#d7f1df', '#ffcea4', '#bd793a', 'bob', false, '#a34071'),
  portrait('#f9dfdc', '#c6855c', '#2e2330', 'short', true, '#296483'),
  portrait('#e9e5ff', '#f3bf9a', '#241d2c', 'bun', true, '#236780'),
  portrait('#ffebbe', '#fac09c', '#706e76', 'short', false, '#474779'),
  portrait('#f9e0e9', '#9b553e', '#281d29', 'curly', true, '#b75626'),
  portrait('#d9edfa', '#d79269', '#513132', 'bald', true, '#336861'),
  portrait('#f4e4ff', '#ffd4b7', '#a33d28', 'bob', true, '#476db3'),
  portrait('#d4f1ed', '#bb7354', '#221e27', 'curly', false, '#ab4146'),
  portrait('#ffe1cb', '#edb386', '#312237', 'bob', false, '#703b96'),
  portrait('#e4ebfa', '#f4c1a5', '#74747e', 'bald', true, '#b64e3f'),
  portrait('#dcf4f2', '#b8724d', '#4c2830', 'bun', true, '#7749a9'),
  portrait('#eeeaff', '#e09b6e', '#774126', 'short', false, '#14797a'),
];

function bank(locale: Locale, entries: readonly [string, string, string][]): readonly Profile[] {
  return entries.map(([name, profession, trait], i) => ({
    id: `${locale}-${String(i + 1).padStart(2, '0')}`,
    name,
    profession,
    trait,
    avatar: portraits[i],
  }));
}
export const DAILY_PROFILES: Record<Locale, readonly Profile[]> = {
  en: bank('en', [
    ['Claire Bennett', 'Architect', 'Bakes sourdough'],
    ['David Okafor', 'Pharmacist', 'Plays cello'],
    ['Hannah Sato', 'Botanist', 'Collects maps'],
    ['Lucas Morales', 'Pilot', 'Paints watercolors'],
    ['Grace Patel', 'Marine Biologist', 'Runs marathons'],
    ['Thomas Reid', 'Librarian', 'Restores clocks'],
    ['Nadia Kowalski', 'Chef', 'Grows orchids'],
    ['Samuel Kim', 'Dentist', 'Plays chess'],
    ['Elena Rossi', 'Violinist', 'Speaks 4 languages'],
    ['Marcus Grant', 'Geologist', 'Stargazes nightly'],
    ['Priya Nair', 'Journalist', 'Knits scarves'],
    ['Owen Gallagher', 'Carpenter', 'Raises bees'],
    ['Sophie Martin', 'Optometrist', 'Swims at dawn'],
    ['Omar Hassan', 'Civil Engineer', 'Roasts coffee'],
    ['Rachel Lin', 'Veterinarian', 'Takes film photos'],
    ['Peter Novak', 'Meteorologist', 'Builds model ships'],
    ['Maya Brooks', 'Ceramicist', 'Hikes coastal trails'],
    ['Daniel Silva', 'Translator', 'Brews herbal tea'],
    ['Fiona Walsh', 'Historian', 'Plays badminton'],
    ['Tariq Mansoor', 'Surgeon', 'Learns origami'],
    ['Lauren Cho', 'Composer', 'Cycles to work'],
    ['Arthur Hughes', 'Accountant', 'Solves cryptics'],
    ['Amira Farah', 'Astrophysicist', 'Volunteers at shelters'],
    ['Ben Carter', 'Electrician', 'Cooks Thai food'],
  ]),
  vi: bank('vi', [
    ['Nguyễn Minh Anh', 'Kiến trúc sư', 'Thích làm bánh mì'],
    ['Trần Hoàng Nam', 'Dược sĩ', 'Chơi đàn guitar'],
    ['Lê Thu Hà', 'Nhà thực vật học', 'Sưu tầm tem cổ'],
    ['Phạm Đức Anh', 'Phi công', 'Vẽ tranh màu nước'],
    ['Hoàng Bảo Ngọc', 'Bác sĩ nhi khoa', 'Chạy bộ buổi sáng'],
    ['Vũ Quang Huy', 'Thủ thư', 'Sửa đồng hồ cổ'],
    ['Đặng Khánh Linh', 'Đầu bếp', 'Trồng hoa lan'],
    ['Bùi Tuấn Kiệt', 'Nha sĩ', 'Chơi cờ tướng'],
    ['Đỗ Phương Thảo', 'Nghệ sĩ violin', 'Nói 3 ngoại ngữ'],
    ['Hồ Gia Bảo', 'Kỹ sư địa chất', 'Ngắm sao ban đêm'],
    ['Ngô Thanh Trúc', 'Nhà báo', 'Đan khăn len'],
    ['Dương Quốc Trung', 'Thợ mộc', 'Nuôi ong lấy mật'],
    ['Lý Ngọc Hân', 'Bác sĩ nhãn khoa', 'Bơi lội mỗi chiều'],
    ['Phan Nhật Minh', 'Kỹ sư xây dựng', 'Rang cà phê thủ công'],
    ['Võ Mai Phương', 'Bác sĩ thú y', 'Chụp ảnh phim'],
    ['Trịnh Văn Hùng', 'Chuyên viên khí tượng', 'Lắp mô hình thuyền'],
    ['Tạ Kim Ngân', 'Nghệ nhân gốm', 'Leo núi cuối tuần'],
    ['Chu Hải Đăng', 'Biên dịch viên', 'Pha trà thảo mộc'],
    ['Mai Lan Hương', 'Nhà sử học', 'Đánh cầu lông'],
    ['Đinh Trọng Phúc', 'Bác sĩ phẫu thuật', 'Gấp giấy origami'],
    ['Tô Gia Hân', 'Nhạc sĩ', 'Đạp xe đi làm'],
    ['Lương Đức Thành', 'Kế toán trưởng', 'Giải ô chữ sáng'],
    ['Kiều Mỹ Duyên', 'Nhà thiên văn', 'Đọc sách lịch sử'],
    ['Cao Minh Quân', 'Kỹ sư điện', 'Nấu món Huế'],
  ]),
};
