import type { ReactNode } from 'react';
import { AlertCircle, Ban, Lock, RefreshCw } from 'lucide-react';
import clsx from 'clsx';
import { LaplaceApiError, type ResourceStatus } from '@laplace/sdk';
import { Button } from '../primitives/Button.js';
import styles from './StateFrame.module.css';

export interface StateFrameProps {
  status: ResourceStatus;
  error?: unknown;
  emptyMessage?: string;
  loadingLabel?: string;
  onRetry?: () => void;
  onCancel?: () => void;
  gatedAction?: ReactNode;
  children?: ReactNode;
}

/**
 * Canonical honest state presenter ([data-state]) solving ERR-1, #2080, #2150, #2179.
 * Never conflates a timeout, failure, or active filter with "nothing recorded".
 */
export function StateFrame({
  status,
  error,
  emptyMessage = 'No records returned for this scope.',
  loadingLabel = 'Reading substrate…',
  onRetry,
  onCancel,
  gatedAction,
  children,
}: StateFrameProps) {
  if (status === 'ready' || status === 'partial') return <>{children}</>;
  if (status === 'idle') return null;

  if (status === 'loading') {
    return (
      <div className={styles.frame} data-state="loading" role="status" aria-live="polite">
        <div className={styles.row}>
          <span>{loadingLabel}</span>
          {onCancel && (
            <Button variant="ghost" size="sm" onClick={onCancel}>
              Stop
            </Button>
          )}
        </div>
        <div className={styles.skeleton} aria-hidden="true">
          <div className={styles.bar} />
          <div className={clsx(styles.bar, styles.short)} />
        </div>
      </div>
    );
  }

  if (status === 'empty') {
    return (
      <div className={styles.frame} data-state="empty" role="status">
        <span>{emptyMessage}</span>
      </div>
    );
  }

  if (status === 'cancelled') {
    return (
      <div className={styles.frame} data-state="cancelled" role="status">
        <div className={styles.row}>
          <span className={styles.lead}>
            <Ban size={15} aria-hidden="true" /> Read stopped before completion.
          </span>
          {onRetry && (
            <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={onRetry}>
              Read again
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (status === 'gated') {
    const isUnauthorized = error instanceof LaplaceApiError && error.status === 401;
    const isForbidden = error instanceof LaplaceApiError && error.status === 403;
    const returnUrl =
      typeof window !== 'undefined' ? encodeURIComponent(window.location.pathname + window.location.search) : '%2F';
    const message = isUnauthorized
      ? 'Sign in to inspect the live Laplace substrate.'
      : isForbidden
        ? error.message || 'Your current workspace role does not include permission for this view.'
        : 'Authorization or metered quote required for this read.';
    return (
      <div className={clsx(styles.frame, styles.gated)} data-state="gated" role="status">
        <div className={styles.row}>
          <span className={styles.lead}>
            <Lock size={15} aria-hidden="true" /> {message}
          </span>
          {gatedAction ??
            (isUnauthorized && (
              <div className={styles.row}>
                <a href={`/v1/auth/login/microsoft?returnUrl=${returnUrl}`} referrerPolicy="no-referrer">
                  <Button variant="primary" size="sm">
                    Sign in with Microsoft
                  </Button>
                </a>
                <a href={`/v1/auth/login/google?returnUrl=${returnUrl}`} referrerPolicy="no-referrer">
                  <Button variant="secondary" size="sm">
                    Sign in with Google
                  </Button>
                </a>
              </div>
            ))}
        </div>
      </div>
    );
  }

  const message =
    error instanceof LaplaceApiError
      ? error.message
      : error instanceof Error
        ? error.message
        : 'The read could not be completed.';
  const requestId = error instanceof LaplaceApiError ? error.requestId : null;

  return (
    <div className={clsx(styles.frame, styles.error)} data-state="error" role="alert">
      <div className={styles.row}>
        <span className={styles.lead}>
          <AlertCircle size={15} aria-hidden="true" /> {message}
        </span>
        {onRetry && (
          <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
      {requestId && (
        <details className={styles.details}>
          <summary>Diagnostic details</summary>
          <code>request_id: {requestId}</code>
        </details>
      )}
    </div>
  );
}
