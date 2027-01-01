import { defaultClient, type LaplaceClient, type RequestOptions } from '../client.js';
import { codePageSize, mergeCodePage, type CodeHit, type CodeResults } from './codePage.js';
export type { CodeHit, CodeResults } from './codePage.js';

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

  ingestRuns(params: { sourceId?: string; limit?: number; all?: boolean } = {}, opts?: RequestOptions) {
    const qs = new URLSearchParams();
    if (params.sourceId) qs.set('source_id', params.sourceId);
    if (params.all) qs.set('all', 'true');
    else if (params.limit != null) qs.set('limit', String(params.limit));
    return this.client.getJson<{
      rows?: Record<string, unknown>[];
      runs?: Record<string, unknown>[];
      truncated_at?: number | null;
      total?: number | null;
      truncated?: boolean;
    }>(
      `/v1/admin/ingest/runs?${qs}`,
      opts,
    );
  }

  ingestRunEvents(
    runId: string,
    params: { limit?: number; level?: string; after?: string; before?: string; latest?: boolean } = {},
    opts?: RequestOptions,
  ) {
    const qs = new URLSearchParams({ limit: String(params.limit ?? 250) });
    if (params.level) qs.set('level', params.level);
    if (params.latest) qs.set('latest', 'true');
    else if (params.before) qs.set('before', params.before);
    else if (params.after) qs.set('after', params.after);
    return this.client.getJson<{
      rows?: Record<string, unknown>[];
      events?: Record<string, unknown>[];
      before?: string | null;
      after?: string | null;
      truncated_at?: number | null;
      total?: number | null;
      truncated?: boolean;
    }>(
      `/v1/admin/ingest/runs/${encodeURIComponent(runId)}/events?${qs}`,
      opts,
    );
  }

  ingestRunFiles(runId: string, limit = 200, opts?: RequestOptions) {
    return this.client.getJson<{ rows?: Record<string, unknown>[]; files?: Record<string, unknown>[] }>(
      `/v1/admin/ingest/runs/${encodeURIComponent(runId)}/files?limit=${limit}`,
      opts,
    );
  }

  closeIngestRun(runId: string, status = 'cancelled', opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>(`/v1/admin/ingest/runs/${encodeURIComponent(runId)}/close`, { status }, opts);
  }

  clearIngestRuns(opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/admin/ingest/runs/clear', {}, opts);
  }

  pruneUnmappedRuns(opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/admin/ingest/runs/prune-unmapped', {}, opts);
  }

  evictSource(sourceIdHex: string, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/op', { name: 'ops.evict_source', args: { p_source: sourceIdHex }, max_rows: 1, timeout_seconds: 21600 }, { timeoutMs: 120_000, ...opts });
  }

  extractWikidataCartridge(cartridgeId: string, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/admin/ingest/wikidata/extract', { cartridge: cartridgeId }, opts);
  }

  wikidataCartridges(opts?: RequestOptions) {
    return this.client.getJson<{ cartridges?: Record<string, unknown>[]; dump_present?: boolean; extractor_available?: boolean }>('/v1/admin/ingest/wikidata/cartridges', opts);
  }

  pools(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/v1/admin/pools', opts);
  }

  serviceStatus(service: string, opts?: RequestOptions) {
    return this.client.getJson<{ service: string; activeState: string; subState: string; unit: string; result: string; operatorStopped: boolean }>(`/v1/admin/services/${encodeURIComponent(service)}`, opts);
  }

  serviceAction(service: string, action: 'start' | 'stop' | 'restart', opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>(`/v1/admin/services/${encodeURIComponent(service)}/${action}`, {}, opts);
  }

  activity(minSeconds = 0, includeIdle = true, limit = 500, opts?: RequestOptions) {
    return this.client.postJson<{ rows?: Record<string, unknown>[]; truncated_at?: number | null }>('/v1/op', {
      name: 'ops.activity',
      args: { p_min_seconds: minSeconds, p_include_idle: includeIdle },
      max_rows: limit,
    }, opts);
  }

  cancelBackend(pid: number, opts?: RequestOptions) {
    return this.client.postJson<{ rows?: Record<string, unknown>[] }>('/v1/op', { name: 'ops.cancel_backend', args: { p_pid: pid }, max_rows: 1 }, opts);
  }

  terminateBackend(pid: number, opts?: RequestOptions) {
    return this.client.postJson<{ rows?: Record<string, unknown>[] }>('/v1/op', { name: 'ops.terminate_backend', args: { p_pid: pid }, max_rows: 1 }, opts);
  }

  indexHealth(opts?: RequestOptions) {
    return this.client.postJson<{ rows?: { index_name: string; table_name: string; schema_name: string; valid: boolean; is_partitioned_parent: boolean; leaf_count: number }[]; truncated_at?: number | null }>('/v1/op', {
      name: 'ops.index_health',
      max_rows: 500,
    }, opts);
  }

  reindexInvalid(dryRun: boolean, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/op', { name: 'ops.reindex_invalid', args: { p_dry_run: dryRun }, max_rows: 1, timeout_seconds: 3600 }, { timeoutMs: 120_000, ...opts });
  }

  analyzeSubstrate(opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/op', { name: 'ops.analyze_substrate', max_rows: 1, timeout_seconds: 3600 }, { timeoutMs: 120_000, ...opts });
  }

  vacuum(body: { table?: string; full?: boolean; analyze?: boolean; timeout_seconds?: number }, opts?: RequestOptions) {
    return this.client.postJson<{ statement?: string; elapsed_ms?: number }>('/v1/admin/maintenance/vacuum', body, { timeoutMs: 120_000, ...opts });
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

  codeSearch(query: string, limit = 30, opts: RequestOptions & { offset?: number } = {}) {
    const { offset = 0, ...request } = opts;
    return this.client.postJson<{
      query_entity_id?: string;
      indexed_files?: number;
      indexed_chunks?: number;
      rows?: CodeHit[];
    }>('/v1/code/search', { query, limit, offset }, request);
  }

  async codeSearchPage(query: string, previous?: CodeResults, opts?: RequestOptions): Promise<CodeResults> {
    if (previous && (previous.query !== query || !previous.nextFile)) {
      throw new Error('This search has no matching continuation.');
    }
    // The endpoint counts files on this page only. One extra file proves continuation.
    const { rows } = await this.codeSearch(query, codePageSize + 1, { ...opts, offset: previous?.rows.length ?? 0 });
    return mergeCodePage(query, rows, previous);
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
