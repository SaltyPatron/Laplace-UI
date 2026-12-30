import { useCallback, useEffect, useRef, useState } from 'react';
import { LaplaceApiError, PaymentRequiredError } from './client.js';
import { sharedCache, type SubstrateCache } from './cache.js';
import type { ResourceStatus } from './types.js';

export interface UseResourceOptions<T> {
  key: string;
  read: (signal: AbortSignal) => Promise<T>;
  enabled?: boolean;
  ttlMs?: number;
  cache?: SubstrateCache;
  isEmpty?: (data: T) => boolean;
  isPartial?: (data: T) => boolean;
}

export interface ResourceState<T> {
  status: ResourceStatus;
  data: T | null;
  error: unknown;
  busy: boolean;
  reload: (force?: boolean) => void;
  cancel: () => void;
}

/**
 * Canonical 8-state data reader with inflight dedup, stale-result rejection,
 * explicit cancellation, and independent retry.
 */
export function useResource<T>(opts: UseResourceOptions<T>): ResourceState<T> {
  const { key, read, enabled = true, ttlMs, cache = sharedCache, isEmpty, isPartial } = opts;
  const readRef = useRef(read);
  readRef.current = read;
  const isEmptyRef = useRef(isEmpty);
  isEmptyRef.current = isEmpty;
  const isPartialRef = useRef(isPartial);
  isPartialRef.current = isPartial;

  const [tick, setTick] = useState(0);
  const forceNext = useRef(false);
  const activeController = useRef<AbortController | null>(null);
  const [state, setState] = useState<{ status: ResourceStatus; data: T | null; error: unknown }>(() => {
    const cached = enabled ? cache.get<T>(key) : undefined;
    if (cached !== undefined) {
      const status: ResourceStatus = isEmpty?.(cached)
        ? 'empty'
        : isPartial?.(cached)
          ? 'partial'
          : 'ready';
      return { status, data: cached, error: null };
    }
    return { status: enabled ? 'loading' : 'idle', data: null, error: null };
  });

  useEffect(() => {
    if (!enabled) {
      setState((prev) => (prev.status === 'idle' ? prev : { status: 'idle', data: null, error: null }));
      return;
    }

    const controller = new AbortController();
    activeController.current = controller;
    const force = forceNext.current;
    forceNext.current = false;

    const cached = !force ? cache.get<T>(key) : undefined;
    if (cached !== undefined) {
      const status: ResourceStatus = isEmptyRef.current?.(cached)
        ? 'empty'
        : isPartialRef.current?.(cached)
          ? 'partial'
          : 'ready';
      setState({ status, data: cached, error: null });
      return () => {
        if (activeController.current === controller) activeController.current = null;
      };
    }

    setState((prev) => ({ status: 'loading', data: prev.data, error: null }));
    let live = true;

    void cache
      .read(key, (sig) => readRef.current(sig), { signal: controller.signal, ttlMs, force })
      .then((data) => {
        if (!live || controller.signal.aborted) return;
        const status: ResourceStatus = isEmptyRef.current?.(data)
          ? 'empty'
          : isPartialRef.current?.(data)
            ? 'partial'
            : 'ready';
        setState({ status, data, error: null });
      })
      .catch((error: unknown) => {
        if (!live) return;
        if (controller.signal.aborted) {
          setState((prev) => ({ status: 'cancelled', data: prev.data, error: null }));
          return;
        }
        if (
          error instanceof PaymentRequiredError ||
          (error instanceof LaplaceApiError && (error.status === 401 || error.status === 403))
        ) {
          setState((prev) => ({ status: 'gated', data: prev.data, error }));
          return;
        }
        setState((prev) => ({ status: 'error', data: prev.data, error }));
      });

    return () => {
      live = false;
      controller.abort();
      if (activeController.current === controller) activeController.current = null;
    };
  }, [key, enabled, ttlMs, cache, tick]);

  const reload = useCallback((force = true) => {
    forceNext.current = force;
    setTick((n) => n + 1);
  }, []);

  const cancel = useCallback(() => {
    activeController.current?.abort();
  }, []);

  return {
    status: state.status,
    data: state.data,
    error: state.error,
    busy: state.status === 'loading',
    reload,
    cancel,
  };
}
