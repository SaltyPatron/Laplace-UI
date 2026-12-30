import { useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, CheckCircle2, Code2, FlaskConical, KeyRound, XCircle } from 'lucide-react';
import { adminApi, defaultClient, entityApi, searchApi, useResource, workspaceApi } from '@laplace/sdk';
import { AppChrome, Badge, BentoCell, BentoGrid, Button, DataGrid, Input, JsonInspector, SheetCard, StateFrame } from '@laplace/ui';
import styles from './DevelopersApp.module.css';

interface StorageProofShape {
  text?: string;
  root_id_hex?: string;
  perfcache_aligned?: boolean;
  invariants?: { key: string; label: string; passed: boolean; observed?: string }[];
  nodes?: {
    ordinal: number;
    label: string;
    tier: number;
    id_hex: string;
    radius?: number;
    hilbert_hex?: string;
  }[];
}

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
            {rows.length > 0 ? (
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
            ) : (
              <p>No API keys created yet for the active workspace.</p>
            )}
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

  const data = proof.data as StorageProofShape | null;
  const invariants = data?.invariants ?? [];
  const nodes = data?.nodes ?? [];

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard title="Interactive Merkle Storage Proof" subtitle="Verify BLAKE3 composition, S³ coordinates, Hilbert order, and RLE round-trip (#2091)">
          <div className={styles.proofBar}>
            <div className={styles.proofInput}>
              <Input
                value={text}
                placeholder="Enter any string (e.g. 255, cumulonimbus, 犬)…"
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setActive(text);
                }}
              />
            </div>
            <Button variant="primary" size="sm" onClick={() => setActive(text)}>
              Verify Proof
            </Button>
          </div>
          {data?.root_id_hex && (
            <div className={styles.proofSummary}>
              <Badge tone="accent">Root BLAKE3: {data.root_id_hex}</Badge>
              <Badge tone={data.perfcache_aligned ? 'confirmed' : 'contested'}>
                {data.perfcache_aligned ? 'ROM ↔ DB Perfcache Aligned' : 'Perfcache Drift'}
              </Badge>
              <a href={`/entity/${data.root_id_hex}`}>
                <Button size="sm" variant="secondary">Open Character Sheet</Button>
              </a>
            </div>
          )}
        </SheetCard>
      </BentoCell>

      <BentoCell span={5}>
        <SheetCard title="Verified Invariants" subtitle="Mathematical guarantees checked live on this decomposition">
          <StateFrame status={proof.status} error={proof.error} onRetry={() => proof.reload()}>
            <div className={styles.invariantList}>
              {invariants.map((inv) => (
                <div key={inv.key}>
                  <Badge tone={inv.passed ? 'confirmed' : 'refuted'}>
                    {inv.passed ? <CheckCircle2 size={12} /> : <XCircle size={12} />} {inv.passed ? 'PASS' : 'FAIL'} · {inv.key}
                  </Badge>{' '}
                  <strong>{inv.label}</strong>
                  {inv.observed && <p>{inv.observed}</p>}
                </div>
              ))}
            </div>
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={7}>
        <SheetCard title="Merkle DAG Nodes (S³ / B⁴)" subtitle="Exact leaves and composed ancestors emitted for this input">
          <StateFrame status={proof.status} error={proof.error} onRetry={() => proof.reload()}>
            <DataGrid
              label="Storage proof nodes"
              rows={nodes}
              rowKey={(n) => `${n.ordinal}:${n.id_hex}`}
              columns={[
                { key: 'ordinal', label: '#', render: (n) => String(n.ordinal) },
                { key: 'label', label: 'Surface', render: (n) => <strong>{n.label}</strong> },
                { key: 'tier', label: 'Tier', render: (n) => <Badge>T{n.tier}</Badge> },
                { key: 'id_hex', label: 'BLAKE3 ID', render: (n) => <code>{n.id_hex.slice(0, 14)}…</code> },
                { key: 'radius', label: '‖r₄‖', render: (n) => (n.radius != null ? n.radius.toFixed(6) : '—') },
                { key: 'hilbert', label: 'Hilbert', render: (n) => <code>{n.hilbert_hex?.slice(0, 12) ?? '—'}</code> },
              ]}
            />
            {proof.data && (
              <details>
                <summary>Inspect raw proof JSON</summary>
                <JsonInspector data={proof.data} label="Storage proof JSON" initialDepth={1} />
              </details>
            )}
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
