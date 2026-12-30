import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import clsx from 'clsx';
import { searchApi, type BrowseHit } from '@laplace/sdk';
import { Badge } from '../primitives/Badge.js';
import { Button } from '../primitives/Button.js';
import { Input } from '../primitives/Input.js';
import styles from './CommandBar.module.css';

export interface CommandAction {
  id: string;
  label: string;
  category: string;
  href: string;
}

export interface CommandBarProps {
  open: boolean;
  actions?: readonly CommandAction[];
  onClose: () => void;
  onSelectHref: (href: string) => void;
  onSelectEntity?: (idHex: string, label: string) => void;
}

/**
 * Global Ctrl+K omnibox searching live substrate entities + product actions.
 * Supports ArrowUp/ArrowDown/Enter/Escape cleanly (#2158).
 */
export function CommandBar({ open, actions = [], onClose, onSelectHref, onSelectEntity }: CommandBarProps) {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<BrowseHit[]>([]);
  const [busy, setBusy] = useState(false);
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    if (!open) return;
    setCursor(0);
  }, [open, query]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setHits([]);
      setBusy(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setBusy(true);
      void searchApi
        .browse({ query: trimmed, limit: 12, capacity: 512 }, { signal: controller.signal, timeoutMs: 8_000 })
        .then((res) => {
          if (!controller.signal.aborted) setHits(res.hits ?? []);
        })
        .catch(() => {
          if (!controller.signal.aborted) setHits([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setBusy(false);
        });
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  if (!open) return null;

  const qLower = query.trim().toLowerCase();
  const matchedActions = actions.filter(
    (a) => !qLower || a.label.toLowerCase().includes(qLower) || a.category.toLowerCase().includes(qLower),
  );
  const rows: ({ kind: 'entity'; hit: BrowseHit } | { kind: 'action'; action: CommandAction })[] = [
    ...hits.map((hit) => ({ kind: 'entity' as const, hit })),
    ...matchedActions.map((action) => ({ kind: 'action' as const, action })),
  ];

  function activate(idx: number) {
    const row = rows[idx];
    if (!row) return;
    onClose();
    if (row.kind === 'entity') {
      if (onSelectEntity) onSelectEntity(row.hit.id_hex, row.hit.label);
      else onSelectHref(`/entity/${row.hit.id_hex}`);
    } else {
      onSelectHref(row.action.href);
    }
  }

  return (
    <div className={styles.backdrop} role="presentation" onClick={onClose}>
      <div
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label="Command and entity search"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setCursor((c) => Math.min(Math.max(0, rows.length - 1), c + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setCursor((c) => Math.max(0, c - 1));
          } else if (e.key === 'Enter' && rows.length > 0) {
            e.preventDefault();
            activate(cursor);
          }
        }}
      >
        <div className={styles.inputRow}>
          <Search size={16} aria-hidden="true" />
          <Input
            type="search"
            autoFocus
            placeholder="Search any entity, BLAKE3 ID, logo, word, player, or page…"
            aria-label="Command and entity search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Button variant="ghost" size="sm" aria-label="Close" icon={<X size={15} />} onClick={onClose} />
        </div>
        <div className={styles.list} role="listbox">
          {busy && <div className={styles.itemMeta}>Searching substrate…</div>}
          {!busy && rows.length === 0 && (
            <div className={styles.itemMeta}>
              {query.trim() ? `No matches for “${query.trim()}”.` : 'Type to search entities or choose a destination.'}
            </div>
          )}
          {rows.map((row, idx) => (
            <button
              key={row.kind === 'entity' ? `e:${row.hit.id_hex}` : `a:${row.action.id}`}
              type="button"
              role="option"
              aria-selected={idx === cursor}
              className={clsx(styles.item, idx === cursor && styles.active)}
              onMouseEnter={() => setCursor(idx)}
              onClick={() => activate(idx)}
            >
              <span>{row.kind === 'entity' ? row.hit.label || row.hit.id_hex : row.action.label}</span>
              <Badge tone={row.kind === 'entity' ? 'accent' : 'neutral'}>
                {row.kind === 'entity' ? row.hit.type ?? 'entity' : row.action.category}
              </Badge>
            </button>
          ))}
        </div>
        <footer className={styles.foot}>
          <span>↑↓ Navigate · Enter Open Character Sheet · Esc Close</span>
          <span>{rows.length} results</span>
        </footer>
      </div>
    </div>
  );
}
