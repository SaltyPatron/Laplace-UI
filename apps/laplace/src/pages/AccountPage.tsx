import { useState } from 'react';
import { KeyRound, Plus, Trash2 } from 'lucide-react';
import { defaultClient, useResource, workspaceApi } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, JsonInspector, SheetCard, StateFrame, ThemeStudio } from '@laplace/ui';
import styles from './Pages.module.css';

export function AccountPage() {
  const [newKeyLabel, setNewKeyLabel] = useState('');
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyErr, setKeyErr] = useState<string | null>(null);
  const [wsStatus, setWsStatus] = useState<string | null>(null);

  const me = useResource({ key: 'account:me', read: (s) => workspaceApi.me({ signal: s }) });
  const account = useResource({
    key: `account:ws:${me.data?.user?.id ?? 'anon'}`,
    enabled: Boolean(me.data?.user),
    read: (s) => workspaceApi.account({ signal: s }),
  });
  const keys = useResource({
    key: `account:keys:${me.data?.user?.id ?? 'anon'}`,
    enabled: Boolean(me.data?.user),
    read: (s) => workspaceApi.billingKeys({ signal: s }),
  });
  const plans = useResource({ key: 'account:plans', read: (s) => workspaceApi.billingPlans({ signal: s }) });
  const usage = useResource({ key: 'account:usage', read: (s) => workspaceApi.billingUsage({ signal: s }) });
  const royalties = useResource({ key: 'account:royalties', read: (s) => workspaceApi.royalties({ signal: s }) });

  const planRows = (plans.data as { plans?: Record<string, unknown>[] } | null)?.plans ?? [];
  const keyRows = (keys.data?.keys ?? (Array.isArray(keys.data) ? keys.data : [])) as Record<string, unknown>[];
  const user = me.data?.user;

  async function switchWorkspace(tenantId: string) {
    setWsStatus('Switching workspace…');
    try {
      await workspaceApi.selectWorkspace(tenantId);
      setWsStatus('Workspace updated.');
      account.reload();
    } catch (err) {
      setWsStatus(err instanceof Error ? err.message : String(err));
    }
  }

  async function createKey() {
    if (!newKeyLabel.trim()) return;
    setKeyBusy(true);
    setKeyErr(null);
    try {
      const res = await workspaceApi.createBillingKey(newKeyLabel.trim());
      const secret = String(res.key ?? res.secret ?? res.api_key ?? '');
      setCreatedSecret(secret || JSON.stringify(res));
      setNewKeyLabel('');
      keys.reload();
    } catch (err) {
      setKeyErr(err instanceof Error ? err.message : String(err));
    } finally {
      setKeyBusy(false);
    }
  }

  async function revokeKey(id: string) {
    setKeyBusy(true);
    setKeyErr(null);
    try {
      await workspaceApi.revokeBillingKey(id);
      keys.reload();
    } catch (err) {
      setKeyErr(err instanceof Error ? err.message : String(err));
    } finally {
      setKeyBusy(false);
    }
  }

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title="Theme Studio & Substrate Persistence"
          subtitle="Defaults to your OS theme · Choose a preset suite or craft custom WCAG-safe colors and save them into Laplace"
        >
          <ThemeStudio
            onSaveToSubstrate={async (theme) => {
              const res = await defaultClient.admitTheme(theme);
              return { contentId: res.content_id || res.file_id };
            }}
          />
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard title="Active Identity & Workspaces" subtitle="Authenticated OAuth profile and tenant memberships">
          <StateFrame status={me.status} error={me.error} onRetry={() => me.reload()}>
            {me.data && (
              <>
                <div className={styles.rowBar}>
                  <Badge tone={me.data.authenticated ? 'confirmed' : 'neutral'}>
                    {me.data.authenticated ? 'Signed in' : 'Anonymous'}
                  </Badge>
                  {user?.displayName && <strong>{user.displayName}</strong>}
                  {user?.email && <Badge>{user.email}</Badge>}
                  {user?.provider && <Badge tone="accent">{user.provider}</Badge>}
                </div>
                {wsStatus && <p className={styles.heroSub}>{wsStatus}</p>}
                {account.data && account.data.workspaces.length > 0 && (
                  <DataGrid
                    label="Workspaces"
                    rows={account.data.workspaces}
                    rowKey={(w) => w.tenantId}
                    columns={[
                      { key: 'name', label: 'Workspace', render: (w) => <strong>{w.displayName}</strong> },
                      { key: 'role', label: 'Role', render: (w) => <Badge tone="accent">{w.role}</Badge> },
                      {
                        key: 'active',
                        label: 'Status',
                        render: (w) =>
                          w.tenantId === account.data?.tenantId ? (
                            <Badge tone="confirmed">Current</Badge>
                          ) : (
                            <Button size="sm" variant="ghost" onClick={() => void switchWorkspace(w.tenantId)}>
                              Switch
                            </Button>
                          ),
                      },
                    ]}
                  />
                )}
              </>
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard title="API Keys & Programmatic Access" subtitle="Create and revoke workspace API keys for CLI, SDK, and MCP" icon={<KeyRound size={16} />}>
          <div className={styles.searchRow}>
            <div className={styles.searchInput}>
              <Input
                placeholder="New key label (e.g. desktop-cli)…"
                value={newKeyLabel}
                onChange={(e) => setNewKeyLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void createKey();
                }}
              />
            </div>
            <Button variant="primary" size="sm" icon={<Plus size={13} />} disabled={keyBusy || !newKeyLabel.trim()} onClick={() => void createKey()}>
              Create Key
            </Button>
          </div>
          {keyErr && <Badge tone="refuted">{keyErr}</Badge>}
          {createdSecret && (
            <div>
              <Badge tone="confirmed">Key created — copy now (shown once):</Badge>
              <pre>
                <code>{createdSecret}</code>
              </pre>
            </div>
          )}
          <StateFrame status={keys.status} error={keys.error} emptyMessage="No API keys issued for this workspace yet." onRetry={() => keys.reload()}>
            <DataGrid
              label="Workspace API keys"
              rows={keyRows}
              rowKey={(k, i) => String(k.id ?? k.key_id ?? k.prefix ?? i)}
              columns={[
                { key: 'label', label: 'Label', render: (k) => <strong>{String(k.label ?? k.name ?? 'Unnamed key')}</strong> },
                { key: 'prefix', label: 'Prefix', render: (k) => <code>{String(k.prefix ?? k.key_prefix ?? 'lp_…')}</code> },
                { key: 'status', label: 'State', render: (k) => <Badge tone={k.revoked ? 'refuted' : 'confirmed'}>{k.revoked ? 'Revoked' : 'Active'}</Badge> },
                {
                  key: 'revoke',
                  label: 'Action',
                  render: (k) => {
                    const id = String(k.id ?? k.key_id ?? '');
                    return id && !k.revoked ? (
                      <Button size="sm" variant="danger" icon={<Trash2 size={12} />} disabled={keyBusy} onClick={() => void revokeKey(id)}>
                        Revoke
                      </Button>
                    ) : (
                      '—'
                    );
                  },
                },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={12}>
        <SheetCard title="Plans, Metered Usage & Publisher Royalties" subtitle="Billing entitlements and evidence settlement">
          <StateFrame status={usage.status} error={usage.error} onRetry={() => usage.reload()}>
            {planRows.length > 0 && (
              <DataGrid
                label="Available plans"
                rows={planRows}
                rowKey={(p, i) => String(p.id ?? p.planId ?? i)}
                columns={[
                  { key: 'name', label: 'Plan', render: (p) => <strong>{String(p.name ?? p.displayName ?? p.id ?? '—')}</strong> },
                  { key: 'tier', label: 'Tier', render: (p) => <Badge tone="accent">{String(p.tier ?? p.code ?? 'standard')}</Badge> },
                  { key: 'price', label: 'Price', render: (p) => String(p.price ?? p.monthlyUsd ?? '—') },
                ]}
              />
            )}
            <JsonInspector data={{ usage: usage.data, royalties: royalties.data }} label="Usage & Publisher Royalties" initialDepth={2} />
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}
