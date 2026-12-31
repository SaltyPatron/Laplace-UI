import { useState } from 'react';
import { RefreshCw, Server, Wrench } from 'lucide-react';
import { adminApi, useResource } from '@laplace/sdk';
import { ActionConfirmDialog, Badge, BentoCell, BentoGrid, Button, DataGrid, Input, SheetCard, StateFrame, Switch } from '@laplace/ui';
import styles from './AdminRepair.module.css';

function ManagedServiceCard({ name, title, description }: { name: string; title: string; description: string }) {
  const status = useResource({ key: `admin:svc:${name}`, read: (s) => adminApi.serviceStatus(name, { signal: s }) });
  const [confirmAct, setConfirmAct] = useState<'start' | 'stop' | 'restart' | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function runAction(act: 'start' | 'stop' | 'restart') {
    setBusy(true);
    setMsg(null);
    try {
      await adminApi.serviceAction(name, act);
      setMsg(`${act} accepted for ${title}.`);
      status.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      setConfirmAct(null);
    }
  }

  return (
    <SheetCard
      title={`Service · ${title}`}
      subtitle={description}
      icon={<Server size={16} />}
      actions={
        <Button size="sm" variant="ghost" icon={<RefreshCw size={13} />} onClick={() => status.reload()}>
          Refresh
        </Button>
      }
    >
      <div className={styles.stack}>
        {msg && <Badge tone="accent">{msg}</Badge>}
        <StateFrame status={status.status} error={status.error} onRetry={() => status.reload()}>
          {status.data && (
            <div className={styles.statusRow}>
              <Badge tone={status.data.activeState === 'active' ? 'confirmed' : 'contested'}>
                {status.data.activeState} · {status.data.subState}
              </Badge>
              <code>{status.data.unit}</code>
            </div>
          )}
        </StateFrame>
        <div className={styles.row}>
          {(['start', 'stop', 'restart'] as const).map((verb) => (
            <Button key={verb} size="sm" variant={verb === 'stop' ? 'danger' : 'secondary'} disabled={busy} onClick={() => setConfirmAct(verb)}>
              {verb[0]!.toUpperCase() + verb.slice(1)} {title}
            </Button>
          ))}
        </div>
      </div>
      <ActionConfirmDialog
        open={confirmAct !== null}
        title={`${confirmAct ?? ''} ${title} service?`}
        summary={`Sends ${confirmAct} to the host-managed ${title} service.`}
        effects={[`Service: ${name}`, `Action: ${confirmAct}`]}
        confirmLabel={`Confirm ${confirmAct ?? ''}`}
        onCancel={() => setConfirmAct(null)}
        onConfirm={() => { if (confirmAct) void runAction(confirmAct); }}
      />
    </SheetCard>
  );
}

export function AdminRepairServicesPanel() {
  const health = useResource({ key: 'admin:index-health', read: (s) => adminApi.indexHealth({ signal: s }) });
  const [vacTable, setVacTable] = useState('');
  const [vacAnalyze, setVacAnalyze] = useState(true);
  const [vacFull, setVacFull] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmOp, setConfirmOp] = useState<'reindex' | 'analyze' | 'vacuum' | null>(null);

  const invalidRows = health.data?.rows ?? [];

  async function executeOp(op: 'reindex' | 'analyze' | 'vacuum' | 'dryrun') {
    setBusy(op);
    setMsg(null);
    try {
      if (op === 'dryrun') {
        await adminApi.reindexInvalid(true);
        setMsg('Reindex dry run complete (no schema changes made).');
      } else if (op === 'reindex') {
        await adminApi.reindexInvalid(false);
        setMsg('Invalid indexes rebuilt.');
        health.reload();
      } else if (op === 'analyze') {
        await adminApi.analyzeSubstrate();
        setMsg('Substrate ANALYZE complete.');
      } else {
        const res = await adminApi.vacuum({ table: vacTable.trim() || undefined, full: vacFull, analyze: vacAnalyze, timeout_seconds: 21600 });
        setMsg(`VACUUM finished${res.elapsed_ms ? ` in ${res.elapsed_ms} ms` : ''}.`);
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
      setConfirmOp(null);
    }
  }

  return (
    <BentoGrid>
      <BentoCell span={6}>
        <ManagedServiceCard name="mcp" title="Laplace MCP" description="Connects assistant clients to substrate operations." />
      </BentoCell>
      <BentoCell span={6}>
        <ManagedServiceCard name="lichess" title="Lichess Bot" description="Managed Lichess engine daemon on this host." />
      </BentoCell>

      <BentoCell span={7}>
        <SheetCard
          title={`Index Health (${invalidRows.length} invalid)`}
          subtitle="Checks partitioned GIN/GiST/B-tree index validity via ops.index_health()"
          icon={<Wrench size={16} />}
          actions={
            <>
              <Button size="sm" variant="ghost" disabled={busy != null} onClick={() => void executeOp('dryrun')}>
                Dry Run
              </Button>
              <Button size="sm" variant="primary" disabled={busy != null || invalidRows.length === 0} onClick={() => setConfirmOp('reindex')}>
                Rebuild Invalid Indexes
              </Button>
              <Button size="sm" variant="ghost" icon={<RefreshCw size={13} />} onClick={() => health.reload()}>
                Refresh
              </Button>
            </>
          }
        >
          {msg && <Badge tone="accent">{msg}</Badge>}
          <StateFrame status={health.status} error={health.error} emptyMessage="All PostgreSQL indexes are valid." onRetry={() => health.reload()}>
            {invalidRows.length === 0 ? (
              <Badge tone="confirmed">All indexes healthy · 0 invalid</Badge>
            ) : (
              <DataGrid
                label="Invalid indexes"
                rows={invalidRows}
                rowKey={(h) => `${h.schema_name}.${h.index_name}`}
                columns={[
                  { key: 'idx', label: 'Index', render: (h) => <code>{h.index_name}</code> },
                  { key: 'tbl', label: 'Table', render: (h) => <strong>{h.table_name}</strong> },
                  { key: 'schema', label: 'Schema', render: (h) => <span>{h.schema_name}</span> },
                  { key: 'parts', label: 'Usable Parts', render: (h) => <Badge tone={h.leaf_count === 0 ? 'refuted' : 'neutral'}>{h.leaf_count}</Badge> },
                ]}
              />
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={5}>
        <SheetCard title="Database Maintenance (ANALYZE & VACUUM)" subtitle="Requires platform.maintain — affects shared database">
          <div className={styles.stack}>
            <div className={styles.row}>
              <Button size="sm" variant="secondary" disabled={busy != null} onClick={() => setConfirmOp('analyze')}>
                Refresh Statistics (ANALYZE)
              </Button>
            </div>
            <Input aria-label="Target table for VACUUM" placeholder="Table name (leave blank for entire database)" value={vacTable} onChange={(e) => setVacTable(e.target.value)} />
            <div className={styles.row}>
              <Switch checked={vacAnalyze} onChange={setVacAnalyze} label="Also ANALYZE" />
              <Switch checked={vacFull} onChange={setVacFull} label="VACUUM FULL (locks table)" />
            </div>
            <div className={styles.row}>
              <Button size="sm" variant={vacFull ? 'danger' : 'primary'} disabled={busy != null} onClick={() => setConfirmOp('vacuum')}>
                {busy === 'vacuum' ? 'Running VACUUM…' : 'Run VACUUM'}
              </Button>
            </div>
          </div>
        </SheetCard>
      </BentoCell>

      <ActionConfirmDialog
        open={confirmOp !== null}
        title={confirmOp === 'reindex' ? 'Rebuild all invalid indexes?' : confirmOp === 'analyze' ? 'Run ANALYZE on substrate?' : `Run VACUUM${vacFull ? ' FULL' : ''}?`}
        summary="This maintenance operation modifies shared PostgreSQL storage state."
        effects={[`Operation: ${confirmOp}`, vacTable ? `Table: ${vacTable}` : 'Scope: shared database']}
        confirmLabel="Confirm Maintenance"
        onCancel={() => setConfirmOp(null)}
        onConfirm={() => { if (confirmOp) void executeOp(confirmOp); }}
      />
    </BentoGrid>
  );
}
