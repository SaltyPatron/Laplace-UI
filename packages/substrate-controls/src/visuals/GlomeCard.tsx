import { useEffect, useMemo, useState } from 'react';
import { entityApi, useResource, type EntityRef, type RawEntityDetail } from '@laplace/sdk';
import { Badge, Button, NumericSlider, Select, StateFrame, Switch } from '@laplace/ui';
import { EntityChip } from '../core/EntityChip.js';
import { Glome3D } from './Glome3D.js';
import type { GlomeNode } from './glomeMath.js';
import styles from './GlomeCard.module.css';

export interface GlomeCardProps {
  entityId: string;
  label: string;
  coord: [number, number, number, number] | null;
  raw?: RawEntityDetail | null;
  onSelectEntity?: (entity: EntityRef) => void;
}

/**
 * Plane 3 Form Geometry Card: real 3D WebGL S³ / B⁴ projection of the subject's
 * physicality centroid, ordered realized constituent trajectory (v₁ → … → vₖ),
 * parent-to-child composition spokes, ordinal scrubber, and optional 4D structural neighbors.
 */
export function GlomeCard({ entityId, label, coord, raw, onSelectEntity }: GlomeCardProps) {
  const [selectedTier, setSelectedTier] = useState<number | null>(null);
  const [selectedOrdinal, setSelectedOrdinal] = useState<number | null>(null);
  const [showNeighbors, setShowNeighbors] = useState(true);

  const idLower = entityId.toLowerCase();
  const physicalities = raw?.physicalities ?? [];
  const multi = physicalities.length > 1;
  const activePhys = multi
    ? physicalities.find((p) => p.tier === selectedTier) ?? physicalities.find((p) => p.vertices && p.vertices.length > 0) ?? physicalities[0]
    : physicalities[0];

  const packed = useMemo(() => {
    const verts = multi ? (activePhys?.vertices ?? []) : (raw?.packed_vertices ?? activePhys?.vertices ?? []);
    return verts.filter((v) => v.child_id_hex.toLowerCase() !== idLower);
  }, [multi, activePhys, raw?.packed_vertices, idLower]);

  const realized = useMemo(() => {
    const verts = raw?.realized_vertices ?? [];
    if (!multi) return verts.filter((v) => v.child_id_hex.toLowerCase() !== idLower);
    const byChild = new Map(verts.map((v) => [v.child_id_hex.toLowerCase(), v]));
    const out: typeof verts = [];
    for (const p of packed) {
      const hit = byChild.get(p.child_id_hex.toLowerCase());
      if (hit) out.push({ ...hit, ordinal: p.ordinal });
    }
    return out.length > 0 ? out : verts.filter((v) => v.child_id_hex.toLowerCase() !== idLower);
  }, [raw?.realized_vertices, multi, packed, idLower]);

  const spans = useMemo(() => {
    let end = 0;
    const src = packed.length > 0 ? packed : realized.map((v) => ({ ordinal: v.ordinal, run_length: 1 }));
    return src.map((v) => {
      const start = end + 1;
      end += Math.max(1, v.run_length || 1);
      return { start, end, vertex: v.ordinal, runLength: Math.max(1, v.run_length || 1) };
    });
  }, [packed, realized]);

  const maxOrd = spans.at(-1)?.end ?? 0;

  useEffect(() => {
    setSelectedOrdinal(null);
    setSelectedTier(null);
  }, [idLower]);

  const neighbors = useResource({
    key: `neighbors:${idLower}`,
    enabled: showNeighbors || realized.length === 0,
    read: (signal) => entityApi.fetchNeighbors(idLower, 24, { signal }),
    isEmpty: (d) => (d.neighbors?.structural?.length ?? 0) === 0 && !coord && realized.length === 0,
  });

  const neighborRows = neighbors.data?.neighbors?.structural ?? [];

  const glomeNodes = useMemo<GlomeNode[]>(() => {
    const out: GlomeNode[] = [];
    const primaryCoord: [number, number, number, number] = activePhys
      ? [activePhys.x, activePhys.y, activePhys.z, activePhys.m]
      : (coord ?? [0, 0, 0, 0]);
    const primaryRadius =
      activePhys?.radius != null && Number.isFinite(activePhys.radius)
        ? activePhys.radius
        : Math.min(1, Math.hypot(...primaryCoord) || 0.001);

    out.push({
      id: idLower,
      label: label || idLower.slice(0, 10),
      x: primaryCoord[0],
      y: primaryCoord[1],
      z: primaryCoord[2],
      m: primaryCoord[3],
      radius: primaryRadius,
      tier: activePhys?.tier ?? raw?.tier ?? undefined,
      kind: 'primary',
    });

    for (const v of realized) {
      out.push({
        id: `real-${v.ordinal}-${v.child_id_hex.toLowerCase()}`,
        label: v.child_label || `entity · ${v.child_id_hex.slice(0, 8)}`,
        x: v.x,
        y: v.y,
        z: v.z,
        m: v.m,
        radius: Number.isFinite(v.radius) ? v.radius : Math.min(1, Math.hypot(v.x, v.y, v.z, v.m)),
        ordinal: v.ordinal,
        parentId: idLower,
        kind: 'constituent',
      });
    }

    if (showNeighbors) {
      neighborRows.forEach((n, idx) => {
        const nid = (n.neighbor_id_hex ?? `${n.neighbor}:${idx}`).toLowerCase();
        if (nid === idLower) return;
        if (n.x != null && n.y != null && n.z != null && Number.isFinite(n.x) && Number.isFinite(n.y) && Number.isFinite(n.z)) {
          const mx = n.m ?? 0;
          out.push({
            id: nid,
            label: n.neighbor,
            x: n.x,
            y: n.y,
            z: n.z,
            m: mx,
            radius: n.radius != null && Number.isFinite(n.radius) ? n.radius : Math.min(1, Math.hypot(n.x, n.y, n.z, mx)),
            kind: 'neighbor',
          });
        }
      });
    }
    return out;
  }, [activePhys, coord, idLower, label, raw?.tier, realized, showNeighbors, neighborRows]);

  const activeSpan = useMemo(() => {
    if (selectedOrdinal == null) return null;
    return spans.find((s) => s.end >= selectedOrdinal) ?? null;
  }, [selectedOrdinal, spans]);

  const activeRealized = useMemo(
    () => (activeSpan ? realized.find((r) => r.ordinal === activeSpan.vertex) ?? null : null),
    [activeSpan, realized],
  );

  return (
    <div className={styles.wrap}>
      <div className={styles.notice}>
        <Badge tone="structural">Form Geometry (Shape ≠ Meaning)</Badge>
        {realized.length > 0 && <Badge tone="accent">{realized.length} trajectory vertices</Badge>}
        {multi && (
          <Select
            aria-label="Physicality tier"
            value={String(activePhys?.tier ?? '')}
            onChange={(e) => setSelectedTier(e.target.value === '' ? null : Number(e.target.value))}
            options={physicalities.map((p, i) => ({
              value: String(p.tier ?? i),
              label: `Tier ${p.tier ?? '?'} · ${p.n_constituents} parts`,
            }))}
          />
        )}
        <Switch checked={showNeighbors} onChange={setShowNeighbors} label={`4D Neighbors (${neighborRows.length})`} />
      </div>

      <StateFrame
        status={realized.length > 0 ? 'ready' : neighbors.status}
        error={realized.length > 0 ? null : neighbors.error}
        emptyMessage="No 4-D placement coordinates or structural neighbors returned."
        onRetry={() => neighbors.reload()}
      >
        <Glome3D
          nodes={glomeNodes}
          projection="placement"
          allowProjectionSwitch={realized.length > 0}
          highlightIds={[idLower]}
          highlightOrdinal={activeSpan?.vertex ?? null}
          showTrajectory={realized.length > 1}
          height="standard"
          note={
            realized.length > 1
              ? 'Ordered constituent trajectory (v₁ → … → vₖ) + parent-to-child Merkle spokes inside B⁴. Drag to orbit, scroll to zoom, or scrub ordinal below.'
              : '4D PointZM projection on S³/B⁴ with X–M / Z–M rotations. Click any neighbor to open its Character Sheet.'
          }
          onSelectNode={(node) => {
            if (node.ordinal != null) {
              const hitSpan = spans.find((s) => s.vertex === node.ordinal);
              if (hitSpan) setSelectedOrdinal(hitSpan.start);
              return;
            }
            const cleanId = node.id.replace(/^real-\d+-/, '');
            if (/^[0-9a-f]{32}$/i.test(cleanId) && cleanId !== idLower) {
              onSelectEntity?.({ id: cleanId, label: node.label });
            }
          }}
        />

        {maxOrd > 1 && (
          <div>
            <NumericSlider
              label="Trajectory Ordinal"
              min={1}
              max={maxOrd}
              step={1}
              value={selectedOrdinal ?? 1}
              onChange={setSelectedOrdinal}
            />
            {activeRealized && activeSpan && (
              <div className={styles.notice}>
                <Badge tone="accent">
                  ord {selectedOrdinal} · {activeRealized.child_label || activeRealized.child_id_hex.slice(0, 10)}
                  {activeSpan.runLength > 1 ? ` · rle ×${activeSpan.runLength}` : ''}
                </Badge>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onSelectEntity?.({ id: activeRealized.child_id_hex.toLowerCase(), label: activeRealized.child_label || activeRealized.child_id_hex })}
                >
                  Open Constituent Sheet
                </Button>
              </div>
            )}
          </div>
        )}

        {showNeighbors && neighborRows.length > 0 && (
          <div className={styles.list}>
            {neighborRows.slice(0, 12).map((n, idx) =>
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
        )}
      </StateFrame>
    </div>
  );
}
