import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, Shuffle, Trash2, Trophy, Users } from 'lucide-react';
import { arenaApi, useResource, type CompetitionSession } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, Select, SheetCard, StateFrame, TextArea } from '@laplace/ui';
import { ArenaBracketView } from './ArenaBracketView.js';
import styles from './ArenaEvents.module.css';

export function ArenaEventsListPage() {
  const navigate = useNavigate();
  const [offset, setOffset] = useState(0);
  const [title, setTitle] = useState('');
  const [format, setFormat] = useState('single_elimination');
  const [sessionId, setSessionId] = useState('');
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [sessionsLoaded, setSessionsLoaded] = useState<CompetitionSession[]>([]);
  const [sessionsOffset, setSessionsOffset] = useState(0);
  const [sessionsHasMore, setSessionsHasMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const formats = useResource({ key: 'arena:formats', read: (s) => arenaApi.formats({ signal: s }) });
  const events = useResource({ key: `arena:events:${offset}`, read: (s) => arenaApi.events(offset, { signal: s }) });
  const sessionPage = useResource({ key: `arena:sessions:${sessionsOffset}`, read: (s) => arenaApi.sessions(sessionsOffset, { signal: s }) });

  useEffect(() => {
    if (!sessionPage.data) return;
    setSessionsHasMore(Boolean(sessionPage.data.has_more));
    setSessionsLoaded((prev) => {
      if (sessionsOffset === 0) return sessionPage.data!.sessions;
      const seen = new Set(prev.map((s) => s.id));
      return [...prev, ...sessionPage.data!.sessions.filter((s) => !seen.has(s.id))];
    });
  }, [sessionPage.data, sessionsOffset]);

  const formatRows = formats.data?.formats ?? [];
  const eventRows = events.data?.competitions ?? [];

  async function addSession() {
    if (!newSessionTitle.trim() || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const created = await arenaApi.createSession(newSessionTitle.trim());
      setSessionsLoaded((prev) => [{ id: created.id, title: created.title, created_at: new Date().toISOString() }, ...prev]);
      setSessionId(created.id);
      setNewSessionTitle('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    if (!title.trim() || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await arenaApi.createEvent(title.trim(), format, sessionId || null);
      setTitle('');
      navigate(`/arena/events/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <BentoGrid>
      <BentoCell span={5}>
        <SheetCard title="Host a Tournament or Sweeper" subtitle="Create an event, share its link, register entrants, and track brackets" icon={<Plus size={16} />}>
          <div className={styles.rowBar}>
            <Input aria-label="Event title" placeholder="Friday Sweeper / Club Championship…" value={title} onChange={(e) => setTitle(e.target.value)} />
            <Select aria-label="Event format" value={format} onChange={(e) => setFormat(e.target.value)}>
              {formatRows.length > 0 ? (
                formatRows.map((f) => <option key={f.id} value={f.id}>{f.title}</option>)
              ) : (
                <>
                  <option value="single_elimination">Single Elimination</option>
                  <option value="double_elimination">Double Elimination</option>
                  <option value="round_robin">Round Robin</option>
                  <option value="stepladder">Stepladder</option>
                </>
              )}
            </Select>
            <Select aria-label="Hosting session" value={sessionId} onChange={(e) => setSessionId(e.target.value)}>
              <option value="">Standalone (no session)</option>
              {sessionsLoaded.map((s) => (
                <option key={s.id} value={s.id}>{s.title}</option>
              ))}
            </Select>
            {sessionsHasMore && (
              <Button size="sm" variant="ghost" disabled={sessionPage.busy} onClick={() => setSessionsOffset(sessionsLoaded.length)}>
                {sessionPage.busy ? 'Loading sessions…' : `Load more sessions (${sessionsLoaded.length}+)`}
              </Button>
            )}
            <Button variant="primary" size="sm" disabled={busy || !title.trim()} onClick={() => void create()}>
              Create Event
            </Button>
            {err && <Badge tone="refuted">{err}</Badge>}
          </div>
          <div className={styles.rowBar}>
            <Input aria-label="New session title" placeholder="New shared session title…" value={newSessionTitle} onChange={(e) => setNewSessionTitle(e.target.value)} />
            <Button size="sm" variant="secondary" disabled={busy || !newSessionTitle.trim()} onClick={() => void addSession()}>
              New Session
            </Button>
          </div>
          {formats.data && (
            <p>
              Free up to {formats.data.free_entrants} entrants (max {formats.data.max_entrants}). Events in the same session share hosting for {formats.data.session_hours}h.
            </p>
          )}
        </SheetCard>
      </BentoCell>

      <BentoCell span={7}>
        <SheetCard title="Supported Event Formats" subtitle="Canonical tournament structures" icon={<Trophy size={16} />}>
          <StateFrame status={formats.status} error={formats.error} onRetry={() => formats.reload()}>
            <DataGrid
              label="Event formats"
              rows={formatRows}
              rowKey={(f) => f.id}
              columns={[
                { key: 'title', label: 'Format', render: (f) => <strong>{f.title}</strong> },
                { key: 'id', label: 'Key', render: (f) => <code>{f.id}</code> },
                { key: 'summary', label: 'Description', render: (f) => <span>{f.summary}</span> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={12}>
        <SheetCard
          title="Hosted Tournaments, Leagues & Sweepers"
          subtitle="Active and completed competitions with full pagination and coverage disclosure"
          icon={<Users size={16} />}
          coverage={events.data ? { loaded: eventRows.length, total: events.data.has_more ? null : offset + eventRows.length, truncated: events.data.has_more } : null}
        >
          <StateFrame status={events.status} error={events.error} emptyMessage="No hosted competitions yet. Create one above." onRetry={() => events.reload()}>
            <DataGrid
              label="Hosted competitions"
              rows={eventRows}
              rowKey={(e) => e.id}
              columns={[
                { key: 'title', label: 'Event', render: (e) => <Link to={`/arena/events/${e.id}`}><strong>{e.title}</strong></Link> },
                { key: 'format', label: 'Format', render: (e) => <Badge tone="accent">{e.format}</Badge> },
                {
                  key: 'session',
                  label: 'Session',
                  render: (e) =>
                    e.session_title ? (
                      <Badge tone="confirmed">{e.session_title}</Badge>
                    ) : e.session_linked || e.session ? (
                      <Badge tone="contested">Unavailable session</Badge>
                    ) : (
                      <span>Standalone</span>
                    ),
                },
                { key: 'status', label: 'Status', render: (e) => <Badge tone={e.status === 'running' ? 'confirmed' : 'neutral'}>{e.status}</Badge> },
                { key: 'entrants', label: 'Entrants', render: (e) => <code>{e.entrants}</code> },
                { key: 'open', label: 'Bracket', render: (e) => <Link to={`/arena/events/${e.id}`}>Open →</Link> },
              ]}
            />
            {(offset > 0 || events.data?.has_more) && (
              <div className={styles.rowBar}>
                <Button size="sm" variant="secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - (events.data?.page_size ?? 25)))}>Previous</Button>
                <Button size="sm" variant="secondary" disabled={!events.data?.has_more} onClick={() => setOffset(offset + (events.data?.page_size ?? 25))}>Next</Button>
              </div>
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

export function ArenaEventDetailPage() {
  const { id = '' } = useParams();
  const [entrant, setEntrant] = useState('');
  const [batchText, setBatchText] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const ev = useResource({ key: `arena:event:${id}`, enabled: id.length > 0, read: (s) => arenaApi.event(id, { signal: s }) });
  const entrantMap = new Map((ev.data?.entrants ?? []).map((e) => [e.id, e.name]));

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title={ev.data?.title ?? 'Event Bracket'}
          subtitle={ev.data ? `${ev.data.format} · ${ev.data.status} · ${(ev.data.entrants ?? []).length} entrants` : 'Loading event…'}
          actions={
            <>
              <Link to="/arena/events"><Button size="sm" variant="ghost">← All Events</Button></Link>
              {ev.data?.host && ev.data.status === 'registration' && (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Shuffle size={13} />}
                    onClick={async () => {
                      try { await arenaApi.changeDraw(id, { shuffle: true }); setMsg('Draw shuffled.'); ev.reload(); }
                      catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
                    }}
                  >
                    Shuffle Draw
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={async () => {
                      try { await arenaApi.startEvent(id); setMsg('Event started.'); ev.reload(); }
                      catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
                    }}
                  >
                    Start Event
                  </Button>
                </>
              )}
            </>
          }
        >
          <StateFrame status={ev.status} error={ev.error} onRetry={() => ev.reload()}>
            {msg && <Badge tone="accent">{msg}</Badge>}
            {ev.data?.status === 'registration' && (
              <div className={styles.rowBar}>
                <Input aria-label="Register entrant" placeholder="Entrant name…" value={entrant} onChange={(e) => setEntrant(e.target.value)} />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!entrant.trim()}
                  onClick={async () => {
                    try { await arenaApi.registerEntrant(id, entrant.trim()); setEntrant(''); setMsg('Registered entrant.'); ev.reload(); }
                    catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
                  }}
                >
                  Register
                </Button>
              </div>
            )}
            {ev.data?.host && ev.data.status === 'registration' && (
              <div>
                <TextArea
                  aria-label="Batch add entrants"
                  placeholder="Or paste multiple entrant names (one per line)…"
                  value={batchText}
                  onChange={(e) => setBatchText(e.target.value)}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!batchText.trim()}
                  onClick={async () => {
                    const names = batchText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
                    try {
                      const r = await arenaApi.addEntrants(id, names);
                      setBatchText('');
                      setMsg(`Added ${r.added} entrants (${r.skipped} skipped).`);
                      ev.reload();
                    } catch (e) {
                      setMsg(e instanceof Error ? e.message : String(e));
                    }
                  }}
                >
                  Batch Add Entrants
                </Button>
              </div>
            )}
            <DataGrid
              label="Registered entrants"
              rows={ev.data?.entrants ?? []}
              rowKey={(r) => r.id}
              columns={[
                { key: 'seed', label: 'Seed', render: (r) => <code>{r.seed ?? '—'}</code> },
                { key: 'name', label: 'Entrant', render: (r) => <strong>{r.name}</strong> },
                {
                  key: 'rm',
                  label: 'Action',
                  render: (r) =>
                    ev.data?.host && ev.data.status === 'registration' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<Trash2 size={12} />}
                        onClick={async () => {
                          await arenaApi.withdrawEntrant(id, r.id);
                          ev.reload();
                        }}
                      >
                        Withdraw
                      </Button>
                    ) : (
                      '—'
                    ),
                },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      {ev.data && (ev.data.matches?.length ?? 0) > 0 && (
        <BentoCell span={12}>
          <ArenaBracketView event={ev.data} onUpdated={() => ev.reload()} />
        </BentoCell>
      )}

      {(ev.data?.standings ?? []).map((st) => (
        <BentoCell span={12} key={st.stage}>
          <SheetCard title={`Standings · ${st.stage}`}>
            <DataGrid
              label={`Standings ${st.stage}`}
              rows={st.rows}
              rowKey={(r) => r.entrant}
              columns={[
                { key: 'entrant', label: 'Entrant', render: (r) => <strong>{entrantMap.get(r.entrant) ?? r.entrant}</strong> },
                ...st.columns.map((col, idx) => ({
                  key: `c${idx}`,
                  label: col,
                  render: (r: { entrant: string; cells: string[] }) => <code>{r.cells[idx] ?? '—'}</code>,
                })),
              ]}
            />
          </SheetCard>
        </BentoCell>
      ))}
    </BentoGrid>
  );
}
