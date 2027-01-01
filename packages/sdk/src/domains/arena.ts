import { defaultClient, type LaplaceClient, type RequestOptions } from '../client.js';

export type ArenaMode = 'highway_race' | 'graphle' | 'provenance_detective';

export interface ArenaNeighborLink {
  id?: string;
  id_hex?: string;
  target_id?: string;
  label?: string;
  relation?: string;
  type?: string;
  eff_mu?: number | null;
  witnesses?: number;
}

export interface ArenaEntityRef {
  id: string;
  label: string;
  hub_type?: string | null;
  neighbors?: ArenaNeighborLink[];
}

export interface ArenaChallengeResponse {
  mode: ArenaMode;
  seed: string;
  challenge_token: string;
  instructions: string;
  start?: ArenaEntityRef | null;
  target?: ArenaEntityRef | null;
  optimal_hint_hops?: number | null;
  graphle?: {
    tier?: number | null;
    mask_hex: string;
    highway_banks: string[];
    quadrant: string;
    coord: number[];
    radius: number;
    label_length: number;
    redacted_pattern: string;
    hub_type?: string | null;
    confirmed: number;
    contested: number;
    refuted: number;
    thin: number;
    redacted_neighbors: { relation: string; redacted_label: string; eff_mu?: number | null; witnesses: number }[];
  } | null;
  detective?: {
    claim_entity_id: string;
    claim_entity_label: string;
    claim_summary: string;
    candidates: { witness_id: string; label: string; kind: string }[];
  } | null;
}

export interface ArenaHighwayStepResponse {
  valid: boolean;
  message?: string | null;
  step_count: number;
  reached_target: boolean;
  next_entity?: ArenaEntityRef | null;
  shares?: { witness_id: string; label: string; share_bp: number; trust: number; games: number }[];
}

export interface ArenaVerifyResponse {
  correct: boolean;
  target_id?: string | null;
  target_label?: string | null;
  consensus_rating?: number;
  guess_id?: string | null;
  distance_4d?: number | null;
  message?: string | null;
}

export interface ArenaCombineResponse {
  novel_merkle_id: string;
  midpoint_4d: number[];
  midpoint_radius: number;
  distance_4d: number;
  synthesis_summary?: string | null;
  bridges: { bridge_id: string; bridge_label: string; relation_a: string; relation_b: string; eff_mu: number; witnesses: number; source: string }[];
  shares: { witness_id: string; label: string; share_bp: number; trust: number; games: number }[];
}

export interface CompetitionFormat {
  id: string;
  title: string;
  summary: string;
  paired: boolean;
}

export interface CompetitionSession {
  id: string;
  title: string;
  created_at: string;
  covered_until?: string | null;
}

export interface CompetitionSummary {
  id: string;
  title: string;
  format: string;
  status: string;
  created_at: string;
  entrants: number;
  session?: string | null;
  session_title?: string | null;
  session_linked?: boolean;
}

export interface CompetitionSlot {
  entrant?: string;
  from?: { match: string; place: number };
  score?: string | null;
  place?: number;
}

export interface CompetitionMatch {
  id: string;
  stage: string;
  round: number;
  name?: string;
  when?: string;
  state: 'scheduled' | 'live' | 'final';
  slots: CompetitionSlot[];
}

export interface CompetitionStage {
  id: string;
  title: string;
  rounds?: string[];
}

export interface CompetitionStandingsTable {
  stage: string;
  columns: string[];
  rows: { entrant: string; cells: string[] }[];
}

export interface CompetitionDetail {
  id: string;
  title: string;
  format: string;
  status: 'registration' | 'running' | string;
  host: boolean;
  pairing?: string;
  entrants?: { id: string; name: string; seed?: number }[];
  stages?: CompetitionStage[];
  matches?: CompetitionMatch[];
  standings?: CompetitionStandingsTable[];
}

export class ArenaApi {
  constructor(private readonly client: LaplaceClient = defaultClient) {}

  challenge(mode: ArenaMode, seed?: string, opts?: RequestOptions) {
    const qs = new URLSearchParams({ mode });
    if (seed) qs.set('seed', seed);
    return this.client.getJson<ArenaChallengeResponse>(`/v1/arena/challenge?${qs}`, opts);
  }

  highwayStep(payload: { current_id: string; next_id: string; target_id: string; step_count: number }, opts?: RequestOptions) {
    return this.client.postJson<ArenaHighwayStepResponse>('/v1/arena/highway-step', payload, opts);
  }

  verify(payload: { mode: ArenaMode; seed: string; guess: string; reveal?: boolean }, opts?: RequestOptions) {
    return this.client.postJson<ArenaVerifyResponse>('/v1/arena/verify', payload, opts);
  }

  combine(payload: { a: string; b: string; firmware?: string }, opts?: RequestOptions) {
    return this.client.postJson<ArenaCombineResponse>('/v1/arena/combine', payload, opts);
  }

  formats(opts?: RequestOptions) {
    return this.client.getJson<{ free_entrants: number; max_entrants: number; session_hours: number; formats: CompetitionFormat[] }>(
      '/v1/competitions/formats',
      opts,
    );
  }

  events(offset = 0, opts?: RequestOptions) {
    return this.client.getJson<{ offset: number; page_size: number; has_more: boolean; competitions: CompetitionSummary[] }>(
      offset > 0 ? `/v1/competitions?offset=${offset}` : '/v1/competitions',
      opts,
    );
  }

  sessions(offset = 0, opts?: RequestOptions) {
    return this.client.getJson<{ offset: number; page_size: number; has_more: boolean; sessions: CompetitionSession[] }>(
      offset > 0 ? `/v1/competitions/sessions?offset=${offset}` : '/v1/competitions/sessions',
      opts,
    );
  }

  createSession(title: string, opts?: RequestOptions) {
    return this.client.postJson<{ id: string; title: string }>('/v1/competitions/sessions', { title }, opts);
  }

  event(id: string, opts?: RequestOptions) {
    return this.client.getJson<CompetitionDetail>(`/v1/competitions/${encodeURIComponent(id)}`, opts);
  }

  createEvent(title: string, format: string, session?: string | null, opts?: RequestOptions) {
    return this.client.postJson<{ id: string }>('/v1/competitions', { title, format, session: session ?? null }, opts);
  }

  registerEntrant(id: string, name: string, opts?: RequestOptions) {
    return this.client.postJson<{ id: string; name: string }>(`/v1/competitions/${encodeURIComponent(id)}/entrants`, { name }, opts);
  }

  addEntrants(id: string, names: string[], opts?: RequestOptions) {
    return this.client.postJson<{ added: number; skipped: number }>(`/v1/competitions/${encodeURIComponent(id)}/entrants/batch`, { names }, opts);
  }

  withdrawEntrant(id: string, entrantId: string, opts?: RequestOptions) {
    return this.client.deleteJson<Record<string, unknown>>(`/v1/competitions/${encodeURIComponent(id)}/entrants/${encodeURIComponent(entrantId)}`, opts);
  }

  changeDraw(id: string, change: { order?: string[]; shuffle?: boolean; format?: string; pairing?: string }, opts?: RequestOptions) {
    return this.client.putJson<Record<string, unknown>>(`/v1/competitions/${encodeURIComponent(id)}/draw`, change, opts);
  }

  recordResult(id: string, matchId: string, slots: { score: string | null; place: number }[], opts?: RequestOptions) {
    return this.client.putJson<Record<string, unknown>>(
      `/v1/competitions/${encodeURIComponent(id)}/matches/${encodeURIComponent(matchId)}/result`,
      { slots },
      opts,
    );
  }

  deleteEvent(id: string, opts?: RequestOptions) {
    return this.client.deleteJson<Record<string, unknown>>(`/v1/competitions/${encodeURIComponent(id)}`, opts);
  }

  startEvent(id: string, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>(`/v1/competitions/${encodeURIComponent(id)}/start`, {}, opts);
  }
}

export const arenaApi = new ArenaApi();
