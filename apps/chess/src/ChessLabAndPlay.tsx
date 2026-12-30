import { useState } from 'react';
import { chessApi, useResource, useTrailStore } from '@laplace/sdk';
import {
  ActionConfirmDialog,
  BentoCell,
  BentoGrid,
  Button,
  Input,
  JsonInspector,
  Select,
  SheetCard,
  StateFrame,
} from '@laplace/ui';
import { ChessBoard } from '@laplace/substrate-controls';

export function PlayView() {
  const [session, setSession] = useState<{ id: string; fen: string; moves: string[] } | null>(null);
  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [status, setStatus] = useState('Start a game to play against Laplace.');
  const [busy, setBusy] = useState(false);

  async function start() {
    setBusy(true);
    try {
      const res = await chessApi.startPlay({ color: 'white' });
      setSession({ id: res.session_id, fen: res.fen, moves: [] });
      setStatus('Your move as White.');
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function onSquare(sq: string) {
    if (!session || busy) return;
    if (!selectedSq) {
      setSelectedSq(sq);
      return;
    }
    const uci = `${selectedSq}${sq}`;
    setSelectedSq(null);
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
          <ChessBoard
            fen={session?.fen ?? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'}
            selectedSquare={selectedSq}
            onSquareClick={(sq) => void onSquare(sq)}
          />
        </SheetCard>
      </BentoCell>
      <BentoCell span={5}>
        <SheetCard title="Move List (SAN)">
          <div>{(session?.moves ?? []).join(' ') || 'No moves played yet.'}</div>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

/** Task-centered Chess Lab preserving drafts across lookups and showing truthful write labels (#2164, #2166). */
export function LabView() {
  const saved = useTrailStore((s) => s.getDraft('chess:lab'));
  const saveDraft = useTrailStore((s) => s.saveDraft);
  const [source, setSource] = useState(String(saved?.source ?? 'chesscom'));
  const [username, setUsername] = useState(String(saved?.username ?? ''));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const jobs = useResource({ key: 'chess:lab:jobs', read: (s) => chessApi.labJobs({ signal: s }) });
  const lichess = useResource({ key: 'chess:lichess:ctrl', read: (s) => chessApi.lichessControl({ signal: s }) });

  return (
    <BentoGrid>
      <BentoCell span={6}>
        <SheetCard title="Import Player Games (Write Operation)" subtitle="Preserves your draft across navigation (#2164, #2166)">
          <Select
            aria-label="Provider"
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              saveDraft('chess:lab', { source: e.target.value, username });
            }}
          >
            <option value="chesscom">Chess.com</option>
            <option value="lichess">Lichess</option>
            <option value="fide">FIDE ID</option>
          </Select>
          <Input
            placeholder="Provider handle or FIDE ID…"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              saveDraft('chess:lab', { source, username: e.target.value });
            }}
          />
          <Button variant="primary" size="sm" disabled={!username.trim()} onClick={() => setConfirmOpen(true)}>
            Start Archive Import (Writes to Substrate)
          </Button>
          {result && <p>{result}</p>}
          <ActionConfirmDialog
            open={confirmOpen}
            title={`Import ${source} archive for "${username}"?`}
            summary="Fetches remote PGN games and writes admitted games into the shared substrate."
            effects={[`Provider: ${source}`, `Handle: ${username}`]}
            confirmLabel="Start Import"
            onCancel={() => setConfirmOpen(false)}
            onConfirm={() => {
              setConfirmOpen(false);
              void chessApi
                .labStart({ kind: 'ingest_player_games', source, username: username.trim() })
                .then((r) => {
                  setResult(`Started: ${JSON.stringify(r)}`);
                  jobs.reload();
                })
                .catch((e) => setResult(e instanceof Error ? e.message : String(e)));
            }}
          />
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard title="Lab Jobs & Lichess Routing">
          <StateFrame status={jobs.status} error={jobs.error} onRetry={() => jobs.reload()}>
            <JsonInspector data={{ jobs: jobs.data?.jobs ?? [], lichess: lichess.data }} label="Lab jobs & Lichess" />
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}
