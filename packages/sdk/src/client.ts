import { serializeThemeForSubstrate, type LaplaceThemeV1 } from '@laplace/tokens';

export class LaplaceApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;
  readonly retryable: boolean;
  readonly payload?: unknown;

  constructor(
    message: string,
    opts: { status: number; code?: string; requestId?: string | null; retryable?: boolean; payload?: unknown },
  ) {
    super(message);
    this.name = 'LaplaceApiError';
    this.status = opts.status;
    this.code = opts.code ?? `http_${opts.status}`;
    this.requestId = opts.requestId ?? null;
    this.retryable = opts.retryable ?? (opts.status === 408 || opts.status === 429 || opts.status >= 500);
    this.payload = opts.payload;
  }
}

export class PaymentRequiredError extends LaplaceApiError {
  readonly serviceId: string | null;

  constructor(message: string, opts: { requestId?: string | null; serviceId?: string | null } = {}) {
    super(message, { status: 402, code: 'payment_required', requestId: opts.requestId, retryable: false });
    this.name = 'PaymentRequiredError';
    this.serviceId = opts.serviceId ?? null;
  }
}

export interface RequestOptions {
  tenant?: string | null;
  quoteId?: string | null;
  operatorToken?: string | null;
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

export interface LaplaceClientConfig {
  baseUrl: string;
  defaultTimeoutMs: number;
  getTenant?: () => string | null;
  getQuoteId?: () => string | null;
  onAuthExpired?: () => void;
}

const DEFAULT_TIMEOUT_MS = 25_000;

function combineSignals(caller?: AbortSignal, timeoutMs?: number): { signal: AbortSignal; cleanup: () => void; timedOut: () => boolean } {
  const controller = new AbortController();
  let didTimeout = false;

  const onCallerAbort = () => controller.abort(caller?.reason);
  if (caller) {
    if (caller.aborted) {
      controller.abort(caller.reason);
    } else {
      caller.addEventListener('abort', onCallerAbort, { once: true });
    }
  }

  let timer: ReturnType<typeof setTimeout> | null = null;
  if (timeoutMs && timeoutMs > 0) {
    timer = setTimeout(() => {
      didTimeout = true;
      controller.abort(new Error(`Request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  }

  return {
    signal: controller.signal,
    timedOut: () => didTimeout,
    cleanup: () => {
      if (timer) clearTimeout(timer);
      caller?.removeEventListener('abort', onCallerAbort);
    },
  };
}

export class LaplaceClient {
  private readonly cfg: LaplaceClientConfig;

  constructor(config: Partial<LaplaceClientConfig> = {}) {
    this.cfg = {
      baseUrl: config.baseUrl ?? '',
      defaultTimeoutMs: config.defaultTimeoutMs ?? DEFAULT_TIMEOUT_MS,
      getTenant: config.getTenant,
      getQuoteId: config.getQuoteId,
      onAuthExpired: config.onAuthExpired,
    };
  }

  url(path: string): string {
    return `${this.cfg.baseUrl}${path}`;
  }

  /** Immutable BLAKE3-addressed media URL for realized image/audio/video entities. */
  mediaUrl(entityId: string, opts?: { frame?: number; thumb?: boolean; format?: string }): string {
    const params = new URLSearchParams();
    if (opts?.thumb) params.set('thumb', 'true');
    else if (opts?.frame != null) params.set('frame', String(opts.frame));
    if (opts?.format) params.set('format', opts.format);
    const qs = params.toString();
    return this.url(`/v1/explore/entities/${entityId.toLowerCase()}/media${qs ? `?${qs}` : ''}`);
  }

  async getJson<T>(path: string, opts: RequestOptions = {}): Promise<T> {
    return this.requestJson<T>('GET', path, undefined, opts);
  }

  async postJson<T>(path: string, body: unknown, opts: RequestOptions = {}): Promise<T> {
    return this.requestJson<T>('POST', path, body, opts);
  }

  async putJson<T>(path: string, body: unknown, opts: RequestOptions = {}): Promise<T> {
    return this.requestJson<T>('PUT', path, body, opts);
  }

  async deleteJson<T>(path: string, opts: RequestOptions = {}): Promise<T> {
    return this.requestJson<T>('DELETE', path, undefined, opts);
  }

  async getArrayBuffer(path: string, opts: RequestOptions = {}): Promise<ArrayBuffer> {
    const headers: Record<string, string> = { ...(opts.headers ?? {}) };
    const tenant = opts.tenant ?? this.cfg.getTenant?.();
    if (tenant) headers['X-Laplace-Tenant'] = tenant;
    const { signal, cleanup, timedOut } = combineSignals(opts.signal, opts.timeoutMs ?? 60_000);
    try {
      const response = await fetch(this.url(path), { method: 'GET', headers, credentials: 'include', signal });
      if (!response.ok) throw new LaplaceApiError(response.statusText || `Request failed (${response.status})`, { status: response.status });
      return await response.arrayBuffer();
    } catch (err) {
      if (timedOut()) throw new LaplaceApiError('Binary fetch timed out.', { status: 408, code: 'timeout', retryable: true });
      throw err;
    } finally {
      cleanup();
    }
  }

  async postBinary<T>(path: string, body: BodyInit, contentType = 'application/octet-stream', opts: RequestOptions = {}): Promise<T> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': contentType,
      ...(opts.headers ?? {}),
    };
    const tenant = opts.tenant ?? this.cfg.getTenant?.();
    const quoteId = opts.quoteId ?? this.cfg.getQuoteId?.();
    if (tenant) headers['X-Laplace-Tenant'] = tenant;
    if (quoteId) headers['X-Laplace-Quote'] = quoteId;
    const { signal, cleanup, timedOut } = combineSignals(opts.signal, opts.timeoutMs ?? 120_000);
    try {
      const response = await fetch(this.url(path), { method: 'POST', headers, body, credentials: 'include', signal });
      if (!response.ok) {
        let message = response.statusText || `Upload failed (${response.status})`;
        try {
          const payload = (await response.json()) as { error?: string | { message?: string }; message?: string };
          if (typeof payload.message === 'string') message = payload.message;
          else if (typeof payload.error === 'string') message = payload.error;
          else if (payload.error && typeof payload.error.message === 'string') message = payload.error.message;
        } catch { /* non-JSON */ }
        throw new LaplaceApiError(message, { status: response.status });
      }
      return (await response.json()) as T;
    } catch (err) {
      if (timedOut()) throw new LaplaceApiError('Binary upload timed out.', { status: 408, code: 'timeout', retryable: true });
      throw err;
    } finally {
      cleanup();
    }
  }

  /**
   * Admits a user's canonical LaplaceThemeV1 into the Laplace substrate as a content-addressed
   * entity so themes are preserved, versioned, and shareable by BLAKE3 ID.
   */
  async admitTheme(theme: LaplaceThemeV1, opts: RequestOptions = {}): Promise<{ file_id: string; content_id: string }> {
    const safeSlug = theme.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom-theme';
    return this.postJson<{ file_id: string; content_id: string }>(
      '/v1/content/text',
      {
        name: `${safeSlug}.laplace-theme.json`,
        path: `themes/${safeSlug}.laplace-theme.json`,
        text: serializeThemeForSubstrate(theme),
      },
      opts,
    );
  }

  private async requestJson<T>(method: string, path: string, body: unknown, opts: RequestOptions): Promise<T> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(opts.headers ?? {}),
    };
    const tenant = opts.tenant ?? this.cfg.getTenant?.();
    const quoteId = opts.quoteId ?? this.cfg.getQuoteId?.();
    if (tenant) headers['X-Laplace-Tenant'] = tenant;
    if (quoteId) headers['X-Laplace-Quote'] = quoteId;
    if (opts.operatorToken) headers['X-Laplace-Operator-Token'] = opts.operatorToken;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const { signal, cleanup, timedOut } = combineSignals(opts.signal, opts.timeoutMs ?? this.cfg.defaultTimeoutMs);
    try {
      const response = await fetch(this.url(path), {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        credentials: 'include',
        signal,
      });

      const requestId = response.headers.get('x-request-id') ?? response.headers.get('x-laplace-request-id');

      if (!response.ok) {
        let message = response.statusText || `Request failed (${response.status})`;
        let code: string | undefined;
        let serviceId: string | null = null;
        let errorPayload: unknown;
        try {
          const payload = (await response.json()) as { error?: string | { message?: string; code?: string }; message?: string; service_id?: string };
          errorPayload = payload;
          if (typeof payload.message === 'string') message = payload.message;
          else if (typeof payload.error === 'string') message = payload.error;
          else if (payload.error && typeof payload.error.message === 'string') {
            message = payload.error.message;
            code = payload.error.code;
          }
          if (typeof payload.service_id === 'string') serviceId = payload.service_id;
        } catch {
          /* non-JSON error body */
        }
        if (response.status === 401) this.cfg.onAuthExpired?.();
        if (response.status === 402) throw new PaymentRequiredError(message, { requestId, serviceId });
        throw new LaplaceApiError(message, { status: response.status, code, requestId, payload: errorPayload });
      }

      if (response.status === 204) return undefined as T;
      return (await response.json()) as T;
    } catch (err) {
      if (timedOut()) {
        throw new LaplaceApiError('The read timed out before the server completed it.', {
          status: 408,
          code: 'timeout',
          retryable: true,
        });
      }
      throw err;
    } finally {
      cleanup();
    }
  }
}

export const defaultClient = new LaplaceClient();
