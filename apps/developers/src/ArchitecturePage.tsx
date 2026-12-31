import { useState } from 'react';
import { Cpu, FileCode2, GitBranch, Layers } from 'lucide-react';
import { useResource } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, SheetCard, StateFrame } from '@laplace/ui';
import styles from './DevelopersApp.module.css';

interface ArchDiagram {
  id: string;
  title: string;
  kind: string;
  description: string;
  assets: string[];
}

interface ArchRegistration {
  id: string;
  name: string;
  family: string;
  surface: string;
  source: string;
  line: number;
  status: string;
  purpose?: string;
}

interface ArchLane {
  name: string;
  contract: string;
  paths: string[];
  split: string;
  recovery: string;
}

interface ArchCatalog {
  diagrams: ArchDiagram[];
  registrations: ArchRegistration[];
  lanes: ArchLane[];
  conflicts: { title: string; text: string; path: string; line: number }[];
  coverage: { operations: number; registrations: number; diagrams: number; sourceDefinitions: number };
}

async function fetchCatalog(signal?: AbortSignal): Promise<ArchCatalog> {
  const res = await fetch('/architecture/catalog.json', { signal, credentials: 'same-origin' });
  if (!res.ok) throw new Error(`Architecture catalog unavailable (HTTP ${res.status}).`);
  return (await res.json()) as ArchCatalog;
}

export function ArchitecturePage() {
  const [tab, setTab] = useState<'diagrams' | 'registrations' | 'lanes'>('diagrams');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [diagFilter, setDiagFilter] = useState('');
  const [zoom, setZoom] = useState<'fit' | 'actual'>('fit');

  const catalog = useResource({
    key: 'dev:architecture-catalog',
    read: (s) => fetchCatalog(s),
  });

  const diagrams = catalog.data?.diagrams ?? [];
  const filteredDiagrams = diagrams.filter((d) => {
    const q = diagFilter.trim().toLowerCase();
    return !q || `${d.title} ${d.kind} ${d.description}`.toLowerCase().includes(q);
  });
  const activeDiagram = filteredDiagrams.find((d) => d.id === selectedId) ?? diagrams.find((d) => d.id === selectedId) ?? filteredDiagrams[0] ?? null;
  const svgAsset = activeDiagram?.assets.find((a) => a.endsWith('.svg')) ?? activeDiagram?.assets.find((a) => a.endsWith('.png')) ?? null;

  const regs = (catalog.data?.registrations ?? []).filter((r) => {
    const q = filter.trim().toLowerCase();
    return !q || `${r.name} ${r.family} ${r.surface} ${r.source} ${r.purpose ?? ''}`.toLowerCase().includes(q);
  });

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title="Laplace System Architecture & Operation Evidence"
          subtitle="Verified diagrams, execution lanes, and native registrations packaged from source"
          icon={<Cpu size={16} />}
          actions={
            <>
              <Button size="sm" variant={tab === 'diagrams' ? 'primary' : 'secondary'} icon={<Layers size={13} />} onClick={() => setTab('diagrams')}>
                Diagrams ({diagrams.length})
              </Button>
              <Button size="sm" variant={tab === 'registrations' ? 'primary' : 'secondary'} icon={<FileCode2 size={13} />} onClick={() => setTab('registrations')}>
                Registrations ({catalog.data?.registrations.length ?? 0})
              </Button>
              <Button size="sm" variant={tab === 'lanes' ? 'primary' : 'secondary'} icon={<GitBranch size={13} />} onClick={() => setTab('lanes')}>
                Execution Lanes ({catalog.data?.lanes.length ?? 0})
              </Button>
            </>
          }
        >
          <StateFrame status={catalog.status} error={catalog.error} onRetry={() => catalog.reload()}>
            {catalog.data && (
              <div className={styles.proofSummary}>
                <Badge tone="accent">{catalog.data.coverage.diagrams} diagrams</Badge>
                <Badge tone="confirmed">{catalog.data.coverage.operations} operations</Badge>
                <Badge>{catalog.data.coverage.registrations} registrations</Badge>
                <Badge tone={catalog.data.conflicts.length > 0 ? 'contested' : 'confirmed'}>
                  {catalog.data.conflicts.length} conflicts
                </Badge>
              </div>
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>

      {tab === 'diagrams' && catalog.data && (
        <>
          <BentoCell span={4}>
            <SheetCard
              title="Architecture Diagrams"
              subtitle="Select any diagram to inspect"
              actions={<Input type="search" aria-label="Filter diagrams" placeholder="Filter diagrams…" value={diagFilter} onChange={(e) => setDiagFilter(e.target.value)} />}
            >
              <DataGrid
                label="Architecture diagrams"
                rows={filteredDiagrams}
                rowKey={(d) => d.id}
                columns={[
                  {
                    key: 'title',
                    label: 'Diagram',
                    render: (d) => (
                      <Button size="sm" variant={activeDiagram?.id === d.id ? 'primary' : 'ghost'} onClick={() => setSelectedId(d.id)}>
                        {d.title}
                      </Button>
                    ),
                  },
                  { key: 'kind', label: 'Kind', render: (d) => <Badge>{d.kind}</Badge> },
                ]}
              />
            </SheetCard>
          </BentoCell>
          <BentoCell span={8}>
            <SheetCard
              title={activeDiagram?.title ?? 'Diagram Viewer'}
              subtitle={activeDiagram?.description ?? ''}
              fullscreenable
              actions={
                <>
                  <Button size="sm" variant={zoom === 'fit' ? 'primary' : 'ghost'} onClick={() => setZoom('fit')}>
                    Fit Width
                  </Button>
                  <Button size="sm" variant={zoom === 'actual' ? 'primary' : 'ghost'} onClick={() => setZoom('actual')}>
                    100% Scroll
                  </Button>
                </>
              }
            >
              {svgAsset ? (
                <div className={styles.diagramStage}>
                  <img
                    className={zoom === 'fit' ? styles.diagramImgFit : styles.diagramImgActual}
                    src={`/architecture/${svgAsset}`}
                    alt={activeDiagram?.title ?? 'Architecture diagram'}
                  />
                </div>
              ) : (
                <p>No visual asset attached to this diagram entry.</p>
              )}
            </SheetCard>
          </BentoCell>
        </>
      )}

      {tab === 'registrations' && catalog.data && (
        <BentoCell span={12}>
          <SheetCard
            title={`Source Registrations (${regs.length})`}
            actions={<Input type="search" aria-label="Filter registrations" placeholder="Filter by symbol, family, surface, file…" value={filter} onChange={(e) => setFilter(e.target.value)} />}
          >
            <DataGrid
              label="Source registrations"
              rows={regs}
              rowKey={(r, i) => `${r.id}:${i}`}
              coverage={{ loaded: regs.length, total: catalog.data.registrations.length, truncated: false, scope: 'Source registrations' }}
              columns={[
                { key: 'name', label: 'Symbol', sortable: true, sortValue: (r) => r.name, render: (r) => <code>{r.name}</code> },
                { key: 'family', label: 'Family', render: (r) => <Badge tone="accent">{r.family}</Badge> },
                { key: 'surface', label: 'Surface', render: (r) => <Badge>{r.surface}</Badge> },
                { key: 'source', label: 'Source', render: (r) => <code>{r.source}:{r.line}</code> },
                { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'active' ? 'confirmed' : 'neutral'}>{r.status}</Badge> },
              ]}
            />
          </SheetCard>
        </BentoCell>
      )}

      {tab === 'lanes' && catalog.data && (
        <BentoCell span={12}>
          <SheetCard title="Execution Lanes & Recovery Contracts">
            <DataGrid
              label="Execution lanes"
              rows={catalog.data.lanes}
              rowKey={(l) => l.name}
              columns={[
                { key: 'name', label: 'Lane', render: (l) => <strong>{l.name}</strong> },
                { key: 'contract', label: 'Contract', render: (l) => <span>{l.contract}</span> },
                { key: 'split', label: 'Split', render: (l) => <span>{l.split}</span> },
                { key: 'recovery', label: 'Recovery', render: (l) => <span>{l.recovery}</span> },
              ]}
            />
          </SheetCard>
        </BentoCell>
      )}
    </BentoGrid>
  );
}
