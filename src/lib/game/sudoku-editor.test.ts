import { describe, expect, it } from 'vitest';
import { createSudoku } from './sudoku';
import { newBoard, place, travel, regionLines, cageOutline } from './sudoku-editor';

const puzzle = createSudoku(6, 42, 'easy');
const blank = { ...puzzle, givens: Array<string>(36).fill('') };

describe('Sudoku pencil and move history', () => {
  it('keeps sorted unique candidates and ignores illegal edits', () => {
    const initial = newBoard(puzzle.givens);
    const i = initial.present.cursor;
    const first = place(puzzle, initial, i, '4', true);
    const second = place(puzzle, first, i, '1', true);
    expect(second.present.notes[i]).toBe('14');
    expect(place(puzzle, second, i, '4', true).present.notes[i]).toBe('1');
    expect(place(puzzle, second, i, '', false).present.notes[i]).toBe('');
    expect(place(puzzle, second, i, '7', false)).toBe(second);
    expect(place(puzzle, second, puzzle.givens.findIndex(Boolean), '3', true)).toBe(second);
    expect(place(puzzle, second, 36, '2', false)).toBe(second);
  });
  it('eliminates peer notes in the same atomic move; editing after undo discards future', () => {
    let h = newBoard(blank.givens);
    for (const i of [0, 4, 8, 12, 35]) h = place(blank, h, i, '4', true);
    const entered = place(blank, h, 0, '4', false);
    expect(entered.present.notes.join('')).toBe('4');
    expect(entered.present.notes[35]).toBe('4');
    expect(place(blank, entered, 0, '1', true)).toBe(entered);
    const undone = travel(entered, 'undo');
    expect(undone.present.notes).toEqual(h.present.notes);
    expect(undone.present.cells[0]).toBe('');
    expect(travel(undone, 'redo')).toEqual(entered);
    const fork = place(blank, undone, 0, '5', false);
    expect(travel(fork, 'redo')).toBe(fork);
    expect(travel(newBoard(blank.givens), 'undo').present.cells).toEqual(blank.givens);
  });
  it('bounds memory even during extended practice', () => {
    let h = newBoard(blank.givens);
    for (let i = 0; i < 240; i++) h = place(blank, h, 0, '1', true);
    expect(h.past).toHaveLength(150);
  });
});

describe('Sudoku overlays', () => {
  it('draws all 6x6 internal box boundaries without double lines', () => {
    const drawing = regionLines(puzzle);
    expect(drawing.match(/h100/g)).toHaveLength(12);
    expect(drawing.match(/v100/g)).toHaveLength(6);
  });
  it('insets cage borders and joins interior corners, never joining across row ends', () => {
    const path = cageOutline([0, 1, 9], 9);
    expect(path.match(/M/g)).toHaveLength(8);
    expect(path).toContain('M93 93H193');
    expect(path).toContain('M93 93V193');
    expect(cageOutline([8, 9], 9).match(/M/g)).toHaveLength(8);
  });
});
