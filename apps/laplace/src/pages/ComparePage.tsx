import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeftRight } from 'lucide-react';
import { entityApi, useResource } from '@laplace/sdk';
import { BentoCell, BentoGrid, Button, Input, JsonInspector, SheetCard, StateFrame } from '@laplace/ui';
import styles from './Pages.module.css';

export function ComparePage() {
  const [params, setParams] = useSearchParams();
  const x = params.get('x') ?? '';
  const y = params.get('y') ?? '';
  const [xDraft, setXDraft] = useState(x);
  const [yDraft, setYDraft] = useState(y);

  const ready = x.trim().length > 0 && y.trim().length > 0;
  const matchup = useResource({
    key: `compare:matchup:${x}:${y}`,
    enabled: ready,
    read: (signal) => entityApi.fetchMatchup(x, y, { signal }),
  });
  const shape = useResource({
    key: `compare:shape:${x}:${y}`,
    enabled: ready,
    read: (signal) => entityApi.fetchShapeCompare(x, y, { signal }),
  });

  function apply(nx: string, ny: string) {
    setXDraft(nx);
    setYDraft(ny);
    const next = new URLSearchParams();
    if (nx.trim()) next.set('x', nx.trim());
    if (ny.trim()) next.set('y', ny.trim());
    setParams(next);
  }

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard title="Compare Subjects (Meaning & 4D Shape)" subtitle="Side-by-side consensus matchup and realized Fréchet trajectory distance">
          <div className={styles.searchRow}>
            <div className={styles.searchInput}>
              <Input placeholder="First subject (word or 32-hex ID)…" value={xDraft} onChange={(e) => setXDraft(e.target.value)} />
            </div>
            <Button variant="ghost" icon={<ArrowLeftRight size={15} />} onClick={() => apply(yDraft, xDraft)}>
              Swap
            </Button>
            <div className={styles.searchInput}>
              <Input placeholder="Second subject (word or 32-hex ID)…" value={yDraft} onChange={(e) => setYDraft(e.target.value)} />
            </div>
            <Button variant="primary" onClick={() => apply(xDraft, yDraft)}>
              Compare
            </Button>
          </div>
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard title="Attested Matchup (Meaning)" subtitle="Shared claims, contrasting predicates & witness overlap">
          <StateFrame status={matchup.status} error={matchup.error} onRetry={() => matchup.reload()}>
            {matchup.data && <JsonInspector data={matchup.data} label="Matchup result" />}
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard title="Realized Curve Comparison (Form ≠ Meaning)" subtitle="Geodesic & Fréchet distance over child S³ trajectories">
          <StateFrame status={shape.status} error={shape.error} onRetry={() => shape.reload()}>
            {shape.data && <JsonInspector data={shape.data} label="Shape comparison" />}
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}
