import { mulberry32, seededShuffle } from './prng';
import { makeSudoku, type Difficulty, type SudokuPuzzle } from './sudoku';

// Spaces separate rows. Each zero-based region map is paired with a complete
// filling, so starting a game never requires searching for a compatible grid.
const layouts = {
  6: [
    {
      regions: '000111 200113 220133 224533 244553 444555',
      solution: '123456 264315 345261 612534 536142 451623',
    },
    {
      regions: '000011 002211 344221 344221 334455 335555',
      solution: '123456 562314 635142 241563 456231 314625',
    },
    {
      regions: '000111 020011 222331 422333 445535 444555',
      solution: '123456 514632 432561 265314 346125 651243',
    },
  ],
  9: [
    {
      regions:
        '000111222 000011222 001111223 444455233 445555533 446553333 466777788 666778888 666777888',
      solution:
        '123456789 685729143 948173526 579841632 467938215 312564978 256387491 731692854 894215367',
    },
    {
      regions:
        '000001111 000222211 032224111 332244555 333444555 333446655 777466658 776666888 777788888',
      solution:
        '123456789 698731542 769824315 374698251 941572863 582369174 257143698 415287936 836915427',
    },
    {
      regions:
        '000011222 001111222 033141225 003144255 333444555 336447588 366747558 666777788 666778888',
      solution:
        '123456789 754819632 679243518 982731465 846925371 318672954 591387246 235164897 467598123',
    },
  ],
} as const;

export function createJigsawSudoku(size: 6 | 9, seed: number, difficulty: Difficulty): SudokuPuzzle {
  const variants = layouts[size];
  const layout = variants[(seed >>> 0) % variants.length];
  const regions = Array.from(layout.regions.replaceAll(' ', ''), Number);
  // A digit permutation preserves all three constraints, unlike a row shuffle
  // that could split one of these irregular pieces.
  const digits = seededShuffle(
    Array.from({ length: size }, (_, i) => String(i + 1)),
    mulberry32(seed),
  );
  const solution = Array.from(layout.solution.replaceAll(' ', ''), (d) => digits[Number(d) - 1]);
  return makeSudoku(size, seed, difficulty, regions, solution);
}
