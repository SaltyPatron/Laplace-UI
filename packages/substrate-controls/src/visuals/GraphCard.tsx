import { useMemo, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { entityApi, useResource, type EntityRef } from '@laplace/sdk';
import { Badge, Button, StateFrame } from '@laplace/ui';
import styles from './GraphCard.module.css';

export interface GraphCardProps {
  entityId: string;
  label: string;
  onSelectEntity?: (entity: EntityRef) => void;
}

/**
 * Interactive 2D Relationship Web inside a SheetCard.
 * Pins timeout/failure status right at the controls (#2150), supports relation filtering,
 * click-to-inspect edge details, and 1-click flip to any neighbor's Character Sheet (GRAPH-2, GRAPH-3).
 */
export function GraphCard({ entityId, label, onSelectEntity }: GraphCardProps) {
  const [hops, setHops] = useState(1);
  const [relFilter, setRelFilter] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const graph = useResource({
    key: `graph:${entityId}:h${hops}`,
    read: (signal) => entityApi.fetchGraph(entityId, { hops, fanout: 18, maxNodes: 48 }, { signal, timeoutMs: 15_000 }),
    isEmpty: (d) => (d.nodes?.length ?? 0) <= 1 && (d.edges?.length ?? 0) === 0,
    isPartial: (d) => Boolean(d.truncated),
  });

  const relations = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of graph.data?.edges ?? []) {
      counts.set(e.relation, (counts.get(e.relation) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [graph.data]);

  const layout = useMemo(() => {
    const center = entityId.toLowerCase();
    const rawNodes = graph.data?.nodes ?? [];
    const rawEdges = (graph.data?.edges ?? []).filter((e) => !relFilter || e.relation === relFilter);
    const linkedIds = new Set<string>([center]);
    for (const e of rawEdges) {
      linkedIds.add(e.source.toLowerCase());
      linkedIds.add(e.target.toLowerCase());
    }
    const nodes = rawNodes.filter((n) => linkedIds.has(n.id_hex.toLowerCase())).slice(0, 36);
    const peers = nodes.filter((n) => n.id_hex.toLowerCase() !== center);

    const pos = new Map<string, { x: number; y: number; label: string; isCenter: boolean }>();
    pos.set(center, { x: 300, y: 170, label: label || center.slice(0, 10), isCenter: true });
    peers.forEach((n, idx) => {
      const ring = idx < 12 ? 105 : 152;
      const count = idx < 12 ? Math.min(12, peers.length) : Math.max(1, peers.length - 12);
      const slot = idx < 12 ? idx : idx - 12;
      const angle = (slot / count) * Math.PI * 2 - Math.PI / 2;
      pos.set(n.id_hex.toLowerCase(), {
        x: 300 + Math.cos(angle) * ring * 1.45,
        y: 170 + Math.sin(angle) * ring * 0.92,
        label: n.label || n.id_hex.slice(0, 10),
        isCenter: false,
      });
    });
    return { pos, edges: rawEdges };
  }, [graph.data, entityId, label, relFilter]);

  const selectedNode = selectedId ? layout.pos.get(selectedId) : null;
  const selectedEdges = selectedId
    ? layout.edges.filter((e) => e.source.toLowerCase() === selectedId || e.target.toLowerCase() === selectedId)
    : [];

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <div className={styles.pills}>
          {[1, 2].map((h) => (
            <Button key={h} size="sm" variant={hops === h ? 'primary' : 'secondary'} onClick={() => setHops(h)}>
              {h} {h === 1 ? 'hop' : 'hops'}
            </Button>
          ))}
          {relations.slice(0, 5).map(([rel, count]) => (
            <Button
              key={rel}
              size="sm"
              variant={relFilter === rel ? 'primary' : 'ghost'}
              onClick={() => setRelFilter(relFilter === rel ? null : rel)}
            >
              {rel} ({count})
            </Button>
          ))}
        </div>
        <Button size="sm" variant="ghost" icon={<RefreshCw size={13} />} onClick={() => graph.reload()}>
          Refresh
        </Button>
      </div>

      <StateFrame
        status={graph.status}
        error={graph.error}
        emptyMessage="No witnessed graph edges recorded within this hop limit."
        onRetry={() => graph.reload()}
        onCancel={() => graph.cancel()}
      >
        <div className={styles.stage}>
          <svg className={styles.svg} viewBox="0 0 600 340" role="img" aria-label={`Relationship web around ${label}`}>
            {layout.edges.map((e, idx) => {
              const a = layout.pos.get(e.source.toLowerCase());
              const b = layout.pos.get(e.target.toLowerCase());
              if (!a || !b) return null;
              const active =
                selectedId != null &&
                (e.source.toLowerCase() === selectedId || e.target.toLowerCase() === selectedId);
              return (
                <line
                  key={`${e.source}:${e.target}:${e.relation}:${idx}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  className={active ? styles.edgeActive : styles.edge}
                />
              );
            })}
            {[...layout.pos.entries()].map(([id, p]) => (
              <g
                key={id}
                className={styles.node}
                onClick={() => setSelectedId(id)}
                onDoubleClick={() => onSelectEntity?.({ id, label: p.label })}
              >
                <circle cx={p.x} cy={p.y} r={p.isCenter ? 10 : 6.5} className={p.isCenter ? styles.nodeCenter : styles.nodePeer} />
                <text x={p.x + 11} y={p.y + 4} className={styles.nodeLabel}>
                  {p.label.length > 22 ? `${p.label.slice(0, 21)}…` : p.label}
                </text>
              </g>
            ))}
          </svg>
        </div>

        {selectedId && selectedNode && (
          <div className={styles.peek}>
            <div>
              <strong>{selectedNode.label}</strong>{' '}
              {selectedEdges.slice(0, 3).map((e, i) => (
                <Badge key={i} tone="accent">
                  {e.relation}
                </Badge>
              ))}
            </div>
            {selectedId !== entityId.toLowerCase() && (
              <Button
                size="sm"
                variant="primary"
                icon={<ExternalLink size={13} />}
                onClick={() => onSelectEntity?.({ id: selectedId, label: selectedNode.label })}
              >
                Open Character Sheet
              </Button>
            )}
          </div>
        )}
      </StateFrame>
    </div>
  );
}
