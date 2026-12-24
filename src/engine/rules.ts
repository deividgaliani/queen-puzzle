import type { BoardEvaluation, CellMark, ConflictKind } from './types';

export function evaluateBoard(
  regions: number[][],
  marks: CellMark[][]
): BoardEvaluation {
  const size = regions.length;
  const conflictCells: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false)
  );
  const conflictRows = Array<boolean>(size).fill(false);
  const conflictCols = Array<boolean>(size).fill(false);
  const conflictRegions = Array<boolean>(size).fill(false);
  const regionDotCounts = Array<number>(size).fill(0);
  const touchingPairs: Array<[[number, number], [number, number]]> = [];

  const rowDots: Array<Array<[number, number]>> = Array.from(
    { length: size },
    () => []
  );
  const colDots: Array<Array<[number, number]>> = Array.from(
    { length: size },
    () => []
  );
  const regDots: Array<Array<[number, number]>> = Array.from(
    { length: size },
    () => []
  );
  const dots: Array<[number, number]> = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (marks[r][c] === 'dot') {
        const reg = regions[r][c];
        dots.push([r, c]);
        rowDots[r].push([r, c]);
        colDots[c].push([r, c]);
        if (reg >= 0 && reg < size) {
          regDots[reg].push([r, c]);
          regionDotCounts[reg] += 1;
        }
      }
    }
  }

  let hasRowConflict = false;
  let hasColConflict = false;
  let hasRegionConflict = false;
  let hasTouchConflict = false;

  for (let r = 0; r < size; r++) {
    if (rowDots[r].length > 1) {
      hasRowConflict = true;
      conflictRows[r] = true;
      for (const [dr, dc] of rowDots[r]) {
        conflictCells[dr][dc] = true;
      }
    }
  }

  for (let c = 0; c < size; c++) {
    if (colDots[c].length > 1) {
      hasColConflict = true;
      conflictCols[c] = true;
      for (const [dr, dc] of colDots[c]) {
        conflictCells[dr][dc] = true;
      }
    }
  }

  for (let reg = 0; reg < size; reg++) {
    if (regDots[reg].length > 1) {
      hasRegionConflict = true;
      conflictRegions[reg] = true;
      for (const [dr, dc] of regDots[reg]) {
        conflictCells[dr][dc] = true;
      }
    }
  }

  for (let i = 0; i < dots.length; i++) {
    const [r1, c1] = dots[i];
    for (let j = i + 1; j < dots.length; j++) {
      const [r2, c2] = dots[j];
      if (Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1) {
        hasTouchConflict = true;
        conflictCells[r1][c1] = true;
        conflictCells[r2][c2] = true;
        touchingPairs.push([
          [r1, c1],
          [r2, c2],
        ]);
      }
    }
  }

  const activeViolations: ConflictKind[] = [];
  const violationMessages: string[] = [];

  if (hasRegionConflict) {
    activeViolations.push('region');
    violationMessages.push('Mais de uma bolinha na mesma cor');
  }
  if (hasRowConflict) {
    activeViolations.push('row');
    violationMessages.push('Mais de uma bolinha na mesma linha');
  }
  if (hasColConflict) {
    activeViolations.push('col');
    violationMessages.push('Mais de uma bolinha na mesma coluna');
  }
  if (hasTouchConflict) {
    activeViolations.push('touch');
    violationMessages.push('Bolinhas não podem se tocar');
  }

  const hasConflicts = activeViolations.length > 0;
  const dotCount = dots.length;
  const isSolved = dotCount === size && !hasConflicts;

  return {
    dotCount,
    regionDotCounts,
    conflictCells,
    conflictRows,
    conflictCols,
    conflictRegions,
    touchingPairs,
    activeViolations,
    violationMessages,
    hasConflicts,
    isSolved,
  };
}

export function createEmptyMarks(size: number): CellMark[][] {
  return Array.from({ length: size }, () => Array<CellMark>(size).fill('empty'));
}

export function cloneMarks(marks: CellMark[][]): CellMark[][] {
  return marks.map((row) => row.slice());
}
