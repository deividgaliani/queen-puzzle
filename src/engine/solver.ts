export interface FindSolutionsResult {
  solutions: number[][];
  truncated: boolean;
}

export interface LogicAnalysis {
  solvable: boolean;
  maxTier: number;
  stepScore: number;
}

export interface DeductiveReport extends LogicAnalysis {
  placedCount: number;
  possible: Uint8Array;
  placedReg: Uint8Array;
}

function buildRegionCellLists(regions: number[][]): number[][] {
  const n = regions.length;
  const lists: number[][] = Array.from({ length: n }, () => []);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      lists[regions[r][c]].push(r * n + c);
    }
  }
  return lists;
}

/**
 * Exact MRV backtracking solver with bitmasks.
 * Checks all unplaced regions, rows, and columns to pick the unit with
 * the minimum remaining valid candidate cells.
 */
export function findSolutions(
  regions: number[][],
  limit = 2,
  maxNodes = 80_000
): FindSolutionsResult {
  const n = regions.length;
  const regionCells = buildRegionCellLists(regions);
  const placedCol = new Int8Array(n).fill(-1);
  const solutions: number[][] = [];
  let nodes = 0;
  let truncated = false;

  // Pre-allocated candidate buffers per depth to reduce GC overhead.
  const candBufs: Int16Array[] = Array.from(
    { length: n + 1 },
    () => new Int16Array(n * n)
  );

  function canPlace(r: number, c: number, usedRow: number, usedCol: number, usedReg: number): boolean {
    if ((usedRow & (1 << r)) !== 0) return false;
    if ((usedCol & (1 << c)) !== 0) return false;
    const reg = regions[r][c];
    if ((usedReg & (1 << reg)) !== 0) return false;
    if (r > 0 && placedCol[r - 1] !== -1 && Math.abs(placedCol[r - 1] - c) <= 1) {
      return false;
    }
    if (r + 1 < n && placedCol[r + 1] !== -1 && Math.abs(placedCol[r + 1] - c) <= 1) {
      return false;
    }
    return true;
  }

  function dfs(depth: number, usedRow: number, usedCol: number, usedReg: number): void {
    if (solutions.length >= limit || truncated) return;
    nodes += 1;
    if (nodes > maxNodes) {
      truncated = true;
      return;
    }
    if (depth === n) {
      solutions.push(Array.from(placedCol));
      return;
    }

    let bestCount = n * n + 1;
    let bestKind = -1; // 0=region, 1=row, 2=col
    let bestIdx = -1;

    // 1. Check unplaced regions
    for (let reg = 0; reg < n; reg++) {
      if ((usedReg & (1 << reg)) !== 0) continue;
      const cells = regionCells[reg];
      let count = 0;
      for (let i = 0; i < cells.length; i++) {
        const idx = cells[i];
        const r = Math.floor(idx / n);
        const c = idx - r * n;
        if (canPlace(r, c, usedRow, usedCol, usedReg)) {
          count += 1;
          if (count >= bestCount) break;
        }
      }
      if (count === 0) return;
      if (count < bestCount) {
        bestCount = count;
        bestKind = 0;
        bestIdx = reg;
        if (count === 1) break;
      }
    }

    // 2. Check unplaced rows
    if (bestCount > 1) {
      for (let r = 0; r < n; r++) {
        if ((usedRow & (1 << r)) !== 0) continue;
        let count = 0;
        for (let c = 0; c < n; c++) {
          if (canPlace(r, c, usedRow, usedCol, usedReg)) {
            count += 1;
            if (count >= bestCount) break;
          }
        }
        if (count === 0) return;
        if (count < bestCount) {
          bestCount = count;
          bestKind = 1;
          bestIdx = r;
          if (count === 1) break;
        }
      }
    }

    // 3. Check unplaced columns
    if (bestCount > 1) {
      for (let c = 0; c < n; c++) {
        if ((usedCol & (1 << c)) !== 0) continue;
        let count = 0;
        for (let r = 0; r < n; r++) {
          if (canPlace(r, c, usedRow, usedCol, usedReg)) {
            count += 1;
            if (count >= bestCount) break;
          }
        }
        if (count === 0) return;
        if (count < bestCount) {
          bestCount = count;
          bestKind = 2;
          bestIdx = c;
          if (count === 1) break;
        }
      }
    }

    if (bestKind === -1) return;

    const buf = candBufs[depth];
    let len = 0;
    if (bestKind === 0) {
      const cells = regionCells[bestIdx];
      for (let i = 0; i < cells.length; i++) {
        const idx = cells[i];
        const r = Math.floor(idx / n);
        const c = idx - r * n;
        if (canPlace(r, c, usedRow, usedCol, usedReg)) {
          buf[len++] = idx;
        }
      }
    } else if (bestKind === 1) {
      const r = bestIdx;
      for (let c = 0; c < n; c++) {
        if (canPlace(r, c, usedRow, usedCol, usedReg)) {
          buf[len++] = r * n + c;
        }
      }
    } else {
      const c = bestIdx;
      for (let r = 0; r < n; r++) {
        if (canPlace(r, c, usedRow, usedCol, usedReg)) {
          buf[len++] = r * n + c;
        }
      }
    }

    for (let i = 0; i < len; i++) {
      const idx = buf[i];
      const r = Math.floor(idx / n);
      const c = idx - r * n;
      const reg = regions[r][c];
      placedCol[r] = c;
      dfs(
        depth + 1,
        usedRow | (1 << r),
        usedCol | (1 << c),
        usedReg | (1 << reg)
      );
      placedCol[r] = -1;
      if (solutions.length >= limit || truncated) return;
    }
  }

  dfs(0, 0, 0, 0);
  return { solutions, truncated };
}

/**
 * Counts solutions up to `limit`. Conservatively returns `limit` if search is truncated.
 */
export function countSolutions(regions: number[][], limit = 2): number {
  const { solutions, truncated } = findSolutions(regions, limit);
  if (truncated) return limit;
  return solutions.length;
}

interface DeductiveState {
  n: number;
  regions: number[][];
  regionCells: number[][];
  possible: Uint8Array;
  placedRow: Uint8Array;
  placedCol: Uint8Array;
  placedReg: Uint8Array;
  placedCount: number;
}

function placeInState(s: DeductiveState, r: number, c: number): void {
  const { n, regions, regionCells, possible } = s;
  const reg = regions[r][c];
  if (s.placedRow[r] || s.placedCol[c] || s.placedReg[reg]) return;

  s.placedRow[r] = 1;
  s.placedCol[c] = 1;
  s.placedReg[reg] = 1;
  s.placedCount += 1;

  for (let cc = 0; cc < n; cc++) possible[r * n + cc] = 0;
  for (let rr = 0; rr < n; rr++) possible[rr * n + c] = 0;
  const rCells = regionCells[reg];
  for (let i = 0; i < rCells.length; i++) possible[rCells[i]] = 0;

  for (let dr = -1; dr <= 1; dr++) {
    const rr = r + dr;
    if (rr < 0 || rr >= n) continue;
    for (let dc = -1; dc <= 1; dc++) {
      const cc = c + dc;
      if (cc < 0 || cc >= n) continue;
      possible[rr * n + cc] = 0;
    }
  }
}

function hasContradiction(s: DeductiveState): boolean {
  const { n, regionCells, possible, placedRow, placedCol, placedReg } = s;
  for (let r = 0; r < n; r++) {
    if (placedRow[r]) continue;
    let found = false;
    for (let c = 0; c < n; c++) {
      if (possible[r * n + c]) {
        found = true;
        break;
      }
    }
    if (!found) return true;
  }
  for (let c = 0; c < n; c++) {
    if (placedCol[c]) continue;
    let found = false;
    for (let r = 0; r < n; r++) {
      if (possible[r * n + c]) {
        found = true;
        break;
      }
    }
    if (!found) return true;
  }
  for (let reg = 0; reg < n; reg++) {
    if (placedReg[reg]) continue;
    const cells = regionCells[reg];
    let found = false;
    for (let i = 0; i < cells.length; i++) {
      if (possible[cells[i]]) {
        found = true;
        break;
      }
    }
    if (!found) return true;
  }
  return false;
}

function bitCount(mask: number): number {
  let x = mask;
  let count = 0;
  while (x) {
    x &= x - 1;
    count += 1;
  }
  return count;
}

function markCommonNeighbors(
  s: DeductiveState,
  cands: number[],
  unitKind: number,
  unitIdx: number,
  markKill: (idx: number) => void
): void {
  const { n, regions, possible } = s;
  if (cands.length === 0 || cands.length > 4) return;

  let minR = n;
  let maxR = -1;
  let minC = n;
  let maxC = -1;

  for (let i = 0; i < cands.length; i++) {
    const r = Math.floor(cands[i] / n);
    const c = cands[i] - r * n;
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    if (c < minC) minC = c;
    if (c > maxC) maxC = c;
  }

  // No cell can be 8-adjacent to all candidates if bounding span exceeds 2.
  if (maxR - minR > 2 || maxC - minC > 2) return;

  const rStart = Math.max(0, maxR - 1);
  const rEnd = Math.min(n - 1, minR + 1);
  const cStart = Math.max(0, maxC - 1);
  const cEnd = Math.min(n - 1, minC + 1);

  for (let rr = rStart; rr <= rEnd; rr++) {
    for (let cc = cStart; cc <= cEnd; cc++) {
      const idx = rr * n + cc;
      if (!possible[idx]) continue;
      if (unitKind === 0 && regions[rr][cc] === unitIdx) continue;
      if (unitKind === 1 && rr === unitIdx) continue;
      if (unitKind === 2 && cc === unitIdx) continue;

      let adjAll = true;
      for (let i = 0; i < cands.length; i++) {
        const cr = Math.floor(cands[i] / n);
        const ccol = cands[i] - cr * n;
        if (Math.abs(rr - cr) > 1 || Math.abs(cc - ccol) > 1) {
          adjAll = false;
          break;
        }
      }
      if (adjAll) {
        markKill(idx);
      }
    }
  }
}

interface ActiveUnitMasks {
  regIds: number[];
  regRowMasks: number[];
  regColMasks: number[];
  rowIds: number[];
  rowRegMasks: number[];
  rowColMasks: number[];
  colIds: number[];
  colRegMasks: number[];
  colRowMasks: number[];
}

function buildActiveUnitMasks(s: DeductiveState): ActiveUnitMasks {
  const { n, regions, regionCells, possible, placedRow, placedCol, placedReg } = s;

  const regIds: number[] = [];
  const regRowMasks: number[] = [];
  const regColMasks: number[] = [];
  for (let reg = 0; reg < n; reg++) {
    if (placedReg[reg]) continue;
    let rMask = 0;
    let cMask = 0;
    const cells = regionCells[reg];
    for (let i = 0; i < cells.length; i++) {
      const idx = cells[i];
      if (!possible[idx]) continue;
      const r = Math.floor(idx / n);
      const c = idx - r * n;
      rMask |= 1 << r;
      cMask |= 1 << c;
    }
    regIds.push(reg);
    regRowMasks.push(rMask);
    regColMasks.push(cMask);
  }

  const rowIds: number[] = [];
  const rowRegMasks: number[] = [];
  const rowColMasks: number[] = [];
  for (let r = 0; r < n; r++) {
    if (placedRow[r]) continue;
    let regMask = 0;
    let cMask = 0;
    for (let c = 0; c < n; c++) {
      if (!possible[r * n + c]) continue;
      regMask |= 1 << regions[r][c];
      cMask |= 1 << c;
    }
    rowIds.push(r);
    rowRegMasks.push(regMask);
    rowColMasks.push(cMask);
  }

  const colIds: number[] = [];
  const colRegMasks: number[] = [];
  const colRowMasks: number[] = [];
  for (let c = 0; c < n; c++) {
    if (placedCol[c]) continue;
    let regMask = 0;
    let rMask = 0;
    for (let r = 0; r < n; r++) {
      if (!possible[r * n + c]) continue;
      regMask |= 1 << regions[r][c];
      rMask |= 1 << r;
    }
    colIds.push(c);
    colRegMasks.push(regMask);
    colRowMasks.push(rMask);
  }

  return {
    regIds,
    regRowMasks,
    regColMasks,
    rowIds,
    rowRegMasks,
    rowColMasks,
    colIds,
    colRegMasks,
    colRowMasks,
  };
}

function sweepSubsetElimination(
  k: number,
  unitIds: number[],
  unitMasks: number[],
  onSubset: (chosenUnitMask: number, unionTargetMask: number) => void
): void {
  const m = unitIds.length;
  if (m <= k) return;

  function rec(
    start: number,
    chosenCount: number,
    chosenUnitMask: number,
    unionTargetMask: number
  ): void {
    if (bitCount(unionTargetMask) > k) return;
    if (chosenCount === k) {
      onSubset(chosenUnitMask, unionTargetMask);
      return;
    }
    for (let i = start; i <= m - (k - chosenCount); i++) {
      const mask = unitMasks[i];
      if (mask === 0 || bitCount(mask) > k) continue;
      rec(
        i + 1,
        chosenCount + 1,
        chosenUnitMask | (1 << unitIds[i]),
        unionTargetMask | mask
      );
    }
  }

  rec(0, 0, 0, 0);
}

function sweepAllSubsetProjections(
  s: DeductiveState,
  k: number,
  active: ActiveUnitMasks,
  markKill: (idx: number) => void
): void {
  const { n, regions, regionCells } = s;

  // K regions confined to K rows
  sweepSubsetElimination(k, active.regIds, active.regRowMasks, (uMask, rowMask) => {
    for (let r = 0; r < n; r++) {
      if ((rowMask & (1 << r)) === 0) continue;
      for (let c = 0; c < n; c++) {
        if ((uMask & (1 << regions[r][c])) === 0) {
          markKill(r * n + c);
        }
      }
    }
  });

  // K regions confined to K cols
  sweepSubsetElimination(k, active.regIds, active.regColMasks, (uMask, colMask) => {
    for (let c = 0; c < n; c++) {
      if ((colMask & (1 << c)) === 0) continue;
      for (let r = 0; r < n; r++) {
        if ((uMask & (1 << regions[r][c])) === 0) {
          markKill(r * n + c);
        }
      }
    }
  });

  // K rows confined to K regions
  sweepSubsetElimination(k, active.rowIds, active.rowRegMasks, (uMask, regMask) => {
    for (let reg = 0; reg < n; reg++) {
      if ((regMask & (1 << reg)) === 0) continue;
      const cells = regionCells[reg];
      for (let i = 0; i < cells.length; i++) {
        const idx = cells[i];
        if ((uMask & (1 << Math.floor(idx / n))) === 0) {
          markKill(idx);
        }
      }
    }
  });

  // K cols confined to K regions
  sweepSubsetElimination(k, active.colIds, active.colRegMasks, (uMask, regMask) => {
    for (let reg = 0; reg < n; reg++) {
      if ((regMask & (1 << reg)) === 0) continue;
      const cells = regionCells[reg];
      for (let i = 0; i < cells.length; i++) {
        const idx = cells[i];
        if ((uMask & (1 << (idx % n))) === 0) {
          markKill(idx);
        }
      }
    }
  });

  // K rows confined to K cols
  sweepSubsetElimination(k, active.rowIds, active.rowColMasks, (uMask, colMask) => {
    for (let c = 0; c < n; c++) {
      if ((colMask & (1 << c)) === 0) continue;
      for (let r = 0; r < n; r++) {
        if ((uMask & (1 << r)) === 0) {
          markKill(r * n + c);
        }
      }
    }
  });

  // K cols confined to K rows
  sweepSubsetElimination(k, active.colIds, active.colRowMasks, (uMask, rowMask) => {
    for (let r = 0; r < n; r++) {
      if ((rowMask & (1 << r)) === 0) continue;
      for (let c = 0; c < n; c++) {
        if ((uMask & (1 << c)) === 0) {
          markKill(r * n + c);
        }
      }
    }
  });
}

function applyKillBuffer(possible: Uint8Array, kill: Uint8Array): void {
  for (let i = 0; i < possible.length; i++) {
    if (kill[i]) {
      possible[i] = 0;
      kill[i] = 0;
    }
  }
}

function sweepFinnedPointing(
  s: DeductiveState,
  markKill: (idx: number) => void
): void {
  const { n, regions, regionCells, possible, placedRow, placedCol, placedReg } = s;

  // Region -> Row & Region -> Col
  for (let g = 0; g < n; g++) {
    if (placedReg[g]) continue;
    const cells = regionCells[g];
    const cands: number[] = [];
    const rows: number[] = [];
    const cols: number[] = [];
    let rowMask = 0;
    let colMask = 0;

    for (let i = 0; i < cells.length; i++) {
      const idx = cells[i];
      if (!possible[idx]) continue;
      cands.push(idx);
      const r = Math.floor(idx / n);
      const c = idx - r * n;
      if ((rowMask & (1 << r)) === 0) {
        rowMask |= 1 << r;
        rows.push(r);
      }
      if ((colMask & (1 << c)) === 0) {
        colMask |= 1 << c;
        cols.push(c);
      }
    }

    if (rows.length === 2 && Math.abs(rows[0] - rows[1]) === 1) {
      for (let ri = 0; ri < 2; ri++) {
        const r = rows[ri];
        const fins = cands.filter((idx) => Math.floor(idx / n) !== r);
        for (let c = 0; c < n; c++) {
          if (regions[r][c] === g) continue;
          let touchesAllFins = true;
          for (let fi = 0; fi < fins.length; fi++) {
            if (Math.abs(c - (fins[fi] % n)) > 1) {
              touchesAllFins = false;
              break;
            }
          }
          if (touchesAllFins) {
            markKill(r * n + c);
          }
        }
      }
    }

    if (cols.length === 2 && Math.abs(cols[0] - cols[1]) === 1) {
      for (let ci = 0; ci < 2; ci++) {
        const c = cols[ci];
        const fins = cands.filter((idx) => idx % n !== c);
        for (let r = 0; r < n; r++) {
          if (regions[r][c] === g) continue;
          let touchesAllFins = true;
          for (let fi = 0; fi < fins.length; fi++) {
            if (Math.abs(r - Math.floor(fins[fi] / n)) > 1) {
              touchesAllFins = false;
              break;
            }
          }
          if (touchesAllFins) {
            markKill(r * n + c);
          }
        }
      }
    }
  }

  // Row -> Region
  for (let r = 0; r < n; r++) {
    if (placedRow[r]) continue;
    const cands: number[] = [];
    const regs: number[] = [];
    let regMask = 0;
    for (let c = 0; c < n; c++) {
      const idx = r * n + c;
      if (!possible[idx]) continue;
      cands.push(idx);
      const g = regions[r][c];
      if ((regMask & (1 << g)) === 0) {
        regMask |= 1 << g;
        regs.push(g);
      }
    }
    if (regs.length === 2) {
      for (let gi = 0; gi < 2; gi++) {
        const g = regs[gi];
        const fins = cands.filter((idx) => regions[r][idx % n] !== g);
        const cells = regionCells[g];
        for (let i = 0; i < cells.length; i++) {
          const idx = cells[i];
          const rr = Math.floor(idx / n);
          const cc = idx - rr * n;
          if (rr === r || Math.abs(rr - r) > 1) continue;
          let touchesAllFins = true;
          for (let fi = 0; fi < fins.length; fi++) {
            if (Math.abs(cc - (fins[fi] % n)) > 1) {
              touchesAllFins = false;
              break;
            }
          }
          if (touchesAllFins) {
            markKill(idx);
          }
        }
      }
    }
  }

  // Col -> Region
  for (let c = 0; c < n; c++) {
    if (placedCol[c]) continue;
    const cands: number[] = [];
    const regs: number[] = [];
    let regMask = 0;
    for (let r = 0; r < n; r++) {
      const idx = r * n + c;
      if (!possible[idx]) continue;
      cands.push(idx);
      const g = regions[r][c];
      if ((regMask & (1 << g)) === 0) {
        regMask |= 1 << g;
        regs.push(g);
      }
    }
    if (regs.length === 2) {
      for (let gi = 0; gi < 2; gi++) {
        const g = regs[gi];
        const fins = cands.filter((idx) => regions[Math.floor(idx / n)][c] !== g);
        const cells = regionCells[g];
        for (let i = 0; i < cells.length; i++) {
          const idx = cells[i];
          const rr = Math.floor(idx / n);
          const cc = idx - rr * n;
          if (cc === c || Math.abs(cc - c) > 1) continue;
          let touchesAllFins = true;
          for (let fi = 0; fi < fins.length; fi++) {
            if (Math.abs(rr - Math.floor(fins[fi] / n)) > 1) {
              touchesAllFins = false;
              break;
            }
          }
          if (touchesAllFins) {
            markKill(idx);
          }
        }
      }
    }
  }
}

/**
 * Confluent, zero-guessing 4-tier deductive solver.
 * Never clones state or tests hypothetical placements.
 */
export function analyzeDeductiveState(
  regions: number[][],
  maxAllowedTier = 4
): DeductiveReport {
  const n = regions.length;
  const s: DeductiveState = {
    n,
    regions,
    regionCells: buildRegionCellLists(regions),
    possible: new Uint8Array(n * n).fill(1),
    placedRow: new Uint8Array(n),
    placedCol: new Uint8Array(n),
    placedReg: new Uint8Array(n),
    placedCount: 0,
  };

  const kill = new Uint8Array(n * n);
  let killCount = 0;
  const markKill = (idx: number): void => {
    if (s.possible[idx] && !kill[idx]) {
      kill[idx] = 1;
      killCount += 1;
    }
  };

  let maxTier = 0;
  let stepScore = 0;

  while (s.placedCount < n) {
    if (hasContradiction(s)) break;

    // Tier 1a: Singles across all unplaced regions, rows, and columns.
    const toPlace: number[] = [];
    for (let reg = 0; reg < n; reg++) {
      if (s.placedReg[reg]) continue;
      const cells = s.regionCells[reg];
      let count = 0;
      let lastIdx = -1;
      for (let i = 0; i < cells.length; i++) {
        const idx = cells[i];
        if (s.possible[idx]) {
          count += 1;
          lastIdx = idx;
          if (count > 1) break;
        }
      }
      if (count === 1) toPlace.push(lastIdx);
    }

    for (let r = 0; r < n; r++) {
      if (s.placedRow[r]) continue;
      let count = 0;
      let lastC = -1;
      for (let c = 0; c < n; c++) {
        if (s.possible[r * n + c]) {
          count += 1;
          lastC = c;
          if (count > 1) break;
        }
      }
      if (count === 1) toPlace.push(r * n + lastC);
    }

    for (let c = 0; c < n; c++) {
      if (s.placedCol[c]) continue;
      let count = 0;
      let lastR = -1;
      for (let r = 0; r < n; r++) {
        if (s.possible[r * n + c]) {
          count += 1;
          lastR = r;
          if (count > 1) break;
        }
      }
      if (count === 1) toPlace.push(lastR * n + c);
    }

    if (toPlace.length > 0) {
      if (maxTier < 1) maxTier = 1;
      for (let i = 0; i < toPlace.length; i++) {
        const idx = toPlace[i];
        if (s.possible[idx]) {
          const r = Math.floor(idx / n);
          const c = idx - r * n;
          placeInState(s, r, c);
          stepScore += 1;
        }
      }
      continue;
    }

    // Tier 1b: Line <-> Region Pointing (confluent sweep).
    killCount = 0;
    for (let reg = 0; reg < n; reg++) {
      if (s.placedReg[reg]) continue;
      const cells = s.regionCells[reg];
      let rowMask = 0;
      let colMask = 0;
      for (let i = 0; i < cells.length; i++) {
        const idx = cells[i];
        if (!s.possible[idx]) continue;
        const r = Math.floor(idx / n);
        const c = idx - r * n;
        rowMask |= 1 << r;
        colMask |= 1 << c;
      }
      if (rowMask !== 0 && (rowMask & (rowMask - 1)) === 0) {
        const r = 31 - Math.clz32(rowMask);
        for (let c = 0; c < n; c++) {
          if (regions[r][c] !== reg) markKill(r * n + c);
        }
      }
      if (colMask !== 0 && (colMask & (colMask - 1)) === 0) {
        const c = 31 - Math.clz32(colMask);
        for (let r = 0; r < n; r++) {
          if (regions[r][c] !== reg) markKill(r * n + c);
        }
      }
    }

    for (let r = 0; r < n; r++) {
      if (s.placedRow[r]) continue;
      let regMask = 0;
      for (let c = 0; c < n; c++) {
        if (s.possible[r * n + c]) regMask |= 1 << regions[r][c];
      }
      if (regMask !== 0 && (regMask & (regMask - 1)) === 0) {
        const reg = 31 - Math.clz32(regMask);
        const rCells = s.regionCells[reg];
        for (let i = 0; i < rCells.length; i++) {
          const idx = rCells[i];
          if (Math.floor(idx / n) !== r) markKill(idx);
        }
      }
    }

    for (let c = 0; c < n; c++) {
      if (s.placedCol[c]) continue;
      let regMask = 0;
      for (let r = 0; r < n; r++) {
        if (s.possible[r * n + c]) regMask |= 1 << regions[r][c];
      }
      if (regMask !== 0 && (regMask & (regMask - 1)) === 0) {
        const reg = 31 - Math.clz32(regMask);
        const rCells = s.regionCells[reg];
        for (let i = 0; i < rCells.length; i++) {
          const idx = rCells[i];
          if (idx % n !== c) markKill(idx);
        }
      }
    }

    if (killCount > 0) {
      if (maxTier < 1) maxTier = 1;
      applyKillBuffer(s.possible, kill);
      stepScore += killCount;
      continue;
    }

    if (maxAllowedTier < 2) break;

    // Tier 2a: King's Shadow (common 8-neighbors of <=4 candidates).
    killCount = 0;
    for (let reg = 0; reg < n; reg++) {
      if (s.placedReg[reg]) continue;
      const cells = s.regionCells[reg];
      const cands: number[] = [];
      for (let i = 0; i < cells.length; i++) {
        if (s.possible[cells[i]]) cands.push(cells[i]);
      }
      markCommonNeighbors(s, cands, 0, reg, markKill);
    }

    for (let r = 0; r < n; r++) {
      if (s.placedRow[r]) continue;
      const cands: number[] = [];
      for (let c = 0; c < n; c++) {
        const idx = r * n + c;
        if (s.possible[idx]) cands.push(idx);
      }
      markCommonNeighbors(s, cands, 1, r, markKill);
    }

    for (let c = 0; c < n; c++) {
      if (s.placedCol[c]) continue;
      const cands: number[] = [];
      for (let r = 0; r < n; r++) {
        const idx = r * n + c;
        if (s.possible[idx]) cands.push(idx);
      }
      markCommonNeighbors(s, cands, 2, c, markKill);
    }

    if (killCount > 0) {
      if (maxTier < 2) maxTier = 2;
      applyKillBuffer(s.possible, kill);
      stepScore += killCount * 2;
      continue;
    }

    const active = buildActiveUnitMasks(s);

    // Tier 2b: Visual Pairs (K = 2 subsets across all 6 projections).
    killCount = 0;
    sweepAllSubsetProjections(s, 2, active, markKill);
    if (killCount > 0) {
      if (maxTier < 2) maxTier = 2;
      applyKillBuffer(s.possible, kill);
      stepScore += killCount * 3;
      continue;
    }

    if (maxAllowedTier < 3) break;

    // Tier 3: Visual Triples (K = 3 subsets across all 6 projections).
    killCount = 0;
    sweepAllSubsetProjections(s, 3, active, markKill);
    if (killCount > 0) {
      if (maxTier < 3) maxTier = 3;
      applyKillBuffer(s.possible, kill);
      stepScore += killCount * 4;
      continue;
    }

    if (maxAllowedTier < 4) break;

    // Tier 4a: Higher Band / Subsets (K = 4..Math.min(5, n - 2)).
    const maxK = Math.min(5, n - 2);
    let hitHigherSubset = false;
    for (let k = 4; k <= maxK; k++) {
      killCount = 0;
      sweepAllSubsetProjections(s, k, active, markKill);
      if (killCount > 0) {
        if (maxTier < 4) maxTier = 4;
        applyKillBuffer(s.possible, kill);
        stepScore += killCount * (k + 1);
        hitHigherSubset = true;
        break;
      }
    }
    if (hitHigherSubset) continue;

    // Tier 4b: Finned Pointing (Region <-> Line with adjacent fin).
    killCount = 0;
    sweepFinnedPointing(s, markKill);
    if (killCount > 0) {
      if (maxTier < 4) maxTier = 4;
      applyKillBuffer(s.possible, kill);
      stepScore += killCount * 5;
      continue;
    }

    break;
  }

  const solvable = s.placedCount === n;
  return {
    solvable,
    maxTier: solvable ? maxTier || 1 : 0,
    stepScore,
    placedCount: s.placedCount,
    possible: s.possible,
    placedReg: s.placedReg,
  };
}

/**
 * Estimates human deductive difficulty tier (1..4) without guessing.
 * Returns `maxTier: 0` when the puzzle cannot be solved purely by deduction.
 */
export function analyzeLogicTier(
  regions: number[][],
  maxAllowedTier = 4
): LogicAnalysis {
  const { solvable, maxTier, stepScore } = analyzeDeductiveState(
    regions,
    maxAllowedTier
  );
  return { solvable, maxTier, stepScore };
}
