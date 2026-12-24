export interface FindSolutionsResult {
  solutions: number[][];
  truncated: boolean;
}

export interface LogicAnalysis {
  solvable: boolean;
  maxTier: number;
  stepScore: number;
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

function cloneState(s: DeductiveState): DeductiveState {
  return {
    n: s.n,
    regions: s.regions,
    regionCells: s.regionCells,
    possible: s.possible.slice(),
    placedRow: s.placedRow.slice(),
    placedCol: s.placedCol.slice(),
    placedReg: s.placedReg.slice(),
    placedCount: s.placedCount,
  };
}

function placeInState(s: DeductiveState, r: number, c: number): void {
  const { n, regions, regionCells, possible } = s;
  const reg = regions[r][c];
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

function applyTier1(s: DeductiveState): boolean {
  const { n, regionCells, possible, placedRow, placedCol, placedReg } = s;
  let changed = false;

  for (let reg = 0; reg < n; reg++) {
    if (placedReg[reg]) continue;
    const cells = regionCells[reg];
    let count = 0;
    let lastIdx = -1;
    for (let i = 0; i < cells.length; i++) {
      const idx = cells[i];
      if (possible[idx]) {
        count += 1;
        lastIdx = idx;
        if (count > 1) break;
      }
    }
    if (count === 1) {
      placeInState(s, Math.floor(lastIdx / n), lastIdx % n);
      changed = true;
    }
  }

  for (let r = 0; r < n; r++) {
    if (placedRow[r]) continue;
    let count = 0;
    let lastC = -1;
    for (let c = 0; c < n; c++) {
      if (possible[r * n + c]) {
        count += 1;
        lastC = c;
        if (count > 1) break;
      }
    }
    if (count === 1) {
      placeInState(s, r, lastC);
      changed = true;
    }
  }

  for (let c = 0; c < n; c++) {
    if (placedCol[c]) continue;
    let count = 0;
    let lastR = -1;
    for (let r = 0; r < n; r++) {
      if (possible[r * n + c]) {
        count += 1;
        lastR = r;
        if (count > 1) break;
      }
    }
    if (count === 1) {
      placeInState(s, lastR, c);
      changed = true;
    }
  }

  return changed;
}

function applyTier2(s: DeductiveState): number {
  const { n, regions, regionCells, possible, placedRow, placedCol, placedReg } = s;
  let eliminated = 0;

  // 2a. Region confined to 1 row or 1 col
  for (let reg = 0; reg < n; reg++) {
    if (placedReg[reg]) continue;
    const cells = regionCells[reg];
    const cands: number[] = [];
    let rowMask = 0;
    let colMask = 0;
    for (let i = 0; i < cells.length; i++) {
      const idx = cells[i];
      if (!possible[idx]) continue;
      cands.push(idx);
      const r = Math.floor(idx / n);
      const c = idx - r * n;
      rowMask |= 1 << r;
      colMask |= 1 << c;
    }
    if (cands.length === 0) continue;

    if ((rowMask & (rowMask - 1)) === 0) {
      const r = 31 - Math.clz32(rowMask);
      for (let c = 0; c < n; c++) {
        const idx = r * n + c;
        if (possible[idx] && regions[r][c] !== reg) {
          possible[idx] = 0;
          eliminated += 1;
        }
      }
    }

    if ((colMask & (colMask - 1)) === 0) {
      const c = 31 - Math.clz32(colMask);
      for (let r = 0; r < n; r++) {
        const idx = r * n + c;
        if (possible[idx] && regions[r][c] !== reg) {
          possible[idx] = 0;
          eliminated += 1;
        }
      }
    }

    // Common-neighbor (King's shadow) elimination for small candidate units
    if (cands.length <= 4) {
      eliminated += eliminateCommonNeighbors(s, cands, 0, reg);
    }
  }

  // 2b. Row confined to 1 region + King's shadow
  for (let r = 0; r < n; r++) {
    if (placedRow[r]) continue;
    const cands: number[] = [];
    let regMask = 0;
    for (let c = 0; c < n; c++) {
      const idx = r * n + c;
      if (!possible[idx]) continue;
      cands.push(idx);
      regMask |= 1 << regions[r][c];
    }
    if (cands.length === 0) continue;

    if ((regMask & (regMask - 1)) === 0) {
      const reg = 31 - Math.clz32(regMask);
      const rCells = regionCells[reg];
      for (let i = 0; i < rCells.length; i++) {
        const idx = rCells[i];
        if (possible[idx] && Math.floor(idx / n) !== r) {
          possible[idx] = 0;
          eliminated += 1;
        }
      }
    }

    if (cands.length <= 4) {
      eliminated += eliminateCommonNeighbors(s, cands, 1, r);
    }
  }

  // 2c. Column confined to 1 region + King's shadow
  for (let c = 0; c < n; c++) {
    if (placedCol[c]) continue;
    const cands: number[] = [];
    let regMask = 0;
    for (let r = 0; r < n; r++) {
      const idx = r * n + c;
      if (!possible[idx]) continue;
      cands.push(idx);
      regMask |= 1 << regions[r][c];
    }
    if (cands.length === 0) continue;

    if ((regMask & (regMask - 1)) === 0) {
      const reg = 31 - Math.clz32(regMask);
      const rCells = regionCells[reg];
      for (let i = 0; i < rCells.length; i++) {
        const idx = rCells[i];
        if (possible[idx] && idx % n !== c) {
          possible[idx] = 0;
          eliminated += 1;
        }
      }
    }

    if (cands.length <= 4) {
      eliminated += eliminateCommonNeighbors(s, cands, 2, c);
    }
  }

  if (eliminated > 0) return eliminated;

  // 2d. Direct single-cell elimination: if placing (r,c) immediately leaves
  // another unplaced unit with zero candidates, (r,c) is impossible.
  for (let r = 0; r < n; r++) {
    if (placedRow[r]) continue;
    for (let c = 0; c < n; c++) {
      const idx = r * n + c;
      if (!possible[idx]) continue;
      const trial = cloneState(s);
      placeInState(trial, r, c);
      if (hasContradiction(trial)) {
        possible[idx] = 0;
        eliminated += 1;
        return eliminated;
      }
    }
  }

  return eliminated;
}

function eliminateCommonNeighbors(
  s: DeductiveState,
  cands: number[],
  unitKind: number,
  unitIdx: number
): number {
  const { n, regions, possible } = s;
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
  if (maxR - minR > 2 || maxC - minC > 2) return 0;

  let eliminated = 0;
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
        possible[idx] = 0;
        eliminated += 1;
      }
    }
  }
  return eliminated;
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

function applySubsetElimination(
  k: number,
  unitMasks: number[],
  unitIds: number[],
  onSubset: (chosenUnitMask: number, unionTargetMask: number) => number
): number {
  const m = unitIds.length;
  if (m < k) return 0;

  if (k === 2) {
    for (let i = 0; i < m; i++) {
      const mi = unitMasks[i];
      if (mi === 0 || bitCount(mi) > 2) continue;
      for (let j = i + 1; j < m; j++) {
        const mj = unitMasks[j];
        if (mj === 0 || bitCount(mj) > 2) continue;
        const union = mi | mj;
        if (bitCount(union) <= 2) {
          const elim = onSubset((1 << unitIds[i]) | (1 << unitIds[j]), union);
          if (elim > 0) return elim;
        }
      }
    }
  } else if (k === 3) {
    for (let i = 0; i < m; i++) {
      const mi = unitMasks[i];
      if (mi === 0 || bitCount(mi) > 3) continue;
      for (let j = i + 1; j < m; j++) {
        const mj = unitMasks[j];
        if (mj === 0 || bitCount(mj) > 3) continue;
        const uij = mi | mj;
        if (bitCount(uij) > 3) continue;
        for (let l = j + 1; l < m; l++) {
          const ml = unitMasks[l];
          if (ml === 0 || bitCount(ml) > 3) continue;
          const union = uij | ml;
          if (bitCount(union) <= 3) {
            const elim = onSubset(
              (1 << unitIds[i]) | (1 << unitIds[j]) | (1 << unitIds[l]),
              union
            );
            if (elim > 0) return elim;
          }
        }
      }
    }
  }

  return 0;
}

function applyTier3(s: DeductiveState): number {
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

  for (const k of [2, 3]) {
    // K regions confined to K rows
    let elim = applySubsetElimination(k, regRowMasks, regIds, (uMask, rowMask) => {
      let count = 0;
      for (let r = 0; r < n; r++) {
        if ((rowMask & (1 << r)) === 0) continue;
        for (let c = 0; c < n; c++) {
          const idx = r * n + c;
          if (possible[idx] && (uMask & (1 << regions[r][c])) === 0) {
            possible[idx] = 0;
            count += 1;
          }
        }
      }
      return count;
    });
    if (elim > 0) return elim;

    // K regions confined to K cols
    elim = applySubsetElimination(k, regColMasks, regIds, (uMask, colMask) => {
      let count = 0;
      for (let c = 0; c < n; c++) {
        if ((colMask & (1 << c)) === 0) continue;
        for (let r = 0; r < n; r++) {
          const idx = r * n + c;
          if (possible[idx] && (uMask & (1 << regions[r][c])) === 0) {
            possible[idx] = 0;
            count += 1;
          }
        }
      }
      return count;
    });
    if (elim > 0) return elim;

    // K rows confined to K regions
    elim = applySubsetElimination(k, rowRegMasks, rowIds, (uMask, regMask) => {
      let count = 0;
      for (let reg = 0; reg < n; reg++) {
        if ((regMask & (1 << reg)) === 0) continue;
        const cells = regionCells[reg];
        for (let i = 0; i < cells.length; i++) {
          const idx = cells[i];
          const r = Math.floor(idx / n);
          if (possible[idx] && (uMask & (1 << r)) === 0) {
            possible[idx] = 0;
            count += 1;
          }
        }
      }
      return count;
    });
    if (elim > 0) return elim;

    // K cols confined to K regions
    elim = applySubsetElimination(k, colRegMasks, colIds, (uMask, regMask) => {
      let count = 0;
      for (let reg = 0; reg < n; reg++) {
        if ((regMask & (1 << reg)) === 0) continue;
        const cells = regionCells[reg];
        for (let i = 0; i < cells.length; i++) {
          const idx = cells[i];
          const c = idx % n;
          if (possible[idx] && (uMask & (1 << c)) === 0) {
            possible[idx] = 0;
            count += 1;
          }
        }
      }
      return count;
    });
    if (elim > 0) return elim;

    // K rows confined to K cols
    elim = applySubsetElimination(k, rowColMasks, rowIds, (uMask, colMask) => {
      let count = 0;
      for (let c = 0; c < n; c++) {
        if ((colMask & (1 << c)) === 0) continue;
        for (let r = 0; r < n; r++) {
          const idx = r * n + c;
          if (possible[idx] && (uMask & (1 << r)) === 0) {
            possible[idx] = 0;
            count += 1;
          }
        }
      }
      return count;
    });
    if (elim > 0) return elim;

    // K cols confined to K rows
    elim = applySubsetElimination(k, colRowMasks, colIds, (uMask, rowMask) => {
      let count = 0;
      for (let r = 0; r < n; r++) {
        if ((rowMask & (1 << r)) === 0) continue;
        for (let c = 0; c < n; c++) {
          const idx = r * n + c;
          if (possible[idx] && (uMask & (1 << c)) === 0) {
            possible[idx] = 0;
            count += 1;
          }
        }
      }
      return count;
    });
    if (elim > 0) return elim;
  }

  return 0;
}

function propagateTier1And2(s: DeductiveState): boolean {
  while (s.placedCount < s.n) {
    if (applyTier1(s)) {
      if (hasContradiction(s)) return false;
      continue;
    }
    if (applyTier2(s) > 0) {
      if (hasContradiction(s)) return false;
      continue;
    }
    break;
  }
  return !hasContradiction(s);
}

function applyTier4(s: DeductiveState): number {
  const { n, possible, placedRow } = s;
  for (let r = 0; r < n; r++) {
    if (placedRow[r]) continue;
    for (let c = 0; c < n; c++) {
      const idx = r * n + c;
      if (!possible[idx]) continue;
      const trial = cloneState(s);
      placeInState(trial, r, c);
      if (!propagateTier1And2(trial)) {
        possible[idx] = 0;
        return 1;
      }
    }
  }
  return 0;
}

/**
 * Estimates human deductive difficulty tier (1..4) without guessing.
 */
export function analyzeLogicTier(regions: number[][]): LogicAnalysis {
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

  let maxTier = 0;
  let stepScore = 0;

  while (s.placedCount < n) {
    if (applyTier1(s)) {
      if (maxTier < 1) maxTier = 1;
      if (hasContradiction(s)) break;
      continue;
    }

    const t2 = applyTier2(s);
    if (t2 > 0) {
      if (maxTier < 2) maxTier = 2;
      stepScore += t2;
      if (hasContradiction(s)) break;
      continue;
    }

    const t3 = applyTier3(s);
    if (t3 > 0) {
      if (maxTier < 3) maxTier = 3;
      stepScore += t3 * 2;
      if (hasContradiction(s)) break;
      continue;
    }

    const t4 = applyTier4(s);
    if (t4 > 0) {
      if (maxTier < 4) maxTier = 4;
      stepScore += t4 * 4;
      if (hasContradiction(s)) break;
      continue;
    }

    break;
  }

  return {
    solvable: s.placedCount === n,
    maxTier: maxTier || 1,
    stepScore,
  };
}
