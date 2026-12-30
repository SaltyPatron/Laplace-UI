import { entityApi, useResource, type EntityRef } from '@laplace/sdk';
import { Badge, StateFrame } from '@laplace/ui';
import { EntityChip } from '../core/EntityChip.js';
import styles from './GlomeCard.module.css';

export interface GlomeCardProps {
  entityId: string;
  label: string;
  coord: [number, number, number, number] | null;
  onSelectEntity?: (entity: EntityRef) => void;
}

/**
 * Plane 3 Form Geometry Card (S³ / B⁴ projection + structural neighbors).
 * Explicitly distinguished from attested meaning (SRCH-1, GLOME-1).
 */
export function GlomeCard({ entityId, label, coord, onSelectEntity }: GlomeCardProps) {
  const neighbors = useResource({
    key: `neighbors:${entityId}`,
    read: (signal) => entityApi.fetchNeighbors(entityId, 12, { signal }),
    isEmpty: (d) => (d.neighbors?.structural?.length ?? 0) === 0,
  });

  const rows = neighbors.data?.neighbors?.structural ?? [];

  return (
    <div className={styles.wrap}>
      <div className={styles.notice}>
        <Badge tone="structural">Form Geometry (Shape ≠ Meaning)</Badge>
        {coord && <code>({coord.map((c) => c.toFixed(3)).join(', ')})</code>}
      </div>

      <StateFrame
        status={neighbors.status}
        error={neighbors.error}
        emptyMessage="No nearby 4-D structural neighbors returned."
        onRetry={() => neighbors.reload()}
      >
        <div className={styles.stage}>
          <svg className={styles.svg} viewBox="0 0 400 220" role="img" aria-label={`4D form neighborhood of ${label}`}>
            <circle cx="200" cy="110" r="88" className={styles.ring} />
            <circle cx="200" cy="110" r="46" className={styles.ring} />
            <circle cx="200" cy="110" r="7" className={styles.centerDot} />
            <text x="210" y="114" className={styles.label}>
              {label}
            </text>
            {rows.slice(0, 12).map((n, idx) => {
              const angle = (idx / Math.max(1, Math.min(12, rows.length))) * Math.PI * 2;
              const dist = Math.min(84, 34 + (n.geodesic ?? idx * 0.08) * 60);
              const x = 200 + Math.cos(angle) * dist * 1.4;
              const y = 110 + Math.sin(angle) * dist * 0.9;
              return (
                <g
                  key={n.neighbor_id_hex ?? `${n.neighbor}:${idx}`}
                  onClick={() => n.neighbor_id_hex && onSelectEntity?.({ id: n.neighbor_id_hex, label: n.neighbor })}
                >
                  <circle cx={x} cy={y} r="4.5" className={styles.peerDot} />
                  <text x={x + 7} y={y + 3} className={styles.label}>
                    {n.neighbor.slice(0, 14)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className={styles.list}>
          {rows.slice(0, 10).map((n, idx) =>
            n.neighbor_id_hex ? (
              <EntityChip
                key={n.neighbor_id_hex}
                entity={{
                  id: n.neighbor_id_hex,
                  label: n.neighbor,
                  kind: n.frechet != null ? `d=${n.frechet.toFixed(2)}` : undefined,
                }}
                onSelect={onSelectEntity}
              />
            ) : (
              <Badge key={idx}>{n.neighbor}</Badge>
            ),
          )}
        </div>
      </StateFrame>
    </div>
  );
}
