import { useMemo, useState } from 'react';
import { Activity, RefreshCw, Square } from 'lucide-react';
import { adminApi, useResource } from '@laplace/sdk';
import { ActionConfirmDialog, Badge, BentoCell, BentoGrid, Button, DataGrid, Select, SheetCard, StateFrame, Switch } from '@laplace/ui';

interface ActivityRow {
  pid: number;
  is_self?: boolean;
  restricted?: boolean;
  usename?: string | null;
  application_name?: string | null;
  backend_type?: string | null;
  state?: string | null;
  wait_event_type?: string | null;
  wait_event?: string | null;
  query_seconds?: number | null;
  query?: string | null;
}

function fmtAge(sec?: number | null): string {
  if (sec == null) return '—';
  if (sec < 1) return '<1s';
  if (sec < 60) return `${Math.round(sec)}s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m ${Math.round(sec % 60)}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function AdminActivityPanel() {
  const [minSeconds, setMinSeconds] = useState(0);
  const [includeIdle, setIncludeIdle] = useState(false);
  const [busyPid, setBusyPid] = useState<number | null>(null);
  const [confirmKill, setConfirmKill] = useState<ActivityRow | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const act = useResource({
    key: `admin:activity:${minSeconds}:${includeIdle}`,
    read: (s) => adminApi.activity(minSeconds, includeIdle, 500, { signal: s }),
    isPartial: (data) => data.truncated_at != null,
    isEmpty: (data) => data.truncated_at == null && data.rows?.length === 0,
  });

  const rows = useMemo(() => {
    const raw = (act.data?.rows ?? []) as unknown as ActivityRow[];
    return [...raw].sort((a, b) => (b.query_seconds ?? 0) - (a.query_seconds ?? 0));
  }, [act.data]);
  const truncated = act.data?.truncated_at != null;
  const coverage = act.data?.rows ? {
    loaded: rows.length,
    total: truncated ? null : rows.length,
    truncated,
    scope: 'backends matching the current filters',
  } : undefined;

  async function signalBackend(row: ActivityRow, kind: 'cancel' | 'terminate') {
    setBusyPid(row.pid);
    setNotice(null);
    try {
      const res = kind === 'cancel' ? await adminApi.cancelBackend(row.pid) : await adminApi.terminateBackend(row.pid);
      const r0 = res.rows?.[0] as { signalled?: boolean; pid?: number; was_state?: string } | undefined;
      setNotice(
        r0?.signalled
          ? `${kind === 'cancel' ? 'Cancelled' : 'Terminated'} PID ${row.pid} (was ${r0.was_state ?? 'active'}).`
          : `PID ${row.pid} was not signalled.`,
      );
      act.reload();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyPid(null);
      setConfirmKill(null);
    }
  }

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title="PostgreSQL Live Activity"
          coverage={coverage}
          subtitle="Active & waiting substrate backends via ops.activity() — cancel slow queries or terminate stuck sessions"
          icon={<Activity size={16} />}
          actions={
            <>
              <Select
                aria-label="Minimum query age"
                value={String(minSeconds)}
                onChange={(e) => setMinSeconds(Number(e.target.value))}
                options={[
                  { value: '0', label: 'All ages' },
                  { value: '10', label: 'Over 10s' },
                  { value: '60', label: 'Over 1m' },
                  { value: '600', label: 'Over 10m' },
                  { value: '3600', label: 'Over 1h' },
                ]}
              />
              <Switch checked={includeIdle} onChange={setIncludeIdle} label="Include idle" />
              <Button size="sm" variant="ghost" icon={<RefreshCw size={13} />} onClick={() => act.reload()}>
                Refresh
              </Button>
            </>
          }
        >
          {notice && <Badge tone="accent">{notice}</Badge>}
          <StateFrame status={act.status} error={act.error} emptyMessage="No PostgreSQL backends match this filter." onRetry={() => act.reload()}>
            <DataGrid
              label="PostgreSQL backends"
              rows={rows}
              coverage={coverage}
              rowKey={(r) => String(r.pid)}
              columns={[
                { key: 'pid', label: 'PID', render: (r) => <code>{r.pid}{r.is_self ? ' (self)' : ''}</code> },
                {
                  key: 'state',
                  label: 'State',
                  render: (r) => (
                    <Badge tone={r.state === 'active' ? 'confirmed' : r.state === 'idle in transaction' ? 'refuted' : 'neutral'}>
                      {r.restricted ? 'masked' : (r.state ?? '—')}
                    </Badge>
                  ),
                },
                { key: 'age', label: 'Running', sortable: true, sortValue: (r) => r.query_seconds ?? 0, render: (r) => <code>{fmtAge(r.query_seconds)}</code> },
                { key: 'wait', label: 'Wait', render: (r) => <span>{r.wait_event_type ? `${r.wait_event_type}: ${r.wait_event}` : '—'}</span> },
                { key: 'app', label: 'Client', render: (r) => <span>{r.application_name || r.backend_type || '—'}</span> },
                { key: 'query', label: 'Query', render: (r) => <code>{(r.query ?? '—').slice(0, 96)}</code> },
                {
                  key: 'ctrl',
                  label: 'Signal',
                  render: (r) =>
                    r.is_self || r.state === 'idle' || r.restricted ? (
                      '—'
                    ) : (
                      <>
                        <Button size="sm" variant="ghost" disabled={busyPid != null} onClick={() => void signalBackend(r, 'cancel')}>
                          Cancel
                        </Button>{' '}
                        <Button size="sm" variant="danger" icon={<Square size={12} />} disabled={busyPid != null} onClick={() => setConfirmKill(r)}>
                          Terminate
                        </Button>
                      </>
                    ),
                },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <ActionConfirmDialog
        open={confirmKill !== null}
        title={`Terminate PostgreSQL PID ${confirmKill?.pid ?? ''}?`}
        summary="Drops the database connection and rolls back any in-flight transaction. Try Cancel first."
        effects={[`PID: ${confirmKill?.pid}`, `State: ${confirmKill?.state ?? 'unknown'}`]}
        confirmLabel="Terminate Backend"
        onCancel={() => setConfirmKill(null)}
        onConfirm={() => { if (confirmKill) void signalBackend(confirmKill, 'terminate'); }}
      />
    </BentoGrid>
  );
}
