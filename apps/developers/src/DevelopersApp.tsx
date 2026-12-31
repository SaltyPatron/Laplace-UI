import { useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Code2, Cpu, FlaskConical, KeyRound } from 'lucide-react';
import { adminApi, defaultClient, entityApi, searchApi, useResource } from '@laplace/sdk';
import { AppChrome, Badge, BentoCell, BentoGrid, Button, DataGrid, Input, JsonInspector, SheetCard, StateFrame } from '@laplace/ui';
import { ArchitectureView, StorageProofView } from '@laplace/workspaces/explore';
import { DeveloperRead, SettingsView, WorkspaceRuntime } from '@laplace/workspaces/platform';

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
      <BentoCell span={12}>
        <DeveloperRead />
      </BentoCell>
      <BentoCell span={6}>
        <SheetCard
          title="Live Substrate Entity Read"
          subtitle="Resolve any surface or BLAKE3 ID and inspect its exact API payload"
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
          subtitle="Queryable SQL, MCP, and HTTP substrate operators"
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

export function DevelopersApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const p = location.pathname;

  const navItems = [
    { id: 'explorer', label: 'API & Operations', href: '/developers', icon: <Code2 size={16} />, active: p === '/developers' || p === '/developers/' },
    { id: 'proofs', label: 'Storage Proofs', href: '/developers/proofs', icon: <FlaskConical size={16} />, active: p.startsWith('/developers/proofs') },
    { id: 'architecture', label: 'Architecture', href: '/developers/architecture', icon: <Cpu size={16} />, active: p.startsWith('/developers/architecture') },
    { id: 'credentials', label: 'Keys & Settings', href: '/developers/credentials', icon: <KeyRound size={16} />, active: p.startsWith('/developers/credentials') },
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
      <WorkspaceRuntime resetKey={location.key}>
        <Routes>
          <Route path="/developers" element={<ApiExplorer />} />
          <Route path="/developers/" element={<ApiExplorer />} />
          <Route path="/developers/proofs" element={<StorageProofView />} />
          <Route path="/developers/architecture" element={<ArchitectureView />} />
          <Route path="/developers/credentials" element={<SettingsView />} />
          <Route path="*" element={<Navigate to="/developers" replace />} />
        </Routes>
      </WorkspaceRuntime>
    </AppChrome>
  );
}
