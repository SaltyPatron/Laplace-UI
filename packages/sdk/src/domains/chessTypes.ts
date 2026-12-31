export * from './chessAuditTypes.js';

export interface ChessRecord {
  games: number;
  wins: number;
  draws: number;
  losses: number;
  unscored?: number;
  score?: number | null;
}

export interface ChessFideProfile {
  id: string;
  name?: string | null;
  title?: string | null;
  federation?: string | null;
  sex?: string | null;
  flag?: string | null;
  birth_year?: number | null;
  standard?: number | null;
  rapid?: number | null;
  blitz?: number | null;
}

export interface ChessPlayerAlias {
  name?: string;
  handle?: string;
  kind: 'fide' | 'chesscom' | 'lichess';
  games?: number;
}

export interface ChessPlayerSummary {
  name: string;
  games: number;
  games_complete?: boolean;
  wins?: number;
  draws?: number;
  losses?: number;
  fide_id?: string | null;
  title?: string | null;
  rating?: number | null;
}

export interface FideLeaderEntry {
  rank?: number;
  fide_id: string;
  name: string;
  title?: string | null;
  federation?: string | null;
  standard?: number | null;
  rapid?: number | null;
  blitz?: number | null;
  birth_year?: number | null;
  chesscom?: string | null;
  lichess?: string | null;
}

export interface ChessGameSummary {
  id: string;
  line?: string | null;
  white: string | null;
  black: string | null;
  result?: string | null;
  date?: string | null;
  event?: string | null;
  eco?: string | null;
  movetext?: string | null;
  as_white?: boolean;
  opponent?: string | null;
  outcome?: number | null;
}

export interface ChessPlyRow {
  ply: number;
  san: string;
  uci: string;
  fen: string;
  white_moved: boolean;
  position?: string;
  clock?: string | null;
}

export interface ChessGameDetail extends ChessGameSummary {
  complete?: boolean;
  start_fen?: string | null;
  tags?: { name: string; value: string | null }[] | Record<string, string>;
  plies: ChessPlyRow[];
}

export interface ChessPlayerDetail {
  name: string;
  overall: ChessRecord;
  as_white?: ChessRecord;
  as_black?: ChessRecord;
  peak_rating?: number | null;
  ratings?: { rating: number; games: number }[];
  opponents_total?: number;
  opponents?: (ChessRecord & { name: string })[];
  fide?: ChessFideProfile | null;
  aliases?: ChessPlayerAlias[];
  total?: number;
  offset: number;
  games: ChessGameSummary[];
}

export interface LegalMoveScore {
  uci: string;
  san?: string;
  effMu: number;
  rd?: number;
  witnesses?: number;
  rated?: boolean;
}

export interface PositionEval {
  whiteScoreCp: number;
  depth: number;
  nodes: number;
  substrate?: boolean;
  terminal?: boolean;
  status?: string;
}

export interface PlayBestMove {
  uci: string | null;
  fen: string;
  effMu?: number;
  rated?: boolean;
  terminal: boolean;
  status: string;
  scoreCp: number;
  depth: number;
  nodes: number;
  pv?: string[];
  motifs?: string[];
}

export interface PlayMoveResult {
  fen: string;
  terminal: boolean;
  status: string;
  legal: boolean;
  ply: number;
  motifs?: string[];
}

export interface OpeningLine {
  line: string | null;
  name: string | null;
  eco: string | null;
  plies: number | null;
  system?: boolean;
  standing?: { rating: number; deviation: number } | null;
}

export interface PositionOpeningsResponse {
  position: string;
  openings: OpeningLine[];
  games: number;
  book_lines?: number;
}

export interface TablebaseResponse {
  position: string;
  wdl: string | null;
  dtz: number | null;
  moves: { san: string; position: string; wdl: string | null; dtz: number | null }[];
}

export interface ChessTrainStatus {
  running: boolean;
  gamesPlayed?: number;
  targetGames?: number;
  whiteWins?: number;
  blackWins?: number;
  draws?: number;
  lastError?: string | null;
  [key: string]: unknown;
}
