import { useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Gamepad2, Send, Sparkles, Trophy } from 'lucide-react';
import { arenaApi, defaultClient, useResource } from '@laplace/sdk';
import { AppChrome, Badge, BentoCell, BentoGrid, Button, DataGrid, Input, JsonInspector, SheetCard, StateFrame } from '@laplace/ui';

const MODES = [
  { id: 'highway', label: 'Highway Race', hint: 'Connect two substrate concepts along attested CILI/Wikidata highways.' },
  { id: 'graphle', label: 'Graphle', hint: 'Deduce the hidden target entity from structural & relational clues.' },
  { id: 'detective', label: 'Provenance Detective', hint: 'Identify which witness attested a claim.' },
  { id: 'craft', label: 'Craft (COMBINE)', hint: 'Combine two entities to synthesize a witnessed composite.' },
  { id: 'blind', label: 'Blind Matchup', hint: 'Judge stronger consensus standing without seeing ratings first.' },
];

function ArenaPlay() {
  const [mode, setMode] = useState('highway');
  const [answer, setAnswer] = useState('');
  const [second, setSecond] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const challenge = useResource({
    key: `arena:challenge:${mode}`,
    read: (s) => arenaApi.challenge(mode, { signal: s }),
  });

  const activeMode = MODES.find((m) => m.id === mode) ?? MODES[0]!;
  const data = (challenge.data ?? {}) as Record<string, unknown>;
  const entries = Object.entries(data).filter(([, v]) => typeof v === 'string' || typeof v === 'number');

  async function submitMove() {
    if (!answer.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (mode === 'craft') {
        const res = await arenaApi.combine(answer.trim(), second.trim());
        setFeedback(`Crafted: ${String(res.result ?? res.label ?? JSON.stringify(res))}`);
      } else {
        const res = await arenaApi.verify({ mode, challenge_id: data.id ?? data.challenge_id, answer: answer.trim() });
        setFeedback(String(res.message ?? (res.correct ? 'Verified match!' : JSON.stringify(res))));
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title={`Laplace Arena · ${activeMode.label}`}
          subtitle={activeMode.hint}
          icon={<Sparkles size={16} />}
          actions={
            <Button size="sm" variant="primary" onClick={() => { setFeedback(null); challenge.reload(true); }}>
              New Challenge
            </Button>
          }
        >
          <div>
            {MODES.map((m) => (
              <Button
                key={m.id}
                size="sm"
                variant={mode === m.id ? 'primary' : 'secondary'}
                onClick={() => {
                  setMode(m.id);
                  setFeedback(null);
                }}
              >
                {m.label}
              </Button>
            ))}
          </div>

          <StateFrame status={challenge.status} error={challenge.error} onRetry={() => challenge.reload(true)}>
            {entries.length > 0 && (
              <div>
                {entries.slice(0, 8).map(([k, v]) => (
                  <Badge key={k} tone={k.includes('target') || k.includes('start') ? 'accent' : 'neutral'}>
                    {k.replaceAll('_', ' ')}: {String(v)}
                  </Badge>
                ))}
              </div>
            )}

            <div>
              <Input
                placeholder={mode === 'craft' ? 'First concept (e.g. water)…' : 'Enter your answer, entity, or next hop…'}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void submitMove();
                }}
              />
              {mode === 'craft' && (
                <Input
                  placeholder="Second concept (e.g. fire)…"
                  value={second}
                  onChange={(e) => setSecond(e.target.value)}
                />
              )}
              <Button variant="primary" size="sm" disabled={busy || !answer.trim()} icon={<Send size={14} />} onClick={() => void submitMove()}>
                {mode === 'craft' ? 'Combine' : 'Submit Answer'}
              </Button>
            </div>

            {feedback && <Badge tone="confirmed">{feedback}</Badge>}

            {challenge.data && (
              <details>
                <summary>Inspect challenge payload</summary>
                <JsonInspector data={challenge.data} label={`${mode} challenge`} initialDepth={1} />
              </details>
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

function EventsView() {
  const competitions = useResource({
    key: 'arena:competitions',
    read: (s) => arenaApi.competitions({ signal: s }),
    isEmpty: (d) => (d.competitions?.length ?? 0) === 0,
  });
  const formats = useResource({
    key: 'arena:formats',
    read: (s) => arenaApi.competitionFormats({ signal: s }),
  });

  const rows = competitions.data?.competitions ?? [];
  const formatRows = formats.data?.formats ?? [];

  return (
    <BentoGrid>
      <BentoCell span={8}>
        <SheetCard
          title="Hosted Tournaments, Leagues & Sweepers"
          subtitle="Explicit coverage disclosure beyond bounded pages (#2104, #2176)"
          coverage={
            competitions.data
              ? { loaded: rows.length, total: competitions.data.total ?? null, truncated: Boolean(competitions.data.truncated) }
              : null
          }
        >
          <StateFrame status={competitions.status} error={competitions.error} emptyMessage="No hosted competitions yet." onRetry={() => competitions.reload()}>
            <DataGrid
              label="Hosted competitions"
              rows={rows}
              rowKey={(r, i) => String(r.id ?? i)}
              columns={[
                { key: 'name', label: 'Event', render: (r) => <strong>{String(r.name ?? r.title ?? '—')}</strong> },
                { key: 'format', label: 'Format', render: (r) => <Badge tone="accent">{String(r.format ?? '—')}</Badge> },
                { key: 'status', label: 'Status', render: (r) => <Badge>{String(r.status ?? '—')}</Badge> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={4}>
        <SheetCard title="Supported Event Formats">
          <StateFrame status={formats.status} error={formats.error} onRetry={() => formats.reload()}>
            <DataGrid
              label="Event formats"
              rows={formatRows}
              rowKey={(f, i) => String(f.id ?? f.name ?? i)}
              columns={[
                { key: 'name', label: 'Format', render: (f) => <strong>{String(f.name ?? f.label ?? f.id ?? '—')}</strong> },
                { key: 'kind', label: 'Type', render: (f) => <Badge>{String(f.kind ?? f.category ?? 'bracket')}</Badge> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

export function ArenaApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const p = location.pathname;

  const navItems = [
    { id: 'arena', label: 'Arena', href: '/arena/', icon: <Gamepad2 size={16} />, active: p === '/' || p === '' },
    { id: 'events', label: 'Events', href: '/arena/events', icon: <Trophy size={16} />, active: p.startsWith('/events') },
  ];

  const handleNav = (href: string) => {
    if (href.startsWith('/arena')) navigate(href.slice(6) || '/');
    else window.location.href = href;
  };

  return (
    <AppChrome
      currentAppId="arena"
      navItems={navItems}
      onNavigate={handleNav}
      onSaveThemeToSubstrate={async (theme) => {
        const res = await defaultClient.admitTheme(theme);
        return { contentId: res.content_id || res.file_id };
      }}
    >
      <Routes>
        <Route path="/" element={<ArenaPlay />} />
        <Route path="/events/*" element={<EventsView />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppChrome>
  );
}
