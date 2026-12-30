import { useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Code2, FlaskConical, KeyRound } from 'lucide-react';
import { adminApi, defaultClient, entityApi, searchApi, useResource, workspaceApi } from '@laplace/sdk';
import { AppChrome, BentoCell, BentoGrid, Button, Input, JsonInspector, SheetCard, StateFrame } from '@laplace/ui';

/**
 * Split-pane Entity & JSON Explorer (#2152, #2099):
 * Bounded JsonInspector keeps HTTP/MCP/CLI catalogs immediately reachable instead of 50,000px down.
 */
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
      <BentoCell span={7}>
        <SheetCard
          title="Live Substrate Entity Read"
          subtitle="Bounded JsonInspector keeps response & catalog usable together (#2152)"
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
            Read entity JSON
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

      <BentoCell span={5}>
        <SheetCard title="Operations & Contracts Catalog" subtitle="Filter HTTP / MCP / SQL operations (#2099)">
          <Input
            type="search"
            placeholder="Filter catalog (e.g. highway, media, chess)…"
            value={catalogFilter}
            onChange={(e) => setCatalogFilter(e.target.value)}
          />
          <StateFrame status={catalog.status} error={catalog.error} onRetry={() => catalog.reload()}>
            <JsonInspector data={ops} label="Operations catalog" initialDepth={1} />
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

function CredentialsView() {
  const keys = useResource({ key: 'dev:keys', read: (s) => workspaceApi.billingKeys({ signal: s }) });
  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard title="Scoped API Keys & Credentials" subtitle="Manage workload and MCP bearer credentials (#2098)">
          <StateFrame status={keys.status} error={keys.error} onRetry={() => keys.reload()}>
            <JsonInspector data={keys.data} label="API keys" />
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

function ProofsView() {
  const [text, setText] = useState('255');
  const [active, setActive] = useState('255');
  const proof = useResource({
    key: `dev:proof:${active}`,
    enabled: active.length > 0,
    read: (s) => searchApi.storageProof(active, { signal: s }),
  });

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard title="Interactive Merkle Storage Proof" subtitle="Verify BLAKE3 composition, S³ coordinates, and deduplication (#2091)">
          <Input
            value={text}
            placeholder="Enter any string (e.g. 255, cumulonimbus)…"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setActive(text);
            }}
          />
          <Button variant="primary" size="sm" onClick={() => setActive(text)}>
            Compute Storage Proof
          </Button>
          <StateFrame status={proof.status} error={proof.error} onRetry={() => proof.reload()}>
            {proof.data && <JsonInspector data={proof.data} label="Storage proof" />}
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
    { id: 'explorer', label: 'API Explorer', href: '/developers/', icon: <Code2 size={16} />, active: p === '/' || p === '' },
    { id: 'credentials', label: 'Credentials', href: '/developers/credentials', icon: <KeyRound size={16} />, active: p.startsWith('/credentials') },
    { id: 'proofs', label: 'Storage Proofs', href: '/developers/proofs', icon: <FlaskConical size={16} />, active: p.startsWith('/proofs') },
    { id: 'openapi', label: 'OpenAPI Spec', href: '/openapi/v1.json', icon: <BookOpen size={16} />, active: false },
  ];

  const handleNav = (href: string) => {
    if (href.startsWith('/developers')) navigate(href.slice(11) || '/');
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
        <Route path="/" element={<ApiExplorer />} />
        <Route path="/credentials" element={<CredentialsView />} />
        <Route path="/proofs" element={<ProofsView />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppChrome>
  );
}
