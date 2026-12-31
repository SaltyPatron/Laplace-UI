import { useMemo } from 'react';
import type { StorageProofPackedVertex } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, NumericSlider, SheetCard } from '@laplace/ui';
import { Glome3D, buildDistributionNodes, carrierLane, metadataLane, type CarrierLane } from '@laplace/substrate-controls';
import styles from './DevelopersApp.module.css';

function BitLane({
  axis,
  lane,
  segments,
  encoding,
}: {
  axis: string;
  lane: CarrierLane;
  segments: { label: string; bits: string }[];
  encoding: string;
}) {
  return (
    <div className={styles.bitLane}>
      <div className={styles.bitLaneHead}>
        <strong>{axis}</strong>
        <code>float64 0x{lane.rawHex}</code>
        <span>{encoding}</span>
      </div>
      <div className={styles.bitSegments}>
        {segments.map((seg) => (
          <div className={styles.bitSegment} key={seg.label}>
            <span>{seg.label}</span>
            <code>{seg.bits}</code>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProofBitPackingPanel({ row }: { row: StorageProofPackedVertex | null }) {
  if (!row) {
    return <p className={styles.mutedText}>Select a compositional node with packed vertices to inspect its 212-bit IEEE-754 carrier.</p>;
  }
  const x = carrierLane(row.x);
  const y = carrierLane(row.y);
  const z = carrierLane(row.z);
  const m = metadataLane(row.m);

  return (
    <div className={styles.bitPacking}>
      <div className={styles.proofSummary}>
        <Badge tone="accent">Child: {row.child_id_hex.slice(0, 12)}…</Badge>
        <Badge>Logical ord: {row.logical_ordinal}</Badge>
        <Badge>Run: ×{row.run_length}</Badge>
        <Badge>said={row.said} · out={row.outcome} · pos={row.position}</Badge>
        <Badge>spare=0x{(row.spare ?? 0).toString(16)}</Badge>
      </div>
      <BitLane
        axis="X"
        lane={x}
        encoding="fixed exp −2 · 52 mantissa bits"
        segments={[
          { label: 'spare [8:0]', bits: x.bits.slice(1, 10) },
          { label: 'id [42:0]', bits: x.bits.slice(10) },
        ]}
      />
      <BitLane
        axis="Y"
        lane={y}
        encoding="fixed exp −2 · 52 mantissa bits"
        segments={[
          { label: 'spare [17:9]', bits: y.bits.slice(1, 10) },
          { label: 'id [85:43]', bits: y.bits.slice(10) },
        ]}
      />
      <BitLane
        axis="Z"
        lane={z}
        encoding="fixed exp −2 · 52 mantissa bits"
        segments={[
          { label: 'spare [27:18]', bits: z.bits.slice(1, 11) },
          { label: 'id [127:86]', bits: z.bits.slice(11) },
        ]}
      />
      <BitLane
        axis="M"
        lane={m}
        encoding="integer-valued · 53 exact bits"
        segments={[
          { label: 'position [17:0]', bits: m.bits.slice(0, 18) },
          { label: 'outcome [1:0]', bits: m.bits.slice(18, 20) },
          { label: 'said [2:0]', bits: m.bits.slice(20, 23) },
          { label: 'run [29:0]', bits: m.bits.slice(23) },
        ]}
      />
    </div>
  );
}

export function ProofDistributionLab({
  atomWindow,
  occupied,
  onChangeOccupied,
}: {
  atomWindow: number;
  occupied: number;
  onChangeOccupied: (v: number) => void;
}) {
  const bounded = Math.min(atomWindow, Math.max(1000, occupied));
  const legacyNodes = useMemo(() => buildDistributionNodes(bounded, atomWindow, false), [bounded, atomWindow]);
  const openNodes = useMemo(() => buildDistributionNodes(bounded, atomWindow, true), [bounded, atomWindow]);
  const openT = openNodes.map((n) => n.x * n.x + n.y * n.y);
  const openSpan = openT.length ? Math.max(...openT) - Math.min(...openT) : 0;

  return (
    <SheetCard
      title="Tier-0 Super-Fibonacci Distribution Lab (3D WebGL)"
      subtitle="Compare retired bounded rank/N latitude against canonical bit-reversed open radical-inverse S³ coverage"
    >
      <div className={styles.proofSummary}>
        <div className={styles.proofInput}>
          <NumericSlider
            label="Occupied DUCET Prefix"
            min={1000}
            max={atomWindow}
            step={1000}
            value={bounded}
            onChange={onChangeOccupied}
          />
        </div>
        {[150_000, 250_000, 500_000, atomWindow].map((v) => (
          <Button key={v} size="sm" variant={bounded === v ? 'primary' : 'ghost'} onClick={() => onChangeOccupied(v)}>
            {v === atomWindow ? 'Full Window' : v.toLocaleString()}
          </Button>
        ))}
      </div>
      <div className={styles.proofSummary}>
        <Badge>Legacy latitude share: {((bounded / atomWindow) * 100).toFixed(2)}%</Badge>
        <Badge tone="confirmed">Canonical radial span: {(openSpan * 100).toFixed(2)}%</Badge>
        <Badge tone="accent">Sampled: {legacyNodes.length.toLocaleString()} points per sphere</Badge>
      </div>
      <BentoGrid>
        <BentoCell span={6}>
          <Glome3D
            nodes={legacyNodes}
            projection="placement"
            allowProjectionSwitch={false}
            showTrajectory={false}
            showLabelsDefault={false}
            height="compact"
            note="Legacy rank/N mapping: early DUCET ranks pack into a narrow Hopf-latitude band."
          />
        </BentoCell>
        <BentoCell span={6}>
          <Glome3D
            nodes={openNodes}
            projection="placement"
            allowProjectionSwitch={false}
            showTrajectory={false}
            showLabelsDefault={false}
            height="compact"
            note="Canonical radical-inverse mapping: same DUCET ranks spread uniformly over the full S³ shell."
          />
        </BentoCell>
      </BentoGrid>
    </SheetCard>
  );
}
