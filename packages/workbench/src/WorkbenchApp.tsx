import { useMemo, useState } from 'react';
import { Compass, Database, FileJson, Layers, Palette, SlidersHorizontal, Table2 } from 'lucide-react';
import type { EntitySheetBootstrap } from '@laplace/sdk';
import {
  ActionConfirmDialog,
  AppChrome,
  Badge,
  BentoCell,
  BentoGrid,
  Button,
  DataGrid,
  DiffViewer,
  FilterBar,
  JsonInspector,
  LiveLogStream,
  NumericSlider,
  SheetCard,
  SplitPane,
  StateFrame,
  ThemeStudio,
  type DataGridColumn,
} from '@laplace/ui';
import { CharacterSheetLayout, EntityChip, MediaViewport } from '@laplace/substrate-controls';

const SAMPLE_LOGO_ENTITY: EntitySheetBootstrap = {
  ref: { id: '4c61706c6163655f4c6f676f2e706e67', label: 'Laplace_Logo.png', tier: 5, kind: 'file' },
  exists: true,
  coord: [0.214, -0.482, 0.619, 0.581],
  hilbert: '7849201443120984',
  size: 2,
  banks: { kind: 'file' },
  highways: ['media:lp-image-v1'],
  media: {
    mediaKind: 'image',
    mimeType: 'image/png',
    width: 1024,
    height: 1024,
    channels: 4,
    metadata: { witness: 'Laplace assets', codec: 'lp-image-v1' },
  },
  standing: {
    evidenceCount: 14,
    confirmed: 12,
    contested: 0,
    refuted: 0,
    thin: 2,
    witnessCount: 2,
    rating: 1742,
    deviation: 64,
  },
};

const SAMPLE_LEXICAL_ENTITY: EntitySheetBootstrap = {
  ref: { id: '9f3c7e1a2b4d6f80123456789abcdef0', label: 'dog', tier: 1, kind: 'word' },
  exists: true,
  coord: [-0.142, 0.668, 0.301, 0.664],
  hilbert: '3109487726150922',
  size: 3,
  banks: { upos: 'NOUN', lexfile: 'noun.animal' },
  highways: ['i46360', 'Q144', 'eng'],
  media: null,
  standing: {
    evidenceCount: 48219,
    confirmed: 614,
    contested: 7,
    refuted: 3,
    thin: 42,
    witnessCount: 19,
    rating: 1918,
    deviation: 41,
  },
};

type SampleRun = Record<string, string | number>;

function make54Columns(): DataGridColumn<SampleRun>[] {
  const names = [
    ['run_id', 'Run ID'],
    ['source', 'Source'],
    ['status', 'Status'],
    ['stage', 'Stage'],
    ['entities', 'Entities'],
    ['elapsed_s', 'Elapsed (s)'],
  ] as const;
  const cols: DataGridColumn<SampleRun>[] = names.map(([key, label]) => ({
    key,
    label,
    defaultVisible: true,
    sortable: true,
    sortValue: (r) => r[key],
    render: (r) => String(r[key] ?? '—'),
  }));
  for (let i = 7; i <= 54; i++) {
    const key = `metric_col_${i}`;
    cols.push({
      key,
      label: `Receipt Field ${i}`,
      defaultVisible: false,
      sortable: true,
      sortValue: (r) => r[key],
      render: (r) => String(r[key] ?? '—'),
    });
  }
  return cols;
}

export function WorkbenchApp() {
  const [section, setSection] = useState<'sheet-logo' | 'sheet-lexical' | 'controls' | 'theme'>('sheet-logo');
  const [hops, setHops] = useState(4);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const columns54 = useMemo(() => make54Columns(), []);
  const sampleRuns = useMemo<SampleRun[]>(
    () => [
      { run_id: 'run-941', source: 'laplace-assets', status: 'completed', stage: 'publish', entities: 148204, elapsed_s: 12.4, metric_col_7: 'ok' },
      { run_id: 'run-940', source: 'open-english-wordnet', status: 'completed', stage: 'fold', entities: 1492044, elapsed_s: 41.2, metric_col_7: 'ok' },
      { run_id: 'run-939', source: 'fide', status: 'partial', stage: 'merge', entities: 9924248, elapsed_s: 184.7, metric_col_7: 'budget' },
    ],
    [],
  );

  const navItems = [
    { id: 'sheet-logo', label: 'Logo Image Sheet', href: '#sheet-logo', icon: <Compass size={16} />, active: section === 'sheet-logo' },
    { id: 'sheet-lexical', label: 'Lexical Sheet', href: '#sheet-lexical', icon: <Layers size={16} />, active: section === 'sheet-lexical' },
    { id: 'controls', label: 'Core Controls', href: '#controls', icon: <Table2 size={16} />, active: section === 'controls' },
    { id: 'theme', label: 'Theme Studio', href: '#theme', icon: <Palette size={16} />, active: section === 'theme' },
  ];

  const activeEntity = section === 'sheet-logo' ? SAMPLE_LOGO_ENTITY : SAMPLE_LEXICAL_ENTITY;

  return (
    <AppChrome
      currentAppId="laplace"
      navItems={navItems}
      onNavigate={(href) => {
        const key = href.replace(/^#/, '') as typeof section;
        if (['sheet-logo', 'sheet-lexical', 'controls', 'theme'].includes(key)) setSection(key);
      }}
    >
      {(section === 'sheet-logo' || section === 'sheet-lexical') && (
        <CharacterSheetLayout
          entity={activeEntity}
          onAsk={() => {}}
          onCompare={() => {}}
          onInspectJson={() => setSection('controls')}
          heroSlot={
            section === 'sheet-logo' && activeEntity.media ? (
              <SheetCard title="Realized Image (lp-image-v1)" subtitle="Lossless PNG reconstructed from Merkle pixel DAG" fullscreenable>
                <MediaViewport
                  entityId={activeEntity.ref.id}
                  label={activeEntity.ref.label}
                  media={activeEntity.media}
                  resolveUrl={() =>
                    'data:image/svg+xml;utf8,' +
                    encodeURIComponent(
                      '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="240" viewBox="0 0 512 240"><rect width="512" height="240" fill="#0b1420"/><circle cx="256" cy="120" r="78" fill="none" stroke="#38d2c6" stroke-width="6"/><polygon points="256,52 316,120 256,188 196,120" fill="none" stroke="#68b5f5" stroke-width="4"/><text x="256" y="222" fill="#edf3f8" font-family="sans-serif" font-size="16" text-anchor="middle">Laplace MediaViewport · Ready for /v1/explore/entities/:id/media</text></svg>',
                    )
                  }
                />
              </SheetCard>
            ) : (
              <SheetCard title="Cross-Lingual CILI Highway (i46360)" subtitle="Witnessed lexicalizations across languages">
                <div style={{ '--gap': '0.5rem' } as React.CSSProperties}>
                  <EntityChip entity={{ id: '1'.repeat(32), label: 'dog', kind: 'eng' }} />{' '}
                  <EntityChip entity={{ id: '2'.repeat(32), label: '犬', kind: 'jpn' }} />{' '}
                  <EntityChip entity={{ id: '3'.repeat(32), label: 'chien', kind: 'fra' }} />{' '}
                  <EntityChip entity={{ id: '4'.repeat(32), label: 'Hund', kind: 'deu' }} />
                </div>
              </SheetCard>
            )
          }
          webSlot={
            <SheetCard
              title="Relationship Web"
              subtitle="Click any node to flip Character Sheets"
              coverage={{ loaded: 24, total: null, truncated: true, truncationReason: 'hop_budget', scope: '2-hop web' }}
              fullscreenable
            >
              <StateFrame status="empty" emptyMessage="Lazy 2D/3D GraphCard mounts here once wired to /v1/explore/entities/:id/graph." />
            </SheetCard>
          }
          meaningsSlot={
            <SheetCard title="Attested Meanings & Claims" subtitle="Glicko-2 conservative standings with witness breakdown">
              <Badge tone="confirmed">Confirmed · rating 1918 ± 82</Badge>{' '}
              <Badge tone="structural">Form ≠ Meaning</Badge>
            </SheetCard>
          }
          formSlot={
            <SheetCard title="4D Form & Placement (S³ / B⁴)" subtitle="Derived geometric proximity (never semantic meaning)" fullscreenable>
              <StateFrame status="empty" emptyMessage="Lazy GlomeCard + TrajectoryPlot mounts here." />
            </SheetCard>
          }
          anatomySlot={
            <SheetCard title="Merkle Anatomy" subtitle="Made of · Appears in · Sequential neighbors">
              <EntityChip entity={{ id: 'a'.repeat(32), label: '255', kind: 'scalar' }} />{' '}
              <EntityChip entity={{ id: 'b'.repeat(32), label: 'lp-image-v1', kind: 'header' }} />
            </SheetCard>
          }
          witnessesSlot={
            <SheetCard title="Witnesses & Provenance" subtitle="Sources testifying about this content address">
              <Badge tone="accent">Laplace assets (AppDerived)</Badge>{' '}
              <Badge>WordNet 3.0</Badge>
            </SheetCard>
          }
        />
      )}

      {section === 'controls' && (
        <BentoGrid>
          <BentoCell span={12}>
            <SheetCard
              title="54-Column DataGrid (Fixes #2154)"
              subtitle="Floating searchable Column Picker keeps table & controls in view"
              icon={<Database size={16} />}
              coverage={{ loaded: 3, total: 412, truncated: true, truncationReason: 'limit', scope: 'Ingestion runs' }}
            >
              <DataGrid
                label="Ingestion runs"
                rows={sampleRuns}
                rowKey={(r) => String(r.run_id)}
                columns={columns54}
                searchableText={(r) => `${r.run_id} ${r.source} ${r.status}`}
                coverage={{ loaded: 3, total: 412, truncated: true, truncationReason: 'limit', scope: 'Ingestion runs' }}
              />
            </SheetCard>
          </BentoCell>

          <BentoCell span={6}>
            <SheetCard title="Bounded JsonInspector (Fixes #2152)" icon={<FileJson size={16} />}>
              <JsonInspector data={{ entity: SAMPLE_LOGO_ENTITY, lexical: SAMPLE_LEXICAL_ENTITY, sampleRuns }} />
            </SheetCard>
          </BentoCell>

          <BentoCell span={6}>
            <SheetCard title="NumericSlider & ActionConfirmDialog (Fixes #2163, #2164)" icon={<SlidersHorizontal size={16} />}>
              <NumericSlider label="Traversal hops" min={1} max={12} step={1} value={hops} unit="hops" onChange={setHops} />
              <div style={{ '--sp': '1rem' } as React.CSSProperties}>
                <Button variant="danger" size="sm" onClick={() => setConfirmOpen(true)}>
                  Test Destructive Confirmation
                </Button>
              </div>
              <ActionConfirmDialog
                open={confirmOpen}
                title="Run VACUUM ANALYZE on substrate?"
                summary="This maintenance operation writes table statistics and reclaims dead tuples."
                effects={['Scans active physicality partitions', 'Requires platform.maintain permission']}
                confirmLabel="Run VACUUM"
                destructive
                onConfirm={() => setConfirmOpen(false)}
                onCancel={() => setConfirmOpen(false)}
              />
            </SheetCard>
          </BentoCell>

          <BentoCell span={12}>
            <SheetCard title="Enterprise Controls: SplitPane, DiffViewer, LiveLogStream & FilterBar" subtitle="Unified control kit primitives shared across all 5 apps">
              <FilterBar label="Workbench filters">
                <Badge tone="accent">All Primitives</Badge>
                <Badge>Zero Inline Colors</Badge>
                <Badge>WCAG AA</Badge>
              </FilterBar>
              <SplitPane
                left={
                  <DiffViewer
                    leftLabel="Edition A"
                    rightLabel="Edition B"
                    leftText={'entity: sabotage\ntier: 1\nrating: 1710'}
                    rightText={'entity: sabotage\ntier: 1\nrating: 1742'}
                  />
                }
                right={
                  <LiveLogStream
                    label="Sample Ingest Stream"
                    lines={['[00:00.12] resolve: 11 assets decomposed', '[00:00.41] merge: 91.4% Merkle deduplication', '[00:00.89] publish: 0 mismatches']}
                  />
                }
              />
            </SheetCard>
          </BentoCell>
        </BentoGrid>
      )}

      {section === 'theme' && (
        <BentoGrid>
          <BentoCell span={12}>
            <SheetCard title="Theme Studio — System, Preset Suites & Custom Color Picker" icon={<Palette size={16} />}>
              <ThemeStudio />
            </SheetCard>
          </BentoCell>
        </BentoGrid>
      )}
    </AppChrome>
  );
}
