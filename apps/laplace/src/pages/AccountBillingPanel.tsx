import { useEffect, useState } from 'react';
import { CreditCard, Mail, Trash2 } from 'lucide-react';
import { defaultClient, useResource, workspaceApi } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, Select, SheetCard, StateFrame } from '@laplace/ui';
import styles from './Pages.module.css';

interface PlanRow {
  plan_id?: string;
  id?: string;
  name?: string;
  description?: string;
  monthly_price_cents?: number | null;
  currency?: string;
  active?: boolean;
}

interface ServiceRow {
  service_id: string;
  display_name?: string;
  unit?: string;
  unit_price_cents?: number;
  base_fee_cents?: number;
  currency?: string;
  active?: boolean;
}

interface UsageEntry {
  serviceId: string;
  units: number;
  amountCents: number;
  executedAt?: string;
  quoteId?: string;
}

interface PatreonStatus {
  oauth_configured: boolean;
  linked: boolean;
  tier?: string | null;
  pledge_cents?: number;
  status?: string;
  patreon_email?: string | null;
  granted_packages?: string[];
}

function fmtCents(cents?: number | null, currency = 'usd'): string {
  if (cents == null || !Number.isFinite(cents)) return '—';
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100);
}

export function AccountBillingPanel({ tenantId, userId, onWorkspaceJoined }: { tenantId?: string; userId?: string; onWorkspaceJoined: () => void }) {
  const [inviteToken, setInviteToken] = useState('');
  const [invitePreview, setInvitePreview] = useState<{ workspaceName: string; role: string; invitedBy: string; expiresAt: string } | null>(null);
  const [inviteMsg, setInviteMsg] = useState<string | null>(null);

  const [rcptKind, setRcptKind] = useState<'file' | 'turn'>('file');
  const [rcptId, setRcptId] = useState('');
  const [rcptSession, setRcptSession] = useState('');
  const [rcptReview, setRcptReview] = useState<{ id: string; recordedAt: string; version: string | null } | null>(null);
  const [rcptMsg, setRcptMsg] = useState<string | null>(null);
  const [billMsg, setBillMsg] = useState<string | null>(null);

  useEffect(() => {
    const hash = window.location.hash;
    const m = /join=([^&]+)/.exec(hash);
    if (m?.[1]) setInviteToken(decodeURIComponent(m[1]));
  }, []);

  const plans = useResource({ key: 'acct:plans', read: (s) => workspaceApi.billingPlans({ signal: s }) });
  const catalog = useResource({ key: 'acct:catalog', read: (s) => defaultClient.getJson<{ data?: ServiceRow[] }>('/v1/billing/catalog', { signal: s }) });
  const usage = useResource({ key: 'acct:usage', enabled: Boolean(userId), read: (s) => workspaceApi.billingUsage({ signal: s }) });
  const patreon = useResource({ key: 'acct:patreon', enabled: Boolean(userId), read: (s) => defaultClient.getJson<PatreonStatus>('/v1/billing/patreon/status', { signal: s }) });

  const planRows = ((plans.data as { data?: PlanRow[]; plans?: PlanRow[] } | null)?.data ?? (plans.data as { plans?: PlanRow[] } | null)?.plans ?? []).filter((p) => p.active !== false);
  const serviceRows = (catalog.data?.data ?? []).filter((s) => s.active !== false);
  const usageEntries = ((usage.data as { entries?: UsageEntry[] } | null)?.entries ?? []);

  async function subscribe(planId: string) {
    setBillMsg(null);
    try {
      const res = await defaultClient.postJson<{ stripe_checkout_url?: string; status?: string }>(`/v1/billing/plans/${encodeURIComponent(planId)}/subscribe`, { tenant: tenantId });
      if (res.stripe_checkout_url) window.location.assign(res.stripe_checkout_url);
      else setBillMsg(`Subscription status: ${res.status ?? 'pending'}`);
    } catch (e) {
      setBillMsg(e instanceof Error ? e.message : String(e));
    }
  }

  async function openPortal() {
    setBillMsg(null);
    try {
      const res = await defaultClient.postJson<{ url?: string }>('/v1/billing/portal', {});
      if (res.url) window.location.assign(res.url);
    } catch (e) {
      setBillMsg(e instanceof Error ? e.message : String(e));
    }
  }

  async function connectPatreon() {
    setBillMsg(null);
    try {
      const res = await defaultClient.getJson<{ authorize_url?: string }>('/v1/billing/patreon/connect');
      if (res.authorize_url) window.location.assign(res.authorize_url);
    } catch (e) {
      setBillMsg(e instanceof Error ? e.message : String(e));
    }
  }

  async function previewInvite() {
    if (!inviteToken.trim()) return;
    setInviteMsg(null);
    try {
      setInvitePreview(await defaultClient.postJson('/v1/account/invitations/preview', { token: inviteToken.trim() }));
    } catch (e) {
      setInviteMsg(e instanceof Error ? e.message : String(e));
    }
  }

  async function acceptInvite() {
    if (!inviteToken.trim()) return;
    setInviteMsg(null);
    try {
      const res = await defaultClient.postJson<{ tenantId: string }>('/v1/account/invitations/accept', { token: inviteToken.trim() });
      await workspaceApi.selectWorkspace(res.tenantId);
      setInvitePreview(null);
      setInviteToken('');
      setInviteMsg('Joined workspace and switched context.');
      onWorkspaceJoined();
    } catch (e) {
      setInviteMsg(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleReceipt(remove: boolean) {
    if (!tenantId || !userId || !/^[0-9a-f]{32}$/i.test(rcptId.trim())) return;
    setRcptMsg(null);
    try {
      const res = await defaultClient.postJson<{ id: string; recordedAt: string; version: string | null; removed: boolean }>(
        `/v1/account/receipts/${remove ? 'remove' : 'review'}`,
        { tenantId, userId, kind: rcptKind, id: rcptId.trim(), session: rcptKind === 'turn' ? rcptSession.trim() : null, version: rcptReview?.version },
      );
      if (!remove) setRcptReview(res);
      else {
        setRcptReview(null);
        setRcptId('');
        setRcptMsg(`Removed ${rcptKind} receipt ${res.id}.`);
      }
    } catch (e) {
      setRcptMsg(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <BentoGrid>
      <BentoCell span={6}>
        <SheetCard title="Workspace Invitation (#join=)" subtitle="Preview and accept a workspace invitation token" icon={<Mail size={16} />}>
          <div className={styles.searchRow}>
            <div className={styles.searchInput}>
              <Input aria-label="Invitation token" placeholder="Paste workspace invitation token…" value={inviteToken} onChange={(e) => setInviteToken(e.target.value)} />
            </div>
            <Button size="sm" variant="secondary" disabled={!inviteToken.trim()} onClick={() => void previewInvite()}>Preview</Button>
          </div>
          {invitePreview && (
            <div className={styles.rowBar}>
              <Badge tone="accent">{invitePreview.workspaceName} ({invitePreview.role}) · by {invitePreview.invitedBy}</Badge>
              <Button size="sm" variant="primary" onClick={() => void acceptInvite()}>Accept Invitation</Button>
            </div>
          )}
          {inviteMsg && <Badge tone="confirmed">{inviteMsg}</Badge>}
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard title="Remove Private Receipt" subtitle="Permanently remove a saved file-admission or chat-turn receipt from your workspace" icon={<Trash2 size={16} />}>
          <div className={styles.rowBar}>
            <Select
              aria-label="Receipt type"
              value={rcptKind}
              onChange={(e) => { setRcptKind(e.target.value as 'file' | 'turn'); setRcptReview(null); }}
              options={[{ value: 'file', label: 'File admission' }, { value: 'turn', label: 'Chat turn' }]}
            />
            {rcptKind === 'turn' && <Input aria-label="Session ID" placeholder="Conversation session ID" value={rcptSession} onChange={(e) => setRcptSession(e.target.value)} />}
            <Input aria-label="32-hex Receipt ID" placeholder="32-hex BLAKE3 receipt ID…" value={rcptId} onChange={(e) => { setRcptId(e.target.value); setRcptReview(null); }} />
          </div>
          <div className={styles.rowBar}>
            {!rcptReview ? (
              <Button size="sm" variant="secondary" disabled={!/^[0-9a-f]{32}$/i.test(rcptId.trim())} onClick={() => void handleReceipt(false)}>
                Review Receipt
              </Button>
            ) : (
              <>
                <Badge tone="contested">Recorded {new Date(rcptReview.recordedAt).toLocaleString()}</Badge>
                <Button size="sm" variant="danger" onClick={() => void handleReceipt(true)}>Permanently Remove</Button>
                <Button size="sm" variant="ghost" onClick={() => setRcptReview(null)}>Cancel</Button>
              </>
            )}
          </div>
          {rcptMsg && <Badge tone="accent">{rcptMsg}</Badge>}
        </SheetCard>
      </BentoCell>

      <BentoCell span={12}>
        <SheetCard
          title="Plans, Patreon Membership & Stripe Billing"
          subtitle="Every plan accesses the same shared substrate knowledge; tiers govern concurrency and allowances"
          icon={<CreditCard size={16} />}
          actions={
            <>
              <Button size="sm" variant="secondary" onClick={() => void openPortal()}>Stripe Billing Portal</Button>
              {patreon.data?.oauth_configured && !patreon.data.linked && (
                <Button size="sm" variant="primary" onClick={() => void connectPatreon()}>Connect Patreon</Button>
              )}
            </>
          }
        >
          {billMsg && <Badge tone="accent">{billMsg}</Badge>}
          {patreon.data && (
            <div className={styles.rowBar}>
              <Badge tone={patreon.data.linked ? 'confirmed' : 'neutral'}>
                Patreon: {patreon.data.linked ? `${patreon.data.tier ?? 'Patron'} (${fmtCents(patreon.data.pledge_cents)}/mo)` : 'Not linked'}
              </Badge>
              {(patreon.data.granted_packages ?? []).map((pkg) => <Badge key={pkg} tone="accent">{pkg}</Badge>)}
            </div>
          )}
          <StateFrame status={plans.status} error={plans.error} emptyMessage="No billing plans returned." onRetry={() => plans.reload()}>
            <DataGrid
              label="Subscription plans"
              rows={planRows}
              rowKey={(p, i) => String(p.plan_id ?? p.id ?? i)}
              columns={[
                { key: 'name', label: 'Plan', render: (p) => <strong>{p.name ?? p.plan_id ?? '—'}</strong> },
                { key: 'price', label: 'Monthly', render: (p) => <code>{fmtCents(p.monthly_price_cents, p.currency)}</code> },
                { key: 'desc', label: 'Description', render: (p) => <span>{p.description ?? '—'}</span> },
                {
                  key: 'sub',
                  label: 'Action',
                  render: (p) => {
                    const pid = p.plan_id ?? p.id ?? '';
                    return pid ? <Button size="sm" variant="primary" onClick={() => void subscribe(pid)}>Subscribe</Button> : '—';
                  },
                },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard title={`Metered Services Catalog (${serviceRows.length})`}>
          <StateFrame status={catalog.status} error={catalog.error} emptyMessage="No metered services reported.">
            <DataGrid
              label="Metered services"
              rows={serviceRows}
              rowKey={(s) => s.service_id}
              columns={[
                { key: 'svc', label: 'Service', render: (s) => <strong>{s.display_name || s.service_id}</strong> },
                { key: 'unit', label: 'Unit', render: (s) => <code>{s.unit ?? 'call'}</code> },
                { key: 'price', label: 'Unit Price', render: (s) => <code>{fmtCents(s.unit_price_cents, s.currency)}</code> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard title={`Recorded Workspace Usage (${usageEntries.length})`}>
          <StateFrame status={usage.status} error={usage.error} emptyMessage="No metered usage recorded for this workspace.">
            <DataGrid
              label="Metered usage"
              rows={usageEntries}
              rowKey={(u, i) => `${u.serviceId}:${u.quoteId ?? i}`}
              columns={[
                { key: 'svc', label: 'Service', render: (u) => <code>{u.serviceId}</code> },
                { key: 'units', label: 'Units', render: (u) => <code>{u.units}</code> },
                { key: 'amt', label: 'Amount', render: (u) => <code>{fmtCents(u.amountCents)}</code> },
                { key: 'when', label: 'Executed', render: (u) => <span>{u.executedAt ? new Date(u.executedAt).toLocaleString() : '—'}</span> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}
