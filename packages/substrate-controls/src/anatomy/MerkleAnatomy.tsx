import { useState, type ReactNode } from 'react';
import { entityApi, useResource, type EntityRef, type RawEntityDetail } from '@laplace/sdk';
import { Badge, Button, StateFrame } from '@laplace/ui';
import { EntityChip } from '../core/EntityChip.js';
import styles from './MerkleAnatomy.module.css';

function highlightTerm(text: string, term: string): ReactNode {
  if (!term || term.length < 2) return text;
  const idx = text.toLowerCase().indexOf(term.toLowerCase());
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className={styles.highlight}>{text.slice(idx, idx + term.length)}</mark>
      {text.slice(idx + term.length)}
    </>
  );
}

export interface MerkleAnatomyProps {
  entityId: string;
  label: string;
  raw: RawEntityDetail;
  onSelectEntity?: (entity: EntityRef) => void;
}

/**
 * Plane 2 Merkle DAG inspector:
 * - Appears in (live paged containers with <mark> highlight — CONT-1..3, #2169)
 * - Made of (ordered children with RLE run counts)
 * - Next to (direct trajectory adjacency with direction & path counts — #2172)
 * - Occurs with (co-occurrence peers with explicit PathsExamined / PathsTotal / Truncated disclosure — #2172)
 */
export function MerkleAnatomy({ entityId, label, raw, onSelectEntity }: MerkleAnatomyProps) {
  const [view, setView] = useState<'appears-in' | 'made-of' | 'next-to' | 'occurs-with'>('appears-in');
  const [offset, setOffset] = useState(0);
  const limit = 25;

  const containers = useResource({
    key: `containers:${entityId}:${offset}:${limit}`,
    enabled: view === 'appears-in',
    read: (signal) => entityApi.fetchContainers(entityId, { offset, limit }, { signal }),
    isEmpty: (d) => (d.containers?.length ?? 0) === 0,
  });

  const adjacency = useResource({
    key: `adjacency:${entityId}`,
    enabled: view === 'next-to',
    read: (signal) => entityApi.fetchAdjacency(entityId, 40, { signal }),
    isEmpty: (d) => (d.items?.length ?? 0) === 0,
  });

  const cooccurrence = useResource({
    key: `cooccurrence:${entityId}`,
    enabled: view === 'occurs-with',
    read: (signal) => entityApi.fetchCooccurrence(entityId, 40, { signal }),
    isEmpty: (d) => (d.items?.length ?? 0) === 0,
    isPartial: (d) => Boolean(d.truncated || d.radius_clipped),
  });

  const parts = raw.physicalities?.[0]?.vertices ?? raw.constituents ?? [];

  return (
    <div className={styles.wrap}>
      <div className={styles.modeBar}>
        <Button size="sm" variant={view === 'appears-in' ? 'primary' : 'secondary'} onClick={() => setView('appears-in')}>
          Appears in
        </Button>
        <Button size="sm" variant={view === 'made-of' ? 'primary' : 'secondary'} onClick={() => setView('made-of')}>
          Made of ({parts.length.toLocaleString()})
        </Button>
        <Button size="sm" variant={view === 'next-to' ? 'primary' : 'secondary'} onClick={() => setView('next-to')}>
          Next to
        </Button>
        <Button size="sm" variant={view === 'occurs-with' ? 'primary' : 'secondary'} onClick={() => setView('occurs-with')}>
          Occurs with
        </Button>
      </div>

      {view === 'made-of' &&
        (parts.length === 0 ? (
          <p>Atomic Tier-0 entity — no child constituents.</p>
        ) : (
          <div className={styles.parts}>
            {parts.slice(0, 120).map((part) => (
              <span key={`${part.ordinal}:${part.child_id_hex}`} className={styles.partItem}>
                <span className={styles.ord}>#{part.ordinal}</span>
                <EntityChip
                  entity={{ id: part.child_id_hex, label: part.child_label || part.child_id_hex.slice(0, 10) }}
                  onSelect={onSelectEntity}
                />
                {part.run_length > 1 && <Badge tone="structural">×{part.run_length}</Badge>}
              </span>
            ))}
            {parts.length > 120 && <Badge>Showing first 120 of {parts.length.toLocaleString()} vertices</Badge>}
          </div>
        ))}

      {view === 'appears-in' && (
        <StateFrame
          status={containers.status}
          error={containers.error}
          emptyMessage="No recorded parent structures contain this entity yet."
          onRetry={() => containers.reload()}
          onCancel={() => containers.cancel()}
        >
          {containers.data && (
            <>
              <ul className={styles.containers}>
                {containers.data.containers.map((c) => (
                  <li key={c.container_id_hex} className={styles.containerRow}>
                    <a
                      href={`/entity/${c.container_id_hex.toLowerCase()}`}
                      onClick={(e) => {
                        if (onSelectEntity) {
                          e.preventDefault();
                          onSelectEntity({ id: c.container_id_hex, label: c.container_label });
                        }
                      }}
                    >
                      {highlightTerm(c.container_label || c.container_id_hex, label)}
                    </a>
                    {c.source_label && <Badge>{c.source_label}</Badge>}
                  </li>
                ))}
              </ul>
              <div className={styles.pager}>
                <Button size="sm" variant="ghost" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>
                  Previous
                </Button>
                <span>
                  Showing {offset + 1}–{offset + containers.data.containers.length}
                  {containers.data.total != null ? ` of ${containers.data.total.toLocaleString()}` : ''}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!containers.data.has_more && containers.data.containers.length < limit}
                  onClick={() => setOffset(offset + limit)}
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </StateFrame>
      )}

      {view === 'next-to' && (
        <StateFrame
          status={adjacency.status}
          error={adjacency.error}
          emptyMessage="No adjacent trajectory neighbors recorded."
          onRetry={() => adjacency.reload()}
        >
          {adjacency.data && (
            <>
              <div className={styles.pager}>
                <Badge>Bounded top {adjacency.data.items.length} adjacent peers (limit 40)</Badge>
              </div>
              <div className={styles.parts}>
                {adjacency.data.items.map((item, idx) => (
                  <span key={`${item.direction}:${item.peer_id_hex}:${idx}`} className={styles.partItem}>
                    <Badge tone={item.direction === 'before' ? 'structural' : 'accent'}>{item.direction}</Badge>
                    <EntityChip
                      entity={{ id: item.peer_id_hex, label: item.peer_label || item.peer_id_hex.slice(0, 10) }}
                      onSelect={onSelectEntity}
                    />
                    <Badge>{item.paths.toLocaleString()} paths</Badge>
                  </span>
                ))}
              </div>
            </>
          )}
        </StateFrame>
      )}

      {view === 'occurs-with' && (
        <StateFrame
          status={cooccurrence.status}
          error={cooccurrence.error}
          emptyMessage="No co-occurring trajectory peers recorded."
          onRetry={() => cooccurrence.reload()}
        >
          {cooccurrence.data && (
            <>
              <div className={styles.pager}>
                <Badge tone={cooccurrence.data.truncated ? 'contested' : 'confirmed'}>
                  Examined {cooccurrence.data.paths_examined.toLocaleString()} of{' '}
                  {cooccurrence.data.paths_total.toLocaleString()} paths
                  {cooccurrence.data.truncated ? ' (truncated)' : ''}
                </Badge>
                {Boolean(cooccurrence.data.radius_clipped) && <Badge tone="contested">Radius clipped</Badge>}
              </div>
              <div className={styles.parts}>
                {cooccurrence.data.items.map((item) => (
                  <span key={item.peer_id_hex} className={styles.partItem}>
                    <EntityChip
                      entity={{ id: item.peer_id_hex, label: item.peer_label || item.peer_id_hex.slice(0, 10) }}
                      onSelect={onSelectEntity}
                    />
                    <Badge>{item.co_paths.toLocaleString()} paths</Badge>
                  </span>
                ))}
              </div>
            </>
          )}
        </StateFrame>
      )}
    </div>
  );
}
