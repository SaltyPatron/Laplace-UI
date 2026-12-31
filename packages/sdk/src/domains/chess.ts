import { defaultClient, type LaplaceClient, type RequestOptions } from '../client.js';
import type {
  ChessGameAuditResponse,
  ChessGameDetail,
  ChessGameSummary,
  ChessPlayerAuditResponse,
  ChessPlayerDetail,
  ChessPlayerSummary,
  ChessTrainStatus,
  FideLeaderEntry,
  LegalMoveScore,
  PlayBestMove,
  PlayMoveResult,
  PositionEval,
  PositionOpeningsResponse,
  TablebaseResponse,
} from './chessTypes.js';

export * from './chessTypes.js';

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
    return this.client.getJson<{ query: string; items: FideLeaderEntry[] }>(`/chess/db/fide/search?${qs}`, opts);
  }

  player(name: string, limit = 25, offset = 0, opts?: RequestOptions) {
    const qs = new URLSearchParams({ name, limit: String(limit), offset: String(offset) });
    return this.client.getJson<ChessPlayerDetail>(`/chess/db/player?${qs}`, opts);
  }

  playerAudit(name: string, limit = 60, opts?: RequestOptions) {
    return this.client.getJson<ChessPlayerAuditResponse>(
      `/chess/db/player/audit?name=${encodeURIComponent(name)}&limit=${limit}`,
      { timeoutMs: 120_000, ...opts },
    );
  }

  game(idHex: string, opts?: RequestOptions) {
    return this.client.getJson<ChessGameDetail>(`/chess/db/game?id=${encodeURIComponent(idHex)}`, opts);
  }

  gameAudit(idHex: string, opts?: RequestOptions) {
    return this.client.getJson<ChessGameAuditResponse>(
      `/chess/db/game/audit?id=${encodeURIComponent(idHex)}`,
      { timeoutMs: 90_000, ...opts },
    );
  }

  laplaceGames(limit = 50, offset = 0, opts?: RequestOptions) {
    const qs = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    return this.client.getJson<{ witness?: string; total: number; offset: number; games: ChessGameSummary[] }>(
      `/chess/db/games?${qs}`,
      opts,
    );
  }

  positionOpenings(fen: string, opts?: RequestOptions) {
    return this.client.getJson<PositionOpeningsResponse>(`/chess/db/position?fen=${encodeURIComponent(fen)}`, opts);
  }

  tablebase(fen: string, opts?: RequestOptions) {
    return this.client.getJson<TablebaseResponse>(`/chess/db/tablebase?fen=${encodeURIComponent(fen)}`, opts);
  }

  async legalMoves(fen: string, opts?: RequestOptions): Promise<{ moves: LegalMoveScore[]; inCheck: boolean; status?: string }> {
    const res = await this.client.postJson<{ moves: LegalMoveScore[]; inCheck: boolean; status?: string } | LegalMoveScore[]>(
      '/chess/legal',
      { fen },
      opts,
    );
    return Array.isArray(res) ? { moves: res, inCheck: false } : res;
  }

  explorePosition(fen: string, limit = 12, opts?: RequestOptions) {
    return this.client.postJson<{
      fen?: string;
      moves?: { uci?: string; san?: string; games?: number; rating?: number; win_rate?: number; eff_mu?: number; effMu?: number; rd?: number; witnesses?: number }[];
      candidates?: { uci?: string; san?: string; games?: number; rating?: number; win_rate?: number; eff_mu?: number; effMu?: number; rd?: number; witnesses?: number }[];
    }>('/chess/explore', { fen, limit }, opts);
  }

  evalPosition(fen: string, depth = 4, substrate = true, opts?: RequestOptions) {
    return this.client.postJson<PositionEval>('/chess/eval', { fen, depth, substrate }, opts);
  }

  newBoard(opts?: RequestOptions) {
    return this.client.getJson<{ fen: string }>('/chess/new', opts);
  }

  startPlay(payload: { record?: boolean; moves?: string[]; color?: 'white' | 'black'; firmware?: string } = {}, opts?: RequestOptions) {
    return this.client.postJson<{ sessionId: string; session_id?: string; fen: string; status?: string }>('/chess/play/start', payload, opts);
  }

  playMove(sessionId: string, fen: string, uci: string, opts?: RequestOptions) {
    return this.client.postJson<PlayMoveResult>('/chess/play/move', { sessionId, fen, uci }, opts);
  }

  playBestMove(sessionId: string, fen: string, depth = 4, substrate = true, opts?: RequestOptions) {
    return this.client.postJson<PlayBestMove>('/chess/play/bestmove', { sessionId, fen, depth, substrate }, opts);
  }

  playFinish(sessionId: string, status: string, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/chess/play/finish', { sessionId, status }, opts);
  }

  playSession(sessionId: string, opts?: RequestOptions) {
    return this.client.getJson<{
      sessionId: string;
      state: string;
      result?: string | null;
      positionFens: string[];
      moves: string[];
      canRetryRecording?: boolean;
    }>(`/chess/play/${encodeURIComponent(sessionId)}`, opts);
  }

  retryPlayRecording(sessionId: string, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>(
      `/chess/play/${encodeURIComponent(sessionId)}/recording/retry`,
      {},
      opts,
    );
  }

  trainStatus(opts?: RequestOptions) {
    return this.client.getJson<ChessTrainStatus>('/chess/train/status', opts);
  }

  trainAction(action: 'start' | 'stop', knobs?: { games: number; temp: number; maxPlies: number; weight: number }, opts?: RequestOptions) {
    const qs =
      action === 'start' && knobs
        ? `?${new URLSearchParams({
            games: String(knobs.games),
            temperature: String(knobs.temp),
            maxPlies: String(knobs.maxPlies),
            weight: String(knobs.weight),
          })}`
        : '';
    return this.client.postJson<Record<string, unknown>>(`/chess/train/${action}${qs}`, {}, opts);
  }

  labCatalog(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/chess/lab/catalog', opts);
  }

  labJobs(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>[] | { jobs?: Record<string, unknown>[] }>('/chess/lab/jobs', opts);
  }

  labJob(jobId: string, opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>(`/chess/lab/jobs/${encodeURIComponent(jobId)}`, opts);
  }

  labStart(payload: Record<string, unknown>, opts?: RequestOptions) {
    return this.client.postJson<{ jobId?: string; id?: string; [key: string]: unknown }>('/chess/lab/start', payload, opts);
  }

  labCalibration(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/chess/lab/calibration', opts);
  }

  lichessControl(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/chess/lichess/control', opts);
  }

  lichessSelect(profile: string | null, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/chess/lichess/selection', { profile }, opts);
  }
}

export const chessApi = new ChessApi();
