import { useMemo, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { searchApi, useResource, type StorageProofNode } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, JsonInspector, SheetCard, StateFrame } from '@laplace/ui';
import {
  Glome3D,
  packedVertexToCarrierNode,
  proofNodeToGlomeNode,
  realizedVertexToGlomeNode,
} from '@laplace/substrate-controls';
import { ProofBitPackingPanel, ProofDistributionLab } from './ProofBitPanels.js';
import styles from './DevelopersApp.module.css';

function depthOf(node: StorageProofNode, byOrdinal: Map<number, StorageProofNode>): number {
  let d = 0;
  let parent = node.parent_ordinal;
  const seen = new Set<number>();
  while (parent != null && !seen.has(parent)) {
    seen.add(parent);
    const p = byOrdinal.get(parent);
    if (!p) break;
    d += 1;
    parent = p.parent_ordinal;
  }
  return d;
}

export function ProofsPage() {
  const [text, setText] = useState('cumulonimbus');
  const [active, setActive] = useState('cumulonimbus');
  const [direction, setDirection] = useState<'trunk' | 'leaf'>('trunk');
  const [selectedOrdinal, setSelectedOrdinal] = useState<number | null>(null);
  const [selectedPackedIdx, setSelectedPackedIdx] = useState(0);
  const [occupiedRanks, setOccupiedRanks] = useState(250_000);

  const proof = useResource({
    key: `dev:proof:${active}`,
    enabled: active.length > 0,
    read: (s) => searchApi.storageProof(active, { signal: s }),
  });

  const data = proof.data;
  const invariants = data?.invariants ?? [];
  const nodes = data?.nodes ?? [];

  const byOrdinal = useMemo(() => new Map(nodes.map((n) => [n.ordinal, n])), [nodes]);
  const selected = useMemo(() => {
    if (!data) return null;
    if (selectedOrdinal != null && byOrdinal.has(selectedOrdinal)) return byOrdinal.get(selectedOrdinal)!;
    return (
      nodes.find((n) => n.id_hex === data.root_id_hex) ??
      nodes.find((n) => n.ordinal === data.natural_unit_ordinal) ??
      nodes.find((n) => n.tier > 0) ??
      nodes[0] ??
      null
    );
  }, [data, nodes, selectedOrdinal, byOrdinal]);

  const orderedNodes = useMemo(() => {
    return nodes.slice().sort((a, b) => {
      const da = depthOf(a, byOrdinal);
      const db = depthOf(b, byOrdinal);
      if (direction === 'leaf') {
        if (a.tier !== b.tier) return a.tier - b.tier;
        if (da !== db) return db - da;
      } else if (da !== db) {
        return da - db;
      }
      return a.text_offset !== b.text_offset ? a.text_offset - b.text_offset : a.ordinal - b.ordinal;
    });
  }, [nodes, byOrdinal, direction]);

  const placementNodes = useMemo(
    () =>
      nodes.map((n) =>
        proofNodeToGlomeNode(
          n,
          n.ordinal === selected?.ordinal,
          n.parent_ordinal != null ? byOrdinal.get(n.parent_ordinal)?.id_hex : undefined,
        ),
      ),
    [nodes, selected?.ordinal, byOrdinal],
  );

  const carrierNodes = useMemo(() => (selected?.packed_vertices ?? []).map(packedVertexToCarrierNode), [selected]);
  const realizedNodes = useMemo(() => {
    if (!selected) return [];
    return [
      proofNodeToGlomeNode(selected, true),
      ...(selected.realized_vertices ?? []).map((rv) => realizedVertexToGlomeNode(rv, selected.id_hex)),
    ];
  }, [selected]);

  const packedRow = selected?.packed_vertices?.[selectedPackedIdx] ?? selected?.packed_vertices?.[0] ?? null;

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title="Executable Merkle Storage Proof (Live Native Kernels)"
          subtitle="Verify BLAKE3 composition, S³ Tier-0 placement, bounded B⁴ centroids, 212-bit IEEE-754 mantissa packing, and RLE round-trip"
        >
          <div className={styles.proofBar}>
            <div className={styles.proofInput}>
              <Input
                value={text}
                placeholder="Enter any string (e.g. cumulonimbus, 255, Laplace, 犬)…"
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setSelectedOrdinal(null);
                    setSelectedPackedIdx(0);
                    setActive(text);
                  }
                }}
              />
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setSelectedOrdinal(null);
                setSelectedPackedIdx(0);
                setActive(text);
              }}
            >
              Compute Storage Proof
            </Button>
            {['255', 'cumulonimbus', 'Laplace', '犬'].map((sample) => (
              <Button
                key={sample}
                size="sm"
                variant="ghost"
                onClick={() => {
                  setText(sample);
                  setSelectedOrdinal(null);
                  setSelectedPackedIdx(0);
                  setActive(sample);
                }}
              >
                {sample}
              </Button>
            ))}
          </div>
          {data && (
            <div className={styles.proofSummary}>
              <Badge tone="accent">Root BLAKE3: {data.root_id_hex}</Badge>
              <Badge tone={data.perfcache_aligned ? 'confirmed' : 'contested'}>
                {data.perfcache_aligned ? 'ROM ↔ DB Perfcache Aligned' : 'Perfcache Drift'}
              </Badge>
              <Badge>{nodes.length} Merkle nodes</Badge>
              <Badge>ROM {data.perfcache_receipt_hex.slice(0, 12)}…</Badge>
              <a href={`/entity/${data.root_id_hex}`}>
                <Button size="sm" variant="secondary">Open Character Sheet</Button>
              </a>
            </div>
          )}
        </SheetCard>
      </BentoCell>

      <BentoCell span={5}>
        <SheetCard title="Executable Invariants" subtitle="Calculated live from native decomposition & storage kernels">
          <StateFrame status={proof.status} error={proof.error} onRetry={() => proof.reload()}>
            <div className={styles.invariantList}>
              {invariants.map((inv) => (
                <div key={inv.key}>
                  <Badge tone={inv.passed ? 'confirmed' : 'refuted'}>
                    {inv.passed ? <CheckCircle2 size={12} /> : <XCircle size={12} />} {inv.passed ? 'PASS' : 'FAIL'} · {inv.key}
                  </Badge>{' '}
                  <strong>{inv.label}</strong>
                  {inv.observed && <p>{inv.observed}</p>}
                </div>
              ))}
            </div>
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={7}>
        <SheetCard
          title="Real 4-D Placement Glome (3D WebGL S³ / B⁴)"
          subtitle="Tier-0 leaves sit on S³ (‖r₄‖ = 1); composed ancestors sit at exact interior centroids inside B⁴"
          fullscreenable
        >
          <StateFrame status={proof.status} error={proof.error} onRetry={() => proof.reload()}>
            {placementNodes.length > 0 && (
              <Glome3D
                nodes={placementNodes}
                projection="placement"
                highlightIds={selected ? [selected.id_hex] : []}
                height="standard"
                note="Click any point to inspect its exact 212-bit packed carrier and realized child curve below."
                onSelectNode={(n) => {
                  if (n.ordinal != null && byOrdinal.has(n.ordinal)) {
                    setSelectedOrdinal(n.ordinal);
                    setSelectedPackedIdx(0);
                  }
                }}
              />
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={12}>
        <SheetCard
          title="O(Tier) Composition Walk & Merkle Address Ledger"
          subtitle="Click any compositional node to inspect its packed 212-bit carrier vs realized 4D curve"
          actions={
            <>
              <Button size="sm" variant={direction === 'trunk' ? 'primary' : 'ghost'} onClick={() => setDirection('trunk')}>
                trunk → leaf
              </Button>
              <Button size="sm" variant={direction === 'leaf' ? 'primary' : 'ghost'} onClick={() => setDirection('leaf')}>
                leaf → trunk
              </Button>
            </>
          }
        >
          <DataGrid
            label="Storage proof Merkle nodes"
            rows={orderedNodes}
            rowKey={(n) => `${n.ordinal}:${n.id_hex}`}
            columns={[
              {
                key: 'ordinal',
                label: 'Node',
                render: (n) => (
                  <Button
                    size="sm"
                    variant={selected?.ordinal === n.ordinal ? 'primary' : 'ghost'}
                    onClick={() => {
                      setSelectedOrdinal(n.ordinal);
                      setSelectedPackedIdx(0);
                    }}
                  >
                    #{n.ordinal} · {n.label || '∅'}
                  </Button>
                ),
              },
              { key: 'tier', label: 'Tier', render: (n) => <Badge tone={n.tier === 0 ? 'structural' : 'accent'}>T{n.tier}</Badge> },
              { key: 'id_hex', label: 'BLAKE3 ID', render: (n) => <code>{n.id_hex.slice(0, 14)}…</code> },
              { key: 'coord', label: 'PointZM', render: (n) => <code>({n.x.toFixed(3)}, {n.y.toFixed(3)}, {n.z.toFixed(3)}, {n.m.toFixed(3)})</code> },
              { key: 'radius', label: '‖r₄‖', render: (n) => <code>{n.radius.toFixed(6)}</code> },
              { key: 'hilbert', label: 'Hilbert128', render: (n) => <code>{n.hilbert_hex.slice(0, 14)}…</code> },
              { key: 'verts', label: 'Packed', render: (n) => <Badge>{n.packed_vertices?.length ?? 0}v</Badge> },
            ]}
          />
        </SheetCard>
      </BentoCell>

      {selected && selected.packed_vertices.length > 0 && (
        <BentoCell span={12}>
          <SheetCard
            title={`One Composition, Two Non-Interchangeable Views · ${selected.label}`}
            subtitle="Left: 212-bit IEEE-754 mantissa identity carrier · Right: Realized constituent curve in B⁴"
          >
            <div className={styles.proofSummary}>
              {selected.packed_vertices.map((v, idx) => (
                <Button
                  key={v.vertex}
                  size="sm"
                  variant={selectedPackedIdx === idx ? 'primary' : 'secondary'}
                  onClick={() => setSelectedPackedIdx(idx)}
                >
                  v{v.vertex} · ord {v.logical_ordinal}
                  {v.run_length > 1 ? ` ×${v.run_length}` : ''}
                </Button>
              ))}
            </div>
            <BentoGrid>
              <BentoCell span={6}>
                <Glome3D
                  nodes={carrierNodes}
                  projection="carrier"
                  allowProjectionSwitch={false}
                  highlightOrdinal={packedRow?.logical_ordinal ?? null}
                  height="compact"
                  note="212-bit carrier space (X/Y/Z IEEE-754 mantissa bits). M carries run/said/outcome/position metadata."
                />
              </BentoCell>
              <BentoCell span={6}>
                <Glome3D
                  nodes={realizedNodes}
                  projection="placement"
                  allowProjectionSwitch={false}
                  highlightOrdinal={packedRow?.logical_ordinal ?? null}
                  height="compact"
                  note="Realized spatial operand: ordered child PointZM coordinates used by Fréchet / DTW / Hausdorff metrics."
                />
              </BentoCell>
            </BentoGrid>
            <ProofBitPackingPanel row={packedRow} />
          </SheetCard>
        </BentoCell>
      )}

      {data && (
        <BentoCell span={12}>
          <ProofDistributionLab
            atomWindow={data.atom_window || 1_114_112}
            occupied={Math.min(data.atom_window || 1_114_112, occupiedRanks)}
            onChangeOccupied={setOccupiedRanks}
          />
        </BentoCell>
      )}

      {data && (
        <BentoCell span={12}>
          <SheetCard title="Raw Storage Proof Receipt" subtitle="Full JSON returned by POST /v1/explore/storage-proof">
            <JsonInspector data={data} label="Storage proof JSON" initialDepth={1} />
          </SheetCard>
        </BentoCell>
      )}
    </BentoGrid>
  );
}
