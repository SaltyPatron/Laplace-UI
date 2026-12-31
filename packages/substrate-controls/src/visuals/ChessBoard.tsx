import { useState, type CSSProperties, type PointerEvent } from 'react';
import clsx from 'clsx';
import styles from './ChessBoard.module.css';

const PIECE_GLYPH: Record<string, string> = {
  K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙',
  k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function parseFenBoard(fen: string): (string | null)[][] {
  const placement = (fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR').split(' ')[0] ?? '';
  return placement.split('/').slice(0, 8).map((row) => {
    const cells: (string | null)[] = [];
    for (const ch of row) {
      if (ch >= '1' && ch <= '8') {
        for (let i = 0; i < Number(ch); i++) cells.push(null);
      } else {
        cells.push(ch);
      }
    }
    while (cells.length < 8) cells.push(null);
    return cells.slice(0, 8);
  });
}

export function whiteToMove(fen: string): boolean {
  return (fen.split(' ')[1] ?? 'w') === 'w';
}

export interface BoardArrow {
  from: string;
  to: string;
  kind?: 'user' | 'hint';
}

export interface ChessBoardProps {
  fen: string;
  flipped?: boolean;
  selectedSquare?: string | null;
  legalTargets?: readonly string[];
  lastMove?: string | null;
  hintMove?: string | null;
  checkedKing?: 'K' | 'k' | null;
  matedKing?: 'K' | 'k' | null;
  evalFrac?: number | null;
  evalLabel?: string | null;
  evalDetail?: string | null;
  readOnly?: boolean;
  onSquareClick?: (square: string) => void;
  onMoveAttempt?: (from: string, to: string) => void;
}

function sqCenter(sq: string, flipped: boolean): { x: number; y: number } | null {
  const fi = FILES.indexOf(sq[0] ?? '');
  const rank = Number(sq[1]);
  if (fi < 0 || !Number.isFinite(rank) || rank < 1 || rank > 8) return null;
  const col = flipped ? 7 - fi : fi;
  const row = flipped ? rank - 1 : 8 - rank;
  return { x: (col + 0.5) * 12.5, y: (row + 0.5) * 12.5 };
}

/**
 * Interactive Chess Instrument shared by Laplace Chess (Play, Game Replay) and Game Character Sheets.
 * Supports click-to-move, drag-and-drop, legal target dots/capture rings, right-click marks & arrows,
 * check/mate indicators, and an integrated centipawn evaluation bar.
 */
export function ChessBoard({
  fen,
  flipped = false,
  selectedSquare = null,
  legalTargets = [],
  lastMove = null,
  hintMove = null,
  checkedKing = null,
  matedKing = null,
  evalFrac = null,
  evalLabel = null,
  evalDetail = null,
  readOnly = false,
  onSquareClick,
  onMoveAttempt,
}: ChessBoardProps) {
  const [dragFrom, setDragFrom] = useState<string | null>(null);
  const [marks, setMarks] = useState<Set<string>>(() => new Set());
  const [userArrows, setUserArrows] = useState<BoardArrow[]>([]);
  const [rightDragFrom, setRightDragFrom] = useState<string | null>(null);

  const board = parseFenBoard(fen);
  const rankIndices = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const fileIndices = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const legalSet = new Set(legalTargets);
  const lastFrom = lastMove && lastMove.length >= 4 ? lastMove.slice(0, 2) : null;
  const lastTo = lastMove && lastMove.length >= 4 ? lastMove.slice(2, 4) : null;
  const hintFrom = hintMove && hintMove.length >= 4 ? hintMove.slice(0, 2) : null;
  const hintTo = hintMove && hintMove.length >= 4 ? hintMove.slice(2, 4) : null;

  const allArrows: BoardArrow[] = [
    ...userArrows,
    ...(hintFrom && hintTo ? [{ from: hintFrom, to: hintTo, kind: 'hint' as const }] : []),
  ];

  function handlePointerDown(e: PointerEvent<HTMLButtonElement>, sq: string, piece: string | null) {
    if (e.button === 2) {
      setRightDragFrom(sq);
      return;
    }
    if (e.button !== 0) return;
    if (marks.size > 0) setMarks(new Set());
    if (userArrows.length > 0) setUserArrows([]);
    if (!readOnly && piece) setDragFrom(sq);
  }

  function handlePointerUp(e: PointerEvent<HTMLButtonElement>, sq: string) {
    if (e.button === 2) {
      const from = rightDragFrom;
      setRightDragFrom(null);
      if (!from) return;
      if (from === sq) {
        setMarks((prev) => {
          const next = new Set(prev);
          if (next.has(sq)) next.delete(sq);
          else next.add(sq);
          return next;
        });
      } else {
        setUserArrows((prev) => [...prev, { from, to: sq, kind: 'user' }]);
      }
      return;
    }
    if (e.button === 0 && dragFrom && dragFrom !== sq && !readOnly) {
      onMoveAttempt?.(dragFrom, sq);
    }
    setDragFrom(null);
  }

  const clampedEval = evalFrac != null ? Math.max(0.03, Math.min(0.97, evalFrac)) : null;

  return (
    <div className={styles.stage}>
      {clampedEval != null && (
        <div
          className={styles.evalBar}
          role="meter"
          aria-label={evalDetail ?? 'Position evaluation'}
          aria-valuenow={Math.round(clampedEval * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          title={evalDetail ?? undefined}
        >
          <div
            className={styles.evalWhite}
            style={{ '--eval-pct': `${(clampedEval * 100).toFixed(1)}%` } as CSSProperties}
          />
          {evalLabel && <span className={styles.evalText}>{evalLabel}</span>}
        </div>
      )}

      <div
        className={styles.boardWrap}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className={styles.board} role="grid" aria-label="Chess board">
          {rankIndices.map((r, ri) =>
            fileIndices.map((f, fi) => {
              const sq = `${FILES[f]}${8 - r}`;
              const piece = board[r]?.[f] ?? null;
              const isLight = (r + f) % 2 === 0;
              const isWhitePiece = piece ? piece === piece.toUpperCase() : false;
              const isTarget = legalSet.has(sq);
              const isLast = sq === lastFrom || sq === lastTo;
              const isCheck = piece != null && (piece === checkedKing || piece === matedKing);

              return (
                <button
                  key={sq}
                  type="button"
                  aria-label={`${sq}${piece ? ` ${piece}` : ''}`}
                  className={clsx(
                    styles.sq,
                    isLight ? styles.light : styles.dark,
                    selectedSquare === sq && styles.selected,
                    isLast && styles.lastMove,
                    marks.has(sq) && styles.marked,
                    isCheck && styles.inCheck,
                  )}
                  onPointerDown={(e) => handlePointerDown(e, sq, piece)}
                  onPointerUp={(e) => handlePointerUp(e, sq)}
                  onClick={() => onSquareClick?.(sq)}
                >
                  {fi === 0 && <span className={styles.coordRank}>{8 - r}</span>}
                  {ri === 7 && <span className={styles.coordFile}>{FILES[f]}</span>}
                  {isTarget && (
                    <span
                      className={piece ? styles.captureRing : styles.moveDot}
                      aria-hidden="true"
                    />
                  )}
                  {piece && (
                    <span className={clsx(styles.piece, isWhitePiece ? styles.pieceWhite : styles.pieceBlack)}>
                      {PIECE_GLYPH[piece] ?? piece}
                    </span>
                  )}
                </button>
              );
            }),
          )}
        </div>

        {allArrows.length > 0 && (
          <svg className={styles.arrowLayer} viewBox="0 0 100 100" aria-hidden="true">
            <defs>
              <marker id="lp-arrow-user" markerWidth="4" markerHeight="4" refX="2.5" refY="2" orient="auto">
                <path d="M0,0 L4,2 L0,4 Z" className={styles.arrowHeadUser} />
              </marker>
              <marker id="lp-arrow-hint" markerWidth="4" markerHeight="4" refX="2.5" refY="2" orient="auto">
                <path d="M0,0 L4,2 L0,4 Z" className={styles.arrowHeadHint} />
              </marker>
            </defs>
            {allArrows.map((a, idx) => {
              const c1 = sqCenter(a.from, flipped);
              const c2 = sqCenter(a.to, flipped);
              if (!c1 || !c2) return null;
              return (
                <line
                  key={`${a.from}-${a.to}-${idx}`}
                  x1={c1.x}
                  y1={c1.y}
                  x2={c2.x}
                  y2={c2.y}
                  className={a.kind === 'hint' ? styles.arrowHint : styles.arrowUser}
                  markerEnd={a.kind === 'hint' ? 'url(#lp-arrow-hint)' : 'url(#lp-arrow-user)'}
                />
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}
