import { useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Activity, Bot, Database, Play, ShieldCheck, Terminal, Users, Wrench } from 'lucide-react';
import { adminApi, defaultClient, useResource } from '@laplace/sdk';
import { ActionConfirmDialog, AppChrome, Badge, BentoCell, BentoGrid, Button, DataGrid, Input, JsonInspector, SheetCard, StateFrame, TextArea } from '@laplace/ui';
import { AdminActivityPanel } from './AdminActivityPanel.js';
import { AdminAgentsPanel } from './AdminAgentsPanel.js';
import { AdminIngestControl } from './AdminIngestControl.js';
import { AdminIngestion } from './AdminIngestion.js';
import { AdminRepairServicesPanel } from './AdminRepairServicesPanel.js';

function AdminOverview() {
  const access = useResource({ key: 'admin:access', read: (s) => adminApi.access({ signal: s }) });
  const pools = useResource({ key: 'admin:pools', read: (s) => adminApi.pools({ signal: s }) });
  const agents = useResource({ key: 'admin:agents', read: (s) => adminApi.agents({ signal: s }) });
  const poolRows = Object.entries(pools.data ?? {}).map(([k, v]) => ({ key: k, value: typeof v === 'object' ? JSON.stringify(v) : String(v) }));

  return (
    <BentoGrid>
      <BentoCell span={6}>
        <SheetCard title="Operator Authority" subtitle="Verified role & platform permissions" icon={<ShieldCheck size={16} />}>
          <StateFrame status={access.status} error={access.error} onRetry={() => access.reload()}>
            <div>
              <Badge tone="confirmed">Role: {access.data?.platform?.role ?? 'unknown'}</Badge>{' '}
              {(access.data?.platform?.permissions ?? []).map((p) => <Badge key={p} tone="accent">{p}</Badge>)}
            </div>
          </StateFrame>
        </SheetCard>
      </BentoCell>
      <BentoCell span={6}>
        <SheetCard title="Database Connection Pools" subtitle="PostgreSQL substrate & application pool telemetry" icon={<Activity size={16} />}>
          <StateFrame status={pools.status} error={pools.error} onRetry={() => pools.reload()}>
            <DataGrid
              label="Connection pools"
              rows={poolRows}
              rowKey={(r) => r.key}
              columns={[
                { key: 'key', label: 'Metric', render: (r) => <code>{r.key}</code> },
                { key: 'value', label: 'Observed', render: (r) => <span>{r.value}</span> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>
      <BentoCell span={12}>
        <SheetCard title="Active Background Agents & Services" subtitle="Live host runtime telemetry">
          <StateFrame status={agents.status} error={agents.error} onRetry={() => agents.reload()}>
            {agents.data && <JsonInspector data={agents.data} label="Agents telemetry" />}
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

function AccessView() {
  const people = useResource({ key: 'admin:people', read: (s) => adminApi.people({ signal: s }) });
  const workspaces = useResource({ key: 'admin:workspaces', read: (s) => adminApi.workspaces({ signal: s }) });
  return (
    <BentoGrid>
      <BentoCell span={6}>
        <SheetCard title="Platform People" icon={<Users size={16} />}>
          <StateFrame status={people.status} error={people.error} onRetry={() => people.reload()}>
            <DataGrid
              label="Platform people"
              rows={people.data?.people ?? []}
              rowKey={(r, i) => String(r.id ?? r.email ?? i)}
              columns={[
                { key: 'name', label: 'Person', render: (r) => <strong>{String(r.displayName ?? r.name ?? r.email ?? '—')}</strong> },
                { key: 'email', label: 'Email', render: (r) => <code>{String(r.email ?? '—')}</code> },
                { key: 'role', label: 'Role', render: (r) => <Badge tone="accent">{String(r.role ?? 'member')}</Badge> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>
      <BentoCell span={6}>
        <SheetCard title="Workspaces & Tenants">
          <StateFrame status={workspaces.status} error={workspaces.error} onRetry={() => workspaces.reload()}>
            <DataGrid
              label="Workspaces"
              rows={workspaces.data?.workspaces ?? []}
              rowKey={(r, i) => String(r.tenantId ?? r.id ?? i)}
              columns={[
                { key: 'name', label: 'Workspace', render: (r) => <strong>{String(r.displayName ?? r.tenantId ?? '—')}</strong> },
                { key: 'id', label: 'Tenant ID', render: (r) => <code>{String(r.tenantId ?? r.id ?? '—')}</code> },
                { key: 'plan', label: 'Plan', render: (r) => <Badge>{String(r.plan ?? 'standard')}</Badge> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

function OpsConsoleView() {
  const [opName, setOpName] = useState('ops.api');
  const [argsJson, setArgsJson] = useState('{}');
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const catalog = useResource({ key: 'admin:ops-catalog', read: (s) => adminApi.opsCatalog({ signal: s }) });
  const opMeta = (catalog.data?.operations ?? []).find((o) => o.name === opName);
  const isRisky = Boolean(opMeta?.writable || opMeta?.destructive);

  async function execute() {
    setErr(null);
    try {
      const parsed = JSON.parse(argsJson || '{}') as Record<string, unknown>;
      setResult(await adminApi.runOp(opName.trim(), parsed));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard title="Native Operations Console (/v1/op)" subtitle="Invoke allow-listed SQL substrate operations by name (never raw SQL)" icon={<Terminal size={16} />}>
          <div>
            <Input aria-label="Operation name" value={opName} onChange={(e) => setOpName(e.target.value)} placeholder="Operation name (e.g. ops.api)" />
            <TextArea mono aria-label="Operation JSON arguments" value={argsJson} onChange={(e) => setArgsJson(e.target.value)} />
            <Button
              variant={isRisky ? 'danger' : 'primary'}
              size="sm"
              icon={<Play size={13} />}
              onClick={() => (isRisky ? setConfirmOpen(true) : void execute())}
            >
              {isRisky ? `Execute ${opName} (Write/Destructive)` : `Run ${opName}`}
            </Button>
            {err && <Badge tone="refuted">{err}</Badge>}
          </div>
          {result && <JsonInspector data={result} label={`${opName} result`} />}
        </SheetCard>
      </BentoCell>
      <ActionConfirmDialog
        open={confirmOpen}
        title={`Execute ${opName}?`}
        summary="This operation is marked writable or destructive by the host policy."
        effects={[`Operation: ${opName}`, `Args: ${argsJson}`]}
        confirmLabel="Confirm Execution"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => { setConfirmOpen(false); void execute(); }}
      />
    </BentoGrid>
  );
}

export function AdminApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const p = location.pathname;

  const navItems = [
    { id: 'overview', label: 'System Overview', href: '/admin', icon: <ShieldCheck size={16} />, active: p === '/admin' || p === '/admin/' },
    { id: 'control', label: 'Ingest Control & Queue', href: '/admin/control', icon: <Database size={16} />, active: p.startsWith('/admin/control') },
    { id: 'journal', label: 'Runs Journal & Events', href: '/admin/ingestion', icon: <Activity size={16} />, active: p.startsWith('/admin/ingestion') },
    { id: 'activity', label: 'DB Activity', href: '/admin/activity', icon: <Activity size={16} />, active: p.startsWith('/admin/activity') },
    { id: 'repair', label: 'Repair & Services', href: '/admin/repair', icon: <Wrench size={16} />, active: p.startsWith('/admin/repair') },
    { id: 'agents', label: 'Agent Routes', href: '/admin/agents', icon: <Bot size={16} />, active: p.startsWith('/admin/agents') },
    { id: 'access', label: 'People & Workspaces', href: '/admin/access', icon: <Users size={16} />, active: p.startsWith('/admin/access') },
    { id: 'ops', label: 'Operations Console', href: '/admin/ops', icon: <Terminal size={16} />, active: p.startsWith('/admin/ops') },
  ];

  const handleNav = (href: string) => {
    if (href === '/admin' || href.startsWith('/admin/')) navigate(href);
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
        <Route path="/admin" element={<AdminOverview />} />
        <Route path="/admin/" element={<AdminOverview />} />
        <Route path="/admin/control" element={<AdminIngestControl />} />
        <Route path="/admin/ingestion" element={<AdminIngestion />} />
        <Route path="/admin/activity" element={<AdminActivityPanel />} />
        <Route path="/admin/repair" element={<AdminRepairServicesPanel />} />
        <Route path="/admin/agents" element={<AdminAgentsPanel />} />
        <Route path="/admin/access" element={<AccessView />} />
        <Route path="/admin/ops" element={<OpsConsoleView />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AppChrome>
  );
}
