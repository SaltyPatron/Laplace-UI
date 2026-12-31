import { defaultClient, type LaplaceClient, type RequestOptions } from '../client.js';

export interface IngestSourceEntry {
  kind: 'recipe_source' | 'direct_lane';
  order?: number;
  name: string;
  category?: string;
  foundation?: boolean;
  opt_in?: boolean;
  witness?: string | null;
  witness_id?: string | null;
  staged_on_disk?: boolean;
  stage_status?: string;
  matched_path?: string | null;
  trust_class?: string | null;
  after?: string[];
  recipes_count?: number;
  fetchable?: boolean;
  admitted_attestations?: number | null;
  last_run_id?: string | null;
  last_run_status?: string | null;
  last_run_at?: string | null;
}

export interface IngestQueueItem {
  queue_id: string;
  position: number;
  item_kind: string;
  source: string;
  status: string;
  pid?: number | null;
  exit_code?: number | null;
  error?: string | null;
  created_at: string;
  started_at?: string | null;
  ended_at?: string | null;
}

export interface IngestQueueSnapshot {
  paused: boolean;
  active: IngestQueueItem | null;
  pending: IngestQueueItem[];
  recent: IngestQueueItem[];
}

export class AdminApi {
  constructor(private readonly client: LaplaceClient = defaultClient) {}

  access(opts?: RequestOptions) {
    return this.client.getJson<{ platform?: { role?: string; permissions?: string[] }; roles?: string[] }>('/v1/access', opts);
  }

  ingestSources(opts?: RequestOptions) {
    return this.client.getJson<{
      sources?: string[];
      entries?: IngestSourceEntry[];
      categories?: { id: string; label: string; description: string; opt_in: boolean; source_count: number; staged_count: number; admitted_count: number; sources: string[] }[];
      cliAvailable?: boolean;
      host?: string;
      scope?: string;
    }>('/v1/admin/ingest/sources', opts);
  }

  ingestPlan(source: string, opts?: RequestOptions) {
    return this.client.postJson<{ ok: boolean; stdout: string; stderr: string; elapsed_ms: number; exit_code: number | null }>('/v1/admin/ingest/plan', { source }, opts);
  }

  ingestProcesses(opts?: RequestOptions) {
    return this.client.getJson<{ data: Record<string, unknown>[]; queue?: IngestQueueSnapshot; completed?: Record<string, unknown>[] }>('/v1/admin/ingest/processes', opts);
  }

  ingestQueue(opts?: RequestOptions) {
    return this.client.getJson<IngestQueueSnapshot>('/v1/admin/ingest/queue', opts);
  }

  ingestEnqueue(items: { kind?: 'source' | 'category'; source: string }[], canonicalOrder = true, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/admin/ingest/queue', { items, canonical_order: canonicalOrder }, opts);
  }

  ingestQueuePause(opts?: RequestOptions) {
    return this.client.postJson<IngestQueueSnapshot>('/v1/admin/ingest/queue/pause', {}, opts);
  }

  ingestQueueResume(opts?: RequestOptions) {
    return this.client.postJson<IngestQueueSnapshot>('/v1/admin/ingest/queue/resume', {}, opts);
  }

  ingestQueueMove(queueId: string, direction: 'up' | 'down' | 'top' | 'bottom', opts?: RequestOptions) {
    return this.client.postJson<IngestQueueSnapshot>(`/v1/admin/ingest/queue/${encodeURIComponent(queueId)}/move`, { direction }, opts);
  }

  ingestQueueCancel(queueId: string, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>(`/v1/admin/ingest/queue/${encodeURIComponent(queueId)}/cancel`, {}, opts);
  }

  ingestQueueClear(scope: 'pending' | 'finished' | 'all' = 'finished', opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/admin/ingest/queue/clear', { scope }, opts);
  }

  startIngest(payload: { source: string; path?: string; arguments?: string[] }, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/admin/ingest/start', payload, opts);
  }

  startCategoryIngest(category: string, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/admin/ingest/category', { category }, opts);
  }

  fetchIngestSource(source: string, startIngest = false, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/admin/ingest/fetch', { source, start_ingest: startIngest }, opts);
  }

  stopIngest(pid: number, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/admin/ingest/stop', { pid }, opts);
  }

  ingestRuns(params: { sourceId?: string; limit?: number; offset?: number } = {}, opts?: RequestOptions) {
    const qs = new URLSearchParams();
    if (params.sourceId) qs.set('source_id', params.sourceId);
    if (params.limit != null) qs.set('limit', String(params.limit));
    if (params.offset != null) qs.set('offset', String(params.offset));
    return this.client.getJson<{ runs?: Record<string, unknown>[]; total?: number | null; truncated?: boolean }>(
      `/v1/admin/ingest/runs?${qs}`,
      opts,
    );
  }

  ingestRunEvents(runId: string, params: { limit?: number; offset?: number } = {}, opts?: RequestOptions) {
    const qs = new URLSearchParams({ limit: String(params.limit ?? 250), offset: String(params.offset ?? 0) });
    return this.client.getJson<{ events?: Record<string, unknown>[]; total?: number | null; truncated?: boolean }>(
      `/v1/admin/ingest/runs/${encodeURIComponent(runId)}/events?${qs}`,
      opts,
    );
  }

  wikidataCartridges(opts?: RequestOptions) {
    return this.client.getJson<{ cartridges?: Record<string, unknown>[]; dump_present?: boolean; extractor_available?: boolean }>('/v1/admin/ingest/wikidata/cartridges', opts);
  }

  pools(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/v1/admin/pools', opts);
  }

  serviceStatus(service: string, opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>(`/v1/admin/services/${encodeURIComponent(service)}`, opts);
  }

  people(opts?: RequestOptions) {
    return this.client.getJson<{ people?: Record<string, unknown>[] }>('/v1/admin/access/people', opts);
  }

  workspaces(opts?: RequestOptions) {
    return this.client.getJson<{ workspaces?: Record<string, unknown>[] }>('/v1/admin/access/workspaces', opts);
  }

  opsCatalog(opts?: RequestOptions) {
    return this.client.getJson<{ operations?: Record<string, unknown>[] }>('/v1/ops/catalog', opts);
  }

  runOp(name: string, args: Record<string, unknown>, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/op', { name, args }, opts);
  }

  agents(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/v1/admin/agents', opts);
  }
}

export interface AuthProviderInfo {
  id: string;
  displayName?: string;
  label?: string;
  loginUrl: string;
}

export interface AuthUserInfo {
  id: string;
  email?: string;
  displayName?: string;
  name?: string;
  provider?: string;
  tenantId?: string;
}

export interface AuthMeResponse {
  authenticated: boolean;
  user?: AuthUserInfo | null;
  providers?: AuthProviderInfo[];
  devPrincipal?: string | null;
  principal?: { kind: string; tenantId: string; label?: string | null } | null;
}

export interface AccountWorkspace {
  tenantId: string;
  displayName: string;
  role: string;
}

export interface AccountInfo {
  tenantId: string;
  workspaces: AccountWorkspace[];
}

export class WorkspaceApi {
  constructor(private readonly client: LaplaceClient = defaultClient) {}

  me(opts?: RequestOptions) {
    return this.client.getJson<AuthMeResponse>('/v1/auth/me', opts);
  }

  account(opts?: RequestOptions) {
    return this.client.getJson<AccountInfo>('/v1/account', opts);
  }

  selectWorkspace(tenantId: string, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>(`/v1/account/workspaces/${encodeURIComponent(tenantId)}/select`, {}, opts);
  }

  logout(opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/auth/logout', {}, opts);
  }

  contentList(limit = 50, opts?: RequestOptions) {
    return this.client.getJson<{ items?: Record<string, unknown>[] }>(`/v1/content?limit=${limit}`, opts);
  }

  admitText(payload: { name: string; path?: string; text: string }, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/content/text', payload, opts);
  }

  admitBinary(mode: 'text' | 'code' | 'document' | 'media' | 'binary', meta: { name: string; path: string }, body: BodyInit, opts?: RequestOptions) {
    const qs = new URLSearchParams({ name: meta.name, path: meta.path });
    return this.client.postBinary<Record<string, unknown>>(`/v1/content/${mode}/raw?${qs}`, body, 'application/octet-stream', opts);
  }

  codeSearch(query: string, limit = 30, opts?: RequestOptions) {
    return this.client.postJson<{
      query_entity_id?: string;
      indexed_files?: number;
      indexed_chunks?: number;
      rows?: {
        file_id: string;
        unit_id?: string;
        path: string;
        name: string;
        kind: string;
        snippet: string;
        language: string;
        matched_key_count?: number;
        frechet_distance: number;
        centroid_distance: number;
        word_overlap: number;
      }[];
    }>('/v1/code/search', { query, limit }, opts);
  }

  codeComplete(payload: { prompt: string; path?: string; language?: string; ooda_rounds?: number }, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/code/completions', payload, { timeoutMs: 60_000, ...opts });
  }

  compileRecipe(recipe: string, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/recipe/compile', { recipe }, opts);
  }

  quoteRecipe(recipe: string, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/billing/recipe/quote', { recipe }, opts);
  }

  exportSynthesis(payload: Record<string, unknown>, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/synthesis/export', payload, { timeoutMs: 120_000, ...opts });
  }

  quoteSynthesis(payload: Record<string, unknown>, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/billing/synthesis/quote', payload, opts);
  }

  billingPlans(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/v1/billing/plans', opts);
  }

  billingUsage(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/v1/billing/usage', opts);
  }

  billingKeys(opts?: RequestOptions) {
    return this.client.getJson<{ keys?: Record<string, unknown>[] } & Record<string, unknown>>('/v1/billing/keys', opts);
  }

  createBillingKey(label: string, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/billing/keys', { label }, opts);
  }

  revokeBillingKey(keyId: string, opts?: RequestOptions) {
    return this.client.deleteJson<Record<string, unknown>>(`/v1/billing/keys/${encodeURIComponent(keyId)}`, opts);
  }

  royalties(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/v1/billing/royalties', opts);
  }
}

export const adminApi = new AdminApi();
export const workspaceApi = new WorkspaceApi();
