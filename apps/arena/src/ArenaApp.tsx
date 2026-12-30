import { useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Gamepad2, Trophy } from 'lucide-react';
import { arenaApi, defaultClient, useResource } from '@laplace/sdk';
import { AppChrome, BentoCell, BentoGrid, Button, DataGrid, JsonInspector, SheetCard, StateFrame } from '@laplace/ui';

const MODES = [
  { id: 'highway', label: 'Highway Race' },
  { id: 'graphle', label: 'Graphle' },
  { id: 'detective', label: 'Provenance Detective' },
  { id: 'craft', label: 'Craft (COMBINE)' },
  { id: 'blind', label: 'Blind Matchup' },
];

function ArenaPlay() {
  const [mode, setMode] = useState('highway');
  const challenge = useResource({
    key: `arena:challenge:${mode}`,
    read: (s) => arenaApi.challenge(mode, { signal: s }),
  });

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title="Laplace Arena"
          subtitle="Substrate-powered knowledge challenges with independent per-mode recovery (#2103)"
          actions={
            <Button size="sm" variant="primary" onClick={() => challenge.reload(true)}>
              New Challenge
            </Button>
          }
        >
          <div>
            {MODES.map((m) => (
              <Button key={m.id} size="sm" variant={mode === m.id ? 'primary' : 'secondary'} onClick={() => setMode(m.id)}>
                {m.label}
              </Button>
            ))}
          </div>
          <StateFrame status={challenge.status} error={challenge.error} onRetry={() => challenge.reload(true)}>
            {challenge.data && <JsonInspector data={challenge.data} label={`${mode} challenge`} />}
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

  return (
    <BentoGrid>
      <BentoCell span={8}>
        <SheetCard
          title="Hosted Tournaments, Leagues & Sweepers"
          subtitle="Explicit coverage disclosure beyond bounded pages (#2104, #2176)"
          coverage={
            competitions.data
              ? {
                  loaded: rows.length,
                  total: competitions.data.total ?? null,
                  truncated: Boolean(competitions.data.truncated),
                }
              : null
          }
        >
          <StateFrame
            status={competitions.status}
            error={competitions.error}
            emptyMessage="No hosted competitions yet."
            onRetry={() => competitions.reload()}
          >
            <DataGrid
              label="Hosted competitions"
              rows={rows}
              rowKey={(r, i) => String(r.id ?? i)}
              columns={[
                { key: 'name', label: 'Event', render: (r) => String(r.name ?? r.title ?? '—') },
                { key: 'format', label: 'Format', render: (r) => String(r.format ?? '—') },
                { key: 'status', label: 'Status', render: (r) => String(r.status ?? '—') },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={4}>
        <SheetCard title="Supported Event Formats">
          <StateFrame status={formats.status} error={formats.error} onRetry={() => formats.reload()}>
            {formats.data && <JsonInspector data={formats.data} label="Event formats" />}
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
