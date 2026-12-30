import { useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Crown, FlaskConical, Play, Swords } from 'lucide-react';
import { chessApi, defaultClient, useResource } from '@laplace/sdk';
import {
  ActionConfirmDialog,
  AppChrome,
  Badge,
  BentoCell,
  BentoGrid,
  Button,
  DataGrid,
  Input,
  JsonInspector,
  SheetCard,
  StateFrame,
} from '@laplace/ui';
import { ChessBoard } from '@laplace/substrate-controls';
import { LabView, PlayView } from './ChessLabAndPlay.js';

function PlayersView() {
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const players = useResource({
    key: `chess:players:${query}`,
    read: (s) => chessApi.searchPlayers(query, 50, 0, { signal: s }),
    isEmpty: (d) => (d.players?.length ?? 0) === 0,
  });

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title="Chess Players & FIDE Directory"
          subtitle="Search by PGN spelling or surname · Opens full Player Character Sheet"
          coverage={
            players.data
              ? { loaded: players.data.players.length, total: players.data.total ?? null, truncated: Boolean(players.data.truncated) }
              : null
          }
        >
          <Input
            type="search"
            placeholder="Search player name (e.g. Carlsen, Kasparov, Fischer)…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setQuery(draft.trim());
            }}
          />
          <Button variant="primary" size="sm" onClick={() => setQuery(draft.trim())}>
            Search Players
          </Button>
          <StateFrame status={players.status} error={players.error} emptyMessage="No players matched." onRetry={() => players.reload()}>
            <DataGrid
              label="Chess players"
              rows={players.data?.players ?? []}
              rowKey={(r) => r.name}
              columns={[
                {
                  key: 'name',
                  label: 'Player',
                  sortable: true,
                  sortValue: (r) => r.name,
                  render: (r) => <Link to={`/players/${encodeURIComponent(r.name)}`}>{r.name}</Link>,
                },
                { key: 'title', label: 'Title', render: (r) => (r.title ? <Badge tone="accent">{r.title}</Badge> : '—') },
                { key: 'rating', label: 'Rating', sortable: true, sortValue: (r) => r.rating ?? 0, render: (r) => r.rating ?? '—' },
                { key: 'games', label: 'Games', sortable: true, sortValue: (r) => r.games, render: (r) => r.games.toLocaleString() },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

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
  const game = useResource({
    key: `chess:game:${idHex}`,
    enabled: idHex.length > 0,
    read: (s) => chessApi.game(idHex, { signal: s }),
  });

  const plies = game.data?.plies ?? [];
  const fen = plies[Math.min(ply, Math.max(0, plies.length - 1))]?.fen ?? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  return (
    <BentoGrid>
      <BentoCell span={7}>
        <SheetCard
          title={game.data ? `${game.data.white} vs ${game.data.black}` : 'Chess Game'}
          subtitle={game.data ? `${game.data.result ?? '*'} · ${game.data.event ?? 'Recorded game'}` : ''}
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
              <Button size="sm" variant="secondary" disabled={ply <= 0} onClick={() => setPly(0)}>
                Start
              </Button>{' '}
              <Button size="sm" variant="secondary" disabled={ply <= 0} onClick={() => setPly((p) => Math.max(0, p - 1))}>
                Prev
              </Button>{' '}
              <Badge>
                Ply {ply}/{plies.length}
              </Badge>{' '}
              <Button
                size="sm"
                variant="secondary"
                disabled={ply >= plies.length - 1}
                onClick={() => setPly((p) => Math.min(plies.length - 1, p + 1))}
              >
                Next
              </Button>
            </div>
          </StateFrame>
        </SheetCard>
      </BentoCell>
      <BentoCell span={5}>
        <SheetCard title="SAN Moves & Headers (CHESS-1)">
          <StateFrame status={game.status} error={game.error}>
            <div>
              {plies.map((m, idx) => (
                <Button key={idx} size="sm" variant={idx === ply ? 'primary' : 'ghost'} onClick={() => setPly(idx)}>
                  {m.white_moved ? `${Math.ceil((idx + 1) / 2)}. ` : ''}
                  {m.san}
                </Button>
              ))}
            </div>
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
        <Route path="/" element={<PlayersView />} />
        <Route path="/players/:name" element={<PlayerDetailView />} />
        <Route path="/games/:idHex" element={<GameDetailView />} />
        <Route path="/games" element={<PlayersView />} />
        <Route path="/play" element={<PlayView />} />
        <Route path="/lab/*" element={<LabView />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppChrome>
  );
}
