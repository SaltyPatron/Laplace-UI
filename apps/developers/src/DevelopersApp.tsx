import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, Code2, Cpu, FlaskConical, KeyRound } from 'lucide-react';
import { defaultClient, useResource, workspaceApi } from '@laplace/sdk';
import { AppChrome, Badge, BentoCell, BentoGrid, DataGrid, SheetCard, StateFrame } from '@laplace/ui';
import { ArchitecturePage } from './ArchitecturePage.js';
import { DeveloperApiExplorer } from './DeveloperApiExplorer.js';
import { ProofsPage } from './ProofsPage.js';

function CredentialsView() {
  const keys = useResource({ key: 'dev:keys', read: (s) => workspaceApi.billingKeys({ signal: s }) });
  const raw = keys.data as { keys?: Record<string, unknown>[]; items?: Record<string, unknown>[] } | null;
  const rows = raw?.keys ?? raw?.items ?? [];

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard title="Scoped API Keys & Credentials" subtitle="Manage workload and MCP bearer credentials (#2098)">
          <StateFrame status={keys.status} error={keys.error} emptyMessage="No active API keys issued for this workspace." onRetry={() => keys.reload()}>
            <DataGrid
              label="API keys"
              rows={rows}
              rowKey={(r, i) => String(r.id ?? r.keyId ?? i)}
              columns={[
                { key: 'name', label: 'Name', render: (r) => String(r.name ?? r.label ?? 'Unnamed key') },
                { key: 'prefix', label: 'Prefix', render: (r) => <code>{String(r.prefix ?? r.keyPrefix ?? '—')}</code> },
                { key: 'scope', label: 'Scope', render: (r) => <Badge tone="accent">{String(r.scope ?? r.role ?? 'standard')}</Badge> },
                { key: 'status', label: 'Status', render: (r) => <Badge tone="confirmed">{String(r.status ?? 'active')}</Badge> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

export function DevelopersApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const p = location.pathname;

  const navItems = [
    { id: 'explorer', label: 'API & Operations', href: '/developers', icon: <Code2 size={16} />, active: p === '/developers' || p === '/developers/' },
    { id: 'proofs', label: 'Storage Proofs', href: '/developers/proofs', icon: <FlaskConical size={16} />, active: p.startsWith('/developers/proofs') },
    { id: 'architecture', label: 'Architecture', href: '/developers/architecture', icon: <Cpu size={16} />, active: p.startsWith('/developers/architecture') },
    { id: 'credentials', label: 'Credentials', href: '/developers/credentials', icon: <KeyRound size={16} />, active: p.startsWith('/developers/credentials') },
    { id: 'openapi', label: 'OpenAPI Spec', href: '/openapi/v1.json', icon: <BookOpen size={16} />, active: false },
  ];

  const handleNav = (href: string) => {
    if (href === '/developers' || href.startsWith('/developers/')) navigate(href);
    else window.location.href = href;
  };

  return (
    <AppChrome
      currentAppId="developers"
      navItems={navItems}
      onNavigate={handleNav}
      onSaveThemeToSubstrate={async (theme) => {
        const res = await defaultClient.admitTheme(theme);
        return { contentId: res.content_id || res.file_id };
      }}
    >
      <Routes>
        <Route path="/developers" element={<DeveloperApiExplorer />} />
        <Route path="/developers/" element={<DeveloperApiExplorer />} />
        <Route path="/developers/proofs" element={<ProofsPage />} />
        <Route path="/developers/architecture" element={<ArchitecturePage />} />
        <Route path="/developers/credentials" element={<CredentialsView />} />
        <Route path="*" element={<Navigate to="/developers" replace />} />
      </Routes>
    </AppChrome>
  );
}
