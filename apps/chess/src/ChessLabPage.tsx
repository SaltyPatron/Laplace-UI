import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Cpu, Download, FlaskConical, Gauge, Radio, Swords, Terminal } from 'lucide-react';
import { chessApi, useResource } from '@laplace/sdk';
import { ActionConfirmDialog, Badge, BentoCell, BentoGrid, Button, DataGrid, Input, JsonInspector, NumericSlider, Select, SheetCard, StateFrame, Switch } from '@laplace/ui';
import { ChessCalibrationPanel, ChessLichessPanel } from './ChessLabCalibrationLichess.js';
import styles from './ChessPages.module.css';

export function ChessLaplaceGamesPage() {
  const [offset, setOffset] = useState(0);
  const limit = 30;
  const res = useResource({
    key: `chess:laplace-games:${offset}`,
    read: (s) => chessApi.laplaceGames(limit, offset, { signal: s }),
  });

  const rows = res.data?.games ?? [];
  const total = res.data?.total ?? rows.length;

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title="Laplace's Own Recorded Games"
          subtitle="Matches played and witnessed directly by Laplace across live play and gauntlets"
          icon={<Swords size={16} />}
          coverage={res.data ? { loaded: rows.length, total, truncated: offset + rows.length < total, scope: 'games' } : null}
          actions={
            <Link to="/chess/play">
              <Button size="sm" variant="primary">Play vs Laplace</Button>
            </Link>
          }
        >
          <StateFrame status={res.status} error={res.error} emptyMessage="No games recorded by Laplace yet." onRetry={() => res.reload()}>
            <DataGrid
              label="Laplace recorded games"
              rows={rows}
              rowKey={(g) => g.id}
              columns={[
                { key: 'date', label: 'Date', render: (g) => <span className={styles.mono}>{g.date ?? '—'}</span> },
                { key: 'white', label: 'White', render: (g) => g.white ?? '—' },
                { key: 'black', label: 'Black', render: (g) => g.black ?? '—' },
                { key: 'result', label: 'Result', render: (g) => <Badge tone="confirmed">{g.result ?? '*'}</Badge> },
                { key: 'eco', label: 'ECO', render: (g) => (g.eco ? <Badge tone="accent">{g.eco}</Badge> : '—') },
                { key: 'event', label: 'Event', render: (g) => <span>{g.event ?? '—'}</span> },
                { key: 'open', label: 'Replay', render: (g) => <Link to={`/chess/games/${g.id}`}>Open Sheet →</Link> },
              ]}
            />
            <div className={styles.navBar}>
              <Button size="sm" variant="secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>Previous</Button>
              <span className={styles.mono}>Showing {offset + 1}–{offset + rows.length} of {total.toLocaleString()}</span>
              <Button size="sm" variant="secondary" disabled={offset + limit >= total} onClick={() => setOffset(offset + limit)}>Next</Button>
            </div>
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

export function ChessLabPage() {
  const [tab, setTab] = useState<'experiments' | 'gauntlet' | 'calibration' | 'lichess' | 'import'>('experiments');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ title: string; summary: string; effects: string[]; payload: Record<string, unknown> } | null>(null);

  // Import state (#2161-#2166)
  const [provider, setProvider] = useState<'chesscom' | 'lichess' | 'fide'>('chesscom');
  const [handle, setHandle] = useState('Hikaru');
  const [importScope, setImportScope] = useState<'all' | 'recent'>('all');
  const [cohort, setCohort] = useState<'open' | 'women' | 'juniors' | 'rapid' | 'blitz'>('open');
  const [cohortScope, setCohortScope] = useState<'all_linked' | 'top_cohort'>('all_linked');

  // Gauntlet state
  const [gauntletConductor, setGauntletConductor] = useState<'fastchess' | 'cutechess'>('fastchess');
  const [gauntletVariant, setGauntletVariant] = useState<'standard' | 'chess960'>('standard');
  const [gauntletGames, setGauntletGames] = useState('20');
  const [gauntletDepth, setGauntletDepth] = useState(4);
  const [gauntletConc, setGauntletConc] = useState('2');
  const [gauntletLimitElo, setGauntletLimitElo] = useState(true);
  const [gauntletElo, setGauntletElo] = useState('2000');
  const [gauntletIngest, setGauntletIngest] = useState(true);
  const [expKind, setExpKind] = useState('substrate-test');

  const jobs = useResource({ key: 'chess:lab:jobs', read: (s) => chessApi.labJobs({ signal: s }) });
  const catalog = useResource({ key: 'chess:lab:catalog', enabled: tab === 'experiments' || tab === 'gauntlet', read: (s) => chessApi.labCatalog({ signal: s }) });
  const jobDetail = useResource({
    key: `chess:lab:job:${selectedJobId ?? ''}`,
    enabled: Boolean(selectedJobId),
    read: (s) => chessApi.labJob(selectedJobId!, { signal: s }),
  });

  const jobRows = Array.isArray(jobs.data) ? jobs.data : (jobs.data?.jobs ?? []);
  const catalogExperiments = ((catalog.data as { experiments?: Record<string, unknown>[] } | null)?.experiments ?? []);

  function launch(title: string, summary: string, effects: string[], payload: Record<string, unknown>) {
    setConfirmAction({ title, summary, effects, payload });
  }

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <section className={styles.hero} aria-label="Chess Lab">
          <div className={styles.heroTop}>
            <div>
              <h1 className={styles.heroTitle}>Chess Lab &amp; Gauntlet</h1>
              <p className={styles.heroSub}>
                Substrate experiments, Stockfish gauntlets, machine calibration, live Lichess bot routing, and player/FIDE archive imports.
              </p>
            </div>
            <div className={styles.filterGroup}>
              <Button size="sm" variant={tab === 'experiments' ? 'primary' : 'secondary'} icon={<FlaskConical size={14} />} onClick={() => setTab('experiments')}>Experiments</Button>
              <Button size="sm" variant={tab === 'gauntlet' ? 'primary' : 'secondary'} icon={<Swords size={14} />} onClick={() => setTab('gauntlet')}>Gauntlet</Button>
              <Button size="sm" variant={tab === 'calibration' ? 'primary' : 'secondary'} icon={<Gauge size={14} />} onClick={() => setTab('calibration')}>Calibration</Button>
              <Button size="sm" variant={tab === 'lichess' ? 'primary' : 'secondary'} icon={<Radio size={14} />} onClick={() => setTab('lichess')}>Lichess Bot</Button>
              <Button size="sm" variant={tab === 'import' ? 'primary' : 'secondary'} icon={<Download size={14} />} onClick={() => setTab('import')}>Import &amp; FIDE Sync</Button>
            </div>
          </div>
          {msg && <Badge tone="accent">{msg}</Badge>}
        </section>
      </BentoCell>

      {tab === 'experiments' && (
        <BentoCell span={12}>
          <SheetCard title="Substrate Diagnostics & Ablation Experiments" subtitle="Run in-process substrate lift tests, eval ablations, tactics, and reviews" icon={<Cpu size={16} />}>
            <div className={styles.filterBar}>
              <Select aria-label="Experiment kind" value={expKind} onChange={(e) => setExpKind(e.target.value)}>
                {catalogExperiments.length > 0 ? (
                  catalogExperiments.map((exp, i) => {
                    const id = String(exp.kind ?? exp.id ?? i);
                    return <option key={id} value={id}>{String(exp.title ?? exp.label ?? id)}</option>;
                  })
                ) : (
                  <>
                    <option value="substrate-test">Substrate Lift Test</option>
                    <option value="eval-ablation">Evaluation Ablation</option>
                    <option value="tactics-suite">Tactics Benchmark</option>
                  </>
                )}
              </Select>
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  launch(
                    `Start experiment ${expKind}?`,
                    'Launches an in-process substrate benchmark job on the host.',
                    [`Experiment: ${expKind}`, 'Logs job transcript & metrics'],
                    { kind: expKind, config: {} },
                  )
                }
              >
                Start Experiment
              </Button>
            </div>
            <StateFrame status={catalog.status} error={catalog.error} onRetry={() => catalog.reload()}>
              {catalogExperiments.length > 0 && (
                <DataGrid
                  label="Available experiments"
                  rows={catalogExperiments}
                  rowKey={(e, i) => String(e.kind ?? e.id ?? i)}
                  columns={[
                    { key: 'kind', label: 'Kind', render: (e) => <code>{String(e.kind ?? e.id ?? '—')}</code> },
                    { key: 'title', label: 'Experiment', render: (e) => <strong>{String(e.title ?? e.label ?? '—')}</strong> },
                    { key: 'category', label: 'Category', render: (e) => <Badge>{String(e.category ?? 'lab')}</Badge> },
                    { key: 'summary', label: 'Description', render: (e) => <span>{String(e.summary ?? e.description ?? '')}</span> },
                  ]}
                />
              )}
            </StateFrame>
          </SheetCard>
        </BentoCell>
      )}

      {tab === 'gauntlet' && (
        <BentoCell span={12}>
          <SheetCard title="Engine Gauntlet (Laplace vs Stockfish)" subtitle="Fastchess / Cutechess match conductor with UCI Elo cap, concurrency, and substrate ingest" icon={<Swords size={16} />}>
            <div className={styles.sideStack}>
              <div className={styles.filterBar}>
                <Select aria-label="Match conductor" value={gauntletConductor} onChange={(e) => setGauntletConductor(e.target.value as 'fastchess' | 'cutechess')}>
                  <option value="fastchess">Fastchess conductor</option>
                  <option value="cutechess">Cutechess conductor</option>
                </Select>
                <Select aria-label="Chess variant" value={gauntletVariant} onChange={(e) => setGauntletVariant(e.target.value as 'standard' | 'chess960')}>
                  <option value="standard">Standard Chess</option>
                  <option value="chess960">Chess960 / Fischer Random</option>
                </Select>
                <Input aria-label="Games" placeholder="Games (even)" value={gauntletGames} onChange={(e) => setGauntletGames(e.target.value)} />
                <Input aria-label="Concurrency" placeholder="Games in flight" value={gauntletConc} onChange={(e) => setGauntletConc(e.target.value)} />
              </div>
              <NumericSlider label="Shared search depth" min={1} max={16} step={1} value={gauntletDepth} onChange={setGauntletDepth} />
              <div className={styles.filterBar}>
                <Switch checked={gauntletLimitElo} onChange={setGauntletLimitElo} label="Limit Stockfish UCI Elo" />
                {gauntletLimitElo && <Input aria-label="Stockfish Elo cap" value={gauntletElo} onChange={(e) => setGauntletElo(e.target.value)} />}
                <Switch checked={gauntletIngest} onChange={setGauntletIngest} label="Ingest PGN to substrate" />
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    launch(
                      'Start Stockfish Gauntlet (Write Operation)?',
                      `Runs ${gauntletGames} ${gauntletVariant} games via ${gauntletConductor} at depth ${gauntletDepth}.`,
                      [`Conductor: ${gauntletConductor}`, `Games: ${gauntletGames}`, `Depth: ${gauntletDepth}`, `Ingest: ${gauntletIngest ? 'yes' : 'no'}`],
                      {
                        kind: 'cutechess-gauntlet',
                        config: {
                          conductor: gauntletConductor,
                          variant: gauntletVariant,
                          rounds: String(Math.max(2, Number(gauntletGames) || 20)),
                          clock: 'depth',
                          depth: String(gauntletDepth),
                          concurrency: String(Math.max(1, Number(gauntletConc) || 1)),
                          limitStrength: String(gauntletLimitElo),
                          elo: gauntletElo,
                          ingest: String(gauntletIngest),
                        },
                      },
                    )
                  }
                >
                  Launch Gauntlet (Write)
                </Button>
              </div>
            </div>
          </SheetCard>
        </BentoCell>
      )}

      {tab === 'calibration' && (
        <BentoCell span={12}>
          <ChessCalibrationPanel />
        </BentoCell>
      )}

      {tab === 'lichess' && (
        <BentoCell span={12}>
          <ChessLichessPanel />
        </BentoCell>
      )}

      {tab === 'import' && (
        <>
          <BentoCell span={6}>
            <SheetCard title="Import Player Archive (Write Operation)" subtitle="Fetch Chess.com, Lichess, or FIDE archives into the substrate (#2162, #2164)" icon={<Download size={16} />}>
              <div className={styles.sideStack}>
                <Select aria-label="Import provider" value={provider} onChange={(e) => setProvider(e.target.value as 'chesscom' | 'lichess' | 'fide')}>
                  <option value="chesscom">Chess.com</option>
                  <option value="lichess">Lichess</option>
                  <option value="fide">FIDE ID</option>
                </Select>
                <Input aria-label="Player handle" placeholder="Handle (e.g. Hikaru, MagnusCarlsen)" value={handle} onChange={(e) => setHandle(e.target.value)} />
                <Select aria-label="Archive scope" value={importScope} onChange={(e) => setImportScope(e.target.value as 'all' | 'recent')}>
                  <option value="all">Complete archive (all games)</option>
                  <option value="recent">Recent 250 games</option>
                </Select>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!handle.trim()}
                  onClick={() =>
                    launch(
                      `Import ${provider} archive for ${handle.trim()} (Write)?`,
                      'Fetches PGN games and admits valid records into the shared substrate.',
                      [`Provider: ${provider}`, `Handle: ${handle.trim()}`, `Scope: ${importScope}`],
                      { kind: 'player-profile', source: provider, username: handle.trim(), includeGames: true, scope: importScope },
                    )
                  }
                >
                  Start Archive Import (Write)
                </Button>
              </div>
            </SheetCard>
          </BentoCell>

          <BentoCell span={6}>
            <SheetCard title="FIDE Cohort Population Sync (Write Operation)" subtitle="Full linked FIDE population or top-ranked cohort (#2161, #2166)" icon={<Activity size={16} />}>
              <div className={styles.sideStack}>
                <Select aria-label="FIDE cohort" value={cohort} onChange={(e) => setCohort(e.target.value as typeof cohort)}>
                  <option value="open">World Open</option>
                  <option value="women">Top Women</option>
                  <option value="juniors">Top Juniors</option>
                  <option value="rapid">Rapid</option>
                  <option value="blitz">Blitz</option>
                </Select>
                <Select aria-label="Population scope" value={cohortScope} onChange={(e) => setCohortScope(e.target.value as typeof cohortScope)}>
                  <option value="all_linked">Full linked FIDE population</option>
                  <option value="top_cohort">Top ranked cohort</option>
                </Select>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    launch(
                      `Run FIDE ${cohort} sync (Write)?`,
                      'Synchronizes FIDE ratings and linked online archives into the substrate.',
                      [`Cohort: ${cohort}`, `Scope: ${cohortScope}`],
                      { kind: 'fide-cohort-sync', cohort, scope: cohortScope },
                    )
                  }
                >
                  Start FIDE Sync (Write)
                </Button>
              </div>
            </SheetCard>
          </BentoCell>
        </>
      )}

      <BentoCell span={selectedJobId ? 7 : 12}>
        <SheetCard
          title={`Chess Lab Jobs (${jobRows.length})`}
          subtitle="Click any job to inspect its transcript and telemetry"
          icon={<Terminal size={16} />}
          actions={<Button size="sm" variant="ghost" onClick={() => jobs.reload()}>Refresh</Button>}
        >
          <StateFrame status={jobs.status} error={jobs.error} emptyMessage="No Lab jobs recorded yet." onRetry={() => jobs.reload()}>
            <DataGrid
              label="Chess lab jobs"
              rows={jobRows}
              rowKey={(j, i) => String(j.jobId ?? j.id ?? i)}
              columns={[
                {
                  key: 'id',
                  label: 'Job',
                  render: (j) => {
                    const id = String(j.jobId ?? j.id ?? '');
                    return (
                      <Button size="sm" variant="ghost" onClick={() => setSelectedJobId(id)}>
                        <code>{id.slice(0, 12)}</code>
                      </Button>
                    );
                  },
                },
                { key: 'kind', label: 'Task', render: (j) => <Badge tone="accent">{String(j.kind ?? 'job')}</Badge> },
                { key: 'status', label: 'Status', render: (j) => <Badge tone={j.status === 'completed' ? 'confirmed' : j.status === 'failed' ? 'refuted' : 'contested'}>{String(j.status ?? 'unknown')}</Badge> },
                { key: 'summary', label: 'Summary', render: (j) => <span>{String(j.summary ?? j.message ?? '—')}</span> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      {selectedJobId && (
        <BentoCell span={5}>
          <SheetCard
            title={`Job Transcript · ${selectedJobId.slice(0, 12)}`}
            actions={<Button size="sm" variant="ghost" onClick={() => setSelectedJobId(null)}>Close</Button>}
          >
            <StateFrame status={jobDetail.status} error={jobDetail.error} onRetry={() => jobDetail.reload()}>
              {jobDetail.data && <JsonInspector data={jobDetail.data} label="Job transcript" />}
            </StateFrame>
          </SheetCard>
        </BentoCell>
      )}

      <ActionConfirmDialog
        open={confirmAction !== null}
        title={confirmAction?.title ?? ''}
        summary={confirmAction?.summary ?? ''}
        effects={confirmAction?.effects ?? []}
        confirmLabel="Confirm & Start"
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          const act = confirmAction;
          setConfirmAction(null);
          if (!act) return;
          void chessApi
            .labStart(act.payload)
            .then((res) => {
              const jid = res.jobId ?? res.id ?? null;
              setMsg(`Started job ${jid ?? ''}`);
              if (jid) setSelectedJobId(String(jid));
              jobs.reload();
            })
            .catch((e) => setMsg(e instanceof Error ? e.message : String(e)));
        }}
      />
    </BentoGrid>
  );
}
