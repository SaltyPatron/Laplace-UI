import { defaultClient, useResource, workspaceApi } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, JsonInspector, SheetCard, StateFrame, ThemeStudio } from '@laplace/ui';

export function AccountPage() {
  const me = useResource({ key: 'account:me', read: (s) => workspaceApi.me({ signal: s }) });
  const plans = useResource({ key: 'account:plans', read: (s) => workspaceApi.billingPlans({ signal: s }) });
  const usage = useResource({ key: 'account:usage', read: (s) => workspaceApi.billingUsage({ signal: s }) });
  const royalties = useResource({ key: 'account:royalties', read: (s) => workspaceApi.royalties({ signal: s }) });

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
        <SheetCard title="Active Identity & Workspace">
          <StateFrame status={me.status} error={me.error} onRetry={() => me.reload()}>
            {me.data && (
              <div>
                <Badge tone={me.data.authenticated ? 'confirmed' : 'neutral'}>
                  {me.data.authenticated ? 'Signed in' : 'Anonymous'}
                </Badge>{' '}
                {me.data.devPrincipal && <Badge tone="accent">dev · {me.data.devPrincipal}</Badge>}
                <JsonInspector data={me.data} label="Identity details" />
              </div>
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard title="Usage, Plans & Publisher Royalties">
          <StateFrame status={usage.status} error={usage.error} onRetry={() => usage.reload()}>
            <JsonInspector data={{ usage: usage.data, plans: plans.data, royalties: royalties.data }} label="Billing & Royalties" />
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}
