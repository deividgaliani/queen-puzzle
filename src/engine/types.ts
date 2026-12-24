export type Difficulty = 'facil' | 'medio' | 'dificil' | 'extremo';

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  size: number;
  minRegionSize: number;
  targetMinTier: number;
  targetMaxTier: number;
  budgetMs: number;
}

export const DIFFICULTY_ORDER: readonly Difficulty[] = [
  'facil',
  'medio',
  'dificil',
  'extremo',
] as const;

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  facil: {
    id: 'facil',
    label: 'Fácil',
    size: 6,
    minRegionSize: 2,
    targetMinTier: 1,
    targetMaxTier: 1,
    budgetMs: 180,
  },
  medio: {
    id: 'medio',
    label: 'Médio',
    size: 8,
    minRegionSize: 2,
    targetMinTier: 2,
    targetMaxTier: 2,
    budgetMs: 260,
  },
  dificil: {
    id: 'dificil',
    label: 'Difícil',
    size: 10,
    minRegionSize: 3,
    targetMinTier: 3,
    targetMaxTier: 3,
    budgetMs: 450,
  },
  extremo: {
    id: 'extremo',
    label: 'Extremo',
    size: 11,
    minRegionSize: 3,
    targetMinTier: 3,
    targetMaxTier: 4,
    budgetMs: 650,
  },
};

export type CellMark = 'empty' | 'x' | 'dot';

export type InputMode = 'cycle' | 'x' | 'dot';

export interface Puzzle {
  id: string;
  difficulty: Difficulty;
  size: number;
  regions: number[][];
  solution: number[];
  logicTier: number;
  generationMs: number;
}

export type ConflictKind = 'row' | 'col' | 'region' | 'touch';

export interface BoardEvaluation {
  dotCount: number;
  regionDotCounts: number[];
  conflictCells: boolean[][];
  conflictRows: boolean[];
  conflictCols: boolean[];
  conflictRegions: boolean[];
  touchingPairs: Array<[[number, number], [number, number]]>;
  activeViolations: ConflictKind[];
  violationMessages: string[];
  hasConflicts: boolean;
  isSolved: boolean;
}
