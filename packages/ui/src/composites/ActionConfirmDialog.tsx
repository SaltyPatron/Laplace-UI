import { useEffect, type ReactNode } from 'react';
import { Button } from '../primitives/Button.js';
import styles from './ActionConfirmDialog.module.css';

export interface ActionConfirmDialogProps {
  open: boolean;
  title: string;
  summary: string;
  effects: readonly string[];
  confirmLabel: string;
  destructive?: boolean;
  busy?: boolean;
  children?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Explicit write/destructive confirmation modal (#2164, ADM-3).
 * Always names what the operation will mutate before execution.
 */
export function ActionConfirmDialog({
  open,
  title,
  summary,
  effects,
  confirmLabel,
  destructive = false,
  busy = false,
  children,
  onConfirm,
  onCancel,
}: ActionConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div className={styles.backdrop} role="presentation" onClick={() => !busy && onCancel()}>
      <div
        className={styles.dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-dialog-title" className={styles.title}>
          {title}
        </h2>
        <p className={styles.body}>{summary}</p>
        {effects.length > 0 && (
          <ul className={styles.effects}>
            {effects.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
        {children}
        <div className={styles.actions}>
          <Button variant="ghost" disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
          <Button variant={destructive ? 'danger' : 'primary'} disabled={busy} onClick={onConfirm}>
            {busy ? 'Working…' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
