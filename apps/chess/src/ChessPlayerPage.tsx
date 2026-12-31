import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Crown, Sparkles, Swords, Users } from 'lucide-react';
import { chessApi, useResource, type ChessRecord } from '@laplace/sdk';
import { ActionConfirmDialog, Badge, BentoCell, BentoGrid, Button, DataGrid, Input, SheetCard, StateFrame, Switch } from '@laplace/ui';
import { ChessBoard } from '@laplace/substrate-controls';
import { ChessPlayerAuditPanel } from './ChessPlayerAuditPanel.js';
import styles from './ChessPages.module.css';

const PAGE = 25;

function scorePct(rec?: ChessRecord | null): string {
  if (!rec) return '—';
  const scored = rec.wins + rec.draws + rec.losses;
  if (scored === 0) return '—';
  return `${(((rec.wins + rec.draws * 0.5) / scored) * 100).toFixed(1)}%`;
}

function recordLine(rec?: ChessRecord | null): string {
  if (!rec) return '—';
  return `${rec.wins}W – ${rec.losses}L – ${rec.draws}D`;
}

export function ChessPlayerPage() {
  const { name = '' } = useParams();
  const decoded = decodeURIComponent(name);
  const [offset, setOffset] = useState(0);
  const [showAudit, setShowAudit] = useState(false);
  const [importTarget, setImportTarget] = useState<{ kind: string; handle: string } | null>(null);
  const [importAll, setImportAll] = useState(true);
  const [importMax, setImportMax] = useState('250');
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const player = useResource({
    key: `chess:player:${decoded}:${offset}`,
    enabled: decoded.length > 0,
    read: (s) => chessApi.player(decoded, PAGE, offset, { signal: s }),
  });

  const latestGameId = player.data?.games?.[0]?.id ?? null;
  const latestGame = useResource({
    key: `chess:latest-preview:${latestGameId ?? ''}`,
    enabled: Boolean(latestGameId),
    read: (s) => chessApi.game(latestGameId!, { signal: s }),
  });

  const d = player.data;
  const totalGames = d?.total ?? d?.overall.games ?? 0;

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <section className={styles.hero} aria-label={`Chess player dossier ${decoded}`}>
          <div className={styles.heroTop}>
            <div>
              <div className={styles.actions}>
                <Link className={styles.playerLink} to="/chess">← Chess Leaderboards</Link>
                {d?.fide?.title && <Badge tone="accent">{d.fide.title}</Badge>}
                {d?.fide?.id && <Badge>FIDE {d.fide.id}</Badge>}
                {d?.fide?.federation && <Badge tone="structural">{d.fide.federation}</Badge>}
              </div>
              <h1 className={styles.heroTitle}>{decoded}</h1>
              <p className={styles.heroSub}>
                {d
                  ? `${d.overall.games.toLocaleString()} recorded games · ${recordLine(d.overall)} · Score ${scorePct(d.overall)}`
                  : 'Loading player career dossier…'}
              </p>
            </div>
            <div className={styles.actions}>
              <Button
                variant={showAudit ? 'primary' : 'secondary'}
                icon={<Sparkles size={15} />}
                disabled={!d || d.overall.games === 0}
                onClick={() => setShowAudit((v) => !v)}
              >
                {showAudit ? 'Hide Career Analysis' : 'Run 4-Plane Career Analysis'}
              </Button>
            </div>
          </div>

          {d?.fide && (
            <div className={styles.kpiGrid}>
              <div className={styles.kpiCard}>
                <span className={styles.kpiLabel}>FIDE Classical</span>
                <span className={styles.kpiValue}>{d.fide.standard ?? '—'}</span>
              </div>
              <div className={styles.kpiCard}>
                <span className={styles.kpiLabel}>FIDE Rapid</span>
                <span className={styles.kpiValue}>{d.fide.rapid ?? '—'}</span>
              </div>
              <div className={styles.kpiCard}>
                <span className={styles.kpiLabel}>FIDE Blitz</span>
                <span className={styles.kpiValue}>{d.fide.blitz ?? '—'}</span>
              </div>
              <div className={styles.kpiCard}>
                <span className={styles.kpiLabel}>Peak Recorded Elo</span>
                <span className={styles.kpiValue}>{d.peak_rating ?? '—'}</span>
              </div>
            </div>
          )}

          {(d?.aliases?.length ?? 0) > 0 && (
            <div className={styles.filterBar}>
              <strong>Linked Accounts:</strong>
              {d!.aliases!.map((a) => {
                const handle = a.name || a.handle || '';
                return (
                  <div key={`${a.kind}:${handle}`} className={styles.filterGroup}>
                    <Link to={`/chess/players/${encodeURIComponent(handle)}`}>
                      <Badge tone={a.kind === 'chesscom' ? 'confirmed' : 'structural'}>
                        {a.kind}: {handle}{a.games ? ` (${a.games.toLocaleString()}g)` : ''}
                      </Badge>
                    </Link>
                    <Button size="sm" variant="ghost" onClick={() => setImportTarget({ kind: a.kind, handle })}>
                      Import
                    </Button>
                  </div>
                );
              })}
              {importMsg && <Badge tone="accent">{importMsg}</Badge>}
            </div>
          )}
        </section>
      </BentoCell>

      {showAudit && d && d.overall.games > 0 && (
        <BentoCell span={12}>
          <ChessPlayerAuditPanel playerName={d.name} recorded={d.overall.games} />
        </BentoCell>
      )}

      <BentoCell span={6}>
        <SheetCard title="By Colour & Record Splits" subtitle="Overall, White, and Black performance" icon={<Crown size={16} />}>
          <StateFrame status={player.status} error={player.error} onRetry={() => player.reload()}>
            {d && (
              <DataGrid
                label="Colour splits"
                rows={[
                  { side: 'Overall', rec: d.overall },
                  ...(d.as_white ? [{ side: 'White', rec: d.as_white }] : []),
                  ...(d.as_black ? [{ side: 'Black', rec: d.as_black }] : []),
                ]}
                rowKey={(r) => r.side}
                columns={[
                  { key: 'side', label: 'Side', render: (r) => <strong>{r.side}</strong> },
                  { key: 'games', label: 'Games', render: (r) => <span className={styles.mono}>{r.rec.games.toLocaleString()}</span> },
                  { key: 'wdl', label: 'W – L – D', render: (r) => <span className={styles.mono}>{recordLine(r.rec)}</span> },
                  { key: 'score', label: 'Score', render: (r) => <Badge tone="confirmed">{scorePct(r.rec)}</Badge> },
                ]}
              />
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard
          title="Most Frequent Opponents"
          subtitle={d?.opponents_total != null ? `${d.opponents_total.toLocaleString()} distinct opponents recorded` : 'Head-to-head rivalries'}
          icon={<Users size={16} />}
        >
          <StateFrame status={player.status} error={player.error} emptyMessage="No opponent head-to-head records yet.">
            <DataGrid
              label="Top opponents"
              rows={(d?.opponents ?? []).slice(0, 15)}
              rowKey={(o) => o.name}
              columns={[
                { key: 'name', label: 'Opponent', render: (o) => <Link className={styles.playerLink} to={`/chess/players/${encodeURIComponent(o.name)}`}>{o.name}</Link> },
                { key: 'games', label: 'Games', sortable: true, sortValue: (o) => o.games, render: (o) => <span className={styles.mono}>{o.games.toLocaleString()}</span> },
                { key: 'wdl', label: 'W – L – D', render: (o) => <span className={styles.mono}>{recordLine(o)}</span> },
                { key: 'score', label: 'Score', render: (o) => <Badge tone="accent">{scorePct(o)}</Badge> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={12}>
        <SheetCard
          title="Recorded Games"
          subtitle="Remains stable while 4-plane career analysis computes (#2155)"
          icon={<Swords size={16} />}
          coverage={d ? { loaded: d.games.length, total: totalGames, truncated: offset + d.games.length < totalGames, scope: 'games' } : null}
        >
          <StateFrame status={player.status} error={player.error} emptyMessage="No recorded games under this exact handle." onRetry={() => player.reload()}>
            <DataGrid
              label="Player recorded games"
              rows={d?.games ?? []}
              rowKey={(g) => g.id}
              columns={[
                { key: 'date', label: 'Date', render: (g) => <span className={styles.mono}>{g.date ?? '—'}</span> },
                { key: 'white', label: 'White', render: (g) => g.white ? <Link className={styles.playerLink} to={`/chess/players/${encodeURIComponent(g.white)}`}>{g.white}</Link> : '—' },
                { key: 'black', label: 'Black', render: (g) => g.black ? <Link className={styles.playerLink} to={`/chess/players/${encodeURIComponent(g.black)}`}>{g.black}</Link> : '—' },
                {
                  key: 'result',
                  label: 'Result',
                  render: (g) => (
                    <Badge tone={g.outcome === 2 ? 'confirmed' : g.outcome === 0 ? 'refuted' : 'neutral'}>
                      {g.result ?? '*'}
                    </Badge>
                  ),
                },
                { key: 'eco', label: 'ECO', render: (g) => (g.eco ? <Badge tone="accent">{g.eco}</Badge> : '—') },
                { key: 'event', label: 'Event', render: (g) => <span>{g.event ?? '—'}</span> },
                { key: 'open', label: 'Replay & Audit', render: (g) => <Link to={`/chess/games/${g.id}`}>Open Sheet →</Link> },
              ]}
            />
            <div className={styles.navBar}>
              <Button size="sm" variant="secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Previous</Button>
              <span className={styles.mono}>
                Showing {offset + 1}–{offset + (d?.games.length ?? 0)} of {totalGames.toLocaleString()}
              </span>
              <Button size="sm" variant="secondary" disabled={offset + PAGE >= totalGames} onClick={() => setOffset(offset + PAGE)}>Next</Button>
            </div>
          </StateFrame>
        </SheetCard>
      </BentoCell>

      {latestGame.data && latestGameId && (
        <BentoCell span={12}>
          <SheetCard
            title={`Latest Recorded Game Preview · ${latestGame.data.white ?? 'White'} vs ${latestGame.data.black ?? 'Black'}`}
            subtitle={`${latestGame.data.date ?? 'undated'} · ${latestGame.data.eco ?? ''} · Result ${latestGame.data.result ?? '*'} · ${latestGame.data.plies?.length ?? 0} plies`}
            actions={<Link to={`/chess/games/${latestGameId}`}><Button size="sm" variant="primary">Open Full Replay &amp; 4-Plane Audit</Button></Link>}
          >
            <div className={styles.playBoardCol}>
              <ChessBoard
                fen={latestGame.data.plies?.at(-1)?.fen ?? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'}
                lastMove={latestGame.data.plies?.at(-1)?.uci ?? null}
                readOnly
              />
            </div>
          </SheetCard>
        </BentoCell>
      )}

      <ActionConfirmDialog
        open={importTarget !== null}
        title={`Import ${importTarget?.kind ?? ''} archive for ${importTarget?.handle ?? ''}?`}
        summary="Fetches online archive games for this linked account and admits valid PGN trajectories into the substrate (#2160–#2162)."
        effects={[
          `Provider: ${importTarget?.kind}`,
          `Handle: ${importTarget?.handle}`,
          `Scope: ${importAll ? 'Full available archive' : `Up to ${importMax} games`}`,
          d?.fide?.id ? `FIDE ID: ${d.fide.id}` : 'Links preserved unchanged',
        ]}
        confirmLabel="Start Linked Import (Write)"
        onCancel={() => setImportTarget(null)}
        onConfirm={() => {
          const t = importTarget;
          setImportTarget(null);
          if (!t) return;
          const site = t.kind === 'lichess' ? 'lichess' : 'chesscom';
          const config: Record<string, string> = {
            site,
            user: t.handle,
            linkedOnly: 'true',
            ingest: 'true',
            all: String(importAll),
            ...(d?.fide?.id ? { fideId: String(d.fide.id) } : {}),
            ...(!importAll ? { max: String(Math.max(1, Number(importMax) || 250)) } : {}),
          };
          void chessApi
            .labStart({ kind: 'player-games-fetch', config })
            .then((res) => setImportMsg(`Started linked import job ${res.jobId ?? res.id ?? ''}`))
            .catch((e) => setImportMsg(e instanceof Error ? e.message : String(e)));
        }}
      >
        <div className={styles.filterBar}>
          <Switch checked={importAll} onChange={setImportAll} label="Full available archive" />
          {!importAll && <Input aria-label="Max games to import" value={importMax} onChange={(e) => setImportMax(e.target.value)} />}
        </div>
      </ActionConfirmDialog>
    </BentoGrid>
  );
}
