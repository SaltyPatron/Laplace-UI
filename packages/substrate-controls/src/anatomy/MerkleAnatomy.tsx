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
 * Plane 2 Merkle DAG inspector: Made of (ordered children with run counts) +
 * Appears in (live paged containers with <mark> highlight & source attribution — CONT-1..3, #2169).
 */
export function MerkleAnatomy({ entityId, label, raw, onSelectEntity }: MerkleAnatomyProps) {
  const [view, setView] = useState<'appears-in' | 'made-of'>('appears-in');
  const [offset, setOffset] = useState(0);
  const limit = 25;

  const containers = useResource({
    key: `containers:${entityId}:${offset}:${limit}`,
    enabled: view === 'appears-in',
    read: (signal) => entityApi.fetchContainers(entityId, { offset, limit }, { signal }),
    isEmpty: (d) => (d.containers?.length ?? 0) === 0,
  });

  const parts = raw.physicalities?.[0]?.vertices ?? raw.constituents ?? [];

  return (
    <div className={styles.wrap}>
      <div className={styles.modeBar}>
        <Button size="sm" variant={view === 'appears-in' ? 'primary' : 'secondary'} onClick={() => setView('appears-in')}>
          Appears in (Containers)
        </Button>
        <Button size="sm" variant={view === 'made-of' ? 'primary' : 'secondary'} onClick={() => setView('made-of')}>
          Made of ({parts.length.toLocaleString()} parts)
        </Button>
      </div>

      {view === 'made-of' ? (
        parts.length === 0 ? (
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
        )
      ) : (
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
    </div>
  );
}
