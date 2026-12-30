import { seededShuffle } from './prng';

export const SET_SIZE = 5;
export type QuickGame = 'word-scramble' | 'daily-trivia';
type Locale = 'en' | 'vi';
type Word = readonly [answer: string, clue: string, explanation: string];
type Trivia = readonly [
  prompt: string,
  answer: string,
  alternatives: readonly [string, string, string],
  hint: string,
  explanation: string,
];

const words: Record<Locale, Word[]> = {
  en: [
    [
      'OTTER',
      'I swim on my back and sometimes crack shells with a rock.',
      'Sea otters use the rock like a hammer or rest it on their chest like a little table.',
    ],
    [
      'BROOM',
      'I have a long handle and sweep crumbs off the floor.',
      'The stiff strands that push the crumbs along are called bristles.',
    ],
    [
      'PEACH',
      'I have fuzzy skin, juicy flesh and one big stone inside.',
      'The hard stone in a peach protects the seed inside it.',
    ],
    [
      'SNAIL',
      'I leave a shiny trail and carry a spiral shell.',
      'A snail glides along on one wide, muscular foot.',
    ],
    [
      'DRUM',
      'Stretch a skin across my rim, then tap out a beat.',
      'The stretched surface vibrates when you tap it. That movement makes the sound.',
    ],
    [
      'ZEBRA',
      'I look like a horse in black and white stripes.',
      'Each zebra has its own stripe pattern, even within a herd.',
    ],
    [
      'LEMON',
      'Squeeze this sour yellow fruit into a glass of water.',
      'Citric acid gives a lemon its sharp, sour taste.',
    ],
    [
      'KITE',
      'Hold my string and watch the wind lift me into the sky.',
      'A tail can help keep a kite steady when the wind changes.',
    ],
    [
      'MAGNET',
      'I stick to a steel fridge door without any glue.',
      'A magnet attracts the iron in steel. It won’t pick up a wooden spoon.',
    ],
    [
      'ACORN',
      'A tiny oak tree can grow from this nut with a cap.',
      'The cap held the acorn on its branch while it grew.',
    ],
    [
      'CLOCK',
      'My two hands can point to noon without touching you.',
      'On a clock face, the shorter hand shows the hour and the longer one shows minutes.',
    ],
    [
      'PILLOW',
      'Rest your head on me when you climb into bed.',
      'Two Ls sit side by side in the middle of PILLOW.',
    ],
    [
      'BRIDGE',
      'I let you walk over a river without getting your feet wet.',
      'Some bridges lift or turn so tall boats can pass through.',
    ],
    [
      'PLANET',
      'Earth is one of eight of these that orbit the Sun.',
      'A planet travels around a star. The Moon travels around Earth instead.',
    ],
    [
      'BAKER',
      'I knead dough and take fresh loaves out of the oven.',
      'Kneading means pressing, folding and stretching dough.',
    ],
    [
      'RABBIT',
      'I hop, twitch my nose and have long ears and a short fluffy tail.',
      'A rabbit can turn its ears toward a sound without turning its head.',
    ],
    [
      'SPOON',
      'I have a handle and a little bowl for scooping soup.',
      'The two Os in SPOON look like a pair of tiny bowls.',
    ],
    [
      'SHADOW',
      'I follow your feet on a sunny walk but disappear in the dark.',
      'Your body blocks some sunlight, leaving a darker shape on the ground.',
    ],
    [
      'IGLOO',
      'I am a dome-shaped shelter built from blocks of snow.',
      'Tiny pockets of air trapped in the snow help slow the loss of heat.',
    ],
    [
      'BUTTON',
      'I slide through a small hole to fasten your coat.',
      'The stitched slit that holds a button is called a buttonhole.',
    ],
  ],
  vi: [
    [
      'CHUỐI',
      'Quả gì mọc thành nải, cong cong, khi chín thường có vỏ vàng?',
      'Nhiều quả chuối xếp thành một nải. Nhiều nải lại hợp thành một buồng.',
    ],
    [
      'BƯỚM',
      'Lúc nhỏ là sâu, lớn lên có bốn cánh sặc sỡ và thích ghé thăm hoa.',
      'Trước khi thành bướm, sâu trải qua một giai đoạn gọi là nhộng.',
    ],
    [
      'ĐƯỜNG',
      'Hạt trắng nhỏ, tan trong nước và giúp cốc chanh có vị ngọt.',
      'Đường thường được làm từ nước ép mía hoặc củ cải đường.',
    ],
    [
      'THUYỀN',
      'Phương tiện nổi trên sông, có thể đi nhờ mái chèo hoặc cánh buồm.',
      'Gió đẩy cánh buồm căng lên, giúp thuyền đi trên mặt nước.',
    ],
    [
      'SÁCH',
      'Mình có bìa, có gáy, bên trong là nhiều trang để bạn đọc.',
      'Gáy sách là phần nối các trang ở một bên. Khi xếp sách trên kệ, ta thường thấy phần này.',
    ],
    [
      'NHỆN',
      'Con gì có tám chân, thường giăng tơ ở góc nhà?',
      'Nhện có tám chân, khác với côn trùng chỉ có sáu chân khi trưởng thành.',
    ],
    [
      'CHUÔNG',
      'Vật gì bằng kim loại, có thể treo ở chùa và ngân vang khi gõ?',
      'Khi bị gõ, thành chuông rung lên. Ta nghe tiếng ngân nhỏ dần khi chuông bớt rung.',
    ],
    [
      'CHỔI',
      'Tôi có cán dài, ngày ngày gom lá rụng trên sân.',
      'Bó nhiều cọng tre nhỏ vào một đầu cán, ta có thể làm được một chiếc chổi tre.',
    ],
    [
      'TRỐNG',
      'Nhạc cụ có mặt căng, thường được gõ ba hồi vào ngày khai giảng.',
      'Mỗi lần dùi chạm vào, mặt trống rung lên tạo ra tiếng thùng thùng.',
    ],
    [
      'TRĂNG',
      'Có đêm tròn như chiếc đĩa, có đêm cong như lưỡi liềm.',
      'Ta thấy phần Mặt Trăng được Mặt Trời chiếu sáng. Nhìn từ Trái Đất, phần đó thay đổi theo từng đêm.',
    ],
    [
      'TRỨNG',
      'Gà con mổ vỡ vỏ của tôi để chui ra.',
      'Gà con có một mấu nhỏ ở đầu mỏ giúp nó phá vỏ trứng.',
    ],
    ['NGỰA', 'Con gì có bờm dài, bốn vó và kêu hí hí?', 'Bờm là dải lông dài mọc dọc theo cổ ngựa.'],
    [
      'CHANH',
      'Quả có vị chua, thường được vắt vào bát phở.',
      'Trong vỏ chanh có những túi tinh dầu nhỏ, vì thế vỏ có mùi thơm rất rõ.',
    ],
    [
      'GIẾNG',
      'Ngày xưa, người làng hay thả gàu xuống đây để múc nước.',
      'Giếng được đào sâu xuống đất để lấy nước ngầm.',
    ],
    [
      'PHẤN',
      'Tôi ngắn dần mỗi khi cô giáo viết chữ trắng lên bảng đen.',
      'Những hạt phấn rất nhỏ bám vào mặt bảng và tạo thành nét chữ.',
    ],
    [
      'VƯỜN',
      'Khoảnh đất quanh nhà có luống rau, khóm hoa và cây ăn quả.',
      'Luống là dải đất được vun cao để trồng cây trong vườn.',
    ],
    [
      'GƯƠNG',
      'Tôi ở trước bồn rửa mặt. Bạn cười, tôi cũng cười theo.',
      'Mặt gương phản chiếu ánh sáng từ khuôn mặt bạn trở lại mắt bạn.',
    ],
    [
      'XOÀI',
      'Quả gì có một hạt to, dẹt, khi chín thường có thịt vàng thơm?',
      'Hạt xoài nằm trong một lớp vỏ cứng có nhiều xơ.',
    ],
    [
      'KHĂN',
      'Vật bằng vải dùng để lau khô mặt hoặc quàng quanh cổ.',
      'Khăn mặt thường có nhiều vòng sợi nhỏ giúp thấm nước.',
    ],
    [
      'THƯỚC',
      'Tôi có các vạch chia đều. Bạn dùng tôi để đo và kẻ đường thẳng.',
      'Khi đo bằng thước, hãy đặt một đầu vật ở vạch số 0 thay vì ở mép thước.',
    ],
  ],
};

const trivia: Record<Locale, Trivia[]> = {
  en: [
    [
      'What does a caterpillar become just before it turns into a butterfly?',
      'A pupa',
      ['An egg', 'A tadpole', 'A beetle'],
      'Its body changes inside a protective case.',
      'A butterfly starts as an egg, grows into a caterpillar, then changes inside a chrysalis during its pupal stage.',
    ],
    [
      'Which planet is famous for its rusty red surface?',
      'Mars',
      ['Venus', 'Neptune', 'Earth'],
      'Its name begins with the same letter as Monday.',
      'Iron in the dust on Mars has rusted. That gives much of the planet its reddish color.',
    ],
    [
      'How many edges meet at one corner of a cube?',
      'Three',
      ['Two', 'Four', 'Six'],
      'Picture the top front corner of a cereal box.',
      'Two edges run along the top. One more goes down the side, making three.',
    ],
    [
      'Which part of a sunflower takes in water from the soil?',
      'Roots',
      ['Petals', 'Seeds', 'Leaves'],
      'Look below the stem.',
      'Tiny hairs on the roots give the plant more surface area to absorb water.',
    ],
    [
      'What do we call the line of light that flashes during a thunderstorm?',
      'Lightning',
      ['Thunder', 'A rainbow', 'An echo'],
      'You see it before the loud rumble reaches you.',
      'Lightning is an electrical discharge. Thunder is the sound made when nearby air heats up and expands rapidly.',
    ],
    [
      'Which of these instruments has black and white keys?',
      'Piano',
      ['Violin', 'Flute', 'Drum'],
      'You can play a tune with both hands on its keyboard.',
      'Inside an acoustic piano, pressing a key makes a small hammer strike a string.',
    ],
    [
      'What does a camel store in its hump?',
      'Fat',
      ['Water', 'Air', 'Sand'],
      'It can use this reserve for energy when food is scarce.',
      'A hump stores fat, not a tank of water. The camel can use that fat for energy.',
    ],
    [
      'Which of these animals breathes through a blowhole?',
      'Dolphin',
      ['Shark', 'Turtle', 'Octopus'],
      'This animal feeds milk to its young.',
      'A dolphin is a mammal. It comes to the surface to breathe air through an opening on top of its head.',
    ],
    [
      'A baker cuts each of three buns in half. How many pieces are there?',
      'Six',
      ['Three', 'Four', 'Nine'],
      'Each bun makes a pair.',
      'Two pieces from each bun gives 2 + 2 + 2, or six pieces altogether.',
    ],
    [
      'What can you hear when sound bounces back from a distant cliff?',
      'An echo',
      ['A shadow', 'A reflection of light', 'A rainbow'],
      'Your own voice might seem to answer you.',
      'An echo is reflected sound. If the cliff is far enough away, the sound takes long enough to return for you to hear it again.',
    ],
    [
      'Which ocean lies between Africa and Australia?',
      'Indian Ocean',
      ['Atlantic Ocean', 'Arctic Ocean', 'Pacific Ocean'],
      'It shares part of its name with a country in South Asia.',
      'The Indian Ocean touches eastern Africa and western Australia. India lies to its north.',
    ],
    [
      'Which bird uses its wings like flippers underwater?',
      'Penguin',
      ['Sparrow', 'Ostrich', 'Parrot'],
      'Look for a bird with a black back and white belly.',
      'Penguins cannot fly through the air. Their stiff wings push them through the water instead.',
    ],
    [
      'Where would you find the crown, the brim and sometimes a chin strap?',
      'On a hat',
      ['On a shoe', 'On a shirt', 'On a glove'],
      'A wide brim can shade your eyes.',
      'The crown covers the top of your head. The brim sticks out around the edge.',
    ],
    [
      'What happens to the water in a damp shirt as it dries on a sunny line?',
      'It evaporates',
      ['It freezes', 'It turns into cotton', 'It becomes dust'],
      'The same thing makes a puddle shrink on a hot day.',
      'Liquid water turns into water vapor and mixes with the air. This change is called evaporation.',
    ],
    [
      'A clock shows half past two. Which number is the minute hand pointing to?',
      '6',
      ['2', '3', '12'],
      'The long hand has traveled halfway around the clock since two o’clock.',
      'Half an hour is 30 minutes. Six spaces of five minutes each bring the hand to 6.',
    ],
    [
      'Which material comes from the fleece of a sheep?',
      'Wool',
      ['Cotton', 'Silk', 'Linen'],
      'It shares its first letter with “warm”.',
      'A sheep grows a thick fleece. Its fibers can be spun into wool yarn for sweaters.',
    ],
    [
      'Which fruit has small seeds on the outside rather than in the middle?',
      'Strawberry',
      ['Apple', 'Orange', 'Cherry'],
      'Look for tiny specks all over a red surface.',
      'Each speck on a strawberry is actually a tiny dry fruit with a seed tucked inside it.',
    ],
    [
      'What stretches between the fingers of a bat to form its wings?',
      'Skin',
      ['Feathers', 'Fur', 'Scales'],
      'A bat’s wing is a little like a hand with webbing.',
      'Thin, flexible skin stretches over very long finger bones, giving a bat a broad wing.',
    ],
    [
      'Which direction is opposite west on a compass?',
      'East',
      ['North', 'South', 'Northwest'],
      'The Sun rises on this side of the sky.',
      'East and west face opposite directions. North and south make the other opposite pair.',
    ],
    [
      'Which punctuation mark usually ends a sentence that asks something?',
      'Question mark',
      ['Comma', 'Colon', 'Apostrophe'],
      'Look at the end of this very sentence.',
      'A question mark tells the reader that the sentence asks a direct question.',
    ],
  ],
  vi: [
    [
      'Trước khi thành bướm, sâu trải qua giai đoạn nào?',
      'Nhộng',
      ['Trứng', 'Nòng nọc', 'Bọ cánh cứng'],
      'Cơ thể sâu thay đổi bên trong một lớp vỏ bảo vệ.',
      'Bướm đẻ trứng. Trứng nở ra sâu, sâu hóa nhộng, rồi từ nhộng mới nở ra bướm.',
    ],
    [
      'Hành tinh nào có màu đỏ giống màu gỉ sắt?',
      'Sao Hỏa',
      ['Sao Kim', 'Sao Hải Vương', 'Trái Đất'],
      'Tên hành tinh này gợi đến lửa.',
      'Trong lớp bụi trên Sao Hỏa có sắt bị ôxy hóa, khiến bề mặt hành tinh có màu đỏ đặc trưng.',
    ],
    [
      'Có mấy cạnh gặp nhau tại một đỉnh của hình lập phương?',
      'Ba',
      ['Hai', 'Bốn', 'Sáu'],
      'Hãy hình dung góc trên cùng của một hộp quà hình khối vuông.',
      'Có hai cạnh nằm trên mặt trên của hộp và một cạnh chạy xuống dưới. Cả ba cùng gặp nhau tại một đỉnh.',
    ],
    [
      'Bộ phận nào của cây hướng dương hút nước từ đất?',
      'Rễ',
      ['Cánh hoa', 'Hạt', 'Lá'],
      'Bộ phận này thường nằm dưới mặt đất.',
      'Trên rễ có nhiều lông hút li ti, giúp cây tiếp xúc với đất trên diện tích lớn hơn để hút nước.',
    ],
    [
      'Vệt sáng lóe lên trên trời khi có giông được gọi là gì?',
      'Chớp',
      ['Sấm', 'Cầu vồng', 'Tiếng vang'],
      'Ta thường nhìn thấy nó trước khi nghe tiếng nổ lớn.',
      'Ánh chớp truyền tới mắt nhanh hơn tiếng sấm truyền tới tai, dù cả hai bắt nguồn từ cùng một hiện tượng phóng điện.',
    ],
    [
      'Nhạc cụ nào thường có các phím đen và trắng xếp xen kẽ?',
      'Đàn dương cầm',
      ['Đàn bầu', 'Sáo trúc', 'Trống cơm'],
      'Người chơi thường dùng cả hai tay trên bàn phím.',
      'Ở đàn dương cầm cơ, khi ta nhấn một phím, một chiếc búa nhỏ sẽ gõ vào dây đàn để tạo ra âm thanh.',
    ],
    [
      'Bướu lạc đà chủ yếu chứa gì?',
      'Mỡ',
      ['Nước', 'Không khí', 'Cát'],
      'Đây là nguồn năng lượng dự trữ khi lạc đà khó tìm thức ăn.',
      'Bướu không phải là bình nước. Lạc đà có thể dùng phần mỡ dự trữ trong bướu để lấy năng lượng.',
    ],
    [
      'Con vật nào thở qua lỗ trên đỉnh đầu?',
      'Cá heo',
      ['Cá mập', 'Rùa biển', 'Bạch tuộc'],
      'Con vật này nuôi con bằng sữa.',
      'Cá heo là động vật có vú. Nó phải ngoi lên mặt nước để hít không khí qua lỗ thở trên đầu.',
    ],
    [
      'Bà bổ đôi từng quả trong ba quả cam. Bà có mấy nửa quả cam?',
      'Sáu',
      ['Ba', 'Bốn', 'Chín'],
      'Mỗi quả cam cho hai nửa.',
      'Cứ mỗi quả lại có hai nửa. Cộng 2 + 2 + 2, ta được sáu nửa quả cam.',
    ],
    [
      'Khi gọi to về phía vách núi rồi nghe tiếng mình vọng lại, bạn vừa nghe thấy gì?',
      'Tiếng vang',
      ['Tiếng sấm', 'Tiếng mưa', 'Tiếng gió'],
      'Âm thanh của bạn đã gặp vách đá rồi quay lại.',
      'Âm thanh phản xạ từ vách núi. Nếu vách núi đủ xa, bạn sẽ nghe thấy tiếng của mình thêm một lần nữa.',
    ],
    [
      'Đại dương nào nằm giữa châu Phi và châu Úc?',
      'Ấn Độ Dương',
      ['Đại Tây Dương', 'Bắc Băng Dương', 'Thái Bình Dương'],
      'Tên đại dương này có tên một nước ở Nam Á.',
      'Ấn Độ Dương giáp bờ đông châu Phi và bờ tây nước Úc. Phía bắc đại dương này là Ấn Độ.',
    ],
    [
      'Loài chim nào dùng đôi cánh như hai mái chèo để bơi dưới nước?',
      'Chim cánh cụt',
      ['Chim sẻ', 'Đà điểu', 'Vẹt'],
      'Loài chim này thường có lưng đen và bụng trắng.',
      'Chim cánh cụt không bay được trên trời. Đôi cánh cứng giúp chúng đẩy nước và bơi rất nhanh.',
    ],
    [
      'Vào dịp Tết Trung thu, các em thường rước loại đèn nào có năm cánh?',
      'Đèn ông sao',
      ['Đèn dầu', 'Đèn pin', 'Đèn bàn'],
      'Khung đèn trông giống một hình lấp lánh trên bầu trời đêm.',
      'Đèn ông sao truyền thống có khung tre hình ngôi sao năm cánh, bên ngoài dán giấy màu.',
    ],
    [
      'Khi một viên nước đá tan ra, nước chuyển từ thể rắn sang thể nào?',
      'Thể lỏng',
      ['Thể khí', 'Thể rắn', 'Thể plasma'],
      'Lúc này bạn có thể rót nước từ cốc này sang cốc khác.',
      'Khi tan, nước đá trở thành nước lỏng. Chất tạo nên viên đá vẫn là nước, chỉ có trạng thái thay đổi.',
    ],
    [
      'Lúc hai giờ rưỡi, kim phút của đồng hồ chỉ vào số mấy?',
      '6',
      ['2', '3', '12'],
      'Từ lúc hai giờ đúng, kim phút đã đi nửa vòng đồng hồ.',
      'Nửa giờ bằng 30 phút. Mỗi khoảng giữa hai số liền nhau là năm phút, nên kim phút đi sáu khoảng và dừng ở số 6.',
    ],
    [
      'Loại sợi nào thường được làm từ lông cừu?',
      'Len',
      ['Bông', 'Tơ tằm', 'Đay'],
      'Sợi này thường dùng để đan áo ấm.',
      'Sau khi xén lông cừu, người ta rửa sạch, chải rồi kéo thành sợi len.',
    ],
    [
      'Loại quả nào có nhiều chấm nhỏ như hạt nằm ngay trên mặt ngoài?',
      'Dâu tây',
      ['Táo', 'Cam', 'Nhãn'],
      'Quả chín thường có màu đỏ, phần cuống có đài xanh như chiếc mũ.',
      'Mỗi chấm trên bề mặt quả dâu tây thật ra là một quả khô rất nhỏ. Bên trong nó mới là hạt.',
    ],
    [
      'Bộ phận nào căng giữa các ngón tay dài của dơi để tạo thành cánh?',
      'Màng da',
      ['Lông vũ', 'Lông tơ', 'Vảy'],
      'Hãy hình dung một bàn tay có màng nối liền các ngón.',
      'Màng da mỏng và mềm căng trên những xương ngón tay rất dài, tạo cho dơi đôi cánh rộng.',
    ],
    [
      'Trên la bàn, hướng nào đối diện với hướng tây?',
      'Hướng đông',
      ['Hướng bắc', 'Hướng nam', 'Hướng tây bắc'],
      'Mặt Trời mọc ở phía này.',
      'Đông và tây là hai hướng đối diện nhau. Bắc và nam cũng là một cặp hướng đối diện.',
    ],
    [
      'Dấu nào thường đặt ở cuối câu dùng để hỏi?',
      'Dấu chấm hỏi',
      ['Dấu phẩy', 'Dấu hai chấm', 'Dấu chấm lửng'],
      'Hãy nhìn ngay cuối câu đố vừa đọc.',
      'Dấu chấm hỏi báo cho người đọc biết đây là một câu hỏi trực tiếp, chẳng hạn “Bạn tên gì?”',
    ],
  ],
};

export interface QuickQuestion {
  prompt: string;
  answer: string;
  choices: readonly string[];
  explanation: string;
  hint?: string;
}

export interface QuickPuzzle {
  kind: QuickGame;
  questions: readonly QuickQuestion[];
  index: number;
  picked: readonly number[];
  results: readonly boolean[];
  hint: boolean;
  paused: boolean;
}

/** Keep Vietnamese tone marks attached and guarantee even a repeated-letter shuffle is unsolved. */
export function scrambledLetters(answer: string, rng: () => number) {
  const text = answer.normalize('NFC');
  const tiles = seededShuffle([...text], rng);
  if (tiles.join('') !== text) return tiles;
  return [...tiles.slice(1), tiles[0]];
}

/** Daily: supply the same date seed. Practice: exclude the preceding set before drawing. */
export function createQuickPuzzle(
  kind: QuickGame,
  locale: Locale,
  rng: () => number,
  previous: readonly QuickQuestion[] = [],
): QuickPuzzle {
  const exclude = new Set(previous.map((q) => q.prompt));
  const questions: QuickQuestion[] =
    kind === 'word-scramble'
      ? seededShuffle(
          words[locale].filter(([, prompt]) => !exclude.has(prompt)),
          rng,
        )
          .slice(0, SET_SIZE)
          .map(([answer, prompt, explanation]) => ({
            prompt,
            answer,
            explanation,
            choices: scrambledLetters(answer, rng),
          }))
      : seededShuffle(
          trivia[locale].filter(([prompt]) => !exclude.has(prompt)),
          rng,
        )
          .slice(0, SET_SIZE)
          .map(([prompt, answer, others, hint, explanation]) => ({
            prompt,
            answer,
            hint,
            explanation,
            choices: seededShuffle([answer, ...others], rng),
          }));
  return { kind, questions, index: 0, picked: [], results: [], hint: false, paused: false };
}

export function quickPuzzleView(game: QuickPuzzle) {
  const { index, picked, results, questions } = game;
  const question = questions[index];
  const guess = picked.map((i) => question.choices[i]).join('');
  const answered = results.length > index;
  return {
    question,
    guess,
    answered,
    score: results.filter(Boolean).length,
    finished: results.length === questions.length,
    retry: !answered && picked.length === question.choices.length,
    hintIndex: [...question.answer].findIndex((letter, i) => guess[i] !== letter),
  };
}

export type QuickAction =
  | { type: 'pick'; index: number }
  | { type: 'hint' | 'undo' | 'clear' | 'reveal' | 'next' | 'pause' | 'resume' };

export function updateQuickPuzzle(game: QuickPuzzle, action: QuickAction): QuickPuzzle {
  const { question, finished, answered } = quickPuzzleView(game);
  if (finished) return game;
  if (game.paused) return action.type === 'resume' ? { ...game, paused: false } : game;
  if (action.type === 'pause') return { ...game, paused: true };
  if (answered)
    return action.type === 'next' ? { ...game, index: game.index + 1, picked: [], hint: false } : game;
  if (action.type === 'hint') return { ...game, hint: !game.hint };
  const word = game.kind === 'word-scramble';
  if (word && (action.type === 'undo' || action.type === 'clear') && game.picked.length) {
    return { ...game, picked: action.type === 'clear' ? [] : game.picked.slice(0, -1), hint: false };
  }
  if (word && action.type === 'reveal')
    return { ...game, results: [...game.results, false], hint: false };
  if (action.type !== 'pick') return game;
  const i = action.index;
  if (!Number.isInteger(i) || !question.choices[i] || game.picked.includes(i)) return game;
  const picked = [...game.picked, i];
  const correct = picked.map((j) => question.choices[j]).join('') === question.answer;
  // A mixed-up word stays editable. A trivia choice, even an incorrect one, closes the question.
  return {
    ...game,
    picked,
    hint: false,
    results: word && !correct ? game.results : [...game.results, correct],
  };
}
