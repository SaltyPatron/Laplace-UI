import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Crown, FlaskConical, Pause, Play, Swords } from 'lucide-react';
import { chessApi, defaultClient, useResource } from '@laplace/sdk';
import {
  ActionConfirmDialog,
  AppChrome,
  Badge,
  BentoCell,
  BentoGrid,
  Button,
  DataGrid,
  JsonInspector,
  SheetCard,
  StateFrame,
} from '@laplace/ui';
import { ChessBoard } from '@laplace/substrate-controls';
import { ChessHomePage } from './ChessHomePage.js';
import { LabView, PlayView } from './ChessLabAndPlay.js';

/**
 * Player Character Sheet (#2155, #2160):
 * Games & linked accounts stay stable while on-demand Career Audit runs in its own card.
 */
function PlayerDetailView() {
  const { name = '' } = useParams();
  const decoded = decodeURIComponent(name);
  const [runAudit, setRunAudit] = useState(false);
  const [importTarget, setImportTarget] = useState<{ kind: string; handle: string } | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const player = useResource({
    key: `chess:player:${decoded}`,
    enabled: decoded.length > 0,
    read: (s) => chessApi.player(decoded, 25, 0, { signal: s }),
  });

  const audit = useResource({
    key: `chess:audit:${decoded}`,
    enabled: runAudit && decoded.length > 0,
    read: (s) => chessApi.playerAudit(decoded, { signal: s }),
  });

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title={decoded}
          subtitle={
            player.data
              ? `${player.data.overall.games.toLocaleString()} games · ${player.data.overall.wins}W / ${player.data.overall.draws}D / ${player.data.overall.losses}L`
              : 'Loading player career…'
          }
          actions={
            <Button size="sm" variant="secondary" onClick={() => setRunAudit(true)}>
              {runAudit ? 'Career Audit Active' : 'Run Career Audit'}
            </Button>
          }
        >
          <StateFrame status={player.status} error={player.error} onRetry={() => player.reload()}>
            {player.data?.fide && (
              <div>
                {player.data.fide.title && <Badge tone="accent">{player.data.fide.title}</Badge>}{' '}
                <Badge>FIDE {player.data.fide.id}</Badge>{' '}
                {player.data.fide.standard && <Badge tone="confirmed">Classical {player.data.fide.standard}</Badge>}
              </div>
            )}
            {(player.data?.aliases?.length ?? 0) > 0 && (
              <div>
                <strong>Linked Accounts (Direct Import — #2160):</strong>{' '}
                {player.data!.aliases!.map((a) => (
                  <Button
                    key={`${a.kind}:${a.handle}`}
                    size="sm"
                    variant="secondary"
                    onClick={() => setImportTarget({ kind: a.kind, handle: a.handle })}
                  >
                    Import {a.kind}: {a.handle}
                  </Button>
                ))}
                {importMsg && <p>{importMsg}</p>}
              </div>
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={runAudit ? 7 : 12}>
        <SheetCard title="Recorded Games" subtitle="Remains stable while career analysis computes (#2155)">
          <StateFrame status={player.status} error={player.error}>
            <DataGrid
              label="Player games"
              rows={player.data?.games ?? []}
              rowKey={(g) => g.id}
              columns={[
                { key: 'white', label: 'White', render: (g) => g.white },
                { key: 'black', label: 'Black', render: (g) => g.black },
                { key: 'result', label: 'Result', render: (g) => g.result ?? '—' },
                { key: 'eco', label: 'ECO', render: (g) => g.eco ?? '—' },
                { key: 'date', label: 'Date', render: (g) => g.date ?? '—' },
                { key: 'id', label: 'Replay', render: (g) => <Link to={`/games/${g.id}`}>Open Game Sheet</Link> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      {runAudit && (
        <BentoCell span={5}>
          <SheetCard title="Career Analysis (Async)" subtitle="Independent of games table">
            <StateFrame status={audit.status} error={audit.error} onRetry={() => audit.reload()} onCancel={() => audit.cancel()}>
              {audit.data && <JsonInspector data={audit.data} label="Career audit" />}
            </StateFrame>
          </SheetCard>
        </BentoCell>
      )}

      <ActionConfirmDialog
        open={importTarget !== null}
        title={`Import ${importTarget?.kind ?? ''} games for ${importTarget?.handle ?? ''}?`}
        summary="This write operation fetches the account archive and admits valid PGN games into the substrate."
        effects={[`Provider: ${importTarget?.kind}`, `Handle: ${importTarget?.handle}`, 'Writes to shared substrate']}
        confirmLabel="Start Import (Write)"
        onCancel={() => setImportTarget(null)}
        onConfirm={() => {
          const t = importTarget;
          setImportTarget(null);
          if (!t) return;
          void chessApi
            .labStart({ kind: 'ingest_player_games', source: t.kind, username: t.handle })
            .then((res) => setImportMsg(`Started import job: ${JSON.stringify(res)}`))
            .catch((e) => setImportMsg(e instanceof Error ? e.message : String(e)));
        }}
      />
    </BentoGrid>
  );
}

function GameDetailView() {
  const { idHex = '' } = useParams();
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const game = useResource({
    key: `chess:game:${idHex}`,
    enabled: idHex.length > 0,
    read: (s) => chessApi.game(idHex, { signal: s }),
  });

  const plies = game.data?.plies ?? [];
  const clampedPly = Math.min(ply, Math.max(0, plies.length - 1));
  const fen = plies[clampedPly]?.fen ?? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const book = useResource({
    key: `chess:game-book:${fen}`,
    enabled: plies.length > 0,
    read: (s) => chessApi.explorePosition(fen, 8, { signal: s }),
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
    }, 850);
    return () => clearInterval(id);
  }, [autoPlay, plies.length]);

  const masterMoves = book.data?.moves ?? book.data?.candidates ?? [];

  return (
    <BentoGrid>
      <BentoCell span={7}>
        <SheetCard
          title={game.data ? `${game.data.white} vs ${game.data.black}` : 'Chess Game'}
          subtitle={game.data ? `${game.data.result ?? '*'} · ${game.data.event ?? 'Recorded game'} · Keys: ← → Home End F` : ''}
          actions={
            <>
              <Button size="sm" variant="ghost" onClick={() => setFlipped((v) => !v)}>
                Flip
              </Button>
              <a href={`/entity/${idHex}`}>
                <Button size="sm" variant="secondary">
                  Full Substrate Sheet
                </Button>
              </a>
            </>
          }
        >
          <StateFrame status={game.status} error={game.error} onRetry={() => game.reload()}>
            <ChessBoard fen={fen} flipped={flipped} />
            <div>
              <Button size="sm" variant="secondary" disabled={clampedPly <= 0} onClick={() => setPly(0)}>
                Start
              </Button>{' '}
              <Button size="sm" variant="secondary" disabled={clampedPly <= 0} onClick={() => setPly((p) => Math.max(0, p - 1))}>
                Prev
              </Button>{' '}
              <Button
                size="sm"
                variant={autoPlay ? 'primary' : 'secondary'}
                icon={autoPlay ? <Pause size={13} /> : <Play size={13} />}
                onClick={() => setAutoPlay((v) => !v)}
              >
                {autoPlay ? 'Pause' : 'Play'}
              </Button>{' '}
              <Badge>
                Ply {clampedPly}/{plies.length}
              </Badge>{' '}
              <Button
                size="sm"
                variant="secondary"
                disabled={clampedPly >= plies.length - 1}
                onClick={() => setPly((p) => Math.min(plies.length - 1, p + 1))}
              >
                Next
              </Button>{' '}
              <Button size="sm" variant="secondary" disabled={clampedPly >= plies.length - 1} onClick={() => setPly(Math.max(0, plies.length - 1))}>
                End
              </Button>
            </div>
          </StateFrame>
        </SheetCard>
      </BentoCell>
      <BentoCell span={5}>
        <SheetCard title="SAN Moves &amp; Master Continuations (CHESS-1)">
          <StateFrame status={game.status} error={game.error}>
            <div>
              {plies.map((m, idx) => (
                <Button key={idx} size="sm" variant={idx === clampedPly ? 'primary' : 'ghost'} onClick={() => { setAutoPlay(false); setPly(idx); }}>
                  {m.white_moved ? `${Math.ceil((idx + 1) / 2)}. ` : ''}
                  {m.san}
                </Button>
              ))}
            </div>
            {masterMoves.length > 0 && (
              <div>
                <strong>Substrate Master Continuations at Ply {clampedPly}:</strong>
                <DataGrid
                  label="Master continuations"
                  rows={masterMoves}
                  rowKey={(m, i) => String(m.uci ?? m.san ?? i)}
                  columns={[
                    { key: 'move', label: 'Move', render: (m) => <strong>{m.san || m.uci || '—'}</strong> },
                    {
                      key: 'games',
                      label: 'Witnesses',
                      render: (m) => {
                        const count = m.witnesses ?? m.games;
                        return count != null ? count.toLocaleString() : '—';
                      },
                    },
                    {
                      key: 'rating',
                      label: 'Standing',
                      render: (m) => {
                        const mu = m.effMu ?? m.eff_mu ?? m.rating;
                        if (mu == null) return '—';
                        return m.rd != null ? `${Math.round(mu)} ±${Math.round(m.rd)}` : Math.round(mu).toString();
                      },
                    },
                  ]}
                />
              </div>
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

export function ChessApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const p = location.pathname;

  const navItems = [
    { id: 'players', label: 'Players', href: '/chess/', icon: <Crown size={16} />, active: p === '/' || p.startsWith('/players') },
    { id: 'games', label: 'Games', href: '/chess/games', icon: <Swords size={16} />, active: p.startsWith('/games') },
    { id: 'play', label: 'Play', href: '/chess/play', icon: <Play size={16} />, active: p.startsWith('/play') },
    { id: 'lab', label: 'Lab', href: '/chess/lab', icon: <FlaskConical size={16} />, active: p.startsWith('/lab') },
  ];

  const handleNav = (href: string) => {
    if (href.startsWith('/chess')) navigate(href.slice(6) || '/');
    else window.location.href = href;
  };

  return (
    <AppChrome
      currentAppId="chess"
      navItems={navItems}
      onNavigate={handleNav}
      onSaveThemeToSubstrate={async (theme) => {
        const res = await defaultClient.admitTheme(theme);
        return { contentId: res.content_id || res.file_id };
      }}
    >
      <Routes>
        <Route path="/" element={<ChessHomePage />} />
        <Route path="/players/:name" element={<PlayerDetailView />} />
        <Route path="/games/:idHex" element={<GameDetailView />} />
        <Route path="/games" element={<ChessHomePage />} />
        <Route path="/play" element={<PlayView />} />
        <Route path="/lab/*" element={<LabView />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppChrome>
  );
}
