import { defaultClient, type LaplaceClient, type RequestOptions } from '../client.js';

export interface BrowseHit {
  id_hex: string;
  label: string;
  type?: string | null;
  tier?: number | null;
  matched_by?: string[];
  evidence_count?: number;
  witnesses?: number;
}

export interface BrowseResult {
  hits: BrowseHit[];
  receipt: {
    matched_entities: number;
    candidate_truncated?: boolean;
    elapsed_ms?: number;
  };
}

export interface SourceCatalogItem {
  id_hex?: string;
  source_id?: string;
  key?: string;
  source_slug?: string;
  name?: string;
  category?: string;
  layer?: string;
  stage?: string;
  evidence_count?: number;
  evidence?: number;
  ingested?: boolean;
}

export interface MediaGalleryItem {
  id_hex: string;
  label: string;
  source?: string;
  media_kind: 'image' | 'audio' | 'video' | 'pdf' | 'binary';
  mime_type: string;
  codec: string;
  width: number;
  height: number;
  channels: number;
  sample_rate: number;
  frame_count: number;
}

export interface StorageProofPackedVertex {
  vertex: number;
  logical_ordinal: number;
  x: number;
  y: number;
  z: number;
  m: number;
  child_id_hex: string;
  child_label: string;
  child_tier: number;
  run_length: number;
  said: number;
  outcome: number;
  position: number;
  spare: number;
}

export interface StorageProofRealizedVertex {
  ordinal: number;
  child_id_hex: string;
  child_label: string;
  child_tier: number;
  x: number;
  y: number;
  z: number;
  m: number;
  radius: number;
}

export interface StorageProofNode {
  ordinal: number;
  parent_ordinal?: number | null;
  id_hex: string;
  label: string;
  tier: number;
  atom?: number | null;
  ducet_rank?: number | null;
  text_offset: number;
  text_length: number;
  x: number;
  y: number;
  z: number;
  m: number;
  radius: number;
  hilbert_hex: string;
  packed_vertices: StorageProofPackedVertex[];
  realized_vertices: StorageProofRealizedVertex[];
}

export interface StorageProofResult {
  text: string;
  root_id_hex: string;
  natural_unit_ordinal: number;
  atom_window: number;
  perfcache_receipt_hex: string;
  database_perfcache_receipt_hex?: string | null;
  database_perfcache_error?: string | null;
  perfcache_aligned?: boolean | null;
  invariants: { key: string; label: string; passed: boolean; observed: string }[];
  nodes: StorageProofNode[];
}

export interface UnicodeCloudMeta {
  count: number;
  perfcache_receipt_hex: string;
  positions_format: string;
  positions_bytes: number;
}

export interface UnicodePointDetail {
  codepoint: number;
  display: string;
  id_hex: string;
  uca_order: number;
  x: number;
  y: number;
  z: number;
  m: number;
  radius: number;
  hilbert_hex: string;
  flags: number;
}

export interface HighwayBand {
  id: number;
  name: string;
  slug?: string;
  description?: string;
  edge_count?: number;
}

export class SearchApi {
  constructor(private readonly client: LaplaceClient = defaultClient) {}

  browse(params: { query: string; offset?: number; limit?: number; capacity?: number }, opts?: RequestOptions) {
    const qs = new URLSearchParams({
      q: params.query,
      offset: String(params.offset ?? 0),
      limit: String(params.limit ?? 50),
      capacity: String(params.capacity ?? 2048),
    });
    return this.client.getJson<BrowseResult>(`/v1/explore/browse?${qs}`, opts);
  }

  resolve(reference: string, opts?: RequestOptions) {
    return this.client.getJson<{ id_hex?: string; label?: string; exists?: boolean }>(
      `/v1/explore/resolve?reference=${encodeURIComponent(reference)}`,
      opts,
    );
  }

  catalog(opts?: RequestOptions) {
    return this.client.getJson<{ sources?: SourceCatalogItem[]; total?: number }>('/v1/explore/catalog', opts);
  }

  modalities(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/v1/explore/modalities', opts);
  }

  mediaGallery(limit = 24, opts?: RequestOptions) {
    return this.client.getJson<{ items: MediaGalleryItem[]; total: number }>(
      `/v1/explore/media?limit=${limit}`,
      opts,
    );
  }

  highway(division?: string, limit = 50, offset = 0, opts?: RequestOptions) {
    const qs = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (division) qs.set('division', division);
    return this.client.getJson<{
      division?: string | null;
      description?: string | null;
      slot_count: number;
      offset: number;
      limit: number;
      divisions: { division: string; description?: string; bank_name?: string; slot_count: number }[];
      members: { entity_id_hex: string; entity_label: string; present: boolean; claim_count: number }[];
    }>(`/v1/explore/highway?${qs}`, opts);
  }

  homeLeaders(opts?: RequestOptions) {
    return this.client.getJson<{
      bands?: {
        id: number;
        name: string;
        claims?: { claim_id: string; witnesses: number; confidence?: number; parts: { id: string; label: string; run: number }[] }[];
        rows: { subject_id: string; subject: string; relation: string; object_id: string; object: string; eff_mu?: number; witnesses?: number }[];
      }[];
    }>('/v1/query/leaders/home', opts);
  }

  bands(opts?: RequestOptions) {
    return this.client.getJson<{ bands: HighwayBand[] }>('/v1/query/bands', opts);
  }

  storageProof(text: string, opts?: RequestOptions) {
    return this.client.postJson<StorageProofResult>('/v1/explore/storage-proof', { text }, opts);
  }

  unicodeCloud(opts?: RequestOptions) {
    return this.client.getJson<UnicodeCloudMeta>('/v1/explore/unicode/cloud', opts);
  }

  unicodePositions(receiptHex: string, opts?: RequestOptions) {
    return this.client.getArrayBuffer(`/v1/explore/unicode/positions/${encodeURIComponent(receiptHex)}.bin`, opts);
  }

  unicodeCodepoint(codepoint: number, opts?: RequestOptions) {
    return this.client.getJson<UnicodePointDetail>(`/v1/explore/unicode/${codepoint}`, opts);
  }

  leaders(bands: number[], limit = 15, opts?: RequestOptions) {
    const qs = new URLSearchParams({ bands: bands.join(','), limit: String(limit) });
    return this.client.getJson<{
      bands?: {
        id: number;
        name: string;
        claims?: { claim_id: string; witnesses: number; confidence?: number; parts: { id: string; label: string; run: number }[] }[];
        rows: { subject_id: string; subject: string; relation: string; object_id: string; object: string; eff_mu?: number; witnesses?: number }[];
      }[];
    }>(`/v1/query/leaders?${qs}`, opts);
  }

  taxonomy(idHex: string, opts?: RequestOptions) {
    return this.client.getJson<{
      up: { id: string; label: string; eff_mu?: number | null }[];
      children: { id: string; label: string; eff_mu?: number | null }[];
    }>(`/v1/query/taxonomy/${encodeURIComponent(idHex.toLowerCase())}`, opts);
  }

  mesh(idHex: string, relations = 40, members = 60, opts?: RequestOptions) {
    return this.client.getJson<{
      id: string;
      label: string;
      hub_type?: string | null;
      belongs_to: { id: string; label: string; relation: string; hub_type?: string | null }[];
      roster: { id: string; label: string; relation: string; hub_type?: string | null }[];
    }>(`/v1/explore/entities/${encodeURIComponent(idHex.toLowerCase())}/mesh?relations=${relations}&members=${members}`, opts);
  }

  submitFeedback(
    payload: {
      subject: string;
      relation: string;
      object: string;
      verdict: 'confirm' | 'refute';
      preview: boolean;
      expected_claim_id?: string;
    },
    opts?: RequestOptions,
  ) {
    return this.client.postJson<{
      object: string;
      claim_id: string;
      verdict: string;
      subject: string;
      relation: string;
      claim_object: string;
      witness_id?: string;
      standing_before?: { rating: number; deviation: number; matches: number; confidence: number } | null;
      standing_after?: { rating: number; deviation: number; matches: number; confidence: number } | null;
    }>('/v1/feedback', payload, opts);
  }
}

export const searchApi = new SearchApi();
