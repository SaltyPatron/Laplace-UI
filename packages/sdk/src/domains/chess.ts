import { defaultClient, type LaplaceClient, type RequestOptions } from '../client.js';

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
  white: string;
  black: string;
  result?: string | null;
  date?: string | null;
  event?: string | null;
  eco?: string | null;
}

export interface ChessGameDetail extends ChessGameSummary {
  movetext?: string | null;
  complete?: boolean;
  line?: string | null;
  tags?: Record<string, string>;
  plies: { ply: number; san: string; uci?: string; fen: string; white_moved: boolean }[];
}

export interface ChessPlayerDetail {
  name: string;
  overall: { games: number; wins: number; draws: number; losses: number };
  fide?: { id: string; name?: string; title?: string; federation?: string; standard?: number; rapid?: number; blitz?: number } | null;
  aliases?: { kind: 'chesscom' | 'lichess' | 'fide'; handle: string; games?: number }[];
  games: ChessGameSummary[];
  offset: number;
}

export class ChessApi {
  constructor(private readonly client: LaplaceClient = defaultClient) {}

  searchPlayers(query: string, limit = 50, offset = 0, opts?: RequestOptions) {
    const qs = new URLSearchParams({ search: query, limit: String(limit), offset: String(offset) });
    return this.client.getJson<{ players: ChessPlayerSummary[]; total?: number | null; truncated?: boolean }>(
      `/chess/db/players?${qs}`,
      opts,
    );
  }

  fideLeaders(params: { cohort?: string; title?: string; limit?: number } = {}, opts?: RequestOptions) {
    const qs = new URLSearchParams();
    if (params.cohort) qs.set('cohort', params.cohort);
    if (params.title) qs.set('title', params.title);
    if (params.limit != null) qs.set('limit', String(params.limit));
    return this.client.getJson<{ cohort: string; title?: string | null; items: FideLeaderEntry[] }>(
      `/chess/db/fide/leaders?${qs}`,
      opts,
    );
  }

  fideSearch(query: string, limit = 25, opts?: RequestOptions) {
    const qs = new URLSearchParams({ q: query, limit: String(limit) });
    return this.client.getJson<{ query: string; items: FideLeaderEntry[] }>(
      `/chess/db/fide/search?${qs}`,
      opts,
    );
  }

  player(name: string, limit = 25, offset = 0, opts?: RequestOptions) {
    const qs = new URLSearchParams({ name, limit: String(limit), offset: String(offset) });
    return this.client.getJson<ChessPlayerDetail>(`/chess/db/player?${qs}`, opts);
  }

  playerAudit(name: string, opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>(
      `/chess/db/player/audit?name=${encodeURIComponent(name)}`,
      { timeoutMs: 90_000, ...opts },
    );
  }

  game(idHex: string, opts?: RequestOptions) {
    return this.client.getJson<ChessGameDetail>(`/chess/db/game?id=${encodeURIComponent(idHex)}`, opts);
  }

  position(fen: string, opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>(`/chess/db/position?fen=${encodeURIComponent(fen)}`, opts);
  }

  tablebase(fen: string, opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>(`/chess/db/tablebase?fen=${encodeURIComponent(fen)}`, opts);
  }

  explorePosition(fen: string, limit = 12, opts?: RequestOptions) {
    return this.client.postJson<{
      fen?: string;
      moves?: { uci?: string; san?: string; games?: number; rating?: number; win_rate?: number; eff_mu?: number; effMu?: number; rd?: number; witnesses?: number }[];
      candidates?: { uci?: string; san?: string; games?: number; rating?: number; win_rate?: number; eff_mu?: number; effMu?: number; rd?: number; witnesses?: number }[];
    }>('/chess/explore', { fen, limit }, opts);
  }

  evalPosition(fen: string, depth = 3, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/chess/eval', { fen, depth, substrate: true }, opts);
  }

  startPlay(payload: { color?: 'white' | 'black'; firmware?: string } = {}, opts?: RequestOptions) {
    return this.client.postJson<{ session_id: string; fen: string; legal_moves?: string[] }>('/chess/play/start', payload, opts);
  }

  playMove(sessionId: string, uci: string, opts?: RequestOptions) {
    return this.client.postJson<{ fen: string; san?: string; status?: string; legal_moves?: string[] }>(
      '/chess/play/move',
      { session_id: sessionId, move: uci },
      opts,
    );
  }

  playBestMove(sessionId: string, opts?: RequestOptions) {
    return this.client.postJson<{ move?: string; san?: string; fen: string; eval?: unknown }>(
      '/chess/play/bestmove',
      { session_id: sessionId },
      opts,
    );
  }

  labCatalog(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/chess/lab/catalog', opts);
  }

  labJobs(opts?: RequestOptions) {
    return this.client.getJson<{ jobs?: Record<string, unknown>[] }>('/chess/lab/jobs', opts);
  }

  labStart(payload: Record<string, unknown>, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/chess/lab/start', payload, opts);
  }

  lichessControl(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/chess/lichess/control', opts);
  }
}

export const chessApi = new ChessApi();
