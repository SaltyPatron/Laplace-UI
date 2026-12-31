import { useState } from 'react';
import { Database, Pause, Play, RefreshCw, Square, Trash2 } from 'lucide-react';
import { adminApi, useResource } from '@laplace/sdk';
import { ActionConfirmDialog, Badge, BentoCell, BentoGrid, Button, DataGrid, Input, LiveLogStream, SheetCard, StateFrame } from '@laplace/ui';

export function AdminIngestControl() {
  const [filter, setFilter] = useState('');
  const [planOut, setPlanOut] = useState<{ source: string; text: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmStart, setConfirmStart] = useState<{ kind: 'source' | 'category'; name: string } | null>(null);
  const [confirmEvict, setConfirmEvict] = useState<{ name: string; witnessId: string } | null>(null);

  const sources = useResource({ key: 'admin:ingest-sources', read: (s) => adminApi.ingestSources({ signal: s }) });
  const queue = useResource({ key: 'admin:ingest-queue', read: (s) => adminApi.ingestQueue({ signal: s }) });
  const procs = useResource({ key: 'admin:ingest-procs', read: (s) => adminApi.ingestProcesses({ signal: s }) });
  const cartridges = useResource({ key: 'admin:wikidata-cartridges', read: (s) => adminApi.wikidataCartridges({ signal: s }) });

  const entries = (sources.data?.entries ?? []).filter((e) => {
    const q = filter.trim().toLowerCase();
    return !q || e.name.toLowerCase().includes(q) || (e.category ?? '').toLowerCase().includes(q) || (e.witness ?? '').toLowerCase().includes(q);
  });
  const categories = sources.data?.categories ?? [];
  const qData = queue.data;
  const activeProcs = procs.data?.data ?? [];

  async function runPlan(source: string) {
    setMsg(`Planning ${source}…`);
    try {
      const res = await adminApi.ingestPlan(source);
      setPlanOut({ source, text: res.stdout || res.stderr || `Exit ${res.exit_code}` });
      setMsg(`Planned ${source} in ${res.elapsed_ms} ms`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title="Ingestion Queue & Active Processes"
          subtitle={qData ? (qData.paused ? 'Queue paused' : 'Queue active') : 'Live background ingestion control'}
          icon={<Database size={16} />}
          actions={
            <>
              <Button size="sm" variant="ghost" icon={<RefreshCw size={13} />} onClick={() => { queue.reload(); procs.reload(); sources.reload(); }}>Refresh</Button>
              {qData?.paused ? (
                <Button size="sm" variant="primary" icon={<Play size={13} />} onClick={async () => { await adminApi.ingestQueueResume(); queue.reload(); }}>Resume Queue</Button>
              ) : (
                <Button size="sm" variant="secondary" icon={<Pause size={13} />} onClick={async () => { await adminApi.ingestQueuePause(); queue.reload(); }}>Pause Queue</Button>
              )}
              <Button size="sm" variant="ghost" icon={<Trash2 size={13} />} onClick={async () => { await adminApi.ingestQueueClear('finished'); queue.reload(); }}>Clear Finished</Button>
            </>
          }
        >
          {msg && <Badge tone="accent">{msg}</Badge>}
          {activeProcs.length > 0 && (
            <DataGrid
              label="Running ingest processes"
              rows={activeProcs}
              rowKey={(p, i) => String(p.pid ?? i)}
              columns={[
                { key: 'pid', label: 'PID', render: (p) => <code>{String(p.pid ?? '—')}</code> },
                { key: 'source', label: 'Source', render: (p) => <strong>{String(p.source ?? '—')}</strong> },
                { key: 'started', label: 'Started', render: (p) => <code>{String(p.started_at ?? '—')}</code> },
                {
                  key: 'stop',
                  label: 'Control',
                  render: (p) => (
                    <Button size="sm" variant="danger" icon={<Square size={12} />} onClick={async () => { await adminApi.stopIngest(Number(p.pid)); procs.reload(); }}>
                      Stop
                    </Button>
                  ),
                },
              ]}
            />
          )}
          <StateFrame status={queue.status} error={queue.error} emptyMessage="Ingestion queue is empty." onRetry={() => queue.reload()}>
            <DataGrid
              label="Ingest queue"
              rows={[...(qData?.active ? [qData.active] : []), ...(qData?.pending ?? []), ...(qData?.recent ?? []).slice(0, 10)]}
              rowKey={(q) => q.queue_id}
              columns={[
                { key: 'pos', label: '#', render: (q) => <code>{q.position}</code> },
                { key: 'source', label: 'Source', render: (q) => <strong>{q.source}</strong> },
                { key: 'kind', label: 'Kind', render: (q) => <Badge>{q.item_kind}</Badge> },
                { key: 'status', label: 'Status', render: (q) => <Badge tone={q.status === 'completed' ? 'confirmed' : q.status === 'failed' ? 'refuted' : 'contested'}>{q.status}</Badge> },
                {
                  key: 'actions',
                  label: 'Queue Action',
                  render: (q) =>
                    q.status === 'queued' ? (
                      <>
                        <Button size="sm" variant="ghost" onClick={async () => { await adminApi.ingestQueueMove(q.queue_id, 'top'); queue.reload(); }}>Top</Button>{' '}
                        <Button size="sm" variant="ghost" onClick={async () => { await adminApi.ingestQueueMove(q.queue_id, 'up'); queue.reload(); }}>↑</Button>{' '}
                        <Button size="sm" variant="ghost" onClick={async () => { await adminApi.ingestQueueMove(q.queue_id, 'down'); queue.reload(); }}>↓</Button>{' '}
                        <Button size="sm" variant="ghost" onClick={async () => { await adminApi.ingestQueueCancel(q.queue_id); queue.reload(); }}>Cancel</Button>
                      </>
                    ) : (
                      <span>{q.error ?? '—'}</span>
                    ),
                },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      {categories.length > 0 && (
        <BentoCell span={12}>
          <SheetCard title="Canonical Categories" subtitle="Batch-enqueue curated source tiers in canonical dependency order">
            <DataGrid
              label="Ingest categories"
              rows={categories}
              rowKey={(c) => c.id}
              columns={[
                { key: 'label', label: 'Category', render: (c) => <strong>{c.label}</strong> },
                { key: 'sources', label: 'Sources', render: (c) => <code>{c.source_count} ({c.staged_count} staged · {c.admitted_count} admitted)</code> },
                { key: 'opt', label: 'Policy', render: (c) => <Badge tone={c.opt_in ? 'contested' : 'confirmed'}>{c.opt_in ? 'opt-in' : 'core'}</Badge> },
                {
                  key: 'run',
                  label: 'Run',
                  render: (c) => (
                    <Button size="sm" variant="secondary" onClick={() => setConfirmStart({ kind: 'category', name: c.id })}>
                      Start Category
                    </Button>
                  ),
                },
              ]}
            />
          </SheetCard>
        </BentoCell>
      )}

      <BentoCell span={12}>
        <SheetCard
          title={`Source Catalog (${entries.length})`}
          subtitle={sources.data ? `Host: ${sources.data.host ?? 'desktop'} · CLI ${sources.data.cliAvailable ? 'ready' : 'unavailable'}` : 'Recipe sources & admission state'}
          actions={<Input type="search" aria-label="Filter sources" placeholder="Filter sources…" value={filter} onChange={(e) => setFilter(e.target.value)} />}
        >
          <StateFrame status={sources.status} error={sources.error} onRetry={() => sources.reload()}>
            <DataGrid
              label="Ingest sources"
              rows={entries}
              rowKey={(e) => e.name}
              columns={[
                { key: 'order', label: '#', sortable: true, sortValue: (e) => e.order ?? 9999, render: (e) => <code>{e.order ?? '—'}</code> },
                { key: 'name', label: 'Source', sortable: true, sortValue: (e) => e.name, render: (e) => <strong>{e.name}</strong> },
                { key: 'category', label: 'Category', render: (e) => <Badge>{e.category ?? '—'}</Badge> },
                { key: 'stage', label: 'Disk', render: (e) => <Badge tone={e.staged_on_disk ? 'confirmed' : 'neutral'}>{e.staged_on_disk ? 'staged' : e.stage_status ?? 'missing'}</Badge> },
                { key: 'attest', label: 'Attestations', sortable: true, sortValue: (e) => e.admitted_attestations ?? 0, render: (e) => <code>{e.admitted_attestations != null ? e.admitted_attestations.toLocaleString() : '—'}</code> },
                { key: 'policy', label: 'Policy', render: (e) => <Badge tone={e.opt_in ? 'contested' : 'accent'}>{e.opt_in ? 'opt-in' : 'core'}</Badge> },
                {
                  key: 'ops',
                  label: 'Actions',
                  render: (e) => (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => void runPlan(e.name)}>Plan</Button>{' '}
                      <Button size="sm" variant="secondary" onClick={async () => { await adminApi.ingestEnqueue([{ kind: 'source', source: e.name }]); setMsg(`Queued ${e.name}`); queue.reload(); }}>Queue</Button>{' '}
                      <Button size="sm" variant="primary" onClick={() => setConfirmStart({ kind: 'source', name: e.name })}>Start</Button>
                      {e.witness_id && (
                        <>
                          {' '}
                          <Button size="sm" variant="danger" onClick={() => setConfirmEvict({ name: e.name, witnessId: e.witness_id! })}>
                            Evict
                          </Button>
                        </>
                      )}
                    </>
                  ),
                },
              ]}
            />
          </StateFrame>
          {planOut && (
            <LiveLogStream
              label={`Plan output · ${planOut.source}`}
              lines={planOut.text.split(/\r?\n/)}
            />
          )}
        </SheetCard>
      </BentoCell>

      <BentoCell span={12}>
        <SheetCard
          title={`Wikidata Cartridges (${cartridges.data?.cartridges?.length ?? 0})`}
          subtitle={
            cartridges.data
              ? `Dump ${cartridges.data.dump_present ? 'present' : 'not staged'} · Extractor ${cartridges.data.extractor_available ? 'ready' : 'unavailable'}`
              : 'Bounded Wikidata cartridge extractors'
          }
          actions={
            <Button size="sm" variant="ghost" icon={<RefreshCw size={13} />} onClick={() => cartridges.reload()}>
              Refresh
            </Button>
          }
        >
          <StateFrame status={cartridges.status} error={cartridges.error} emptyMessage="No Wikidata cartridges configured on this host." onRetry={() => cartridges.reload()}>
            <DataGrid
              label="Wikidata cartridges"
              rows={cartridges.data?.cartridges ?? []}
              rowKey={(c, i) => String(c.id ?? i)}
              columns={[
                { key: 'id', label: 'Cartridge', render: (c) => <strong>{String(c.id ?? '—')}</strong> },
                { key: 'desc', label: 'Description', render: (c) => <span>{String(c.description ?? '')}</span> },
                { key: 'staged', label: 'Staged', render: (c) => <Badge tone={c.staged_on_disk ? 'confirmed' : 'neutral'}>{c.staged_on_disk ? `${String(c.staged_files ?? 0)} files` : 'not staged'}</Badge> },
                {
                  key: 'extract',
                  label: 'Action',
                  render: (c) => (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!cartridges.data?.extractor_available}
                      onClick={async () => {
                        const cid = String(c.id ?? '');
                        try {
                          await adminApi.extractWikidataCartridge(cid);
                          setMsg(`Triggered Wikidata cartridge extraction: ${cid}`);
                          cartridges.reload();
                        } catch (e) {
                          setMsg(e instanceof Error ? e.message : String(e));
                        }
                      }}
                    >
                      Extract
                    </Button>
                  ),
                },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <ActionConfirmDialog
        open={confirmEvict !== null}
        title={`Evict all testimony from ${confirmEvict?.name ?? ''}?`}
        summary="Lawful retraction (ops.evict_source): deletes this source's attestations, refolds touched consensus cells, and culls zero-witness claims. Irreversible without re-ingesting."
        effects={[`Source: ${confirmEvict?.name}`, `Witness ID: ${confirmEvict?.witnessId}`]}
        confirmLabel="Evict Source Testimony"
        onCancel={() => setConfirmEvict(null)}
        onConfirm={() => {
          const target = confirmEvict;
          setConfirmEvict(null);
          if (!target) return;
          void adminApi
            .evictSource(target.witnessId)
            .then(() => { setMsg(`Evicted testimony for ${target.name}`); sources.reload(); })
            .catch((e) => setMsg(e instanceof Error ? e.message : String(e)));
        }}
      />

      <ActionConfirmDialog
        open={confirmStart !== null}
        title={`Start ${confirmStart?.kind ?? ''} ingest: ${confirmStart?.name ?? ''}?`}
        summary="Launches a live ingestion job writing deduplicated entities, trajectories, attestations, and consensus to PostgreSQL."
        effects={[`Target: ${confirmStart?.name}`, 'Writes to live substrate database']}
        confirmLabel="Start Ingest (Write)"
        onCancel={() => setConfirmStart(null)}
        onConfirm={() => {
          const t = confirmStart;
          setConfirmStart(null);
          if (!t) return;
          const call = t.kind === 'category' ? adminApi.startCategoryIngest(t.name) : adminApi.startIngest({ source: t.name });
          void call
            .then(() => { setMsg(`Started ${t.kind} ingest: ${t.name}`); procs.reload(); queue.reload(); })
            .catch((e) => setMsg(e instanceof Error ? e.message : String(e)));
        }}
      />
    </BentoGrid>
  );
}
