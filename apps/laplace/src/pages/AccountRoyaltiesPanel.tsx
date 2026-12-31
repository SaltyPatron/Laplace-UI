import { useMemo, useState } from 'react';
import { Coins, Plus } from 'lucide-react';
import { defaultClient, useResource } from '@laplace/sdk';
import { Badge, BentoCell, Button, DataGrid, Input, Select, SheetCard, StateFrame } from '@laplace/ui';
import styles from './Pages.module.css';

interface RoyaltyEntry {
  quote_id: string;
  source_id: string;
  source_owner_tenant?: string | null;
  service_id: string;
  payer_tenant: string;
  share_bp: number;
  hit_count: number;
  royalty_cents: number;
  executed_at?: string | null;
}

interface RoyaltiesResponse {
  total_royalty_cents?: number;
  entries?: RoyaltyEntry[];
}

interface WitnessPayee {
  witness_id: string;
  owner_tenant?: string | null;
  license_kind: string;
  display_name: string;
  updated_at: string;
}

function fmtCents(cents?: number | null): string {
  if (cents == null || !Number.isFinite(cents)) return '$0.00';
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(cents / 100);
}

export function AccountRoyaltiesPanel({ tenantId, userId }: { tenantId?: string; userId?: string }) {
  const [loaded, setLoaded] = useState(false);
  const [witnessId, setWitnessId] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [licenseKind, setLicenseKind] = useState<'royalty_bearing' | 'open_license'>('royalty_bearing');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const royalties = useResource({
    key: `acct:royalties:${tenantId ?? ''}:${userId ?? ''}`,
    enabled: Boolean(userId) && loaded,
    read: (s) => defaultClient.getJson<RoyaltiesResponse>('/v1/billing/royalties', { signal: s }),
  });

  const payees = useResource({
    key: `acct:payees:${tenantId ?? ''}:${userId ?? ''}`,
    enabled: Boolean(userId) && loaded,
    read: (s) => defaultClient.getJson<{ payees?: WitnessPayee[] }>('/v1/billing/payees', { signal: s }),
  });

  const entries = royalties.data?.entries ?? [];
  const payeeRows = payees.data?.payees ?? [];

  const reconciliation = useMemo(() => {
    const groups = new Map<string, { quote: string; payer: string; sum: number; valid: boolean }>();
    for (const row of entries) {
      const key = `${row.payer_tenant}:${row.quote_id}`;
      const g = groups.get(key) ?? { quote: row.quote_id, payer: row.payer_tenant, sum: 0, valid: true };
      const bp = Number(row.share_bp);
      g.valid = g.valid && Number.isInteger(bp) && bp >= 0;
      g.sum += bp;
      groups.set(key, g);
    }
    return [...groups.values()];
  }, [entries]);

  async function registerPayee() {
    if (!witnessId.trim() || !userId) return;
    setBusy(true);
    setMsg(null);
    try {
      await defaultClient.postJson('/v1/billing/payees', {
        witness_id: witnessId.trim(),
        display_name: displayName.trim() || undefined,
        license_kind: licenseKind,
        owner_tenant: licenseKind === 'royalty_bearing' ? tenantId : undefined,
      });
      setWitnessId('');
      setDisplayName('');
      setMsg('Registered witness payee.');
      payees.reload();
      royalties.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <BentoCell span={12}>
      <SheetCard
        title="Creator Source Royalties & Witness Payees"
        subtitle="Two-sided attribution ledger (share_bp / 10000) and witness payee registration"
        icon={<Coins size={16} />}
        actions={
          <Button size="sm" variant={loaded ? 'ghost' : 'primary'} onClick={() => setLoaded((v) => !v)}>
            {loaded ? 'Hide Royalties Ledger' : 'Load Royalties & Payees'}
          </Button>
        }
      >
        {!userId ? (
          <p className={styles.heroSub}>Sign in to inspect source royalties and manage witness payees for this workspace.</p>
        ) : !loaded ? (
          <p className={styles.heroSub}>Load the royalties ledger to reconcile quote allocations and register 32-hex witness identities as royalty-bearing or open-license.</p>
        ) : (
          <div className={styles.stack}>
            <div className={styles.rowBar}>
              <Badge tone="confirmed">Total Attributed: {fmtCents(royalties.data?.total_royalty_cents)}</Badge>
              {reconciliation.map((g) => (
                <Badge key={`${g.payer}:${g.quote}`} tone={!g.valid || g.sum > 10000 ? 'refuted' : g.sum === 10000 ? 'confirmed' : 'neutral'}>
                  {g.quote.slice(0, 8)}… · {g.sum}/10000 bp
                </Badge>
              ))}
            </div>

            <StateFrame status={royalties.status} error={royalties.error} emptyMessage="No royalty entries recorded for this workspace yet." onRetry={() => royalties.reload()}>
              <DataGrid
                label="Creator source royalties"
                rows={entries}
                rowKey={(r, i) => `${r.quote_id}:${r.source_id}:${i}`}
                columns={[
                  { key: 'quote', label: 'Quote', render: (r) => <code>{r.quote_id.slice(0, 12)}</code> },
                  { key: 'source', label: 'Source', render: (r) => <code>{r.source_id.slice(0, 12)}</code> },
                  { key: 'service', label: 'Service', render: (r) => <Badge>{r.service_id}</Badge> },
                  { key: 'payer', label: 'Payer', render: (r) => <span>{r.payer_tenant}</span> },
                  { key: 'share', label: 'Share', render: (r) => <code>{r.share_bp} / 10000</code> },
                  { key: 'hits', label: 'Hits', render: (r) => <code>{Number(r.hit_count).toLocaleString()}</code> },
                  { key: 'royalty', label: 'Royalty', render: (r) => <strong>{fmtCents(r.royalty_cents)}</strong> },
                  { key: 'date', label: 'Executed', render: (r) => <code>{r.executed_at ? new Date(r.executed_at).toLocaleString() : '—'}</code> },
                ]}
              />
            </StateFrame>

            <div className={styles.rowBar}>
              <Input aria-label="Witness ID (32 hex)" placeholder="32-hex witness ID…" value={witnessId} onChange={(e) => setWitnessId(e.target.value)} />
              <Input aria-label="Payee display name" placeholder="Display name (optional)…" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
              <Select aria-label="License kind" value={licenseKind} onChange={(e) => setLicenseKind(e.target.value as 'royalty_bearing' | 'open_license')}>
                <option value="royalty_bearing">Royalty-bearing</option>
                <option value="open_license">Open-license</option>
              </Select>
              <Button size="sm" variant="primary" icon={<Plus size={12} />} disabled={busy || !witnessId.trim()} onClick={() => void registerPayee()}>
                Register Payee
              </Button>
            </div>
            {msg && <Badge tone="accent">{msg}</Badge>}

            <StateFrame status={payees.status} error={payees.error} emptyMessage="No witness payees registered for this workspace." onRetry={() => payees.reload()}>
              <DataGrid
                label="Witness payees"
                rows={payeeRows}
                rowKey={(p) => p.witness_id}
                columns={[
                  { key: 'name', label: 'Display Name', render: (p) => <strong>{p.display_name || '—'}</strong> },
                  { key: 'id', label: 'Witness ID', render: (p) => <code>{p.witness_id}</code> },
                  { key: 'license', label: 'License', render: (p) => <Badge tone={p.license_kind === 'royalty_bearing' ? 'accent' : 'confirmed'}>{p.license_kind}</Badge> },
                  { key: 'updated', label: 'Updated', render: (p) => <code>{new Date(p.updated_at).toLocaleString()}</code> },
                ]}
              />
            </StateFrame>
          </div>
        )}
      </SheetCard>
    </BentoCell>
  );
}
