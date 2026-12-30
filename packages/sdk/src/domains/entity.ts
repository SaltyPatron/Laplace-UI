import { defaultClient, type LaplaceClient, type RequestOptions } from '../client.js';
import type {
  CoverageMeta,
  EntityId,
  EntityRef,
  EntitySheetBootstrap,
  EpistemicSummary,
  MediaInfo,
  Spider,
  Strand,
  StrandState,
} from '../types.js';

export interface RawEntityPreview {
  id_hex: string;
  label: string;
  type?: string | null;
  category?: string | null;
  tier?: number | null;
  exists?: boolean;
  evidence_count?: number;
}

export interface RawConsensusRow {
  direction: 'in' | 'out';
  type: string;
  entity_id_hex: string;
  entity_label: string;
  eff_mu?: number | null;
  witnesses?: number;
  claim_id_hex?: string | null;
  spiders?: {
    witness_id_hex: string;
    witness_label: string;
    trust: number;
    games: number;
    lineage_id_hex?: string | null;
    score?: number;
    position?: number | null;
  }[];
}

export interface RawEntityDetail {
  id_hex: string;
  label: string;
  type?: string | null;
  category?: string | null;
  tier?: number | null;
  exists: boolean;
  hilbert?: string | null;
  banks?: Record<string, string> | null;
  highway_list?: string | null;
  highway_say?: string | null;
  physicalities?: {
    tier?: number | null;
    type?: number | null;
    n_constituents: number;
    x: number;
    y: number;
    z: number;
    m: number;
    vertices?: {
      ordinal: number;
      child_id_hex: string;
      child_label?: string;
      run_length: number;
      flags?: number;
    }[];
  }[];
  constituents?: {
    ordinal: number;
    child_id_hex: string;
    child_label?: string;
    run_length: number;
    flags?: number;
  }[];
  consensus_out?: RawConsensusRow[];
  consensus_in?: RawConsensusRow[];
  scan?: {
    consensus_out_truncated?: boolean;
    consensus_in_truncated?: boolean;
    evidence_truncated?: boolean;
  };
  statement?: {
    parts: { id: string; label: string; role: string; gloss?: string }[];
    confidence: number | null;
    rating: number | null;
    deviation: number | null;
    witnesses: number;
    matches: number;
  } | null;
}

export interface RawMediaMeta {
  id_hex: string;
  media_kind: 'image' | 'audio' | 'video' | 'pdf' | 'binary';
  mime_type: string;
  codec: string;
  width: number;
  height: number;
  channels: number;
  sample_rate: number;
  frame_count: number;
}

export interface RawEntityRecord {
  id_hex: string;
  confirmed: number;
  contested: number;
  refuted: number;
  thin: number;
  evidence_count?: number;
  witness_count?: number;
  rating?: number | null;
  deviation?: number | null;
}

export interface GraphResponse {
  center_id_hex?: string;
  nodes: { id_hex: string; label: string; tier?: number; kind?: string; depth?: number }[];
  edges: { source: string; target: string; relation: string; eff_mu?: number | null; witnesses?: number }[];
  truncated?: boolean;
  elapsed_ms?: number;
}

export interface ContainersResponse {
  containers: {
    container_id_hex: string;
    container_label: string;
    source_id_hex?: string | null;
    source_label?: string | null;
    tier?: number;
    occurrences?: number;
  }[];
  total?: number | null;
  offset?: number;
  limit?: number;
  has_more?: boolean;
}

export interface NeighborsResponse {
  neighbors: {
    id_hex: string;
    structural: {
      neighbor_id_hex?: string | null;
      neighbor: string;
      geodesic?: number | null;
      frechet?: number | null;
      radius?: number | null;
      x?: number | null;
      y?: number | null;
      z?: number | null;
      m?: number | null;
    }[];
  };
}

export interface TaxonomyResponse {
  entity?: EntityRef;
  broader?: { id_hex: string; label: string; relation?: string; witnesses?: number; eff_mu?: number }[];
  narrower?: { id_hex: string; label: string; relation?: string; witnesses?: number; eff_mu?: number }[];
}

export interface LexiconResponse {
  readings?: { text: string; witnesses?: number; claim_ids: string[] }[];
  connections?: { from: string; from_id?: string; relation: string; to: string; to_id?: string; claim_id: string }[];
}

function strandState(mu?: number | null, witnesses?: number): StrandState {
  if (!witnesses) return 'prior';
  if (mu == null) return 'thin';
  if (mu <= 1.5) return mu > 0.5 ? 'confirmed' : mu < 0.35 ? 'refuted' : 'thin';
  return mu > 1500 ? 'confirmed' : mu < 1350 ? 'refuted' : 'thin';
}

export function mapConsensusToStrands(entity: RawEntityDetail): { strands: Strand[]; coverage: CoverageMeta } {
  const self: EntityRef = { id: entity.id_hex.toLowerCase(), label: entity.label, tier: entity.tier ?? 0, kind: entity.type ?? undefined };
  const all = [...(entity.consensus_out ?? []), ...(entity.consensus_in ?? [])];
  const strands: Strand[] = all.map((row) => {
    const other: EntityRef = { id: row.entity_id_hex.toLowerCase(), label: row.entity_label };
    const isOut = row.direction === 'out';
    const spiders: Spider[] = (row.spiders ?? []).map((sp) => ({
      witness: { id: sp.witness_id_hex.toLowerCase(), label: sp.witness_label },
      trust: Number.isFinite(sp.trust) ? sp.trust.toFixed(2) : '—',
      count: sp.games,
      lineage: sp.lineage_id_hex ?? undefined,
      score: sp.score,
      position: sp.position ?? undefined,
    }));
    return {
      from: isOut ? self : other,
      to: isOut ? other : self,
      kind: `attested:${row.type}`,
      strength: row.eff_mu ?? null,
      uncertainty: null,
      state: strandState(row.eff_mu, row.witnesses),
      spiders,
      claimId: row.claim_id_hex?.toLowerCase(),
    };
  });
  const truncated = Boolean(entity.scan?.consensus_out_truncated || entity.scan?.consensus_in_truncated);
  return {
    strands,
    coverage: {
      loaded: strands.length,
      total: truncated ? null : strands.length,
      truncated,
      truncationReason: truncated ? 'limit' : null,
      scope: 'attested consensus relations',
    },
  };
}

export class EntityApi {
  constructor(private readonly client: LaplaceClient = defaultClient) {}

  async fetchRawEntity(idHex: EntityId, opts?: RequestOptions & { full?: boolean }): Promise<RawEntityDetail> {
    const qs = opts?.full ? '?full=true' : '?consensus_limit=80&evidence_limit=40&lexicon_rounds=1';
    const res = await this.client.getJson<{ entity: RawEntityDetail }>(`/v1/explore/entities/${idHex.toLowerCase()}${qs}`, opts);
    return res.entity;
  }

  async fetchMediaMeta(idHex: EntityId, opts?: RequestOptions): Promise<MediaInfo | null> {
    try {
      const m = await this.client.getJson<RawMediaMeta>(`/v1/explore/entities/${idHex.toLowerCase()}/media/meta`, opts);
      return {
        mediaKind: m.media_kind,
        mimeType: m.mime_type,
        width: m.width || undefined,
        height: m.height || undefined,
        channels: m.channels || undefined,
        sampleRate: m.sample_rate || undefined,
        frameCount: m.frame_count || undefined,
        metadata: m.codec ? { codec: m.codec } : undefined,
      };
    } catch {
      return null;
    }
  }

  async fetchRecord(idHex: EntityId, opts?: RequestOptions): Promise<EpistemicSummary | null> {
    try {
      const r = await this.client.getJson<RawEntityRecord>(`/v1/explore/entities/${idHex.toLowerCase()}/record`, opts);
      return {
        evidenceCount: r.evidence_count ?? r.confirmed + r.contested + r.refuted + r.thin,
        confirmed: r.confirmed ?? 0,
        contested: r.contested ?? 0,
        refuted: r.refuted ?? 0,
        thin: r.thin ?? 0,
        witnessCount: r.witness_count ?? 0,
        rating: r.rating ?? null,
        deviation: r.deviation ?? null,
      };
    } catch {
      return null;
    }
  }

  /** Assembles a full EntitySheetBootstrap in parallel (identity + media probe + standing). */
  async fetchSheetBootstrap(idHex: EntityId, opts?: RequestOptions): Promise<{
    bootstrap: EntitySheetBootstrap;
    raw: RawEntityDetail;
  }> {
    const [raw, media, standing] = await Promise.all([
      this.fetchRawEntity(idHex, opts),
      this.fetchMediaMeta(idHex, opts),
      this.fetchRecord(idHex, opts),
    ]);
    const p = raw.physicalities?.[0];
    const highways = [
      ...(raw.highway_list ? raw.highway_list.split(/[\s,;]+/).filter(Boolean) : []),
      ...(raw.highway_say ? [raw.highway_say] : []),
    ];
    const bootstrap: EntitySheetBootstrap = {
      ref: {
        id: raw.id_hex.toLowerCase(),
        label: raw.label,
        tier: raw.tier ?? p?.tier ?? 0,
        kind: raw.category ?? raw.type ?? undefined,
      },
      exists: raw.exists,
      coord: p ? [p.x, p.y, p.z, p.m] : null,
      hilbert: raw.hilbert ?? null,
      size: raw.constituents?.length ?? p?.n_constituents ?? 0,
      banks: raw.banks ?? {},
      highways,
      media,
      standing,
      statement: raw.statement ?? null,
    };
    return { bootstrap, raw };
  }

  fetchGraph(idHex: EntityId, params: { hops?: number; fanout?: number; maxNodes?: number } = {}, opts?: RequestOptions) {
    const qs = new URLSearchParams();
    if (params.hops != null) qs.set('hops', String(params.hops));
    if (params.fanout != null) qs.set('fanout', String(params.fanout));
    if (params.maxNodes != null) qs.set('max_nodes', String(params.maxNodes));
    return this.client.getJson<GraphResponse>(`/v1/explore/entities/${idHex.toLowerCase()}/graph?${qs}`, opts);
  }

  fetchContainers(idHex: EntityId, params: { offset?: number; limit?: number } = {}, opts?: RequestOptions) {
    const qs = new URLSearchParams({ limit: String(params.limit ?? 50), offset: String(params.offset ?? 0) });
    return this.client.getJson<ContainersResponse>(`/v1/explore/entities/${idHex.toLowerCase()}/containers?${qs}`, opts);
  }

  fetchNeighbors(idHex: EntityId, limit = 12, opts?: RequestOptions) {
    return this.client.getJson<NeighborsResponse>(`/v1/explore/entities/${idHex.toLowerCase()}/neighbors?limit=${limit}`, opts);
  }

  fetchTaxonomy(idHex: EntityId, opts?: RequestOptions) {
    return this.client.getJson<TaxonomyResponse>(`/v1/explore/entities/${idHex.toLowerCase()}/taxonomy`, opts);
  }

  fetchLexicon(idHex: EntityId, opts?: RequestOptions) {
    return this.client.getJson<LexiconResponse>(`/v1/explore/lexicon?x=${encodeURIComponent(idHex)}`, opts);
  }

  fetchMatchup(x: string, y: string, opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>(
      `/v1/explore/matchup?x=${encodeURIComponent(x)}&y=${encodeURIComponent(y)}`,
      opts,
    );
  }

  fetchShapeCompare(x: string, y: string, opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>(
      `/v1/explore/shape?x=${encodeURIComponent(x)}&y=${encodeURIComponent(y)}`,
      opts,
    );
  }

  submitFeedback(payload: { claim_id?: string; statement?: string; verdict: 'confirm' | 'refute' | 'contest'; note?: string }, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/feedback', payload, opts);
  }

  mediaUrl(idHex: EntityId, frame?: number) {
    return this.client.mediaUrl(idHex, frame != null ? { frame } : undefined);
  }
}

export const entityApi = new EntityApi();
