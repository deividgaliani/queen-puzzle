import { DIFFICULTY_CONFIGS, DIFFICULTY_ORDER } from '../engine/types';
import type { Difficulty } from '../engine/types';
import { formatTime } from '../utils/formatTime';

interface HeaderProps {
  difficulty: Difficulty;
  elapsedSeconds: number;
  isGenerating: boolean;
  onSelectDifficulty: (difficulty: Difficulty) => void;
}

export function Header({
  difficulty,
  elapsedSeconds,
  isGenerating,
  onSelectDifficulty,
}: HeaderProps) {
  return (
    <header className="game-header">
      <div className="header-top">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <rect x="2" y="2" width="9" height="9" rx="2.5" fill="#F4A6A6" stroke="#2D2622" strokeWidth="1.6" />
              <rect x="13" y="2" width="9" height="9" rx="2.5" fill="#9EC2F2" stroke="#2D2622" strokeWidth="1.6" />
              <rect x="2" y="13" width="9" height="9" rx="2.5" fill="#9CD9B3" stroke="#2D2622" strokeWidth="1.6" />
              <rect x="13" y="13" width="9" height="9" rx="2.5" fill="#F4E285" stroke="#2D2622" strokeWidth="1.6" />
              <circle cx="6.5" cy="6.5" r="2.7" fill="#221D1A" />
              <path d="M15.8 15.8L19.2 19.2M19.2 15.8L15.8 19.2" stroke="#26201D" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <h1 className="brand-title">Queen Puzzle</h1>
            <p className="brand-subtitle">Puzzle lógico de solução única</p>
          </div>
        </div>

        <div className="header-stats">
          <div className="timer-pill" aria-label={`Tempo decorrido: ${formatTime(elapsedSeconds)}`}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="13" r="8" />
              <path d="M12 9v4l2.5 2.5" />
              <path d="M9 2h6" />
            </svg>
            <span id="game-timer">{formatTime(elapsedSeconds)}</span>
          </div>
        </div>
      </div>

      <nav className="difficulty-bar" aria-label="Níveis de dificuldade">
        {DIFFICULTY_ORDER.map((id) => {
          const config = DIFFICULTY_CONFIGS[id];
          const isActive = difficulty === id;
          return (
            <button
              key={id}
              id={`difficulty-${id}`}
              type="button"
              className={`difficulty-btn${isActive ? ' is-active' : ''}`}
              aria-pressed={isActive}
              disabled={isGenerating && isActive}
              onClick={() => onSelectDifficulty(id)}
            >
              <span className="difficulty-label">{config.label}</span>
              <span className="difficulty-size">
                {config.size}×{config.size}
              </span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
