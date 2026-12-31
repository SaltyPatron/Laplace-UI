import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { ExternalLink, Maximize2, RefreshCw } from 'lucide-react';
import { entityApi, useResource, type EntityRef } from '@laplace/sdk';
import { Badge, Button, StateFrame } from '@laplace/ui';
import { useVizPalette, vizRgba } from './vizPalette.js';
import styles from './GraphCard.module.css';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ForceGraph2D = lazy(() => import('react-force-graph-2d').then((m) => ({ default: m.default }))) as unknown as ComponentType<any>;

interface FgNode {
  id: string;
  label: string;
  hop: number;
  tier?: number | null;
  degree: number;
  x?: number;
  y?: number;
}

interface FgEdge {
  source: string | FgNode;
  target: string | FgNode;
  relation: string;
  kind: 'consensus' | 'attestation' | 'path';
  weight: number;
  witnesses: number;
  hop: number;
}

export interface GraphCardProps {
  entityId: string;
  label: string;
  onSelectEntity?: (entity: EntityRef) => void;
}

/**
 * Interactive multi-hop force-directed Consensus & Structural Relationship Web.
 * Supports 1–3 hop expansion, edge-family filtering, relation pills, zoom-to-fit,
 * click-to-inspect node peek, and 1-click jump to any neighbor's Character Sheet.
 */
export function GraphCard({ entityId, label, onSelectEntity }: GraphCardProps) {
  const palette = useVizPalette();
  const [hops, setHops] = useState(2);
  const [relFilter, setRelFilter] = useState<string | null>(null);
  const [families, setFamilies] = useState<Record<'consensus' | 'attestation' | 'path', boolean>>({
    consensus: true,
    attestation: true,
    path: true,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fgRef = useRef<{ zoomToFit?: (ms?: number, pad?: number) => void } | null>(null);
  const [dims, setDims] = useState({ width: 560, height: 340 });

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 80 && rect.height > 80) {
        setDims({ width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const graph = useResource({
    key: `graph:${entityId}:h${hops}`,
    read: (signal) => entityApi.fetchGraph(entityId, { hops, fanout: 22, maxNodes: 96 }, { signal, timeoutMs: 18_000 }),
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

  const fgData = useMemo(() => {
    const center = entityId.toLowerCase();
    const rawEdges = (graph.data?.edges ?? []).filter((e) => {
      const rawKind = (e as { kind?: string }).kind;
      const k = (rawKind === 'path' || rawKind === 'attestation' ? rawKind : 'consensus') as 'consensus' | 'attestation' | 'path';
      if (!families[k]) return false;
      if (relFilter && e.relation !== relFilter) return false;
      return true;
    });

    const degree = new Map<string, number>();
    const linked = new Set<string>([center]);
    const links: FgEdge[] = rawEdges.map((e) => {
      const s = e.source.toLowerCase();
      const t = e.target.toLowerCase();
      linked.add(s);
      linked.add(t);
      degree.set(s, (degree.get(s) ?? 0) + 1);
      degree.set(t, (degree.get(t) ?? 0) + 1);
      const rawKind = (e as { kind?: string }).kind;
      return {
        source: s,
        target: t,
        relation: e.relation,
        kind: (rawKind === 'path' || rawKind === 'attestation' ? rawKind : 'consensus'),
        weight: e.eff_mu ?? 1,
        witnesses: e.witnesses ?? 1,
        hop: s === center || t === center ? 1 : 2,
      };
    });

    const seen = new Set<string>();
    const nodes: FgNode[] = [];
    for (const n of graph.data?.nodes ?? []) {
      const id = n.id_hex.toLowerCase();
      if (!linked.has(id) || seen.has(id)) continue;
      seen.add(id);
      nodes.push({
        id,
        label: n.label || id.slice(0, 10),
        hop: id === center ? 0 : (n.depth ?? 1),
        tier: n.tier,
        degree: degree.get(id) ?? 1,
      });
    }
    if (!seen.has(center)) {
      nodes.unshift({ id: center, label: label || center.slice(0, 10), hop: 0, degree: degree.get(center) ?? 1 });
    }
    return { nodes, links };
  }, [graph.data, entityId, label, relFilter, families]);

  const selectedNode = useMemo(() => fgData.nodes.find((n) => n.id === selectedId) ?? null, [fgData.nodes, selectedId]);
  const selectedEdges = useMemo(
    () =>
      selectedId
        ? fgData.links.filter((l) => {
            const s = typeof l.source === 'string' ? l.source : l.source.id;
            const t = typeof l.target === 'string' ? l.target : l.target.id;
            return s === selectedId || t === selectedId;
          })
        : [],
    [fgData.links, selectedId],
  );

  const centerId = entityId.toLowerCase();

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <div className={styles.pills}>
          {[1, 2, 3].map((h) => (
            <Button key={h} size="sm" variant={hops === h ? 'primary' : 'secondary'} onClick={() => setHops(h)}>
              {h} {h === 1 ? 'hop' : 'hops'}
            </Button>
          ))}
          {(['consensus', 'attestation', 'path'] as const).map((fam) => (
            <Button
              key={fam}
              size="sm"
              variant={families[fam] ? 'secondary' : 'ghost'}
              onClick={() => setFamilies((prev) => ({ ...prev, [fam]: !prev[fam] }))}
            >
              {fam}
            </Button>
          ))}
        </div>
        <div className={styles.pills}>
          <Button size="sm" variant="ghost" icon={<Maximize2 size={13} />} onClick={() => fgRef.current?.zoomToFit?.(300, 36)}>
            Fit
          </Button>
          <Button size="sm" variant="ghost" icon={<RefreshCw size={13} />} onClick={() => graph.reload()}>
            Refresh
          </Button>
        </div>
      </div>

      {relations.length > 0 && (
        <div className={styles.pills}>
          {relations.slice(0, 8).map(([rel, count]) => (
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
      )}

      <StateFrame
        status={graph.status}
        error={graph.error}
        emptyMessage="No witnessed graph edges recorded within this hop limit."
        onRetry={() => graph.reload()}
        onCancel={() => graph.cancel()}
      >
        <div ref={stageRef} className={styles.stage}>
          <Suspense fallback={<p className={styles.loading}>Initializing force-directed relationship web…</p>}>
            <ForceGraph2D
              ref={fgRef}
              width={dims.width}
              height={dims.height}
              graphData={fgData}
              backgroundColor={palette.background}
              cooldownTicks={90}
              d3AlphaDecay={0.035}
              d3VelocityDecay={0.32}
              linkWidth={(l: FgEdge) => (l.kind === 'path' ? 1.4 : 1 + Math.min(2.2, Math.log2(l.witnesses + 1) * 0.65))}
              linkDirectionalArrowLength={(l: FgEdge) => (l.hop <= 1 ? 4.5 : 0)}
              linkDirectionalArrowRelPos={0.78}
              linkColor={(l: FgEdge) => {
                if (l.kind === 'path') return vizRgba(palette.contested, 0.72);
                if (l.kind === 'attestation') return vizRgba(palette.accent2, 0.72);
                if (l.weight < 0) return palette.refuted;
                return vizRgba(palette.confirmed, 0.62);
              }}
              linkLabel={(l: FgEdge) => `${l.relation} (${l.kind} · ${l.witnesses}w)`}
              onNodeClick={(node: FgNode) => {
                if (selectedId === node.id && node.id !== centerId) {
                  onSelectEntity?.({ id: node.id, label: node.label });
                } else {
                  setSelectedId(node.id);
                }
              }}
              nodeCanvasObject={(node: FgNode, ctx: CanvasRenderingContext2D, globalScale: number) => {
                const x = node.x ?? 0;
                const y = node.y ?? 0;
                const isCenter = node.id === centerId;
                const isSel = node.id === selectedId;
                const r = isCenter ? 6.5 : 3 + Math.min(3.5, Math.cbrt(node.degree));
                ctx.beginPath();
                ctx.arc(x, y, r, 0, Math.PI * 2);
                ctx.fillStyle = isCenter ? palette.accent : node.hop === 1 ? palette.confirmed : palette.structural;
                ctx.fill();
                if (isSel || isCenter) {
                  ctx.beginPath();
                  ctx.arc(x, y, r + 2, 0, Math.PI * 2);
                  ctx.strokeStyle = palette.contested;
                  ctx.lineWidth = 1.5 / globalScale;
                  ctx.stroke();
                }
                if (isCenter || isSel || node.hop <= 1 || globalScale >= 1.9) {
                  const text = node.label.length > 22 ? `${node.label.slice(0, 21)}…` : node.label;
                  const fontSize = Math.max(8, 11 / globalScale);
                  ctx.font = `${isCenter || isSel ? '600 ' : ''}${fontSize}px sans-serif`;
                  ctx.lineWidth = 2.5 / globalScale;
                  ctx.strokeStyle = palette.background;
                  ctx.strokeText(text, x + r + 2, y + fontSize * 0.35);
                  ctx.fillStyle = isCenter || isSel ? palette.primary : palette.muted;
                  ctx.fillText(text, x + r + 2, y + fontSize * 0.35);
                }
              }}
            />
          </Suspense>
        </div>

        <div className={styles.legend}>
          <Badge tone="accent">{fgData.nodes.length} nodes</Badge>
          <Badge tone="confirmed">{fgData.links.length} edges</Badge>
          <Badge tone="confirmed">Consensus</Badge>
          <Badge tone="accent">Attestation</Badge>
          <Badge tone="contested">Path / Structural</Badge>
        </div>

        {selectedNode && (
          <div className={styles.peek}>
            <div>
              <strong>{selectedNode.label}</strong>{' '}
              {selectedEdges.slice(0, 4).map((e, i) => (
                <Badge key={i} tone="accent">
                  {e.relation}
                </Badge>
              ))}
            </div>
            {selectedNode.id !== centerId && (
              <Button
                size="sm"
                variant="primary"
                icon={<ExternalLink size={13} />}
                onClick={() => onSelectEntity?.({ id: selectedNode.id, label: selectedNode.label })}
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
