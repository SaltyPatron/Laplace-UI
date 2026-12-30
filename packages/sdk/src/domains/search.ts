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
    return this.client.postJson<Record<string, unknown>>('/v1/explore/storage-proof', { text }, opts);
  }

  unicodeCodepoint(codepoint: number, opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>(`/v1/explore/unicode/${codepoint}`, opts);
  }
}

export const searchApi = new SearchApi();
