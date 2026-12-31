import { useState } from 'react';
import { Compass, Gamepad2, GitMerge, RefreshCw, SearchCheck, Sparkles, Swords } from 'lucide-react';
import { arenaApi, useResource, type ArenaCombineResponse, type ArenaEntityRef, type ArenaMode, type ArenaVerifyResponse } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, SheetCard, StateFrame } from '@laplace/ui';

type Tab = 'highway_race' | 'graphle' | 'provenance_detective' | 'combine' | 'blind_matchup';

export function ArenaGamesPage() {
  const [tab, setTab] = useState<Tab>('highway_race');
  const [seedNonce, setSeedNonce] = useState(0);

  // Highway Race
  const [currentNode, setCurrentNode] = useState<ArenaEntityRef | null>(null);
  const [trail, setTrail] = useState<string[]>([]);
  const [raceStatus, setRaceStatus] = useState<string | null>(null);

  // Graphle / Detective verify
  const [guess, setGuess] = useState('');
  const [verifyRes, setVerifyRes] = useState<ArenaVerifyResponse | null>(null);
  const [busy, setBusy] = useState(false);

  // Craft (COMBINE)
  const [craftA, setCraftA] = useState('water');
  const [craftB, setCraftB] = useState('lightning');
  const [craftRes, setCraftRes] = useState<ArenaCombineResponse | null>(null);
  const [craftErr, setCraftErr] = useState<string | null>(null);

  const challengeMode: ArenaMode | null =
    tab === 'highway_race' || tab === 'graphle' || tab === 'provenance_detective' ? tab : null;

  const challenge = useResource({
    key: `arena:challenge:${challengeMode ?? 'none'}:${seedNonce}`,
    enabled: challengeMode !== null,
    read: (s) => arenaApi.challenge(challengeMode!, undefined, { signal: s }),
  });

  function resetRound(nextTab?: Tab) {
    if (nextTab) setTab(nextTab);
    setCurrentNode(null);
    setTrail([]);
    setRaceStatus(null);
    setGuess('');
    setVerifyRes(null);
    setSeedNonce((n) => n + 1);
  }

  async function takeHop(nextId: string) {
    const start = currentNode ?? challenge.data?.start;
    const target = challenge.data?.target;
    if (!start || !target || busy) return;
    setBusy(true);
    try {
      const res = await arenaApi.highwayStep({
        current_id: start.id,
        next_id: nextId,
        target_id: target.id,
        step_count: trail.length + 1,
      });
      if (res.next_entity) {
        setCurrentNode(res.next_entity);
        setTrail((prev) => [...prev, res.next_entity!.label]);
      }
      setRaceStatus(res.reached_target ? `Reached target in ${res.step_count} hops!` : (res.message ?? `Moved to ${res.next_entity?.label ?? nextId}`));
    } catch (e) {
      setRaceStatus(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function submitGuess(value: string, reveal = false) {
    if (!challengeMode || !challenge.data || busy) return;
    setBusy(true);
    try {
      const res = await arenaApi.verify({ mode: challengeMode, seed: challenge.data.seed, guess: value, reveal });
      setVerifyRes(res);
    } catch (e) {
      setVerifyRes({ correct: false, message: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  }

  async function runCombine() {
    if (!craftA.trim() || !craftB.trim() || busy) return;
    setBusy(true);
    setCraftErr(null);
    try {
      setCraftRes(await arenaApi.combine({ a: craftA.trim(), b: craftB.trim() }));
    } catch (e) {
      setCraftErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const activeNode = currentNode ?? challenge.data?.start ?? null;

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title="Laplace Substrate Arena"
          subtitle="Five live reasoning games backed directly by Merkle DAG highways, 4D S³ geometry, and Glicko-2 consensus"
          icon={<Gamepad2 size={16} />}
          expandable={false}
          actions={
            <>
              <Button size="sm" variant={tab === 'highway_race' ? 'primary' : 'secondary'} icon={<Compass size={13} />} onClick={() => resetRound('highway_race')}>Highway Race</Button>
              <Button size="sm" variant={tab === 'graphle' ? 'primary' : 'secondary'} icon={<Sparkles size={13} />} onClick={() => resetRound('graphle')}>Graphle</Button>
              <Button size="sm" variant={tab === 'provenance_detective' ? 'primary' : 'secondary'} icon={<SearchCheck size={13} />} onClick={() => resetRound('provenance_detective')}>Provenance Detective</Button>
              <Button size="sm" variant={tab === 'combine' ? 'primary' : 'secondary'} icon={<GitMerge size={13} />} onClick={() => setTab('combine')}>Craft (COMBINE)</Button>
              <Button size="sm" variant={tab === 'blind_matchup' ? 'primary' : 'secondary'} icon={<Swords size={13} />} onClick={() => setTab('blind_matchup')}>Blind Matchup</Button>
            </>
          }
        >
          {challengeMode && (
            <StateFrame status={challenge.status} error={challenge.error} onRetry={() => challenge.reload()}>
              {challenge.data && (
                <div>
                  <p>{challenge.data.instructions}</p>
                  <div>
                    <Badge>Seed: {challenge.data.seed}</Badge>{' '}
                    {challenge.data.optimal_hint_hops != null && <Badge tone="accent">Optimal ~{challenge.data.optimal_hint_hops} hops</Badge>}{' '}
                    <Button size="sm" variant="ghost" icon={<RefreshCw size={13} />} onClick={() => resetRound()}>New Challenge</Button>
                  </div>

                  {tab === 'highway_race' && activeNode && challenge.data.target && (
                    <div>
                      <p>
                        <strong>Current:</strong> <Badge tone="accent">{activeNode.label}</Badge>{' '}
                        → <strong>Target:</strong> <Badge tone="confirmed">{challenge.data.target.label}</Badge>{' '}
                        <Badge>Hops: {trail.length}</Badge>
                      </p>
                      {raceStatus && <Badge tone="confirmed">{raceStatus}</Badge>}
                      <DataGrid
                        label="Available neighbor hops"
                        rows={activeNode.neighbors ?? []}
                        rowKey={(n, i) => String(n.id ?? n.id_hex ?? n.target_id ?? i)}
                        columns={[
                          { key: 'label', label: 'Next Entity', render: (n) => <strong>{n.label ?? n.id ?? '—'}</strong> },
                          { key: 'relation', label: 'Relation', render: (n) => <Badge>{n.relation ?? n.type ?? 'link'}</Badge> },
                          { key: 'witnesses', label: 'Witnesses', render: (n) => <code>{n.witnesses ?? 0}</code> },
                          {
                            key: 'hop',
                            label: 'Action',
                            render: (n) => {
                              const nextId = n.id ?? n.id_hex ?? n.target_id ?? '';
                              return (
                                <Button size="sm" variant="primary" disabled={busy || !nextId} onClick={() => void takeHop(nextId)}>
                                  Hop →
                                </Button>
                              );
                            },
                          },
                        ]}
                      />
                    </div>
                  )}

                  {tab === 'graphle' && challenge.data.graphle && (
                    <div>
                      <div>
                        <Badge tone="accent">Pattern: {challenge.data.graphle.redacted_pattern}</Badge>{' '}
                        <Badge>Length {challenge.data.graphle.label_length}</Badge>{' '}
                        <Badge>Quadrant {challenge.data.graphle.quadrant}</Badge>{' '}
                        <Badge>‖r₄‖ {challenge.data.graphle.radius.toFixed(4)}</Badge>{' '}
                        {challenge.data.graphle.highway_banks.map((b) => <Badge key={b} tone="structural">{b}</Badge>)}
                      </div>
                      <DataGrid
                        label="Redacted Graphle neighbor clues"
                        rows={challenge.data.graphle.redacted_neighbors}
                        rowKey={(r, i) => `${r.relation}:${i}`}
                        columns={[
                          { key: 'relation', label: 'Relation', render: (r) => <Badge tone="accent">{r.relation}</Badge> },
                          { key: 'clue', label: 'Redacted Peer', render: (r) => <code>{r.redacted_label}</code> },
                          { key: 'witnesses', label: 'Witnesses', render: (r) => <code>{r.witnesses}</code> },
                        ]}
                      />
                      <div>
                        <Input placeholder="Enter your guess…" value={guess} onChange={(e) => setGuess(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void submitGuess(guess); }} />
                        <Button variant="primary" size="sm" disabled={busy || !guess.trim()} onClick={() => void submitGuess(guess)}>Submit Guess</Button>{' '}
                        <Button variant="ghost" size="sm" disabled={busy} onClick={() => void submitGuess('', true)}>Reveal Answer</Button>
                      </div>
                    </div>
                  )}

                  {tab === 'provenance_detective' && challenge.data.detective && (
                    <div>
                      <p><strong>Claim:</strong> {challenge.data.detective.claim_summary}</p>
                      <div>
                        {challenge.data.detective.candidates.map((c) => (
                          <Button key={c.witness_id} size="sm" variant="secondary" disabled={busy} onClick={() => void submitGuess(c.witness_id)}>
                            {c.label} ({c.kind})
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}

                  {verifyRes && (
                    <div>
                      <Badge tone={verifyRes.correct ? 'confirmed' : 'refuted'}>
                        {verifyRes.correct ? 'Correct!' : 'Not quite'}
                      </Badge>{' '}
                      {verifyRes.target_label && <Badge tone="accent">Answer: {verifyRes.target_label}</Badge>}{' '}
                      {verifyRes.distance_4d != null && <Badge>4D Distance: {verifyRes.distance_4d.toFixed(4)}</Badge>}
                      {verifyRes.message && <p>{verifyRes.message}</p>}
                    </div>
                  )}
                </div>
              )}
            </StateFrame>
          )}

          {tab === 'combine' && (
            <div>
              <div>
                <Input aria-label="Concept A" value={craftA} onChange={(e) => setCraftA(e.target.value)} placeholder="Concept A (e.g. water)" />
                <Input aria-label="Concept B" value={craftB} onChange={(e) => setCraftB(e.target.value)} placeholder="Concept B (e.g. lightning)" />
                <Button variant="primary" size="sm" disabled={busy} onClick={() => void runCombine()}>Combine on 4D Substrate</Button>
              </div>
              {craftErr && <Badge tone="refuted">{craftErr}</Badge>}
              {craftRes && (
                <div>
                  <Badge tone="accent">Novel Merkle ID: {craftRes.novel_merkle_id.slice(0, 16)}…</Badge>{' '}
                  <Badge>4D Distance: {craftRes.distance_4d.toFixed(4)}</Badge>{' '}
                  <Badge>Midpoint ‖r₄‖: {craftRes.midpoint_radius.toFixed(4)}</Badge>
                  {craftRes.synthesis_summary && <p>{craftRes.synthesis_summary}</p>}
                  <DataGrid
                    label="Substrate bridges"
                    rows={craftRes.bridges}
                    rowKey={(b, i) => `${b.bridge_id}:${i}`}
                    columns={[
                      { key: 'bridge', label: 'Bridge Concept', render: (b) => <a href={`/entity/${b.bridge_id}`}><strong>{b.bridge_label}</strong></a> },
                      { key: 'relA', label: 'From A', render: (b) => <Badge>{b.relation_a}</Badge> },
                      { key: 'relB', label: 'To B', render: (b) => <Badge>{b.relation_b}</Badge> },
                      { key: 'witnesses', label: 'Witnesses', render: (b) => <code>{b.witnesses}</code> },
                    ]}
                  />
                </div>
              )}
            </div>
          )}

          {tab === 'blind_matchup' && (
            <div>
              <p>Compare two substrate subjects head-to-head on Glicko-2 consensus, witnesses, and 4D curve geometry.</p>
              <a href="/compare"><Button variant="primary" size="sm">Launch Matchup Arena →</Button></a>
            </div>
          )}
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}
