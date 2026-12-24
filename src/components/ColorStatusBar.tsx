import { getRegionColor } from '../engine/palette';

interface ColorStatusBarProps {
  size: number;
  regionDotCounts: number[];
  conflictRegions: boolean[];
  highlightedRegion: number | null;
  showSymbols: boolean;
  onHighlightRegion: (regionId: number | null) => void;
}

export function ColorStatusBar({
  size,
  regionDotCounts,
  conflictRegions,
  highlightedRegion,
  showSymbols,
  onHighlightRegion,
}: ColorStatusBarProps) {
  return (
    <div className="color-status-bar" role="group" aria-label="Status por cor">
      {Array.from({ length: size }, (_, regId) => {
        const color = getRegionColor(regId);
        const count = regionDotCounts[regId] ?? 0;
        const isConflict = Boolean(conflictRegions[regId]);
        const isSolved = count === 1 && !isConflict;
        const isHighlighted = highlightedRegion === regId;

        const stateLabel = isConflict
          ? `conflito (${count} bolinhas)`
          : isSolved
            ? '1 bolinha marcada'
            : 'sem bolinha';

        return (
          <button
            key={regId}
            type="button"
            className={`color-chip${isSolved ? ' is-solved' : ''}${
              isConflict ? ' is-conflict' : ''
            }${isHighlighted ? ' is-highlighted' : ''}`}
            style={{ backgroundColor: color.hex }}
            aria-label={`${color.name}: ${stateLabel}`}
            aria-pressed={isHighlighted}
            title={`${color.name} — ${stateLabel}`}
            onMouseEnter={() => onHighlightRegion(regId)}
            onMouseLeave={() => onHighlightRegion(null)}
            onFocus={() => onHighlightRegion(regId)}
            onBlur={() => onHighlightRegion(null)}
            onClick={() =>
              onHighlightRegion(isHighlighted ? null : regId)
            }
          >
            {isConflict ? (
              <span className="color-chip-conflict-mark" aria-hidden="true">
                !
              </span>
            ) : isSolved ? (
              <span className="color-chip-dot" aria-hidden="true" />
            ) : showSymbols ? (
              <span className="color-chip-symbol" aria-hidden="true">
                {color.symbol}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
