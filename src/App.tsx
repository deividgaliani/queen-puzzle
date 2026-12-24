import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Board } from './components/Board';
import { ColorStatusBar } from './components/ColorStatusBar';
import { ControlsBar } from './components/ControlsBar';
import { Header } from './components/Header';
import { RulesStrip } from './components/RulesStrip';
import { VictoryModal } from './components/VictoryModal';
import { generatePuzzle } from './engine/generator';
import { cloneMarks, createEmptyMarks, evaluateBoard } from './engine/rules';
import { DIFFICULTY_CONFIGS } from './engine/types';
import type { CellMark, Difficulty, InputMode, Puzzle } from './engine/types';
import type { GenerateRequest, GenerateResponse } from './engine/worker';

const INITIAL_DIFFICULTY: Difficulty = 'facil';

function hasAnyMark(marks: CellMark[][]): boolean {
  for (let r = 0; r < marks.length; r++) {
    for (let c = 0; c < marks[r].length; c++) {
      if (marks[r][c] !== 'empty') return true;
    }
  }
  return false;
}

export function App() {
  const [difficulty, setDifficulty] = useState<Difficulty>(INITIAL_DIFFICULTY);
  const [puzzle, setPuzzle] = useState<Puzzle>(() =>
    generatePuzzle(INITIAL_DIFFICULTY)
  );
  const [marks, setMarks] = useState<CellMark[][]>(() =>
    createEmptyMarks(DIFFICULTY_CONFIGS[INITIAL_DIFFICULTY].size)
  );
  const [history, setHistory] = useState<CellMark[][][]>([]);
  const [inputMode, setInputMode] = useState<InputMode>('cycle');
  const [showSymbols, setShowSymbols] = useState(false);
  const [highlightedRegion, setHighlightedRegion] = useState<number | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);
  const [moveCount, setMoveCount] = useState(0);
  const [showVictoryModal, setShowVictoryModal] = useState(false);

  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);
  const lastSnapshotRef = useRef<CellMark[][] | null>(null);

  const applyPuzzle = useCallback((nextPuzzle: Puzzle) => {
    setPuzzle(nextPuzzle);
    setDifficulty(nextPuzzle.difficulty);
    setMarks(createEmptyMarks(nextPuzzle.size));
    setHistory([]);
    setHighlightedRegion(null);
    setElapsedSeconds(0);
    setHasStarted(false);
    setMoveCount(0);
    setShowVictoryModal(false);
    setIsGenerating(false);
    lastSnapshotRef.current = null;
  }, []);

  useEffect(() => {
    if (typeof Worker === 'undefined') return;

    const worker = new Worker(
      new URL('./engine/worker.ts', import.meta.url),
      { type: 'module' }
    );
    workerRef.current = worker;

    const handleMessage = (event: MessageEvent<GenerateResponse>) => {
      if (event.data.requestId !== requestIdRef.current) return;
      applyPuzzle(event.data.puzzle);
    };

    const handleError = () => {
      setIsGenerating(false);
    };

    worker.addEventListener('message', handleMessage);
    worker.addEventListener('error', handleError);

    return () => {
      worker.removeEventListener('message', handleMessage);
      worker.removeEventListener('error', handleError);
      worker.terminate();
      workerRef.current = null;
    };
  }, [applyPuzzle]);

  const requestNewPuzzle = useCallback(
    (targetDifficulty: Difficulty) => {
      const nextId = requestIdRef.current + 1;
      requestIdRef.current = nextId;
      setDifficulty(targetDifficulty);
      setShowVictoryModal(false);

      const worker = workerRef.current;
      if (worker) {
        setIsGenerating(true);
        const msg: GenerateRequest = {
          requestId: nextId,
          difficulty: targetDifficulty,
        };
        worker.postMessage(msg);
      } else {
        const nextPuzzle = generatePuzzle(targetDifficulty);
        applyPuzzle(nextPuzzle);
      }
    },
    [applyPuzzle]
  );

  const evaluation = useMemo(
    () => evaluateBoard(puzzle.regions, marks),
    [puzzle.regions, marks]
  );

  const canClear = useMemo(() => hasAnyMark(marks), [marks]);

  // Timer starts on first user action and pauses automatically on victory.
  useEffect(() => {
    if (!hasStarted || evaluation.isSolved || isGenerating) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasStarted, evaluation.isSolved, isGenerating]);

  // Show victory modal after a short beat so the final bolinha lands cleanly.
  useEffect(() => {
    if (!evaluation.isSolved) return;
    const timer = window.setTimeout(() => {
      setShowVictoryModal(true);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [evaluation.isSolved]);

  const handleMarksChange = useCallback(
    (nextMarks: CellMark[][], snapshotBeforeGesture: CellMark[][]) => {
      if (!hasStarted) setHasStarted(true);
      if (lastSnapshotRef.current !== snapshotBeforeGesture) {
        lastSnapshotRef.current = snapshotBeforeGesture;
        setHistory((prev) => [...prev, snapshotBeforeGesture]);
        setMoveCount((prev) => prev + 1);
      }
      setMarks(nextMarks);
    },
    [hasStarted]
  );

  const handleUndo = useCallback(() => {
    lastSnapshotRef.current = null;
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const previousMarks = prev[prev.length - 1];
      setMarks(cloneMarks(previousMarks));
      return prev.slice(0, -1);
    });
  }, []);

  const handleClear = useCallback(() => {
    if (!hasAnyMark(marks)) return;
    lastSnapshotRef.current = null;
    setHistory((prev) => [...prev, cloneMarks(marks)]);
    setMarks(createEmptyMarks(puzzle.size));
    setMoveCount((prev) => prev + 1);
    setShowVictoryModal(false);
  }, [marks, puzzle.size]);

  // Global Ctrl+Z / Cmd+Z shortcut for Undo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo]);

  const statusText = evaluation.isSolved
    ? 'Perfeito! Você encontrou todas as bolinhas.'
    : evaluation.hasConflicts
      ? evaluation.violationMessages.join(' · ')
      : `Marque ${puzzle.size} bolinhas sem violar as regras.`;

  const statusClass = evaluation.isSolved
    ? 'status-bar is-solved'
    : evaluation.hasConflicts
      ? 'status-bar is-conflict'
      : 'status-bar';

  return (
    <main className="app-shell">
      <Header
        difficulty={difficulty}
        elapsedSeconds={elapsedSeconds}
        isGenerating={isGenerating}
        onSelectDifficulty={(nextDiff) => requestNewPuzzle(nextDiff)}
      />

      <section className="board-card" aria-label="Área do jogo">
        <ColorStatusBar
          size={puzzle.size}
          regionDotCounts={evaluation.regionDotCounts}
          conflictRegions={evaluation.conflictRegions}
          highlightedRegion={highlightedRegion}
          showSymbols={showSymbols}
          onHighlightRegion={setHighlightedRegion}
        />

        <div
          id="game-status"
          className={statusClass}
          role={evaluation.hasConflicts ? 'alert' : 'status'}
          aria-live="polite"
        >
          <div className="status-left">
            {evaluation.hasConflicts ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            ) : evaluation.isSolved ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            ) : null}
            <span className="status-text" title={statusText}>
              {statusText}
            </span>
          </div>
          <span className="status-count">
            {evaluation.dotCount}/{puzzle.size} ●
          </span>
        </div>

        <Board
          size={puzzle.size}
          regions={puzzle.regions}
          marks={marks}
          evaluation={evaluation}
          inputMode={inputMode}
          showSymbols={showSymbols}
          highlightedRegion={highlightedRegion}
          isGenerating={isGenerating}
          isSolved={evaluation.isSolved}
          onMarksChange={handleMarksChange}
        />

        <ControlsBar
          inputMode={inputMode}
          canUndo={history.length > 0}
          canClear={canClear}
          showSymbols={showSymbols}
          isGenerating={isGenerating}
          onChangeMode={setInputMode}
          onUndo={handleUndo}
          onClear={handleClear}
          onToggleSymbols={() => setShowSymbols((prev) => !prev)}
          onNewGame={() => requestNewPuzzle(difficulty)}
        />

        <p className="interaction-hint">
          Toque: Vazio → X → ● · Arraste para marcar vários X · Botão direito: ●
        </p>
      </section>

      <RulesStrip />

      {showVictoryModal && evaluation.isSolved && (
        <VictoryModal
          difficulty={difficulty}
          elapsedSeconds={elapsedSeconds}
          moveCount={moveCount}
          onPlayAgain={() => requestNewPuzzle(difficulty)}
          onNextDifficulty={(next) => requestNewPuzzle(next)}
          onViewBoard={() => setShowVictoryModal(false)}
        />
      )}
    </main>
  );
}

export default App;
