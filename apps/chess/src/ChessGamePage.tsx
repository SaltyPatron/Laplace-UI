import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, FlipVertical2, Orbit, Pause, Play, Sparkles, Swords } from 'lucide-react';
import { chessApi, useResource } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, SheetCard, StateFrame } from '@laplace/ui';
import { ChessBoard } from '@laplace/substrate-controls';
import { ChessGameEvalChart } from './ChessGameEvalChart.js';
import styles from './ChessPages.module.css';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function pieceCount(fen: string): number {
  return ((fen.split(' ')[0] ?? '').match(/[prnbqkPRNBQK]/g) ?? []).length;
}

function pct(rate?: number | null): string {
  return rate != null ? `${(rate * 100).toFixed(1)}%` : '—';
}

export function ChessGamePage() {
  const { idHex = '' } = useParams();
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [showAudit, setShowAudit] = useState(false);

  const game = useResource({
    key: `chess:game:${idHex}`,
    enabled: idHex.length > 0,
    read: (s) => chessApi.game(idHex, { signal: s }),
  });

  const audit = useResource({
    key: `chess:game-audit:${idHex}`,
    enabled: showAudit && idHex.length > 0,
    read: (s) => chessApi.gameAudit(idHex, { signal: s }),
  });

  const plies = game.data?.plies ?? [];
  const clampedPly = Math.min(ply, Math.max(0, plies.length - 1));
  const current = plies[clampedPly];
  const fen = current?.fen ?? game.data?.start_fen ?? START_FEN;

  const book = useResource({
    key: `chess:game-book:${fen}`,
    enabled: plies.length > 0,
    read: (s) => chessApi.explorePosition(fen, 10, { signal: s }),
  });

  const openings = useResource({
    key: `chess:game-open:${fen}`,
    enabled: plies.length > 0,
    read: (s) => chessApi.positionOpenings(fen, { signal: s }),
  });

  const tablebase = useResource({
    key: `chess:game-tb:${fen}`,
    enabled: plies.length > 0 && pieceCount(fen) <= 5,
    read: (s) => chessApi.tablebase(fen, { signal: s }),
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1));
      else if (e.key === 'ArrowRight') setPly((p) => Math.min(Math.max(0, plies.length - 1), p + 1));
      else if (e.key === 'Home') setPly(0);
      else if (e.key === 'End') setPly(Math.max(0, plies.length - 1));
      else if (e.key.toLowerCase() === 'f') setFlipped((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [plies.length]);

  useEffect(() => {
    if (!autoPlay || plies.length === 0) return;
    const id = setInterval(() => {
      setPly((p) => {
        if (p >= plies.length - 1) {
          setAutoPlay(false);
          return p;
        }
        return p + 1;
      });
    }, 800);
    return () => clearInterval(id);
  }, [autoPlay, plies.length]);

  const masterMoves = book.data?.moves ?? book.data?.candidates ?? [];
  const deepest = openings.data?.openings?.at(-1) ?? null;
  const auditPlies = audit.data?.plies ?? [];
  const activeAuditPly = auditPlies[clampedPly] ?? null;

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <section className={styles.hero} aria-label="Chess game replay">
          <div className={styles.heroTop}>
            <div>
              <div className={styles.actions}>
                <Link className={styles.playerLink} to="/chess">← Chess Leaderboards</Link>
                {game.data?.eco && <Badge tone="accent">ECO {game.data.eco}</Badge>}
                {game.data?.result && <Badge tone="confirmed">{game.data.result}</Badge>}
                {game.data?.date && <Badge>{game.data.date}</Badge>}
              </div>
              <h1 className={styles.heroTitle}>
                {game.data ? (
                  <>
                    <Link className={styles.playerLink} to={`/chess/players/${encodeURIComponent(game.data.white ?? '')}`}>
                      {game.data.white ?? 'White'}
                    </Link>
                    {' vs '}
                    <Link className={styles.playerLink} to={`/chess/players/${encodeURIComponent(game.data.black ?? '')}`}>
                      {game.data.black ?? 'Black'}
                    </Link>
                  </>
                ) : (
                  'Loading chess game…'
                )}
              </h1>
              <p className={styles.heroSub}>
                {game.data?.event ?? 'Recorded substrate trajectory'}
                {deepest ? ` · ${deepest.eco ?? ''} ${deepest.name ?? ''}` : ''}
                {current?.clock ? ` · Clock ${current.clock}` : ''}
              </p>
            </div>
            <div className={styles.actions}>
              <Button variant={showAudit ? 'primary' : 'secondary'} icon={<Sparkles size={15} />} onClick={() => setShowAudit((v) => !v)}>
                {showAudit ? 'Hide 4-Plane Game Audit' : 'Run 4-Plane Game Audit'}
              </Button>
              <a href={`/entity/${idHex}`}>
                <Button variant="ghost" size="sm">Full Substrate Sheet</Button>
              </a>
            </div>
          </div>
        </section>
      </BentoCell>

      <BentoCell span={7}>
        <SheetCard
          title="Interactive Board Replay"
          subtitle="Keys: ← → Home End F · Right-click for arrows & square marks"
          icon={<Swords size={16} />}
          actions={
            <Button size="sm" variant="ghost" icon={<FlipVertical2 size={14} />} onClick={() => setFlipped((v) => !v)}>
              Flip
            </Button>
          }
        >
          <StateFrame status={game.status} error={game.error} onRetry={() => game.reload()}>
            <div className={styles.playBoardCol}>
              <ChessBoard
                fen={fen}
                flipped={flipped}
                lastMove={current?.uci ?? null}
                readOnly
              />
              <div className={styles.navBar}>
                <Button size="sm" variant="secondary" icon={<ChevronFirst size={14} />} disabled={clampedPly <= 0} onClick={() => { setAutoPlay(false); setPly(0); }} aria-label="Start" />
                <Button size="sm" variant="secondary" icon={<ChevronLeft size={14} />} disabled={clampedPly <= 0} onClick={() => { setAutoPlay(false); setPly((p) => Math.max(0, p - 1)); }} aria-label="Previous" />
                <Button size="sm" variant={autoPlay ? 'primary' : 'secondary'} icon={autoPlay ? <Pause size={13} /> : <Play size={13} />} onClick={() => setAutoPlay((v) => !v)}>
                  {autoPlay ? 'Pause' : 'Auto-Play'}
                </Button>
                <Badge>Ply {clampedPly + 1} / {Math.max(1, plies.length)}</Badge>
                <Button size="sm" variant="secondary" icon={<ChevronRight size={14} />} disabled={clampedPly >= plies.length - 1} onClick={() => { setAutoPlay(false); setPly((p) => Math.min(plies.length - 1, p + 1)); }} aria-label="Next" />
                <Button size="sm" variant="secondary" icon={<ChevronLast size={14} />} disabled={clampedPly >= plies.length - 1} onClick={() => { setAutoPlay(false); setPly(Math.max(0, plies.length - 1)); }} aria-label="End" />
              </div>

              {activeAuditPly && (
                <div className={styles.infoBox}>
                  <strong>Ply {activeAuditPly.ply} ({activeAuditPly.san}) · {activeAuditPly.phase}</strong>
                  <div className={styles.actions}>
                    <Badge>Material {activeAuditPly.material >= 0 ? `+${activeAuditPly.material}` : activeAuditPly.material}</Badge>
                    <Badge tone="accent">Salience {activeAuditPly.salience_bits.toFixed(2)} bits</Badge>
                    <Badge>4D Step {activeAuditPly.step_4d.toFixed(4)}</Badge>
                    {activeAuditPly.blunder && <Badge tone="refuted">Blunder</Badge>}
                    {activeAuditPly.sacrifice && <Badge tone="confirmed">Forcing Sacrifice</Badge>}
                    {activeAuditPly.left_hanging && !activeAuditPly.blunder && <Badge tone="contested">Left Hanging</Badge>}
                    {activeAuditPly.motifs.map((m) => <Badge key={m} tone="structural">{m}</Badge>)}
                  </div>
                </div>
              )}
            </div>
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={5}>
        <SheetCard title="Movelist, Continuations & Tablebase" subtitle="Click any ply to jump directly">
          <StateFrame status={game.status} error={game.error}>
            <div className={styles.sideStack}>
              <div className={styles.moveStrip}>
                {plies.map((m, idx) => {
                  const ap = auditPlies[idx];
                  return (
                    <Button
                      key={idx}
                      size="sm"
                      variant={idx === clampedPly ? 'primary' : ap?.blunder ? 'danger' : 'ghost'}
                      onClick={() => { setAutoPlay(false); setPly(idx); }}
                    >
                      {m.white_moved ? `${Math.ceil((idx + 1) / 2)}. ` : ''}{m.san}
                      {ap?.sacrifice ? '!' : ap?.blunder ? '?' : ''}
                    </Button>
                  );
                })}
              </div>

              {tablebase.data && (
                <div className={styles.infoBox}>
                  <strong>Syzygy Tablebase at Ply {clampedPly + 1}</strong>
                  <div className={styles.actions}>
                    <Badge tone="accent">WDL: {tablebase.data.wdl ?? '—'}</Badge>
                    {tablebase.data.dtz != null && <Badge>DTZ {tablebase.data.dtz}</Badge>}
                    {tablebase.data.moves.slice(0, 6).map((m) => (
                      <Badge key={m.san} tone={m.wdl === 'win' ? 'confirmed' : m.wdl === 'loss' ? 'refuted' : 'neutral'}>
                        {m.san} ({m.wdl})
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {masterMoves.length > 0 && (
                <div>
                  <strong>Substrate Master Continuations at Ply {clampedPly + 1}</strong>
                  <DataGrid
                    label="Master continuations"
                    rows={masterMoves}
                    rowKey={(m, i) => String(m.uci ?? m.san ?? i)}
                    columns={[
                      { key: 'move', label: 'Move', render: (m) => <strong>{m.san || m.uci || '—'}</strong> },
                      { key: 'witnesses', label: 'Witnesses', render: (m) => <span className={styles.mono}>{(m.witnesses ?? m.games ?? 0).toLocaleString()}</span> },
                      {
                        key: 'standing',
                        label: 'Standing',
                        render: (m) => {
                          const mu = m.effMu ?? m.eff_mu ?? m.rating;
                          return <span className={styles.mono}>{mu != null ? `${Math.round(mu)}${m.rd != null ? ` ±${Math.round(m.rd)}` : ''}` : '—'}</span>;
                        },
                      },
                    ]}
                  />
                </div>
              )}
            </div>
          </StateFrame>
        </SheetCard>
      </BentoCell>

      {game.data && (
        <BentoCell span={12}>
          <SheetCard title="Verbatim PGN Headers & Metadata" subtitle="Exact tags recorded on the substrate game trajectory">
            <DataGrid
              label="Game PGN tags"
              rows={[
                { tag: 'White', value: game.data.white ?? '—' },
                { tag: 'Black', value: game.data.black ?? '—' },
                { tag: 'Result', value: game.data.result ?? '*' },
                { tag: 'ECO', value: game.data.eco ?? '—' },
                { tag: 'Event', value: game.data.event ?? '—' },
                { tag: 'Date', value: game.data.date ?? '—' },
                { tag: 'Plies', value: String(plies.length) },
                { tag: 'Entity ID', value: idHex },
              ]}
              rowKey={(r) => r.tag}
              columns={[
                { key: 'tag', label: 'Tag', render: (r) => <strong>{r.tag}</strong> },
                { key: 'value', label: 'Recorded Value', render: (r) => <code>{r.value}</code> },
              ]}
            />
          </SheetCard>
        </BentoCell>
      )}

      {showAudit && (
        <BentoCell span={12}>
          <SheetCard
            title="4-Plane Game Audit"
            subtitle="Plane 2 tactical discipline & GIN salience · Plane 3 4D B⁴ trajectory & GM twins · Plane 4 consensus & Syzygy"
            icon={<Orbit size={16} />}
          >
            <StateFrame status={audit.status} error={audit.error} loadingLabel="Auditing game across all 4 substrate planes…" onRetry={() => audit.reload()}>
              {audit.data && (
                <div className={styles.sideStack}>
                  <div className={styles.kpiGrid}>
                    <div className={styles.kpiCard}>
                      <span className={styles.kpiLabel}>White / Black Blunders</span>
                      <span className={styles.kpiValue}>
                        {audit.data.summary.white_blunders ?? audit.data.summary.white_hanging_left} / {audit.data.summary.black_blunders ?? audit.data.summary.black_hanging_left}
                      </span>
                      <span className={styles.mono}>
                        Rates {pct(audit.data.summary.white_blunder_rate)} · {pct(audit.data.summary.black_blunder_rate)}
                      </span>
                    </div>
                    <div className={styles.kpiCard}>
                      <span className={styles.kpiLabel}>Originality (Salience)</span>
                      <span className={styles.kpiValue}>{audit.data.summary.mean_salience_bits.toFixed(2)} bits</span>
                      <span className={styles.mono}>Novelty ply {audit.data.summary.novelty_ply} · Peak {audit.data.summary.peak_salience_bits.toFixed(2)}</span>
                    </div>
                    <div className={styles.kpiCard}>
                      <span className={styles.kpiLabel}>4D B⁴ Trajectory</span>
                      <span className={styles.kpiValue}>L = {audit.data.summary.geometry_4d.total_path_length_4d.toFixed(3)}</span>
                      <span className={styles.mono}>Max step {audit.data.summary.geometry_4d.max_step_4d.toFixed(4)} @ ply {audit.data.summary.geometry_4d.max_step_ply}</span>
                    </div>
                    <div className={styles.kpiCard}>
                      <span className={styles.kpiLabel}>Lead Changes &amp; Syzygy</span>
                      <span className={styles.kpiValue}>{audit.data.summary.lead_changes} swings</span>
                      <span className={styles.mono}>{audit.data.summary.tactical_plies} tactical · {audit.data.summary.syzygy_plies} Syzygy plies</span>
                    </div>
                  </div>

                  <ChessGameEvalChart plies={auditPlies} activePly={clampedPly} onSelectPly={(i) => { setAutoPlay(false); setPly(i); }} />

                  {audit.data.summary.phase_discipline && (
                    <div>
                      <strong>Phase Discipline (White vs Black)</strong>
                      <DataGrid
                        label="Phase discipline"
                        rows={(['opening', 'middlegame', 'endgame'] as const).map((phase) => ({
                          phase: phase[0]!.toUpperCase() + phase.slice(1),
                          w: audit.data!.summary.phase_discipline!.white[phase],
                          b: audit.data!.summary.phase_discipline!.black[phase],
                        }))}
                        rowKey={(r) => r.phase}
                        columns={[
                          { key: 'phase', label: 'Phase', render: (r) => <strong>{r.phase}</strong> },
                          { key: 'wm', label: 'W Moves / Blunders', render: (r) => <span className={styles.mono}>{r.w.moves} ({r.w.blunders} bl · {pct(r.w.blunder_rate)})</span> },
                          { key: 'bm', label: 'B Moves / Blunders', render: (r) => <span className={styles.mono}>{r.b.moves} ({r.b.blunders} bl · {pct(r.b.blunder_rate)})</span> },
                          { key: 'craft', label: 'Craft Density W / B', render: (r) => <span className={styles.mono}>{r.w.craft_density.toFixed(2)} / {r.b.craft_density.toFixed(2)}</span> },
                        ]}
                      />
                    </div>
                  )}

                  {audit.data.summary.consensus_alignment && (
                    <div className={styles.infoBox}>
                      <strong>Plane 4 · Substrate Consensus Alignment ({audit.data.summary.consensus_alignment.theory_plies_probed} theory plies probed)</strong>
                      <div className={styles.actions}>
                        <Badge tone="confirmed">White Top-1: {audit.data.summary.consensus_alignment.white_top1} · Top-3: {audit.data.summary.consensus_alignment.white_top3} · Avg μ {Math.round(audit.data.summary.consensus_alignment.white_avg_rating)}</Badge>
                        <Badge tone="structural">Black Top-1: {audit.data.summary.consensus_alignment.black_top1} · Top-3: {audit.data.summary.consensus_alignment.black_top3} · Avg μ {Math.round(audit.data.summary.consensus_alignment.black_avg_rating)}</Badge>
                      </div>
                    </div>
                  )}

                  {audit.data.twins.length > 0 && (
                    <div>
                      <strong>Closest 4D Structural Twin Games</strong>
                      <DataGrid
                        label="4D structural twins"
                        rows={audit.data.twins}
                        rowKey={(t) => t.id}
                        columns={[
                          { key: 'match', label: 'Twin Game', render: (t) => <Link className={styles.playerLink} to={`/chess/games/${t.id}`}>{t.white} vs {t.black}</Link> },
                          { key: 'elos', label: 'Elos', render: (t) => <span className={styles.mono}>{t.white_elo || '—'} / {t.black_elo || '—'}</span> },
                          { key: 'result', label: 'Result', render: (t) => <Badge tone="confirmed">{t.result}</Badge> },
                          { key: 'frechet', label: 'Fréchet 4D', render: (t) => <span className={styles.mono}>{t.frechet_4d != null ? t.frechet_4d.toFixed(5) : '—'}</span> },
                          { key: 'geodesic', label: 'Geodesic 4D', render: (t) => <span className={styles.mono}>{t.geodesic_4d != null ? t.geodesic_4d.toFixed(5) : '—'}</span> },
                        ]}
                      />
                    </div>
                  )}
                </div>
              )}
            </StateFrame>
          </SheetCard>
        </BentoCell>
      )}
    </BentoGrid>
  );
}
