import { useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Code2, Cpu, FlaskConical, KeyRound } from 'lucide-react';
import { adminApi, defaultClient, entityApi, searchApi, useResource, workspaceApi } from '@laplace/sdk';
import { AppChrome, Badge, BentoCell, BentoGrid, Button, DataGrid, Input, JsonInspector, SheetCard, StateFrame } from '@laplace/ui';
import { ArchitecturePage } from './ArchitecturePage.js';
import { ProofsPage } from './ProofsPage.js';

function ApiExplorer() {
  const [params, setParams] = useSearchParams();
  const id = params.get('id') ?? '';
  const [draft, setDraft] = useState(id);
  const [resolved, setResolved] = useState<string>(id);
  const [catalogFilter, setCatalogFilter] = useState('');

  const read = useResource({
    key: `dev:entity:${resolved}`,
    enabled: /^[0-9a-f]{32}$/i.test(resolved),
    read: (s) => entityApi.fetchRawEntity(resolved, { signal: s }),
  });
  const catalog = useResource({
    key: 'dev:ops-catalog',
    read: (s) => adminApi.opsCatalog({ signal: s }),
  });

  async function lookup() {
    const clean = draft.trim();
    if (!clean) return;
    if (/^[0-9a-f]{32}$/i.test(clean)) {
      setResolved(clean.toLowerCase());
      setParams({ id: clean.toLowerCase() });
      return;
    }
    const r = await searchApi.resolve(clean);
    if (r.id_hex) {
      setResolved(r.id_hex.toLowerCase());
      setParams({ id: r.id_hex.toLowerCase() });
    }
  }

  const ops = (catalog.data?.operations ?? []).filter(
    (o) => !catalogFilter.trim() || JSON.stringify(o).toLowerCase().includes(catalogFilter.trim().toLowerCase()),
  );

  return (
    <BentoGrid>
      <BentoCell span={6}>
        <SheetCard
          title="Live Substrate Entity Read"
          subtitle="Resolve any surface or BLAKE3 ID and inspect its exact API payload (#2152)"
        >
          <Input
            placeholder="Word, reference, or 32-hex entity ID (e.g. cumulonimbus)…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void lookup();
            }}
          />
          <Button variant="primary" size="sm" onClick={() => void lookup()}>
            Read Entity JSON
          </Button>
          {resolved && (
            <pre>
              <code>{`curl -s "${window.location.origin}/v1/explore/entities/${resolved}"`}</code>
            </pre>
          )}
          <StateFrame status={read.status} error={read.error} onRetry={() => read.reload()}>
            {read.data && <JsonInspector data={read.data} label="Entity JSON payload" />}
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard
          title={`Native Operations Catalog (${ops.length})`}
          subtitle="Queryable SQL, MCP, and HTTP substrate operators (#2099)"
        >
          <Input
            type="search"
            placeholder="Filter operations (e.g. salience, chess, highway, realize)…"
            value={catalogFilter}
            onChange={(e) => setCatalogFilter(e.target.value)}
          />
          <StateFrame status={catalog.status} error={catalog.error} onRetry={() => catalog.reload()}>
            <DataGrid
              label="Operations catalog"
              rows={ops.slice(0, 120)}
              rowKey={(o, i) => String(o.name ?? i)}
              columns={[
                { key: 'name', label: 'Operation', sortable: true, sortValue: (o) => String(o.name ?? ''), render: (o) => <code>{String(o.name ?? '—')}</code> },
                { key: 'returns', label: 'Returns', render: (o) => <Badge>{String(o.returns ?? '—')}</Badge> },
                { key: 'args', label: 'Arguments', render: (o) => <code>{String(o.args ?? '') || '()'}</code> },
                {
                  key: 'access',
                  label: 'Access',
                  render: (o) =>
                    o.destructive ? (
                      <Badge tone="refuted">destructive</Badge>
                    ) : o.writable ? (
                      <Badge tone="contested">write</Badge>
                    ) : (
                      <Badge tone="confirmed">read</Badge>
                    ),
                },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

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
        <Route path="/developers" element={<ApiExplorer />} />
        <Route path="/developers/" element={<ApiExplorer />} />
        <Route path="/developers/proofs" element={<ProofsPage />} />
        <Route path="/developers/architecture" element={<ArchitecturePage />} />
        <Route path="/developers/credentials" element={<CredentialsView />} />
        <Route path="*" element={<Navigate to="/developers" replace />} />
      </Routes>
    </AppChrome>
  );
}
