import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Compass, Database, Globe, Layers, Network, Orbit, Sparkles } from 'lucide-react';
import { defaultClient, searchApi, useResource } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, SheetCard, StateFrame } from '@laplace/ui';
import { GlomeCard, UnicodeGlome3D } from '@laplace/substrate-controls';
import { ExploreCatalogPanel } from './ExploreCatalogPanel.js';
import { ExploreHighwayPanel } from './ExploreHighwayPanel.js';
import { ExploreMeshPanel } from './ExploreMeshPanel.js';
import styles from './Pages.module.css';

interface RelationBand {
  band: number;
  name: string;
  consensus_rows?: number;
}

type ExploreTab = 'glome' | 'unicode' | 'highway' | 'mesh' | 'catalog';

export function ExploreHubPage({ defaultTab = 'glome' }: { defaultTab?: ExploreTab }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const selected = params.get('tab');
  const tab = selected === 'glome' || selected === 'unicode' || selected === 'highway' || selected === 'mesh' || selected === 'catalog'
    ? selected : defaultTab;
  const activeDivision = params.get('division') || null;
  const divOffset = Math.max(0, Number(params.get('offset') ?? 0) || 0);

  const [focusQuery, setFocusQuery] = useState('dog');
  const [focusId, setFocusId] = useState('739118a25a01c0155d0689e390715dda');
  const [focusLabel, setFocusLabel] = useState('dog');

  const bands = useResource({
    key: 'explore:bands',
    read: (s) => defaultClient.getJson<{ bands?: RelationBand[] }>('/v1/query/bands', { signal: s }),
  });

  function setTab(next: ExploreTab) {
    const p = new URLSearchParams(params);
    p.set('tab', next);
    if (next !== 'highway') {
      p.delete('division');
      p.delete('offset');
    }
    setParams(p);
  }

  function openDivision(div: string, offset = 0) {
    const p = new URLSearchParams(params);
    p.set('tab', 'highway');
    p.set('division', div);
    if (offset > 0) p.set('offset', String(offset));
    else p.delete('offset');
    setParams(p);
  }

  function clearDivision() {
    const p = new URLSearchParams(params);
    p.delete('division');
    p.delete('offset');
    setParams(p);
  }

  async function jumpToSubject() {
    const clean = focusQuery.trim();
    if (!clean) return;
    if (/^[0-9a-f]{32}$/i.test(clean)) {
      setFocusId(clean.toLowerCase());
      setFocusLabel(clean.slice(0, 12));
      return;
    }
    const r = await searchApi.resolve(clean);
    if (r.id_hex) {
      setFocusId(r.id_hex.toLowerCase());
      setFocusLabel(r.label || clean);
    }
  }

  const bandRows = bands.data?.bands ?? [];

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <section className={styles.hero} aria-label="S3 Glome and Language Highway Explorer">
          <div className={styles.heroKicker}>
            <Orbit size={13} />
            <span>Plane 3 Form Geometry · 3D WebGL S³ / B⁴ Glome, 1.1M Unicode ROM &amp; Language Highway</span>
          </div>
          <h1 className={styles.heroTitle}>S³ Hypersphere Glome &amp; Cross-Lingual Highway</h1>
          <p className={styles.heroSub}>
            Explore live WebGL 4D projections in B⁴, GPU-pick any of 1,114,112 Super-Fibonacci Tier-0 Unicode codepoints on S³, and page through compiled Language Highway ROM divisions.
          </p>
          <div className={styles.rowBar}>
            <Button variant={tab === 'glome' ? 'primary' : 'secondary'} icon={<Sparkles size={14} />} onClick={() => setTab('glome')}>
              4D Entity Glome (WebGL)
            </Button>
            <Button variant={tab === 'unicode' ? 'primary' : 'secondary'} icon={<Globe size={14} />} onClick={() => setTab('unicode')}>
              1.1M Unicode S³ Glome
            </Button>
            <Button variant={tab === 'highway' ? 'primary' : 'secondary'} icon={<Layers size={14} />} onClick={() => setTab('highway')}>
              Language Highway Divisions
            </Button>
            <Button variant={tab === 'mesh' ? 'primary' : 'secondary'} icon={<Network size={14} />} onClick={() => setTab('mesh')}>
              Substrate Mesh
            </Button>
            <Button variant={tab === 'catalog' ? 'primary' : 'secondary'} icon={<Database size={14} />} onClick={() => setTab('catalog')}>
              Sources &amp; Leaderboards
            </Button>
          </div>
        </section>
      </BentoCell>

      {tab === 'glome' && (
        <>
          <BentoCell span={12}>
            <SheetCard
              title={`3D WebGL 4D Form Glome · ${focusLabel}`}
              subtitle="Real PointZM 4D→3D orthographic projection with X–M and Z–M plane rotations (Form ≠ Meaning)"
              icon={<Sparkles size={16} />}
              fullscreenable
              actions={
                <Button size="sm" variant="secondary" onClick={() => navigate(`/entity/${focusId}`)}>
                  Open Character Sheet
                </Button>
              }
            >
              <div className={styles.searchRow}>
                <div className={styles.searchInput}>
                  <Input
                    aria-label="Center Glome on entity"
                    placeholder="Center 4D Glome on any word, codepoint, or 32-hex BLAKE3 ID…"
                    value={focusQuery}
                    onChange={(e) => setFocusQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void jumpToSubject();
                    }}
                  />
                </div>
                <Button variant="primary" size="sm" onClick={() => void jumpToSubject()}>
                  Focus Entity
                </Button>
                {['dog', 'king', '255', '犬'].map((word) => (
                  <Button
                    key={word}
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setFocusQuery(word);
                      void searchApi.resolve(word).then((r) => {
                        if (r.id_hex) {
                          setFocusId(r.id_hex.toLowerCase());
                          setFocusLabel(word);
                        }
                      });
                    }}
                  >
                    {word}
                  </Button>
                ))}
              </div>
              <GlomeCard entityId={focusId} label={focusLabel} coord={null} onSelectEntity={(e) => navigate(`/entity/${e.id}`)} />
            </SheetCard>
          </BentoCell>

          <BentoCell span={12}>
            <SheetCard title="Consensus Salience Bands (/v1/query/bands)" subtitle="Live relation-band volume across the substrate" icon={<Compass size={16} />}>
              <StateFrame status={bands.status} error={bands.error} emptyMessage="No salience bands reported." onRetry={() => bands.reload()}>
                <DataGrid
                  label="Consensus salience bands"
                  rows={bandRows}
                  rowKey={(b) => String(b.band)}
                  columns={[
                    { key: 'band', label: 'Band', render: (b) => <Badge tone="accent">Band {b.band}</Badge> },
                    { key: 'name', label: 'Name', render: (b) => <strong>{b.name}</strong> },
                    {
                      key: 'rows',
                      label: 'Consensus Rows',
                      sortable: true,
                      sortValue: (b) => b.consensus_rows ?? 0,
                      render: (b) => <code>{(b.consensus_rows ?? 0).toLocaleString()}</code>,
                    },
                  ]}
                />
              </StateFrame>
            </SheetCard>
          </BentoCell>
        </>
      )}

      {tab === 'unicode' && (
        <BentoCell span={12}>
          <SheetCard
            title="Tier-0 Unicode S³ Glome (All 1,114,112 Super-Fibonacci Codepoints)"
            subtitle="GPU-picked WebGL point cloud streamed directly from the compiled Tier-0 ROM in DUCET order"
            icon={<Globe size={16} />}
            fullscreenable
          >
            <UnicodeGlome3D onSelectEntity={(e) => navigate(`/entity/${e.id}`)} />
          </SheetCard>
        </BentoCell>
      )}

      {tab === 'highway' && (
        <ExploreHighwayPanel
          activeDivision={activeDivision}
          divOffset={divOffset}
          onOpenDivision={openDivision}
          onClearDivision={clearDivision}
        />
      )}

      {tab === 'mesh' && (
        <BentoCell span={12}>
          <ExploreMeshPanel
            focusId={focusId}
            focusLabel={focusLabel}
            onRecenter={(id, label) => {
              setFocusId(id);
              setFocusLabel(label);
              setFocusQuery(label);
            }}
          />
        </BentoCell>
      )}

      {tab === 'catalog' && <ExploreCatalogPanel />}
    </BentoGrid>
  );
}
