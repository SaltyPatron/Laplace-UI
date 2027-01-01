import { defaultClient, LaplaceApiError, type LaplaceClient, type RequestOptions } from '../client.js';
import { codePageSize, mergeCodePage, type CodeHit, type CodeResults } from './codePage.js';
export type { CodeHit, CodeResults } from './codePage.js';

export interface CodeSymbolContextReceipt {
  status: string;
  code_path?: string | null;
  loaded: number;
  truncated: boolean;
  next_offset?: number | null;
  page_size: number;
  max_symbols: number;
  symbols: { file_id_hex: string; unit_id_hex: string; file_path: string; kind: string; name: string; matched_key_count: number }[];
  error?: string | null;
}

export interface CodeCheckStageReceipt {
  kind: 'syntax' | 'build' | 'behavior' | 'regression' | string;
  status: 'passed' | 'failed' | 'timed_out' | 'unavailable' | 'untested' | string;
  tool?: string | null;
  transport_status?: string | null;
  exit_code?: number | null;
  elapsed_ms?: number | null;
  candidate_id?: string | null;
  reason?: string | null;
}

export interface CodeAttemptReceipt {
  attempt: number;
  candidate_id: string;
  verified: boolean;
  tool: string;
  tool_available: boolean;
  timed_out: boolean;
  exit_code: number;
  stdout: string;
  stderr: string;
  check_kind?: string | null;
  transport_status?: string | null;
  elapsed_ms?: number | null;
  syntax_passed?: boolean | null;
  behavior_status?: string | null;
}

export interface CodeCompletionResponse {
  id: string;
  object: string;
  model: string;
  code_language: string;
  code: string;
  candidate_id?: string | null;
  verified: boolean;
  failure_kind?: string | null;
  disposition?: string | null;
  checks?: CodeCheckStageReceipt[] | null;
  attempts: CodeAttemptReceipt[];
  symbol_context?: CodeSymbolContextReceipt | null;
  [key: string]: unknown;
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

  async codeComplete(
    payload: {
      prompt: string;
      model?: string;
      code_language?: string;
      code_path?: string;
      code_text?: string;
      verify_cmd?: string;
      max_attempts?: number;
      envelope?: string;
    },
    opts?: RequestOptions,
  ): Promise<CodeCompletionResponse> {
    const body = {
      model: payload.model ?? 'laplace-code-001',
      prompt: payload.prompt,
      code_language: payload.code_language ?? 'c',
      ...(payload.code_path ? { code_path: payload.code_path } : {}),
      ...(payload.code_text ? { code_text: payload.code_text } : {}),
      ...(payload.verify_cmd ? { verify_cmd: payload.verify_cmd } : {}),
      ...(payload.max_attempts != null ? { max_attempts: payload.max_attempts } : {}),
      ...(payload.envelope ? { envelope: payload.envelope } : {}),
    };
    try {
      return await this.client.postJson<CodeCompletionResponse>('/v1/code/completions', body, { timeoutMs: 60_000, ...opts });
    } catch (err) {
      if (err instanceof LaplaceApiError && (err.status === 422 || err.status === 503)) {
        const p = err.payload as Partial<CodeCompletionResponse> | undefined;
        if (p && p.object === 'code.completion') return p as CodeCompletionResponse;
      }
      throw err;
    }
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

export const workspaceApi = new WorkspaceApi();
