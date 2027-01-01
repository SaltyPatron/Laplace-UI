import type { CoverageMeta, EntityRef, Spider, Strand, StrandState } from '../types.js';
import type { RawEntityDetail } from './entityTypes.js';

function strandState(
  mu?: number | null,
  witnesses?: number,
  spiders?: { score?: number }[],
): StrandState {
  if (!witnesses) return 'prior';
  const scored = (spiders ?? []).filter((sp) => typeof sp.score === 'number' && Number.isFinite(sp.score));
  if (scored.length > 0) {
    const hasPos = scored.some((sp) => (sp.score as number) >= 0.5);
    const hasNeg = scored.some((sp) => (sp.score as number) < 0.5);
    if (hasPos && hasNeg) return 'contested';
    if (hasNeg && !hasPos) return 'refuted';
  }
  if (mu == null) return 'thin';
  if (mu <= 1.5) return mu >= 0.5 ? 'confirmed' : 'thin';
  return mu >= 1500 ? 'confirmed' : 'thin';
}

export function mapConsensusToStrands(entity: RawEntityDetail): {
  strands: Strand[];
  coverage: CoverageMeta;
  truncatedOut: boolean;
  truncatedIn: boolean;
  evidenceTruncated: boolean;
} {
  const self: EntityRef = { id: entity.id_hex.toLowerCase(), label: entity.label, tier: entity.tier ?? 0, kind: entity.type ?? undefined };
  const all = [...(entity.consensus_out ?? []), ...(entity.consensus_in ?? [])];
  const strands: Strand[] = all.map((row) => {
    const other: EntityRef = { id: row.entity_id_hex.toLowerCase(), label: row.entity_label };
    const isOut = row.direction === 'out';
    const spiders: Spider[] = (row.spiders ?? []).map((sp) => ({
      witness: { id: sp.witness_id_hex.toLowerCase(), label: sp.witness_label },
      trust: Number.isFinite(sp.trust) ? sp.trust.toFixed(2) : '—',
      count: sp.games,
      lineage: sp.lineage_id_hex ?? undefined,
      score: sp.score,
      position: sp.position ?? undefined,
    }));
    return {
      from: isOut ? self : other,
      to: isOut ? other : self,
      kind: `attested:${row.type}`,
      strength: row.eff_mu ?? null,
      uncertainty: null,
      state: strandState(row.eff_mu, row.witnesses, row.spiders),
      spiders,
      claimId: row.claim_id_hex?.toLowerCase(),
    };
  });
  const truncatedOut = Boolean(entity.scan?.consensus_out_truncated);
  const truncatedIn = Boolean(entity.scan?.consensus_in_truncated);
  const evidenceTruncated = Boolean(entity.scan?.evidence_truncated);
  const truncated = truncatedOut || truncatedIn;
  const dirs = [truncatedOut ? 'outbound' : null, truncatedIn ? 'inbound' : null].filter(Boolean).join(' & ');
  return {
    strands,
    truncatedOut,
    truncatedIn,
    evidenceTruncated,
    coverage: {
      loaded: strands.length,
      total: truncated ? null : strands.length,
      truncated,
      truncationReason: truncated ? 'limit' : null,
      scope: truncated ? `${dirs} truncated · partial scan` : entity.scan?.full ? 'full consensus scan' : 'attested consensus relations',
    },
  };
}
