import { useMemo, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Activity, Database, LayoutDashboard, Shield, Wrench } from 'lucide-react';
import { adminApi, defaultClient, useResource, useTrailStore } from '@laplace/sdk';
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
  type DataGridColumn,
} from '@laplace/ui';

function AdminOverview() {
  const navigate = useNavigate();
  const access = useResource({ key: 'admin:access', read: (s) => adminApi.access({ signal: s }) });
  const pools = useResource({ key: 'admin:pools', read: (s) => adminApi.pools({ signal: s }) });
  const perms = access.data?.platform?.permissions ?? [];
  const poolEntries = Object.entries(pools.data ?? {}).filter(([, v]) => v && typeof v === 'object');

  return (
    <BentoGrid>
      <BentoCell span={5}>
        <SheetCard
          title="Operator Authority"
          subtitle="Active platform role and granted capabilities"
          actions={
            <Button size="sm" variant="secondary" onClick={() => navigate('/ingestion')}>
              Open Ingestion Runs
            </Button>
          }
        >
          <StateFrame status={access.status} error={access.error} onRetry={() => access.reload()}>
            <div>
              <Badge tone="accent">{access.data?.platform?.role ?? 'no platform role'}</Badge>{' '}
              <Badge tone="confirmed">{perms.length} permissions</Badge>
            </div>
            <div>
              {perms.map((perm) => (
                <Badge key={perm}>{perm}</Badge>
              ))}
            </div>
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={7}>
        <SheetCard
          title="Runtime Pools & DB Health"
          subtitle="Live connection pools serving the desktop substrate"
          actions={
            <Button size="sm" variant="secondary" onClick={() => navigate('/system')}>
              Services &amp; Activity
            </Button>
          }
        >
          <StateFrame status={pools.status} error={pools.error} onRetry={() => pools.reload()}>
            <DataGrid
              label="Database pools"
              rows={poolEntries.map(([name, val]): Record<string, unknown> => ({ name, ...(val as Record<string, unknown>) }))}
              rowKey={(r) => String(r.name)}
              columns={[
                { key: 'name', label: 'Pool', render: (r) => <strong>{String(r.name)}</strong> },
                { key: 'database', label: 'Database', render: (r) => String(r.database ?? r.db ?? '—') },
                { key: 'active', label: 'Active', render: (r) => String(r.active ?? r.busy ?? r.in_use ?? '0') },
                { key: 'idle', label: 'Idle', render: (r) => String(r.idle ?? r.available ?? '0') },
                { key: 'status', label: 'Status', render: (r) => <Badge tone="confirmed">{String(r.status ?? 'ready')}</Badge> },
              ]}
            />
            {pools.data && (
              <details>
                <summary>Inspect raw pool telemetry</summary>
                <JsonInspector data={pools.data} label="Pool telemetry" initialDepth={1} />
              </details>
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

function AdminIngestion() {
  const [params, setParams] = useSearchParams();
  const sourceId = params.get('source_id') ?? '';
  const [showWriter, setShowWriter] = useState(false);
  const [selectedSource, setSelectedSource] = useState('');
  const [confirmStart, setConfirmStart] = useState(false);
  const [startStatus, setStartStatus] = useState<string | null>(null);

  const runs = useResource({
    key: `admin:runs:${sourceId}`,
    read: (s) => adminApi.ingestRuns({ sourceId: sourceId || undefined, limit: 100 }, { signal: s }),
    isEmpty: (d) => (d.runs?.length ?? 0) === 0,
  });
  const sources = useResource({
    key: 'admin:sources',
    enabled: showWriter,
    read: (s) => adminApi.ingestSources({ signal: s }),
  });

  const rows = runs.data?.runs ?? [];
  const columns = useMemo<DataGridColumn<Record<string, unknown>>[]>(() => {
    const first = rows[0];
    if (!first) return [];
    const primary = new Set(['run_id', 'id', 'source', 'source_name', 'status', 'stage', 'started_at', 'finished_at']);
    return Object.keys(first).map((key) => ({
      key,
      label: key.replaceAll('_', ' '),
      defaultVisible: primary.has(key),
      sortable: true,
      sortValue: (r) => {
        const v = r[key];
        return typeof v === 'number' || typeof v === 'string' ? v : null;
      },
      render: (r) => {
        const v = r[key];
        return v == null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v);
      },
    }));
  }, [rows]);

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title={sourceId ? `Ingestion Runs · Filtered by ${sourceId.slice(0, 12)}…` : 'Ingestion Runs'}
          subtitle="Read-only run history lands first; floating searchable Column Picker keeps table in view (#2153, #2154)"
          actions={
            <>
              {sourceId && (
                <Button size="sm" variant="ghost" onClick={() => setParams({})}>
                  Clear source filter
                </Button>
              )}
              <Button size="sm" variant={showWriter ? 'primary' : 'secondary'} onClick={() => setShowWriter((v) => !v)}>
                {showWriter ? 'Hide Run Launcher' : 'Start New Run (Write)'}
              </Button>
            </>
          }
          coverage={
            runs.data
              ? {
                  loaded: rows.length,
                  total: runs.data.total ?? null,
                  truncated: Boolean(runs.data.truncated),
                  scope: sourceId ? `source ${sourceId.slice(0, 12)}` : 'all sources',
                }
              : null
          }
        >
          <StateFrame status={runs.status} error={runs.error} emptyMessage="No ingestion runs matched this filter." onRetry={() => runs.reload()}>
            {columns.length > 0 && (
              <DataGrid
                label="Ingestion runs"
                rows={rows}
                rowKey={(r, i) => String(r.run_id ?? r.id ?? i)}
                columns={columns}
                searchableText={(r) => JSON.stringify(r)}
                coverage={{ loaded: rows.length, total: runs.data?.total ?? null, truncated: Boolean(runs.data?.truncated) }}
              />
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>

      {showWriter && (
        <BentoCell span={12}>
          <SheetCard title="Start Ingestion Run (Write Operation)" subtitle="Explicitly mutates the shared substrate">
            <Input
              placeholder="Declared source name (e.g. laplace-assets, open-english-wordnet)…"
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
            />
            <Button variant="primary" disabled={!selectedSource.trim()} onClick={() => setConfirmStart(true)}>
              Queue Ingest Run
            </Button>
            {startStatus && <p>{startStatus}</p>}
            <StateFrame status={sources.status} error={sources.error}>
              {(sources.data?.sources?.length ?? 0) > 0 && (
                <DataGrid
                  label="Declared sources"
                  rows={sources.data!.sources!}
                  rowKey={(s, i) => String(s.name ?? s.slug ?? i)}
                  columns={[
                    { key: 'name', label: 'Source', render: (s) => <strong>{String(s.name ?? s.slug ?? '—')}</strong> },
                    { key: 'category', label: 'Category', render: (s) => <Badge>{String(s.category ?? '—')}</Badge> },
                    { key: 'pick', label: 'Select', render: (s) => <Button size="sm" variant="ghost" onClick={() => setSelectedSource(String(s.name ?? s.slug ?? ''))}>Use</Button> },
                  ]}
                />
              )}
            </StateFrame>
            <ActionConfirmDialog
              open={confirmStart}
              title={`Start ingestion for "${selectedSource}"?`}
              summary="This writes new entities, physicalities, and attestations into the shared substrate."
              effects={[`Source: ${selectedSource}`, 'Requires ingestion.manage permission']}
              confirmLabel="Start ingest"
              onCancel={() => setConfirmStart(false)}
              onConfirm={() => {
                setConfirmStart(false);
                void adminApi
                  .startIngest({ sources: [selectedSource.trim()] })
                  .then((r) => {
                    setStartStatus(`Started: ${JSON.stringify(r)}`);
                    runs.reload();
                  })
                  .catch((e) => setStartStatus(e instanceof Error ? e.message : String(e)));
              }}
            />
          </SheetCard>
        </BentoCell>
      )}
    </BentoGrid>
  );
}

function AdminSystem() {
  const pools = useResource({ key: 'admin:sys:pools', read: (s) => adminApi.pools({ signal: s }) });
  const mcp = useResource({ key: 'admin:svc:mcp', read: (s) => adminApi.serviceStatus('mcp', { signal: s }) });
  const lichess = useResource({ key: 'admin:svc:lichess', read: (s) => adminApi.serviceStatus('lichess', { signal: s }) });
  const services = [
    { name: 'MCP Transport', state: mcp.data, status: mcp.status },
    { name: 'Lichess Bot Bridge', state: lichess.data, status: lichess.status },
  ];

  return (
    <BentoGrid>
      <BentoCell span={6}>
        <SheetCard title="Host Services" subtitle="Live status of companion services">
          <DataGrid
            label="Host services"
            rows={services}
            rowKey={(s) => s.name}
            columns={[
              { key: 'name', label: 'Service', render: (s) => <strong>{s.name}</strong> },
              {
                key: 'status',
                label: 'State',
                render: (s) => (
                  <Badge tone={s.state?.running || s.state?.status === 'running' ? 'confirmed' : 'neutral'}>
                    {String(s.state?.status ?? s.status)}
                  </Badge>
                ),
              },
            ]}
          />
        </SheetCard>
      </BentoCell>
      <BentoCell span={6}>
        <SheetCard title="Database Pools Telemetry" subtitle="Bounded read explicitly disclosed (#2180)">
          <StateFrame status={pools.status} error={pools.error} onRetry={() => pools.reload()}>
            <JsonInspector data={pools.data} label="DB pools & activity" initialDepth={1} />
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

function AdminAccess() {
  const people = useResource({ key: 'admin:people', read: (s) => adminApi.people({ signal: s }) });
  const workspaces = useResource({ key: 'admin:workspaces', read: (s) => adminApi.workspaces({ signal: s }) });
  return (
    <BentoGrid>
      <BentoCell span={6}>
        <SheetCard title="People & Platform Roles">
          <StateFrame status={people.status} error={people.error} emptyMessage="No users registered." onRetry={() => people.reload()}>
            <DataGrid
              label="People directory"
              rows={people.data?.people ?? []}
              rowKey={(p, i) => String(p.id ?? p.userId ?? i)}
              columns={[
                { key: 'name', label: 'User', render: (p) => <strong>{String(p.displayName ?? p.name ?? p.email ?? '—')}</strong> },
                { key: 'email', label: 'Email', render: (p) => String(p.email ?? '—') },
                { key: 'role', label: 'Platform Role', render: (p) => <Badge tone="accent">{String(p.platformRole ?? p.role ?? 'member')}</Badge> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>
      <BentoCell span={6}>
        <SheetCard title="Workspaces">
          <StateFrame status={workspaces.status} error={workspaces.error} emptyMessage="No workspaces recorded." onRetry={() => workspaces.reload()}>
            <DataGrid
              label="Workspace directory"
              rows={workspaces.data?.workspaces ?? []}
              rowKey={(w, i) => String(w.tenantId ?? w.id ?? i)}
              columns={[
                { key: 'name', label: 'Workspace', render: (w) => <strong>{String(w.displayName ?? w.name ?? '—')}</strong> },
                { key: 'tenantId', label: 'Tenant ID', render: (w) => <code>{String(w.tenantId ?? w.id ?? '—')}</code> },
                { key: 'members', label: 'Members', render: (w) => String(w.memberCount ?? w.members ?? '—') },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

function AdminMaintenance() {
  const saved = useTrailStore((s) => s.getDraft('admin:ops'));
  const saveDraft = useTrailStore((s) => s.saveDraft);
  const [filter, setFilter] = useState(String(saved?.filter ?? ''));
  const catalog = useResource({ key: 'admin:ops-catalog', read: (s) => adminApi.opsCatalog({ signal: s }) });
  const agents = useResource({ key: 'admin:agents', read: (s) => adminApi.agents({ signal: s }) });

  const ops = (catalog.data?.operations ?? []).filter(
    (o) => !filter.trim() || JSON.stringify(o).toLowerCase().includes(filter.trim().toLowerCase()),
  );

  return (
    <BentoGrid>
      <BentoCell span={8}>
        <SheetCard title={`Operations Console (${ops.length})`} subtitle="Search state preserved across Admin sections (#2153)">
          <Input
            type="search"
            placeholder="Filter installed operations (e.g. laplace_salience)…"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              saveDraft('admin:ops', { filter: e.target.value });
            }}
          />
          <StateFrame status={catalog.status} error={catalog.error} onRetry={() => catalog.reload()}>
            <DataGrid
              label="Installed operations"
              rows={ops.slice(0, 120)}
              rowKey={(o, i) => String(o.name ?? i)}
              columns={[
                { key: 'name', label: 'Name', sortable: true, sortValue: (o) => String(o.name ?? ''), render: (o) => <code>{String(o.name ?? '—')}</code> },
                { key: 'returns', label: 'Returns', render: (o) => <Badge>{String(o.returns ?? '—')}</Badge> },
                { key: 'mode', label: 'Mode', render: (o) => <Badge tone={o.destructive ? 'refuted' : o.writable ? 'contested' : 'confirmed'}>{o.destructive ? 'destructive' : o.writable ? 'write' : 'read'}</Badge> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>
      <BentoCell span={4}>
        <SheetCard title="Connected Agents">
          <StateFrame status={agents.status} error={agents.error} onRetry={() => agents.reload()}>
            <JsonInspector data={agents.data} label="Connected agents" initialDepth={1} />
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

export function AdminApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const p = location.pathname;

  const navItems = [
    { id: 'overview', label: 'Overview', href: '/admin/', icon: <LayoutDashboard size={16} />, active: p === '/' || p === '' },
    { id: 'ingestion', label: 'Ingestion', href: '/admin/ingestion', icon: <Database size={16} />, active: p.startsWith('/ingestion') },
    { id: 'system', label: 'System & Pools', href: '/admin/system', icon: <Activity size={16} />, active: p.startsWith('/system') },
    { id: 'access', label: 'People & Access', href: '/admin/access', icon: <Shield size={16} />, active: p.startsWith('/access') },
    { id: 'maintenance', label: 'Ops & Agents', href: '/admin/maintenance', icon: <Wrench size={16} />, active: p.startsWith('/maintenance') },
  ];

  const handleNav = (href: string) => {
    if (href.startsWith('/admin')) navigate(href.slice(6) || '/');
    else window.location.href = href;
  };

  return (
    <AppChrome
      currentAppId="admin"
      navItems={navItems}
      onNavigate={handleNav}
      onSaveThemeToSubstrate={async (theme) => {
        const res = await defaultClient.admitTheme(theme);
        return { contentId: res.content_id || res.file_id };
      }}
    >
      <Routes>
        <Route path="/" element={<AdminOverview />} />
        <Route path="/ingestion" element={<AdminIngestion />} />
        <Route path="/system" element={<AdminSystem />} />
        <Route path="/access" element={<AdminAccess />} />
        <Route path="/maintenance" element={<AdminMaintenance />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppChrome>
  );
}
