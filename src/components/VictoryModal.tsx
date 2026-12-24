import { DIFFICULTY_CONFIGS, DIFFICULTY_ORDER } from '../engine/types';
import type { Difficulty } from '../engine/types';
import { formatTime } from '../utils/formatTime';

interface VictoryModalProps {
  difficulty: Difficulty;
  elapsedSeconds: number;
  moveCount: number;
  onPlayAgain: () => void;
  onNextDifficulty: (next: Difficulty) => void;
  onViewBoard: () => void;
}

export function VictoryModal({
  difficulty,
  elapsedSeconds,
  moveCount,
  onPlayAgain,
  onNextDifficulty,
  onViewBoard,
}: VictoryModalProps) {
  const currentConfig = DIFFICULTY_CONFIGS[difficulty];
  const currentIndex = DIFFICULTY_ORDER.indexOf(difficulty);
  const nextDifficultyId =
    currentIndex >= 0 && currentIndex < DIFFICULTY_ORDER.length - 1
      ? DIFFICULTY_ORDER[currentIndex + 1]
      : null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="victory-title">
      <div className="modal-card">
        <div className="victory-badge" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </div>

        <h2 id="victory-title" className="modal-title">
          Tabuleiro concluído!
        </h2>
        <p className="modal-subtitle">
          Todas as {currentConfig.size} bolinhas posicionadas sem conflitos.
        </p>

        <div className="victory-stats">
          <div className="stat-item">
            <span className="stat-label">Nível</span>
            <span className="stat-value">{currentConfig.label}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Tempo</span>
            <span className="stat-value">{formatTime(elapsedSeconds)}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Jogadas</span>
            <span className="stat-value">{moveCount}</span>
          </div>
        </div>

        <div className="modal-actions">
          <button
            id="btn-play-again"
            type="button"
            className="btn btn-primary"
            onClick={onPlayAgain}
          >
            Jogar novamente
          </button>

          <div className="modal-actions-row">
            {nextDifficultyId ? (
              <button
                id="btn-next-difficulty"
                type="button"
                className="btn btn-secondary"
                onClick={() => onNextDifficulty(nextDifficultyId)}
              >
                Ir para {DIFFICULTY_CONFIGS[nextDifficultyId].label}
              </button>
            ) : (
              <button
                id="btn-view-board"
                type="button"
                className="btn btn-secondary"
                onClick={onViewBoard}
                style={{ gridColumn: '1 / -1' }}
              >
                Ver tabuleiro
              </button>
            )}

            {nextDifficultyId && (
              <button
                id="btn-view-board"
                type="button"
                className="btn btn-secondary"
                onClick={onViewBoard}
              >
                Ver tabuleiro
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
