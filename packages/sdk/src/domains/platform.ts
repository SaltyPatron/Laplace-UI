import { defaultClient, type LaplaceClient, type RequestOptions } from '../client.js';

export class AdminApi {
  constructor(private readonly client: LaplaceClient = defaultClient) {}

  access(opts?: RequestOptions) {
    return this.client.getJson<{
      platform?: { role?: string; permissions?: string[] };
      roles?: string[];
    }>('/v1/access', opts);
  }

  ingestSources(opts?: RequestOptions) {
    return this.client.getJson<{ sources?: Record<string, unknown>[] }>('/v1/admin/ingest/sources', opts);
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

  startIngest(payload: { sources: string[]; allow_opt_in?: boolean }, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/admin/ingest/start', payload, opts);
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
    return this.client.postJson<Record<string, unknown>>(
      `/v1/account/workspaces/${encodeURIComponent(tenantId)}/select`,
      {},
      opts,
    );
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

  codeSearch(query: string, limit = 30, opts?: RequestOptions) {
    return this.client.postJson<{ hits?: Record<string, unknown>[]; total?: number | null; truncated?: boolean }>(
      '/v1/code/search',
      { query, limit },
      opts,
    );
  }

  codeComplete(payload: { prompt: string; path?: string; language?: string; ooda_rounds?: number }, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/code/completions', payload, { timeoutMs: 60_000, ...opts });
  }

  compileRecipe(source: string, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/recipe/compile', { source }, opts);
  }

  billingPlans(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/v1/billing/plans', opts);
  }

  billingUsage(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/v1/billing/usage', opts);
  }

  billingKeys(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/v1/billing/keys', opts);
  }

  royalties(opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>('/v1/billing/royalties', opts);
  }
}

export class ArenaApi {
  constructor(private readonly client: LaplaceClient = defaultClient) {}

  challenge(mode: string, opts?: RequestOptions) {
    return this.client.getJson<Record<string, unknown>>(`/v1/arena/challenge?mode=${encodeURIComponent(mode)}`, opts);
  }

  combine(a: string, b: string, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/arena/combine', { a, b }, opts);
  }

  highwayStep(payload: Record<string, unknown>, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/arena/highway-step', payload, opts);
  }

  verify(payload: Record<string, unknown>, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/arena/verify', payload, opts);
  }

  competitions(opts?: RequestOptions) {
    return this.client.getJson<{ competitions?: Record<string, unknown>[]; total?: number | null; truncated?: boolean }>(
      '/v1/competitions',
      opts,
    );
  }

  competitionFormats(opts?: RequestOptions) {
    return this.client.getJson<{ formats?: Record<string, unknown>[] }>('/v1/competitions/formats', opts);
  }

  createCompetition(payload: Record<string, unknown>, opts?: RequestOptions) {
    return this.client.postJson<Record<string, unknown>>('/v1/competitions', payload, opts);
  }
}

export const adminApi = new AdminApi();
export const workspaceApi = new WorkspaceApi();
export const arenaApi = new ArenaApi();
