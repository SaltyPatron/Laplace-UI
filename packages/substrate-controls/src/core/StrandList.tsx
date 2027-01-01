import { useMemo, useState } from 'react';
import type { EntityRef, Strand } from '@laplace/sdk';
import { Badge, Button, type BadgeTone } from '@laplace/ui';
import { EntityChip } from './EntityChip.js';
import styles from './StrandList.module.css';

const STATE_TONE: Record<Strand['state'], BadgeTone> = {
  confirmed: 'confirmed',
  contested: 'contested',
  refuted: 'refuted',
  thin: 'thin',
  prior: 'neutral',
  structural: 'structural',
};

function relationLabel(kind: string): string {
  const raw = kind.startsWith('attested:') ? kind.slice(9) : kind;
  if (/^[0-9a-f]{32}$/i.test(raw.trim())) return 'unnamed relation';
  return raw.replace(/([a-z])([A-Z])/g, '$1 $2').replaceAll('_', ' ').toLowerCase();
}

function strengthPercent(strength: number | null): number {
  if (strength == null || !Number.isFinite(strength)) return 50;
  if (strength >= 0 && strength <= 1.5) return Math.max(0, Math.min(100, strength * 100));
  return Math.max(0, Math.min(100, ((strength - 800) / 1400) * 100));
}

export interface StrandListProps {
  subjectId: string;
  subjectLabel: string;
  strands: readonly Strand[];
  truncatedOut?: boolean;
  truncatedIn?: boolean;
  onSelectEntity?: (entity: EntityRef) => void;
  emptyMessage?: string;
}

/**
 * Grouped attested & structural strands with relation filters, Glicko-2 standing meter,
 * and expandable spider/witness attribution (CLAIM-1, ENT-1, #2178).
 */
export function StrandList({
  subjectId,
  subjectLabel,
  strands,
  truncatedOut = false,
  truncatedIn = false,
  onSelectEntity,
  emptyMessage = 'No attested relations loaded for this entity.',
}: StrandListProps) {
  const subject = subjectId.toLowerCase();
  const [selectedRel, setSelectedRel] = useState<string | null>(null);
  const [showAllRelPills, setShowAllRelPills] = useState(false);
  const [openSpiders, setOpenSpiders] = useState<Record<string, boolean>>({});
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const groups = useMemo(() => {
    const map = new Map<string, { title: string; pill: string; out: boolean; items: Strand[] }>();
    for (const s of strands) {
      const out = s.from.id.toLowerCase() === subject;
      const rel = relationLabel(s.kind);
      const key = `${s.kind}|${out ? 'out' : 'in'}`;
      const title = out ? `${subjectLabel || 'subject'} ${rel} …` : `… ${rel} ${subjectLabel || 'subject'}`;
      const pill = `${out ? '→' : '←'} ${rel}`;
      const g = map.get(key) ?? { title, pill, out, items: [] };
      g.items.push(s);
      map.set(key, g);
    }
    return [...map.entries()].sort((a, b) => b[1].items.length - a[1].items.length);
  }, [strands, subject, subjectLabel]);

  if (strands.length === 0) return <p>{emptyMessage}</p>;

  const anyPartial = truncatedOut || truncatedIn;
  const visible = selectedRel ? groups.filter(([k]) => k === selectedRel) : groups;
  const pillGroups = showAllRelPills ? groups : groups.slice(0, 12);

  return (
    <div className={styles.wrap}>
      {groups.length > 1 && (
        <div className={styles.pills} role="group" aria-label="Filter relations">
          <Button size="sm" variant={selectedRel === null ? 'primary' : 'secondary'} onClick={() => setSelectedRel(null)}>
            All ({strands.length}{anyPartial ? ' loaded' : ''})
          </Button>
          {pillGroups.map(([key, g]) => {
            const partial = g.out ? truncatedOut : truncatedIn;
            return (
              <Button
                key={key}
                size="sm"
                variant={selectedRel === key ? 'primary' : 'secondary'}
                onClick={() => setSelectedRel(selectedRel === key ? null : key)}
              >
                {g.pill} ({g.items.length}{partial ? '+' : ''})
              </Button>
            );
          })}
          {groups.length > 12 && (
            <Button size="sm" variant="ghost" onClick={() => setShowAllRelPills((v) => !v)}>
              {showAllRelPills ? 'Fewer filters' : `+${groups.length - 12} more relations`}
            </Button>
          )}
        </div>
      )}

      {visible.map(([key, g]) => {
        const showAll = Boolean(expandedGroups[key]);
        const slice = showAll ? g.items : g.items.slice(0, 8);
        const partial = g.out ? truncatedOut : truncatedIn;
        return (
          <div key={key} className={styles.group}>
            <h3 className={styles.groupTitle}>
              {g.title} ({g.items.length}{partial ? ' loaded · partial' : ''})
            </h3>
            <ul className={styles.list}>
              {slice.map((s, idx) => {
                const out = s.from.id.toLowerCase() === subject;
                const other = out ? s.to : s.from;
                const rowKey = `${key}:${other.id}:${idx}`;
                const expanded = Boolean(openSpiders[rowKey]);
                const pct = strengthPercent(s.strength);
                return (
                  <li key={rowKey} className={styles.row}>
                    <div className={styles.rowMain}>
                      <EntityChip entity={other} onSelect={onSelectEntity} />
                      <div className={styles.side}>
                        <Badge tone={STATE_TONE[s.state]}>{s.state}</Badge>
                        {s.strength != null && s.state !== 'structural' && (
                          <span
                            className={styles.meter}
                            title={`Conservative standing: ${s.strength.toFixed(1)}`}
                          >
                            <span
                              className={styles.meterFill}
                              style={{ '--meter-pct': `${pct.toFixed(1)}%` } as React.CSSProperties}
                            />
                          </span>
                        )}
                        {s.spiders.length > 0 && (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-expanded={expanded}
                            onClick={() => setOpenSpiders((p) => ({ ...p, [rowKey]: !expanded }))}
                          >
                            {s.spiders.length} {s.spiders.length === 1 ? 'witness' : 'witnesses'}
                          </Button>
                        )}
                      </div>
                    </div>
                    {expanded && (
                      <div className={styles.spiders}>
                        {s.spiders.map((sp) => (
                          <Badge key={sp.witness.id}>
                            {sp.witness.label || sp.witness.id.slice(0, 10)} · trust {sp.trust} · {sp.count}g
                          </Badge>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {g.items.length > 8 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setExpandedGroups((p) => ({ ...p, [key]: !showAll }))}
              >
                {showAll ? 'Show fewer' : `Show all ${g.items.length} in group`}
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
