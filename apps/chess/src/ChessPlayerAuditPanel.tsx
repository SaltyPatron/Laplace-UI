import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BookOpen, Compass, Orbit, Sparkles } from 'lucide-react';
import { chessApi, useResource, type ChessPhaseStats } from '@laplace/sdk';
import { Badge, Button, DataGrid, Select, SheetCard, StateFrame, Switch } from '@laplace/ui';
import styles from './ChessPages.module.css';

const LENS_TITLES: Record<string, string> = {
  masterpiece: 'Complete Masterpiece',
  cleanest_attack: 'Tactical Brilliancy & Dominance',
  greatest_comeback: 'Greatest Fighting Comeback',
  finest_endgame: 'Finest Endgame & Syzygy',
  most_original: 'Highest Substrate Originality',
  gm_twin: 'Closest Grandmaster Twin',
};

function pct(rate?: number | null): string {
  return rate != null ? `${(rate * 100).toFixed(1)}%` : '—';
}

function PhaseStatCard({ label, stats }: { label: string; stats: ChessPhaseStats }) {
  return (
    <div className={styles.kpiCard}>
      <span className={styles.kpiLabel}>{label} ({stats.moves.toLocaleString()} moves)</span>
      <span className={styles.kpiValue}>{pct(stats.blunder_rate)} blunder</span>
      <span className={styles.mono}>
        Hang {pct(stats.hanging_rate)} · Craft {stats.craft_density.toFixed(2)} · {stats.sacrifices} sacs
      </span>
    </div>
  );
}

type AuditSortKey = 'mutual' | 'blunders' | 'opp_elo' | 'craft' | 'punish' | 'comeback' | 'endgame' | 'salience';

export function ChessPlayerAuditPanel({ playerName, recorded }: { playerName: string; recorded: number }) {
  const [tab, setTab] = useState<'signatures' | 'repertoire' | 'style' | 'corpus'>('signatures');
  const [sortBy, setSortBy] = useState<AuditSortKey>('mutual');
  const [paretoOnly, setParetoOnly] = useState(false);
  const [colorFilter, setColorFilter] = useState<'all' | 'white' | 'black'>('all');
  const [speedFilter, setSpeedFilter] = useState<string>('all');
  const [minPlies, setMinPlies] = useState(0);
  const [repSide, setRepSide] = useState<'all' | 'white' | 'black'>('all');
  const [repKind, setRepKind] = useState<'all' | 'book' | 'system'>('all');

  const audit = useResource({
    key: `chess:player-audit:${playerName}:${recorded}`,
    read: (s) => chessApi.playerAudit(playerName, 60, { signal: s }),
  });

  const availableSpeeds = useMemo(() => {
    const s = new Set<string>();
    for (const g of audit.data?.candidates ?? []) {
      if (g.speed) s.add(g.speed);
    }
    return [...s].sort();
  }, [audit.data]);

  const filteredCandidates = useMemo(() => {
    const src = audit.data ? (paretoOnly ? audit.data.pareto_frontier : audit.data.candidates) : [];
    const list = src.filter((g) => {
      if (colorFilter === 'white' && !g.as_white) return false;
      if (colorFilter === 'black' && g.as_white) return false;
      if (speedFilter !== 'all' && g.speed !== speedFilter) return false;
      if (minPlies > 0 && g.plies < minPlies) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'blunders': return (a.self_blunder_rate ?? a.self_hanging_rate) - (b.self_blunder_rate ?? b.self_hanging_rate);
        case 'opp_elo': return b.opp_elo - a.opp_elo;
        case 'craft': return (b.craft_density + (b.self_sacrifices ?? 0) * 0.4) - (a.craft_density + (a.self_sacrifices ?? 0) * 0.4);
        case 'punish': return (b.punish_rate ?? 0) - (a.punish_rate ?? 0);
        case 'comeback': return b.plies_down_material - a.plies_down_material;
        case 'endgame': return b.syzygy_plies - a.syzygy_plies || b.endgame_plies - a.endgame_plies;
        case 'salience': return (b.mean_salience_bits ?? 0) - (a.mean_salience_bits ?? 0);
        default: {
          const sa = (a.self_blunder_rate ?? a.self_hanging_rate) * 2.2 + a.self_hanging_rate * 0.5 + a.opp_hanging_rate * 0.5;
          const sb = (b.self_blunder_rate ?? b.self_hanging_rate) * 2.2 + b.self_hanging_rate * 0.5 + b.opp_hanging_rate * 0.5;
          return sa - sb || b.opp_elo - a.opp_elo;
        }
      }
    });
  }, [audit.data, paretoOnly, colorFilter, speedFilter, minPlies, sortBy]);

  const filteredRep = useMemo(() => {
    return (audit.data?.repertoire ?? []).filter((r) => {
      if (repSide === 'white' && !r.as_white) return false;
      if (repSide === 'black' && r.as_white) return false;
      if (repKind === 'system' && !r.is_system) return false;
      if (repKind === 'book' && r.is_system) return false;
      return true;
    });
  }, [audit.data, repSide, repKind]);

  const p = audit.data?.corpus_profile;
  const cov = audit.data?.coverage;

  return (
    <SheetCard
      title={`4-Plane Career Analysis · ${playerName}`}
      subtitle={
        cov
          ? `${cov.evaluated.toLocaleString()} of ${cov.recorded.toLocaleString()} games evaluated · ${cov.frontier} Pareto frontier wins · ${cov.repertoire_rows} repertoire lines`
          : 'Plane 2 motifs & salience · Plane 3 4D B⁴ style twins · Plane 4 consensus & Syzygy'
      }
      icon={<Sparkles size={16} />}
      actions={
        <div className={styles.filterGroup}>
          <Button size="sm" variant={tab === 'signatures' ? 'primary' : 'ghost'} onClick={() => setTab('signatures')}>Signature Games</Button>
          <Button size="sm" variant={tab === 'repertoire' ? 'primary' : 'ghost'} onClick={() => setTab('repertoire')}>Opening Repertoire</Button>
          <Button size="sm" variant={tab === 'style' ? 'primary' : 'ghost'} onClick={() => setTab('style')}>4D Style &amp; GM Twins</Button>
          <Button size="sm" variant={tab === 'corpus' ? 'primary' : 'ghost'} onClick={() => setTab('corpus')}>Cross-Corpus</Button>
        </div>
      }
    >
      <StateFrame status={audit.status} error={audit.error} loadingLabel="Computing 4-plane career analysis…" onRetry={() => audit.reload()} onCancel={() => audit.cancel()}>
        {audit.data && p && (
          <div className={styles.sideStack}>
            <div className={styles.kpiGrid}>
              <div className={styles.kpiCard}>
                <span className={styles.kpiLabel}>Competitive Wins</span>
                <span className={styles.kpiValue}>{p.competitive_wins.toLocaleString()}</span>
                <span className={styles.mono}>of {p.wins.toLocaleString()} wins · {p.checkmate_wins} mates</span>
              </div>
              <div className={styles.kpiCard}>
                <span className={styles.kpiLabel}>Verified Blunder Rate</span>
                <span className={styles.kpiValue}>{pct(p.avg_self_blunder_rate ?? p.avg_self_hanging_rate)}</span>
                <span className={styles.mono}>raw hang {pct(p.avg_self_hanging_rate)} vs opp {pct(p.avg_opp_hanging_rate)}</span>
              </div>
              <div className={styles.kpiCard}>
                <span className={styles.kpiLabel}>Tactical Alertness</span>
                <span className={styles.kpiValue}>{pct(p.career_punish_rate ?? 0)}</span>
                <span className={styles.mono}>{(p.verified_sacrifices ?? 0).toLocaleString()} sacs · {p.comeback_wins} comebacks</span>
              </div>
              <div className={styles.kpiCard}>
                <span className={styles.kpiLabel}>Endgame &amp; Motifs</span>
                <span className={styles.kpiValue}>{p.syzygy_games.toLocaleString()} Syzygy</span>
                <span className={styles.mono}>forks {p.motifs.forks.toLocaleString()} · pins {p.motifs.pins.toLocaleString()}</span>
              </div>
            </div>

            {p.phase_discipline && (
              <div className={styles.kpiGrid}>
                <PhaseStatCard label="Opening" stats={p.phase_discipline.opening} />
                <PhaseStatCard label="Middlegame" stats={p.phase_discipline.middlegame} />
                <PhaseStatCard label="Endgame / Syzygy" stats={p.phase_discipline.endgame} />
              </div>
            )}

            {audit.data.notable_caveats.length > 0 && (
              <div className={styles.caveatList}>
                {audit.data.notable_caveats.slice(0, 3).map((c) => (
                  <div key={`${c.id}:${c.lens}`} className={styles.caveatBox}>
                    <AlertTriangle size={14} />
                    <span>
                      <strong>Caveat:</strong> {c.reason}{' '}
                      <Link className={styles.playerLink} to={`/chess/games/${c.id}`}>Inspect game →</Link>
                    </span>
                  </div>
                ))}
              </div>
            )}

            {tab === 'signatures' && (
              <div className={styles.sideStack}>
                {audit.data.signature_games.length > 0 && (
                  <div className={styles.sigGrid}>
                    {audit.data.signature_games.map((g) => (
                      <Link key={`${g.lens}:${g.id}`} to={`/chess/games/${g.id}`} className={styles.sigCard}>
                        <Badge tone="accent">{LENS_TITLES[g.lens ?? ''] ?? g.lens ?? 'Signature'}</Badge>
                        <strong>{g.white} vs {g.black}</strong>
                        <span className={styles.mono}>
                          {g.result} · {g.plies}p · Opp {g.opp_elo || '—'} · Blunder {pct(g.self_blunder_rate ?? g.self_hanging_rate)}
                        </span>
                        {g.reason && <p className={styles.gameMeta}>{g.reason}</p>}
                      </Link>
                    ))}
                  </div>
                )}

                <div className={styles.filterBar}>
                  <Switch checked={paretoOnly} onChange={setParetoOnly} label={`Pareto frontier only (${audit.data.pareto_frontier.length})`} />
                  <Select aria-label="Filter by color" value={colorFilter} onChange={(e) => setColorFilter(e.target.value as 'all' | 'white' | 'black')}>
                    <option value="all">Both sides</option>
                    <option value="white">White only</option>
                    <option value="black">Black only</option>
                  </Select>
                  {availableSpeeds.length > 1 && (
                    <Select aria-label="Filter by speed" value={speedFilter} onChange={(e) => setSpeedFilter(e.target.value)}>
                      <option value="all">All speeds</option>
                      {availableSpeeds.map((sp) => <option key={sp} value={sp}>{sp}</option>)}
                    </Select>
                  )}
                  <Select aria-label="Minimum plies" value={String(minPlies)} onChange={(e) => setMinPlies(Number(e.target.value))}>
                    <option value="0">Any length</option>
                    <option value="30">30+ plies</option>
                    <option value="50">50+ plies</option>
                    <option value="80">80+ plies</option>
                  </Select>
                </div>
                <div className={styles.filterBar}>
                  {([
                    ['mutual', 'Multi-plane'],
                    ['blunders', 'Fewest blunders'],
                    ['opp_elo', 'Opp Elo'],
                    ['craft', 'Craft & sacs'],
                    ['punish', 'Punish %'],
                    ['comeback', 'Comeback'],
                    ['endgame', 'Endgame / TB'],
                    ['salience', 'Originality'],
                  ] as [AuditSortKey, string][]).map(([k, lbl]) => (
                    <Button key={k} size="sm" variant={sortBy === k ? 'primary' : 'ghost'} onClick={() => setSortBy(k)}>
                      {lbl}
                    </Button>
                  ))}
                </div>

                <DataGrid
                  label="Audited winning games"
                  rows={filteredCandidates}
                  rowKey={(g) => g.id}
                  columns={[
                    { key: 'opp', label: 'Opponent', render: (g) => <Link className={styles.playerLink} to={`/chess/players/${encodeURIComponent(g.opponent)}`}>{g.opponent}</Link> },
                    { key: 'side', label: 'Side', render: (g) => <Badge>{g.as_white ? 'White' : 'Black'}</Badge> },
                    { key: 'opp_elo', label: 'Opp Elo', sortable: true, sortValue: (g) => g.opp_elo, render: (g) => <span className={styles.mono}>{g.opp_elo || '—'}</span> },
                    { key: 'opening', label: 'Opening', render: (g) => <span>{g.eco ?? ''} {g.opening_name ?? ''}</span> },
                    { key: 'blunder', label: 'Blunder %', sortable: true, sortValue: (g) => g.self_blunder_rate ?? g.self_hanging_rate, render: (g) => <span className={styles.mono}>{pct(g.self_blunder_rate ?? g.self_hanging_rate)}</span> },
                    { key: 'craft', label: 'Craft', sortable: true, sortValue: (g) => g.craft_density, render: (g) => <span className={styles.mono}>{g.craft_density.toFixed(2)}</span> },
                    { key: 'open', label: 'Replay', render: (g) => <Link to={`/chess/games/${g.id}`}>Audit →</Link> },
                  ]}
                />
              </div>
            )}

            {tab === 'repertoire' && (
              <div className={styles.sideStack}>
                <div className={styles.filterBar}>
                  <BookOpen size={14} />
                  <Select aria-label="Repertoire side" value={repSide} onChange={(e) => setRepSide(e.target.value as 'all' | 'white' | 'black')}>
                    <option value="all">Both sides</option>
                    <option value="white">As White</option>
                    <option value="black">As Black</option>
                  </Select>
                  <Select aria-label="Repertoire type" value={repKind} onChange={(e) => setRepKind(e.target.value as 'all' | 'book' | 'system')}>
                    <option value="all">Book + Systems</option>
                    <option value="book">ECO Book lines</option>
                    <option value="system">Partial-board systems</option>
                  </Select>
                </div>
                <DataGrid
                  label="Opening repertoire"
                  rows={filteredRep}
                  rowKey={(r, i) => `${r.as_white ? 'W' : 'B'}:${r.eco ?? ''}:${r.name}:${i}`}
                  columns={[
                    { key: 'side', label: 'Side', render: (r) => <Badge tone={r.as_white ? 'neutral' : 'structural'}>{r.as_white ? 'White' : 'Black'}</Badge> },
                    { key: 'eco', label: 'ECO', render: (r) => <Badge tone="accent">{r.eco || (r.is_system ? 'SYS' : '—')}</Badge> },
                    { key: 'name', label: 'Opening / System', sortable: true, sortValue: (r) => r.name, render: (r) => <strong>{r.name}</strong> },
                    { key: 'games', label: 'Games', sortable: true, sortValue: (r) => r.games, render: (r) => <span className={styles.mono}>{r.games}</span> },
                    { key: 'score', label: 'Score', sortable: true, sortValue: (r) => r.score, render: (r) => <span className={styles.mono}>{pct(r.score)} ({r.wins}-{r.losses}-{r.draws})</span> },
                    { key: 'opp', label: 'Avg Opp', sortable: true, sortValue: (r) => r.avg_opp_elo, render: (r) => <span className={styles.mono}>{Math.round(r.avg_opp_elo) || '—'}</span> },
                    { key: 'blunder', label: 'Blunder %', sortable: true, sortValue: (r) => r.avg_blunder_rate, render: (r) => <span className={styles.mono}>{pct(r.avg_blunder_rate)}</span> },
                    { key: 'best', label: 'Best Game', render: (r) => r.best_game ? <Link to={`/chess/games/${r.best_game.id}`}>vs {r.best_game.opponent}</Link> : '—' },
                  ]}
                />
              </div>
            )}

            {tab === 'style' && (
              <div className={styles.sideStack}>
                {p.style_4d && (
                  <div className={styles.kpiGrid}>
                    <div className={styles.kpiCard}>
                      <span className={styles.kpiLabel}><Orbit size={12} /> 4D Games Mapped</span>
                      <span className={styles.kpiValue}>{p.style_4d.games_mapped.toLocaleString()}</span>
                    </div>
                    <div className={styles.kpiCard}>
                      <span className={styles.kpiLabel}>Win/Loss 4D Separation</span>
                      <span className={styles.kpiValue}>{p.style_4d.win_loss_separation.toFixed(4)}</span>
                    </div>
                    <div className={styles.kpiCard}>
                      <span className={styles.kpiLabel}>4D Style Dispersion</span>
                      <span className={styles.kpiValue}>{p.style_4d.dispersion.toFixed(4)}</span>
                    </div>
                  </div>
                )}
                <DataGrid
                  label="Closest Grandmaster 4D Style Twins"
                  rows={audit.data.career_style_twins ?? []}
                  rowKey={(t) => t.id}
                  columns={[
                    { key: 'match', label: 'Twin Game', render: (t) => <Link className={styles.playerLink} to={`/chess/games/${t.id}`}>{t.white} vs {t.black}</Link> },
                    { key: 'elos', label: 'Elos', render: (t) => <span className={styles.mono}>{t.white_elo || '—'} / {t.black_elo || '—'}</span> },
                    { key: 'result', label: 'Result', render: (t) => <Badge tone="confirmed">{t.result}</Badge> },
                    { key: 'eco', label: 'ECO', render: (t) => t.eco ? <Badge tone="accent">{t.eco}</Badge> : '—' },
                    { key: 'dist', label: 'Geodesic 4D', sortable: true, sortValue: (t) => t.geodesic_4d ?? 99, render: (t) => <span className={styles.mono}>{t.geodesic_4d != null ? t.geodesic_4d.toFixed(5) : '—'}</span> },
                  ]}
                />
              </div>
            )}

            {tab === 'corpus' && (
              <DataGrid
                label="Cross-corpus bridges"
                rows={audit.data.cross_corpus ?? []}
                rowKey={(c, i) => `${c.claim_id}:${i}`}
                columns={[
                  { key: 'term', label: 'Term', render: (c) => <strong><Compass size={12} /> {c.term}</strong> },
                  { key: 'relation', label: 'Relation', render: (c) => <Badge tone="accent">{c.relation}</Badge> },
                  { key: 'witness', label: 'Witness', render: (c) => <Badge>{c.witness}</Badge> },
                  { key: 'text', label: 'Claim', render: (c) => <span>{c.text}</span> },
                ]}
              />
            )}
          </div>
        )}
      </StateFrame>
    </SheetCard>
  );
}
