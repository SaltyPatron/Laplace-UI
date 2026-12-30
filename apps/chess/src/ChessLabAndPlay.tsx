import { useState } from 'react';
import { chessApi, useResource, useTrailStore } from '@laplace/sdk';
import {
  ActionConfirmDialog,
  Badge,
  BentoCell,
  BentoGrid,
  Button,
  DataGrid,
  Input,
  JsonInspector,
  Select,
  SheetCard,
  StateFrame,
} from '@laplace/ui';
import { ChessBoard } from '@laplace/substrate-controls';
import styles from './ChessPages.module.css';

export function PlayView() {
  const [session, setSession] = useState<{ id: string; fen: string; moves: string[] } | null>(null);
  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [status, setStatus] = useState('Start a game to play against Laplace.');
  const [busy, setBusy] = useState(false);

  const currentFen = session?.fen ?? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const book = useResource({
    key: `chess:play-explore:${currentFen}`,
    read: (s) => chessApi.explorePosition(currentFen, 8, { signal: s }),
  });

  async function start() {
    setBusy(true);
    try {
      const res = await chessApi.startPlay({ color: 'white' });
      setSession({ id: res.session_id, fen: res.fen, moves: [] });
      setStatus('Your move as White. Click source square then destination square.');
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function playUci(uci: string) {
    if (!session || busy) return;
    setBusy(true);
    try {
      const mv = await chessApi.playMove(session.id, uci);
      const nextMoves = [...session.moves, mv.san || uci];
      setSession({ id: session.id, fen: mv.fen, moves: nextMoves });
      setStatus('Laplace thinking…');
      const reply = await chessApi.playBestMove(session.id);
      setSession({ id: session.id, fen: reply.fen, moves: [...nextMoves, reply.san || reply.move || '…'] });
      setStatus(`Laplace played ${reply.san || reply.move || 'a move'}. Your turn.`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Illegal move or session error.');
    } finally {
      setBusy(false);
    }
  }

  function onSquare(sq: string) {
    if (!session || busy) return;
    if (!selectedSq) {
      setSelectedSq(sq);
      return;
    }
    const uci = `${selectedSq}${sq}`;
    setSelectedSq(null);
    void playUci(uci);
  }

  const masterMoves = book.data?.moves ?? book.data?.candidates ?? [];

  return (
    <BentoGrid>
      <BentoCell span={7}>
        <SheetCard
          title="Play vs Laplace"
          subtitle={status}
          actions={
            <Button variant="primary" size="sm" disabled={busy} onClick={() => void start()}>
              New Game
            </Button>
          }
        >
          <ChessBoard fen={currentFen} selectedSquare={selectedSq} onSquareClick={onSquare} />
        </SheetCard>
      </BentoCell>
      <BentoCell span={5}>
        <SheetCard title="Move List &amp; Substrate Book" subtitle="Recorded master continuations from the active FEN">
          <div className={styles.mono}>{(session?.moves ?? []).join(' ') || 'No moves played yet.'}</div>
          {masterMoves.length > 0 && (
            <DataGrid
              label="Recorded book moves"
              rows={masterMoves}
              rowKey={(m, i) => String(m.uci ?? m.san ?? i)}
              columns={[
                { key: 'move', label: 'Move', render: (m) => <strong>{m.san || m.uci || '—'}</strong> },
                { key: 'games', label: 'Games', render: (m) => (m.games != null ? m.games.toLocaleString() : '—') },
                {
                  key: 'play',
                  label: 'Action',
                  render: (m) =>
                    session && m.uci ? (
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => void playUci(m.uci!)}>
                        Play
                      </Button>
                    ) : (
                      '—'
                    ),
                },
              ]}
            />
          )}
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

/** Task-centered Chess Lab preserving drafts, population scope & truthful write labels (#2161, #2162, #2164, #2166). */
export function LabView() {
  const saved = useTrailStore((s) => s.getDraft('chess:lab'));
  const saveDraft = useTrailStore((s) => s.saveDraft);
  const [source, setSource] = useState(String(saved?.source ?? 'chesscom'));
  const [username, setUsername] = useState(String(saved?.username ?? ''));
  const [scope, setScope] = useState(String(saved?.scope ?? 'complete'));
  const [cohort, setCohort] = useState(String(saved?.cohort ?? 'open'));
  const [population, setPopulation] = useState(String(saved?.population ?? 'linked'));
  const [confirmKind, setConfirmKind] = useState<'player' | 'cohort' | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const jobs = useResource({ key: 'chess:lab:jobs', read: (s) => chessApi.labJobs({ signal: s }) });
  const lichess = useResource({ key: 'chess:lichess:ctrl', read: (s) => chessApi.lichessControl({ signal: s }) });

  const persist = (patch: Record<string, string>) =>
    saveDraft('chess:lab', { source, username, scope, cohort, population, ...patch });

  const jobRows = jobs.data?.jobs ?? [];

  return (
    <BentoGrid>
      <BentoCell span={6}>
        <SheetCard
          title="Import Player Archive (Write Operation)"
          subtitle="Preserves selected provider, handle & complete-archive scope across lookups (#2162, #2164, #2166)"
        >
          <div className={styles.searchRow}>
            <Select
              aria-label="Provider"
              value={source}
              onChange={(e) => {
                setSource(e.target.value);
                persist({ source: e.target.value });
              }}
            >
              <option value="chesscom">Chess.com</option>
              <option value="lichess">Lichess</option>
              <option value="fide">FIDE ID</option>
            </Select>
            <Select
              aria-label="Archive scope"
              value={scope}
              onChange={(e) => {
                setScope(e.target.value);
                persist({ scope: e.target.value });
              }}
            >
              <option value="complete">Complete archive (all games)</option>
              <option value="recent">Recent 250 games</option>
            </Select>
          </div>
          <div className={styles.searchRow}>
            <div className={styles.searchGrow}>
              <Input
                placeholder="Provider handle or FIDE ID…"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  persist({ username: e.target.value });
                }}
              />
            </div>
            <Button variant="primary" size="sm" disabled={!username.trim()} onClick={() => setConfirmKind('player')}>
              Start Import (Write)
            </Button>
          </div>
          {result && <Badge tone="confirmed">{result}</Badge>}
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard
          title="FIDE Cohort Population Sync (Write Operation)"
          subtitle="Select full linked FIDE population & complete game archives (#2161, #2164)"
        >
          <div className={styles.searchRow}>
            <Select
              aria-label="FIDE cohort"
              value={cohort}
              onChange={(e) => {
                setCohort(e.target.value);
                persist({ cohort: e.target.value });
              }}
            >
              <option value="open">World Open</option>
              <option value="women">Top Women</option>
              <option value="juniors">Top Juniors</option>
              <option value="men_rapid">Rapid</option>
              <option value="men_blitz">Blitz</option>
            </Select>
            <Select
              aria-label="Population scope"
              value={population}
              onChange={(e) => {
                setPopulation(e.target.value);
                persist({ population: e.target.value });
              }}
            >
              <option value="linked">Full linked FIDE population</option>
              <option value="ranked">Top ranked cohort</option>
            </Select>
            <Button variant="secondary" size="sm" onClick={() => setConfirmKind('cohort')}>
              Queue Cohort Import (Write)
            </Button>
          </div>
          <div className={styles.actions}>
            <Badge tone={lichess.data?.running ? 'confirmed' : 'neutral'}>
              Lichess bridge: {String(lichess.data?.status ?? (lichess.data?.running ? 'running' : 'idle'))}
            </Badge>
          </div>
        </SheetCard>
      </BentoCell>

      <BentoCell span={12}>
        <SheetCard
          title={`Chess Lab Jobs (${jobRows.length})`}
          subtitle="Live background import, calibration, and engine evaluation jobs"
          actions={
            <Button size="sm" variant="ghost" onClick={() => jobs.reload()}>
              Refresh
            </Button>
          }
        >
          <StateFrame status={jobs.status} error={jobs.error} emptyMessage="No Lab jobs queued yet." onRetry={() => jobs.reload()}>
            <DataGrid
              label="Lab jobs"
              rows={jobRows}
              rowKey={(j, i) => String(j.id ?? j.job_id ?? i)}
              columns={[
                { key: 'id', label: 'Job', render: (j) => <span className={styles.mono}>{String(j.id ?? j.job_id ?? '—').slice(0, 12)}</span> },
                { key: 'kind', label: 'Task', render: (j) => <strong>{String(j.kind ?? j.type ?? '—')}</strong> },
                { key: 'status', label: 'Status', render: (j) => <Badge tone={j.status === 'completed' ? 'confirmed' : j.status === 'failed' ? 'refuted' : 'accent'}>{String(j.status ?? '—')}</Badge> },
                { key: 'summary', label: 'Outcome', render: (j) => String(j.summary ?? j.message ?? '—') },
              ]}
            />
            {lichess.data && (
              <details>
                <summary>Inspect raw Lichess controller state</summary>
                <JsonInspector data={lichess.data} label="Lichess controller" initialDepth={1} />
              </details>
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <ActionConfirmDialog
        open={confirmKind !== null}
        title={confirmKind === 'cohort' ? `Queue FIDE ${cohort} (${population}) import?` : `Import ${source} archive for "${username}"?`}
        summary="This write operation fetches PGN games and admits verified games into the shared substrate."
        effects={
          confirmKind === 'cohort'
            ? [`Cohort: ${cohort}`, `Population: ${population}`, `Scope: ${scope}`]
            : [`Provider: ${source}`, `Handle: ${username}`, `Archive scope: ${scope}`]
        }
        confirmLabel="Start Write Job"
        onCancel={() => setConfirmKind(null)}
        onConfirm={() => {
          const kind = confirmKind;
          setConfirmKind(null);
          const payload =
            kind === 'cohort'
              ? { kind: 'fide_cohort_import', cohort, population, complete: scope === 'complete' }
              : { kind: 'ingest_player_games', source, username: username.trim(), complete: scope === 'complete' };
          void chessApi
            .labStart(payload)
            .then((r) => {
              setResult(`Queued job: ${String(r.job_id ?? r.id ?? 'started')}`);
              jobs.reload();
            })
            .catch((e) => setResult(e instanceof Error ? e.message : String(e)));
        }}
      />
    </BentoGrid>
  );
}
