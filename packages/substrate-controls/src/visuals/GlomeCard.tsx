import { useMemo } from 'react';
import { entityApi, useResource, type EntityRef } from '@laplace/sdk';
import { Badge, StateFrame } from '@laplace/ui';
import { EntityChip } from '../core/EntityChip.js';
import { Glome3D } from './Glome3D.js';
import type { GlomeNode } from './glomeMath.js';
import styles from './GlomeCard.module.css';

export interface GlomeCardProps {
  entityId: string;
  label: string;
  coord: [number, number, number, number] | null;
  onSelectEntity?: (entity: EntityRef) => void;
}

/**
 * Plane 3 Form Geometry Card: real 3D WebGL S³ / B⁴ projection of the subject
 * and its nearest 4D structural neighbors (Form ≠ Meaning).
 */
export function GlomeCard({ entityId, label, coord, onSelectEntity }: GlomeCardProps) {
  const neighbors = useResource({
    key: `neighbors:${entityId}`,
    read: (signal) => entityApi.fetchNeighbors(entityId, 24, { signal }),
    isEmpty: (d) => (d.neighbors?.structural?.length ?? 0) === 0 && !coord,
  });

  const rows = neighbors.data?.neighbors?.structural ?? [];

  const glomeNodes = useMemo<GlomeNode[]>(() => {
    const out: GlomeNode[] = [];
    const c = coord ?? [0, 0, 0, 0];
    const cRad = Math.min(1, Math.hypot(c[0], c[1], c[2], c[3]) || 0.001);
    out.push({
      id: entityId.toLowerCase(),
      label: label || entityId.slice(0, 10),
      x: c[0],
      y: c[1],
      z: c[2],
      m: c[3],
      radius: cRad,
      kind: 'primary',
    });

    rows.forEach((n, idx) => {
      const id = (n.neighbor_id_hex ?? `${n.neighbor}:${idx}`).toLowerCase();
      if (id === entityId.toLowerCase()) return;
      const hasReal = n.x != null && n.y != null && n.z != null && Number.isFinite(n.x) && Number.isFinite(n.y) && Number.isFinite(n.z);
      if (hasReal) {
        const mx = n.m ?? 0;
        const rad = n.radius != null && Number.isFinite(n.radius) ? n.radius : Math.min(1, Math.hypot(n.x!, n.y!, n.z!, mx));
        out.push({
          id,
          label: n.neighbor,
          x: n.x!,
          y: n.y!,
          z: n.z!,
          m: mx,
          radius: rad,
          kind: 'neighbor',
        });
      }
    });
    return out;
  }, [entityId, label, coord, rows]);

  return (
    <div className={styles.wrap}>
      <div className={styles.notice}>
        <Badge tone="structural">Form Geometry (Shape ≠ Meaning)</Badge>
        {coord && <code>({coord.map((c) => c.toFixed(4)).join(', ')})</code>}
        <Badge>{rows.length} structural neighbors</Badge>
      </div>

      <StateFrame
        status={neighbors.status}
        error={neighbors.error}
        emptyMessage="No nearby 4-D structural neighbors returned."
        onRetry={() => neighbors.reload()}
      >
        <Glome3D
          nodes={glomeNodes}
          projection="placement"
          allowProjectionSwitch={false}
          highlightIds={[entityId.toLowerCase()]}
          showTrajectory={false}
          height="compact"
          note="Drag to orbit, scroll to zoom (constant screen-space point size), or rotate through 4D X–M / Z–M planes. Click any point to open its Character Sheet."
          onSelectNode={(node) => {
            if (/^[0-9a-f]{32}$/i.test(node.id) && node.id !== entityId.toLowerCase()) {
              onSelectEntity?.({ id: node.id, label: node.label });
            }
          }}
        />

        <div className={styles.list}>
          {rows.slice(0, 12).map((n, idx) =>
            n.neighbor_id_hex ? (
              <EntityChip
                key={n.neighbor_id_hex}
                entity={{
                  id: n.neighbor_id_hex,
                  label: n.neighbor,
                  kind: n.frechet != null ? `Fréchet ${n.frechet.toFixed(3)}` : n.geodesic != null ? `geo ${n.geodesic.toFixed(3)}` : undefined,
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
