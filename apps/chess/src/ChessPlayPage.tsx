import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bot, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, FlipVertical2, RefreshCw, Sparkles, Swords } from 'lucide-react';
import { chessApi, type LegalMoveScore, type PositionEval } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, SheetCard, Switch } from '@laplace/ui';
import { ChessBoard, parseFenBoard, whiteToMove } from '@laplace/substrate-controls';
import { ChessPlaySidePanel } from './ChessPlaySidePanel.js';
import styles from './ChessPages.module.css';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const MATE_CP = 20_000;
const PLAY_STORAGE_KEY = 'laplace.chess.play.v1';

interface PositionSnapshot {
  fen: string;
  status: string;
  lastMove: string | null;
  label?: string;
}

function loadSavedPlay(): { positions: PositionSnapshot[]; sessionId: string | null; flip: boolean } | null {
  try {
    const raw = localStorage.getItem(PLAY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { positions?: PositionSnapshot[]; sessionId?: string | null; flip?: boolean };
    if (Array.isArray(parsed.positions) && parsed.positions.length > 0 && typeof parsed.positions[0]?.fen === 'string') {
      return { positions: parsed.positions, sessionId: parsed.sessionId ?? null, flip: Boolean(parsed.flip) };
    }
  } catch { /* ignore storage errors */ }
  return null;
}

function whiteCpToFraction(whiteCp: number): number {
  if (whiteCp >= MATE_CP) return 1;
  if (whiteCp <= -MATE_CP) return 0;
  return 1 / (1 + Math.exp(-whiteCp / 400));
}

function formatEval(whiteCp: number): { lead: string; detail: string } {
  if (whiteCp >= MATE_CP) return { lead: '#M', detail: 'White winning' };
  if (whiteCp <= -MATE_CP) return { lead: '#M', detail: 'Black winning' };
  const pawns = whiteCp / 100;
  if (Math.abs(pawns) < 0.05) return { lead: '0.0', detail: 'Even' };
  const sign = pawns > 0 ? '+' : '';
  return { lead: `${sign}${pawns.toFixed(1)}`, detail: `${sign}${pawns.toFixed(2)} pawns (white view)` };
}

export function ChessPlayPage() {
  const restored = useMemo(() => loadSavedPlay(), []);
  const [positions, setPositions] = useState<PositionSnapshot[]>(() => restored?.positions ?? [{ fen: START_FEN, status: 'ongoing', lastMove: null }]);
  const [viewPly, setViewPly] = useState(() => Math.max(0, (restored?.positions.length ?? 1) - 1));
  const [sessionId, setSessionId] = useState<string | null>(() => restored?.sessionId ?? null);
  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [legal, setLegal] = useState<LegalMoveScore[]>([]);
  const [inCheck, setInCheck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);
  const [flip, setFlip] = useState(() => restored?.flip ?? false);

  useEffect(() => {
    try {
      localStorage.setItem(PLAY_STORAGE_KEY, JSON.stringify({ positions, sessionId, flip }));
    } catch { /* quota */ }
  }, [positions, sessionId, flip]);
  const [autoReply, setAutoReply] = useState(true);
  const [evalMode, setEvalMode] = useState(false);
  const [searchDepth, setSearchDepth] = useState(4);
  const [useSubstrate, setUseSubstrate] = useState(true);
  const [recordToSubstrate, setRecordToSubstrate] = useState(true);
  const [posEval, setPosEval] = useState<(PositionEval & { fen: string }) | null>(null);
  const [searchInfo, setSearchInfo] = useState<{ scoreCp: number; depth: number; nodes: number; pv: string[]; pick: string | null } | null>(null);
  const [motifs, setMotifs] = useState<string[]>([]);
  const [resumeNote, setResumeNote] = useState<string | null>(() => (restored ? `Resumed · ${restored.positions.length - 1} plies` : null));
  const [canRetryRecord, setCanRetryRecord] = useState(false);

  useEffect(() => {
    const sid = restored?.sessionId;
    if (!sid) return;
    let active = true;
    void chessApi
      .playSession(sid)
      .then((retained) => {
        if (!active || !Array.isArray(retained.positionFens) || retained.positionFens.length === 0) return;
        const finalStatus = retained.state === 'ongoing' ? 'ongoing'
          : retained.result === '1-0' ? 'white wins' : retained.result === '0-1' ? 'black wins' : 'draw';
        const snaps: PositionSnapshot[] = retained.positionFens.map((f, idx) => ({
          fen: f,
          status: idx === retained.moves.length ? finalStatus : 'ongoing',
          lastMove: idx > 0 ? (retained.moves[idx - 1] ?? null) : null,
          label: idx > 0 ? (retained.moves[idx - 1] ?? undefined) : undefined,
        }));
        setPositions(snaps);
        setViewPly(snaps.length - 1);
        setCanRetryRecord(Boolean(retained.canRetryRecording));
        setResumeNote(`Server session resumed · ${retained.moves.length} plies (${retained.state})`);
      })
      .catch(() => { /* fallback to localStorage snapshot */ });
    return () => { active = false; };
  }, [restored]);

  const livePly = positions.length - 1;
  const reviewing = viewPly < livePly;
  const snap = positions[viewPly] ?? positions[0]!;
  const live = positions[livePly] ?? positions[0]!;
  const fen = snap.fen;
  const status = snap.status;
  const over = status !== 'ongoing';

  useEffect(() => {
    let active = true;
    void chessApi
      .legalMoves(fen)
      .then((res) => {
        if (!active) return;
        setLegal(res.moves ?? []);
        setInCheck(Boolean(res.inCheck));
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : String(e));
      });
    return () => { active = false; };
  }, [fen]);

  useEffect(() => {
    if (over) {
      const cp = status === 'white wins' ? MATE_CP : status === 'black wins' ? -MATE_CP : 0;
      setPosEval({ fen, whiteScoreCp: cp, depth: 0, nodes: 0, terminal: true, status });
      return;
    }
    let active = true;
    const t = setTimeout(() => {
      void chessApi
        .evalPosition(fen, searchDepth, useSubstrate)
        .then((res) => {
          if (active) setPosEval({ ...res, fen });
        })
        .catch(() => {});
    }, 140);
    return () => { active = false; clearTimeout(t); };
  }, [fen, searchDepth, useSubstrate, over, status]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') setViewPly((p) => Math.max(0, p - 1));
      else if (e.key === 'ArrowRight') setViewPly((p) => Math.min(livePly, p + 1));
      else if (e.key === 'Home') setViewPly(0);
      else if (e.key === 'End') setViewPly(livePly);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [livePly]);

  const ensureSession = useCallback(async () => {
    if (sessionId) return sessionId;
    const started = await chessApi.startPlay({ record: recordToSubstrate });
    const sid = started.sessionId ?? started.session_id ?? null;
    if (sid) setSessionId(sid);
    return sid;
  }, [sessionId, recordToSubstrate]);

  const botMove = useCallback(
    async (targetFen: string, sidOverride?: string | null) => {
      setBusy(true);
      try {
        const sid = sidOverride ?? (await ensureSession());
        if (!sid) throw new Error('Play session could not be initialized.');
        const r = await chessApi.playBestMove(sid, targetFen, searchDepth, useSubstrate);
        if (r.uci) {
          setPositions((prev) => {
            const next = [...prev, { fen: r.fen, status: r.status, lastMove: r.uci, label: r.uci ?? undefined }];
            setViewPly(next.length - 1);
            return next;
          });
        }
        setSearchInfo({ scoreCp: r.scoreCp, depth: r.depth, nodes: r.nodes, pv: r.pv ?? [], pick: r.uci });
        setMotifs(r.motifs ?? []);
        setErr(null);
      } catch (e) {
        setErr(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    },
    [ensureSession, searchDepth, useSubstrate],
  );

  const applyUci = useCallback(
    async (uci: string) => {
      if (reviewing) { setErr('Return to the latest ply to play a move.'); return; }
      setBusy(true);
      setSelectedSq(null);
      try {
        const sid = await ensureSession();
        if (!sid) throw new Error('Play session could not be initialized.');
        const r = await chessApi.playMove(sid, live.fen, uci);
        if (!r.legal) {
          setErr(inCheck ? `Illegal while in check: ${uci}` : `Illegal move: ${uci}`);
          return;
        }
        setPositions((prev) => {
          const next = [...prev, { fen: r.fen, status: r.status, lastMove: uci, label: uci }];
          setViewPly(next.length - 1);
          return next;
        });
        setMotifs(r.motifs ?? []);
        setErr(null);
        if (!r.terminal && autoReply) await botMove(r.fen, sid);
      } catch (e) {
        setErr(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    },
    [reviewing, ensureSession, live.fen, inCheck, autoReply, botMove],
  );

  const attemptMove = useCallback(
    (from: string, to: string) => {
      if (busy || reviewing || over || from === to) return;
      const cands = legal.filter((m) => m.uci.slice(0, 4) === from + to);
      if (cands.length > 1 && cands.some((m) => m.uci.length === 5)) { setPromo({ from, to }); return; }
      const chosen = cands[0]?.uci;
      if (chosen) void applyUci(chosen);
      else setSelectedSq(null);
    },
    [busy, reviewing, over, legal, applyUci],
  );

  const handleSquareClick = (sq: string) => {
    if (busy || reviewing || over) return;
    if (selectedSq && selectedSq !== sq) {
      if (legal.some((m) => m.uci.slice(0, 4) === selectedSq + sq)) { attemptMove(selectedSq, sq); return; }
    }
    const board = parseFenBoard(fen);
    const f = 'abcdefgh'.indexOf(sq[0] ?? '');
    const r = 8 - Number(sq[1]);
    const piece = board[r]?.[f] ?? null;
    const isMine = Boolean(piece) && (whiteToMove(fen) ? piece === piece!.toUpperCase() : piece === piece!.toLowerCase());
    setSelectedSq(isMine && selectedSq !== sq ? sq : null);
  };

  async function startNewGame() {
    setBusy(true);
    setErr(null);
    try {
      const fresh = await chessApi.newBoard();
      const started = await chessApi.startPlay({ record: recordToSubstrate });
      setSessionId(started.sessionId ?? started.session_id ?? null);
      setPositions([{ fen: fresh.fen || START_FEN, status: 'ongoing', lastMove: null }]);
      setViewPly(0);
      setSelectedSq(null);
      setPromo(null);
      setSearchInfo(null);
      setMotifs([]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const legalTargets = useMemo(() => {
    if (!selectedSq || reviewing || over) return [];
    return legal.filter((m) => m.uci.slice(0, 2) === selectedSq).map((m) => m.uci.slice(2, 4));
  }, [selectedSq, legal, reviewing, over]);

  const topMoves = useMemo(() => [...legal].sort((a, b) => (b.effMu ?? 0) - (a.effMu ?? 0)).slice(0, 10), [legal]);
  const whiteCp = posEval?.whiteScoreCp ?? 0;
  const evalFmt = formatEval(whiteCp);
  const sideToMove = whiteToMove(fen) ? 'White' : 'Black';
  const checkedKing = !over && inCheck ? (whiteToMove(fen) ? 'K' : 'k') : null;
  const matedKing = status === 'white wins' ? 'k' : status === 'black wins' ? 'K' : null;

  return (
    <BentoGrid>
      <BentoCell span={7}>
        <SheetCard
          title="Play vs Laplace"
          subtitle={
            busy
              ? 'Engine thinking…'
              : reviewing
                ? `Reviewing ply ${viewPly} of ${livePly}`
                : over
                  ? `Game over · ${status}`
                  : `${sideToMove} to move${inCheck ? ' · Check!' : ''} · Drag or click pieces · Right-click for arrows`
          }
          icon={<Swords size={16} />}
          actions={
            <>
              <Button size="sm" variant="primary" icon={<RefreshCw size={13} />} disabled={busy} onClick={() => void startNewGame()}>New Game</Button>
              <Button size="sm" variant="secondary" icon={<Bot size={13} />} disabled={busy || over || reviewing} onClick={() => void botMove(live.fen)}>Bot Move</Button>
              <Button size="sm" variant="ghost" icon={<FlipVertical2 size={13} />} onClick={() => setFlip((v) => !v)}>Flip</Button>
            </>
          }
        >
          <div className={styles.playBoardCol}>
            <ChessBoard
              fen={fen}
              flipped={flip}
              selectedSquare={selectedSq}
              legalTargets={legalTargets}
              lastMove={snap.lastMove}
              hintMove={!evalMode && !reviewing ? (searchInfo?.pick ?? searchInfo?.pv?.[0] ?? null) : null}
              checkedKing={checkedKing}
              matedKing={matedKing}
              evalFrac={whiteCpToFraction(whiteCp)}
              evalLabel={evalFmt.lead}
              evalDetail={evalFmt.detail}
              readOnly={busy || reviewing || over}
              onSquareClick={handleSquareClick}
              onMoveAttempt={attemptMove}
            />

            {promo && (
              <div className={styles.promoBar} role="dialog" aria-label="Promote pawn">
                <strong>Promote pawn to:</strong>
                {(['q', 'r', 'b', 'n'] as const).map((p) => (
                  <Button key={p} size="sm" variant="primary" onClick={() => { const t = promo; setPromo(null); void applyUci(`${t.from}${t.to}${p}`); }}>
                    {p.toUpperCase()}
                  </Button>
                ))}
                <Button size="sm" variant="ghost" onClick={() => setPromo(null)}>Cancel</Button>
              </div>
            )}

            <div className={styles.navBar}>
              <Button size="sm" variant="secondary" icon={<ChevronFirst size={14} />} disabled={viewPly <= 0} onClick={() => setViewPly(0)} aria-label="Start" />
              <Button size="sm" variant="secondary" icon={<ChevronLeft size={14} />} disabled={viewPly <= 0} onClick={() => setViewPly((p) => Math.max(0, p - 1))} aria-label="Previous" />
              <Badge>Ply {viewPly} / {livePly}</Badge>
              <Button size="sm" variant="secondary" icon={<ChevronRight size={14} />} disabled={viewPly >= livePly} onClick={() => setViewPly((p) => Math.min(livePly, p + 1))} aria-label="Next" />
              <Button size="sm" variant="secondary" icon={<ChevronLast size={14} />} disabled={viewPly >= livePly} onClick={() => setViewPly(livePly)} aria-label="Latest" />
              <Switch checked={autoReply} onChange={setAutoReply} label="Auto-reply" />
              <Switch checked={evalMode} onChange={setEvalMode} label="Hide hints" />
            </div>

            {err && <Badge tone="refuted">{err}</Badge>}
            {resumeNote && (
              <div className={styles.actions}>
                <Badge tone="structural">{resumeNote}</Badge>
                {canRetryRecord && sessionId && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => {
                      setBusy(true);
                      void chessApi
                        .retryPlayRecording(sessionId)
                        .then(() => { setCanRetryRecord(false); setResumeNote('Game recording retried and submitted.'); })
                        .catch((e) => setErr(e instanceof Error ? e.message : String(e)))
                        .finally(() => setBusy(false));
                    }}
                  >
                    Retry Substrate Recording
                  </Button>
                )}
              </div>
            )}
            {motifs.length > 0 && (
              <div className={styles.actions}>
                {motifs.map((m) => <Badge key={m} tone="accent"><Sparkles size={11} /> {m}</Badge>)}
              </div>
            )}
          </div>
        </SheetCard>
      </BentoCell>

      <BentoCell span={5}>
        <ChessPlaySidePanel
          fen={fen}
          positions={positions}
          viewPly={viewPly}
          onSelectPly={setViewPly}
          topMoves={topMoves}
          disabled={busy || reviewing || over}
          onPlayUci={(u) => void applyUci(u)}
          searchDepth={searchDepth}
          onSearchDepth={setSearchDepth}
          useSubstrate={useSubstrate}
          onUseSubstrate={setUseSubstrate}
          recordToSubstrate={recordToSubstrate}
          onRecordToSubstrate={(v) => { setRecordToSubstrate(v); setSessionId(null); }}
          searchInfo={searchInfo}
        />
      </BentoCell>
    </BentoGrid>
  );
}
