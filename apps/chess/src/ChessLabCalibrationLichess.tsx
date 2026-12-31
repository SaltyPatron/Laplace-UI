import { useState } from 'react';
import { Gauge, Radio, RefreshCw } from 'lucide-react';
import { chessApi, defaultClient, useResource } from '@laplace/sdk';
import { Badge, Button, DataGrid, Select, SheetCard, StateFrame } from '@laplace/ui';
import styles from './ChessPages.module.css';

interface Dist { median?: number; min?: number; max?: number }

interface CalibrationReport {
  status?: string;
  evidence_invalid?: boolean;
  finished_utc?: string;
  host?: { hostname?: string; cpu_models?: string[]; physical_memory_bytes?: number };
  parameters?: { repeats?: number; bench_limit?: number; bench_limit_type?: string; match_depth?: number; max_moves?: number };
  recommendations?: { bench_suite_latency?: { threads?: number; hash_mib?: number; median_seconds?: number } };
  stockfish_identity?: { source_commit?: string; sha256?: string };
  stockfish_bench?: { status: string; threads?: number; hash_mib?: number; steady_engine_seconds?: Dist; steady_nodes_per_second?: Dist }[];
  cutechess_matches?: { status: string; concurrency?: number; steady_games_per_second?: Dist; steady_plies_per_second?: Dist }[];
}

interface CalibrationPayload {
  status?: string;
  message?: string;
  reportSha256?: string;
  selectionStatus?: string;
  currentEngineMatches?: boolean | null;
  report?: CalibrationReport;
}

interface LichessControlPayload {
  available?: boolean;
  canControl?: boolean;
  controlRefusal?: string | null;
  error?: string;
  control?: {
    controller: string;
    phase: string;
    activeProfile: string | null;
    error?: string;
    selection: { profile: string | null; revision: number; readSource?: string; recordingTarget?: string };
    activeSelection?: { profile: string | null; revision: number; readSource?: string; recordingTarget?: string };
    routing?: {
      executors: { id: string; label: string; environment: string; implementation: string; maxConcurrent: number; rated: boolean; sources: { id: string; recordingTargets: string[] }[] }[];
      sources: { id: string; label: string }[];
      recordingTargets: { id: string; label: string }[];
    };
    profiles: { id: string; label: string; environment: string; implementation: string; database?: string; maxConcurrent: number; rated: boolean }[];
    bot?: { connected: boolean; username?: string; gamesRecorded: number; error?: string; recentLog?: string[] };
  };
}

function fmtNum(v?: number, digits = 0): string {
  return typeof v === 'number' && Number.isFinite(v) ? v.toLocaleString(undefined, { maximumFractionDigits: digits }) : '—';
}

export function ChessCalibrationPanel() {
  const cal = useResource({ key: 'chess:lab:calibration', read: (s) => chessApi.labCalibration({ signal: s }) });
  const data = cal.data as CalibrationPayload | null;
  const rep = data?.report;
  const rec = rep?.recommendations?.bench_suite_latency;

  return (
    <SheetCard
      title="Machine & Stockfish Calibration"
      subtitle="Saved host measurements — opening this view never launches CPU benchmarks"
      icon={<Gauge size={16} />}
      actions={<Button size="sm" variant="ghost" icon={<RefreshCw size={13} />} onClick={() => cal.reload()}>Refresh</Button>}
    >
      <StateFrame status={cal.status} error={cal.error} onRetry={() => cal.reload()}>
        {data && (
          <div className={styles.sideStack}>
            <div className={styles.actions}>
              <Badge tone={data.status === 'available' ? 'confirmed' : 'contested'}>Status: {data.status ?? 'unknown'}</Badge>
              {data.currentEngineMatches != null && (
                <Badge tone={data.currentEngineMatches ? 'confirmed' : 'refuted'}>
                  {data.currentEngineMatches ? 'Current Stockfish binary verified' : 'Stockfish binary mismatch'}
                </Badge>
              )}
              {rec && (
                <Badge tone="accent">
                  Optimal Bench: {fmtNum(rec.threads)}t · {fmtNum(rec.hash_mib)} MiB · {fmtNum(rec.median_seconds, 3)}s
                </Badge>
              )}
            </div>
            {data.message && <p className={styles.heroSub}>{data.message}</p>}
            {rep?.host && (
              <p className={styles.mono}>
                {rep.host.hostname ?? 'Host'} · {rep.host.cpu_models?.join(', ') ?? 'CPU unknown'}
                {rep.host.physical_memory_bytes ? ` · ${fmtNum(rep.host.physical_memory_bytes / 2 ** 30, 1)} GiB RAM` : ''}
              </p>
            )}
            {(rep?.stockfish_bench?.length ?? 0) > 0 && (
              <DataGrid
                label="Stockfish search calibration"
                rows={rep!.stockfish_bench!}
                rowKey={(r, i) => `sf:${r.threads}:${r.hash_mib}:${i}`}
                columns={[
                  { key: 'threads', label: 'Threads', render: (r) => <code>{fmtNum(r.threads)}</code> },
                  { key: 'hash', label: 'Hash (MiB)', render: (r) => <code>{fmtNum(r.hash_mib)}</code> },
                  { key: 'sec', label: 'Median Seconds', render: (r) => <code>{fmtNum(r.steady_engine_seconds?.median, 3)}</code> },
                  { key: 'nps', label: 'Median Nodes/s', render: (r) => <code>{fmtNum(r.steady_nodes_per_second?.median)}</code> },
                  { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'ok' ? 'confirmed' : 'neutral'}>{r.status}</Badge> },
                ]}
              />
            )}
            {(rep?.cutechess_matches?.length ?? 0) > 0 && (
              <DataGrid
                label="CuteChess self-play throughput"
                rows={rep!.cutechess_matches!}
                rowKey={(r, i) => `cc:${r.concurrency}:${i}`}
                columns={[
                  { key: 'conc', label: 'Concurrent Games', render: (r) => <code>{fmtNum(r.concurrency)}</code> },
                  { key: 'gps', label: 'Games/s (median)', render: (r) => <code>{fmtNum(r.steady_games_per_second?.median, 3)}</code> },
                  { key: 'pps', label: 'Plies/s (median)', render: (r) => <code>{fmtNum(r.steady_plies_per_second?.median, 3)}</code> },
                  { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                ]}
              />
            )}
          </div>
        )}
      </StateFrame>
    </SheetCard>
  );
}

export function ChessLichessPanel() {
  const res = useResource({ key: 'chess:lichess:control', read: (s) => chessApi.lichessControl({ signal: s }) });
  const view = res.data as LichessControlPayload | null;
  const ctrl = view?.control;

  const [chosenProfile, setChosenProfile] = useState<string | null>(null);
  const [chosenSource, setChosenSource] = useState<string | null>(null);
  const [chosenTarget, setChosenTarget] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const routing = ctrl?.routing;
  const profiles = routing?.executors ?? ctrl?.profiles ?? [];
  const selected = chosenProfile ?? ctrl?.selection?.profile ?? '';
  const readSource = chosenSource ?? ctrl?.selection?.readSource ?? '';
  const recordingTarget = chosenTarget ?? ctrl?.selection?.recordingTarget ?? '';

  async function applyRouting() {
    if (!ctrl) return;
    setBusy(true);
    setMsg(null);
    try {
      await defaultClient.postJson('/chess/lichess/selection', {
        profile: selected || null,
        readSource: selected && routing ? readSource : null,
        recordingTarget: selected && routing ? recordingTarget : null,
        expectedRevision: ctrl.selection.revision,
      });
      setChosenProfile(null);
      setChosenSource(null);
      setChosenTarget(null);
      setMsg('Lichess bot routing updated.');
      res.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SheetCard
      title="Lichess Bot Routing & Live Status"
      subtitle="Select active execution environment, read substrate, and game recording destination"
      icon={<Radio size={16} />}
      actions={<Button size="sm" variant="ghost" icon={<RefreshCw size={13} />} onClick={() => res.reload()}>Refresh</Button>}
    >
      <StateFrame status={res.status} error={res.error} onRetry={() => res.reload()}>
        {view && (
          <div className={styles.sideStack}>
            {msg && <Badge tone="accent">{msg}</Badge>}
            {(view.error || ctrl?.error || ctrl?.bot?.error) && (
              <Badge tone="refuted">{view.error || ctrl?.error || ctrl?.bot?.error}</Badge>
            )}
            {ctrl && (
              <>
                <div className={styles.actions}>
                  <Badge tone={ctrl.phase === 'running' || ctrl.phase === 'active' ? 'confirmed' : 'contested'}>
                    Phase: {ctrl.phase}
                  </Badge>
                  <Badge>Controller: {ctrl.controller}</Badge>
                  {ctrl.bot?.username && (
                    <Badge tone={ctrl.bot.connected ? 'confirmed' : 'neutral'}>
                      @{ctrl.bot.username} · {ctrl.bot.connected ? 'connected' : 'offline'} · {ctrl.bot.gamesRecorded} games
                    </Badge>
                  )}
                </div>

                <div className={styles.filterBar}>
                  <Select
                    aria-label="Lichess execution profile"
                    value={selected}
                    disabled={!view.canControl || busy}
                    onChange={(e) => setChosenProfile(e.target.value)}
                  >
                    <option value="">Off — finish existing games</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>{p.label} · {p.environment} · {p.implementation}</option>
                    ))}
                  </Select>
                  {routing && selected && (
                    <>
                      <Select
                        aria-label="Database read source"
                        value={readSource}
                        disabled={!view.canControl || busy}
                        onChange={(e) => setChosenSource(e.target.value)}
                      >
                        <option value="">Select read source</option>
                        {routing.sources.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                      </Select>
                      <Select
                        aria-label="Recording target"
                        value={recordingTarget}
                        disabled={!view.canControl || busy}
                        onChange={(e) => setChosenTarget(e.target.value)}
                      >
                        <option value="">Select recording target</option>
                        {routing.recordingTargets.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                      </Select>
                    </>
                  )}
                  <Button variant="primary" size="sm" disabled={!view.canControl || busy} onClick={() => void applyRouting()}>
                    {busy ? 'Applying…' : 'Apply Routing'}
                  </Button>
                </div>
                {!view.canControl && <p className={styles.heroSub}>{view.controlRefusal ?? 'Read-only view of Lichess bot routing.'}</p>}
                {(ctrl.bot?.recentLog?.length ?? 0) > 0 && (
                  <pre>
                    <code>{ctrl.bot!.recentLog!.slice(-12).join('\n')}</code>
                  </pre>
                )}
              </>
            )}
          </div>
        )}
      </StateFrame>
    </SheetCard>
  );
}
