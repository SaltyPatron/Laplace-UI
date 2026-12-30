import { defaultClient, useResource, workspaceApi } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, DataGrid, JsonInspector, SheetCard, StateFrame, ThemeStudio } from '@laplace/ui';

export function AccountPage() {
  const me = useResource({ key: 'account:me', read: (s) => workspaceApi.me({ signal: s }) });
  const account = useResource({
    key: `account:ws:${me.data?.user?.id ?? 'anon'}`,
    enabled: Boolean(me.data?.user),
    read: (s) => workspaceApi.account({ signal: s }),
  });
  const plans = useResource({ key: 'account:plans', read: (s) => workspaceApi.billingPlans({ signal: s }) });
  const usage = useResource({ key: 'account:usage', read: (s) => workspaceApi.billingUsage({ signal: s }) });
  const royalties = useResource({ key: 'account:royalties', read: (s) => workspaceApi.royalties({ signal: s }) });

  const planRows = ((plans.data as { plans?: Record<string, unknown>[] } | null)?.plans ?? []);
  const user = me.data?.user;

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
                <div>
                  <Badge tone={me.data.authenticated ? 'confirmed' : 'neutral'}>
                    {me.data.authenticated ? 'Signed in' : 'Anonymous'}
                  </Badge>{' '}
                  {user?.displayName && <strong>{user.displayName}</strong>}{' '}
                  {user?.email && <Badge>{user.email}</Badge>}{' '}
                  {user?.provider && <Badge tone="accent">{user.provider}</Badge>}
                </div>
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
                        label: 'Active',
                        render: (w) =>
                          w.tenantId === account.data?.tenantId ? <Badge tone="confirmed">Current</Badge> : '—',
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
            <details>
              <summary>Inspect usage &amp; royalty settlement receipts</summary>
              <JsonInspector data={{ usage: usage.data, royalties: royalties.data }} label="Usage & Royalties" initialDepth={1} />
            </details>
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}
