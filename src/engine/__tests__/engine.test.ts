import { describe, expect, it } from 'vitest';
import { generatePuzzle } from '../generator';
import { createEmptyMarks, evaluateBoard } from '../rules';
import { analyzeLogicTier, countSolutions, findSolutions } from '../solver';
import { DIFFICULTY_CONFIGS } from '../types';
import type { Difficulty } from '../types';

function areRegionsConnected(regions: number[][]): boolean {
  const n = regions.length;
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (let reg = 0; reg < n; reg++) {
    const cells: Array<[number, number]> = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (regions[r][c] === reg) cells.push([r, c]);
      }
    }
    if (cells.length === 0) return false;
    const seen = new Set<string>();
    const stack: Array<[number, number]> = [cells[0]];
    seen.add(`${cells[0][0]},${cells[0][1]}`);
    while (stack.length > 0) {
      const [r, c] = stack.pop()!;
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
        if (regions[nr][nc] !== reg) continue;
        const key = `${nr},${nc}`;
        if (!seen.has(key)) {
          seen.add(key);
          stack.push([nr, nc]);
        }
      }
    }
    if (seen.size !== cells.length) return false;
  }
  return true;
}

describe('evaluateBoard', () => {
  const regions4 = [
    [0, 0, 1, 1],
    [0, 2, 1, 1],
    [2, 2, 3, 3],
    [2, 3, 3, 3],
  ];

  it('reports clean empty board', () => {
    const marks = createEmptyMarks(4);
    const ev = evaluateBoard(regions4, marks);
    expect(ev.dotCount).toBe(0);
    expect(ev.hasConflicts).toBe(false);
    expect(ev.isSolved).toBe(false);
    expect(ev.activeViolations).toEqual([]);
  });

  it('detects row conflict immediately', () => {
    const marks = createEmptyMarks(4);
    marks[0][0] = 'dot';
    marks[0][3] = 'dot';
    const ev = evaluateBoard(regions4, marks);
    expect(ev.hasConflicts).toBe(true);
    expect(ev.activeViolations).toContain('row');
    expect(ev.conflictRows[0]).toBe(true);
    expect(ev.conflictCells[0][0]).toBe(true);
    expect(ev.conflictCells[0][3]).toBe(true);
  });

  it('detects column conflict immediately', () => {
    const marks = createEmptyMarks(4);
    marks[0][0] = 'dot';
    marks[3][0] = 'dot';
    const ev = evaluateBoard(regions4, marks);
    expect(ev.hasConflicts).toBe(true);
    expect(ev.activeViolations).toContain('col');
    expect(ev.conflictCols[0]).toBe(true);
    expect(ev.conflictCells[0][0]).toBe(true);
    expect(ev.conflictCells[3][0]).toBe(true);
  });

  it('detects region conflict immediately', () => {
    const marks = createEmptyMarks(4);
    marks[0][0] = 'dot';
    marks[1][0] = 'dot';
    const ev = evaluateBoard(regions4, marks);
    expect(ev.hasConflicts).toBe(true);
    expect(ev.activeViolations).toContain('region');
    expect(ev.conflictRegions[0]).toBe(true);
    expect(ev.regionDotCounts[0]).toBe(2);
  });

  it('detects orthogonal and diagonal touch conflicts', () => {
    const marksOrtho = createEmptyMarks(4);
    marksOrtho[0][1] = 'dot';
    marksOrtho[0][2] = 'dot';
    const evOrtho = evaluateBoard(regions4, marksOrtho);
    expect(evOrtho.activeViolations).toContain('touch');
    expect(evOrtho.touchingPairs).toHaveLength(1);

    const marksDiag = createEmptyMarks(4);
    marksDiag[1][1] = 'dot';
    marksDiag[2][2] = 'dot';
    const evDiag = evaluateBoard(regions4, marksDiag);
    expect(evDiag.activeViolations).toContain('touch');
    expect(evDiag.conflictCells[1][1]).toBe(true);
    expect(evDiag.conflictCells[2][2]).toBe(true);
  });

  it('detects multi-conflict boards', () => {
    const marks = createEmptyMarks(4);
    marks[0][0] = 'dot';
    marks[0][1] = 'dot'; // same row, same region, touching
    const ev = evaluateBoard(regions4, marks);
    expect(ev.activeViolations).toContain('row');
    expect(ev.activeViolations).toContain('region');
    expect(ev.activeViolations).toContain('touch');
  });

  it('marks solved both with and without X marks', () => {
    const solRegions = [
      [0, 1, 1, 1],
      [0, 0, 2, 1],
      [3, 3, 2, 2],
      [3, 3, 3, 2],
    ];
    // Valid 4-Queens solution: (0,1), (1,3), (2,0), (3,2)
    // Assign each cell to a matching region so the solution is valid:
    const validRegions = [
      [0, 0, 1, 1],
      [2, 2, 1, 1],
      [2, 2, 3, 3],
      [2, 3, 3, 3],
    ];
    // Verify valid board using a guaranteed Queens region layout:
    const board = [
      [1, 0, 0, 0],
      [1, 1, 2, 2],
      [1, 1, 3, 2],
      [3, 3, 3, 3],
    ];
    void solRegions;
    void validRegions;
    const solCols = [1, 3, 0, 2]; // row 0:c1(r0), row 1:c3(r2), row 2:c0(r1), row 3:c2(r3)
    const marksNoX = createEmptyMarks(4);
    solCols.forEach((c, r) => {
      marksNoX[r][c] = 'dot';
    });
    const evNoX = evaluateBoard(board, marksNoX);
    expect(evNoX.hasConflicts).toBe(false);
    expect(evNoX.isSolved).toBe(true);

    const marksWithX = marksNoX.map((row) =>
      row.map((cell) => (cell === 'empty' ? 'x' : cell))
    );
    const evWithX = evaluateBoard(board, marksWithX);
    expect(evWithX.isSolved).toBe(true);
  });
});

describe('solver', () => {
  it('handles 0-solution board', () => {
    // Region 0 occupies all of row 0 and row 1 -> impossible to place 2 dots in those rows.
    const impossible = [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [1, 2, 3, 3],
      [1, 2, 3, 3],
    ];
    const res = findSolutions(impossible, 2);
    expect(res.truncated).toBe(false);
    expect(res.solutions).toHaveLength(0);
    expect(countSolutions(impossible, 2)).toBe(0);
  });

  it('handles unique-solution 4x4 board', () => {
    // Solution (0,1), (1,3), (2,0), (3,2)
    // Make regions force uniqueness:
    const unique4 = [
      [0, 0, 2, 2],
      [1, 0, 2, 2],
      [1, 1, 3, 3],
      [1, 3, 3, 3],
    ];
    const res = findSolutions(unique4, 2);
    expect(res.truncated).toBe(false);
    expect(res.solutions).toHaveLength(1);
    expect(res.solutions[0]).toEqual([1, 3, 0, 2]);
    expect(countSolutions(unique4, 2)).toBe(1);
  });

  it('handles multi-solution 4x4 board', () => {
    // Symmetric board admitting both [1, 3, 0, 2] and [2, 0, 3, 1].
    const multi4 = [
      [0, 0, 1, 1],
      [0, 0, 1, 1],
      [2, 2, 3, 3],
      [2, 2, 3, 3],
    ];
    const res = findSolutions(multi4, 2);
    expect(res.truncated).toBe(false);
    expect(res.solutions).toHaveLength(2);
    expect(countSolutions(multi4, 2)).toBe(2);
  });

  it('solves unique4 purely deductively', () => {
    const unique4 = [
      [0, 0, 2, 2],
      [1, 0, 2, 2],
      [1, 1, 3, 3],
      [1, 3, 3, 3],
    ];
    const analysis = analyzeLogicTier(unique4);
    expect(analysis.solvable).toBe(true);
    expect(analysis.maxTier).toBeGreaterThanOrEqual(1);
  });

  it('reports solvable false and maxTier 0 on stalled or guess-required boards', () => {
    const multi4 = [
      [0, 0, 1, 1],
      [0, 0, 1, 1],
      [2, 2, 3, 3],
      [2, 2, 3, 3],
    ];
    const multiAnalysis = analyzeLogicTier(multi4);
    expect(multiAnalysis.solvable).toBe(false);
    expect(multiAnalysis.maxTier).toBe(0);

    // Unique-solution 6x6 board that cannot be completed without guessing under Tiers 1..4.
    const guessRequired6 = [
      [0, 0, 0, 0, 0, 2],
      [0, 0, 1, 0, 2, 2],
      [3, 3, 1, 0, 2, 2],
      [3, 3, 1, 4, 2, 2],
      [5, 1, 1, 4, 4, 2],
      [5, 1, 1, 1, 4, 2],
    ];
    const uniqueCheck = findSolutions(guessRequired6, 2);
    expect(uniqueCheck.truncated).toBe(false);
    expect(uniqueCheck.solutions).toHaveLength(1);

    const guessAnalysis = analyzeLogicTier(guessRequired6);
    expect(guessAnalysis.solvable).toBe(false);
    expect(guessAnalysis.maxTier).toBe(0);
  });

  it('is invariant under arbitrary permutations of region color IDs', () => {
    const board = [
      [0, 0, 0, 0, 0, 2],
      [0, 0, 1, 0, 2, 2],
      [3, 3, 1, 0, 2, 2],
      [3, 3, 1, 4, 2, 2],
      [5, 1, 1, 4, 4, 2],
      [5, 1, 1, 1, 4, 2],
    ];
    const solvableBoard = [
      [5, 5, 5, 5, 5, 0],
      [2, 2, 5, 5, 0, 0],
      [5, 2, 5, 1, 1, 1],
      [5, 5, 5, 1, 1, 1],
      [5, 3, 5, 5, 4, 1],
      [3, 3, 5, 4, 4, 1],
    ];
    const perms = [
      [5, 3, 1, 4, 0, 2],
      [2, 4, 0, 5, 1, 3],
      [3, 0, 5, 2, 4, 1],
    ];

    for (const candidate of [board, solvableBoard]) {
      const base = analyzeLogicTier(candidate);
      for (const perm of perms) {
        const permuted = candidate.map((row) => row.map((reg) => perm[reg]));
        expect(analyzeLogicTier(permuted)).toEqual(base);
      }
    }
  });
});

describe('generatePuzzle stress tests', () => {
  const cases: Array<{ difficulty: Difficulty; count: number }> = [
    { difficulty: 'facil', count: 10 },
    { difficulty: 'medio', count: 8 },
    { difficulty: 'dificil', count: 5 },
    { difficulty: 'extremo', count: 4 },
  ];

  for (const { difficulty, count } of cases) {
    it(
      `generates ${count} valid unique puzzles for ${difficulty}`,
      () => {
        const expectedSize = DIFFICULTY_CONFIGS[difficulty].size;
        const timings: number[] = [];

        for (let i = 0; i < count; i++) {
          const puzzle = generatePuzzle(difficulty);
          timings.push(puzzle.generationMs);

          expect(puzzle.size).toBe(expectedSize);
          expect(puzzle.regions).toHaveLength(expectedSize);
          expect(puzzle.solution).toHaveLength(expectedSize);

          const sizes = Array<number>(expectedSize).fill(0);
          for (let r = 0; r < expectedSize; r++) {
            expect(puzzle.regions[r]).toHaveLength(expectedSize);
            for (let c = 0; c < expectedSize; c++) {
              const reg = puzzle.regions[r][c];
              expect(reg).toBeGreaterThanOrEqual(0);
              expect(reg).toBeLessThan(expectedSize);
              sizes[reg] += 1;
            }
          }

          for (let reg = 0; reg < expectedSize; reg++) {
            expect(sizes[reg]).toBeGreaterThanOrEqual(2);
          }

          expect(areRegionsConnected(puzzle.regions)).toBe(true);

          const marks = createEmptyMarks(expectedSize);
          puzzle.solution.forEach((col, row) => {
            marks[row][col] = 'dot';
          });
          const ev = evaluateBoard(puzzle.regions, marks);
          expect(ev.hasConflicts).toBe(false);
          expect(ev.isSolved).toBe(true);

          const uniqueCheck = findSolutions(puzzle.regions, 2);
          expect(uniqueCheck.truncated).toBe(false);
          expect(uniqueCheck.solutions).toHaveLength(1);
          expect(uniqueCheck.solutions[0]).toEqual(puzzle.solution);

          const logic = analyzeLogicTier(puzzle.regions);
          expect(logic.solvable).toBe(true);
          expect(puzzle.logicTier).toBe(logic.maxTier);

          if (difficulty === 'facil') {
            expect(analyzeLogicTier(puzzle.regions, 1).solvable).toBe(true);
            expect(logic.maxTier).toBe(1);
          }
        }

        const avg = Math.round(timings.reduce((a, b) => a + b, 0) / timings.length);
        const max = Math.max(...timings);
        console.log(`[${difficulty}] avg=${avg}ms max=${max}ms (${timings.join(', ')}ms)`);
      },
      25_000
    );
  }
});
