import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Compass, MessageSquare, Send, Square, Sparkles } from 'lucide-react';
import { chatApi, useResource, type ChatPerformance, type ForwardPassProof, type ForwardTraceStep } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, Select, SheetCard, StateFrame } from '@laplace/ui';
import { ForwardPassProofCard } from './ForwardPassProofCard.js';
import styles from './Pages.module.css';

interface Turn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  streaming?: boolean;
  error?: string;
  proof?: ForwardPassProof;
  performance?: ChatPerformance;
}

export function AskPage() {
  const [params] = useSearchParams();
  const subjectId = params.get('subject') ?? undefined;
  const [mode, setMode] = useState<'chat' | 'trace'>('chat');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [firmware, setFirmware] = useState('program');
  const [envelope, setEnvelope] = useState('standard');
  const [session, setSession] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedProofIdx, setSelectedProofIdx] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // PostgreSQL Reasoning Walk state
  const [walkPrompt, setWalkPrompt] = useState('How does lightning work?');
  const [walkSteps, setWalkSteps] = useState('32');
  const [walkDepth, setWalkDepth] = useState('4');
  const [walkBeam, setWalkBeam] = useState('8');
  const [walkTrace, setWalkTrace] = useState<ForwardTraceStep[]>([]);
  const [walkBusy, setWalkBusy] = useState(false);
  const [walkErr, setWalkErr] = useState<string | null>(null);

  const firmwares = useResource({
    key: 'ask:firmwares',
    read: (s) => chatApi.listFirmwares({ signal: s }),
  });

  const fwList = firmwares.data?.data ?? firmwares.data?.firmwares ?? [];

  async function send() {
    const prompt = input.trim();
    if (!prompt || busy) return;
    setInput('');
    setBusy(true);
    const userId = `u-${Date.now()}`;
    const assistantId = `a-${Date.now()}`;
    setTurns((prev) => {
      const next: Turn[] = [...prev, { id: userId, role: 'user', content: prompt }, { id: assistantId, role: 'assistant', content: '', streaming: true }];
      setSelectedProofIdx(next.length - 1);
      return next;
    });

    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;

    try {
      for await (const chunk of chatApi.streamComplete(
        { messages: [{ role: 'user', content: prompt }], firmware, envelope, session, subject_id: subjectId },
        { signal: ac.signal, onSession: setSession },
      )) {
        const text = chunk.choices?.[0]?.delta?.content ?? '';
        const lap = chunk.laplace;
        setTurns((prev) =>
          prev.map((t) => {
            if (t.id !== assistantId) return t;
            const nextProof: ForwardPassProof | undefined = lap?.forward_proof
              ? {
                  ...lap.forward_proof,
                  firmware: lap.forward_proof.firmware ?? firmware,
                  envelope: lap.forward_proof.envelope ?? envelope,
                  top_salience: lap.forward_proof.top_salience ?? lap.top_salience,
                  work: lap.forward_proof.work ?? lap.work,
                  witness_shares: lap.forward_proof.witness_shares ?? lap.witness_shares,
                }
              : t.proof;
            return {
              ...t,
              content: t.content + text,
              proof: nextProof,
              performance: lap?.performance ?? t.performance,
            };
          }),
        );
      }
      setTurns((prev) => prev.map((t) => (t.id === assistantId ? { ...t, streaming: false } : t)));
    } catch (e) {
      const msg = e instanceof DOMException && e.name === 'AbortError' ? 'Interrupted.' : e instanceof Error ? e.message : String(e);
      setTurns((prev) => prev.map((t) => (t.id === assistantId ? { ...t, streaming: false, error: msg } : t)));
    } finally {
      setBusy(false);
    }
  }

  async function runWalk() {
    if (!walkPrompt.trim() || walkBusy) return;
    setWalkBusy(true);
    setWalkErr(null);
    try {
      const res = await chatApi.explainReport({
        prompt: walkPrompt.trim(),
        steps: Number(walkSteps) || 32,
        depth: Number(walkDepth) || 4,
        beam: Number(walkBeam) || 8,
      });
      setWalkTrace(res.trace ?? []);
    } catch (e) {
      setWalkErr(e instanceof Error ? e.message : String(e));
    } finally {
      setWalkBusy(false);
    }
  }

  const activeProofTurn =
    (selectedProofIdx != null ? turns[selectedProofIdx] : null) ??
    [...turns].reverse().find((t) => t.role === 'assistant' && t.proof) ??
    null;

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <div className={styles.rowBar}>
          <Button size="sm" variant={mode === 'chat' ? 'primary' : 'secondary'} icon={<MessageSquare size={14} />} onClick={() => setMode('chat')}>
            Grounded Chat &amp; Proof
          </Button>
          <Button size="sm" variant={mode === 'trace' ? 'primary' : 'secondary'} icon={<Compass size={14} />} onClick={() => setMode('trace')}>
            PostgreSQL Reasoning Walk
          </Button>
          {session && <Badge tone="accent">Session {session.slice(0, 12)}</Badge>}
          {subjectId && <Link to={`/entity/${subjectId}`}><Badge tone="structural">Subject: {subjectId.slice(0, 12)}…</Badge></Link>}
        </div>
      </BentoCell>

      {mode === 'chat' ? (
        <>
          <BentoCell span={7}>
            <div className={styles.askColumn}>
              <div className={styles.rowBar}>
                <Select aria-label="Personality firmware" value={firmware} onChange={(e) => setFirmware(e.target.value)}>
                  <option value="program">Firmware: program (default)</option>
                  {fwList.map((fw) => (
                    <option key={fw.id || fw.name} value={fw.name || fw.id}>{fw.name || fw.id}</option>
                  ))}
                </Select>
                <Select aria-label="Compute envelope" value={envelope} onChange={(e) => setEnvelope(e.target.value)}>
                  <option value="standard">Envelope: standard</option>
                  <option value="fast">Envelope: fast</option>
                  <option value="deep">Envelope: deep</option>
                </Select>
                {session && (
                  <Button size="sm" variant="ghost" onClick={() => { setSession(null); setTurns([]); setSelectedProofIdx(null); }}>
                    New Session
                  </Button>
                )}
              </div>

              <div className={styles.askMessages}>
                {turns.length === 0 && (
                  <div className={styles.bubble}>
                    <strong><Sparkles size={14} /> Grounded Substrate Forward Pass</strong>
                    <p>Ask any question. Laplace resolves your prompt into BLAKE3 handles, runs indexed probes over trajectories and Glicko-2 standings, streams the grounded reply, and emits the exact Forward-Pass Proof &amp; Gödel OODA receipt.</p>
                  </div>
                )}
                {turns.map((t, idx) => (
                  <div
                    key={t.id}
                    className={`${styles.bubble} ${t.role === 'user' ? styles.bubbleUser : ''}`}
                    onClick={() => t.proof && setSelectedProofIdx(idx)}
                  >
                    <div className={styles.rowBar}>
                      <strong>{t.role === 'user' ? 'You' : 'Laplace'}</strong>
                      {t.streaming && <Badge tone="accent">Streaming…</Badge>}
                      {t.proof?.disposition && <Badge tone="confirmed">{t.proof.disposition}</Badge>}
                      {t.error && <Badge tone="refuted">{t.error}</Badge>}
                    </div>
                    <div>{t.content || (t.streaming ? 'Computing forward pass…' : '(Abstained — empty emission)')}</div>
                  </div>
                ))}
              </div>

              <div className={styles.composer}>
                <Input
                  placeholder="Ask Laplace a grounded question…"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                />
                {busy ? (
                  <Button variant="danger" icon={<Square size={14} />} onClick={() => abortRef.current?.abort()}>Stop</Button>
                ) : (
                  <Button variant="primary" icon={<Send size={14} />} disabled={!input.trim()} onClick={() => void send()}>Send</Button>
                )}
              </div>
            </div>
          </BentoCell>

          <BentoCell span={5}>
            {activeProofTurn?.proof ? (
              <ForwardPassProofCard proof={activeProofTurn.proof} performance={activeProofTurn.performance} />
            ) : (
              <SheetCard title="Forward-Pass Proof & Receipt" subtitle="Select any assistant turn to inspect its exact Engine receipt">
                <p>Send a prompt to inspect live salience, DB probes, OODA rounds, witness attribution shares, and emitted trace steps.</p>
              </SheetCard>
            )}
          </BentoCell>
        </>
      ) : (
        <BentoCell span={12}>
          <SheetCard title="PostgreSQL Reasoning Walk (/v1/explain/report)" subtitle="Inspect every route and emission step across trajectories and attested relations" icon={<Compass size={16} />}>
            <div className={styles.rowBar}>
              <Input aria-label="Walk prompt" value={walkPrompt} onChange={(e) => setWalkPrompt(e.target.value)} placeholder="Prompt to trace…" />
              <Input aria-label="Steps" type="number" value={walkSteps} onChange={(e) => setWalkSteps(e.target.value)} />
              <Input aria-label="Depth" type="number" value={walkDepth} onChange={(e) => setWalkDepth(e.target.value)} />
              <Input aria-label="Beam" type="number" value={walkBeam} onChange={(e) => setWalkBeam(e.target.value)} />
              <Button variant="primary" disabled={walkBusy || !walkPrompt.trim()} onClick={() => void runWalk()}>
                {walkBusy ? 'Tracing…' : 'Run Trace'}
              </Button>
            </div>
            <StateFrame status={walkBusy ? 'loading' : walkErr ? 'error' : 'ready'} error={walkErr ? new Error(walkErr) : null}>
              {walkTrace.length > 0 && (
                <DataGrid
                  label="PostgreSQL reasoning trace"
                  rows={walkTrace}
                  rowKey={(s, i) => `${s.step}:${s.event}:${i}`}
                  columns={[
                    { key: 'step', label: 'Step', render: (s) => <code>#{s.step}</code> },
                    { key: 'event', label: 'Event', render: (s) => <Badge tone={s.event === 'emit' ? 'confirmed' : 'neutral'}>{s.event}</Badge> },
                    {
                      key: 'entity',
                      label: 'Entity',
                      render: (s) =>
                        s.entity_id_hex && /^[0-9a-f]{32}$/i.test(s.entity_id_hex) ? (
                          <Link to={`/entity/${s.entity_id_hex}`}>{s.entity || s.entity_id_hex.slice(0, 12)}</Link>
                        ) : (
                          <span>{s.entity ?? '—'}</span>
                        ),
                    },
                    { key: 'relation', label: 'Support Relation', render: (s) => <span>{s.support_relation ?? 'sequence'}</span> },
                    { key: 'cands', label: 'Candidates', render: (s) => <code>{(s.candidate_count ?? 0).toLocaleString()}</code> },
                    { key: 'rating', label: 'Standing', render: (s) => <code>{s.support_rating != null ? `${Math.round(s.support_rating)}${s.support_rd != null ? ` ±${Math.round(s.support_rd)}` : ''}` : '—'}</code> },
                  ]}
                />
              )}
            </StateFrame>
          </SheetCard>
        </BentoCell>
      )}
    </BentoGrid>
  );
}
