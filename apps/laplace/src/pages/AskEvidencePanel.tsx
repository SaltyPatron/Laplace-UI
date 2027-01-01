import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Search } from 'lucide-react';
import { chatApi, type EvidenceClaimItem } from '@laplace/sdk';
import { Badge, Button, DataGrid, Input, SheetCard, StateFrame } from '@laplace/ui';
import styles from './Pages.module.css';

interface EvidenceState {
  target: string;
  entityId: string;
  entityLabel: string;
  items: EvidenceClaimItem[];
  truncated: boolean;
  nextOffset: number | null;
}

const PAGE_SIZE = 40;

/**
 * Paged Ask Evidence Lookup (/v1/evidence/{target}?limit=40&offset=...) with
 * distinct-claim union, honest partial-group labeling, and witness vs claim separation (#2170).
 */
export function AskEvidencePanel({ initialTarget = '' }: { initialTarget?: string }) {
  const [target, setTarget] = useState(initialTarget);
  const [selectedRel, setSelectedRel] = useState<string | null>(null);
  const [state, setState] = useState<EvidenceState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  async function load(append: boolean) {
    const clean = target.trim();
    if (!clean || busy) return;
    if (append && (!state || state.nextOffset == null)) return;

    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setBusy(true);
    setError(null);
    const offset = append ? state!.nextOffset! : 0;

    try {
      const res = await chatApi.evidence(clean, { limit: PAGE_SIZE, offset }, { signal: ac.signal });
      if (ac.signal.aborted) return;
      const incoming = res.evidence ?? [];
      setState((prev) => {
        const base = append && prev ? prev.items : [];
        const seen = new Set(base.map((c) => c.claim_id || `${c.type_id}:${c.object_id}`));
        const merged = [...base];
        for (const item of incoming) {
          const key = item.claim_id || `${item.type_id}:${item.object_id}`;
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(item);
          }
        }
        return {
          target: clean,
          entityId: (res.entity_id ?? prev?.entityId ?? '').toLowerCase(),
          entityLabel: res.entity_label ?? prev?.entityLabel ?? clean,
          items: merged,
          truncated: Boolean(res.truncated),
          nextOffset: res.next_offset ?? null,
        };
      });
      if (!append) setSelectedRel(null);
    } catch (e) {
      if (!ac.signal.aborted) {
        setError(e instanceof Error ? e.message : String(e));
      }
    } finally {
      if (abortRef.current === ac) {
        abortRef.current = null;
        setBusy(false);
      }
    }
  }

  const groups = useMemo(() => {
    const map = new Map<string, EvidenceClaimItem[]>();
    for (const item of state?.items ?? []) {
      const rel = item.type_label || 'related';
      const arr = map.get(rel) ?? [];
      arr.push(item);
      map.set(rel, arr);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  }, [state]);

  const visibleItems = selectedRel ? (groups.find(([rel]) => rel === selectedRel)?.[1] ?? []) : (state?.items ?? []);
  const truncated = Boolean(state?.truncated);

  return (
    <SheetCard
      title={state ? `Evidence Claims · ${state.entityLabel}` : 'Substrate Evidence Lookup (/v1/evidence)'}
      subtitle="Paged outgoing claims ordered deterministically by confidence and claim ID — partial groups are labeled explicitly"
      icon={<BookOpen size={16} />}
      coverage={
        state
          ? {
              loaded: state.items.length,
              total: truncated ? null : state.items.length,
              truncated,
              truncationReason: truncated ? 'limit' : null,
              scope: selectedRel
                ? `${visibleItems.length}${truncated ? '+ loaded (partial)' : ''} in “${selectedRel}”`
                : 'distinct outgoing claims',
            }
          : null
      }
      actions={
        state?.entityId && /^[0-9a-f]{32}$/.test(state.entityId) ? (
          <Link to={`/entity/${state.entityId}`}>
            <Button size="sm" variant="secondary">Open Character Sheet</Button>
          </Link>
        ) : undefined
      }
    >
      <div className={styles.searchRow}>
        <div className={styles.searchInput}>
          <Input
            type="search"
            aria-label="Evidence target"
            placeholder="Look up attested claims for any word, concept, or 32-hex ID (e.g. dog, king, river)…"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void load(false);
            }}
          />
        </div>
        <Button variant="primary" icon={<Search size={14} />} disabled={busy || !target.trim()} onClick={() => void load(false)}>
          {busy ? 'Loading…' : 'Look up'}
        </Button>
      </div>

      <StateFrame
        status={busy && !state ? 'loading' : error ? 'error' : !state ? 'idle' : state.items.length ? 'ready' : 'empty'}
        error={error ? new Error(error) : null}
        emptyMessage={state ? `No outgoing claims recorded for “${state.entityLabel}”.` : undefined}
        onRetry={() => void load(Boolean(state && state.nextOffset != null))}
      >
        {state && state.items.length > 0 && (
          <>
            <div className={styles.rowBar} role="group" aria-label="Filter evidence relations">
              <Button size="sm" variant={selectedRel === null ? 'primary' : 'secondary'} onClick={() => setSelectedRel(null)}>
                All claims ({state.items.length}{truncated ? ' loaded' : ''})
              </Button>
              {groups.map(([rel, rows]) => (
                <Button
                  key={rel}
                  size="sm"
                  variant={selectedRel === rel ? 'primary' : 'secondary'}
                  onClick={() => setSelectedRel(selectedRel === rel ? null : rel)}
                >
                  {rel} ({rows.length}{truncated ? '+ partial' : ''})
                </Button>
              ))}
            </div>

            <DataGrid
              label="Evidence claims"
              rows={visibleItems}
              rowKey={(c, i) => c.claim_id || `${c.type_id}:${c.object_id}:${i}`}
              columns={[
                { key: 'rel', label: 'Relation', render: (c) => <Badge tone="accent">{c.type_label}</Badge> },
                {
                  key: 'obj',
                  label: 'Object',
                  render: (c) =>
                    /^[0-9a-f]{32}$/i.test(c.object_id) ? (
                      <Link to={`/entity/${c.object_id.toLowerCase()}`}>{c.object_label || c.object_id.slice(0, 12)}</Link>
                    ) : (
                      <span>{c.object_label}</span>
                    ),
                },
                { key: 'mu', label: 'Confidence', render: (c) => <code>{c.eff_mu != null ? Number(c.eff_mu).toFixed(3) : '—'}</code> },
                { key: 'wit', label: 'Witnesses', render: (c) => <code>{c.witness_count != null ? c.witness_count.toLocaleString() : '—'}</code> },
                { key: 'src', label: 'Sources', render: (c) => <span>{c.source_label || '—'}</span> },
              ]}
            />

            {truncated && state.nextOffset != null && (
              <div className={styles.rowBar}>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => void load(true)}>
                  {busy ? 'Loading more…' : `Load more claims (from #${state.nextOffset + 1})`}
                </Button>
                <Badge tone="contested">Partial read — additional relations or claims may appear on later pages</Badge>
              </div>
            )}
          </>
        )}
      </StateFrame>
    </SheetCard>
  );
}
