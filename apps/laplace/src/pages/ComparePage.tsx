import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeftRight } from 'lucide-react';
import { entityApi, useResource } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, JsonInspector, SheetCard, StateFrame } from '@laplace/ui';
import { EntityChip } from '@laplace/substrate-controls';
import styles from './Pages.module.css';

interface ShapeSide {
  reference?: string;
  id_hex?: string;
  label?: string;
  tier?: number;
  present?: boolean;
  points?: { ordinal: number; x: number; y: number; z: number; m: number; child_label?: string }[];
}

interface ShapePayload {
  x?: ShapeSide;
  y?: ShapeSide;
  frechet_distance?: number | null;
  dtw_distance?: number | null;
  hausdorff_distance?: number | null;
}

interface MatchupPayload {
  shared?: { entity_id_hex?: string; id_hex?: string; label?: string; relation?: string; witnesses?: number; eff_mu?: number }[];
  rows?: { target?: string; target_label?: string; relation_label?: string; witnesses?: number; rating?: number }[];
  verdict?: string;
  summary?: string;
}

function projectCurve(pts: NonNullable<ShapeSide['points']>): string {
  if (pts.length === 0) return '';
  return pts
    .map((p) => {
      const sx = 160 + p.x * 120;
      const sy = 100 - p.y * 80;
      return `${sx.toFixed(1)},${sy.toFixed(1)}`;
    })
    .join(' ');
}

export function ComparePage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const x = params.get('x') ?? 'dog';
  const y = params.get('y') ?? 'cat';
  const [xDraft, setXDraft] = useState(x);
  const [yDraft, setYDraft] = useState(y);
  useEffect(() => { setXDraft(x); setYDraft(y); }, [x, y]);
  const canCompare = Boolean(xDraft.trim() && yDraft.trim());

  const ready = x.trim().length > 0 && y.trim().length > 0;
  const matchup = useResource({
    key: JSON.stringify(['compare:matchup', x, y]),
    enabled: ready,
    read: (signal) => entityApi.fetchMatchup(x, y, { signal }),
  });
  const shape = useResource({
    key: JSON.stringify(['compare:shape', x, y]),
    enabled: ready,
    read: (signal) => entityApi.fetchShapeCompare(x, y, { signal }),
  });

  function apply(nx: string, ny: string) {
    setXDraft(nx);
    setYDraft(ny);
    const next = new URLSearchParams(params);
    next.set('x', nx);
    next.set('y', ny);
    setParams(next);
  }

  const mData = (matchup.data ?? {}) as MatchupPayload;
  const sData = (shape.data ?? {}) as ShapePayload;
  const sharedRows = (mData.shared ?? mData.rows ?? []) as Record<string, unknown>[];
  const ptsX = sData.x?.points ?? [];
  const ptsY = sData.y?.points ?? [];

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard title="Compare Subjects (Meaning & 4D Form)" subtitle="Side-by-side attested matchup and realized S³ curve distances">
          <div className={styles.searchRow}>
            <div className={styles.searchInput}>
              <Input placeholder="First subject (word or 32-hex ID)…" value={xDraft} onChange={(e) => setXDraft(e.target.value)} />
            </div>
            <Button variant="ghost" disabled={!canCompare} icon={<ArrowLeftRight size={15} />} onClick={() => apply(yDraft, xDraft)}>
              Swap
            </Button>
            <div className={styles.searchInput}>
              <Input placeholder="Second subject (word or 32-hex ID)…" value={yDraft} onChange={(e) => setYDraft(e.target.value)} />
            </div>
            <Button variant="primary" disabled={!canCompare} onClick={() => apply(xDraft, yDraft)}>
              Compare
            </Button>
          </div>
          <div className={styles.rowBar}>
            <Button size="sm" variant="secondary" onClick={() => apply('dog', 'cat')}>dog vs cat</Button>
            <Button size="sm" variant="secondary" onClick={() => apply('king', 'ring')}>king vs ring (form)</Button>
            <Button size="sm" variant="secondary" onClick={() => apply('king', 'queen')}>king vs queen (meaning)</Button>
            <Button size="sm" variant="secondary" onClick={() => apply('255', '256')}>255 vs 256</Button>
          </div>
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard title="Attested Matchup (Meaning)" subtitle="Shared claims, contrasting predicates & witness overlap">
          <StateFrame status={matchup.status} error={matchup.error} onRetry={() => matchup.reload()}>
            {mData.verdict && <Badge tone="accent">{mData.verdict}</Badge>}
            {mData.summary && <p>{mData.summary}</p>}
            {sharedRows.length > 0 ? (
              <DataGrid
                label="Shared matchup links"
                rows={sharedRows}
                rowKey={(r, i) => String(r.entity_id_hex ?? r.id_hex ?? r.target ?? i)}
                columns={[
                  {
                    key: 'target',
                    label: 'Shared Target',
                    render: (r) => {
                      const id = String(r.entity_id_hex ?? r.id_hex ?? r.target ?? '');
                      const lbl = String(r.label ?? r.target_label ?? id.slice(0, 12));
                      return /^[0-9a-f]{32}$/i.test(id) ? (
                        <EntityChip entity={{ id, label: lbl }} onSelect={(e) => navigate(`/entity/${e.id}`)} />
                      ) : (
                        <strong>{lbl}</strong>
                      );
                    },
                  },
                  { key: 'relation', label: 'Relation', render: (r) => <Badge>{String(r.relation ?? r.relation_label ?? 'shared')}</Badge> },
                  { key: 'witnesses', label: 'Witnesses', render: (r) => String(r.witnesses ?? '—') },
                ]}
              />
            ) : (
              matchup.data && <p>Matchup returned no shared relation rows between “{x}” and “{y}”.</p>
            )}
            {matchup.data && (
              <details>
                <summary>Inspect raw matchup JSON</summary>
                <JsonInspector data={matchup.data} label="Matchup payload" initialDepth={1} />
              </details>
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard title="Realized Curve Comparison (Form ≠ Meaning)" subtitle="Geodesic, Fréchet, DTW & Hausdorff distances over child S³ trajectories">
          <StateFrame status={shape.status} error={shape.error} onRetry={() => shape.reload()}>
            {shape.data && (
              <>
                <div className={styles.rowBar}>
                  <Badge tone="accent">
                    Fréchet: {sData.frechet_distance != null ? sData.frechet_distance.toFixed(4) : '—'}
                  </Badge>
                  <Badge tone="structural">
                    DTW: {sData.dtw_distance != null ? sData.dtw_distance.toFixed(4) : '—'}
                  </Badge>
                  <Badge>
                    Hausdorff: {sData.hausdorff_distance != null ? sData.hausdorff_distance.toFixed(4) : '—'}
                  </Badge>
                </div>

                <div className={styles.rowBar}>
                  {sData.x?.id_hex && (
                    <EntityChip
                      entity={{ id: sData.x.id_hex, label: `X: ${sData.x.label || x}` }}
                      onSelect={(e) => navigate(`/entity/${e.id}`)}
                    />
                  )}
                  {sData.y?.id_hex && (
                    <EntityChip
                      entity={{ id: sData.y.id_hex, label: `Y: ${sData.y.label || y}` }}
                      onSelect={(e) => navigate(`/entity/${e.id}`)}
                    />
                  )}
                </div>

                {(ptsX.length > 0 || ptsY.length > 0) && (
                  <svg viewBox="0 0 320 200" role="img" aria-label="4D form curve projection">
                    <circle cx="160" cy="100" r="88" fill="none" stroke="currentColor" strokeOpacity="0.18" />
                    {ptsX.length > 1 && (
                      <polyline fill="none" stroke="var(--lp-accent)" strokeWidth="2.5" points={projectCurve(ptsX)} />
                    )}
                    {ptsY.length > 1 && (
                      <polyline fill="none" stroke="var(--lp-epistemic-confirmed)" strokeWidth="2.5" strokeDasharray="4 3" points={projectCurve(ptsY)} />
                    )}
                  </svg>
                )}

                <details>
                  <summary>Inspect raw curve JSON</summary>
                  <JsonInspector data={shape.data} label="Shape payload" initialDepth={1} />
                </details>
              </>
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}
