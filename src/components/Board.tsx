import { useRef } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import { getRegionColor } from '../engine/palette';
import { cloneMarks } from '../engine/rules';
import type { BoardEvaluation, CellMark, InputMode } from '../engine/types';

interface BoardProps {
  size: number;
  regions: number[][];
  marks: CellMark[][];
  evaluation: BoardEvaluation;
  inputMode: InputMode;
  showSymbols: boolean;
  highlightedRegion: number | null;
  isGenerating: boolean;
  isSolved: boolean;
  onMarksChange: (nextMarks: CellMark[][], snapshotBeforeGesture: CellMark[][]) => void;
}

type DragAction =
  | { kind: 'none' }
  | { kind: 'paintX' }
  | { kind: 'eraseX' }
  | { kind: 'pendingFromX'; startR: number; startC: number };

interface ActiveGesture {
  pointerId: number;
  snapshot: CellMark[][];
  working: CellMark[][];
  dirty: boolean;
  action: DragAction;
  visited: Set<string>;
}

const REGION_BORDER = '2.5px solid var(--border-region)';
const INNER_BORDER = '1px solid var(--border-cell)';

export function Board({
  size,
  regions,
  marks,
  evaluation,
  inputMode,
  showSymbols,
  highlightedRegion,
  isGenerating,
  isSolved,
  onMarksChange,
}: BoardProps) {
  const gestureRef = useRef<ActiveGesture | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  function commitGestureIfDirty() {
    const g = gestureRef.current;
    if (!g) return;
    if (g.dirty) {
      onMarksChange(cloneMarks(g.working), g.snapshot);
    }
    gestureRef.current = null;
  }

  function applyLiveMarks(g: ActiveGesture) {
    // Emit live update during gesture only when pushing on release; for smooth
    // immediate feedback we send updates directly and pass snapshot once when finished.
    // Wait: to keep Undo history clean at 1 entry per drag stroke, we track the
    // gesture snapshot in Board and pass it to parent; parent replaces latest if
    // same gesture or we update parent state cleanly via a single commit callback.
    onMarksChange(cloneMarks(g.working), g.snapshot);
  }

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    if (isGenerating || isSolved) return;
    if (e.button === 2) return; // handled by context menu

    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-row][data-col]');
    if (!target) return;

    const r = Number(target.dataset.row);
    const c = Number(target.dataset.col);
    if (Number.isNaN(r) || Number.isNaN(c)) return;

    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);

    const snapshot = cloneMarks(marks);
    const working = cloneMarks(marks);
    const current = working[r][c];
    const visited = new Set<string>([`${r},${c}`]);

    const g: ActiveGesture = {
      pointerId: e.pointerId,
      snapshot,
      working,
      dirty: false,
      action: { kind: 'none' },
      visited,
    };

    if (inputMode === 'cycle') {
      if (current === 'empty') {
        working[r][c] = 'x';
        g.dirty = true;
        g.action = { kind: 'paintX' };
        gestureRef.current = g;
        applyLiveMarks(g);
        return;
      }
      if (current === 'x') {
        g.action = { kind: 'pendingFromX', startR: r, startC: c };
        gestureRef.current = g;
        return;
      }
      // current === 'dot'
      working[r][c] = 'empty';
      g.dirty = true;
      g.action = { kind: 'none' };
      gestureRef.current = g;
      applyLiveMarks(g);
      return;
    }

    if (inputMode === 'x') {
      if (current === 'x') {
        working[r][c] = 'empty';
        g.dirty = true;
        g.action = { kind: 'eraseX' };
      } else {
        working[r][c] = 'x';
        g.dirty = true;
        g.action = { kind: 'paintX' };
      }
      gestureRef.current = g;
      applyLiveMarks(g);
      return;
    }

    // inputMode === 'dot'
    working[r][c] = current === 'dot' ? 'empty' : 'dot';
    g.dirty = true;
    g.action = { kind: 'none' };
    gestureRef.current = g;
    applyLiveMarks(g);
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    const g = gestureRef.current;
    if (!g || e.pointerId !== g.pointerId) return;
    if (g.action.kind === 'none') return;

    const el = document.elementFromPoint(e.clientX, e.clientY);
    const cell = el?.closest<HTMLElement>('[data-row][data-col]');
    if (!cell || !gridRef.current?.contains(cell)) return;

    const r = Number(cell.dataset.row);
    const c = Number(cell.dataset.col);
    if (Number.isNaN(r) || Number.isNaN(c)) return;

    const key = `${r},${c}`;
    if (g.visited.has(key)) return;
    g.visited.add(key);

    let mutated = false;

    if (g.action.kind === 'pendingFromX') {
      const { startR, startC } = g.action;
      if (g.working[startR][startC] === 'x') {
        g.working[startR][startC] = 'empty';
        g.dirty = true;
        mutated = true;
      }
      g.action = { kind: 'eraseX' };
    }

    if (g.action.kind === 'paintX') {
      // Never overwrite a placed bolinha while dragging to mark X
      if (g.working[r][c] === 'empty') {
        g.working[r][c] = 'x';
        g.dirty = true;
        mutated = true;
      }
    } else if (g.action.kind === 'eraseX') {
      if (g.working[r][c] === 'x') {
        g.working[r][c] = 'empty';
        g.dirty = true;
        mutated = true;
      }
    }

    if (mutated) {
      applyLiveMarks(g);
    }
  }

  function handlePointerEnd(e: PointerEvent<HTMLDivElement>) {
    const g = gestureRef.current;
    if (!g || e.pointerId !== g.pointerId) return;

    if (g.action.kind === 'pendingFromX') {
      const { startR, startC } = g.action;
      g.working[startR][startC] = 'dot';
      g.dirty = true;
      commitGestureIfDirty();
      return;
    }

    gestureRef.current = null;
  }

  function handleContextMenu(e: React.MouseEvent<HTMLDivElement>) {
    e.preventDefault();
    if (isGenerating || isSolved) return;
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-row][data-col]');
    if (!target) return;
    const r = Number(target.dataset.row);
    const c = Number(target.dataset.col);
    if (Number.isNaN(r) || Number.isNaN(c)) return;

    const snapshot = cloneMarks(marks);
    const next = cloneMarks(marks);
    next[r][c] = next[r][c] === 'dot' ? 'empty' : 'dot';
    onMarksChange(next, snapshot);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, r: number, c: number) {
    if (isGenerating) return;

    const key = e.key;
    let nextR = r;
    let nextC = c;
    if (key === 'ArrowUp') nextR = Math.max(0, r - 1);
    else if (key === 'ArrowDown') nextR = Math.min(size - 1, r + 1);
    else if (key === 'ArrowLeft') nextC = Math.max(0, c - 1);
    else if (key === 'ArrowRight') nextC = Math.min(size - 1, c + 1);

    if (nextR !== r || nextC !== c) {
      e.preventDefault();
      document.getElementById(`cell-${nextR}-${nextC}`)?.focus();
      return;
    }

    if (isSolved) return;

    const snapshot = cloneMarks(marks);
    const next = cloneMarks(marks);
    const cur = next[r][c];

    if (key === ' ' || key === 'Enter') {
      e.preventDefault();
      if (inputMode === 'cycle') {
        next[r][c] = cur === 'empty' ? 'x' : cur === 'x' ? 'dot' : 'empty';
      } else if (inputMode === 'x') {
        next[r][c] = cur === 'x' ? 'empty' : 'x';
      } else {
        next[r][c] = cur === 'dot' ? 'empty' : 'dot';
      }
      onMarksChange(next, snapshot);
    } else if (key === 'x' || key === 'X') {
      e.preventDefault();
      next[r][c] = cur === 'x' ? 'empty' : 'x';
      onMarksChange(next, snapshot);
    } else if (key === 'b' || key === 'B' || key === 'o' || key === 'O') {
      e.preventDefault();
      next[r][c] = cur === 'dot' ? 'empty' : 'dot';
      onMarksChange(next, snapshot);
    } else if (key === 'Backspace' || key === 'Delete') {
      e.preventDefault();
      if (cur !== 'empty') {
        next[r][c] = 'empty';
        onMarksChange(next, snapshot);
      }
    }
  }

  return (
    <div className="board-stage">
      <div
        className="board-frame"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onContextMenu={handleContextMenu}
      >
        <div
          id="game-board"
          ref={gridRef}
          className="board-grid"
          role="grid"
          aria-label={`Tabuleiro ${size} por ${size}`}
          style={{
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
        >
          {regions.map((row, r) =>
            row.map((regId, c) => {
              const color = getRegionColor(regId);
              const mark = marks[r]?.[c] ?? 'empty';
              const isConflictDot =
                mark === 'dot' && Boolean(evaluation.conflictCells[r]?.[c]);
              const isConflictArea =
                !isConflictDot &&
                (Boolean(evaluation.conflictRows[r]) ||
                  Boolean(evaluation.conflictCols[c]) ||
                  Boolean(evaluation.conflictRegions[regId]));
              const isDimmed =
                highlightedRegion !== null && highlightedRegion !== regId;
              const isRegionHighlighted = highlightedRegion === regId;

              const topDiff = r > 0 && regions[r - 1][c] !== regId;
              const bottomDiff = r < size - 1 && regions[r + 1][c] !== regId;
              const leftDiff = c > 0 && regions[r][c - 1] !== regId;
              const rightDiff = c < size - 1 && regions[r][c + 1] !== regId;

              const cellStyle: CSSProperties & { '--cell-bg': string } = {
                '--cell-bg': color.hex,
                borderTop: r === 0 ? '0' : topDiff ? REGION_BORDER : INNER_BORDER,
                borderBottom:
                  r === size - 1 ? '0' : bottomDiff ? REGION_BORDER : INNER_BORDER,
                borderLeft: c === 0 ? '0' : leftDiff ? REGION_BORDER : INNER_BORDER,
                borderRight:
                  c === size - 1 ? '0' : rightDiff ? REGION_BORDER : INNER_BORDER,
              };

              const markLabel =
                mark === 'dot' ? 'bolinha' : mark === 'x' ? 'X' : 'vazia';
              const conflictLabel = isConflictDot ? ', em conflito' : '';

              return (
                <button
                  key={`${r}-${c}`}
                  id={`cell-${r}-${c}`}
                  type="button"
                  data-row={r}
                  data-col={c}
                  className={`board-cell${isConflictDot ? ' cell--conflict-dot' : ''}${
                    isConflictArea ? ' cell--conflict-area' : ''
                  }${isDimmed ? ' is-dimmed' : ''}${
                    isRegionHighlighted ? ' is-region-highlighted' : ''
                  }`}
                  style={cellStyle}
                  tabIndex={r === 0 && c === 0 ? 0 : -1}
                  aria-label={`Linha ${r + 1}, coluna ${c + 1}, cor ${color.name}, ${markLabel}${conflictLabel}`}
                  onKeyDown={(e) => handleKeyDown(e, r, c)}
                >
                  {showSymbols && (
                    <span className="cell-symbol" aria-hidden="true">
                      {color.symbol}
                    </span>
                  )}

                  {mark === 'x' && (
                    <svg
                      className="cell-mark-x"
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5"
                        stroke="currentColor"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                    </svg>
                  )}

                  {mark === 'dot' && (
                    <span className="cell-mark-dot" aria-hidden="true" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {isGenerating && (
          <div className="board-loading-overlay" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" />
            <span>Gerando novo tabuleiro…</span>
          </div>
        )}
      </div>
    </div>
  );
}
