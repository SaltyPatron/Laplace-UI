import { useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Activity, Database, LayoutDashboard, Shield, Wrench } from 'lucide-react';
import { adminApi, defaultClient, useResource, useTrailStore } from '@laplace/sdk';
import {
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
import { AdminIngestion } from './AdminIngestion.js';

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
