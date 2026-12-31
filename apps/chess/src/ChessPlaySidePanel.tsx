import { useCallback, useEffect, useState } from 'react';
import { Cpu } from 'lucide-react';
import { chessApi, useResource, type ChessTrainStatus, type LegalMoveScore } from '@laplace/sdk';
import { Badge, Button, DataGrid, Input, NumericSlider, SheetCard, StateFrame, Switch } from '@laplace/ui';
import styles from './ChessPages.module.css';

function pieceCount(fen: string): number {
  return ((fen.split(' ')[0] ?? '').match(/[prnbqkPRNBQK]/g) ?? []).length;
}

export interface ChessPlaySidePanelProps {
  fen: string;
  positions: { fen: string; lastMove: string | null; label?: string }[];
  viewPly: number;
  onSelectPly: (ply: number) => void;
  topMoves: LegalMoveScore[];
  disabled: boolean;
  onPlayUci: (uci: string) => void;
  searchDepth: number;
  onSearchDepth: (d: number) => void;
  useSubstrate: boolean;
  onUseSubstrate: (v: boolean) => void;
  recordToSubstrate: boolean;
  onRecordToSubstrate: (v: boolean) => void;
  searchInfo: { scoreCp: number; depth: number; nodes: number; pv: string[]; pick: string | null } | null;
}

export function ChessPlaySidePanel({
  fen,
  positions,
  viewPly,
  onSelectPly,
  topMoves,
  disabled,
  onPlayUci,
  searchDepth,
  onSearchDepth,
  useSubstrate,
  onUseSubstrate,
  recordToSubstrate,
  onRecordToSubstrate,
  searchInfo,
}: ChessPlaySidePanelProps) {
  const [sideTab, setSideTab] = useState<'play' | 'explore' | 'engine'>('play');
  const [train, setTrain] = useState<ChessTrainStatus | null>(null);
  const [trainBusy, setTrainBusy] = useState(false);
  const [trainKnobs, setTrainKnobs] = useState({ games: 200, temp: 120, maxPlies: 200, weight: 0.5 });

  const openings = useResource({
    key: `play:openings:${fen}`,
    read: (s) => chessApi.positionOpenings(fen, { signal: s }),
  });

  const tablebase = useResource({
    key: `play:tb:${fen}`,
    enabled: pieceCount(fen) <= 5,
    read: (s) => chessApi.tablebase(fen, { signal: s }),
  });

  const explore = useResource({
    key: `play:explore:${fen}`,
    enabled: sideTab === 'explore',
    read: (s) => chessApi.explorePosition(fen, 12, { signal: s }),
  });

  const refreshTrain = useCallback(async () => {
    try {
      setTrain(await chessApi.trainStatus());
    } catch {
      /* optional endpoint */
    }
  }, []);

  useEffect(() => {
    if (sideTab === 'engine') void refreshTrain();
  }, [sideTab, refreshTrain]);

  const deepestOpening = openings.data?.openings?.at(-1) ?? null;
  const bookMoves = explore.data?.moves ?? explore.data?.candidates ?? [];
  const livePly = positions.length - 1;

  return (
    <SheetCard
      title="Analysis, Explorer & Engine"
      subtitle={deepestOpening ? `${deepestOpening.eco ?? ''} ${deepestOpening.name ?? ''}`.trim() : 'Substrate openings, Syzygy tablebase & self-play controls'}
      icon={<Cpu size={16} />}
      actions={
        <div className={styles.filterGroup}>
          <Button size="sm" variant={sideTab === 'play' ? 'primary' : 'ghost'} onClick={() => setSideTab('play')}>Play &amp; Moves</Button>
          <Button size="sm" variant={sideTab === 'explore' ? 'primary' : 'ghost'} onClick={() => setSideTab('explore')}>Explorer</Button>
          <Button size="sm" variant={sideTab === 'engine' ? 'primary' : 'ghost'} onClick={() => setSideTab('engine')}>Engine</Button>
        </div>
      }
    >
      {sideTab === 'play' && (
        <div className={styles.sideStack}>
          {openings.data && (
            <div className={styles.infoBox}>
              <strong>Opening Recognition</strong>
              <p className={styles.mono}>
                {deepestOpening ? `${deepestOpening.eco ?? 'System'} · ${deepestOpening.name}` : 'Out of recorded opening book'}
                {' · '}{openings.data.games.toLocaleString()} substrate games reach this position
              </p>
            </div>
          )}

          {tablebase.data && (
            <div className={styles.infoBox}>
              <strong>Syzygy Tablebase (≤ 5 pieces)</strong>
              <div className={styles.actions}>
                <Badge tone="accent">WDL: {tablebase.data.wdl ?? 'unknown'}</Badge>
                {tablebase.data.dtz != null && <Badge>DTZ {tablebase.data.dtz}</Badge>}
                {tablebase.data.moves.slice(0, 6).map((m) => (
                  <Badge key={m.san} tone={m.wdl === 'win' ? 'confirmed' : m.wdl === 'loss' ? 'refuted' : 'neutral'}>
                    {m.san} ({m.wdl ?? '?'})
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <div>
            <strong>Played Moves ({livePly})</strong>
            <div className={styles.moveStrip}>
              {positions.slice(1).map((p, idx) => (
                <Button key={idx} size="sm" variant={viewPly === idx + 1 ? 'primary' : 'ghost'} onClick={() => onSelectPly(idx + 1)}>
                  {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ''}{p.label ?? p.lastMove}
                </Button>
              ))}
              {livePly === 0 && <span className={styles.mono}>No moves played yet. Drag or click a piece, or click Bot Move.</span>}
            </div>
          </div>

          {topMoves.length > 0 && (
            <div>
              <strong>Top Candidate Legal Moves (Click to Play)</strong>
              <div className={styles.moveStrip}>
                {topMoves.map((m) => {
                  const delta = Math.round((m.effMu ?? 1500) - 1500);
                  return (
                    <Button key={m.uci} size="sm" variant="secondary" disabled={disabled} onClick={() => onPlayUci(m.uci)}>
                      {m.san || m.uci} · {delta >= 0 ? `+${delta}` : delta}
                    </Button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {sideTab === 'explore' && (
        <StateFrame status={explore.status} error={explore.error} emptyMessage="No recorded substrate continuations for this exact position." onRetry={() => explore.reload()}>
          <DataGrid
            label="Substrate position explorer"
            rows={bookMoves}
            rowKey={(m, i) => String(m.uci ?? m.san ?? i)}
            columns={[
              {
                key: 'move',
                label: 'Move',
                render: (m) => (
                  <Button size="sm" variant="ghost" disabled={disabled || !m.uci} onClick={() => m.uci && onPlayUci(m.uci)}>
                    <strong>{m.san || m.uci}</strong>
                  </Button>
                ),
              },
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
        </StateFrame>
      )}

      {sideTab === 'engine' && (
        <div className={styles.sideStack}>
          <NumericSlider label="Search Depth (plies)" value={searchDepth} min={1} max={8} step={1} onChange={onSearchDepth} />
          <Switch checked={useSubstrate} onChange={onUseSubstrate} label="Use Substrate Glicko-2 Priors" />
          <Switch checked={recordToSubstrate} onChange={onRecordToSubstrate} label="Record Game to Substrate" />

          {searchInfo && (
            <div className={styles.infoBox}>
              <strong>Last Engine Search</strong>
              <p className={styles.mono}>
                Depth {searchInfo.depth} · {searchInfo.nodes.toLocaleString()} nodes · {(searchInfo.scoreCp / 100).toFixed(2)} cp
                {searchInfo.pv.length > 0 ? ` · PV: ${searchInfo.pv.slice(0, 6).join(' ')}` : ''}
              </p>
            </div>
          )}

          <div className={styles.infoBox}>
            <strong>Self-Play Training Loop</strong>
            <div className={styles.trainGrid}>
              <Input type="number" aria-label="Training games" value={String(trainKnobs.games)} onChange={(e) => setTrainKnobs((k) => ({ ...k, games: Number(e.target.value) || 50 }))} />
              <Input type="number" aria-label="Temperature" value={String(trainKnobs.temp)} onChange={(e) => setTrainKnobs((k) => ({ ...k, temp: Number(e.target.value) || 100 }))} />
              <Input type="number" aria-label="Max plies" value={String(trainKnobs.maxPlies)} onChange={(e) => setTrainKnobs((k) => ({ ...k, maxPlies: Number(e.target.value) || 200 }))} />
              <Input type="number" aria-label="Weight" value={String(trainKnobs.weight)} onChange={(e) => setTrainKnobs((k) => ({ ...k, weight: Number(e.target.value) || 0.5 }))} />
            </div>
            <div className={styles.actions}>
              <Button size="sm" variant="primary" disabled={trainBusy} onClick={async () => { setTrainBusy(true); try { await chessApi.trainAction('start', trainKnobs); await refreshTrain(); } finally { setTrainBusy(false); } }}>
                Start Self-Play
              </Button>
              <Button size="sm" variant="danger" disabled={trainBusy} onClick={async () => { setTrainBusy(true); try { await chessApi.trainAction('stop'); await refreshTrain(); } finally { setTrainBusy(false); } }}>
                Stop
              </Button>
              <Button size="sm" variant="ghost" onClick={() => void refreshTrain()}>Refresh</Button>
              {train && <Badge tone={train.running ? 'confirmed' : 'neutral'}>{train.running ? `Running (${train.gamesPlayed ?? 0}/${train.targetGames ?? '?'})` : 'Idle'}</Badge>}
            </div>
          </div>
        </div>
      )}
    </SheetCard>
  );
}
