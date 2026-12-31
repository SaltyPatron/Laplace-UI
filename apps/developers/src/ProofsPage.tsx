import { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { searchApi, useResource } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, JsonInspector, SheetCard, StateFrame } from '@laplace/ui';
import styles from './DevelopersApp.module.css';

interface StorageProofShape {
  text?: string;
  root_id_hex?: string;
  perfcache_aligned?: boolean;
  invariants?: { key: string; label: string; passed: boolean; observed?: string }[];
  nodes?: {
    ordinal: number;
    label: string;
    tier: number;
    id_hex: string;
    radius?: number;
    hilbert_hex?: string;
    x?: number;
    y?: number;
    z?: number;
    m?: number;
  }[];
}

export function ProofsPage() {
  const [text, setText] = useState('255');
  const [active, setActive] = useState('255');
  const proof = useResource({
    key: `dev:proof:${active}`,
    enabled: active.length > 0,
    read: (s) => searchApi.storageProof(active, { signal: s }),
  });

  const data = proof.data as StorageProofShape | null;
  const invariants = data?.invariants ?? [];
  const nodes = data?.nodes ?? [];

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard title="Interactive Merkle Storage Proof" subtitle="Verify BLAKE3 composition, S³ coordinates, Hilbert order, and RLE round-trip (#2091)">
          <div className={styles.proofBar}>
            <div className={styles.proofInput}>
              <Input
                value={text}
                placeholder="Enter any string (e.g. 255, cumulonimbus, 犬)…"
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setActive(text);
                }}
              />
            </div>
            <Button variant="primary" size="sm" onClick={() => setActive(text)}>
              Verify Proof
            </Button>
          </div>
          {data?.root_id_hex && (
            <div className={styles.proofSummary}>
              <Badge tone="accent">Root BLAKE3: {data.root_id_hex}</Badge>
              <Badge tone={data.perfcache_aligned ? 'confirmed' : 'contested'}>
                {data.perfcache_aligned ? 'ROM ↔ DB Perfcache Aligned' : 'Perfcache Drift'}
              </Badge>
              <a href={`/entity/${data.root_id_hex}`}>
                <Button size="sm" variant="secondary">Open Character Sheet</Button>
              </a>
            </div>
          )}
        </SheetCard>
      </BentoCell>

      <BentoCell span={5}>
        <SheetCard title="Verified Invariants" subtitle="Mathematical guarantees checked live on this decomposition">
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
        <SheetCard title="Merkle DAG Nodes (S³ / B⁴)" subtitle="Exact leaves on S³ (‖r₄‖ = 1) and composed ancestors inside B⁴">
          <StateFrame status={proof.status} error={proof.error} onRetry={() => proof.reload()}>
            {nodes.length > 0 && (
              <svg viewBox="0 0 320 130" width="100%" role="img" aria-label="B4 radial shell projection">
                <circle cx="160" cy="65" r="54" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeDasharray="3 3" />
                <circle cx="160" cy="65" r="27" fill="none" stroke="currentColor" strokeOpacity="0.12" />
                {nodes.slice(0, 24).map((n, idx) => {
                  const angle = (idx / Math.max(1, Math.min(24, nodes.length))) * Math.PI * 2;
                  const rad = Math.min(1, Math.max(0.1, n.radius ?? (n.tier === 0 ? 1 : 0.6))) * 52;
                  const cx = 160 + Math.cos(angle) * rad;
                  const cy = 65 + Math.sin(angle) * rad;
                  return (
                    <g key={`${n.ordinal}:${n.id_hex}`}>
                      <circle cx={cx} cy={cy} r={n.tier === 0 ? 4 : 6} fill="currentColor" opacity={n.tier === 0 ? 0.65 : 0.95} />
                      <text x={cx + 7} y={cy + 3} fontSize="8" fill="currentColor" opacity="0.8">{n.label.slice(0, 10)}</text>
                    </g>
                  );
                })}
              </svg>
            )}
            <DataGrid
              label="Storage proof nodes"
              rows={nodes}
              rowKey={(n) => `${n.ordinal}:${n.id_hex}`}
              columns={[
                { key: 'ordinal', label: '#', render: (n) => String(n.ordinal) },
                { key: 'label', label: 'Surface', render: (n) => <strong>{n.label}</strong> },
                { key: 'tier', label: 'Tier', render: (n) => <Badge>T{n.tier}</Badge> },
                { key: 'id_hex', label: 'BLAKE3 ID', render: (n) => <code>{n.id_hex.slice(0, 14)}…</code> },
                { key: 'radius', label: '‖r₄‖', render: (n) => (n.radius != null ? n.radius.toFixed(6) : '—') },
                { key: 'hilbert', label: 'Hilbert', render: (n) => <code>{n.hilbert_hex?.slice(0, 12) ?? '—'}</code> },
              ]}
            />
            {proof.data && (
              <details>
                <summary>Inspect raw proof JSON</summary>
                <JsonInspector data={proof.data} label="Storage proof JSON" initialDepth={1} />
              </details>
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}
