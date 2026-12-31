import { useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, Code2, Cpu, FlaskConical, KeyRound, Plus, Trash2 } from 'lucide-react';
import { defaultClient, useResource, workspaceApi } from '@laplace/sdk';
import { ActionConfirmDialog, AppChrome, Badge, BentoCell, BentoGrid, Button, DataGrid, Input, SheetCard, StateFrame } from '@laplace/ui';
import { ArchitecturePage } from './ArchitecturePage.js';
import { DeveloperApiExplorer } from './DeveloperApiExplorer.js';
import { ProofsPage } from './ProofsPage.js';
import styles from './DevelopersApp.module.css';

function CredentialsView() {
  const keys = useResource({ key: 'dev:keys', read: (s) => workspaceApi.billingKeys({ signal: s }) });
  const [newName, setNewName] = useState('');
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [revokeId, setRevokeId] = useState<string | null>(null);

  const raw = keys.data as { keys?: Record<string, unknown>[]; items?: Record<string, unknown>[] } | null;
  const rows = raw?.keys ?? raw?.items ?? [];

  async function createKey() {
    const label = newName.trim();
    if (!label) return;
    setBusy(true);
    setErr(null);
    setCreatedSecret(null);
    try {
      const res = await workspaceApi.createBillingKey(label);
      const secret = String(res.key ?? res.secret ?? res.api_key ?? '');
      setCreatedSecret(secret || JSON.stringify(res));
      setNewName('');
      keys.reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard title="Scoped API Keys & Credentials" subtitle="Issue and revoke workload and MCP bearer credentials for this workspace">
          <div className={styles.stack}>
            <div className={styles.inlineBar}>
              <div className={styles.growInput}>
                <Input
                  aria-label="New API key name"
                  placeholder="Key label (e.g. local-mcp-agent, ci-reader)…"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') void createKey(); }}
                />
              </div>
              <Button variant="primary" size="sm" icon={<Plus size={13} />} disabled={busy || !newName.trim()} onClick={() => void createKey()}>
                Create Key
              </Button>
            </div>
            {err && <Badge tone="refuted">{err}</Badge>}
            {createdSecret && (
              <div className={styles.stack}>
                <Badge tone="confirmed">Copy this secret now — it will not be shown again.</Badge>
                <pre><code>{createdSecret}</code></pre>
              </div>
            )}
            <StateFrame status={keys.status} error={keys.error} emptyMessage="No active API keys issued for this workspace." onRetry={() => keys.reload()}>
              <DataGrid
                label="API keys"
                rows={rows}
                rowKey={(r, i) => String(r.id ?? r.keyId ?? i)}
                columns={[
                  { key: 'name', label: 'Name', render: (r) => <strong>{String(r.name ?? r.label ?? 'Unnamed key')}</strong> },
                  { key: 'prefix', label: 'Prefix', render: (r) => <code>{String(r.prefix ?? r.keyPrefix ?? '—')}</code> },
                  { key: 'scope', label: 'Scope', render: (r) => <Badge tone="accent">{String(r.scope ?? r.role ?? 'standard')}</Badge> },
                  { key: 'status', label: 'Status', render: (r) => <Badge tone="confirmed">{String(r.status ?? 'active')}</Badge> },
                  {
                    key: 'act',
                    label: 'Action',
                    render: (r) => {
                      const id = String(r.id ?? r.keyId ?? '');
                      return id ? (
                        <Button size="sm" variant="danger" icon={<Trash2 size={12} />} onClick={() => setRevokeId(id)}>
                          Revoke
                        </Button>
                      ) : null;
                    },
                  },
                ]}
              />
            </StateFrame>
          </div>
          <ActionConfirmDialog
            open={revokeId !== null}
            title="Revoke API key?"
            summary="Any MCP client or script authenticating with this bearer key will be immediately rejected."
            effects={[`Key ID: ${revokeId}`]}
            confirmLabel="Revoke Key"
            destructive
            onCancel={() => setRevokeId(null)}
            onConfirm={() => {
              const target = revokeId;
              setRevokeId(null);
              if (!target) return;
              void workspaceApi
                .revokeBillingKey(target)
                .then(() => keys.reload())
                .catch((e: unknown) => setErr(e instanceof Error ? e.message : String(e)));
            }}
          />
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
