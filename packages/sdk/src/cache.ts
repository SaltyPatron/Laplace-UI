/**
 * Keyed SWR + inflight-coalescing cache with reference-counted AbortSignal cancellation.
 * Solves duplicate concurrent fetches across Character Sheet cards and prevents stale reads
 * from surviving workspace/authority switches.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

interface InflightEntry<T> {
  controller: AbortController;
  promise: Promise<T>;
  readers: number;
}

export class SubstrateCache {
  private readonly settled = new Map<string, CacheEntry<unknown>>();
  private readonly inflight = new Map<string, InflightEntry<unknown>>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;

  constructor(opts: { maxEntries?: number; defaultTtlMs?: number } = {}) {
    this.maxEntries = opts.maxEntries ?? 128;
    this.defaultTtlMs = opts.defaultTtlMs ?? 20_000;
  }

  get<T>(key: string): T | undefined {
    const hit = this.settled.get(key);
    if (!hit) return undefined;
    if (hit.expiresAt <= Date.now()) {
      this.settled.delete(key);
      return undefined;
    }
    return hit.value as T;
  }

  async read<T>(
    key: string,
    loader: (signal: AbortSignal) => Promise<T>,
    opts: { signal?: AbortSignal; ttlMs?: number; force?: boolean } = {},
  ): Promise<T> {
    opts.signal?.throwIfAborted();
    if (!opts.force) {
      const cached = this.get<T>(key);
      if (cached !== undefined) return cached;
    }

    let active = this.inflight.get(key) as InflightEntry<T> | undefined;
    if (!active) {
      const controller = new AbortController();
      const ttl = opts.ttlMs ?? this.defaultTtlMs;
      const promise = loader(controller.signal).then((value) => {
        if (ttl > 0) this.set(key, value, ttl);
        return value;
      });
      active = { controller, promise, readers: 0 };
      this.inflight.set(key, active);
      const cleanup = () => {
        if (this.inflight.get(key) === active) this.inflight.delete(key);
      };
      void promise.then(cleanup, cleanup);
    }

    const entry = active;
    entry.readers += 1;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      entry.readers -= 1;
      if (entry.readers <= 0) {
        if (this.inflight.get(key) === entry) this.inflight.delete(key);
        entry.controller.abort();
      }
    };

    const signal = opts.signal;
    if (!signal) {
      try {
        return await entry.promise;
      } finally {
        release();
      }
    }

    let onAbort: (() => void) | null = null;
    const abortPromise = new Promise<never>((_, reject) => {
      onAbort = () => {
        release();
        reject(signal.reason ?? new DOMException('The operation was aborted.', 'AbortError'));
      };
      signal.addEventListener('abort', onAbort, { once: true });
    });

    try {
      const result = await Promise.race([entry.promise, abortPromise]);
      signal.throwIfAborted();
      return result;
    } finally {
      if (onAbort) signal.removeEventListener('abort', onAbort);
      release();
    }
  }

  set<T>(key: string, value: T, ttlMs = this.defaultTtlMs): void {
    this.settled.delete(key);
    this.settled.set(key, { value, expiresAt: Date.now() + ttlMs });
    while (this.settled.size > this.maxEntries) {
      const oldest = this.settled.keys().next().value;
      if (oldest === undefined) break;
      this.settled.delete(oldest);
    }
  }

  invalidate(prefix?: string): void {
    if (!prefix) {
      this.settled.clear();
      for (const entry of this.inflight.values()) entry.controller.abort();
      this.inflight.clear();
      return;
    }
    for (const k of [...this.settled.keys()]) {
      if (k.startsWith(prefix)) this.settled.delete(k);
    }
  }
}

export const sharedCache = new SubstrateCache();
