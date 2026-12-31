import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { forceCollide, forceManyBody, forceRadial } from 'd3-force-3d';
import { ExternalLink, Maximize2, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { entityApi, useResource, type EntityRef, type GraphEdgeFamily } from '@laplace/sdk';
import { Badge, Button, Input, NumericSlider, StateFrame } from '@laplace/ui';
import { GraphCard3D, type GraphEdge3D, type GraphNode3D } from './GraphCard3D.js';
import { useVizPalette, vizRgba } from './vizPalette.js';
import styles from './GraphCard.module.css';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ForceGraph2D = lazy(() => import('react-force-graph-2d').then((m) => ({ default: m.default }))) as unknown as ComponentType<any>;

export interface GraphCardProps {
  entityId: string;
  label: string;
  onSelectEntity?: (entity: EntityRef) => void;
}

/**
 * Full 2D / 3D / Belief-Eigenmap Consensus & Structural Relationship Web.
 * Supports server pre-fanout controls (hops 1–8, fanout 2–256, maxNodes 32–2048,
 * plane families, minWitnesses), in-graph search, ego isolation, and 1-click sheet jump.
 */
export function GraphCard({ entityId, label, onSelectEntity }: GraphCardProps) {
  const palette = useVizPalette();
  const [dim, setDim] = useState<'2d' | '3d' | 'belief'>('2d');
  const [hops, setHops] = useState(2);
  const [fanout, setFanout] = useState(24);
  const [maxNodes, setMaxNodes] = useState(192);
  const [minWitnesses, setMinWitnesses] = useState(0);
  const [families, setFamilies] = useState<GraphEdgeFamily[]>(['consensus', 'attestation', 'path']);
  const [showSettings, setShowSettings] = useState(false);
  const [relFilter, setRelFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [egoId, setEgoId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const fg2dRef = useRef<{ zoomToFit?: (ms?: number, pad?: number) => void; d3Force?: (name: string, f?: unknown) => unknown } | null>(null);
  const [dims, setDims] = useState({ width: 580, height: 380 });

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

  const centerId = entityId.toLowerCase();

  useEffect(() => {
    setEgoId(null);
    setSelectedId(null);
    setRelFilter(null);
    setSearchQuery('');
  }, [centerId]);

  const famKey = families.join(',');
  const graph = useResource({
    key: `graph:${centerId}:h${hops}:f${fanout}:n${maxNodes}:w${minWitnesses}:${famKey}`,
    read: (signal) =>
      entityApi.fetchGraph(
        centerId,
        { hops, fanout, maxNodes, families, minWitnesses: minWitnesses > 0 ? minWitnesses : undefined },
        { signal, timeoutMs: 24_000 },
      ),
    isEmpty: (d) => (d.nodes?.length ?? 0) <= 1 && (d.edges?.length ?? 0) === 0,
    isPartial: (d) => Boolean(d.truncated),
  });

  const relations = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of graph.data?.edges ?? []) counts.set(e.relation, (counts.get(e.relation) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [graph.data]);

  const fgData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const rawEdges = (graph.data?.edges ?? []).filter((e) => !relFilter || e.relation === relFilter);
    const degree = new Map<string, number>();
    const egoNeighbors = new Set<string>(egoId ? [egoId] : []);
    const linked = new Set<string>([centerId]);

    for (const e of rawEdges) {
      const s = e.source.toLowerCase();
      const t = e.target.toLowerCase();
      linked.add(s);
      linked.add(t);
      degree.set(s, (degree.get(s) ?? 0) + 1);
      degree.set(t, (degree.get(t) ?? 0) + 1);
      if (egoId && (s === egoId || t === egoId)) {
        egoNeighbors.add(s);
        egoNeighbors.add(t);
      }
    }

    const links: GraphEdge3D[] = rawEdges.map((e) => {
      const s = e.source.toLowerCase();
      const t = e.target.toLowerCase();
      const dimEdge = Boolean(egoId && !(egoNeighbors.has(s) && egoNeighbors.has(t)));
      return {
        source: s,
        target: t,
        relation: e.relation,
        kind: e.kind ?? 'consensus',
        weight: e.complete_weight ?? e.eff_mu ?? 1,
        witnesses: e.witnesses ?? 1,
        hop: e.hop ?? (s === centerId || t === centerId ? 1 : 2),
        refuted: Boolean(e.refuted),
        dimmed: dimEdge,
      };
    });

    const seen = new Set<string>();
    const nodes: GraphNode3D[] = [];
    for (const n of graph.data?.nodes ?? []) {
      const id = n.id_hex.toLowerCase();
      if (!linked.has(id) || seen.has(id)) continue;
      seen.add(id);
      const lbl = n.label || id.slice(0, 10);
      const hitSearch = Boolean(q && (lbl.toLowerCase().includes(q) || id.includes(q)));
      nodes.push({
        id,
        label: lbl,
        hop: id === centerId ? 0 : (n.hop ?? n.depth ?? 1),
        tier: n.tier ?? null,
        degree: degree.get(id) ?? 1,
        beliefX: n.belief_x ?? undefined,
        beliefY: n.belief_y ?? undefined,
        beliefZ: n.belief_z ?? undefined,
        highlighted: hitSearch,
        dimmed: Boolean((egoId && !egoNeighbors.has(id)) || (q && !hitSearch)),
      });
    }
    if (!seen.has(centerId)) {
      nodes.unshift({ id: centerId, label: label || centerId.slice(0, 10), hop: 0, degree: degree.get(centerId) ?? 1 });
    }
    return { nodes, links };
  }, [graph.data, centerId, label, relFilter, searchQuery, egoId]);

  const beliefAvailable = useMemo(
    () => fgData.nodes.some((n) => n.beliefX != null && n.beliefY != null && n.beliefZ != null),
    [fgData.nodes],
  );

  useEffect(() => {
    if (dim !== '2d' || !fg2dRef.current?.d3Force) return;
    const fg = fg2dRef.current;
    fg.d3Force?.('charge', forceManyBody().strength(-105).distanceMax(520));
    fg.d3Force?.('radial', forceRadial((n: unknown) => ((n as GraphNode3D).hop || 0) * 62).strength(0.06));
    fg.d3Force?.('collide', forceCollide(6).strength(1));
  }, [dim, fgData.nodes.length, fgData.links.length]);

  function toggleFamily(fam: GraphEdgeFamily) {
    setFamilies((prev) => {
      const has = prev.includes(fam);
      if (has && prev.length === 1) return prev;
      return has ? prev.filter((f) => f !== fam) : [...prev, fam];
    });
  }

  function handleNodeClick(node: GraphNode3D) {
    if (selectedId === node.id && node.id !== centerId) {
      onSelectEntity?.({ id: node.id, label: node.label });
    } else {
      setSelectedId(node.id);
      setEgoId((prev) => (prev === node.id ? null : node.id));
    }
  }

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

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <div className={styles.pills}>
          <Button size="sm" variant={dim === '2d' ? 'primary' : 'secondary'} onClick={() => setDim('2d')}>2D Web</Button>
          <Button size="sm" variant={dim === '3d' ? 'primary' : 'secondary'} onClick={() => setDim('3d')}>3D WebGL</Button>
          <Button size="sm" variant={dim === 'belief' ? 'primary' : 'secondary'} disabled={!beliefAvailable} onClick={() => setDim('belief')}>
            3D Belief Eigenmap
          </Button>
          {(['consensus', 'attestation', 'path'] as const).map((fam) => (
            <Button key={fam} size="sm" variant={families.includes(fam) ? 'secondary' : 'ghost'} onClick={() => toggleFamily(fam)}>
              {fam}
            </Button>
          ))}
        </div>
        <div className={styles.pills}>
          <Button size="sm" variant={showSettings ? 'primary' : 'ghost'} icon={<SlidersHorizontal size={13} />} onClick={() => setShowSettings((v) => !v)}>
            Walk ({hops}h · {fanout}/n · {maxNodes})
          </Button>
          {dim === '2d' && (
            <Button size="sm" variant="ghost" icon={<Maximize2 size={13} />} onClick={() => fg2dRef.current?.zoomToFit?.(300, 36)}>
              Fit
            </Button>
          )}
          <Button size="sm" variant="ghost" icon={<RefreshCw size={13} />} onClick={() => graph.reload()}>
            Walk
          </Button>
        </div>
      </div>

      {showSettings && (
        <div className={styles.settingsBox}>
          <NumericSlider label="Hops (server pre-fanout)" min={1} max={8} step={1} value={hops} onChange={setHops} />
          <NumericSlider label="Fanout per node" min={4} max={128} step={4} value={fanout} onChange={setFanout} />
          <NumericSlider label="Max graph nodes" min={32} max={1024} step={32} value={maxNodes} onChange={setMaxNodes} />
          <NumericSlider label="Min witnesses" min={0} max={25} step={1} value={minWitnesses} onChange={setMinWitnesses} />
        </div>
      )}

      <div className={styles.toolbar}>
        <Input aria-label="Search nodes in graph" placeholder="Highlight nodes in graph…" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        {egoId && (
          <Button size="sm" variant="secondary" onClick={() => setEgoId(null)}>
            Clear Ego Focus
          </Button>
        )}
      </div>

      {relations.length > 0 && (
        <div className={styles.pills}>
          {relations.slice(0, 8).map(([rel, count]) => (
            <Button key={rel} size="sm" variant={relFilter === rel ? 'primary' : 'ghost'} onClick={() => setRelFilter(relFilter === rel ? null : rel)}>
              {rel} ({count})
            </Button>
          ))}
        </div>
      )}

      <StateFrame
        status={graph.status}
        error={graph.error}
        emptyMessage="No witnessed graph edges recorded within this walk budget."
        onRetry={() => graph.reload()}
        onCancel={() => graph.cancel()}
      >
        <div ref={stageRef} className={styles.stage}>
          {dim === '2d' ? (
            <Suspense fallback={<p className={styles.loading}>Initializing 2D force-directed web…</p>}>
              <ForceGraph2D
                ref={fg2dRef}
                width={dims.width}
                height={dims.height}
                graphData={fgData}
                backgroundColor={palette.background}
                cooldownTicks={100}
                d3AlphaDecay={0.03}
                d3VelocityDecay={0.3}
                linkWidth={(l: GraphEdge3D) => (l.kind === 'path' ? 1.4 : 0.9 + Math.min(2.2, Math.log2(l.witnesses + 1) * 0.6))}
                linkDirectionalArrowLength={(l: GraphEdge3D) => (l.hop <= 1 ? 4.5 : 0)}
                linkDirectionalArrowRelPos={0.78}
                linkColor={(l: GraphEdge3D) => {
                  if (l.dimmed) return vizRgba(palette.muted, 0.14);
                  if (l.kind === 'path') return vizRgba(palette.contested, 0.78);
                  if (l.kind === 'attestation') return vizRgba(palette.accent2, 0.76);
                  if (l.refuted || l.weight < 0) return palette.refuted;
                  return vizRgba(palette.confirmed, 0.65);
                }}
                linkLabel={(l: GraphEdge3D) => `${l.relation} (${l.kind} · ${l.witnesses}w)`}
                onNodeClick={handleNodeClick}
                nodeCanvasObject={(node: GraphNode3D, ctx: CanvasRenderingContext2D, globalScale: number) => {
                  const x = node.x ?? 0;
                  const y = node.y ?? 0;
                  const isCenter = node.id === centerId;
                  const isSel = node.id === selectedId;
                  const r = isCenter ? 6.5 : 2.8 + Math.min(3.5, Math.cbrt(node.degree));
                  const col = isCenter ? palette.accent : node.hop === 1 ? palette.confirmed : palette.structural;
                  ctx.beginPath();
                  ctx.arc(x, y, r, 0, Math.PI * 2);
                  ctx.fillStyle = node.dimmed ? vizRgba(col, 0.2) : col;
                  ctx.fill();
                  if (isSel || isCenter || node.highlighted) {
                    ctx.beginPath();
                    ctx.arc(x, y, r + 2, 0, Math.PI * 2);
                    ctx.strokeStyle = palette.contested;
                    ctx.lineWidth = 1.5 / globalScale;
                    ctx.stroke();
                  }
                  if (!node.dimmed && (isCenter || isSel || node.highlighted || node.hop <= 1 || globalScale >= 1.8)) {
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
          ) : (
            <GraphCard3D
              width={dims.width}
              height={dims.height}
              nodes={fgData.nodes}
              links={fgData.links}
              centerId={centerId}
              selectedId={selectedId}
              beliefMode={dim === 'belief'}
              palette={palette}
              onSelectNode={handleNodeClick}
            />
          )}
        </div>

        <div className={styles.legend}>
          <Badge tone="accent">{fgData.nodes.length} subjects</Badge>
          <Badge tone="confirmed">{fgData.links.length} links</Badge>
          <Badge tone="confirmed">Consensus</Badge>
          <Badge tone="accent">Attestation</Badge>
          <Badge tone="contested">Path / Structural</Badge>
          {graph.data?.truncated && <Badge tone="contested">Partial (within cap)</Badge>}
        </div>

        {selectedNode && (
          <div className={styles.peek}>
            <div>
              <strong>{selectedNode.label}</strong>{' '}
              {selectedEdges.slice(0, 5).map((e, i) => (
                <Badge key={i} tone="accent">{e.relation}</Badge>
              ))}
            </div>
            {selectedNode.id !== centerId && (
              <Button size="sm" variant="primary" icon={<ExternalLink size={13} />} onClick={() => onSelectEntity?.({ id: selectedNode.id, label: selectedNode.label })}>
                Open Character Sheet
              </Button>
            )}
          </div>
        )}
      </StateFrame>
    </div>
  );
}
