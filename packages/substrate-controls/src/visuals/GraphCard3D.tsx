import { lazy, Suspense, useEffect, useRef, type ComponentType } from 'react';
import { forceCollide, forceManyBody, forceRadial } from 'd3-force-3d';
import { MOUSE } from 'three';
import { vizRgba, type VizPalette } from './vizPalette.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ForceGraph3D = lazy(() => import('react-force-graph-3d').then((m) => ({ default: m.default }))) as unknown as ComponentType<any>;

export interface GraphNode3D {
  id: string;
  label: string;
  hop: number;
  tier?: number | null;
  degree: number;
  beliefX?: number;
  beliefY?: number;
  beliefZ?: number;
  fx?: number;
  fy?: number;
  fz?: number;
  x?: number;
  y?: number;
  z?: number;
  dimmed?: boolean;
  highlighted?: boolean;
}

export interface GraphEdge3D {
  source: string | GraphNode3D;
  target: string | GraphNode3D;
  relation: string;
  kind: 'consensus' | 'attestation' | 'path';
  weight: number;
  witnesses: number;
  hop: number;
  refuted?: boolean;
  dimmed?: boolean;
}

interface Fg3dApi {
  zoomToFit?: (ms?: number, pad?: number) => void;
  d3Force?: (name: string, force?: unknown) => unknown;
  controls?: () => { enablePan?: boolean; screenSpacePanning?: boolean; panSpeed?: number; mouseButtons?: Record<string, number> } | null;
  pauseAnimation?: () => void;
  _destructor?: () => void;
}

export function GraphCard3D({
  width,
  height,
  nodes,
  links,
  centerId,
  selectedId,
  beliefMode,
  palette,
  onSelectNode,
}: {
  width: number;
  height: number;
  nodes: GraphNode3D[];
  links: GraphEdge3D[];
  centerId: string;
  selectedId: string | null;
  beliefMode: boolean;
  palette: VizPalette;
  onSelectNode: (node: GraphNode3D) => void;
}) {
  const fgRef = useRef<Fg3dApi | null>(null);

  useEffect(() => {
    const fg = fgRef.current;
    if (!fg) return;
    if (beliefMode) {
      fg.d3Force?.('charge', forceManyBody().strength(0));
      fg.d3Force?.('radial', forceRadial(() => 0).strength(0));
      fg.d3Force?.('collide', forceCollide(0).strength(0));
    } else {
      fg.d3Force?.('charge', forceManyBody().strength(-110).distanceMax(420));
      fg.d3Force?.('radial', forceRadial((n: unknown) => ((n as GraphNode3D).hop || 0) * 58).strength(0.08));
      fg.d3Force?.('collide', forceCollide(6).strength(1));
    }
    const ctrl = fg.controls?.();
    if (ctrl) {
      ctrl.enablePan = true;
      ctrl.screenSpacePanning = true;
      ctrl.panSpeed = 1.3;
      ctrl.mouseButtons = { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.PAN, RIGHT: MOUSE.PAN };
    }
    const t = setTimeout(() => fg.zoomToFit?.(450, 28), 350);
    return () => clearTimeout(t);
  }, [nodes.length, links.length, beliefMode]);

  useEffect(() => {
    return () => {
      try {
        fgRef.current?.pauseAnimation?.();
        fgRef.current?._destructor?.();
      } catch { /* disposed */ }
      fgRef.current = null;
    };
  }, []);

  const preparedNodes = beliefMode
    ? nodes.map((n) =>
        n.beliefX != null && n.beliefY != null && n.beliefZ != null
          ? { ...n, fx: n.beliefX * 140, fy: n.beliefY * 140, fz: n.beliefZ * 140 }
          : n,
      )
    : nodes;

  return (
    <Suspense fallback={<p>Loading 3D WebGL Consensus Graph…</p>}>
      <ForceGraph3D
        ref={fgRef}
        width={width}
        height={height}
        graphData={{ nodes: preparedNodes, links }}
        backgroundColor={palette.background}
        controlType="orbit"
        enableNavigationControls
        showNavInfo={false}
        rendererConfig={{ antialias: nodes.length < 512, powerPreference: 'high-performance' }}
        nodeRelSize={2.4}
        nodeVal={(n: GraphNode3D) => (n.id === centerId ? 6 : 1 + Math.min(5, Math.cbrt(n.degree)))}
        nodeLabel={(n: GraphNode3D) => `${n.label} (hop ${n.hop}${n.tier != null ? ` · T${n.tier}` : ''})`}
        nodeColor={(n: GraphNode3D) => {
          if (n.dimmed) return vizRgba(palette.muted, 0.22);
          if (n.id === selectedId || n.highlighted) return palette.contested;
          if (n.id === centerId) return palette.accent;
          return n.hop === 1 ? palette.confirmed : palette.structural;
        }}
        linkLabel={(l: GraphEdge3D) => `${l.relation} (${l.kind} · ${l.witnesses}w)`}
        linkOpacity={0.55}
        linkWidth={(l: GraphEdge3D) => (l.kind === 'path' ? 0.55 : 0.35 + Math.min(1.6, Math.log2(l.witnesses + 1) * 0.4))}
        linkColor={(l: GraphEdge3D) => {
          if (l.dimmed) return vizRgba(palette.muted, 0.16);
          if (l.kind === 'path') return vizRgba(palette.contested, 0.78);
          if (l.kind === 'attestation') return vizRgba(palette.accent2, 0.8);
          if (l.refuted || l.weight < 0) return palette.refuted;
          return vizRgba(palette.confirmed, 0.7);
        }}
        onNodeClick={(n: GraphNode3D) => onSelectNode(n)}
        cooldownTicks={beliefMode ? 0 : 110}
        d3AlphaDecay={0.03}
        d3VelocityDecay={0.32}
      />
    </Suspense>
  );
}
