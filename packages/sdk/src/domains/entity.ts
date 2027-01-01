import { defaultClient, type LaplaceClient, type RequestOptions } from '../client.js';
import { readFastBootstrap } from './entityBootstrap.js';
import type {
  EntityId,
  EntitySheetBootstrap,
  EpistemicSummary,
  MediaInfo,
} from '../types.js';
import type {
  ContainersResponse,
  ExploreMembersResult,
  ExplorePeersResult,
  GraphResponse,
  LexiconResponse,
  NeighborsResponse,
  RawEntityDetail,
  RawEntityRecord,
  RawMediaMeta,
  TaxonomyResponse,
} from './entityTypes.js';

export * from './entityTypes.js';
export { mapConsensusToStrands } from './entityStrands.js';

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

  /** Fast unified <50ms sheet bootstrap (identity + standing + media probe + detected modalities in one round-trip). */
  fetchFastBootstrap(idHex: EntityId, opts?: RequestOptions): Promise<EntitySheetBootstrap | null> {
    return readFastBootstrap(this.client, idHex, opts);
  }

  /** Assembles a full EntitySheetBootstrap in parallel using the fast /v1/entities/{idHex} bootstrap + full entity payload. */
  async fetchSheetBootstrap(idHex: EntityId, opts?: RequestOptions & { full?: boolean }): Promise<{
    bootstrap: EntitySheetBootstrap;
    raw: RawEntityDetail;
  }> {
    const [fast, raw] = await Promise.all([
      this.fetchFastBootstrap(idHex, opts),
      this.fetchRawEntity(idHex, opts),
    ]);
    const p = raw.physicalities?.[0];
    const resolvedTier = raw.tier ?? p?.tier ?? fast?.ref.tier ?? 0;
    const rawStanding = fast?.standing ?? (await this.fetchRecord(idHex, opts));
    const allRows = [...(raw.consensus_out ?? []), ...(raw.consensus_in ?? [])];
    const distinctWitnesses = new Set<string>();
    const highwaySet = new Set<string>(
      fast?.highways?.length
        ? fast.highways
        : [
            ...(raw.highway_list ? raw.highway_list.split(/[\s,;]+/).filter(Boolean) : []),
            ...(raw.highway_say ? [raw.highway_say] : []),
          ],
    );
    for (const row of allRows) {
      for (const sp of row.spiders ?? []) {
        if (sp.witness_id_hex) distinctWitnesses.add(sp.witness_id_hex.toLowerCase());
      }
      const lbl = (row.entity_label ?? '').trim();
      const rel = (row.type ?? '').trim().toLowerCase();
      if (/^Q\d+$/.test(lbl)) highwaySet.add(lbl);
      const fideMatch = lbl.match(/^\[?FIDE\s*[·,:\s]\s*(\d+)\]?$/i);
      if (fideMatch) highwaySet.add(`fide:${fideMatch[1]}`);
      else if (rel === 'fide registered player name' || rel === 'chess.com username' || rel === 'lichess username') {
        highwaySet.add('fide:linked');
      }
    }
    const standing = rawStanding
      ? {
          ...rawStanding,
          witnessCount: rawStanding.witnessCount > 0 ? rawStanding.witnessCount : distinctWitnesses.size,
        }
      : null;
    const media = fast ? fast.media : (resolvedTier >= 2 ? await this.fetchMediaMeta(idHex, opts) : null);
    const highways = [...highwaySet];
    const bootstrap: EntitySheetBootstrap = {
      ref: {
        id: raw.id_hex.toLowerCase(),
        label: raw.label || fast?.ref.label || raw.id_hex.toLowerCase(),
        tier: resolvedTier,
        kind: raw.category ?? raw.type ?? fast?.ref.kind ?? undefined,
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

  async fetchGraph(
    idHex: EntityId,
    params: {
      hops?: number;
      fanout?: number;
      maxNodes?: number;
      families?: ('consensus' | 'attestation' | 'path')[];
      minTier?: number;
      maxTier?: number;
      minWitnesses?: number;
    } = {},
    opts?: RequestOptions,
  ): Promise<GraphResponse> {
    const qs = new URLSearchParams();
    if (params.hops != null) qs.set('hops', String(params.hops));
    if (params.fanout != null) qs.set('fanout', String(params.fanout));
    if (params.maxNodes != null) qs.set('max_nodes', String(params.maxNodes));
    if (params.families && params.families.length > 0 && params.families.length < 3) qs.set('families', params.families.join(','));
    if (params.minTier != null && params.minTier >= 0) qs.set('min_tier', String(params.minTier));
    if (params.maxTier != null && params.maxTier >= 0) qs.set('max_tier', String(params.maxTier));
    if (params.minWitnesses != null && params.minWitnesses > 0) qs.set('min_witnesses', String(params.minWitnesses));

    interface RawGraphEdge {
      source?: string;
      source_id_hex?: string;
      target?: string;
      target_id_hex?: string;
      relation?: string;
      type?: string;
      kind?: 'consensus' | 'attestation' | 'path';
      hop?: number;
      ordinal?: number | null;
      run_length?: number | null;
      eff_mu?: number | null;
      witnesses?: number;
      complete_weight?: number | null;
      refuted?: boolean;
      rating?: number | null;
      rd?: number | null;
      claim_id_hex?: string | null;
    }
    const raw = await this.client.getJson<{
      graph?: {
        id_hex?: string;
        hops?: number;
        fanout?: number;
        max_nodes?: number;
        nodes?: GraphResponse['nodes'];
        edges?: RawGraphEdge[];
        truncated?: boolean;
      };
      nodes?: GraphResponse['nodes'];
      edges?: RawGraphEdge[];
      truncated?: boolean;
    }>(`/v1/explore/entities/${idHex.toLowerCase()}/graph?${qs}`, opts);
    const g = raw.graph ?? raw;
    return {
      center_id_hex: raw.graph?.id_hex ?? idHex.toLowerCase(),
      hops: raw.graph?.hops ?? params.hops,
      fanout: raw.graph?.fanout ?? params.fanout,
      max_nodes: raw.graph?.max_nodes ?? params.maxNodes,
      nodes: g.nodes ?? [],
      edges: (g.edges ?? []).map((e) => ({
        source: (e.source ?? e.source_id_hex ?? '').toLowerCase(),
        target: (e.target ?? e.target_id_hex ?? '').toLowerCase(),
        relation: e.relation ?? e.type ?? 'related',
        kind: e.kind ?? 'consensus',
        hop: e.hop,
        ordinal: e.ordinal,
        run_length: e.run_length,
        eff_mu: e.eff_mu ?? null,
        witnesses: e.witnesses,
        complete_weight: e.complete_weight ?? null,
        refuted: e.refuted,
        rating: e.rating ?? null,
        rd: e.rd ?? null,
        claim_id_hex: e.claim_id_hex ?? null,
      })),
      truncated: g.truncated,
    };
  }

  async fetchContainers(idHex: EntityId, params: { offset?: number; limit?: number } = {}, opts?: RequestOptions): Promise<ContainersResponse> {
    const qs = new URLSearchParams({ limit: String(params.limit ?? 50), offset: String(params.offset ?? 0) });
    const raw = await this.client.getJson<{
      containers?:
        | {
            containers?: {
              container_id_hex?: string;
              entity_id_hex?: string;
              container_label?: string;
              entity_label?: string;
              source_id_hex?: string | null;
              source_label?: string | null;
              tier?: number;
              occurrences?: number;
            }[];
            total?: number | null;
            total_count?: number | null;
            offset?: number;
            limit?: number;
            has_more?: boolean;
          }
        | ContainersResponse['containers'];
      total?: number | null;
      total_count?: number | null;
      offset?: number;
      limit?: number;
      has_more?: boolean;
    }>(`/v1/explore/entities/${idHex.toLowerCase()}/containers?${qs}`, opts);

    const wrapped = !Array.isArray(raw.containers) ? raw.containers : undefined;
    const list = Array.isArray(raw.containers) ? raw.containers : (wrapped?.containers ?? []);
    const total = wrapped?.total_count ?? wrapped?.total ?? raw.total_count ?? raw.total ?? null;
    const offset = wrapped?.offset ?? raw.offset ?? params.offset ?? 0;
    const limit = wrapped?.limit ?? raw.limit ?? params.limit ?? 50;
    return {
      containers: list.map((c) => ({
        container_id_hex: ('container_id_hex' in c && c.container_id_hex ? c.container_id_hex : 'entity_id_hex' in c && c.entity_id_hex ? c.entity_id_hex : '').toLowerCase(),
        container_label: 'container_label' in c && c.container_label ? c.container_label : 'entity_label' in c && c.entity_label ? c.entity_label : '',
        source_id_hex: c.source_id_hex ?? null,
        source_label: c.source_label ?? null,
        tier: c.tier,
        occurrences: c.occurrences,
      })),
      total,
      offset,
      limit,
      has_more: wrapped?.has_more ?? raw.has_more ?? (total != null ? offset + list.length < total : list.length >= limit),
    };
  }

  fetchNeighbors(idHex: EntityId, k = 16, opts?: RequestOptions) {
    return this.client.getJson<NeighborsResponse>(`/v1/explore/entities/${idHex.toLowerCase()}/neighbors?k=${k}`, opts);
  }

  async fetchTaxonomy(idHex: EntityId, opts?: RequestOptions): Promise<TaxonomyResponse> {
    const raw = await this.client.getJson<TaxonomyResponse>(`/v1/explore/entities/${idHex.toLowerCase()}/taxonomy`, opts);
    const broader =
      raw.broader ??
      (raw.up ?? []).map((u) => ({
        id_hex: u.id.toLowerCase(),
        label: u.label,
        eff_mu: u.eff_mu,
      }));
    const narrower =
      raw.narrower ??
      (raw.children ?? []).map((c) => ({
        id_hex: c.id.toLowerCase(),
        label: c.label,
        eff_mu: c.eff_mu,
      }));
    return { ...raw, broader, narrower };
  }

  async fetchMembers(idHex: EntityId, limit = 100, opts?: RequestOptions): Promise<ExploreMembersResult> {
    const raw = await this.client.getJson<{
      members?: {
        id_hex?: string;
        members?: { member?: string; label?: string; relation?: string; member_id_hex?: string | null; id_hex?: string | null; eff_mu?: number | null; witnesses?: number | null }[];
        truncated?: boolean | null;
        limit?: number | null;
      };
      coverage?: { truncated?: boolean; scope?: string | null; limit?: number | null };
    }>(`/v1/explore/entities/${idHex.toLowerCase()}/members?limit=${limit}`, opts);
    const body = raw.members;
    const list = (body?.members ?? []).map((m) => ({
      member: m.member ?? m.label ?? m.member_id_hex ?? m.id_hex ?? '',
      relation: m.relation ?? 'member',
      member_id_hex: (m.member_id_hex ?? m.id_hex ?? null)?.toLowerCase() ?? null,
      eff_mu: m.eff_mu ?? null,
      witnesses: m.witnesses ?? null,
    }));
    return {
      id_hex: (body?.id_hex ?? idHex).toLowerCase(),
      members: list,
      truncated: Boolean(body?.truncated ?? raw.coverage?.truncated),
      limit: body?.limit ?? raw.coverage?.limit ?? (limit === -1 ? null : limit),
      scope: raw.coverage?.scope ?? 'members',
    };
  }

  async fetchPeers(idHex: EntityId, limit = 48, opts?: RequestOptions): Promise<ExplorePeersResult> {
    const raw = await this.client.getJson<{
      peers?: {
        id_hex?: string;
        peers?: { peer: string; kind: string; strength?: number | null; peer_id_hex?: string | null; relation_id_hex?: string | null; route?: number | null }[];
        truncated?: boolean | null;
        limit?: number | null;
        peer_scope?: string | null;
      };
      coverage?: { truncated?: boolean; scope?: string | null; limit?: number | null };
    }>(`/v1/explore/entities/${idHex.toLowerCase()}/peers?limit=${limit}`, opts);
    const body = raw.peers;
    return {
      id_hex: (body?.id_hex ?? idHex).toLowerCase(),
      peers: (body?.peers ?? []).map((p) => ({
        ...p,
        peer_id_hex: p.peer_id_hex ? p.peer_id_hex.toLowerCase() : null,
        relation_id_hex: p.relation_id_hex ? p.relation_id_hex.toLowerCase() : null,
      })),
      truncated: Boolean(body?.truncated ?? raw.coverage?.truncated),
      limit: body?.limit ?? raw.coverage?.limit ?? (limit === -1 ? null : limit),
      peer_scope: body?.peer_scope ?? raw.coverage?.scope ?? 'peers',
    };
  }

  fetchLexicon(idHex: EntityId, opts?: RequestOptions) {
    return this.client.getJson<LexiconResponse>(`/v1/explore/lexicon?x=${encodeURIComponent(idHex)}&rounds=1`, opts);
  }

  fetchAdjacency(idHex: EntityId, limit = 40, opts?: RequestOptions) {
    return this.client.getJson<{
      id_hex: string;
      items: { direction: string; peer_id_hex: string; peer_label: string; occurrences: number; paths: number }[];
    }>(`/v1/explore/entities/${idHex.toLowerCase()}/next-to?limit=${limit}`, opts);
  }

  fetchCooccurrence(idHex: EntityId, limit = 40, opts?: RequestOptions) {
    return this.client.getJson<{
      id_hex: string;
      items: { peer_id_hex: string; peer_label: string; co_paths: number; salience: number }[];
      paths_examined: number;
      paths_total: number;
      radius_clipped: boolean;
      truncated: boolean;
    }>(`/v1/explore/entities/${idHex.toLowerCase()}/occurs-with?limit=${limit}`, opts);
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
