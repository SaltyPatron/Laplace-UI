import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adminApi, useResource } from '@laplace/sdk';
import {
  ActionConfirmDialog,
  Badge,
  BentoCell,
  BentoGrid,
  Button,
  DataGrid,
  Input,
  SheetCard,
  StateFrame,
  type DataGridColumn,
} from '@laplace/ui';

/**
 * Ingestion Runs, Paged Event Timeline & Guarded Run Launcher (#2153, #2154, #2175).
 */
export function AdminIngestion() {
  const [params, setParams] = useSearchParams();
  const sourceId = params.get('source_id') ?? '';
  const [showWriter, setShowWriter] = useState(false);
  const [selectedSource, setSelectedSource] = useState('');
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [runTab, setRunTab] = useState<'events' | 'files'>('events');
  const [eventOffset, setEventOffset] = useState(0);
  const [confirmStart, setConfirmStart] = useState(false);
  const [startStatus, setStartStatus] = useState<string | null>(null);
  const [runMsg, setRunMsg] = useState<string | null>(null);

  const runs = useResource({
    key: `admin:runs:${sourceId}`,
    read: (s) => adminApi.ingestRuns({ sourceId: sourceId || undefined, limit: 100 }, { signal: s }),
    isEmpty: (d) => (d.runs?.length ?? 0) === 0,
  });
  const runEvents = useResource({
    key: `admin:run-events:${selectedRunId}:${eventOffset}`,
    enabled: Boolean(selectedRunId) && runTab === 'events',
    read: (s) => adminApi.ingestRunEvents(selectedRunId!, { limit: 250, offset: eventOffset }, { signal: s }),
    isEmpty: (d) => (d.events?.length ?? 0) === 0,
  });
  const runFiles = useResource({
    key: `admin:run-files:${selectedRunId}`,
    enabled: Boolean(selectedRunId) && runTab === 'files',
    read: (s) => adminApi.ingestRunFiles(selectedRunId!, 200, { signal: s }),
  });
  const sources = useResource({
    key: 'admin:sources',
    enabled: showWriter,
    read: (s) => adminApi.ingestSources({ signal: s }),
  });

  const rows = runs.data?.runs ?? [];
  const columns = useMemo<DataGridColumn<Record<string, unknown>>[]>(() => {
    const first = rows[0];
    if (!first) return [];
    const primary = new Set(['run_id', 'id', 'source', 'source_name', 'status', 'stage', 'started_at', 'finished_at']);
    const base: DataGridColumn<Record<string, unknown>>[] = [
      {
        key: '_timeline',
        label: 'Timeline',
        defaultVisible: true,
        render: (r) => {
          const rid = String(r.run_id ?? r.id ?? '');
          return rid ? (
            <Button
              size="sm"
              variant={selectedRunId === rid ? 'primary' : 'ghost'}
              onClick={() => {
                setSelectedRunId(rid);
                setEventOffset(0);
              }}
            >
              Events
            </Button>
          ) : (
            '—'
          );
        },
      },
    ];
    return [
      ...base,
      ...Object.keys(first).map((key) => ({
        key,
        label: key.replaceAll('_', ' '),
        defaultVisible: primary.has(key),
        sortable: true,
        sortValue: (r: Record<string, unknown>) => {
          const v = r[key];
          return typeof v === 'number' || typeof v === 'string' ? v : null;
        },
        render: (r: Record<string, unknown>) => {
          const v = r[key];
          return v == null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v);
        },
      })),
    ];
  }, [rows, selectedRunId]);

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title={sourceId ? `Ingestion Runs · Filtered by ${sourceId.slice(0, 12)}…` : 'Ingestion Runs'}
          subtitle="Read-only run history lands first; floating searchable Column Picker keeps table in view (#2153, #2154)"
          actions={
            <>
              {sourceId && (
                <Button size="sm" variant="ghost" onClick={() => setParams({})}>
                  Clear source filter
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={async () => { await adminApi.pruneUnmappedRuns(); setRunMsg('Pruned unmapped test runs.'); runs.reload(); }}>
                Prune Unmapped
              </Button>
              <Button size="sm" variant="ghost" onClick={async () => { await adminApi.clearIngestRuns(); setRunMsg('Cleared terminal run receipts.'); runs.reload(); }}>
                Clear Terminal
              </Button>
              <Button size="sm" variant={showWriter ? 'primary' : 'secondary'} onClick={() => setShowWriter((v) => !v)}>
                {showWriter ? 'Hide Run Launcher' : 'Start New Run (Write)'}
              </Button>
            </>
          }
          coverage={
            runs.data
              ? {
                  loaded: rows.length,
                  total: runs.data.total ?? null,
                  truncated: Boolean(runs.data.truncated),
                  scope: sourceId ? `source ${sourceId.slice(0, 12)}` : 'all sources',
                }
              : null
          }
        >
          {runMsg && <Badge tone="accent">{runMsg}</Badge>}
          <StateFrame status={runs.status} error={runs.error} emptyMessage="No ingestion runs matched this filter." onRetry={() => runs.reload()}>
            {columns.length > 0 && (
              <DataGrid
                label="Ingestion runs"
                rows={rows}
                rowKey={(r, i) => String(r.run_id ?? r.id ?? i)}
                columns={columns}
                searchableText={(r) => JSON.stringify(r)}
                coverage={{ loaded: rows.length, total: runs.data?.total ?? null, truncated: Boolean(runs.data?.truncated) }}
              />
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>

      {selectedRunId && (
        <BentoCell span={12}>
          <SheetCard
            title={`Run Drill-Down · ${selectedRunId.slice(0, 12)}…`}
            subtitle="Paged event stream (#2175) & per-file work units"
            actions={
              <>
                <Button size="sm" variant={runTab === 'events' ? 'primary' : 'ghost'} onClick={() => setRunTab('events')}>Events</Button>
                <Button size="sm" variant={runTab === 'files' ? 'primary' : 'ghost'} onClick={() => setRunTab('files')}>Files</Button>
                <Button size="sm" variant="danger" onClick={async () => { await adminApi.closeIngestRun(selectedRunId, 'cancelled'); setRunMsg(`Closed run ${selectedRunId.slice(0, 8)}`); runs.reload(); }}>
                  Close Run
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSelectedRunId(null)}>Close Panel</Button>
              </>
            }
            coverage={
              runTab === 'events' && runEvents.data
                ? {
                    loaded: runEvents.data.events?.length ?? 0,
                    total: runEvents.data.total ?? null,
                    truncated: Boolean(runEvents.data.truncated),
                    scope: `offset ${eventOffset}`,
                  }
                : null
            }
          >
            {runTab === 'events' ? (
              <StateFrame status={runEvents.status} error={runEvents.error} emptyMessage="No events recorded for this run window." onRetry={() => runEvents.reload()}>
                <DataGrid
                  label="Run events"
                  rows={runEvents.data?.events ?? []}
                  rowKey={(e, i) => String(e.id ?? e.seq ?? i)}
                  columns={[
                    { key: 'seq', label: '#', render: (e) => String(e.seq ?? e.ordinal ?? '—') },
                    { key: 'event', label: 'Event', render: (e) => <Badge tone="accent">{String(e.event ?? e.kind ?? e.stage ?? '—')}</Badge> },
                    { key: 'message', label: 'Details', render: (e) => String(e.message ?? e.detail ?? JSON.stringify(e).slice(0, 140)) },
                    { key: 'at', label: 'Timestamp', render: (e) => String(e.created_at ?? e.at ?? '—') },
                  ]}
                />
                <div>
                  <Button size="sm" variant="ghost" disabled={eventOffset === 0} onClick={() => setEventOffset(Math.max(0, eventOffset - 250))}>
                    Previous 250
                  </Button>{' '}
                  <Button size="sm" variant="ghost" disabled={(runEvents.data?.events?.length ?? 0) < 250} onClick={() => setEventOffset(eventOffset + 250)}>
                    Next 250
                  </Button>
                </div>
              </StateFrame>
            ) : (
              <StateFrame status={runFiles.status} error={runFiles.error} emptyMessage="No per-file records for this run." onRetry={() => runFiles.reload()}>
                <DataGrid
                  label="Run files"
                  rows={runFiles.data?.rows ?? runFiles.data?.files ?? []}
                  rowKey={(f, i) => String(f.file_label ?? f.file_id ?? i)}
                  columns={[
                    { key: 'file', label: 'File', render: (f) => <strong>{String(f.file_label ?? '—')}</strong> },
                    { key: 'status', label: 'Status', render: (f) => <Badge tone={f.status === 'completed' ? 'confirmed' : f.status === 'failed' ? 'refuted' : 'contested'}>{String(f.status ?? '—')}</Badge> },
                    { key: 'bytes', label: 'Bytes', render: (f) => <code>{Number(f.bytes ?? 0).toLocaleString()}</code> },
                    { key: 'att', label: 'Attestations', render: (f) => <code>{Number(f.attestations ?? 0).toLocaleString()}</code> },
                    { key: 'err', label: 'Error', render: (f) => <span>{String(f.error ?? '—')}</span> },
                  ]}
                />
              </StateFrame>
            )}
          </SheetCard>
        </BentoCell>
      )}

      {showWriter && (
        <BentoCell span={12}>
          <SheetCard title="Start Ingestion Run (Write Operation)" subtitle="Explicitly mutates the shared substrate">
            <Input
              placeholder="Declared source name (e.g. laplace-assets, open-english-wordnet)…"
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
            />
            <Button variant="primary" disabled={!selectedSource.trim()} onClick={() => setConfirmStart(true)}>
              Queue Ingest Run
            </Button>
            {startStatus && <p>{startStatus}</p>}
            <StateFrame status={sources.status} error={sources.error}>
              {(sources.data?.entries?.length ?? 0) > 0 && (
                <DataGrid
                  label="Declared sources"
                  rows={sources.data!.entries!}
                  rowKey={(s, i) => String(s.name ?? i)}
                  columns={[
                    { key: 'name', label: 'Source', render: (s) => <strong>{String(s.name ?? '—')}</strong> },
                    { key: 'category', label: 'Category', render: (s) => <Badge>{String(s.category ?? '—')}</Badge> },
                    {
                      key: 'pick',
                      label: 'Select',
                      render: (s) => (
                        <Button size="sm" variant="ghost" onClick={() => setSelectedSource(String(s.name ?? ''))}>
                          Use
                        </Button>
                      ),
                    },
                  ]}
                />
              )}
            </StateFrame>
            <ActionConfirmDialog
              open={confirmStart}
              title={`Start ingestion for "${selectedSource}"?`}
              summary="This writes new entities, physicalities, and attestations into the shared substrate."
              effects={[`Source: ${selectedSource}`, 'Requires ingestion.manage permission']}
              confirmLabel="Start ingest"
              onCancel={() => setConfirmStart(false)}
              onConfirm={() => {
                setConfirmStart(false);
                void adminApi
                  .startIngest({ source: selectedSource.trim() })
                  .then((r) => {
                    setStartStatus(`Started: ${JSON.stringify(r)}`);
                    runs.reload();
                  })
                  .catch((e) => setStartStatus(e instanceof Error ? e.message : String(e)));
              }}
            />
          </SheetCard>
        </BentoCell>
      )}
    </BentoGrid>
  );
}
