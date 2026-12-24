import { analyzeLogicTier, findSolutions } from './solver';
import { DIFFICULTY_CONFIGS } from './types';
import type { Difficulty, Puzzle } from './types';

const ORTHO_DIRS: readonly [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function cloneRegions(regions: number[][]): number[][] {
  return regions.map((row) => row.slice());
}

/**
 * Generates a valid Queens / non-touching permutation solution of length n.
 * Existence is guaranteed for all n >= 4.
 */
function generateValidSolution(n: number): number[] {
  const sol = Array<number>(n).fill(-1);
  const used = new Uint8Array(n);

  function backtrack(row: number): boolean {
    if (row === n) return true;
    const cols: number[] = [];
    for (let c = 0; c < n; c++) {
      if (used[c]) continue;
      if (row > 0 && Math.abs(c - sol[row - 1]) <= 1) continue;
      cols.push(c);
    }
    shuffle(cols);
    for (const c of cols) {
      sol[row] = c;
      used[c] = 1;
      if (backtrack(row + 1)) return true;
      used[c] = 0;
      sol[row] = -1;
    }
    return false;
  }

  backtrack(0);
  return sol;
}

/**
 * Multi-source weighted 4-connected flood fill starting from the n solution seeds.
 */
function createInitialRegions(
  n: number,
  sol: number[],
  difficulty: Difficulty
): number[][] {
  const regions: number[][] = Array.from({ length: n }, () =>
    Array<number>(n).fill(-1)
  );
  const sizes = Array<number>(n).fill(1);
  const frontiers: Array<Array<[number, number]>> = Array.from(
    { length: n },
    () => []
  );
  const weights = Array<number>(n).fill(1);

  const seedIndices = shuffle(Array.from({ length: n }, (_, i) => i));
  if (difficulty === 'facil') {
    for (let i = 0; i < n; i++) {
      weights[seedIndices[i]] = i < 3 ? 0.35 : 1.0 + Math.random() * 0.9;
    }
  } else if (difficulty === 'medio') {
    for (let i = 0; i < n; i++) {
      weights[seedIndices[i]] = i < 2 ? 0.5 : 0.9 + Math.random() * 0.8;
    }
  } else {
    for (let i = 0; i < n; i++) {
      weights[i] = 0.8 + Math.random() * 0.55;
    }
  }

  for (let r = 0; r < n; r++) {
    const c = sol[r];
    regions[r][c] = r;
    frontiers[r].push([r, c]);
  }

  let unassigned = n * n - n;
  const targetMin = DIFFICULTY_CONFIGS[difficulty].minRegionSize;

  while (unassigned > 0) {
    // Collect regions that still have at least one expandable neighbor.
    const candidates: Array<{ reg: number; score: number }> = [];
    for (let reg = 0; reg < n; reg++) {
      const f = frontiers[reg];
      // Prune frontier cells with no unassigned neighbors.
      for (let i = f.length - 1; i >= 0; i--) {
        const [cr, cc] = f[i];
        let hasEmpty = false;
        for (const [dr, dc] of ORTHO_DIRS) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n && regions[nr][nc] === -1) {
            hasEmpty = true;
            break;
          }
        }
        if (!hasEmpty) {
          f[i] = f[f.length - 1];
          f.pop();
        }
      }
      if (f.length > 0) {
        const boost = sizes[reg] < targetMin ? 3.2 : 1;
        // Favor smaller regions relative to their target weight for balanced shapes.
        const score = (weights[reg] * boost) / (0.6 + sizes[reg] * 0.55);
        candidates.push({ reg, score });
      }
    }

    if (candidates.length === 0) break;

    let total = 0;
    for (const item of candidates) total += item.score;
    let pick = Math.random() * total;
    let chosenReg = candidates[candidates.length - 1].reg;
    for (const item of candidates) {
      pick -= item.score;
      if (pick <= 0) {
        chosenReg = item.reg;
        break;
      }
    }

    const f = frontiers[chosenReg];
    const [baseR, baseC] = f[Math.floor(Math.random() * f.length)];
    const emptyNeighbors: Array<[number, number]> = [];
    for (const [dr, dc] of ORTHO_DIRS) {
      const nr = baseR + dr;
      const nc = baseC + dc;
      if (nr >= 0 && nr < n && nc >= 0 && nc < n && regions[nr][nc] === -1) {
        emptyNeighbors.push([nr, nc]);
      }
    }
    if (emptyNeighbors.length === 0) continue;

    const [tr, tc] =
      emptyNeighbors[Math.floor(Math.random() * emptyNeighbors.length)];
    regions[tr][tc] = chosenReg;
    sizes[chosenReg] += 1;
    frontiers[chosenReg].push([tr, tc]);
    unassigned -= 1;
  }

  return regions;
}

function getRegionSizes(regions: number[][]): number[] {
  const n = regions.length;
  const sizes = Array<number>(n).fill(0);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      sizes[regions[r][c]] += 1;
    }
  }
  return sizes;
}

/**
 * Checks whether removing (skipR, skipC) keeps `regId` strictly 4-connected
 * and leaves at least `minAllowedSize` cells.
 */
function isRegionConnectedWithout(
  regions: number[][],
  regId: number,
  skipR: number,
  skipC: number,
  minAllowedSize: number
): boolean {
  const n = regions.length;
  let total = 0;
  let startR = -1;
  let startC = -1;

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (regions[r][c] === regId && !(r === skipR && c === skipC)) {
        total += 1;
        if (startR === -1) {
          startR = r;
          startC = c;
        }
      }
    }
  }

  if (total < minAllowedSize || startR === -1) return false;

  const visited = new Uint8Array(n * n);
  const queue: number[] = [startR * n + startC];
  visited[startR * n + startC] = 1;
  let seen = 0;

  while (queue.length > 0) {
    const idx = queue.pop()!;
    seen += 1;
    const r = Math.floor(idx / n);
    const c = idx - r * n;
    for (const [dr, dc] of ORTHO_DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
      if (nr === skipR && nc === skipC) continue;
      if (regions[nr][nc] !== regId) continue;
      const nIdx = nr * n + nc;
      if (!visited[nIdx]) {
        visited[nIdx] = 1;
        queue.push(nIdx);
      }
    }
  }

  return seen === total;
}

function tryRandomBoundaryFlip(
  regions: number[][],
  sol: number[],
  minAllowedSize: number
): boolean {
  const n = regions.length;
  const cells: Array<[number, number]> = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (sol[r] === c) continue;
      cells.push([r, c]);
    }
  }
  shuffle(cells);

  for (const [r, c] of cells) {
    const oldReg = regions[r][c];
    const neighborRegs = new Set<number>();
    for (const [dr, dc] of ORTHO_DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < n && nc >= 0 && nc < n && regions[nr][nc] !== oldReg) {
        neighborRegs.add(regions[nr][nc]);
      }
    }
    if (neighborRegs.size === 0) continue;
    if (!isRegionConnectedWithout(regions, oldReg, r, c, minAllowedSize)) {
      continue;
    }
    const choices = Array.from(neighborRegs);
    regions[r][c] = choices[Math.floor(Math.random() * choices.length)];
    return true;
  }
  return false;
}

function solutionsEqual(a: number[], b: number[]): boolean {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Ensures any region that accidentally ended up with size 1 absorbs a valid
 * neighboring boundary cell when possible, keeping all regions 4-connected.
 */
function ensureMinSizeTwo(regions: number[][], sol: number[]): void {
  const n = regions.length;
  for (let pass = 0; pass < 3; pass++) {
    const sizes = getRegionSizes(regions);
    let fixed = true;
    for (let reg = 0; reg < n; reg++) {
      if (sizes[reg] >= 2) continue;
      fixed = false;
      const sr = reg;
      const sc = sol[reg];
      const dirs = shuffle(ORTHO_DIRS.slice());
      for (const [dr, dc] of dirs) {
        const nr = sr + dr;
        const nc = sc + dc;
        if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
        if (sol[nr] === nc) continue;
        const donor = regions[nr][nc];
        if (donor === reg) continue;
        if (isRegionConnectedWithout(regions, donor, nr, nc, 2)) {
          regions[nr][nc] = reg;
          sizes[reg] += 1;
          sizes[donor] -= 1;
          break;
        }
      }
    }
    if (fixed) break;
  }
}

/**
 * Iteratively eliminates alternative solutions by reassigning boundary cells
 * belonging to the competing solution while keeping `sol` valid and all regions
 * strictly 4-connected.
 */
function refineToUnique(
  regions: number[][],
  sol: number[],
  initialMinRegionSize: number
): boolean {
  const n = regions.length;
  const maxSteps = 90;

  ensureMinSizeTwo(regions, sol);

  for (let step = 0; step < maxSteps; step++) {
    const res = findSolutions(regions, 2, 60_000);
    if (!res.truncated && res.solutions.length === 1) {
      return true;
    }

    const minAllowed =
      step >= Math.floor(maxSteps / 2) ? 2 : initialMinRegionSize;

    const alt = res.solutions.find((candidate) => !solutionsEqual(candidate, sol));
    if (!alt) {
      // Truncated search or unexpected state: perturb topology slightly.
      tryRandomBoundaryFlip(regions, sol, minAllowed);
      continue;
    }

    const altCells: Array<[number, number]> = [];
    for (let r = 0; r < n; r++) {
      if (alt[r] !== sol[r]) {
        altCells.push([r, alt[r]]);
      }
    }
    shuffle(altCells);

    let changed = false;
    for (const [r, c] of altCells) {
      const oldReg = regions[r][c];
      const neighborRegs = new Set<number>();
      for (const [dr, dc] of ORTHO_DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (
          nr >= 0 &&
          nr < n &&
          nc >= 0 &&
          nc < n &&
          regions[nr][nc] !== oldReg
        ) {
          neighborRegs.add(regions[nr][nc]);
        }
      }
      if (neighborRegs.size === 0) continue;
      if (!isRegionConnectedWithout(regions, oldReg, r, c, minAllowed)) {
        continue;
      }

      const choices = shuffle(Array.from(neighborRegs));
      regions[r][c] = choices[0];
      changed = true;
      break;
    }

    if (!changed) {
      const f1 = tryRandomBoundaryFlip(regions, sol, minAllowed);
      if (f1 && minAllowed > 2) {
        tryRandomBoundaryFlip(regions, sol, minAllowed);
      }
    }
  }

  const finalCheck = findSolutions(regions, 2, 80_000);
  return !finalCheck.truncated && finalCheck.solutions.length === 1;
}

function shuffleColorIds(regions: number[][]): number[][] {
  const n = regions.length;
  const perm = shuffle(Array.from({ length: n }, (_, i) => i));
  return regions.map((row) => row.map((reg) => perm[reg]));
}

function makePuzzleId(difficulty: Difficulty): string {
  return `${difficulty}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

/**
 * Generates a guaranteed unique-solution puzzle calibrated for the requested
 * difficulty level. Every region is 4-connected and color IDs are shuffled.
 */
export function generatePuzzle(difficulty: Difficulty): Puzzle {
  const config = DIFFICULTY_CONFIGS[difficulty];
  const n = config.size;
  const startTime = performance.now();

  let bestRegions: number[][] | null = null;
  let bestSol: number[] | null = null;
  let bestTier = 1;
  let bestScore = -Infinity;

  // Hard ceiling ensures we always return a unique puzzle even on slow CPUs.
  const hardCeilingMs = Math.max(config.budgetMs * 4, 2400);

  while (true) {
    const sol = generateValidSolution(n);
    const regions = createInitialRegions(n, sol, difficulty);
    const isUnique = refineToUnique(regions, sol, config.minRegionSize);

    if (isUnique) {
      // Double-check every region has at least 2 cells.
      const sizes = getRegionSizes(regions);
      const minSize = Math.min(...sizes);
      const analysis = analyzeLogicTier(regions);

      const inTierRange =
        analysis.solvable &&
        analysis.maxTier >= config.targetMinTier &&
        analysis.maxTier <= config.targetMaxTier;

      const distFromRange =
        analysis.maxTier < config.targetMinTier
          ? config.targetMinTier - analysis.maxTier
          : analysis.maxTier > config.targetMaxTier
            ? analysis.maxTier - config.targetMaxTier
            : 0;

      let candidateScore = 100 - distFromRange * 30;
      if (analysis.solvable) candidateScore += 25;
      if (minSize >= config.minRegionSize) candidateScore += 15;
      else if (minSize >= 2) candidateScore += 5;
      else candidateScore -= 40;

      // Favor deeper deductive chains for higher levels.
      if (difficulty === 'extremo' || difficulty === 'dificil') {
        candidateScore += Math.min(analysis.stepScore, 40) * 0.4;
      } else if (difficulty === 'facil') {
        candidateScore -= Math.min(analysis.stepScore, 30) * 0.3;
      }

      if (candidateScore > bestScore && minSize >= 2) {
        bestScore = candidateScore;
        bestRegions = cloneRegions(regions);
        bestSol = sol.slice();
        bestTier = analysis.maxTier;
      } else if (bestRegions === null) {
        bestScore = candidateScore;
        bestRegions = cloneRegions(regions);
        bestSol = sol.slice();
        bestTier = analysis.maxTier;
      }

      if (inTierRange && minSize >= config.minRegionSize) {
        break;
      }
    }

    const elapsed = performance.now() - startTime;
    if (bestRegions !== null && elapsed >= config.budgetMs) {
      break;
    }
    if (elapsed >= hardCeilingMs && bestRegions !== null) {
      break;
    }
  }

  const shuffledRegions = shuffleColorIds(bestRegions!);
  const generationMs = Math.round(performance.now() - startTime);

  return {
    id: makePuzzleId(difficulty),
    difficulty,
    size: n,
    regions: shuffledRegions,
    solution: bestSol!,
    logicTier: bestTier,
    generationMs,
  };
}
