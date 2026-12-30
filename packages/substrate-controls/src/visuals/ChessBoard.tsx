import clsx from 'clsx';
import styles from './ChessBoard.module.css';

const PIECE_GLYPH: Record<string, string> = {
  K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙',
  k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function parseFenBoard(fen: string): (string | null)[][] {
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

export interface ChessBoardProps {
  fen: string;
  flipped?: boolean;
  selectedSquare?: string | null;
  onSquareClick?: (square: string) => void;
}

/** Reusable Chess Board shared by Game Character Sheets and Laplace Chess (CHESS-2). */
export function ChessBoard({ fen, flipped = false, selectedSquare, onSquareClick }: ChessBoardProps) {
  const board = parseFenBoard(fen);
  const rankIndices = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const fileIndices = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  return (
    <div className={styles.boardWrap}>
      <div className={styles.board} role="grid" aria-label="Chess board">
        {rankIndices.map((r, ri) =>
          fileIndices.map((f, fi) => {
            const sq = `${FILES[f]}${8 - r}`;
            const piece = board[r]?.[f] ?? null;
            const isLight = (r + f) % 2 === 0;
            return (
              <button
                key={sq}
                type="button"
                aria-label={`${sq}${piece ? ` ${piece}` : ''}`}
                className={clsx(styles.sq, isLight ? styles.light : styles.dark, selectedSquare === sq && styles.selected)}
                onClick={() => onSquareClick?.(sq)}
              >
                {fi === 0 && <span className={styles.coordRank}>{8 - r}</span>}
                {ri === 7 && <span className={styles.coordFile}>{FILES[f]}</span>}
                {piece ? PIECE_GLYPH[piece] ?? piece : ''}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
