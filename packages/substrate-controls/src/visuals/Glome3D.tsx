import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, Line, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Button, NumericSlider, Select } from '@laplace/ui';
import {
  GLOME_CAMERA_START,
  projectGlomeNode,
  readableGlomeLabel,
  unpackMantissaCoord,
  unpackPathM,
  type GlomeColorBy,
  type GlomeNode,
  type GlomeProjection,
} from './glomeMath.js';
import { metricRampColor, useVizPalette, type VizPalette } from './vizPalette.js';
import styles from './Glome3D.module.css';

export interface Glome3DProps {
  nodes: GlomeNode[];
  projection?: GlomeProjection;
  allowProjectionSwitch?: boolean;
  highlightIds?: string[];
  highlightOrdinal?: number | null;
  showTrajectory?: boolean;
  showLabelsDefault?: boolean;
  height?: 'compact' | 'standard' | 'tall';
  note?: string;
  onSelectNode?: (node: GlomeNode) => void;
}

const LABEL_VIEW_LIMIT = 140;
const LABEL_MAX = 20;

function ContextGuard({ revision }: { revision: string }) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => { invalidate(); }, [revision, invalidate]);
  useEffect(() => {
    const canvas = gl.domElement;
    const onLost = (e: Event) => e.preventDefault();
    canvas.addEventListener('webglcontextlost', onLost, false);
    return () => canvas.removeEventListener('webglcontextlost', onLost, false);
  }, [gl]);
  return null;
}

function AxisMarker({ position, label, color }: { position: [number, number, number]; label: string; color: string }) {
  const [visible, setVisible] = useState(false);
  const visRef = useRef(false);
  const pt = useMemo(() => new THREE.Vector3(...position), [position]);
  const proj = useMemo(() => new THREE.Vector3(), []);
  const outer = useMemo(() => [position[0] * 1.06, position[1] * 1.06, position[2] * 1.06] as [number, number, number], [position]);
  const labelPos = useMemo(() => [position[0] * 1.11, position[1] * 1.11, position[2] * 1.11] as [number, number, number], [position]);

  useFrame(({ camera }) => {
    proj.copy(pt).project(camera);
    const next = proj.z >= -1 && proj.z <= 1 && Math.hypot(proj.x, proj.y) > 0.6;
    if (next !== visRef.current) { visRef.current = next; setVisible(next); }
  });

  return (
    <>
      <Line points={[position, outer]} color={color} lineWidth={1.2} />
      <mesh position={outer}><sphereGeometry args={[0.013, 8, 8]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
      {visible && <Html position={labelPos} center zIndexRange={[1, 0]}><span className={styles.axisLabel}>{label}</span></Html>}
    </>
  );
}

function GlomeSceneInner({
  nodes,
  projection,
  xmAngle,
  zmAngle,
  colorBy,
  highlightSet,
  highlightOrdinal,
  showTrajectory,
  showLabels,
  palette,
  onSelectNode,
}: {
  nodes: GlomeNode[];
  projection: GlomeProjection;
  xmAngle: number;
  zmAngle: number;
  colorBy: GlomeColorBy;
  highlightSet: Set<string>;
  highlightOrdinal: number | null;
  showTrajectory: boolean;
  showLabels: boolean;
  palette: VizPalette;
  onSelectNode?: (node: GlomeNode) => void;
}) {
  const [hover, setHover] = useState<GlomeNode | null>(null);
  const [labelled, setLabelled] = useState<number[]>([]);
  const invalidate = useThree((s) => s.invalidate);
  const size = useThree((s) => s.size);

  useEffect(() => {
    invalidate();
  }, [size.width, size.height, invalidate]);

  const positions = useMemo(
    () => nodes.map((n) => projectGlomeNode(n, projection, xmAngle, zmAngle)),
    [nodes, projection, xmAngle, zmAngle],
  );

  const { trajectory, parentEdges } = useMemo(() => {
    const posById = new Map<string, [number, number, number]>();
    nodes.forEach((n, i) => {
      const p = positions[i];
      if (p) posById.set(n.id, p);
    });
    const edges: [number, number, number][] = [];
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const pos = positions[i];
      if (!node?.parentId || !pos) continue;
      const pPos = posById.get(node.parentId);
      if (pPos) edges.push(pPos, pos);
    }
    const ordered: [number, number, number][] = showTrajectory
      ? nodes
          .map((n, i) => ({ ord: n.ordinal ?? i, pos: positions[i], hasOrd: n.ordinal != null }))
          .filter((x): x is { ord: number; pos: [number, number, number]; hasOrd: boolean } => x.hasOrd && Boolean(x.pos))
          .sort((a, b) => a.ord - b.ord)
          .map((x) => x.pos)
      : [];
    return { trajectory: ordered, parentEdges: edges };
  }, [nodes, positions, showTrajectory]);

  const baseRadii = useRef<number[]>([]);
  const mesh = useMemo(() => {
    const geom = new THREE.SphereGeometry(1, 10, 10);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const inst = new THREE.InstancedMesh(geom, mat, Math.max(1, nodes.length));
    const obj = new THREE.Object3D();
    const col = new THREE.Color();
    const maxTier = Math.max(1, ...nodes.map((n) => n.tier ?? 0));
    const maxOrd = Math.max(1, ...nodes.map((n) => n.ordinal ?? 0));
    const density = nodes.length <= 10 ? 2.5 : nodes.length <= 32 ? 1.9 : nodes.length <= 120 ? 1.4 : nodes.length >= 900 ? 0.72 : 1;
    const radii: number[] = new Array(nodes.length);

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const p = positions[i];
      if (!n || !p) continue;
      const [x, y, z] = p;
      const ordHit = highlightOrdinal != null && n.ordinal === highlightOrdinal;
      const isHit = ordHit || highlightSet.has(n.id);
      const rle = Math.min(0.008, Math.log2(Math.max(1, n.runLength ?? 1)) * 0.0014);
      const r = (isHit ? 0.032 : 0.015 + rle) * density;
      radii[i] = r;
      obj.position.set(x, y, z);
      obj.scale.setScalar(r);
      obj.updateMatrix();
      inst.setMatrixAt(i, obj.matrix);

      const metric =
        colorBy === 'tier' && n.tier != null
          ? n.tier / maxTier
          : colorBy === 'depth' && Number.isFinite(n.radius)
            ? Math.max(0, Math.min(1, n.radius))
            : colorBy === 'ordinal' && n.ordinal != null
              ? n.ordinal / maxOrd
              : null;

      col.set(
        isHit
          ? palette.contested
          : n.color ??
            (metric != null
              ? metricRampColor(metric, palette)
              : n.kind === 'primary'
                ? palette.accent
                : n.kind === 'walk'
                  ? palette.confirmed
                  : n.kind === 'neighbor'
                    ? palette.accent2
                    : palette.structural),
      );
      inst.setColorAt(i, col);
    }

    inst.count = nodes.length;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    baseRadii.current = radii;
    return inst;
  }, [nodes, positions, highlightSet, highlightOrdinal, palette, colorBy]);

  useEffect(() => {
    setHover(null);
    invalidate();
    return () => {
      mesh.geometry.dispose();
      (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => m.dispose());
    };
  }, [mesh, invalidate]);

  const lastScale = useRef(1);
  const lastView = useRef('');
  const scratch = useMemo(() => ({ o: new THREE.Object3D(), v: new THREE.Vector3() }), []);

  useFrame(({ camera, controls }) => {
    const target = (controls as unknown as { target?: THREE.Vector3 } | null)?.target;
    const dist = target ? camera.position.distanceTo(target) : camera.position.length();
    const scale = Math.max(0.001, dist / GLOME_CAMERA_START);
    if (Math.abs(scale - lastScale.current) / lastScale.current > 0.025) {
      lastScale.current = scale;
      for (let i = 0; i < positions.length; i++) {
        const p = positions[i];
        if (!p) continue;
        scratch.o.position.set(p[0], p[1], p[2]);
        scratch.o.scale.setScalar((baseRadii.current[i] ?? 0.015) * scale);
        scratch.o.updateMatrix();
        mesh.setMatrixAt(i, scratch.o.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      invalidate();
    }
    if (!showLabels) { if (labelled.length) setLabelled([]); return; }
    const viewKey = camera.matrixWorld.elements.map((e) => e.toFixed(3)).join(',');
    if (viewKey === lastView.current) return;
    lastView.current = viewKey;
    const inView: { i: number; d: number }[] = [];
    for (let i = 0; i < positions.length; i++) {
      const p = positions[i];
      if (!p) continue;
      scratch.v.set(p[0], p[1], p[2]).project(camera);
      if (scratch.v.z < -1 || scratch.v.z > 1 || Math.abs(scratch.v.x) > 1 || Math.abs(scratch.v.y) > 1) continue;
      inView.push({ i, d: Math.hypot(scratch.v.x, scratch.v.y) });
    }
    const next = inView.length <= LABEL_VIEW_LIMIT ? inView.sort((a, b) => a.d - b.d).slice(0, LABEL_MAX).map((x) => x.i) : [];
    if (next.join(',') !== labelled.join(',')) setLabelled(next);
  });

  const rev = `${nodes.length}:${projection}:${xmAngle.toFixed(2)}:${zmAngle.toFixed(2)}:${colorBy}:${highlightOrdinal ?? ''}`;

  return (
    <>
      <color attach="background" args={[palette.background]} />
      <ContextGuard revision={rev} />
      <primitive
        object={mesh}
        onPointerMove={(e: { stopPropagation: () => void; instanceId?: number }) => {
          e.stopPropagation();
          setHover(e.instanceId != null ? (nodes[e.instanceId] ?? null) : null);
        }}
        onPointerOut={() => setHover(null)}
        onClick={(e: { stopPropagation: () => void; instanceId?: number }) => {
          e.stopPropagation();
          const hit = e.instanceId != null ? nodes[e.instanceId] : null;
          if (hit) onSelectNode?.(hit);
        }}
      />
      {parentEdges.length > 1 && <Line points={parentEdges} segments color={palette.border} lineWidth={0.8} transparent opacity={0.35} />}
      {trajectory.length > 1 && (
        <Line points={trajectory} color={projection === 'placement' ? palette.accent : palette.confirmed} lineWidth={1.6} transparent opacity={0.82} />
      )}
      {labelled.map((idx) => {
        const n = nodes[idx];
        const pos = positions[idx];
        if (!n || !pos) return null;
        return (
          <Html key={n.id} position={pos} zIndexRange={[2, 0]}>
            <span className={styles.pointLabel}>{readableGlomeLabel(n.label, n.id)}</span>
          </Html>
        );
      })}
      {([
        [[1, 0, 0], '+X'], [[-1, 0, 0], '−X'],
        [[0, 1, 0], '+Y'], [[0, -1, 0], '−Y'],
        [[0, 0, 1], '+Z'], [[0, 0, -1], '−Z'],
      ] as const).map(([pos, lbl]) => (
        <AxisMarker key={lbl} position={[...pos]} label={lbl} color={palette.muted} />
      ))}
      <mesh>
        <sphereGeometry args={[1, 28, 28]} />
        <meshBasicMaterial color={palette.border} wireframe transparent opacity={0.28} toneMapped={false} />
      </mesh>
      {hover && (
        <Html position={projectGlomeNode(hover, projection, xmAngle, zmAngle).map((v) => v + 0.08) as [number, number, number]}>
          <div className={styles.tooltip}>
            <strong>{readableGlomeLabel(hover.label, hover.id)}</strong>
            {hover.tier != null && <span> · T{hover.tier}</span>}
            {hover.ordinal != null && <span> · ord {hover.ordinal}</span>}
            {hover.runLength != null && hover.runLength > 1 && <span> · ×{hover.runLength}</span>}
            {projection === 'placement' && Number.isFinite(hover.radius) && <span> · ‖r₄‖={hover.radius.toFixed(4)}</span>}
            {projection === 'packed' && (
              <span>
                {' '}· mxyz ({unpackMantissaCoord(hover.x, 'x').toFixed(3)}, {unpackMantissaCoord(hover.y, 'y').toFixed(3)}, {unpackMantissaCoord(hover.z, 'z').toFixed(3)})
              </span>
            )}
            {projection === 'packed' && hover.m != null && Number.isInteger(hover.m) && hover.m >= 1 && (() => {
              const m = unpackPathM(hover.m);
              return <span> · M(run={m.run} said={m.said} out={m.outcome} pos={m.position})</span>;
            })()}
          </div>
        </Html>
      )}
      <OrbitControls enablePan enableZoom minDistance={0.01} maxDistance={7} zoomSpeed={1.3} makeDefault />
    </>
  );
}

export function Glome3D({
  nodes,
  projection: initialProj = 'placement',
  allowProjectionSwitch = true,
  highlightIds = [],
  highlightOrdinal = null,
  showTrajectory = true,
  showLabelsDefault = true,
  height = 'standard',
  note,
  onSelectNode,
}: Glome3DProps) {
  const palette = useVizPalette();
  const [projection, setProjection] = useState<GlomeProjection>(initialProj);
  const [xmDeg, setXmDeg] = useState(22);
  const [zmDeg, setZmDeg] = useState(14);
  const [colorBy, setColorBy] = useState<GlomeColorBy>('kind');
  const [showLabels, setShowLabels] = useState(showLabelsDefault);

  useEffect(() => {
    setProjection(initialProj);
  }, [initialProj]);

  const highlightSet = useMemo(() => new Set(highlightIds), [highlightIds]);

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        {allowProjectionSwitch && (
          <div className={styles.projGroup}>
            {(['placement', 'packed', 'carrier'] as const).map((mode) => (
              <Button key={mode} size="sm" variant={projection === mode ? 'primary' : 'ghost'} onClick={() => setProjection(mode)}>
                {mode === 'placement' ? '4D Ball (S³/B⁴)' : mode === 'packed' ? 'Packed Mantissa' : '212-bit Carrier'}
              </Button>
            ))}
          </div>
        )}
        <div className={styles.controlsRight}>
          <Select
            aria-label="Color nodes by"
            value={colorBy}
            onChange={(e) => setColorBy(e.target.value as GlomeColorBy)}
            options={[
              { value: 'kind', label: 'Color: Role' },
              { value: 'tier', label: 'Color: Tier' },
              { value: 'depth', label: 'Color: ‖r₄‖ Depth' },
              { value: 'ordinal', label: 'Color: Ordinal' },
            ]}
          />
          <Button size="sm" variant={showLabels ? 'secondary' : 'ghost'} onClick={() => setShowLabels((v) => !v)}>
            {showLabels ? 'Labels On' : 'Labels Off'}
          </Button>
        </div>
      </div>

      {projection === 'placement' && (
        <div className={styles.sliders}>
          <NumericSlider label="4D X–M Rotation" min={-180} max={180} step={2} value={xmDeg} onChange={setXmDeg} unit="°" />
          <NumericSlider label="4D Z–M Rotation" min={-180} max={180} step={2} value={zmDeg} onChange={setZmDeg} unit="°" />
        </div>
      )}

      <div className={height === 'tall' ? styles.stageTall : height === 'compact' ? styles.stageCompact : styles.stage}>
        <Canvas
          frameloop="demand"
          dpr={[1, 2]}
          camera={{ position: [0, 0, GLOME_CAMERA_START], fov: 46 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <GlomeSceneInner
            nodes={nodes}
            projection={projection}
            xmAngle={(xmDeg * Math.PI) / 180}
            zmAngle={(zmDeg * Math.PI) / 180}
            colorBy={colorBy}
            highlightSet={highlightSet}
            highlightOrdinal={highlightOrdinal}
            showTrajectory={showTrajectory}
            showLabels={showLabels}
            palette={palette}
            onSelectNode={onSelectNode}
          />
        </Canvas>
      </div>
      {note && <p className={styles.note}>{note}</p>}
    </div>
  );
}
