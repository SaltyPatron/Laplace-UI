import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import type { ChatPerformance, ForwardPassProof } from '@laplace/sdk';
import { Badge, DataGrid, SheetCard } from '@laplace/ui';
import styles from './Pages.module.css';

function resolveAction(proof: ForwardPassProof): { label: string; tone: 'confirmed' | 'contested' | 'refuted' } {
  const raw = (proof.disposition ?? '').trim();
  if (/refus|denied|blocked|forbid/i.test(raw)) return { label: 'REFUSE', tone: 'refuted' };
  if (/abstain|unresolved|nothing emitted|no claim/i.test(raw)) return { label: 'ABSTAIN', tone: 'contested' };
  if (proof.ooda?.unverified === true || /contest|unverified|disput|ambig/i.test(raw)) return { label: 'CONTESTED', tone: 'contested' };
  return (proof.steps?.length ?? 0) > 0 || raw ? { label: 'ANSWER', tone: 'confirmed' } : { label: 'UNKNOWN', tone: 'contested' };
}

function formatWallUs(wallUs?: number | null): string {
  if (wallUs == null || !Number.isFinite(wallUs)) return '—';
  return wallUs >= 1000 ? `${(wallUs / 1000).toFixed(2)} ms` : `${wallUs.toLocaleString()} µs`;
}

export function ForwardPassProofCard({
  proof,
  performance,
}: {
  proof: ForwardPassProof;
  performance?: ChatPerformance;
}) {
  const action = resolveAction(proof);
  const wallUs = proof.work?.wall_us ?? proof.wall_us;
  const dbProbes = proof.work?.db_probes ?? proof.db_probes;
  const oodaRounds = proof.ooda?.rounds_run ?? proof.ooda_rounds_run;
  const culpritId = proof.ooda?.culprit_id ?? proof.culprit_id;
  const shares = proof.witness_shares ?? [];
  const steps = proof.steps ?? [];

  return (
    <SheetCard
      title="Forward-Pass Proof & Gödel OODA Receipt"
      subtitle="RESOLVE → COUPLE → ORIENT → ROUTE → SCAN → COMPOSE → PROPOSE → STEER → SELECT → REALIZE → WITNESS"
      icon={<ShieldCheck size={16} />}
      actions={
        <div className={styles.rowBar}>
          <Badge tone={action.tone}>{action.label}</Badge>
          {proof.disposition && <Badge>{proof.disposition}</Badge>}
          {proof.firmware && <Badge tone="accent">firmware: {proof.firmware}</Badge>}
          {proof.witnessed && <Badge tone="confirmed">witnessed #{proof.ordinal ?? 0}</Badge>}
        </div>
      }
    >
      <div className={styles.proofStack}>
        <div className={styles.proofMetrics}>
          <div className={styles.proofStat}>
            <span className={styles.proofLabel}>Mean Confidence</span>
            <strong>{proof.mean_confidence != null ? Number(proof.mean_confidence).toFixed(3) : '—'}</strong>
          </div>
          <div className={styles.proofStat}>
            <span className={styles.proofLabel}>Top Salience</span>
            <strong>{proof.top_salience != null ? Number(proof.top_salience).toFixed(3) : '—'}</strong>
          </div>
          <div className={styles.proofStat}>
            <span className={styles.proofLabel}>DB Probes / Wall</span>
            <strong>{dbProbes != null ? Number(dbProbes).toLocaleString() : '—'} · {formatWallUs(wallUs != null ? Number(wallUs) : null)}</strong>
          </div>
          <div className={styles.proofStat}>
            <span className={styles.proofLabel}>OODA Rounds</span>
            <strong>{oodaRounds ?? 0}</strong>
          </div>
          {performance?.elapsed_ms != null && (
            <div className={styles.proofStat}>
              <span className={styles.proofLabel}>Elapsed / Tokens</span>
              <strong>{Number(performance.elapsed_ms).toFixed(0)} ms · {performance.output_words ?? 0} words</strong>
            </div>
          )}
        </div>

        <div className={styles.rowBar}>
          {proof.session && <Badge>session: {proof.session.slice(0, 12)}</Badge>}
          {proof.turn_id && <Link to={`/entity/${proof.turn_id}`}><Badge tone="accent">turn: {proof.turn_id.slice(0, 12)}…</Badge></Link>}
          {proof.prompt_id && <Link to={`/entity/${proof.prompt_id}`}><Badge>prompt: {proof.prompt_id.slice(0, 12)}…</Badge></Link>}
          {proof.response_id && <Link to={`/entity/${proof.response_id}`}><Badge>response: {proof.response_id.slice(0, 12)}…</Badge></Link>}
          {culpritId && <Link to={`/entity/${culpritId}`}><Badge tone="contested">culprit: {culpritId.slice(0, 12)}…</Badge></Link>}
        </div>

        {shares.length > 0 && (
          <DataGrid
            label="Witness attribution shares"
            rows={shares}
            rowKey={(s, i) => String(s.witness_id ?? s.witness ?? i)}
            columns={[
              {
                key: 'witness',
                label: 'Witness',
                render: (s) => {
                  const id = s.witness_id ?? s.witness;
                  return id ? <Link to={`/entity/${id}`}>{s.label || id.slice(0, 12)}</Link> : <span>{s.label ?? '—'}</span>;
                },
              },
              { key: 'share', label: 'Share', render: (s) => <code>{s.share_bp != null ? `${(Number(s.share_bp) / 100).toFixed(2)}%` : '—'}</code> },
              { key: 'trust', label: 'Trust', render: (s) => <code>{s.trust != null ? Number(s.trust).toFixed(2) : '—'}</code> },
              { key: 'games', label: 'Games', render: (s) => <code>{s.games != null ? Number(s.games).toLocaleString() : '—'}</code> },
            ]}
          />
        )}

        {steps.length > 0 && (
          <DataGrid
            label="Forward-pass trace steps"
            rows={steps}
            rowKey={(s, i) => `${s.step}:${s.event}:${i}`}
            columns={[
              { key: 'step', label: 'Step', render: (s) => <code>#{s.step}</code> },
              { key: 'event', label: 'Event', render: (s) => <Badge tone={s.event === 'emit' ? 'confirmed' : 'neutral'}>{s.event}</Badge> },
              {
                key: 'entity',
                label: 'Entity',
                render: (s) =>
                  s.entity_id_hex && /^[0-9a-f]{32}$/i.test(s.entity_id_hex) ? (
                    <Link to={`/entity/${s.entity_id_hex}`}>{s.entity || s.entity_id_hex.slice(0, 12)}</Link>
                  ) : (
                    <span>{s.entity ?? '—'}</span>
                  ),
              },
              { key: 'relation', label: 'Support', render: (s) => <span>{s.support_relation ?? '—'}</span> },
              { key: 'rating', label: 'Standing', render: (s) => <code>{s.support_rating != null ? `${Math.round(s.support_rating)}${s.support_rd != null ? ` ±${Math.round(s.support_rd)}` : ''}` : '—'}</code> },
            ]}
          />
        )}
      </div>
    </SheetCard>
  );
}
