import type { InputMode } from '../engine/types';

interface ControlsBarProps {
  inputMode: InputMode;
  canUndo: boolean;
  canClear: boolean;
  showSymbols: boolean;
  isGenerating: boolean;
  onChangeMode: (mode: InputMode) => void;
  onUndo: () => void;
  onClear: () => void;
  onToggleSymbols: () => void;
  onNewGame: () => void;
}

export function ControlsBar({
  inputMode,
  canUndo,
  canClear,
  showSymbols,
  isGenerating,
  onChangeMode,
  onUndo,
  onClear,
  onToggleSymbols,
  onNewGame,
}: ControlsBarProps) {
  return (
    <div className="controls-bar">
      <div className="mode-segmented" role="radiogroup" aria-label="Modo de marcação">
        <button
          id="mode-cycle"
          type="button"
          role="radio"
          aria-checked={inputMode === 'cycle'}
          className={`mode-btn${inputMode === 'cycle' ? ' is-active' : ''}`}
          onClick={() => onChangeMode('cycle')}
        >
          Alternar
        </button>
        <button
          id="mode-x"
          type="button"
          role="radio"
          aria-checked={inputMode === 'x'}
          className={`mode-btn${inputMode === 'x' ? ' is-active' : ''}`}
          onClick={() => onChangeMode('x')}
        >
          <span aria-hidden="true">✕</span> X
        </button>
        <button
          id="mode-dot"
          type="button"
          role="radio"
          aria-checked={inputMode === 'dot'}
          className={`mode-btn${inputMode === 'dot' ? ' is-active' : ''}`}
          onClick={() => onChangeMode('dot')}
        >
          <span className="mode-dot-icon" aria-hidden="true" /> Bolinha
        </button>
      </div>

      <div className="action-group">
        <button
          id="btn-undo"
          type="button"
          className="btn btn-secondary"
          disabled={!canUndo || isGenerating}
          onClick={onUndo}
          title="Desfazer última ação (Ctrl+Z)"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 14L4 9l5-5" />
            <path d="M4 9h11a5 5 0 0 1 0 10h-2" />
          </svg>
          Desfazer
        </button>

        <button
          id="btn-clear"
          type="button"
          className="btn btn-secondary"
          disabled={!canClear || isGenerating}
          onClick={onClear}
          title="Limpar todas as marcações"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 6h18" />
            <path d="M8 6V4h8v2" />
            <path d="M6 6l1 14h10l1-14" />
          </svg>
          Limpar
        </button>

        <button
          id="btn-symbols"
          type="button"
          className={`btn btn-secondary${showSymbols ? ' is-active' : ''}`}
          aria-pressed={showSymbols}
          onClick={onToggleSymbols}
          title="Exibir letras nas regiões para facilitar a distinção de cores"
        >
          Símbolos
        </button>

        <button
          id="btn-new-game"
          type="button"
          className="btn btn-primary"
          disabled={isGenerating}
          onClick={onNewGame}
        >
          {isGenerating ? (
            <>
              <span className="btn-spinner" aria-hidden="true" />
              Gerando…
            </>
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <path d="M21 3v6h-6" />
              </svg>
              Novo jogo
            </>
          )}
        </button>
      </div>
    </div>
  );
}
