import { useMemo, useState } from 'react';
import { Check, Edit3 } from 'lucide-react';
import { arenaApi, type CompetitionDetail, type CompetitionMatch } from '@laplace/sdk';
import { Badge, Button, Input, SheetCard } from '@laplace/ui';
import styles from './ArenaEvents.module.css';

export function ArenaBracketView({
  event,
  onUpdated,
}: {
  event: CompetitionDetail;
  onUpdated: () => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [scores, setScores] = useState<string[]>([]);
  const [places, setPlaces] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const entrantNames = useMemo(
    () => new Map((event.entrants ?? []).map((e) => [e.id, e.name])),
    [event.entrants],
  );
  const matchNames = useMemo(
    () => new Map((event.matches ?? []).map((m) => [m.id, m.name || m.id.slice(0, 8)])),
    [event.matches],
  );

  function beginEdit(m: CompetitionMatch) {
    setEditingId(m.id);
    setScores(m.slots.map((s) => s.score ?? ''));
    setPlaces(m.slots.map((s, idx) => s.place ?? idx + 1));
    setErr(null);
  }

  async function saveResult(m: CompetitionMatch) {
    setBusy(true);
    setErr(null);
    try {
      await arenaApi.recordResult(
        event.id,
        m.id,
        m.slots.map((_, idx) => ({
          score: scores[idx]?.trim() ? scores[idx]!.trim() : null,
          place: Math.max(1, Number(places[idx]) || idx + 1),
        })),
      );
      setEditingId(null);
      onUpdated();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const stages = event.stages ?? [];
  const matches = event.matches ?? [];
  if (matches.length === 0) return null;

  return (
    <>
      {err && <Badge tone="refuted">{err}</Badge>}
      {(stages.length > 0 ? stages : [{ id: 'main', title: 'Main Bracket', rounds: [] }]).map((stage) => {
        const stageMatches = matches.filter((m) => m.stage === stage.id || stages.length === 0);
        const rounds = [...new Set(stageMatches.map((m) => m.round))].sort((a, b) => a - b);
        if (rounds.length === 0) return null;
        return (
          <SheetCard key={stage.id} title={stage.title} subtitle={`${stageMatches.length} matches across ${rounds.length} rounds`}>
            <div className={styles.bracketGrid}>
              {rounds.map((rNum) => {
                const roundMatches = stageMatches.filter((m) => m.round === rNum);
                const rTitle = stage.rounds?.[rNum] ?? stage.rounds?.[rNum - 1] ?? `Round ${rNum + 1}`;
                return (
                  <div className={styles.roundCol} key={rNum}>
                    <h4 className={styles.roundTitle}>{rTitle}</h4>
                    {roundMatches.map((m) => {
                      const isEditing = editingId === m.id;
                      const ready = m.slots.every((s) => Boolean(s.entrant));
                      return (
                        <article className={styles.matchCard} key={m.id}>
                          <div className={styles.matchHead}>
                            <strong>{m.name || `Match ${m.id.slice(0, 6)}`}</strong>
                            <Badge tone={m.state === 'final' ? 'confirmed' : m.state === 'live' ? 'accent' : 'neutral'}>
                              {m.state}
                            </Badge>
                          </div>
                          {m.slots.map((s, idx) => {
                            const label = s.entrant
                              ? (entrantNames.get(s.entrant) ?? s.entrant)
                              : s.from
                                ? `${s.from.place === 1 ? 'Winner' : `Place #${s.from.place}`} of ${matchNames.get(s.from.match) ?? s.from.match}`
                                : 'TBD';
                            return (
                              <div className={`${styles.slotRow} ${s.place === 1 ? styles.slotWinner : ''}`} key={idx}>
                                <span>{label}</span>
                                {isEditing ? (
                                  <div className={styles.rowBar}>
                                    <Input
                                      aria-label={`Score for ${label}`}
                                      placeholder="Score"
                                      value={scores[idx] ?? ''}
                                      onChange={(e) => setScores((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))}
                                    />
                                    <Button
                                      size="sm"
                                      variant={places[idx] === 1 ? 'primary' : 'ghost'}
                                      onClick={() => setPlaces(m.slots.map((_, i) => (i === idx ? 1 : 2)))}
                                    >
                                      Win
                                    </Button>
                                  </div>
                                ) : (
                                  <code>{s.score ?? (s.place === 1 ? 'W' : '—')}</code>
                                )}
                              </div>
                            );
                          })}
                          {event.host && ready && (
                            <div className={styles.rowBar}>
                              {isEditing ? (
                                <>
                                  <Button size="sm" variant="primary" icon={<Check size={12} />} disabled={busy} onClick={() => void saveResult(m)}>
                                    Save Result
                                  </Button>
                                  <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
                                </>
                              ) : (
                                <Button size="sm" variant="ghost" icon={<Edit3 size={12} />} onClick={() => beginEdit(m)}>
                                  {m.state === 'final' ? 'Edit Result' : 'Enter Result'}
                                </Button>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </SheetCard>
        );
      })}
    </>
  );
}
