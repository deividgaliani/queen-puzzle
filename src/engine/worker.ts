import { generatePuzzle } from './generator';
import type { Difficulty, Puzzle } from './types';

export interface GenerateRequest {
  requestId: number;
  difficulty: Difficulty;
}

export interface GenerateResponse {
  requestId: number;
  puzzle: Puzzle;
}

self.addEventListener('message', (event: MessageEvent<GenerateRequest>) => {
  const { requestId, difficulty } = event.data;
  const puzzle = generatePuzzle(difficulty);
  const response: GenerateResponse = { requestId, puzzle };
  self.postMessage(response);
});
